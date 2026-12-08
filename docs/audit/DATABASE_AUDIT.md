# DATABASE AUDIT REPORT — KITA SIAP BANTU

**Tanggal Audit:** 2026-12-04  
**Scope Audit:** Bagian B — Migrasi (`001`–`007`), Skema Tabel & Relasi, Foreign Keys, Indexes, Constraints, Manajemen Transaksi, Efisiensi Query, Integritas Data, Backup & Restore, dan Potensi Race Condition  
**Engine:** SQLite via `node:sqlite` (`DatabaseSync`), mode `WAL`, `foreign_keys = ON`, `busy_timeout = 5000` (`server/db/database.ts:39-43`)

---

## 1. Ringkasan Eksekutif Database

Struktur database SQLite di `server/db/database.ts` sudah memiliki fondasi yang baik: pengaktifan `PRAGMA foreign_keys = ON`, journal `WAL`, `busy_timeout = 5000`, penggunaan `BEGIN IMMEDIATE` untuk mencegah write-lock deadlock pada mutasi utama, mekanisme migrasi bertahap (`schema_migrations`), serta snapshot historis pada order (`category_name_snapshot`, `spec_name_snapshot`, `condition_name_snapshot`).

Namun, audit menemukan celah integritas dan keandalan yang signifikan: proses `importBackupTx` menghapus seluruh data tabel secara destruktif tanpa backup pra-restore, terintegrasi dengan jalur impor Google Sheets yang membuang data keuangan/foto, pola **write-on-read N+1** di `getAllOrders()`, tidak adanya proteksi immutability tingkat DB pada `audit_events`, tidak adanya `CHECK` constraint konsistensi aritmetika harga/pembayaran, dan ketidaksinkronan filter `is_test = 0` di query integritas ADIS.

---

## 2. Inventaris Skema Tabel, Relasi, dan Migrasi

### 2.1 Daftar Migrasi (`server/db/database.ts`)
- **`001_initial_schema`**: `app_settings`, `audit_events`, `service_categories`, `tariff_specs`, `tariff_conditions`, `technicians`, `customers`, `service_orders`.
- **`002_admin_sessions`**: `admin_sessions` (menyimpan token hash SHA-256 sesi admin dan `expires_at`).
- **`003_public_tracking_codes`**: Penambahan kolom `tracking_code` + unique partial index `idx_service_orders_tracking_code`.
- **`004_technician_tokens`**: Tabel `technician_tokens` (FK ke `service_orders` & `technicians` dengan `ON DELETE CASCADE`) + kolom `field_report_notes` di `service_orders`.
- **`005_order_idempotency_key`**: Kolom `idempotency_key` + unique partial index `idx_service_orders_idempotency_key`.
- **`006_sheets_sync_queue`**: Tabel `sheets_sync_queue` + index status antrean.
- **`007_order_is_test`**: Kolom `is_test INTEGER NOT NULL DEFAULT 0` + index `idx_service_orders_is_test`.

### 2.2 Evaluasi Relasi & Integritas
- Relasi inti `service_orders` → `customers(id)` (`ON DELETE RESTRICT`), `service_categories(id)` (`ON DELETE RESTRICT`), `technicians(id)` (`ON DELETE SET NULL`).
- `tariff_specs` & `tariff_conditions` → `service_categories(id)` (`ON DELETE CASCADE`).
- `spec_id` & `condition_id` di `service_orders` sengaja tidak memiliki FK karena harga dan nama di-snapshot ke order saat transaksi (aman bila kategori/spec diedit di masa depan, namun belum terdokumentasi sebagai aturan desain resmi).

---

## 3. Daftar Temuan Audit Database

### `DB-01`: `importBackupTx` Menghapus Seluruh Data Secara Destruktif dan Terhubung ke Impor Google Sheets yang Tidak Kompatibel
- **ID temuan:** `DB-01`
- **Lokasi file:** `server/db/repository.ts:2308-2554`, `server.ts:80,1346-1365`, `src/components/AdminDashboard.tsx:546-553`, `src/components/GoogleSheetsView.tsx:313-317`, `src/lib/googleSheetsApi.ts:562-563`
- **Deskripsi masalah:**
  1. `importBackupTx` mengeksekusi `DELETE FROM service_orders; DELETE FROM customers; DELETE FROM technician_tokens;` (dan menghapus `technicians` bila disertakan) tanpa membuat backup darurat pra-restore terlebih dahulu.
  2. Proses restore menjatuhkan `idempotency_key` (`repository.ts:2421-2434`), menghasilkan `customerId` secara non-deterministik dengan `Math.random()` (`repository.ts:2452`), dan gagal total bila ukuran payload melebihi batas `3mb` Express JSON (`server.ts:80`).
  3. Lebih berbahaya lagi, tombol **"Impor Tab Ini ke SQLite"** di UI Google Sheets memanggil endpoint `importBackup` yang sama (`AdminDashboard.tsx:547-549`), sehingga mengimpor sheet akan menimpa/menghapus seluruh database dengan data parsial (`operationalCost = 0`, `technicianFee = 0` di `googleSheetsApi.ts:562-563`, kehilangan foto before/after, `tracking_code` berubah, dan seluruh token teknisi terhapus).
