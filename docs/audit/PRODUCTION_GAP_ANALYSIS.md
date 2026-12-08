# PRODUCTION GAP ANALYSIS — KITA SIAP BANTU

**Tanggal Audit:** 2026-12-04  
**Scope Audit:** Bagian H — Kompatibilitas Node.js & SQLite, Production Build, Konfigurasi Express, Persistent Storage, Kompatibilitas Cloud Run, Environment Variables, Logging, Monitoring, Testing & Operasional  
**Status Kelayakan Produksi Saat Ini:** **NO-GO (BELUM LAYAK PRODUKSI)**

---

## 1. Ringkasan Eksekutif Kesiapan Produksi

Aplikasi **KITA SIAP BANTU** belum siap digunakan untuk menerima data pelanggan asli maupun lalu lintas produksi publik/perusahaan. Meskipun logika operasional inti sudah berjalan baik di lingkungan preview single-node, memindahkan sistem apa adanya ke produksi (terutama **Google Cloud Run**) berisiko menyebabkan **hilangnya data transaksi secara mendadak saat container restart/redeploy**, **pengambilalihan akses admin pada deployment kosong**, **kebutaan operasional akibat ketiadaan logging terstruktur/monitoring**, serta **tidak adanya jaring pengaman pengujian otomatis (0 test)**.

---

## 2. Daftar Gap Kesiapan Produksi (`GAP-01` s/d `GAP-10`)

### `GAP-01`: Arsitektur Stateful Single-Instance Tidak Kompatibel dengan Horizontal Scaling Cloud Run
- **ID temuan:** `GAP-01`
- **Lokasi file:** `server.ts:74-76,104-109,869-900`, `server/db/database.ts:7-43`, `server/integrations/googleSheetsMirror.ts`
- **Deskripsi masalah:** Seluruh komponen kritis bersifat *in-process* dan stateful: database `node:sqlite` di disk lokal, `sseClients` (`Set`) di memori, 6 bucket rate-limiter (`Map`) di memori, serta background scheduler backup & Sheets sync di proses Express yang sama. Pada Cloud Run, kontainer bersifat ephemeral (data disk hilang saat revisi baru atau scale-to-zero kecuali memakai Cloud Run volume mount khusus, yang itupun **melarang** multi-instance menulis ke file SQLite WAL yang sama).
- **Tingkat risiko:** `Critical`
- **Dampak bisnis:** Auto-scaling Cloud Run ke >1 instance memicu korup/lock error pada SQLite (`SQLITE_BUSY`), SSE gagal terkirim antar instance, rate limit terbelah, dan tanpa volume persisten data pesanan pelanggan asli hilang total saat container restart.
- **Rekomendasi perbaikan:** Untuk fase awal produksi Cloud Run berbasis SQLite: kunci `--max-instances=1` (dan `--min-instances=1` agar scheduler/SSE stabil) dengan Cloud Storage FUSE/persistent disk yang teruji (atau pisahkan ke managed database seperti Cloud SQL PostgreSQL + Cloud Memorystore/Redis saat scale >1 instance dalam roadmap 5 tahun).
- **Test case yang diperlukan:**
  1. Uji siklus stop-start / redeploy container produksi — verifikasi data order, session, dan backup tetap utuh setelah container baru menyala.

---

### `GAP-02`: Ketiadaan Total Automated Testing Suite dan CI/CD Pipeline
- **ID temuan:** `GAP-02`
- **Lokasi file:** `package.json:6-13`
- **Deskripsi masalah:** Tidak ada skrip `test`, unit test, integration test API, test migrasi database, maupun E2E test di seluruh repository, serta tidak terdapat workflow CI (`.github/workflows`) untuk memvalidasi build, lint, audit dependensi, dan tes sebelum rilis.
- **Tingkat risiko:** `Critical`
- **Dampak bisnis:** Setiap perbaikan bug atau penambahan kategori layanan baru di masa depan sangat berisiko merusak kalkulasi harga, otorisasi admin, atau integrasi tanpa terdeteksi sebelum pelanggan terdampak di produksi.
- **Rekomendasi perbaikan:** Bangun test suite bertahap (Vitest/Node test runner untuk logika tarif/ADIS/auth/repository + Supertest untuk endpoint API + Playwright untuk alur booking & admin) dan wajibkan eksekusi otomatis melalui GitHub Actions pada setiap Pull Request.
- **Test case yang diperlukan:**
  1. Pipeline CI menjalankan `npm run lint`, `npm run build`, `npm audit`, dan minimal test suite kritis (authz, kalkulasi tarif, concurrency booking, backup/restore) dengan status lulus.

---

