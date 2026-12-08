# OWNER DECISIONS REQUIRED
## KITA SIAP BANTU — Daftar Keputusan Bisnis & Kebijakan Operasional (12 Item)

**Status:** `OWNER DECISION REQUIRED — WAJIB DIPUTUSKAN SEBELUM GO-LIVE & PHASE 4 IMPLEMENTATION`  
**Prinsip:** Tidak satu pun dari 12 aturan bisnis di bawah ini dipaksakan ke sistem aktif secara sepihak oleh tim engineering tanpa persetujuan pemilik KITA SIAP BANTU.

---

### 1. Batas Hari Booking ke Depan
- **Masalah:** Berapa jauh pelanggan publik dapat memesan jadwal layanan ke depan dari hari ini.
- **Kondisi Saat Ini:** Hardcoded maksimal `180` hari ke depan di `/server/db/repository.ts:835`.
- **Alternatif:** (A) 30 hari | (B) 60 hari | (C) 90 hari | (D) Tetap 180 hari.
- **Dampak Sistem:** Validasi `createPublicOrderTx` dan kalender ketersediaan form publik.
- **Risiko:** Terlalu pendek -> menolak pesanan korporat/acara terjadwal; terlalu panjang -> tarif layanan berisiko sudah berubah sebelum hari pengerjaan.
- **Rekomendasi Teknis:** **60 atau 90 hari** untuk layanan rumah tangga reguler agar tarif tetap relevan.
- **Keputusan Diperlukan:** Pilih angka batas hari maksimal dan apakah bisa dikonfigurasi dari Pengaturan Admin.

### 2. Jam Operasional Layanan
- **Masalah:** Penetapan jam buka, jam istirahat, dan jam slot terakhir teknisi di lapangan.
- **Kondisi Saat Ini:** `STANDARD_BOOKING_SLOTS` hardcoded `['08:00','09:00','10:00','11:00','13:00','14:00','15:00','16:00']` (`repository.ts:3267-3276`, tanpa `12:00`).
- **Alternatif:** (A) Tetap 08:00–16:00 (istirahat 12:00) | (B) Diperpanjang 08:00–18:00 | (C) Hari kerja vs akhir pekan berbeda.
- **Dampak Sistem:** Dropdown jam di `/pesan`, API `/api/public/availability`, dan penjadwalan admin.
- **Risiko:** Pesanan masuk di luar jam kerja teknisi menimbulkan komplain pembatalan.
- **Rekomendasi Teknis:** Tetap gunakan slot jam tetap + jadikan daftar slot dapat dikonfigurasi oleh owner di `system_settings`.
- **Keputusan Diperlukan:** Konfirmasi jam kerja resmi, hari libur/Minggu, dan kebijakan slot istirahat.

### 3. Slot & Kapasitas Booking Harian
- **Masalah:** Apakah kapasitas order per slot dihitung berdasarkan jumlah teknisi aktif penuh atau perlu buffer pengaman.
- **Kondisi Saat Ini:** `availableCount = activeTechCount - bookedCount` pada jam tersebut (`repository.ts:3312`).
- **Alternatif:** (A) 1 teknisi aktif = 1 slot per jam | (B) Maksimal X order/hari per teknisi (misal maks 3 pekerjaan/hari) | (C) Buffer kapasitas cadangan (misal `activeTech - 1`).
- **Dampak Sistem:** Query `getPublicAvailabilityForDate()` dan validasi booking publik agar tidak overbooking.
- **Risiko:** Overbooking jika satu pekerjaan butuh > 2 jam (misal jasa pindahan atau bongkar pasang AC).
- **Rekomendasi Teknis:** **Opsi B / Durasi per Kategori** — minimal tetapkan batas maksimal pekerjaan harian per teknisi selain kuota per jam.
- **Keputusan Diperlukan:** Pilih metode pembatasan kapasitas slot harian.