- **Tingkat risiko:** `Critical`
- **Dampak bisnis:** Kehilangan permanen data historis pelanggan, biaya operasional, komisi teknisi, foto bukti kerja, serta rusaknya tautan pelacakan pelanggan dan tautan portal teknisi yang sudah beredar.
- **Rekomendasi perbaikan:** Wajibkan pembuatan snapshot SQLite otomatis sebelum eksekusi restore; pisahkan mekanisme *Merge/Upsert dari Sheets* dari *Full Backup Restore* (melarang full wipe pada impor Sheets); preservasi `idempotency_key`, `tracking_code`, dan gunakan `crypto.randomUUID()` untuk ID entitas baru.
- **Test case yang diperlukan:**
  1. Uji `POST /api/admin/backup/import` dengan payload korup di baris tengah — pastikan rollback penuh terjadi dan data lama utuh 100%, serta snapshot pra-restore tersedia di disk.
  2. Uji impor data dari Google Sheets — pastikan foto, `tracking_code`, dan biaya operasional order lama yang tidak ada di tab Sheets tidak ikut terhapus.

---

### `DB-02`: Pola Write-on-Read N+1 di Dalam `getAllOrders()`
- **ID temuan:** `DB-02`
- **Lokasi file:** `server/db/repository.ts:688-705`, `server/auth.ts:335-386`
- **Deskripsi masalah:** Setiap pemanggilan `getAllOrders()` (yang dipanggil oleh `GET /api/admin/bootstrap`, `GET /api/admin/orders`, `POST /api/admin/technicians`, dan `DELETE /api/admin/technicians/:id`) menjalankan `ensureTechTokenForOrder(r.id, r.technician_id)` di dalam loop untuk setiap order yang memiliki teknisi. Fungsi ini melakukan query SELECT ke `technician_tokens` ditambah operasi dekripsi/enkripsi AES-256-GCM dan INSERT jika belum ada/revoked.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Selain menyebabkan bug gagalnya revoke token (`SEC-03`), pola ini menghasilkan N+1 query dan melakukan operasi tulis pada request HTTP `GET`, menurunkan throughput admin bootstrap secara tajam seiring bertambahnya jumlah ribuan order.
- **Rekomendasi perbaikan:** Pisahkan mutasi pencetakan token dari fungsi baca. Gunakan `LEFT JOIN` atau satu batch query ke `technician_tokens` (hanya status/metadata tanpa auto-INSERT) di dalam `getAllOrders()`.
- **Test case yang diperlukan:**
  1. Benchmark query `getAllOrders()` dengan 1.000 order — pastikan jumlah query SQL konstan (`O(1)` atau maksimal 2 query), bukan `O(N)`, dan zero `INSERT`/`UPDATE` terjadi saat request `GET`.

---

### `DB-03`: Tabel `audit_events` dan `sheets_sync_queue` Tanpa Proteksi Immutability Tingkat DB maupun Kebijakan Retensi
- **ID temuan:** `DB-03`
- **Lokasi file:** `server/db/database.ts:173-187,480-494`, `server/db/adisValidator.ts:168`
- **Deskripsi masalah:** `audit_events` diklaim sebagai append-only ledger (`adisValidator.ts:168`), namun di tingkat SQLite tidak ada trigger `BEFORE UPDATE` dan `BEFORE DELETE` untuk mencegah modifikasi/penghapusan riwayat audit (kecuali `resetSampleDataTx`). Selain itu, baik `audit_events` maupun `sheets_sync_queue` tidak memiliki kebijakan arsip/pembersihan (`synced` rows menumpuk selamanya).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Jejak audit finansial dan operasional tidak terjamin anti-tamper di level database, sementara pertumbuhan tak terbatas `sheets_sync_queue` dan `audit_events` memperlambat query dan memperbesar ukuran file SQLite.
- **Rekomendasi perbaikan:** Tambahkan trigger SQLite `BEFORE UPDATE` dan `BEFORE DELETE` (`RAISE(ABORT, ...)`) pada `audit_events` (dengan arsitektur arsip berkala bila diperlukan), serta tambahkan job pembersihan periodik untuk entri `sheets_sync_queue` berstatus `synced` yang lebih tua dari 30 hari.
- **Test case yang diperlukan:**
  1. Uji query `UPDATE` dan `DELETE` langsung terhadap `audit_events` di SQLite — pastikan ditolak oleh trigger.
  2. Uji pembersihan antrean `synced` berumur >30 hari tanpa menghapus item `pending`/`failed`.