### `GAP-03`: Tidak Ada Validasi Environment Variables Wajib (Fail-Fast) saat Booting Produksi
- **ID temuan:** `GAP-03`
- **Lokasi file:** `server.ts:68-80`, `server/auth.ts:38-47,96-109`
- **Deskripsi masalah:** Ketika dijalankan dengan `NODE_ENV=production`, server tetap menyala secara diam-diam walaupun variabel keamanan penting kosong (`KSB_ADMIN_PASSCODE`, `KSB_SESSION_SECRET`, `KSB_WEBHOOK_SECRET`, `PUBLIC_BASE_URL`, `KSB_DATA_DIR`). Akibatnya, mode setup terbuka publik (`SEC-02`) dan master key AES teknisi jatuh tersimpan di database (`SEC-03`).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Kesalahan konfigurasi deployment Cloud Run langsung mengekspos sistem pada pengambilalihan admin dan kebocoran kunci enkripsi tanpa peringatan dini.
- **Rekomendasi perbaikan:** Tambahkan modul validasi environment startup yang memeriksa variabel wajib di `NODE_ENV=production` dan menghentikan startup (`process.exit(1)`) dengan pesan konfigurasi yang jelas (tanpa mencetak nilai secret) bila persyaratan minimum produksi belum terpenuhi.
- **Test case yang diperlukan:**
  1. Jalankan server dengan `NODE_ENV=production` tanpa `KSB_SESSION_SECRET` atau konfigurasi auth aman — pastikan proses gagal start secara deterministik dengan kode keluar non-nol.

---

### `GAP-04`: Endpoint `/api/health` Bersifat Dangkal (Tidak Memeriksa Kesiapan Database & Disk)
- **ID temuan:** `GAP-04`
- **Lokasi file:** `server.ts:411-413`
- **Deskripsi masalah:** `GET /api/health` hanya mengembalikan `{ ok: true }` secara statis tanpa menguji apakah koneksi SQLite masih responsif (`SELECT 1`), apakah disk data dapat ditulis, atau apakah worker dalam kondisi sehat.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Load balancer atau Cloud Run menganggap kontainer sehat dan tetap mengarahkan trafik pelanggan meskipun file database terkunci, korup, atau penyimpanan penuh.
- **Rekomendasi perbaikan:** Pisahkan endpoint `/api/health` (liveness) dan `/api/ready` (readiness) yang mengeksekusi query ringan `SELECT 1` serta memverifikasi akses baca/tulis direktori data sebelum menyatakan status HTTP 200.
- **Test case yang diperlukan:**
  1. Simulasikan database closed/locked — pastikan `/api/ready` mengembalikan HTTP 503.

---

### `GAP-05`: Logging Tidak Terstruktur serta Tidak Ada Request Tracing, APM, dan Alerting
- **ID temuan:** `GAP-05`
- **Lokasi file:** `server.ts:1459-1461`, seluruh `server/**/*.ts`
- **Deskripsi masalah:** Pencatatan log hanya memakai `console.log` dan `console.error` polos. Tidak ada HTTP access logger, correlation/request ID, error stack aggregation, metrik latensi, maupun alert kegagalan antrean Google Sheets, kegagalan backup, atau lonjakan HTTP 401/429/500.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Saat pelanggan melaporkan gagal checkout atau integrasi Google Sheets berhenti, tim engineering tidak memiliki jejak kronologis untuk mendiagnosis akar masalah maupun mengetahui insiden secara proaktif.
- **Rekomendasi perbaikan:** Terapkan structured JSON logging (mis. `pino`) yang kompatibel dengan Cloud Logging (menyertakan `severity`, `requestId`, `method`, `path`, `status`, `latencyMs`, dengan redaksi ketat field sensitif seperti cookie/token/passcode), serta pasang alerting pada error 5xx dan kegagalan worker.
- **Test case yang diperlukan:**
  1. Kirim request API sukses dan error — verifikasi output log berupa JSON satu baris dengan `requestId` dan dipastikan tidak mengandung cookie, passcode, maupun token teknisi.

---

### `GAP-06`: Strategi Backup & Disaster Recovery Belum Teruji dan Terbatas pada Disk Lokal
- **ID temuan:** `GAP-06`
- **Lokasi file:** `server/db/backup.ts:1-131`, `server.ts:80,1314-1365`
- **Deskripsi masalah:** Backup harian disimpan di direktori lokal yang sama dengan database utama (`<KSB_DATA_DIR>/backups/`), belum dienkripsi, tidak terhubung ke Cloud Storage (off-site immutable backup), dan pemulihan via endpoint web terhalang batas payload 3 MB serta risiko `importBackupTx` (`DB-01`).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Kerusakan volume atau penghapusan direktori data tunggal langsung melenyapkan baik database aktif maupun seluruh cadangannya sekaligus (*single point of failure*).
- **Rekomendasi perbaikan:** Terapkan backup SQLite biner (`VACUUM INTO`) terenkripsi yang diunggah otomatis setiap hari ke bucket off-site (mis. Google Cloud Storage dengan object versioning), dan uji prosedur *Disaster Recovery Drill* (restore ke instance baru) secara berkala.
- **Test case yang diperlukan:**
  1. Lakukan simulasi pemulihan penuh dari salinan backup off-site ke container baru yang kosong dan verifikasi 100% lulus pemeriksaan ADIS.