### 4. Kapasitas Global vs Spesialisasi Teknisi & Waktu Tempuh
- **Masalah:** Ketersediaan jadwal saat ini menghitung seluruh teknisi aktif secara global, bukan yang memiliki keahlian kategori tersebut atau memperhitungkan jarak/waktu tempuh.
- **Kondisi Saat Ini:** `SELECT COUNT(*) FROM technicians WHERE is_active = 1` tanpa filter `specialty_category_ids` (`repository.ts:3287-3291`).
- **Alternatif:** (A) Kapasitas global sementara (teknisi lintas-keahlian) | (B) Filter sesuai `specialty_category_ids` teknisi | (C) Filter spesialisasi + blokir jeda 1 jam antar-area.
- **Dampak Sistem:** Logika `getPublicAvailabilityForDate()` perlu membaca kategori layanan (`?date=...&categoryId=...`).
- **Risiko:** Pelanggan memesan Cuci AC pada slot yang ternyata hanya tersedia teknisi Sedot Tungau/Angkut Barang.
- **Rekomendasi Teknis:** **Opsi B (Filter Spesialisasi)** untuk Fase 4 agar tidak menerima order tanpa teknisi berkompeten.
- **Keputusan Diperlukan:** Apakah kapasitas publik harus difilter per spesialisasi kategori layanan?

### 5. Kebijakan Pembatalan Order berstatus `DP`
- **Masalah:** Bagaimana perlakuan finansial jika order yang sudah membayar DP dibatalkan (`status = 'Dibatalkan'`).
- **Kondisi Saat Ini:** Secara skema (`ORDER_PAYMENT_INTEGRITY.md`), order `Dibatalkan` yang masih `paid_amount > 0` berkonflik dengan aturan kebersihan status `Belum Bayar` kecuali disertai transaksi `REFUND` atau kebijakan `FORFEIT` (hangus).
- **Alternatif:** (A) Dilarang membatalkan sebelum dilakukan transaksi `REFUND` / `REVERSAL` atau pencatatan `FORFEIT` eksplisit | (B) DP hangus 100% menjadi pendapatan pembatalan | (C) DP dikembalikan sebagian/penuh sesuai batas H-1.
- **Dampak Sistem:** Alur `updateOrderStatusTx` + `payment_ledger` + pelaporan ADIS pendapatan bersih.
- **Risiko:** Selisih kas/bank dengan catatan order di sistem apabila pembatalan langsung menghapus angka `paid_amount`.
- **Rekomendasi Teknis:** **Opsi A (Wajib Ledger Adjustment/Refund)** agar uang kas yang sempat masuk tetap tercatat di laporan akuntansi.
- **Keputusan Diperlukan:** Tetapkan aturan hangus vs refund DP serta alur persetujuan admin/owner.

### 6. Kebijakan Pembatalan Order berstatus `Lunas`
- **Masalah:** Perlakuan jika pelanggan yang sudah membayar lunas meminta pembatalan sebelum atau saat teknisi tiba.
- **Kondisi Saat Ini:** Constraint SQLite hanya memblokir status `Dibatalkan` ketika `paid_amount > 0` agar tidak ada dana tersembunyi tanpa kejelasan refund.
- **Alternatif:** (A) Wajib memproses transaksi `REFUND` penuh/sebagian (dipotong biaya survei/transport) di `payment_ledger` sebelum status diubah ke `Dibatalkan` | (B) Dialihkan ke reschedule jadwal tanpa pembatalan.
- **Dampak Sistem:** UI pembatalan di Admin Dashboard & validasi backend `service_orders` vs `payment_ledger`.
- **Risiko:** Sengketa pelanggan dan pencatatan pendapatan ganda.
- **Rekomendasi Teknis:** Wajibkan alur `REFUND` (dengan opsi potongan biaya kunjungan bila disetujui) tercatat sebagai baris baru di `payment_ledger`.
- **Keputusan Diperlukan:** Tentukan syarat pembatalan order lunas dan apakah ada potongan biaya kedatangan teknisi.