---

### `DB-04`: Tidak Adanya `CHECK` Constraint Konsistensi Harga dan Pembayaran di `service_orders`
- **ID temuan:** `DB-04`
- **Lokasi file:** `server/db/database.ts:394-436`
- **Deskripsi masalah:** Tabel `service_orders` hanya memeriksa nilai non-negatif (`>= 0`) pada kolom harga/diskon/pembayaran, tetapi tidak menegakkan integritas relasional antar kolom secara skema, seperti `total_price = MAX(0, base_price + condition_cost - discount)` maupun `paid_amount <= total_price` (kecuali skenario kelebihan bayar yang memang tercatat eksplisit).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Jika terjadi bug kode atau injeksi import JSON yang cacat, database dapat menyimpan nilai total tagihan yang tidak cocok dengan rincian biaya maupun pembayaran lunas dengan nominal nol/berlebih tanpa ditolak oleh constraint database.
- **Rekomendasi perbaikan:** Tambahkan migrasi terencana (dengan validasi data eksisting dan rollback plan) yang menambahkan `CHECK` constraint konsistensi aritmetika dan status pembayaran pada `service_orders`, serta sinkronkan dengan aturan bisnis di ADIS validator.
- **Test case yang diperlukan:**
  1. Uji `INSERT`/`UPDATE` ke `service_orders` dengan `total_price` tidak sama dengan `MAX(0, base_price + condition_cost - discount)` — pastikan SQLite melempar constraint error.

---

### `DB-05`: Query Integritas ADIS Mengabaikan Filter `WHERE is_test = 0`
- **ID temuan:** `DB-05`
- **Lokasi file:** `server/db/adisValidator.ts:245-253,329-407`
- **Deskripsi masalah:** Meskipun ringkasan umum ADIS memfilter `WHERE is_test = 0` pada `serviceOrders` (`245`) dan `validOrdersCount` (`249`), seluruh query pengecekan integritas (`arithmeticMismatchCount`, `paymentMismatchCount`, `orphanCustomerOrders`, `orphanCategoryOrders`, `orphanTechnicianOrders`, `duplicateInvoiceCount`, serta iterasi kelengkapan `orderRows` pada baris `329-407`) tidak memakai `WHERE is_test = 0`.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Order simulasi/uji (`ORDER UJI`) dapat mengotori atau memicu alarm palsu (false positive) pada skor kesehatan data produksi di ADIS, atau menyebabkan selisih angka antara jumlah order valid dengan detail temuan ADIS.
- **Rekomendasi perbaikan:** Terapkan filter konsisten `WHERE is_test = 0` di seluruh query integritas dan completeness ADIS produksi, dan bila diperlukan tampilkan metrik jumlah order uji secara terpisah.
- **Test case yang diperlukan:**
  1. Buat satu `ORDER UJI` (`is_test = 1`) dengan data tidak lengkap dan verifikasi skor kesehatan ADIS produksi tetap akurat 100% tanpa mencampur `is_test = 1`.

---

### `DB-06`: Inkonsistensi Pembersihan Tabel saat Reset dan Eksekusi Backfill Berulang Setiap Startup
- **ID temuan:** `DB-06`
- **Lokasi file:** `server/db/database.ts:513-532,614-621`, `server/db/repository.ts:2556-2559`
- **Deskripsi masalah:** `seedDatabaseIfEmpty(db, true)` menghapus isi tabel inti namun tidak membersihkan `sheets_sync_queue` yang masih tertinggal dengan `order_id` lama. Di sisi lain, `backfillTrackingCodes(db)` dipanggil di setiap startup proses Node alih-alih cukup dijalankan satu kali pada migrasi.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Setelah reset data awal, worker Sheets masih memproses antrean usang dari data sebelum reset; dan fungsi startup memindai `service_orders` terus-menerus setiap restart server.
- **Rekomendasi perbaikan:** Pastikan reset/seeding eksplisit juga menangani pembersihan `sheets_sync_queue` secara transaksional (dan dibatasi hanya di lingkungan non-produksi), serta pindahkan backfill ke migrasi sekali jalan yang tercatat di `schema_migrations`.
- **Test case yang diperlukan:**
  1. Jalankan `resetSampleDataTx` lalu cek `sheets_sync_queue` — pastikan tidak ada antrean yatim dari order lama.
  2. Verifikasi `schema_migrations` mencatat backfill dan startup kedua tidak menjalankan update backfill lagi.