---

### `GAP-07`: Absennya Graceful Shutdown (`SIGTERM` / `SIGINT`) untuk SQLite WAL dan Koneksi Aktif
- **ID temuan:** `GAP-07`
- **Lokasi file:** `server.ts:74-76,1459-1464`
- **Deskripsi masalah:** `server.ts` tidak mendaftarkan handler `process.on('SIGTERM')` atau `process.on('SIGINT')`. Saat Cloud Run menghentikan container saat deploy ulang atau idle, proses Express berhenti mendadak tanpa menutup HTTP server, koneksi SSE, interval worker, maupun menjalankan `PRAGMA wal_checkpoint(TRUNCATE)` dan `db.close()`.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Berpotensi memutus request booking yang sedang berjalan di tengah jalan atau meninggalkan file `-wal` SQLite belum ter-checkpoint saat container dimatikan paksa.
- **Rekomendasi perbaikan:** Implementasikan handler `SIGTERM`/`SIGINT` yang menghentikan penerimaan koneksi baru (`server.close()`), menghentikan timer/scheduler, menutup koneksi SSE secara rapi, menjalankan WAL checkpoint & `db.close()`, lalu keluar dengan batas timeout aman (mis. <8 detik sesuai window grace Cloud Run).
- **Test case yang diperlukan:**
  1. Kirim sinyal `SIGTERM` saat server berjalan dan ada klien SSE terhubung — pastikan seluruh timer berhenti, WAL ter-checkpoint, dan proses keluar dengan kode `0` dalam <3 detik.

---

### `GAP-08`: `.env.example` Tidak Lengkap dan Mengandung Variabel Usang
- **ID temuan:** `GAP-08`
- **Lokasi file:** `.env.example:1-37`
- **Deskripsi masalah:** `.env.example` belum mendokumentasikan `KSB_SESSION_SECRET` (kunci krusial untuk enkripsi token teknisi di `server/auth.ts:38`), `NODE_ENV`, `PORT`, maupun `TZ=Asia/Jakarta`, dan masih mencantumkan `GEMINI_API_KEY` yang tidak dipakai oleh server maupun frontend.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Operator atau developer baru yang menyalin `.env.example` akan melewatkan variabel keamanan kritis `KSB_SESSION_SECRET` dan konfigurasi zona waktu `Asia/Jakarta`.
- **Rekomendasi perbaikan:** Perbarui `.env.example` agar memuat seluruh variabel aktif yang dibutuhkan produksi beserta keterangan yang akurat, dan singkirkan placeholder yang tidak terpakai.
- **Test case yang diperlukan:**
  1. Audit sinkronisasi seluruh pemanggilan `process.env.*` di kode sumber terhadap daftar di `.env.example` — pastikan cakupan 100%.

---

### `GAP-09`: Penyimpanan Foto Base64 Inline di SQLite Menghambat Performa dan Skala
- **ID temuan:** `GAP-09`
- **Lokasi file:** `server/db/database.ts:421-422`, `server/db/repository.ts:1049-1051`, `src/components/TechnicianPortalView.tsx:24-66`
- **Deskripsi masalah:** Foto dokumentasi sebelum/sesudah pekerjaan disimpan sebagai string JSON base64 berukuran besar langsung di kolom `TEXT` tabel `service_orders`. Setiap kali admin memuat `GET /api/admin/bootstrap`, seluruh string base64 dari seluruh histori order dikirim dalam satu payload JSON besar.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Ketika jumlah order mencapai ribuan dengan rata-rata 4–8 foto, ukuran database dan respons bootstrap akan melonjak ke ratusan MB sehingga dashboard admin menjadi lambat, boros bandwidth, dan rentan crash browser.
- **Rekomendasi perbaikan:** Simpan file gambar ke Object Storage (Cloud Storage / S3) dan simpan hanya URL/path terotorisasi pada tabel terpisah (`order_photos`), serta sajikan daftar order di admin secara paginated tanpa memuat blob gambar sampai drawer detail dibuka.
- **Test case yang diperlukan:**
  1. Simulasikan 500 order masing-masing dengan 4 foto — pastikan payload `GET /api/admin/orders` (daftar ringkas) tetap kecil (<500 KB) dan cepat dimuat.