### 7. Mekanisme & Otorisasi Refund
- **Masalah:** Siapa yang berhak mengesahkan refund, batas nominalnya, dan metode bukti transfer baliknya.
- **Kondisi Saat Ini:** Ledger `payment_ledger` sudah mendukung tipe `REFUND` dan `REVERSAL` dengan syarat `reference_transaction_id` dan catatan wajib (`phase3LedgerAndInvoice.ts`), serta kandidat RBAC menempatkan `orders.refund_approve` hanya di `owner` dan `finance`.
- **Alternatif:** (A) Hanya `owner` | (B) `owner` dan `finance` (dengan batas nominal atau wajib referensi mutasi bank) | (C) Termasuk `administrator`.
- **Dampak Sistem:** Matriks RBAC aktif & form approval refund di Admin Dashboard.
- **Risiko:** Risiko fraud/kebocoran kas jika staf CS atau admin biasa bisa mencairkan refund sepihak.
- **Rekomendasi Teknis:** **Opsi B (`owner` atau `finance`)**, wajib mencantumkan alasan + ID transaksi awal.
- **Keputusan Diperlukan:** Tentukan role penyetuju refund dan bukti wajib yang harus dilampirkan.

### 8. Format Nomor Invoice Jangka Panjang
- **Masalah:** Evaluasi ketahanan format `KSB-YYMMDD-XXX` saat volume order harian meningkat di atas 999 order/hari atau saat arsip lintas tahun.
- **Kondisi Saat Ini:** Menggunakan `KSB-YYMMDD-XXX` (`invoice_sequences`, aman hingga ribuan/jutaan karena `padStart(3, '0')` otomatis menjadi 4 digit `1000` jika melebihi 999).
- **Alternatif:** (A) Pertahankan `KSB-YYMMDD-XXX` (`padStart(3)`) | (B) Ubah ke 4 digit tetap `KSB-YYMMDD-XXXX` | (C) Gunakan tahun 4 digit `KSB-YYYYMMDD-XXXX`.
- **Dampak Sistem:** `allocateNextInvoiceSequenceTx` (`phase3LedgerAndInvoice.ts`) dan template cetak invoice.
- **Risiko:** Mengubah format di tengah tahun dapat memengaruhi konsistensi arsip pembukuan jika tidak terdokumentasi cut-off tanggalnya.
- **Rekomendasi Teknis:** **Opsi A atau B** — `KSB-YYMMDD-XXX` sudah cukup dan aman karena urutan disimpan terpusat di tabel `invoice_sequences`.
- **Keputusan Diperlukan:** Pilih apakah format `KSB-YYMMDD-XXX` tetap dipakai hingga produksi penuh.

### 9. Struktur Role & Permission RBAC Multi-Operator
- **Masalah:** Saat bisnis tidak lagi dikelola 1 orang (pemilik = admin), pembagian wewenang staf perlu diaktifkan ke sistem login.
- **Kondisi Saat Ini:** Login admin masih passcode tunggal (`server/auth.ts`); kandidat 6 role dan 15 permission sudah disiapkan di `/server/security/rbacPolicy.ts` & `/docs/phase-3/RBAC_PERMISSION_MATRIX.md`.
- **Alternatif:** (A) Setujui matriks 6 role (`owner`, `administrator`, `finance`, `customer_service`, `operations`, `technician`) | (B) Sederhanakan dulu ke 3 role (`owner`, `admin_ops`, `technician`) | (C) Tetap single passcode sementara.
- **Dampak Sistem:** Penambahan tabel `operator_users`, halaman manajemen staf, dan middleware otorisasi di `/api/admin/*`.
- **Risiko:** Penundaan RBAC berarti staf berbagi password yang sama dan jejak audit tidak membedakan individu operator.
- **Rekomendasi Teknis:** **Opsi A atau B** sebelum menerima lebih dari 1 staf admin operasional.
- **Keputusan Diperlukan:** Tinjau dan tanda tangani perubahan yang diinginkan pada `/docs/phase-3/RBAC_PERMISSION_MATRIX.md`.