---

### `DB-07`: Penulisan Backup Disk Tidak Atomik, Perbedaan Zona Waktu Nama File, dan Ketiadaan Backup Biner SQLite
- **ID temuan:** `DB-07`
- **Lokasi file:** `server/db/backup.ts:19-25,60-61`, `server.ts:1317`
- **Deskripsi masalah:** `backup.ts` menulis file JSON langsung menggunakan `fs.writeFileSync` tanpa pola *write-to-temp + fsync + rename* yang atomik, serta memakai tanggal lokal OS (`getTodayDateISO`), sedangkan endpoint ekspor `server.ts:1317` memakai UTC (`toISOString().slice(0, 10)`). Selain itu, seluruh backup hanya berupa dump JSON parsial (tidak menyertakan `app_settings`, `admin_sessions`, `audit_events`, dan `sheets_sync_queue`), bukan snapshot biner konsisten SQLite (`VACUUM INTO`).
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Crash server di tengah penulisan backup menghasilkan file JSON korup, nama file ekspor harian tidak sinkron di batas pergantian hari WIB vs UTC, dan pemulihan pasca-insiden kehilangan seluruh `audit_events` dan pengaturan sistem.
- **Rekomendasi perbaikan:** Gunakan `VACUUM INTO` (atau `.backup()`) ke file sementara lalu rename atomik untuk snapshot biner SQLite lengkap, seragamkan penamaan tanggal ke `Asia/Jakarta` (WIB), dan lengkapi dump JSON dengan metadata versi skema serta tabel konfigurasi non-sensitif.
- **Test case yang diperlukan:**
  1. Uji pembuatan backup biner SQLite (`VACUUM INTO`) saat ada transaksi tulis berjalan — verifikasi hasil file lulus `PRAGMA integrity_check`.
  2. Uji pada jam 01:00 WIB (18:00 UTC H-1) — pastikan nama file backup server & ekspor konsisten memakai tanggal WIB yang sama.

---

### `DB-08`: Direktori Database Runtime `3000/` Tidak Tercakup dalam `.gitignore`
- **ID temuan:** `DB-08`
- **Lokasi file:** `.gitignore:9`, `server/db/database.ts:7-10`
- **Deskripsi masalah:** `.gitignore` hanya mengecualikan folder `data/`, sementara lingkungan preview/dev menggunakan `KSB_DATA_DIR=3000`, menciptakan `3000/ksb_ops.sqlite`, `ksb_ops.sqlite-wal`, `ksb_ops.sqlite-shm`, dan `3000/backups/` di dalam root repository.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Risiko besar data operasional atau file `.sqlite*` yang sedang terkunci tidak sengaja ter-commit ke GitHub (`git add .`), membocorkan data pelanggan dan merusak konsistensi WAL antar mesin.
- **Rekomendasi perbaikan:** Pindahkan default dev data directory ke bawah `.local-data/` atau `data/`, dan tambahkan pola `*.sqlite*`, `3000/`, serta `backups/` ke `.gitignore`.
- **Test case yang diperlukan:**
  1. Jalankan `git status` saat server dev berjalan — pastikan file `.sqlite`, `-wal`, `-shm`, dan folder backup tidak muncul sebagai untracked files.

---

### `DB-09`: Generasi Nomor Invoice Mengandalkan Full-Prefix Scan di JavaScript
- **ID temuan:** `DB-09`
- **Lokasi file:** `server/db/repository.ts:738-751`
- **Deskripsi masalah:** `generateNextInvoiceTx` membaca seluruh `invoice_number` untuk hari tersebut (`LIKE 'KSB-YYMMDD-%'`) dan mem-parsing suffix angka di JavaScript. Jika terjadi format non-standar dari data impor (misal karakter non-angka setelah tanda hubung) atau jika di masa depan aplikasi bermigrasi ke multi-writer database, logika ini berpotensi memicu collision atau `NaN`.
- **Tingkat risiko:** `Low`
- **Dampak bisnis:** Kegagalan pembuatan order baru akibat bentrok `UNIQUE` constraint `invoice_number` saat volume harian meningkat atau setelah impor data historis.
- **Rekomendasi perbaikan:** Gunakan tabel sequence atomik harian (`invoice_sequences(date_key PRIMARY KEY, last_seq)`) yang di-increment secara atomik di dalam transaksi (`INSERT ... ON CONFLICT DO UPDATE SET last_seq = last_seq + 1 RETURNING last_seq`).
- **Test case yang diperlukan:**
  1. Jalankan 20 pemesanan publik konkuren secara bersamaan pada hari yang sama — pastikan seluruh nomor invoice unik berurutan tanpa error SQLITE_CONSTRAINT.