---

### `GAP-10`: Model Autentikasi Single-Admin Passcode Belum Mendukung RBAC, Akuntabilitas Operator, dan Pemulihan Akses
- **ID temuan:** `GAP-10`
- **Lokasi file:** `server/auth.ts:166-314`, `server/db/repository.ts:1561`
- **Deskripsi masalah:** Seluruh pengaksesan dashboard admin menggunakan satu passcode bersama tanpa username, peran (Owner, Finance, CS/Dispatcher), maupun pencatatan identitas staf pada `audit_events` (`actor` selalu `'admin'`). Selain itu tidak tersedia mekanisme pemulihan akses terkontrol selain mengubah env `KSB_ADMIN_PASSCODE` atau menghapus/memodifikasi baris DB secara manual.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Seiring bisnis bertumbuh menjadi perusahaan multi-layanan dengan staf CS/keuangan/operasional terpisah, tidak mungkin membatasi akses hapus order/ubah tarif/ekspor database hanya ke Owner atau melacak siapa yang melakukan perubahan data.
- **Rekomendasi perbaikan:** Rancang skema tabel `admin_users` (email/username, password hash individual, role `owner | admin_ops | cs | finance`, status aktif) dan catat `actor_id` nyata pada setiap baris `audit_events`.
- **Test case yang diperlukan:**
  1. Login sebagai staf CS dan coba panggil `DELETE /api/admin/orders/:id` atau `PUT /api/admin/tariffs/:id` — pastikan server menolak dengan HTTP 403 Forbidden dan `audit_events` mencatat ID aktor yang tepat.

---

## 3. Matriks Ringkasan Temuan & Keputusan Kesiapan (`GO / NO-GO`)

| Laporan | Critical | High | Medium | Low | Total |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `SYSTEM_AUDIT.md` | 0 | 0 | 5 | 2 | **7** |
| `SECURITY_AUDIT.md` | 2 | 5 | 4 | 0 | **11** |
| `DATABASE_AUDIT.md` | 1 | 4 | 3 | 1 | **9** |
| `BUG_REPORT.md` | 0 | 6 | 5 | 1 | **12** |
| `PRODUCTION_GAP_ANALYSIS.md` | 2 | 4 | 4 | 0 | **10** |
| **TOTAL TEMUAN** | **5** | **19** | **21** | **4** | **49** |

### Keputusan Resmi: **NO-GO (BELUM LAYAK PRODUKSI)**
Aplikasi **dilarang** menerima data pelanggan asli atau diarahkan dari domain resmi publik sebelum seluruh temuan **Critical (5)** dan **High (19)** diselesaikan dan diverifikasi melalui test case otomatis.

---

## 4. Roadmap Remediasi Bertahap (Rekomendasi Fase Berikutnya)

1. **Prioritas P0 — Keamanan & Perlindungan Data (Wajib Sebelum Publikasi)**
   - Perbaiki `SEC-01` (validasi IP rate limiter via `req.ip` & bounded memory).
   - Perbaiki `SEC-02` & `GAP-03` (tutup first-boot admin takeover + fail-fast env check di produksi).
   - Perbaiki `SEC-03` & `DB-02` (hentikan auto-minting token teknisi pada `GET`, wajibkan `KSB_SESSION_SECRET` eksternal).
   - Perbaiki `DB-01` & `BUG-12` (amankan restore backup dengan pra-snapshot, pisahkan jalur impor Sheets, perbaiki limit kolom `A1:R500`).
2. **Prioritas P1 — Integritas Bisnis, Bug Kritis, dan Sinkronisasi**
   - Perbaiki `BUG-01`, `BUG-02`, `BUG-03`, `BUG-04` (rollback mutasi & toast akurat, debounce/save Master Tarif, state machine order, kapasitas slot atomik di transaksi).
   - Perbaiki `SEC-04`, `SEC-05`, `SEC-06`, `SEC-07` (ketatkan cookie/headers, validasi skema publik/non-`isTest`, rate limit change-password, cegah formula injection CSV/Sheets).
   - Perbaiki `DB-03`, `DB-04`, `DB-05`, `BUG-05`, `BUG-06` (proteksi `audit_events`, filter konsisten `is_test = 0`, penyatuan skema Google Sheets tanpa clear-before-write).
3. **Prioritas P2 — Infrastruktur Produksi, Testing, dan Skalabilitas**
   - Selesaikan `GAP-02` (automated test suite & CI), `GAP-01`/`GAP-04`/`GAP-05`/`GAP-06`/`GAP-07` (build server terkompilasi `SYS-03`, readiness probe, structured logging, graceful shutdown, off-site encrypted backup), serta optimasi media & RBAC (`GAP-09`, `GAP-10`).