### 10. Kebijakan Retensi Audit Log (`audit_events`)
- **Masalah:** `audit_events` bersifat append-only (tidak dapat diubah/dihapus) sehingga ukurannya akan terus bertambah seiring pertumbuhan order.
- **Kondisi Saat Ini:** Tidak ada arsip/rotasi otomatis; seluruh event disimpan permanen di database operasional.
- **Alternatif:** (A) Simpan di DB aktif selama 2 tahun, lalu arsipkan ke GCS cold storage hingga 5–7 tahun | (B) Simpan permanen 5 tahun di DB utama | (C) 1 tahun aktif + arsip terenkripsi.
- **Dampak Sistem:** Job pengarsipan periodik dan biaya penyimpanan Cloud SQL di Phase 4.
- **Risiko:** Penghapusan tanpa arsip melanggar prinsip kepatuhan audit finansial; penyimpanan tanpa batas memengaruhi biaya indeks DB jangka panjang.
- **Rekomendasi Teknis:** **Opsi A (2 tahun aktif di DB + ekspor arsip tahunan terenkripsi ke GCS)**.
- **Keputusan Diperlukan:** Tentukan durasi retensi aktif dan retensi arsip total sesuai kebutuhan pajak/hukum usaha.

### 11. Kebijakan Retensi Backup & Snapshot
- **Masalah:** Menentukan berapa hari cadangan harian `.json.enc` dan pre-restore snapshot disimpan sebelum dibersihkan.
- **Kondisi Saat Ini:** Hardcoded `BACKUP_RETENTION_DAYS = 14` hari di `/server/db/backup.ts:9`, sedangkan pre-restore `.sqlite` snapshot belum memiliki pembersihan otomatis.
- **Alternatif:** (A) Harian 30 hari + Bulanan 12 bulan (GCS) | (B) Harian 14 hari + Mingguan 8 minggu | (C) Harian 7 hari saja.
- **Dampak Sistem:** Konfigurasi `BACKUP_RETENTION_DAYS`, lifecycle rule bucket GCS, dan pembersihan otomatis snapshot pra-restore yang sudah tua.
- **Risiko:** Retensi terlalu pendek tidak menolong jika kerusakan data baru disadari beberapa minggu kemudian; tanpa batas menghabiskan biaya storage.
- **Rekomendasi Teknis:** **Opsi A (Harian 30 hari + Bulanan 12 bulan untuk off-site GCS)**, dan purge otomatis snapshot pra-restore lokal > 7 hari.
- **Keputusan Diperlukan:** Tetapkan durasi retensi harian, bulanan, dan pembersihan pre-restore snapshot.

### 12. Kebijakan Retensi Foto Lapangan & Dokumen (`order_media`)
- **Masalah:** Foto before/after teknisi memiliki ukuran terbesar dalam sistem (~350KB–2MB per berkas).
- **Kondisi Saat Ini:** Disimpan sebagai Base64 di `service_orders` tanpa masa kedaluwarsa (`before_photos_json`, `after_photos_json`); tabel `order_media` + `StorageProvider` Phase 3 mendukung soft-delete (`deleted_at`) dan pembersihan orphan.
- **Alternatif:** (A) Simpan penuh 1 tahun setelah order selesai, lalu pindahkan ke kelas penyimpanan arsip (Nearline/Coldline GCS) atau hapus setelah masa garansi layanan | (B) Simpan permanen selama garansi (misal 90 hari) lalu hapus berkas biner sementara teks laporan tetap disimpan | (C) Simpan permanen selamanya.
- **Dampak Sistem:** Lifecycle policy bucket `KSB_GCS_MEDIA_BUCKET` dan biaya bulanan Cloud Storage.
- **Risiko:** Menghapus terlalu cepat menghilangkan bukti apabila pelanggan komplain pasca-pengerjaan; menyimpan selamanya tanpa kelas arsip menaikkan biaya storage.
- **Rekomendasi Teknis:** **Opsi A (1 tahun Standard/Nearline atau minimal sesuai masa garansi layanan + buffer sengketa)**.
- **Keputusan Diperlukan:** Tentukan masa garansi resmi layanan dan lama penyimpanan foto bukti kerja.
