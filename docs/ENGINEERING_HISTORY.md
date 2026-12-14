# ENGINEERING HISTORY — KITA SIAP BANTU

> **Notice (Historical Archive vs. Current Implementation Status):**
> This file consolidates all **60** historical audit, phase, Stage B, Sentinel, and environment remediation reports in verbatim chronological order.
> Individual sections reflect point-in-time findings at the date they were authored (including historical gaps later resolved in subsequent phases).
> For current active architecture and configuration behavior, refer to the root `README.md` and current topical docs under `docs/` (`API_SPECIFICATION.md`, `SECURITY_ARCHITECTURE.md`, `ENVIRONMENT_VARIABLE_REFERENCE.md`, `ENVIRONMENT_CONFIGURATION_MATRIX.md`, `ENVIRONMENT_SECURITY_AUDIT.md`, `BACKUP_AND_RECOVERY.md`, `TESTING_STRATEGY.md`, `GOOGLE_SHEETS_INTEGRATION.md`, `BUSINESS_RULES.md`).

**Total Archived Documents:** 60

---

## Table of Contents

### 1. Initial Repository & Security Audits (docs/audit/)
- [1. docs/audit/BUG_REPORT.md](#doc-1-docs-audit-bug-report-md)
- [2. docs/audit/DATABASE_AUDIT.md](#doc-2-docs-audit-database-audit-md)
- [3. docs/audit/PRODUCTION_GAP_ANALYSIS.md](#doc-3-docs-audit-production-gap-analysis-md)
- [4. docs/audit/SECURITY_AUDIT.md](#doc-4-docs-audit-security-audit-md)
- [5. docs/audit/SYSTEM_AUDIT.md](#doc-5-docs-audit-system-audit-md)

### 2. Phase 2 — Security Hardening, ADIS & Reliability (docs/phase-2/)
- [6. docs/phase-2/PHASE_2A_IMPLEMENTATION.md](#doc-6-docs-phase-2-phase-2a-implementation-md)
- [7. docs/phase-2/PHASE_2A_SECURITY_CHANGES.md](#doc-7-docs-phase-2-phase-2a-security-changes-md)
- [8. docs/phase-2/PHASE_2A_TEST_REPORT.md](#doc-8-docs-phase-2-phase-2a-test-report-md)
- [9. docs/phase-2/PHASE_2B_IMPLEMENTATION.md](#doc-9-docs-phase-2-phase-2b-implementation-md)
- [10. docs/phase-2/PHASE_2B_REMAINING_RISKS.md](#doc-10-docs-phase-2-phase-2b-remaining-risks-md)
- [11. docs/phase-2/PHASE_2B_SECURITY_CHANGES.md](#doc-11-docs-phase-2-phase-2b-security-changes-md)
- [12. docs/phase-2/PHASE_2B_TEST_REPORT.md](#doc-12-docs-phase-2-phase-2b-test-report-md)

### 3. Phase 3 — Production Build, Ledger, RBAC & Cloud Readiness (docs/phase-3/)
- [13. docs/phase-3/BACKUP_DISASTER_RECOVERY_PLAN.md](#doc-13-docs-phase-3-backup-disaster-recovery-plan-md)
- [14. docs/phase-3/BACKUP_RESTORE_TEST_REPORT.md](#doc-14-docs-phase-3-backup-restore-test-report-md)
- [15. docs/phase-3/BUILD_VERIFICATION_REPORT.md](#doc-15-docs-phase-3-build-verification-report-md)
- [16. docs/phase-3/CLOUD_INFRASTRUCTURE_ARCHITECTURE.md](#doc-16-docs-phase-3-cloud-infrastructure-architecture-md)
- [17. docs/phase-3/DATABASE_ARCHITECTURE.md](#doc-17-docs-phase-3-database-architecture-md)
- [18. docs/phase-3/DATA_RECONCILIATION_PLAN.md](#doc-18-docs-phase-3-data-reconciliation-plan-md)
- [19. docs/phase-3/FILE_STORAGE_ARCHITECTURE.md](#doc-19-docs-phase-3-file-storage-architecture-md)
- [20. docs/phase-3/INVOICE_SEQUENCE_DESIGN.md](#doc-20-docs-phase-3-invoice-sequence-design-md)
- [21. docs/phase-3/ORDER_PAYMENT_INTEGRITY.md](#doc-21-docs-phase-3-order-payment-integrity-md)
- [22. docs/phase-3/OWNER_DECISIONS_REQUIRED.md](#doc-22-docs-phase-3-owner-decisions-required-md)
- [23. docs/phase-3/PAYMENT_LEDGER_DESIGN.md](#doc-23-docs-phase-3-payment-ledger-design-md)
- [24. docs/phase-3/PHASE_3_BASELINE_AUDIT.md](#doc-24-docs-phase-3-phase-3-baseline-audit-md)
- [25. docs/phase-3/PHASE_3_FINAL_REPORT.md](#doc-25-docs-phase-3-phase-3-final-report-md)
- [26. docs/phase-3/POSTGRESQL_MIGRATION_READINESS.md](#doc-26-docs-phase-3-postgresql-migration-readiness-md)
- [27. docs/phase-3/PRODUCTION_BUILD_ARCHITECTURE.md](#doc-27-docs-phase-3-production-build-architecture-md)
- [28. docs/phase-3/PRODUCTION_ENVIRONMENT_SPEC.md](#doc-28-docs-phase-3-production-environment-spec-md)
- [29. docs/phase-3/RBAC_ARCHITECTURE.md](#doc-29-docs-phase-3-rbac-architecture-md)
- [30. docs/phase-3/RBAC_PERMISSION_MATRIX.md](#doc-30-docs-phase-3-rbac-permission-matrix-md)
- [31. docs/phase-3/SCHEMA_MIGRATION_PLAN.md](#doc-31-docs-phase-3-schema-migration-plan-md)
- [32. docs/phase-3/SQLITE_POSTGRES_MAPPING.md](#doc-32-docs-phase-3-sqlite-postgres-mapping-md)
- [33. docs/phase-3/UPLOAD_SECURITY_SPECIFICATION.md](#doc-33-docs-phase-3-upload-security-specification-md)

### 4. Phase 4 — Backup DR, Media & Constraints Hardening (docs/phase-4/)
- [34. docs/phase-4/BACKUP_DR_READINESS.md](#doc-34-docs-phase-4-backup-dr-readiness-md)
- [35. docs/phase-4/OWNER_DECISIONS_CLASSIFIED.md](#doc-35-docs-phase-4-owner-decisions-classified-md)
- [36. docs/phase-4/PHASE_4_FINAL_REPORT.md](#doc-36-docs-phase-4-phase-4-final-report-md)

### 5. Phase 5.x — Better Auth Hybrid Authentication Stage B (docs/phase-5x/)
- [37. docs/phase-5x/AUTHENTICATION_AUDIT.md](#doc-37-docs-phase-5x-authentication-audit-md)
- [38. docs/phase-5x/AUTHENTICATION_MIGRATION_PLAN.md](#doc-38-docs-phase-5x-authentication-migration-plan-md)
- [39. docs/phase-5x/AUTHENTICATION_THREAT_MODEL.md](#doc-39-docs-phase-5x-authentication-threat-model-md)
- [40. docs/phase-5x/STAGE_B_ACCEPTANCE_CHECKLIST.md](#doc-40-docs-phase-5x-stage-b-acceptance-checklist-md)
- [41. docs/phase-5x/STAGE_B_DATABASE_CHANGES.md](#doc-41-docs-phase-5x-stage-b-database-changes-md)
- [42. docs/phase-5x/STAGE_B_IMPLEMENTATION_REPORT.md](#doc-42-docs-phase-5x-stage-b-implementation-report-md)
- [43. docs/phase-5x/STAGE_B_REVIEW_REPORT.md](#doc-43-docs-phase-5x-stage-b-review-report-md)
- [44. docs/phase-5x/STAGE_B_REVIEW_ROLLBACK.md](#doc-44-docs-phase-5x-stage-b-review-rollback-md)
- [45. docs/phase-5x/STAGE_B_REVIEW_TEST_REPORT.md](#doc-45-docs-phase-5x-stage-b-review-test-report-md)
- [46. docs/phase-5x/STAGE_B_ROLLBACK_PLAN.md](#doc-46-docs-phase-5x-stage-b-rollback-plan-md)
- [47. docs/phase-5x/STAGE_B_TEST_REPORT.md](#doc-47-docs-phase-5x-stage-b-test-report-md)

### 6. Phase 5.x — Environment Security Remediation & Phase D1 (docs/phase-5x/environment-remediation/)
- [48. docs/phase-5x/environment-remediation/CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN.md](#doc-48-docs-phase-5x-environment-remediation-checkpoint-3-backup-encryption-design-md)
- [49. docs/phase-5x/environment-remediation/CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN_REVISION.md](#doc-49-docs-phase-5x-environment-remediation-checkpoint-3-backup-encryption-design-revision-md)
- [50. docs/phase-5x/environment-remediation/CHECKPOINT_3_BETTER_AUTH_DESIGN_REVISION.md](#doc-50-docs-phase-5x-environment-remediation-checkpoint-3-better-auth-design-revision-md)
- [51. docs/phase-5x/environment-remediation/CHECKPOINT_3_BETTER_AUTH_ROTATION_AND_MFA_DESIGN.md](#doc-51-docs-phase-5x-environment-remediation-checkpoint-3-better-auth-rotation-and-mfa-design-md)
- [52. docs/phase-5x/environment-remediation/PHASE_A_SOURCE_VERIFICATION.md](#doc-52-docs-phase-5x-environment-remediation-phase-a-source-verification-md)
- [53. docs/phase-5x/environment-remediation/PHASE_B_REMEDIATION_REPORT.md](#doc-53-docs-phase-5x-environment-remediation-phase-b-remediation-report-md)
- [54. docs/phase-5x/environment-remediation/PHASE_B_SOURCE_CHANGE_INVENTORY.md](#doc-54-docs-phase-5x-environment-remediation-phase-b-source-change-inventory-md)
- [55. docs/phase-5x/environment-remediation/PHASE_C_FINAL_GAP_ASSESSMENT.md](#doc-55-docs-phase-5x-environment-remediation-phase-c-final-gap-assessment-md)
- [56. docs/phase-5x/environment-remediation/PHASE_C_FINAL_REVIEW.md](#doc-56-docs-phase-5x-environment-remediation-phase-c-final-review-md)
- [57. docs/phase-5x/environment-remediation/PHASE_C_REMEDIATION_REPORT.md](#doc-57-docs-phase-5x-environment-remediation-phase-c-remediation-report-md)
- [58. docs/phase-5x/environment-remediation/PHASE_D1_IMPLEMENTATION_REPORT.md](#doc-58-docs-phase-5x-environment-remediation-phase-d1-implementation-report-md)
- [59. docs/phase-5x/environment-remediation/PHASE_D_PRE_IMPLEMENTATION_READINESS.md](#doc-59-docs-phase-5x-environment-remediation-phase-d-pre-implementation-readiness-md)

### 7. AI Sentinel Telemetry & Self-Healing Architecture (docs/sentinel/)
- [60. docs/sentinel/KSB_SENTINEL_REPORT.md](#doc-60-docs-sentinel-ksb-sentinel-report-md)

---

## 1. Initial Repository & Security Audits (docs/audit/)

<a id="doc-1-docs-audit-bug-report-md"></a>
### [1] docs/audit/BUG_REPORT.md

**Original Path:** `docs/audit/BUG_REPORT.md`

# BUG REPORT & FUNCTIONAL AUDIT — KITA SIAP BANTU

**Tanggal Audit:** 2026-12-04  
**Scope Audit:** Bagian D (Business Logic), E (Integrations / Google Sheets), F (Frontend UI/UX & State), dan G (ADIS & Reporting)  
**Repository:** `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`

---

## 1. Ringkasan Eksekutif Temuan Fungsional

Dari audit alur bisnis, integrasi Google Sheets, antarmuka frontend, dan modul pelaporan, sistem sudah memiliki kalkulator tarif yang solid di server, fitur penugasan teknisi, serta pelacakan order publik. Namun ditemukan **12 bug dan ketidakkonsistenan penting** yang secara langsung memengaruhi integritas operasional dan akurasi laporan:
- Mutasi UI optimistik tanpa rollback disertai notifikasi toast sukses palsu.
- Ketiadaan state machine status order dan inkonsistensi status pembayaran saat pembatalan.
- Double booking di slot publik karena kapasitas tidak dicek dalam transaksi dan `ORDER UJI` ikut memblokir slot serta bocor ke counter/Google Sheets.
- Skema Google Sheets server vs browser saling bertentangan dan **impor/baca sheet terpotong pada kolom `R` (`A1:R500`)** sehingga merusak 4 kolom terakhir hasil ekspor aplikasi ini sendiri!

---

## 2. Daftar Temuan Bug (Business Logic, Integrations, Frontend, Reporting)

### `BUG-01`: Update Optimistik Tanpa Rollback dan Toast Sukses Palsu saat API Gagal
- **ID temuan:** `BUG-01`
- **Lokasi file:** `src/store/useOpsStore.ts:751-886,910-991,1053-1065,1164-1180`, `src/components/AdminDashboard.tsx:335-338,424-427,450-453,466-477,639-642`
- **Deskripsi masalah:** Aksi krusial di `useOpsStore.ts` (`updateOrderStatus`, `updateOrderPayment`, `deleteOrder`, `toggleTechnicianActive`, `deleteTechnician`, `updateCategoryTariff`, `resetTariffsToDefault`, `resetSampleData`) langsung mengubah state React di awal, tidak memeriksa `if (!res.ok)`, menelan exception di blok `catch { // ignore offline }`, dan **tidak pernah melakukan rollback**. Di saat yang sama, `AdminDashboard.tsx` langsung memanggil `pushToast('...', 'success')` tanpa menunggu hasil API.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Saat sesi habis (401), validasi gagal (400), atau jaringan terputus, admin melihat notifikasi hijau seolah order berhasil dilunasi/dihapus/diubah, padahal database server tidak pernah berubah — data hilang begitu halaman di-refresh.
- **Rekomendasi perbaikan:** Ubah seluruh action mutasi menjadi `async`, periksa `res.ok`, lempar error terstruktur pada kegagalan, lakukan rollback state (atau tunggu konfirmasi server sebelum mengubah state), dan tampilkan toast error spesifik saat API gagal.
- **Test case yang diperlukan:**
  1. Matikan server atau simulasikan HTTP 401/500 saat admin mengubah status order menjadi `Selesai` — pastikan UI melakukan rollback ke status semula dan menampilkan toast error merah (bukan hijau).

---

### `BUG-02`: Flood Request `PUT` pada Setiap Ketukan Keyboard di Editor Master Tarif
- **ID temuan:** `BUG-02`
- **Lokasi file:** `src/components/MasterTariffSheet.tsx:107-150`, `src/components/AdminDashboard.tsx:512`
- **Deskripsi masalah:** Setiap event `onChange` pada input angka/teks di `MasterTariffSheet` langsung memicu `onUpdateCategory`, yang mengirimkan request `PUT /api/admin/tariffs/:id` secara seketika tanpa debounce dan tanpa antrean serialisasi. Di backend, tiap request menjalankan `DELETE` + `INSERT` ulang semua `tariff_specs` & `tariff_conditions` serta menulis `audit_events`.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Mengetik `"150000"` memicu 6 request penulisan DB paralel; jika respons request ke-4 tiba lebih lambat dari ke-6 (out-of-order response), tarif di layar dan database bisa tertimpa harga salah (`1500` alih-alih `150000`) serta membanjiri tabel `audit_events`.
- **Rekomendasi perbaikan:** Terapkan state draft lokal pada `MasterTariffSheet` dengan tombol **Simpan Perubahan** eksplisit (atau debounce `>= 600ms` dengan `AbortController`/versioning), dan pisahkan aksi edit yang belum tersimpan (dirty state indicator).
- **Test case yang diperlukan:**
  1. Ketik nilai harga baru `"250000"` secara cepat pada Master Tarif — verifikasi hanya 1 request `PUT` yang dikirim ke server setelah selesai/disimpan dan nilai akhir sesuai `"250000"`.

---

### `BUG-03`: Tidak Ada State Machine Transisi Status Order & Status Pembayaran Tidak Konsisten saat Pembatalan
- **ID temuan:** `BUG-03`
- **Lokasi file:** `server/db/repository.ts:1536-1578,1580-1650,2789-2840`
- **Deskripsi masalah:**
  1. `updateOrderStatusTx` mengizinkan perpindahan status bebas tanpa aturan transisi (misalnya dari `Dibatalkan` langsung ke `Selesai` tanpa melalui pengerjaan, atau dari `Selesai` kembali ke `Baru Masuk`).
  2. `updateTechnicianTaskTx` juga mengizinkan teknisi mengembalikan order yang sudah `Selesai` mundur ke `Dijadwalkan`.
  3. Membatalkan order (`status = 'Dibatalkan'`) tidak menangani status pembayaran (`payment_status = 'Lunas'` atau `DP` dan `paid_amount > 0` dibiarkan tetap aktif sebagai pendapatan lunas).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Manipulasi atau kesalahan klik dapat mengubah riwayat order selesai/batal secara diam-diam, serta menyebabkan laporan pendapatan tetap menghitung uang dari order yang sudah dibatalkan tanpa pencatatan refund.
- **Rekomendasi perbaikan:** Definisikan state machine transisi yang sah pada backend (misal `Selesai` dan `Dibatalkan` bersifat terminal atau hanya bisa dibuka kembali oleh admin dengan alasan tercatat di audit), serta tambahkan kebijakan pembayaran untuk order `Dibatalkan` (misal flag refund/void atau validasi sebelum pembatalan).
- **Test case yang diperlukan:**
  1. Uji transisi tidak valid dari `Dibatalkan` → `Dikerjakan` atau oleh teknisi dari `Selesai` → `Dijadwalkan` — pastikan API menolak dengan HTTP 400/409.
  2. Uji pembatalan order berstatus `Lunas` — pastikan status keuangan/refund tercatat jelas dan tidak dihitung sebagai omzet bersih.

---

### `BUG-04`: Kapasitas Slot Booking Tidak Divalidasi Saat Submit Order Publik & `ORDER UJI` Memblokir Jadwal
- **ID temuan:** `BUG-04`
- **Lokasi file:** `server/db/repository.ts:775-787,2572-2625`
- **Deskripsi masalah:**
  1. `createOrder` (`repository.ts:775-787`) menerima tanggal masa lalu (misal `2020-01-01`) dan jam di luar operasional, serta **tidak mengecek sisa kuota teknisi** di dalam transaksi `BEGIN IMMEDIATE` saat menyimpan booking publik.
  2. `getPublicAvailabilityForDate` (`repository.ts:2581-2595`) menghitung kapasitas menggunakan `Math.max(1, activeTechCount)`, sehingga meskipun jumlah teknisi aktif = **0**, slot publik tetap tampil `'tersedia'`. Selain itu query count slot tidak menyertakan `AND is_test = 0`, sehingga `ORDER UJI` ikut memakan kuota jadwal pelanggan asli.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Pelanggan dapat memesan di tanggal yang sudah lewat atau memesan ganda (*overbooking*) pada jam penuh secara bersamaan, sedangkan data uji coba admin menghalangi pelanggan asli untuk memesan.
- **Rekomendasi perbaikan:** Validasi tanggal booking (`>= todayWIB`) dan validasi ketersediaan kapasitas slot (`bookedCount < activeTechCount`, dengan `AND is_test = 0`) secara atomik di dalam transaksi `BEGIN IMMEDIATE` pada `createOrder` untuk sumber `public_portal`.
- **Test case yang diperlukan:**
  1. Kirim 2 request booking publik secara konkuren untuk tanggal/jam terakhir yang tersisa 1 slot — pastikan tepat 1 berhasil (201) dan 1 ditolak dengan pesan slot penuh (409).
  2. Kirim booking untuk tanggal kemarin — pastikan ditolak HTTP 400.
  3. Buat `ORDER UJI` pada jam 09:00 dan pastikan `/api/public/availability` tidak mengurangi kuota slot publik.

---

### `BUG-05`: Dua Skema Google Sheets Berbeda (16 vs 22 Kolom) dan Pola Hapus-Sebelum-Tulis yang Berbahaya
- **ID temuan:** `BUG-05`
- **Lokasi file:** `server/integrations/googleSheetsMirror.ts:5-22,301-338`, `src/lib/googleSheetsApi.ts:216-265,340-372`
- **Deskripsi masalah:**
  1. Worker backend (`googleSheetsMirror.ts`) menulis tab `Orders` berisi **16 kolom (`A:P`)** dengan nomor HP polos `08...`, `RAW` input, dan mengecualikan `is_test = 1`. Sebaliknya, integrasi Google OAuth frontend (`googleSheetsApi.ts`) menulis ke tab `Orders` yang sama dengan **22 kolom (`A:V`)**, nomor HP ber-strip `08xx-...`, `USER_ENTERED`, dan mengikutsertakan order test (`googleSheetsApi.ts:241`).
  2. Baik backend maupun frontend menghapus seluruh isi tab (`:clear` / `:batchClear`) **sebelum** menulis baris baru. Jika langkah tulis gagal akibat limit API 429, timeout, atau token kadaluarsa, spreadsheet akan berakhir kosong total.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Jika admin mengaktifkan kedua mekanisme sinkronisasi atau menjalankan manual sync dari UI, struktur kolom tab `Orders` rusak saling menimpa, dan gangguan jaringan sesaat akan menghapus seluruh isi Google Sheet perusahaan.
- **Rekomendasi perbaikan:** Satukan satu skema kanonis (atau pisahkan nama tab), hilangkan sinkronisasi duplikat/konflik, gunakan pola *write to staging range / overwrite padding* atau *upsert per Order ID* alih-alih `:clear` sebelum tulis, serta selalu filter `isTest === false`.
- **Test case yang diperlukan:**
  1. Simulasikan error 500/429 pada request write setelah phase clear/prepare — pastikan data lama di Google Sheet tidak hilang kosong.
  2. Bandingkan header dan jumlah kolom hasil sinkronisasi server vs manual — pastikan identik dan konsisten.

---

### `BUG-06`: `ORDER UJI` Bocor ke Badge Counter Admin, Dashboard Hari Ini, dan Antrean Google Sheets Teknisi
- **ID temuan:** `BUG-06`
- **Lokasi file:** `src/components/AdminDashboard.tsx:247-257`, `src/components/DashboardAnalytics.tsx:117-123`, `server/db/repository.ts:2878`, `server.ts:684,749`, `src/lib/googleSheetsApi.ts:241`
- **Deskripsi masalah:**
  1. Counter sidebar (`newOrdersCount`, `todayScheduleCount` di `AdminDashboard.tsx:247-257`) dan daftar jadwal hari ini di `DashboardAnalytics.tsx:117-123` tidak memfilter `!o.isTest`.
  2. `updateTechnicianTaskTx` (`repository.ts:2878`) memanggil `enqueueSheetsSync(...)` tanpa memeriksa `existing.is_test === 0`, sehingga aktivitas teknisi pada order uji coba langsung mendorong `ORDER UJI` ke Google Sheet produksi!
  3. Inkonsistensi trigger queue: `PATCH /api/tech/orders/:orderId` (`server.ts:749`) langsung memanggil `processSheetsQueueTick(false)`, sedangkan `POST /api/tech/task` (`server.ts:684`) tidak memanggilnya (harus menunggu polling interval).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Data simulasi uji coba mencemari angka operasional harian admin dan masuk ke spreadsheet produksi perusahaan.
- **Rekomendasi perbaikan:** Filter `!o.isTest` secara konsisten pada seluruh kalkulasi badge, jadwal harian, dan ekspor produksi, tambahkan guard `if (existing.is_test === 0)` di `updateTechnicianTaskTx`, dan samakan pemanggilan `processSheetsQueueTick(false)` pada kedua endpoint teknisi.
- **Test case yang diperlukan:**
  1. Buat `ORDER UJI`, tugaskan teknisi, lalu update status lewat portal teknisi — pastikan tidak ada baris baru di `sheets_sync_queue`, badge admin tidak bertambah, dan jadwal dashboard produksi tetap bersih.

---

### `BUG-07`: Inkonsistensi Zona Waktu (WIB vs UTC Server Cloud) dan State `todayISO` Tidak Berganti di Tengah Malam
- **ID temuan:** `BUG-07`
- **Lokasi file:** `src/store/useOpsStore.ts:1182`, `server.ts:1317`, `server/db/backup.ts:19-25`, `server/db/adisValidator.ts:212`, `server/db/repository.ts:780`
- **Deskripsi masalah:** `useOpsStore.ts:1182` menghitung `todayISO` saat render tanpa mekanisme pembaruan otomatis saat pergantian tengah malam (tab yang dibiarkan terbuka semalaman akan tetap memakai tanggal kemarin). Di sisi backend, server Cloud Run berjalan dalam zona waktu UTC sehingga `toLocalDateISO()` di `repository.ts:780` dan `backup.ts` akan berbeda 7 jam dengan tanggal WIB pelanggan Indonesia, sementara `server.ts:1317` menggunakan UTC secara eksplisit.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Antara pukul 00:00–06:59 WIB, order yang dibuat di server UTC bisa mendapat tanggal/prefix hari kemarin, jadwal hari ini meleset, dan nama file backup tidak seragam.
- **Rekomendasi perbaikan:** Gunakan utilitas konversi tanggal eksplisit dengan zona waktu `Asia/Jakarta` (WIB) di seluruh backend (tidak bergantung pada timezone OS/UTC), serta perbarui `todayISO` di frontend secara periodik / saat pergantian hari.
- **Test case yang diperlukan:**
  1. Jalankan pengujian unit dengan `TZ=UTC` pada pukul `17:30 UTC` (`00:30 WIB` hari berikutnya) — pastikan tanggal default order, prefix invoice, laporan harian ADIS, dan nama file backup memakai tanggal WIB yang benar.

---

### `BUG-08`: Diskrepansi Perhitungan CRM & Statistik Keuangan antara Backend, ADIS, dan Frontend Analytics
- **ID temuan:** `BUG-08`
- **Lokasi file:** `src/utils/crm.ts:23-25,74-90,171-177,206,223-285`
- **Deskripsi masalah:**
  1. Frontend `buildCustomerRecords` mengelompokkan pelanggan berdasarkan `normPhone` alih-alih `customerId` dari SQLite, dan menghitung prediksi repeat order hanya berdasarkan kategori order *terakhir* (`crm.ts:74-75`) meskipun pelanggan pernah memesan 2 layanan berbeda dengan siklus berbeda (misal `cuci_toren` 180 hari vs `home_cleaning` 30 hari).
  2. KPI `Tingkat Repeat Order` (`crm.ts:206`) menganggap pelanggan ber-status repeat jika order pertamanya berasal dari `leadSource === 'Langganan/Repeat'` walaupun jumlah order aktualnya di DB baru 1.
  3. Grafik `categoryStats`, `leadBreakdown`, `dailyTrend`, dan `monthlyTrend` menjumlahkan seluruh `validOrders` (termasuk order `Baru Masuk` yang belum dikerjakan dan belum dibayar) sebagai `revenue`, sehingga berpotensi membingungkan pemilik bisnis antara **pipeline omzet** vs **pendapatan terealisasi**.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Prediksi pengingat repeat order CRM meleset untuk pelanggan multi-layanan dan angka "revenue" pada grafik bisa jauh lebih besar daripada uang masuk nyata (`Lunas`/`DP`) di laporan keuangan.
- **Rekomendasi perbaikan:** Kelompokkan entitas pelanggan memakai `customerId` kanonis, lacak siklus repeat per kombinasi `(customerId, categoryId)`, bedakan secara eksplisit label *Estimasi Nilai Order (Pipeline)* vs *Pendapatan Terealisasi (Kas Masuk)*, dan pisahkan metrik `repeatByHistory` vs `leadSource`.
- **Test case yang diperlukan:**
  1. Pelanggan membeli `cuci_toren` (180d) lalu `home_cleaning` (30d) — pastikan pengingat repeat order kedua layanan terpantau tanpa saling menimpa.
  2. Verifikasi angka total pendapatan di Dashboard Analytics cocok dengan `paid_amount` / `completedRevenue` di ADIS.

---

### `BUG-09`: Worker Antrean Sheets Menandai Semua Baris Berhasil Sekaligus & Tidak Ada Recovery untuk Dead-Letter (`failed`)
- **ID temuan:** `BUG-09`
- **Lokasi file:** `server/integrations/googleSheetsMirror.ts:449-456,463-481`, `src/components/GoogleSheetsView.tsx:440`
- **Deskripsi masalah:** Karena worker melakukan full overwrite, ia mengambil hingga 50 item `pending` dan menandai semuanya `synced` sekaligus tanpa memeriksa detail `operation` per `order_id`. Apabila terjadi kegagalan berulang melebihi 6 kali (`status = 'failed'`), item dead-letter tersebut tidak pernah di-retry otomatis dan baru dibersihkan jika admin menekan tombol sinkronisasi penuh manual (yang menandai semuanya `synced`). Selain itu, belum ada pagination jika antrean pending >50 atau monitoring alert bila worker mati terus-menerus.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Perubahan status order bisa macet permanen di status `failed` tanpa notifikasi proaktif ke admin sehingga data Google Sheet tertinggal dari database operasional.
- **Rekomendasi perbaikan:** Tambahkan tombol dan endpoint retry khusus untuk item `failed`, tambahkan logging/alerting saat antrean gagal meningkat, dan lakukan batch loop sampai antrean `pending` benar-benar kosong (dibatasi backoff terkontrol).
- **Test case yang diperlukan:**
  1. Simulasikan 6 kali kegagalan network lalu pulihkan jaringan — pastikan admin bisa melihat rincian error dead-letter dan menjalankan retry item gagal secara aman.

---

### `BUG-10`: Kompresi Foto Portal Teknisi Tidak Konsisten dengan Batas Request Server dan Error Handling Minimal
- **ID temuan:** `BUG-10`
- **Lokasi file:** `src/components/TechnicianPortalView.tsx:24-66`, `server.ts:80`
- **Deskripsi masalah:** Kompresor foto di `TechnicianPortalView.tsx` mengonversi tiap gambar ke `image/jpeg` kualitas `0.72` lebar maks `800px` dan mengizinkan 4 before + 4 after. Bila ukuran total base64 + payload teks melebihi `3mb`, request gagal di middleware `express.json`. Selain itu tidak ada progres unggah per gambar atau feedback jelas jika browser gagal me-render canvas file tertentu (misal HEIC dari iPhone tanpa dukungan dekoder browser).
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Teknisi pengguna iOS (HEIC) atau yang mengambil 8 foto resolusi tinggi akan mengalami kegagalan saat melaporkan penyelesaian tugas di lokasi pelanggan.
- **Rekomendasi perbaikan:** Tangani error konversi file non-didukung (seperti HEIC) dengan pesan yang mudah dipahami teknisi, terapkan validasi total ukuran payload sebelum kirim, dan migrasikan upload foto ke endpoint multipart/Object Storage (selaras dengan `SEC-11`).
- **Test case yang diperlukan:**
  1. Uji unggah gambar format tidak didukung/rusak pada `TechnicianPortalView` — pastikan pesan error tampil ramah tanpa crash komponen.

---

### `BUG-11`: Celah Aksesibilitas Interaktif pada Tabel Order, CRM, dan Dashboard
- **ID temuan:** `BUG-11`
- **Lokasi file:** `src/components/OrdersTable.tsx:590-594`, `src/components/CustomersCRM.tsx:252-256`, `src/components/DashboardAnalytics.tsx:656-660,732-736`
- **Deskripsi masalah:** Elemen tabel dan kartu interaktif menggunakan `<tr onClick={...}>` dan `<div onClick={...}>` secara langsung tanpa elemen `<button>`, `tabIndex={0}`, `role`, maupun handler keyboard (`onKeyDown` untuk Enter/Space).
- **Tingkat risiko:** `Low`
- **Dampak bisnis:** Staf operasional yang menavigasi dengan keyboard atau pembaca layar tidak dapat membuka detail order maupun kartu pelanggan dari tabel utama.
- **Rekomendasi perbaikan:** Gunakan kontrol semantik `<button>` di dalam sel/kartu atau tambahkan dukungan aksesibilitas keyboard (`tabIndex`, `role`, `onKeyDown`) sesuai standar WCAG.
- **Test case yang diperlukan:**
  1. Navigasikan tabel order dan kartu dashboard hanya dengan tombol `Tab` dan `Enter` — pastikan laci detail dapat dibuka dengan penuh.

---

### `BUG-12`: Pembacaan Google Sheets Terpotong di Kolom `R` (`A1:R500`), Memotong 4 Kolom Ekspor KSB Sendiri
- **ID temuan:** `BUG-12`
- **Lokasi file:** `src/lib/googleSheetsApi.ts:134,216-265`, `src/components/GoogleSheetsView.tsx:226,245`
- **Deskripsi masalah:** Fungsi `readSheetValues` (`googleSheetsApi.ts:134`) memakai default range `'A1:R500'`, dan pemanggilannya di `GoogleSheetsView.tsx:226,245` tidak memberikan parameter range custom. Padahal fitur ekspor `syncKsbDataToSpreadsheet` (`googleSheetsApi.ts:216-265`) menulis **22 kolom (`A` sampai `V`)**. Akibatnya, saat membaca/mengimpor tab `Orders` hasil ekspor KSB sendiri, **4 kolom terakhir (`S`: Metode Pembayaran, `T`: Nominal Dibayar, `U`: Status Order, `V`: Catatan Lapangan) serta baris di atas `500` terpotong hilang secara diam-diam!** Selain itu tabel frontend juga belum memiliki pagination/virtualization untuk dataset >500 baris.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Mengimpor ulang data dari Google Sheet ke sistem menyebabkan seluruh status order, metode pembayaran, nominal bayar, dan order ke-501+ hilang/ter-reset ke nilai default (`Baru Masuk` & `Belum Bayar`).
- **Rekomendasi perbaikan:** Perluas pembacaan range di `readSheetValues` mencakup seluruh kolom hingga `Z` (atau baca range dinamis tanpa pemotongan baris 500, misal `A:Z` atau paginated range), tambahkan peringatan bila jumlah baris melebihi batas, dan terapkan pagination pada tabel UI.
- **Test case yang diperlukan:**
  1. Ekspor 600 order ke Google Sheets (22 kolom `A:V`), lalu baca kembali melalui `readSheetValues` — pastikan seluruh 600 baris dan kolom `S`, `T`, `U`, `V` terbaca utuh 100%.

---

<a id="doc-2-docs-audit-database-audit-md"></a>
### [2] docs/audit/DATABASE_AUDIT.md

**Original Path:** `docs/audit/DATABASE_AUDIT.md`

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

---

<a id="doc-3-docs-audit-production-gap-analysis-md"></a>
### [3] docs/audit/PRODUCTION_GAP_ANALYSIS.md

**Original Path:** `docs/audit/PRODUCTION_GAP_ANALYSIS.md`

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

---

<a id="doc-4-docs-audit-security-audit-md"></a>
### [4] docs/audit/SECURITY_AUDIT.md

**Original Path:** `docs/audit/SECURITY_AUDIT.md`

# SECURITY AUDIT REPORT — KITA SIAP BANTU

**Tanggal Audit:** 2026-12-04  
**Scope Audit:** Bagian C — Autentikasi Admin, Manajemen Sesi, Password Hashing, Konfigurasi Cookie, CSRF, XSS, SQL Injection, Rate Limiting, Validasi Input, Otorisasi, Token Teknisi, Public Tracking, Upload File, Header HTTP, dan Secret Management  
**Repository:** `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`  
**Catatan Kepatuhan:** Seluruh isi secrets, kredensial, password, token, dan kunci kriptografi tidak dicantumkan dalam laporan ini.

---

## 1. Ringkasan Eksekutif Keamanan

Aplikasi sudah mengimplementasikan beberapa lapisan kontrol positif: hashing passcode admin dengan `crypto.scryptSync` + `timingSafeEqual`, cookie sesi `HttpOnly`, query SQL berparameter (`?`), verifikasi magic-bytes untuk upload gambar JPEG/PNG/WebP, enkripsi AES-256-GCM pada token teknisi, serta header `frame-ancestors 'none'` pada rute admin.

Namun, sesuai prinsip audit keamanan (*satu mekanisme pengaman tidak berarti seluruh fitur aman*), ditemukan **kelemahan kritis** yang secara efektif melumpuhkan proteksi tersebut: pemalsuan header `X-Forwarded-For` menembus seluruh rate limiter dan lockout brute-force; setup awal admin terbuka untuk diambil alih secara anonim bila env passcode kosong; pencabutan token teknisi otomatis ter-bypass oleh endpoint `GET` yang langsung menerbitkan token baru; serta kerentanan formula injection, cookie downgrade, dan tidak adanya proteksi brute-force pada ganti passcode.

---

## 2. Matriks Permukaan Serangan (Attack Surface)

| Permukaan | Mekanisme Proteksi Saat Ini | Celah Utama yang Ditemukan |
| :--- | :--- | :--- |
| Login & Setup Admin (`/api/admin/auth/*`) | `scryptSync`, lockout 5x/15 mnt | `X-Forwarded-For` spoof bypass (`SEC-01`); first-boot takeover (`SEC-02`); `change-password` tanpa rate limit (`SEC-06`) |
| Sesi & Cookie (`ksb_admin_session`) | `HttpOnly`, SHA-256 token di DB | Downgrade `SameSite=None` via header `x-ksb-embedded`/`sec-fetch-site` (`SEC-04`) |
| Portal Teknisi (`/t/:token`, `/api/tech/*`) | Token AES-256-GCM + expiry | Revoke langsung ter-mint ulang saat `GET` (`SEC-03`); kunci AES di DB yang sama (`SEC-03`); token di query `?token=` |
| Portal Publik (`/api/public/*`) | Rate limit IP & 4 digit WA suffix | Bypass rate limit via XFF (`SEC-01`); injeksi `isTest`/`idempotencyKey` (`SEC-05`) |
| Ekspor & Integrasi Sheets | `escapeCsvCell` / Sheets API | CSV/Sheets Formula Injection (`SEC-07`); scope Google Drive berlebih & query escape lemah (`SEC-08`) |

---

## 3. Daftar Temuan Audit Keamanan

### `SEC-01`: Pemalsuan `X-Forwarded-For` Menembus Seluruh Rate Limiter dan Lockout Brute-Force + Potensi OOM DoS
- **ID temuan:** `SEC-01`
- **Lokasi file:** `server.ts:79,104-109,142-148,510-516,787-835`
- **Deskripsi masalah:** Meskipun Express dikonfigurasi dengan `app.set('trust proxy', 1)` (`server.ts:79`), fungsi `getClientIp(req)` (`server.ts:142-148`) membaca langsung `req.headers['x-forwarded-for']` elemen pertama alih-alih `req.ip` yang divalidasi oleh Express proxy chain. Penyerang dapat mengirim header `X-Forwarded-For: <random-ip>` pada setiap request untuk menembus seluruh pembatasan: lockout 5x login/setup admin, batas 5/menit `/api/public/track` (memungkinkan brute-force 4 digit terakhir nomor WhatsApp), `/api/public/orders`, `/api/tech/*`, dan `/api/webhooks/leads`. Selain itu, 6 struktur `Map` in-memory (`server.ts:104-109`) tidak pernah membersihkan key IP usang secara global sehingga rentan membengkak hingga Out-Of-Memory (OOM) jika diserang rotasi IP.
- **Tingkat risiko:** `Critical`
- **Dampak bisnis:** Penyerang dapat melakukan brute-force tanpa batas terhadap passcode admin maupun 4 digit terakhir telepon pelanggan pada fitur lacak order (membocorkan data order & alamat pelanggan), serta melumpuhkan server melalui memory exhaustion.
- **Rekomendasi perbaikan:** Gunakan `req.ip` (dengan `trust proxy` disetel akurat sesuai topologi load balancer/Cloud Run) dan jangan membaca header `X-Forwarded-For` mentah secara manual. Tambahkan mekanisme TTL eviction/max-entries pada bucket rate limiter atau pindahkan ke store terpusat (Redis/Cloud Armor) untuk deployment multi-instance.
- **Test case yang diperlukan:**
  1. Kirim 10 request login gagal beruntun dengan variasi header `X-Forwarded-For` palsu dari koneksi langsung yang sama — pastikan lockout HTTP 429 tetap aktif pada percobaan ke-6.
  2. Uji simulasi 100.000 IP unik terhadap rate limiter — pastikan konsumsi memori tetap terikat oleh batas maksimum entri/TTL.

---

### `SEC-02`: Pengambilan Alih Akun Admin Saat First-Boot (`setup`) dan Kelemahan Penanganan Passcode Env
- **ID temuan:** `SEC-02`
- **Lokasi file:** `server.ts:786-811`, `server/auth.ts:96-109,166-217,234-242`
- **Deskripsi masalah:** Jika sistem dijalankan tanpa `KSB_ADMIN_PASSCODE` di environment dan database belum memiliki hash passcode admin, endpoint publik `POST /api/admin/auth/setup` mengizinkan siapapun pengunjung internet pertama yang membuka `/admin` untuk mengklaim dan menetapkan passcode admin permanen. Sebaliknya, bila `KSB_ADMIN_PASSCODE` disetel di env, verifikasi dilakukan dengan single-round `SHA-256` (`server/auth.ts:96-100`) tanpa salt/key-stretching (`scrypt`) dan bersifat satu akun bersama (`actor = 'admin'`).
- **Tingkat risiko:** `Critical`
- **Dampak bisnis:** Pada deployment baru atau reset volume yang lupa mengisi env var, pihak luar dapat mengambil alih kontrol penuh CRM, data pelanggan, tarif, dan seluruh order sebelum pemilik bisnis sempat login.
- **Rekomendasi perbaikan:** Di `NODE_ENV=production`, tolak booting server (fail-fast) atau nonaktifkan endpoint `/auth/setup` publik kecuali disertai one-time bootstrap token yang dibuat via CLI/env server-side. Terapkan hash `scrypt` untuk seluruh mekanisme kredensial dan rancang dukungan multi-operator (RBAC) dengan akun individual.
- **Test case yang diperlukan:**
  1. Boot aplikasi dengan `NODE_ENV=production` tanpa `KSB_ADMIN_PASSCODE` maupun bootstrap token — pastikan `POST /api/admin/auth/setup` mengembalikan 403/disabled atau proses startup gagal dengan pesan konfigurasi jelas.
  2. Uji timing & hashing `KSB_ADMIN_PASSCODE` menggunakan `scryptSync` + `timingSafeEqual`.

---

### `SEC-03`: Pencabutan Token Teknisi Batal Otomatis oleh `GET` Auto-Minting & Kunci Enkripsi Satu DB dengan Ciphertext
- **ID temuan:** `SEC-03`
- **Lokasi file:** `server/auth.ts:33-48,335-386`, `server/db/repository.ts:688-691`, `server.ts:347-349,1035-1046`, `src/store/useOpsStore.ts:406`
- **Deskripsi masalah:**
  1. Saat admin memanggil `POST /api/admin/orders/:id/revoke-tech-token` (`server.ts:1035`), token di database ditandai `revoked_at`, lalu server mem-broadcast event SSE `'tech_token_revoked'`. Dashboard admin yang terbuka langsung merespons SSE dengan memanggil `GET /api/admin/bootstrap` (`useOpsStore.ts:406`), yang memanggil `getAllOrders()` → `ensureTechTokenForOrder()` (`repository.ts:690`). Karena seluruh token order tersebut berstatus revoked, fungsi tersebut **langsung menerbitkan token baru yang aktif secara diam-diam** (`auth.ts:358-385`)!
  2. Jika env `KSB_SESSION_SECRET` tidak diisi (variabel ini juga tidak tercantum di `.env.example`), `getTechCipherKey()` (`auth.ts:38-47`) membangkitkan dan menyimpan kunci enkripsi AES-256-GCM ke tabel `app_settings` pada **database SQLite yang sama** dengan ciphertext `technician_tokens.token_enc`.
  3. `extractTechToken` (`server.ts:347-349`) menerima token melalui query string `?token=...` yang berisiko tercatat pada access log proxy/CDN dan header `Referer`.
  4. Seluruh token aktif plaintext ikut dikirim dalam payload `GET /api/admin/bootstrap` dan ekspor backup JSON klien (`src/utils/format.ts:558`).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Admin gagal mencabut akses teknisi bermasalah atau perangkat yang hilang karena sistem langsung mencetak token aktif pengganti, serta kebocoran satu salinan file SQLite otomatis membongkar seluruh kunci dan token teknisi aktif.
- **Rekomendasi perbaikan:** Hentikan auto-minting token di dalam fungsi baca `getAllOrders()`; pencetakan token hanya boleh terjadi secara eksplisit saat penugasan teknisi atau endpoint rotate. Wajibkan `KSB_SESSION_SECRET` dari secret manager di produksi (jangan simpan master key di DB). Hapus dukungan query parameter `?token=` di endpoint API dan hapus `techPortalToken` dari ekspor JSON klien.
- **Test case yang diperlukan:**
  1. Buka dua tab admin; lakukan `POST /api/admin/orders/:id/revoke-tech-token`; verifikasi tidak ada baris aktif baru muncul di `technician_tokens` setelah SSE bootstrap terpicu dan link teknisi lama mengembalikan 401/403.
  2. Pastikan `GET /api/tech/task?token=...` ditolak dan hanya header/path token aman yang diterima.

---

### `SEC-04`: Downgrade Cookie `SameSite=None` via Header yang Bisa Dipalsukan & Celah Header Keamanan HTTP
- **ID temuan:** `SEC-04`
- **Lokasi file:** `server.ts:112-140,233-260,270-305,1443`
- **Deskripsi masalah:**
  1. `buildAdminCookieFlags` (`server.ts:235-241`) menurunkan proteksi cookie admin dari `SameSite=Lax` menjadi `SameSite=None; Secure; Partitioned` apabila klien mengirim header `x-ksb-embedded: 1` atau `sec-fetch-site: cross-site`, bahkan di `IS_PROD=true` meskipun `/admin` sendiri melarang framing (`frame-ancestors 'none'`).
  2. `isSameOriginMutationAllowed` (`server.ts:304`) mengizinkan mutasi ketika header `Origin` tidak ada selama `hasCustomHeader` terpenuhi, dan tidak menggunakan CSRF token kriptografis.
  3. Tidak ada header keamanan global standar (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy`), serta tidak ada direktif `script-src`, `object-src`, `base-uri` pada CSP.
  4. Di mode produksi, `app.use(express.static(distDir, { index: false }))` (`server.ts:1443`) melayani `/admin.html` secara langsung tanpa melewati matcher `pathOnly === '/admin'` pada middleware CSP (`server.ts:115`).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Memperlemah pertahanan terhadap CSRF lintas situs dan clickjacking pada rute admin HTML statis, serta meningkatkan dampak apabila terjadi kerentanan injeksi konten atau MIME sniffing.
- **Rekomendasi perbaikan:** Di produksi (`IS_PROD=true`), kunci cookie admin pada `HttpOnly; Secure; SameSite=Strict` (atau `Lax`) tanpa mengizinkan downgrade berbasis header request. Terapkan middleware security headers terpadu (termasuk `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `HSTS`, dan CSP ketat termasuk untuk file HTML langsung atau blokir akses langsung `*.html`).
- **Test case yang diperlukan:**
  1. Kirim request login dengan header `x-ksb-embedded: 1` di `NODE_ENV=production` — pastikan `Set-Cookie` tetap memakai `SameSite=Strict`/`Lax`, bukan `SameSite=None`.
  2. Verifikasi seluruh endpoint HTML dan API mengembalikan `X-Content-Type-Options: nosniff` dan `GET /admin.html` memiliki `frame-ancestors 'none'` atau mengembalikan 404.

---

### `SEC-05`: Endpoint Booking Publik Tanpa Validasi Ketat Memungkinkan Injeksi `isTest` dan Manipulasi `idempotencyKey`
- **ID temuan:** `SEC-05`
- **Lokasi file:** `server.ts:468-493`, `server/db/repository.ts:753-812`
- **Deskripsi masalah:** `POST /api/public/orders` meneruskan `req.body` langsung ke `createPublicOrderTx` tanpa schema whitelist di layer route. Di dalam `createOrder` (`repository.ts:803-807`), meskipun cabang `!isAdmin` memaksa beberapa field sistem, `payload.isTest` tetap dibaca dari input pengguna (`const isTest = isAdmin ? Boolean(...) : Boolean(payload.isTest)`), dan `publicPayload.idempotencyKey` diterima tanpa di-scope per klien/prefix.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Pengguna anonim dapat membuat pesanan `is_test = 1` yang menyumbat kuota jadwal (karena query ketersediaan slot tidak memfilter `is_test`) atau menguji tebakan `idempotencyKey` untuk memicu respons order duplikat.
- **Rekomendasi perbaikan:** Terapkan validasi skema eksplisit (mis. Zod) di route handler `/api/public/orders` dengan `.strict()`/whitelist field publik saja; paksa `isTest = false` untuk seluruh endpoint publik dan webhook kecuali ada izin admin terautentikasi; hash/scope `idempotencyKey` terhadap konteks sumber dan payload hash agar collision tidak membocorkan data order lain.
- **Test case yang diperlukan:**
  1. Kirim `POST /api/public/orders` dengan `{ ..., isTest: true, status: 'Selesai', totalPrice: 1 }` — pastikan order tersimpan dengan `is_test = 0`, status `'Baru Masuk'`, dan harga dihitung 100% dari tarif server.
  2. Kirim dua payload berbeda memakai `idempotencyKey` yang sama — pastikan sistem menolak konflik dengan HTTP 409 alih-alih mengembalikan order pihak lain.

---

### `SEC-06`: Endpoint `/api/admin/auth/change-password` Tanpa Rate Limit dan Kebijakan Passcode Terlalu Lemah
- **ID temuan:** `SEC-06`
- **Lokasi file:** `server.ts:852-867`, `server/auth.ts:174,284-287`
- **Deskripsi masalah:** Route `POST /api/admin/auth/change-password` memeriksa `currentPasscode` tanpa pembatasan percobaan/lockout sama sekali, sehingga sesi yang sempat terbuka sementara (misal perangkat tertinggal tidak terkunci) memungkinkan brute-force passcode saat ini secara cepat. Selain itu, validasi panjang minimum passcode hanya 6 karakter tanpa kewajiban kompleksitas atau daftar kata terlarang.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Pengambilalihan akun admin permanen jika sesi browser tertinggal terbuka, atau passcode mudah ditebak melalui serangan kamus.
- **Rekomendasi perbaikan:** Terapkan rate limit + lockout pada `/api/admin/auth/change-password` (setara login, plus pencabutan seluruh sesi lain setelah berhasil), naikkan panjang minimum passcode/password produksi (mis. minimal 10–12 karakter dengan pemeriksaan kompleksitas dasar).
- **Test case yang diperlukan:**
  1. Kirim 6 percobaan `change-password` dengan `currentPasscode` salah pada sesi aktif — pastikan percobaan ke-6 diblokir HTTP 429.
  2. Uji penolakan passcode `<10` karakter pada setup/change-password.

---

### `SEC-07`: Kerentanan Formula Injection (CWE-1236) pada Ekspor CSV dan Google Sheets Browser Sync
- **ID temuan:** `SEC-07`
- **Lokasi file:** `src/utils/format.ts:455-461`, `src/lib/googleSheetsApi.ts:364`
- **Deskripsi masalah:** Fungsi `escapeCsvCell` hanya membungkus kutip ganda tanpa menetralkan karakter awal berbahaya (`=`, `+`, `-`, `@`, `\t`, `\r`). Di sisi Google Sheets klien, `syncKsbDataToSpreadsheet` (`googleSheetsApi.ts:364`) menggunakan `valueInputOption: 'USER_ENTERED'`, berbeda dengan backend mirror (`googleSheetsMirror.ts:323`) yang memakai `'RAW'`. Data input pelanggan publik (seperti `customerName`, `address`, atau `notes` yang diawali `=HYPERLINK(...)` atau `=IMPORTXML(...)`) dapat dieksekusi sebagai formula spreadsheet.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Staf admin yang membuka file ekspor CSV di Excel/LibreOffice atau membuka Google Sheet berisiko mengalami kebocoran data internal sheet atau eksekusi payload berbahaya di perangkat kerja.
- **Rekomendasi perbaikan:** Sanitasi nilai sel CSV maupun Sheet terhadap awalan `=`, `+`, `-`, `@`, `\t`, `\r` (prefix `'`) pada seluruh generator ekspor dan ubah `valueInputOption` di `src/lib/googleSheetsApi.ts` menjadi `'RAW'` (disertai sanitasi defensif).
- **Test case yang diperlukan:**
  1. Buat order publik dengan `customerName = "=CMD|'/C calc'!A0"` dan `notes = "+1+1"`.
  2. Ekspor CSV dan sinkronkan ke Google Sheets — pastikan string tidak dimulai karakter formula aktif dan Sheet menampilkannya sebagai teks literal (`RAW`).

---

### `SEC-08`: Scope OAuth Google Terlalu Luas (`drive` Penuh) dan Escaping Query Pencarian Drive Tidak Lengkap
- **ID temuan:** `SEC-08`
- **Lokasi file:** `src/lib/googleAuth.ts:11-17`, `src/lib/googleSheetsApi.ts:72-79`
- **Deskripsi masalah:** `SCOPES` di `googleAuth.ts` meminta `https://www.googleapis.com/auth/drive` (akses penuh baca/tulis/hapus seluruh Google Drive pengguna) secara bersamaan dengan `drive.file`, `drive.readonly`, `spreadsheets`, dan `spreadsheets.readonly`. Di `listDriveSpreadsheets` (`googleSheetsApi.ts:74`), query filter `q` hanya meng-escape tanda kutip tunggal `'` tanpa meng-escape backslash `\`, memungkinkan breakout string query Drive API.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Pelanggaran prinsip *least privilege* yang menyulitkan verifikasi Google OAuth publik (restricted scope audit) dan berisiko terhadap seluruh file pribadi/perusahaan di Google Drive admin jika token browser disalahgunakan.
- **Rekomendasi perbaikan:** Pangkas OAuth scope ke kebutuhan minimal (`drive.file` dan `spreadsheets` sesuai alur picker/create sheet atau pisahkan baca/tulis), dan lakukan escaping backslash (`\\`) sebelum escaping `'` pada parameter pencarian Drive API.
- **Test case yang diperlukan:**
  1. Uji pencarian file Drive dengan input `test\' OR name != ''` — pastikan hasil pencarian tetap terkurung di literal nama file tanpa error sintaks maupun bypass filter.
  2. Uji alur login OAuth, buat spreadsheet baru, dan sync dengan scope minimal.

---

### `SEC-09`: Kerentanan Dependensi Transitif (`bun audit`: 4 High, 1 Low)
- **ID temuan:** `SEC-09`
- **Lokasi file:** `package.json:20`, `bun.lock`
- **Deskripsi masalah:** Hasil `bun audit` menunjukkan **5 kerentanan** pada dependensi transitif di bawah `firebase@13.4.0`:
  - `@grpc/grpc-js@1.9.16`: 1 `high` (`GHSA-m9gg-hp2v-232j`), 1 `low` (`GHSA-f596-whhp-79r4`)
  - `websocket-driver@0.8.0`: 3 `high` (`GHSA-7487-9gcw-9w8w`, `GHSA-v674-7268-hvqh`, `GHSA-j7r2-xppq-m353`)
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Meskipun tidak dipanggil langsung di runtime saat ini, keberadaan dependensi rentan memicu kegagalan compliance/security scanning CI dan berisiko aktif bila developer di masa depan mengimpor modul terkait.
- **Rekomendasi perbaikan:** Hapus paket `firebase` yang tidak terpakai (lihat `SYS-01`) atau perbarui versi paket ke rilis bebas kerentanan, serta pasang `npm audit` / dependency check di CI.
- **Test case yang diperlukan:**
  1. Jalankan `bun audit` / `npm audit --audit-level=high` dan pastikan 0 kerentanan tingkat High/Critical.

---

### `SEC-10`: Backup Otomatis di Disk dan Ekspor Klien Berisi PII & Token Tanpa Enkripsi
- **ID temuan:** `SEC-10`
- **Lokasi file:** `server/db/backup.ts:60-61`, `src/utils/format.ts:548-561`
- **Deskripsi masalah:** Backup harian server (`ksb-auto-backup-YYYY-MM-DD.json`) ditulis dalam JSON plaintext di filesystem (`fs.writeFileSync` dengan umask default) berisi nama lengkap pelanggan, nomor WhatsApp, alamat lengkap, dan foto base64. Sementara itu, `exportBackupJSON` di sisi klien juga menyertakan properti `techPortalToken` jika ada di state.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Kebocoran akses filesystem, container volume, atau file backup unduhan di laptop admin langsung mengekspos seluruh data pribadi pelanggan (risiko kepatuhan perlindungan data pribadi / UU PDP) beserta token akses portal teknisi.
- **Rekomendasi perbaikan:** Enkripsi arsip backup server sebelum disimpan/diunggah ke storage eksternal, setel permission file terbatas (`0o600`), dan hapus `techPortalToken` dari serializer ekspor backup di frontend maupun endpoint ekspor JSON standar bila tidak diperlukan untuk pemulihan.
- **Test case yang diperlukan:**
  1. Periksa output JSON ekspor klien dan server — pastikan tidak memuat `techPortalToken` aktif maupun kredensial sistem.
  2. Verifikasi mekanisme enkripsi/dekripsi backup sebelum deployment produksi.

---

### `SEC-11`: Limit Payload 3 MB Tidak Selaras dengan Kapasitas Upload Foto Base64 pada Order/Restore
- **ID temuan:** `SEC-11`
- **Lokasi file:** `server.ts:80`, `server/db/repository.ts:81-166`, `src/components/TechnicianPortalView.tsx:24-66`
- **Deskripsi masalah:** Meskipun backend memvalidasi magic bytes JPEG/PNG/WebP per foto (`repository.ts:94-122`), satu order mengizinkan 4 foto *before* + 4 foto *after* (total 8 foto hingga ~500 KB karakter base64 per foto = ~4 MB). Ketika teknisi mengunggah 8 foto sekaligus atau admin memulihkan backup berisi foto, request melampaui limit `express.json({ limit: '3mb' })` dan gagal dengan HTTP 413.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Teknisi di lapangan gagal mengunggah dokumentasi pekerjaan lengkap dan proses restore backup gagal total saat data sudah memiliki foto lapangan.
- **Rekomendasi perbaikan:** Migrasikan penyimpanan foto dari base64 inline di JSON/SQLite ke endpoint upload multipart (`multipart/form-data`) terpisah dengan penyimpanan Object Storage (GCS/S3) yang menyimpan URL/object-key aman di database dan membatasi ukuran file per unggahan secara deterministik.
- **Test case yang diperlukan:**
  1. Unggah 4 foto before + 4 foto after pada skenario maksimal ukuran yang diizinkan — pastikan sukses tersimpan tanpa HTTP 413.
  2. Unggah file palsu (mis. SVG/HTML ber-ekstensi `.jpg` atau payload non-gambar) — pastikan backend menolak berdasarkan validasi magic bytes.

---

<a id="doc-5-docs-audit-system-audit-md"></a>
### [5] docs/audit/SYSTEM_AUDIT.md

**Original Path:** `docs/audit/SYSTEM_AUDIT.md`

# SYSTEM AUDIT REPORT — KITA SIAP BANTU

**Tanggal Audit:** 2026-12-04  
**Scope Audit:** Bagian A — Arsitektur Sistem, Struktur Folder, Entry Points, Dependensi, Routing, State Management, API, Error Handling, Environment Variables, dan Build Configuration  
**Repository:** `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`  
**Status Fase:** Phase 1 — Full System Audit (Read-Only, Tanpa Perubahan Kode/Database)

---

## 1. Ringkasan Eksekutif Arsitektur

Aplikasi **KITA SIAP BANTU** dibangun dengan arsitektur **monolitik full-stack single-node** berbasis **React 19 + TypeScript + Vite** di frontend dan **Express 4 + `node:sqlite`** di backend (`server.ts`), dengan isolasi multi-entry HTML (`index.html`, `admin.html`, `tech.html`). Fondasi operasionalnya cukup matang untuk tahap prototipe/staging awal karena sudah memisahkan bundle publik/teknisi/admin, menerapkan transaksi SQLite `BEGIN IMMEDIATE`, menyertakan audit internal (ADIS), dan memiliki worker sinkronisasi Google Sheets serta backup harian.

Namun, audit menemukan beberapa risiko arsitektural sebelum layak menjadi sistem perusahaan multi-layanan produksi: dependensi dan metadata yang tidak sinkron dengan implementasi aktual (paket unused dengan vulnerability, build tooling di `dependencies`), ketiadaan transpilasi server build (`"build": "vite build"` hanya membangun frontend), dualisme state client `localStorage` vs SQLite, absennya React `ErrorBoundary` dan centralized Express error middleware, serta keterbatasan pola sinkron/single-process pada rate limiter, SSE, dan scheduler.

---

## 2. Inventaris Stack, Dependensi, dan Entry Points

### 2.1 Struktur Direktori Utama
- `/` — Konfigurasi root (`package.json`, `tsconfig.json`, `vite.config.ts`, `.env.example`, `metadata.json`), 3 HTML entry (`index.html`, `admin.html`, `tech.html`), entrypoint backend `server.ts`, plus artefak non-aplikasi/runtime (`3000/`, `ADIS/`, `Logo KITA SIAP BANTU.png`, `firebase-applet-config.json`).
- `/server/` — Modul backend:
  - `server/auth.ts` (autentikasi admin, sesi cookie, kriptografi token teknisi AES-256-GCM)
  - `server/db/database.ts` (koneksi SQLite, migrasi `001`–`007`, seeding)
  - `server/db/repository.ts` (2.895 baris: seluruh query & mutasi transaksional)
  - `server/db/adisValidator.ts` (audit integritas data & laporan ADIS)
  - `server/db/backup.ts` (snapshot JSON harian otomatis di disk)
  - `server/integrations/googleSheetsMirror.ts` (worker 1-way sync ke Google Sheets)
- `/src/` — Frontend React 19:
  - `src/entries/public.tsx`, `src/entries/admin.tsx`, `src/entries/tech.tsx`
  - `src/App.tsx`, `src/store/useOpsStore.ts`, `src/types.ts`
  - `src/components/*` (23 komponen utama + `charts/` + `icons/`)
  - `src/lib/googleAuth.ts`, `src/lib/googleSheetsApi.ts`
  - `src/utils/crm.ts`, `src/utils/format.ts`, `src/utils/defaultCatalog.ts`

### 2.2 Entry Points Frontend & Backend

| Kanal | HTML Entry | JS/TS Entry | Route Express (`server.ts`) | Catatan Isolasi |
| :--- | :--- | :--- | :--- | :--- |
| Admin CRM | `admin.html` | `src/entries/admin.tsx` → `src/App.tsx` | `/`, `/admin`, `/admin/*` | Terisolasi dari bundle publik & teknisi |
| Portal Publik | `index.html` | `src/entries/public.tsx` → `PublicPortalView` | `/layanan`, `/bio`, `/pesan`, `/lacak` | Routing manual `history.pushState` |
| Portal Teknisi | `tech.html` | `src/entries/tech.tsx` → `TechnicianPortalView` | `/t/:token` | Single-segment token path |
| Backend Server | — | `server.ts` | Port `3000` (default) | Menjalankan `vite.middlewares` saat dev, `dist/` saat prod |

### 2.3 Peta Permukaan API (`server.ts`)

| Namespace | Auth Guard | Rate Limit | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Publik | — | Health check statis (`{ ok: true }`) |
| `/api/public/*` | Publik (tanpa login) | `/orders` (10/mnt), `/track` (5/mnt) | Tarif, ketersediaan slot, buat order, tracking invoice+4 digit WA |
| `POST /api/webhooks/leads` | Optional `x-ksb-webhook-secret` | 30/mnt | Ingest lead eksternal (n8n/Zapier/WA bot) |
| `/api/tech/*` | Token AES-GCM (`ksb.t1.*`) | 40/mnt | Ambil detail tugas & update status/foto/laporan teknisi |
| `/api/admin/auth/*` | Publik untuk `status`/`setup`/`login`; Session untuk `logout`/`change-password` | Lockout 5x gagal / 15 mnt (kecuali `change-password`) | Bootstrap auth, login passcode, rotasi password |
| `/api/admin/*` | `requireAdminAuth` (cookie `ksb_admin_session`) + `requireSameOriginMutation` | — | CRUD order, tarif, teknisi, settings, SSE `/events`, ADIS, backup JSON, Sheets mirror |

---

## 3. Daftar Temuan Audit Sistem & Arsitektur

### `SYS-01`: Dependensi & Kapabilitas AI/Firebase Tidak Terpakai namun Terpasang di Produksi
- **ID temuan:** `SYS-01`
- **Lokasi file:** `package.json:15,20`, `.env.example:4`, `metadata.json:5`, `firebase-applet-config.json`
- **Deskripsi masalah:** `package.json` mencantumkan `@google/genai` (`^2.4.0`) dan `firebase` (`^13.4.0`) dalam runtime `dependencies`, `.env.example` mendeklarasikan `GEMINI_API_KEY`, dan `metadata.json` mencantumkan `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`, padahal seluruh codebase `src/` dan `server/` tidak memanggil Gemini API maupun Firebase SDK.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Memperbesar ukuran `node_modules` dan surface area keamanan rantai pasok (terbukti `bun audit` melaporkan 5 kerentanan CVE pada dependensi transitif `firebase` yaitu `@grpc/grpc-js` dan `websocket-driver`), serta membingungkan tim engineering/DevOps saat provisioning environment produksi.
- **Rekomendasi perbaikan:** Hapus `@google/genai`, `firebase`, serta konfigurasi `GEMINI_API_KEY` dan `firebase-applet-config.json` jika memang tidak digunakan dalam roadmap operasional, atau dokumentasikan secara eksplisit bila sengaja dicadangkan untuk fitur mendatang.
- **Test case yang diperlukan:**
  1. Verifikasi `npm run build`, `npm run lint`, dan seluruh endpoint backend tetap lulus setelah penghapusan dependensi unused.
  2. Verifikasi `npm audit` / `bun audit` tidak lagi melaporkan advisories dari dependensi transitif unused.

---

### `SYS-02`: Penempatan Build Tooling di `dependencies`, Versi TypeScript Tidak Standar, dan Absennya `engines`
- **ID temuan:** `SYS-02`
- **Lokasi file:** `package.json:8,16-17,25,28-36`
- **Deskripsi masalah:** Paket build-time (`@tailwindcss/vite`, `@vitejs/plugin-react`, `vite`) berada di `dependencies` alih-alih `devDependencies`. `devDependencies` mencantumkan `typescript: "^7.0.2"` sementara `start` menjalankan `"node server.ts"` secara langsung (mengandalkan fitur Node type-stripping bawaan Node `>=22.14` dan `node:sqlite`), namun tidak ada field `"engines"` pada `package.json`.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Container produksi menginstal paket build tidak perlu (`npm prune --omit=dev` gagal memisahkan runtime), risiko build/runtime mismatch di mesin CI atau Cloud Run bila runtime Node `<22.14`, dan potensi inkonsistensi kompilasi TypeScript lintas lingkungan developer.
- **Rekomendasi perbaikan:** Pindahkan `@tailwindcss/vite`, `@vitejs/plugin-react`, dan `vite` ke `devDependencies`; selaraskan versi `typescript` ke rilis stabil yang teruji oleh tim; tambahkan `"engines": { "node": ">=22.14.0" }` di `package.json`.
- **Test case yang diperlukan:**
  1. Uji instalasi bersih `npm ci --omit=dev` dilanjutkan dengan menjalankan artifact produksi di Node 22 LTS.
  2. Uji `tsc --noEmit` berjalan konsisten di local dan CI environment.

---

### `SYS-03`: Build Pipeline Tidak Mengompilasi Backend dan Mengimpor File `.ts` dari `src/` Secara Langsung
- **ID temuan:** `SYS-03`
- **Lokasi file:** `package.json:8-9`, `tsconfig.json:24-25`, `server.ts:60-66`, `server/db/repository.ts:1-22`, `vite.config.ts:16-28`
- **Deskripsi masalah:** Skrip `"build": "vite build"` hanya memproduksi bundle frontend di `dist/` (`index.html`, `admin.html`, `tech.html`). Kode server (`server.ts`, `server/**/*.ts`) tidak pernah di-compile menjadi JavaScript produksi dan justru mengeksekusi `.ts` secara langsung via `node server.ts` sambil mengimpor modul shared di `src/` (`src/types.ts`, `src/utils/defaultCatalog.ts`, `src/utils/format.ts`) dengan ekstensi `.ts`. Selain itu, `tsconfig.json` menetapkan `"noEmit": true` dan `"types": ["vite/client"]` secara global sehingga server tidak memiliki `tsconfig.server.json` terpisah.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Kegagalan startup tersembunyi di produksi jika kode di `src/` atau `server/` memakai sintaks TypeScript yang tidak didukung native type-stripping Node (misalnya `enum`, parameter properties, atau path alias `@/*`), serta membuat image container produksi bergantung pada source TypeScript mentah.
- **Rekomendasi perbaikan:** Pisahkan kode kontrak/utilitas bersama ke direktori `shared/` (tanpa ketergantungan DOM/Vite), buat konfigurasi kompilasi server (misalnya `esbuild` atau `tsc` ke `dist-server/`) agar `npm run start` menjalankan JS hasil kompilasi, dan bersihkan file statis berukuran besar yang tidak terpakai di root (`Logo KITA SIAP BANTU.png`, folder `ADIS/`).
- **Test case yang diperlukan:**
  1. Jalankan `npm run build` yang memproduksi baik `dist/` maupun `dist-server/`.
  2. Verifikasi `NODE_ENV=production node dist-server/server.js` berjalan tanpa `tsx` maupun source TypeScript runtime.

---

### `SYS-04`: Ketergantungan Sisa pada `localStorage` dan Mode Fallback Lokal di `useOpsStore`
- **ID temuan:** `SYS-04`
- **Lokasi file:** `src/store/useOpsStore.ts:166-172,197-204,299,326`, `src/components/SettingsView.tsx:263-266`
- **Deskripsi masalah:** Store admin masih mempertahankan `TARIFFS_STORAGE_KEY` di `localStorage` dan flag `storageMode: 'sqlite' | 'local'`. Jika `/api/admin/bootstrap` gagal atau jaringan terputus sementara, state bisa jatuh ke mode `'local'` atau membaca tarif lama dari browser alih-alih menampilkan status error sinkronisasi yang tegas (fail-closed).
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Admin dapat keliru mengira perubahan tarif atau data operasional tersimpan ke server padahal hanya tersimpan secara lokal di browser atau menampilkan tarif kedaluwarsa, menyebabkan perbedaan harga antara kalkulator admin dengan booking publik.
- **Rekomendasi perbaikan:** Hapus fallback state mutasi `'local'` untuk operasi CRM/tarif produksi, pertahankan SQLite backend sebagai single source of truth, dan tampilkan banner error eksplisit beserta tombol retry saat bootstrap atau mutasi API gagal.
- **Test case yang diperlukan:**
  1. Simulasikan backend mengembalikan HTTP 500/503 saat `bootstrap()` — pastikan UI menampilkan state error yang jelas tanpa berpindah ke mode penyimpanan lokal palsu.
  2. Verifikasi perubahan tarif di satu tab langsung tercermin ke tab lain dan ke endpoint `/api/public/tariffs`.

---

### `SYS-05`: Routing Halaman Publik dan Teknisi Rentan 404 pada Sub-Path dan Static HTML Bypass
- **ID temuan:** `SYS-05`
- **Lokasi file:** `src/entries/public.tsx:30-37`, `server.ts:1435-1457`
- **Deskripsi masalah:** Express hanya mendaftarkan path persis `['/layanan', '/bio', '/pesan', '/lacak']` untuk `index.html` dan `/t/:token` (single segment) untuk `tech.html`. Navigasi klien memakai `window.history.pushState` manual. Selain itu, `express.static(distDir, { index: false })` pada `server.ts:1443` memungkinkan akses langsung ke `/admin.html`, `/index.html`, `/tech.html` yang melewati pencocokan route eksplisit.
- **Tingkat risiko:** `Low`
- **Dampak bisnis:** Tautan eksternal dengan trailing slash atau sub-path seperti `/pesan/ac` atau `/layanan/` dapat menghasilkan HTTP 404 di produksi, mengganggu konversi link bio/iklan.
- **Rekomendasi perbaikan:** Normalisasi trailing slash di Express, tangani fallback sub-path publik/admin secara konsisten, dan cegah `express.static` melayani mentah `.html` entrypoints di luar route handler yang sudah dilengkapi header keamanan.
- **Test case yang diperlukan:**
  1. Request `GET /pesan/`, `GET /layanan/`, `GET /admin.html` dan pastikan perilaku routing serta header respons konsisten sesuai kebijakan.

---

### `SYS-06`: Ketiadaan React `ErrorBoundary` dan Pelanggaran Aturan Ketat TypeScript (`any`)
- **ID temuan:** `SYS-06`
- **Lokasi file:** `src/entries/admin.tsx:1-6`, `src/entries/public.tsx:1-53`, `src/entries/tech.tsx:1-24`, `src/lib/googleSheetsApi.ts:107,175`
- **Deskripsi masalah:** Ketiga entrypoint React tidak membungkus root tree dengan komponen `ErrorBoundary`. Di sisi tipe data, `src/lib/googleSheetsApi.ts` menggunakan tipe `any` secara eksplisit (`row: any` / parsing response Sheets) yang melanggar aturan standar TypeScript ketat proyek.
- **Tingkat risiko:** `Low`
- **Dampak bisnis:** Satu runtime error render pada grafik, invoice, atau parsing Google Sheets akan membuat seluruh layar putih (blank screen) tanpa pesan pemulihan bagi admin maupun pelanggan.
- **Rekomendasi perbaikan:** Tambahkan komponen `AppErrorBoundary` pada seluruh entrypoint (`admin`, `public`, `tech`) dengan opsi reload/kembali aman, dan gantikan seluruh tipe `any` di `googleSheetsApi.ts` dengan interface/type guard Google Sheets REST API yang eksplisit.
- **Test case yang diperlukan:**
  1. Simulasikan thrown error di komponen child `AdminDashboard` dan `PublicPortalView` — pastikan fallback UI ErrorBoundary muncul, bukan blank screen.
  2. Aktifkan rule ESLint `@typescript-eslint/no-explicit-any` dan pastikan zero error.

---

### `SYS-07`: Absennya Centralized Express Error Handler dan Catching pada Handler Sinkron/Asinkron
- **ID temuan:** `SYS-07`
- **Lokasi file:** `server.ts:80,411-1462`
- **Deskripsi masalah:** `server.ts` membungkus tiap endpoint dengan `try/catch` ad-hoc tanpa middleware error global Express `(err, req, res, next)`. Jika `express.json()` gagal mem-parse body JSON tidak valid (`SyntaxError`) atau terjadi exception di luar `try/catch` route asinkron (Express 4 tidak otomatis menangkap rejected Promise), respons default Express dapat mengembalikan HTML stack trace atau berpotensi menyebabkan unhandled rejection.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Klien API/webhook menerima HTML alih-alih JSON terstruktur pada payload malformed, dan error server tidak tercatat secara seragam untuk investigasi insiden produksi.
- **Rekomendasi perbaikan:** Tambahkan centralized JSON error-handling middleware di akhir pipeline Express (sebelum/sesudah API router) untuk menangani `SyntaxError` payload JSON (HTTP 400 JSON) dan error internal (HTTP 500 JSON tanpa stack trace di produksi), serta bungkus handler async dengan helper wrapper aman.
- **Test case yang diperlukan:**
  1. Kirim `POST /api/public/orders` dengan body JSON rusak (`{invalid`) → verifikasi respons HTTP 400 berformat `{ error: ... }` tanpa stack trace HTML.
  2. Simulasikan exception pada route async admin → verifikasi respons HTTP 500 JSON terformat rapi dan tercatat di log terstruktur.

---

## 2. Phase 2 — Security Hardening, ADIS & Reliability (docs/phase-2/)

<a id="doc-6-docs-phase-2-phase-2a-implementation-md"></a>
### [6] docs/phase-2/PHASE_2A_IMPLEMENTATION.md

**Original Path:** `docs/phase-2/PHASE_2A_IMPLEMENTATION.md`

# PHASE 2A IMPLEMENTATION REPORT — KITA SIAP BANTU

**Tanggal:** 2026-12-04  
**Fase:** Phase 2A — Critical Security & Data Protection (`GAP-02`, `SEC-01`, `SEC-02`, `SEC-03`, `DB-01`, serta `DB-02` terkait token teknisi)  
**Repository:** `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`  
**Status Git Lokal:** Lingkungan sandbox Google AI Studio (`/app/applet`) tidak memiliki direktori `.git` (`git status` -> `fatal: not a git repository`), sehingga pembuatan branch `phase-2A-critical-hardening` perlu dilakukan saat sinkronisasi ke repository GitHub.

---

## 1. Ringkasan Eksekutif

Phase 2A melaksanakan remediasi terkendali tanpa rewrite arsitektur maupun perubahan framework terhadap fondasi **React 19 + TypeScript + Express 4 + `node:sqlite`**. Seluruh perubahan memprioritaskan 5 isu kritis/tinggi pada fase pra-produksi:
1. Fondasi pengujian otomatis dan workflow CI (`GAP-02`).
2. Penutupan celah bypass rate-limiter via pemalsuan header `X-Forwarded-For` serta pembatasan memori bucket in-memory (`SEC-01`).
3. Penutupan celah pengambilalihan akun admin saat *first-boot* di produksi dan standarisasi verifikasi passcode berbasis `scrypt` (`SEC-02`, `GAP-03`).
4. Penghentian auto-minting token teknisi pada request `GET`, pemisahan kunci enkripsi `KSB_SESSION_SECRET` dari SQLite, penghapusan token dari backup/export JSON, dan penolakan API `?token=` via URL query (`SEC-03`, `DB-02`).
5. Pemisahan total antara **Full Backup Restore** dan **Google Sheets Merge Import**, disertai snapshot biner SQLite pra-restore (`VACUUM INTO`), validasi skema sebelum penghapusan, rollback atomik, preservasi `tracking_code` dan `idempotency_key`, serta ID berbasis `crypto.randomUUID()` (`DB-01`).

---

## 2. Verifikasi Temuan Audit Sebelum Implementasi

Seluruh laporan di `docs/audit/` diverifikasi terhadap kode sumber aktual:
- `SEC-01` (**Terkonfirmasi**): `getClientIp()` sebelumnya membaca langsung `req.headers['x-forwarded-for']`, dan 6 `Map` bucket tidak memiliki batas kapasitas maupun TTL eviction.
- `SEC-02` (**Terkonfirmasi**): `POST /api/admin/auth/setup` sebelumnya mengizinkan pengunjung pertama menetapkan passcode admin tanpa token otorisasi saat env passcode kosong; `verifyEnvPasscode()` memakai single-round `SHA-256`; startup produksi tidak memvalidasi secret wajib.
- `SEC-03` & `DB-02` (**Terkonfirmasi**): `getAllOrders()` sebelumnya memanggil `ensureTechTokenForOrder()` untuk setiap baris berteknisi sehingga `GET /api/admin/bootstrap` (termasuk setelah SSE revoke) langsung menerbitkan ulang token aktif; `getTechCipherKey()` menyimpan kunci AES di `app_settings`; `extractTechToken()` menerima `?token=`; ekspor backup menyertakan `techPortalToken`.
- `DB-01` (**Terkonfirmasi**): Tombol impor tab Google Sheets di UI sebelumnya terhubung ke endpoint full-wipe `POST /api/admin/backup/import`, `importBackupTx()` mengeksekusi `DELETE` tanpa snapshot pra-restore, menjatuhkan `idempotency_key`, dan membuat `customerId` dengan `Math.random()`.

---

## 3. Rincian Implementasi per Area

### A. Automated Testing Foundation (`GAP-02`)
- **Paket uji (`package.json`):** Menambahkan `vitest`, `supertest`, dan `@types/supertest` di `devDependencies`, serta skrip `"test": "vitest run"` dan `"test:watch": "vitest"`.
- **Konfigurasi (`vitest.config.ts`):** Lingkungan `node`, mencocokkan `tests/**/*.test.ts` dengan isolasi worker per file.
- **Isolasi Database Uji (`server/db/database.ts`, `tests/helpers/testEnv.ts`):** Menambahkan `closeDb()` dan `setDbDataDirOverride(dir)` sehingga seluruh pengujian menggunakan direktori sementara di `os.tmpdir()` dan tidak pernah menyentuh database live/preview.
- **Refaktor Entry Point (`server.ts`):** Memisahkan `createApp(options?)` dari `startServer()` agar Express app dapat diuji langsung oleh Supertest tanpa mengikat port jaringan saat `VITEST === 'true'`.
- **CI Pipeline (`.github/workflows/ci.yml`):** Workflow GitHub Actions di Node 22 menjalankan `npm ci`, `npm run lint`, `npm test`, dan `npm run build`.

### B. Proteksi Rate Limit & Bounded Memory (`SEC-01`)
- **`server/security/rateLimiter.ts`:**
  - `SlidingWindowRateLimiter`: mekanisme jendela geser dengan `prune()` berbasis TTL dan batas kapasitas `maxEntries` (default `10_000`) menggunakan eviksi LRU.
  - `AuthLockoutLimiter`: mencatat kegagalan auth dan waktu lockout dengan `prune()`, batas `maxEntries`, serta prioritas mempertahankan entri yang masih terkunci saat eviksi terjadi.
- **`server/security/startupConfig.ts` & `server.ts`:**
  - `resolveTrustProxyConfig()` membaca `KSB_TRUST_PROXY` (`false` default pada `test`, `1` default di luar test untuk topologi 1 hop reverse proxy seperti Cloud Run GFE).
  - `getClientIp(req)` diganti sepenuhnya menjadi `req.ip || req.socket?.remoteAddress || 'unknown'`, menghilangkan pembacaan manual `req.headers['x-forwarded-for']`.
  - Seluruh endpoint sensitif (`/api/admin/auth/login`, `/api/admin/auth/setup`, `/api/public/track`, `/api/public/orders`, `/api/tech/*`, `/api/webhooks/leads`) terhubung ke limiter yang baru.

### C. Pengamanan First-Boot Admin Setup (`SEC-02`)
- **`server/security/startupConfig.ts` & `server/auth.ts`:**
  - `assertProductionSecurityConfig()` / `validateAdminProductionStartup(IS_PROD)` melakukan *fail-fast* pada saat `createApp({ isProd: true })` jika `KSB_SESSION_SECRET` kurang dari 32 karakter, atau jika admin belum diinisialisasi sementara `KSB_ADMIN_PASSCODE` maupun `KSB_ADMIN_BOOTSTRAP_TOKEN` (min. 16 karakter) belum disetel.
  - `claimInitialAdminPasscode()` mewajibkan `bootstrapToken` yang cocok secara constant-time di mode produksi (atau ketika `KSB_REQUIRE_BOOTSTRAP_TOKEN=true` / token disetel), dan menulis `admin_passcode_hash` + penanda `admin_bootstrap_used_at` secara atomik dalam transaksi `BEGIN IMMEDIATE` agar setup hanya dapat berhasil **satu kali**.
  - `verifyEnvPasscode()` ditingkatkan dari raw `SHA-256` menjadi `crypto.scryptSync` + salt acak per sesi boot + `crypto.timingSafeEqual`.
- **Frontend (`src/components/AdminAuthScreen.tsx`, `src/store/useOpsStore.ts`, `src/App.tsx`):**
  - Menampilkan input *Token Bootstrap Server* saat `requiresBootstrapToken === true` dan meneruskannya ke `POST /api/admin/auth/setup`.

### D. Pengamanan Lifecycle Token Teknisi (`SEC-03`, `DB-02`)
- **`server/auth.ts`:**
  - `getTechCipherKey()` mewajibkan `KSB_SESSION_SECRET` (min. 32 karakter) di produksi dan memakai kunci memori proses sementara di mode dev — **tidak lagi membaca atau menulis `tech_token_cipher_key` di tabel SQLite `app_settings`**.
  - Menambahkan `getActiveTechTokensMap()` sebagai query baca murni (0 operasi tulis SQL).
  - Mengganti ID baris token menjadi `ttok-${crypto.randomUUID()}`.
- **`server/db/repository.ts`:**
  - `getAllOrders()` kini menggunakan `getActiveTechTokensMap()`, sehingga endpoint `GET` tidak pernah mencetak atau merotasi token teknisi.
  - `upsertOrderTx()` hanya memanggil `ensureTechTokenForOrder()` saat `prevTechId !== technicianId`; jika admin menyunting detail order tanpa mengganti teknisi, token yang sudah dicabut tetap tidak aktif.
- **`server.ts` & `src/utils/format.ts` & `server/db/backup.ts`:**
  - `requireTechAuth()` menolak query parameter `?token=...` pada `/api/tech/*` dengan HTTP `400` dan hanya menerima header `Authorization: Bearer` atau `X-Tech-Token`.
  - `buildBackupPayload()` dan `exportBackupJSON()` menghapus field `techPortalToken` dari seluruh payload ekspor/backup.

### E. Pemisahan Backup Restore vs Google Sheets Merge (`DB-01`)
- **`server/db/backup.ts`:**
  - Menambahkan `createPreRestoreSnapshot()` yang mengeksekusi `VACUUM INTO` ke file `.tmp` lalu mengatur izin `0o600` dan melakukan `renameSync` secara atomik sebelum mutasi restore destruktif.
  - Memperbarui `runDailyBackupIfNeeded()` memakai pola tulis-temp + `0o600` + `renameSync`.
- **`server/db/repository.ts` & `server.ts`:**
  - `importBackupTx()` memvalidasi tipe struktur, `version` (`1`–`4`), duplikasi ID/invoice/`trackingCode`/`idempotencyKey`, keabsahan `categoryId`, dan nilai numerik non-negatif **sebelum** membuat snapshot atau mengeksekusi `DELETE`. Proses restore mempertahankan `tracking_code` dan `idempotency_key`, memakai `crypto.randomUUID()` (menggantikan seluruh `Math.random()` ID order/teknisi/customer), serta tetap atomik dalam `BEGIN IMMEDIATE ... COMMIT / ROLLBACK`.
  - Menambahkan `importOrdersFromSheetsMergeTx()` + endpoint `POST /api/admin/sheets/import-orders` untuk impor Google Sheets secara *non-destructive merge/upsert*: order lama di luar daftar tab tetap utuh, sedangkan order yang cocok memperbarui field operasional dari sheet tanpa menghapus `tracking_code`, `idempotency_key`, foto sebelum/sesudah, catatan lapangan, biaya operasional/komisi, maupun `technician_tokens`.
- **Frontend (`src/components/AdminDashboard.tsx`, `src/components/GoogleSheetsView.tsx`, `src/store/useOpsStore.ts`):**
  - Menghubungkan aksi impor tab Google Sheets ke `onImportSheetsOrders` (`POST /api/admin/sheets/import-orders`), bukan ke `importBackupData` (`POST /api/admin/backup/import`).

---

## 4. Daftar File yang Dibuat / Diubah

- **Dibuat:**
  - `vitest.config.ts`
  - `.github/workflows/ci.yml`
  - `server/security/rateLimiter.ts`
  - `server/security/startupConfig.ts`
  - `tests/helpers/testEnv.ts`
  - `tests/unit/rateLimiter.test.ts`
  - `tests/unit/authSecurity.test.ts`
  - `tests/integration/rateLimitBypass.test.ts`
  - `tests/integration/adminBootstrap.test.ts`
  - `tests/integration/techTokens.test.ts`
  - `tests/db/backupAndSheetsImport.test.ts`
  - `docs/phase-2/PHASE_2A_IMPLEMENTATION.md`
  - `docs/phase-2/PHASE_2A_TEST_REPORT.md`
  - `docs/phase-2/PHASE_2A_SECURITY_CHANGES.md`
- **Diubah:**
  - `package.json`, `.env.example`
  - `server.ts`, `server/auth.ts`, `server/db/database.ts`, `server/db/backup.ts`, `server/db/repository.ts`
  - `src/App.tsx`, `src/store/useOpsStore.ts`, `src/utils/format.ts`, `src/components/AdminAuthScreen.tsx`, `src/components/AdminDashboard.tsx`, `src/components/GoogleSheetsView.tsx`, `src/components/ScheduleDispatchView.tsx`, `src/components/SettingsView.tsx`, `src/components/TechnicianPortalView.tsx`, `src/entries/tech.tsx`

---

<a id="doc-7-docs-phase-2-phase-2a-security-changes-md"></a>
### [7] docs/phase-2/PHASE_2A_SECURITY_CHANGES.md

**Original Path:** `docs/phase-2/PHASE_2A_SECURITY_CHANGES.md`

# PHASE 2A SECURITY CHANGES & REMAINING RISKS — KITA SIAP BANTU

**Tanggal:** 2026-12-04  
**Scope:** Kontrol Keamanan Kritis Phase 2A (`SEC-01`, `SEC-02`, `SEC-03`, `DB-01`, `DB-02`, `GAP-02`, `GAP-03`)  
**Catatan Kepatuhan:** Laporan ini tidak mencantumkan isi secrets, password, token, atau kunci kriptografi.

---

## 1. Perubahan Kontrol Keamanan pada Phase 2A

| ID Temuan | Sebelum Remediasi | Sesudah Remediasi Phase 2A | Status |
| :--- | :--- | :--- | :---: |
| **`GAP-02`** | 0 automated test, tidak ada test script maupun CI workflow | Test suite Vitest + Supertest (`18` tes unit/integrasi/DB terisolasi) dan `.github/workflows/ci.yml` | **Selesai (Dasar Kritis)** |
| **`SEC-01`** | `getClientIp()` membaca header mentah `X-Forwarded-For`; 6 `Map` bucket unbounded | `req.ip` berbasis `trust proxy` (`KSB_TRUST_PROXY`); `SlidingWindowRateLimiter` & `AuthLockoutLimiter` dengan TTL `prune()` + `maxEntries` LRU cap | **Terselesaikan** |
| **`SEC-02` & `GAP-03`** | `/api/admin/auth/setup` terbuka anonim; env passcode pakai SHA-256 polos; tidak ada fail-fast check di produksi | Fail-fast startup di `NODE_ENV=production` jika `KSB_SESSION_SECRET` / auth bootstrap tidak aman; `KSB_ADMIN_BOOTSTRAP_TOKEN` wajib 1x pakai di prod; env passcode pakai `scryptSync` + `timingSafeEqual` | **Terselesaikan** |
| **`SEC-03` & `DB-02`** | `getAllOrders()` melakukan auto-mint token saat `GET`; master key AES bisa tersimpan di SQLite `app_settings`; API `?token=` diterima di query string; ekspor memuat `techPortalToken` | Query baca `getActiveTechTokensMap()` tanpa write; `tech_token_cipher_key` tidak lagi dibaca/disimpan di SQLite; `?token=` ditolak (`400`) di `/api/tech/*`; `techPortalToken` dihapus dari payload backup/export | **Terselesaikan** |
| **`DB-01`** | Impor Google Sheets memanggil full-wipe `importBackupTx`; tidak ada snapshot pra-restore; `idempotency_key` hilang; ID pakai `Math.random()` | Endpoint terpisah `/api/admin/sheets/import-orders` (non-destructive merge); validasi skema sebelum delete; snapshot `VACUUM INTO` (`0o600`) sebelum restore penuh; preservasi `tracking_code` & `idempotency_key`; ID pakai `crypto.randomUUID()` | **Terselesaikan** |

---

## 2. Catatan Penting Konfigurasi Produksi

Sebelum menjalankan server dengan `NODE_ENV=production`:
1. **`KSB_SESSION_SECRET`** (wajib minimal 32 karakter acak) harus disetel melalui secret manager/environment server.
2. Jika database produksi belum memiliki passcode admin:
   - Setel **`KSB_ADMIN_PASSCODE`** (dikelola di env server), **atau**
   - Setel **`KSB_ADMIN_BOOTSTRAP_TOKEN`** (minimal 16 karakter) untuk mengotorisasi aktivasi passcode pertama kali via halaman admin satu kali saja.
3. **`KSB_TRUST_PROXY`** harus disesuaikan dengan topologi proxy produksi (`"1"` di belakang Cloud Run / 1 reverse proxy; `"false"` bila koneksi langsung tanpa proxy).
4. Karena mekanisme pembuka awal UI Portal Teknisi (`/t/:token`) mengirimkan token melalui header `Authorization: Bearer` setelah membaca segmen path URL `/t/:token`, dokumentasi deployment tetap perlu memastikan akses log proxy/CDN melakukan masking atau tidak menyimpan path `/t/:token` secara berkepanjangan (selaras kebijakan portal link teknisi).

---

## 3. Sisa Risiko & Temuan yang Sengaja Dijadwalkan ke Phase 2B+

Temuan berikut **belum** diubah pada Phase 2A karena berada di luar cakupan kontrol kritikal Phase 2A dan dijadwalkan untuk fase berikutnya:

### Keamanan & Kepatuhan (Menunggu Phase 2B)
- **`SEC-04`**: Hardening cookie `SameSite` agar tidak dapat di-downgrade oleh header `x-ksb-embedded`/`sec-fetch-site` di produksi, penambahan header HTTP keamanan global (`nosniff`, `Referrer-Policy`, `HSTS`), serta penutupan akses statis mentah `*.html`.
- **`SEC-05`**: Validasi skema ketat/whitelist di `/api/public/orders` dan `/api/webhooks/leads` (memaksa `isTest = false` untuk jalur publik/webhook serta scoping `idempotencyKey`).
- **`SEC-06`**: Rate limiting & lockout pada `/api/admin/auth/change-password` serta peningkatan panjang/kompleksitas minimum passcode produksi.
- **`SEC-07`**: Mitigasi Formula Injection (CWE-1236) pada `escapeCsvCell` dan pengubahan `valueInputOption` menjadi `'RAW'` pada Google Sheets client sync (`src/lib/googleSheetsApi.ts`).
- **`SEC-08`**: Pemangkasan scope OAuth Google Drive berlebih dan escaping backslash pada query pencarian Drive API.
- **`SEC-09`**: Penghapusan dependensi `firebase` tidak terpakai guna menghilangkan 5 kerentanan transitif (`4 high`, `1 low` pada `bun audit`).
- **`SEC-10`**: Enkripsi file backup harian di disk dan off-site backup.
- **`SEC-11` / `GAP-09`**: Batas payload 3 MB JSON untuk 8 foto base64 inline (migrasi upload multipart & object storage).

### Database, Integritas Bisnis & UI/UX (Menunggu Phase 2B)
- **`DB-03` s/d `DB-09`**: Trigger immutability `audit_events`, constraint aritmetika `service_orders`, konsistensi filter `is_test = 0` di query integritas ADIS (`DB-05`), pembersihan `sheets_sync_queue` saat reset, penyeragaman timezone `Asia/Jakarta` pada backup harian (`DB-07`), `.gitignore` folder `3000/` (`DB-08`), dan sequence invoice atomik (`DB-09`).
- **`BUG-01` s/d `BUG-12`**: Rollback mutasi UI optimistik & toast akurat (`BUG-01`), debounce/save Master Tarif (`BUG-02`), state machine status order & refund pembatalan (`BUG-03`), validasi kapasitas slot atomik dalam transaksi (`BUG-04`), penyatuan skema Google Sheets 16 vs 22 kolom tanpa clear-before-write (`BUG-05`), isolasi `ORDER UJI` dari badge/Sheets (`BUG-06`), serta perbaikan range pembacaan Sheets `A1:R500` yang memotong kolom `S:V` (`BUG-12`).
- **`GAP-01`, `GAP-04` s/d `GAP-10`, `SYS-01` s/d `SYS-07`**: Readiness probe `/api/ready`, structured JSON logging, graceful shutdown `SIGTERM`/`SIGINT`, kompilasi server JS (`dist-server/`), penghapusan mode `'local'` fallback pada `useOpsStore`, React `ErrorBoundary`, dan dukungan multi-operator RBAC.

---

<a id="doc-8-docs-phase-2-phase-2a-test-report-md"></a>
### [8] docs/phase-2/PHASE_2A_TEST_REPORT.md

**Original Path:** `docs/phase-2/PHASE_2A_TEST_REPORT.md`

# PHASE 2A TEST & VERIFICATION REPORT — KITA SIAP BANTU

**Tanggal Eksekusi:** 2026-12-04  
**Test Runner:** Vitest `v5.1.2` + Supertest `v7.3.2` (`environment: node`)  
**Isolasi Database:** Seluruh tes menggunakan direktori temporer terisolasi (`os.tmpdir()/ksb-p2a-test-*`) via `setDbDataDirOverride()` dan membersihkan direktori setelah selesai; database preview/operasional tidak pernah disentuh.

---

## 1. Ringkasan Hasil Pengujian Otomatis (`npm test`)

| File Pengujian | Cakupan Temuan | Jumlah Tes | Status | Durasi |
| :--- | :--- | :---: | :---: | :---: |
| `tests/unit/rateLimiter.test.ts` | `SEC-01`, `GAP-02` | 3 | **PASS** | ~30 ms |
| `tests/unit/authSecurity.test.ts` | `SEC-02`, `SEC-03` | 5 | **PASS** | ~315 ms |
| `tests/integration/rateLimitBypass.test.ts` | `SEC-01` | 3 | **PASS** | ~1.31 s |
| `tests/integration/adminBootstrap.test.ts` | `SEC-02` | 3 | **PASS** | ~473 ms |
| `tests/integration/techTokens.test.ts` | `SEC-03`, `DB-02` | 1 | **PASS** | ~408 ms |
| `tests/db/backupAndSheetsImport.test.ts` | `DB-01` | 3 | **PASS** | ~457 ms |
| **TOTAL** | — | **18** | **18 / 18 PASS** | **6.62 s** |

---

## 2. Detail Skenario Pengujian yang Dijalankan

### 2.1 `tests/unit/rateLimiter.test.ts` (`SEC-01`)
1. Menegakkan batas sliding window per kunci IP dan memulihkan kuota setelah TTL berakhir.
2. Melakukan `prune()` terhadap bucket kadaluarsa dan membatasi jumlah entri maksimal (`maxEntries = 50`) meskipun menerima 500 IP berbeda.
3. Menguji `AuthLockoutLimiter` saat terjadi 5 kegagalan login, memastikan bucket yang masih terkunci tidak tergeser ketika diserang banjir IP baru melebihi kapasitas, serta memastikan pembersihan setelah masa lockout berakhir.

### 2.2 `tests/unit/authSecurity.test.ts` (`SEC-02`, `SEC-03`)
1. Menolak startup `isProd: true` bila `KSB_SESSION_SECRET` kosong atau < 32 karakter.
2. Menolak startup `isProd: true` tanpa `KSB_ADMIN_HASH` bila `KSB_ADMIN_PASSCODE` dan `KSB_ADMIN_BOOTSTRAP_TOKEN` kosong atau < 16 karakter.
3. Memvalidasi startup `isProd: true` lolos saat secret memenuhi syarat dan mode dev (`isProd: false`) tetap diizinkan.
4. Menguji verifikasi `KSB_ADMIN_PASSCODE` memakai `scryptSync` + `timingSafeEqual` dan menolak setup ulang (`claimInitialAdminPasscode`).
5. Memastikan penerbitan token teknisi tidak pernah menulis `tech_token_cipher_key` ke tabel `app_settings` SQLite.

### 2.3 `tests/integration/rateLimitBypass.test.ts` (`SEC-01`)
1. Mengirim 5 login gagal dengan header `X-Forwarded-For` acak pada `trustProxy: false` — percobaan ke-6 mendapat HTTP `429`.
2. Menguji topologi single reverse proxy (`trustProxy: 1`) dengan memalsukan IP paling kiri (`X-Forwarded-For: <spoof>, 203.0.113.42`) — percobaan ke-6 tetap mendapat HTTP `429`, sementara IP klien nyata lain (`203.0.113.88`) tetap dilayani (`200`).
3. Menguji ketahanan terhadap spoofed `X-Forwarded-For` pada 5 endpoint tambahan:
   - `POST /api/admin/auth/setup` (lockout 429)
   - `POST /api/public/track` (rate limit 429 setelah 5 req)
   - `POST /api/public/orders` (rate limit 429 setelah 10 req)
   - `POST /api/webhooks/leads` (rate limit 429 setelah 30 req)
   - `POST /api/tech/task` (rate limit 429 setelah 40 req)

### 2.4 `tests/integration/adminBootstrap.test.ts` (`SEC-02`)
1. Startup `createApp({ isProd: true })` melempar error fail-fast saat `KSB_SESSION_SECRET` atau `KSB_ADMIN_BOOTSTRAP_TOKEN` tidak lengkap.
2. Pada produksi belum terinisialisasi: setup anonim tanpa token ditolak (`403`), token salah ditolak (`403`), bootstrap dengan token valid berhasil **1 kali** (`201` + cookie `HttpOnly`), dan percobaan setup berikutnya bahkan dengan token valid ditolak (`409`); login dengan passcode baru berhasil (`200`).
3. Alur setup dev (`isProd: false`) tetap berfungsi tanpa token bootstrap, dan tetap menolak setup kedua (`409`).

### 2.5 `tests/integration/techTokens.test.ts` (`SEC-03`, `DB-02`)
1. Membuka dua sesi admin terpisah (`adminA`, `adminB`), membuat teknisi + order tertugas, memverifikasi token berfungsi via header `Authorization: Bearer` (tanpa field finansial `totalPrice`), menolak `?token=...` pada query string (`400`), dan memverifikasi payload `GET /api/admin/backup/export` serta `buildBackupPayload()` bersih dari `techPortalToken`.
2. `adminA` mencabut token via `POST /api/admin/orders/:id/revoke-tech-token`; `adminB` memicu `GET /api/admin/bootstrap`, `GET /api/admin/orders`, serta edit order tanpa ganti teknisi — hasilnya `techPortalToken` tetap `undefined`, jumlah baris aktif di `technician_tokens` = `0`, dan token lama ditolak (`401`) pada read maupun write teknisi.
3. Rotasi eksplisit via `POST /api/admin/orders/:id/rotate-tech-token` menerbitkan token baru yang valid sementara token lama tetap mati.

### 2.6 `tests/db/backupAndSheetsImport.test.ts` (`DB-01`)
1. Validasi sebelum restore menolak backup tanpa/salah `version` maupun `categoryId` fiktif tanpa menyentuh data eksisting; simulasi kegagalan di tengah proses restore (`beforeCommitHook`) memicu rollback penuh (2 order awal, foto, `trackingCode`, `idempotencyKey`, dan `technician_tokens` tetap utuh) serta menghasilkan snapshot SQLite pra-restore (`ksb-pre-restore-*.sqlite`) yang lolos `PRAGMA integrity_check = ok`.
2. Restore penuh v4 via `POST /api/admin/backup/import` mempertahankan `trackingCode` dan `idempotencyKey`, membuat ID pelanggan baru berformat UUID (`cust-<uuid>`), dan mencatat nama file snapshot pra-restore.
3. Impor Google Sheets via `POST /api/admin/sheets/import-orders` memperbarui order yang cocok dan menyisipkan order baru tanpa menghapus order eksisting yang tidak ada di tab Sheets, serta mempertahankan `tracking_code`, `idempotency_key`, `beforePhotos`, `afterPhotos`, `fieldReportNotes`, `operationalCost`, `technicianFee`, dan `technician_tokens`.

---

## 3. Verifikasi Build, Typecheck & Security Audit

| Pemeriksaan | Perintah | Hasil | Catatan |
| :--- | :--- | :---: | :--- |
| Automated Test Suite | `npm test` | **PASS** | 6 file test, 18 test lulus |
| TypeScript Check | `npm run lint` (`tsc --noEmit`) | **PASS** | 0 error TypeScript |
| Production Frontend Build | `npm run build` (`vite build`) | **PASS** | Output `dist/admin.html`, `dist/index.html`, `dist/tech.html` berhasil dalam 1.30s |
| Dependency Audit | `bun audit` | **5 advisories (dikenal)** | Seluruhnya berasal dari `firebase@13.4.0` (`SEC-09`, dijadwalkan di Phase 2B) |

---

<a id="doc-9-docs-phase-2-phase-2b-implementation-md"></a>
### [9] docs/phase-2/PHASE_2B_IMPLEMENTATION.md

**Original Path:** `docs/phase-2/PHASE_2B_IMPLEMENTATION.md`

# PHASE 2B IMPLEMENTATION REPORT — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Fase:** Phase 2B — Complete Security Hardening & Critical Bug Remediation (`Batches A–G`)  
**Repository:** `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`  
**Status Git Lokal:** Lingkungan sandbox Google AI Studio (`/app/applet`) tidak memiliki direktori `.git` (`ls /app/applet/.git` -> tidak ada), sehingga pembuatan branch `phase-2B-security-bug-remediation` berstatus **BLOCKED** di sandbox dan harus dibuat saat sinkronisasi ke GitHub.

---

## 1. Ringkasan Eksekutif

Phase 2B mengeksekusi remediasi lanjutan secara terkendali atas seluruh temuan Critical & High di luar cakupan Phase 2A tanpa menulis ulang aplikasi, tanpa mengganti framework (`React 19 + TypeScript + Tailwind 4 + Express 4 + node:sqlite`), tanpa mengubah skema SQLite secara destruktif, dan tanpa mengubah database preview `/app/applet/3000/`.

Hasil utama lintas **Batch A–G**:
1. **Batch A (Hygiene & Supply Chain)**: Penghapusan paket tidak terpakai `@google/genai` dan `firebase` (`0` advisories pada `bun audit` atas 305 paket), migrasi OAuth klien ke zero-dependency Google Identity Services (`src/lib/googleAuth.ts`) dengan scope sempit, serta penambahan aturan `.gitignore` dan `.env.example` bersih.
2. **Batch B (Auth, Cookie, Header, CSP, CSRF)**: Cookie admin produksi selalu `SameSite=Strict; Secure` (anti-downgrade header klien), header HTTP keamanan global (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, `Cache-Control: no-store`), CSP terpisah per rute (`/admin`, `/pesan`, publik, teknisi, `/api/*`), penolakan akses langsung `*.html` di produksi, validasi asal mutasi CSRF, serta panjang minimum passcode `8` karakter + anti-reuse + lockout `change-password`.
3. **Batch C (Input, Idempotency, Kapasitas Slot & State Machine)**: Whitelist ketat field publik/webhook (`isTest` dipaksa `false` untuk jalur eksternal; simulasi uji admin ditandai eksplisit lewat `allowTestFlag`), `idempotencyKey` scoped per channel + deteksi konflik `409`, validasi tanggal kalender & jendela `Asia/Jakarta` (`0..180` hari + slot jam resmi), pengecekan kapasitas teknisi aktif secara atomik di `BEGIN IMMEDIATE`, serta state machine transisi order dan pembayaran (`ALLOWED_ORDER_TRANSITIONS`).
4. **Batch D (Google Sheets & CSV Security)**: Netralisasi Formula Injection (`=`, `+`, `-`, `@`, `\t`, `\r`) pada mirror backend, client Sheets sync, dan CSV export RFC4180; pengubahan `valueInputOption` menjadi `'RAW'`; sinkronisasi write-first (hapus baris ekor usang hanya setelah penulisan berhasil); pembacaan range penuh `'A1:Z'`; escaping backslash & kutip query Drive; penghapusan type-cast `: any`; dan retry antrean gagal (`POST /api/admin/sheets-mirror/retry-failed`).
5. **Batch E (Database Reliability, ADIS & Backup)**: Konsistensi filter `WHERE is_test = 0` di seluruh metrik ADIS, audit log ter-sanitasi untuk rotasi/pencabutan token teknisi, penamaan backup harian berbasis tanggal `Asia/Jakarta`, serta verifikasi `PRAGMA integrity_check` pada setiap snapshot pra-restore SQLite.
6. **Batch F (Frontend Store Rollback, Master Tarif & Error Boundary)**: Penghapusan fallback `'local'` semu di `useOpsStore`, mekanisme snapshot+rollback nyata + penjagaan konkurensi `inFlightKeysRef`, buffered local edit state pada `MasterTariffSheet` (`Simpan Perubahan` / `Batal`), propagasi error ke toast/UI tanpa menutup drawer gagal, serta `<AppErrorBoundary>` di ketiga portal entry (`admin`, `public`, `tech`).
7. **Batch G (Logging Terstruktur, Readiness & Graceful Shutdown)**: Penambahan `server/security/logger.ts` (`HttpError`, `redactSensitive`, `requestCorrelationMiddleware`), endpoint `/api/ready`, handler terpusat JSON `400`/`500` masked in production, serta penanganan `SIGTERM`/`SIGINT` untuk menutup scheduler, HTTP server, dan koneksi SQLite secara aman.

---

## 2. Verifikasi Baseline Phase 2A Sebelum Pekerjaan Dimulai

Seluruh kontrol Phase 2A diverifikasi masih hadir pada kode aktual sebelum perubahan Phase 2B dilakukan:
- `server/security/rateLimiter.ts` (`SlidingWindowRateLimiter` & `AuthLockoutLimiter` bounded + TTL `prune()`).
- `server/security/startupConfig.ts` (fail-fast production env checks & `resolveTrustProxyConfig`).
- `server/auth.ts` (`scryptSync` + `timingSafeEqual`, one-time bootstrap atomik, `getActiveTechTokensMap` read-only, kunci AES dari `KSB_SESSION_SECRET`).
- `server/db/backup.ts` & `server/db/repository.ts` (`VACUUM INTO` snapshot pra-restore & pemisahan `/api/admin/sheets/import-orders`).
- `.github/workflows/ci.yml` dan `tests/` suite dasar Phase 2A.

---

## 3. Tambahan Finalisasi Phase 2B (`DB-03`, `DB-04`, `GAP-06`, `SEC-10`, `GAP-07`, `SEC-08`)

1. **`DB-03` (`audit_events` Immutability):** Migrasi `008_audit_immutability_and_order_guards` di `server/db/database.ts` menambahkan trigger SQLite `trg_audit_events_prevent_update` (`BEFORE UPDATE`) dan `trg_audit_events_prevent_delete` (`BEFORE DELETE`) yang mengangkat `RAISE(ABORT, ...)` sambil tetap menjaga operasi `INSERT` audit dan `resetSampleDataTx()` berjalan normal.
2. **`DB-04` (Konsistensi Invoice, Pembayaran & Order Dibatalkan):**
   - Level engine SQLite (Migrasi `008`, non-destruktif): trigger `BEFORE INSERT` & `BEFORE UPDATE` (`WHEN NEW.is_test = 0`) memvalidasi `total_price = MAX(0, base_price + condition_cost - discount)`, kesesuaian `paid_amount` untuk status `Lunas`/`Belum Bayar`/`DP`, serta kewajiban order `Dibatalkan` memiliki `payment_status = 'Belum Bayar'` dan `paid_amount = 0` (baris uji `is_test = 1` tetap dikecualikan agar test fault-injection `DB-05` tetap berlaku).
   - Level aplikasi (`server/db/repository.ts`): menutup celah di `createOrder` (menolak `409` bila admin membuat order langsung `Dibatalkan` dengan `Lunas` atau `paidAmount > 0`) dan menormalkan baris `Dibatalkan` ke `Belum Bayar` (`paidAmount: 0`) di `importBackupTx` serta `importOrdersFromSheetsMergeTx`.
3. **`SEC-10` & `GAP-06` (Keamanan & Enkripsi Backup):**
   - `server/db/backup.ts` mengimplementasikan enkripsi terotentikasi **AES-256-GCM** (`scryptSync` + IV acak 12-byte + authTag 16-byte + AAD `ksb-backup-v1`) melalui env `KSB_BACKUP_ENCRYPTION_KEY` (min. 16 karakter), menulis file `.json.enc` berizin `0o600` di dalam folder `backups` `0o700` tanpa menulis file JSON plaintext ke disk.
   - `server.ts` menambahkan metadata `encryptionEnabled`, dukungan unduh `GET /api/admin/backup/export?encrypted=1`, serta dekripsi otomatis pada `POST /api/admin/backup/import` untuk envelope `ksb-backup-enc-v1`.
   - Replikasi off-site Cloud Object Storage & KMS (`GAP-06`) didokumentasikan sebagai **`BLOCKED`** karena kredensial cloud/KMS tidak tersedia di lingkungan saat ini.
4. **`GAP-07` (Graceful Shutdown Multi-Proses):** `server.ts` memanggil `server.closeIdleConnections?.()` agar keep-alive socket langsung tertutup saat `SIGTERM`/`SIGINT`, dan diverifikasi melalui test proses anak Node terpisah (`tests/integration/gracefulShutdown.test.ts`) yang memeriksa exit code `0`, log terstruktur `server_shutdown_complete`, WAL truncate, serta `PRAGMA integrity_check === 'ok'`.
5. **`SEC-08` (Minimal OAuth Scope):** `src/lib/googleAuth.ts` mempersempit scope Drive dari `drive.readonly` menjadi `https://www.googleapis.com/auth/drive.metadata.readonly` (sesuai kebutuhan aktual `files.list` metadata pencarian spreadsheet + `webViewLink`, tanpa akses konten file Drive lain).
6. **Audit Business Rules & Traceability:** Memperbaiki dokumentasi `STANDARD_BOOKING_SLOTS` di `docs/BUSINESS_RULES.md` (`08:00–16:00`), menandai aturan yang butuh konfirmasi pemilik bisnis, dan menyelaraskan ID Phase 1 (`GAP-08`, `GAP-10`, `SYS-03`).

---

## 4. Ringkasan File yang Dibuat dan Diubah pada Phase 2B (+ Finalisasi)

### File Baru
- `server/security/logger.ts`
- `server/utils/time.ts`
- `src/components/AppErrorBoundary.tsx`
- `tests/integration/securityHardening2B.test.ts`
- `tests/integration/bookingValidationAndState.test.ts`
- `tests/integration/gracefulShutdown.test.ts`
- `tests/unit/sheetsCsvSecurity.test.ts`
- `tests/db/adisAndBackup2B.test.ts`
- `tests/db/immutabilityAndBackupSecurity.test.ts`
- `tests/frontend/opsStoreAndTariff.test.tsx`
- `docs/phase-2/PHASE_2B_IMPLEMENTATION.md`
- `docs/phase-2/PHASE_2B_TEST_REPORT.md`
- `docs/phase-2/PHASE_2B_SECURITY_CHANGES.md`
- `docs/phase-2/PHASE_2B_REMAINING_RISKS.md`
- `docs/SECURITY_ARCHITECTURE.md`
- `docs/API_SPECIFICATION.md`
- `docs/BUSINESS_RULES.md`
- `docs/BACKUP_AND_RECOVERY.md`
- `docs/GOOGLE_SHEETS_INTEGRATION.md`
- `docs/TESTING_STRATEGY.md`

### File yang Diubah
- Konfigurasi & Kebersihan Repo: `.gitignore`, `.env.example`, `package.json`, `vitest.config.ts`, `tests/helpers/testEnv.ts`
- Backend: `server.ts`, `server/auth.ts`, `server/security/startupConfig.ts`, `server/db/database.ts`, `server/db/repository.ts`, `server/db/adisValidator.ts`, `server/db/backup.ts`, `server/integrations/googleSheetsMirror.ts`
- Frontend: `src/utils/format.ts`, `src/lib/googleAuth.ts`, `src/lib/googleSheetsApi.ts`, `src/store/useOpsStore.ts`, `src/App.tsx`, `src/components/AdminAuthScreen.tsx`, `src/components/SettingsView.tsx`, `src/components/AdminDashboard.tsx`, `src/components/OrderIntakeDrawer.tsx`, `src/components/ScheduleDispatchView.tsx`, `src/components/InvoicePreviewDrawer.tsx`, `src/components/GoogleSheetsView.tsx`, `src/components/MasterTariffSheet.tsx`, `src/components/ResponsiveDrawer.tsx`, `src/entries/admin.tsx`, `src/entries/public.tsx`, `src/entries/tech.tsx`
- Test Phase 2A yang diselaraskan ke aturan kapasitas `BUG-04`: `tests/integration/rateLimitBypass.test.ts`

---

<a id="doc-10-docs-phase-2-phase-2b-remaining-risks-md"></a>
### [10] docs/phase-2/PHASE_2B_REMAINING_RISKS.md

**Original Path:** `docs/phase-2/PHASE_2B_REMAINING_RISKS.md`

# PHASE 2B REMAINING RISKS, TRACEABILITY & PROMPT 3 HANDOFF — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Status Kesiapan:** Sistem telah diperkuat dan terverifikasi untuk pengujian terkendali, namun **BELUM** dinyatakan siap menerima data pelanggan asli (produksi penuh) sampai seluruh item sisa dan kesiapan infrastruktur di bawah ini diselesaikan.

---

## 1. Perbaikan Traceability ID Audit Phase 1

Audit silang terhadap lima laporan Phase 1 (`docs/audit/*`) memastikan pemetaan ID yang tepat sebagai berikut:
- **`GAP-08`** (`PRODUCTION_GAP_ANALYSIS.md`): Kelengkapan `.env.example` -> **VERIFIED / FIXED** (dibersihkan di Batch A dan dilengkapi `KSB_BACKUP_ENCRYPTION_KEY` di Finalisasi).
- **`GAP-10`** (`PRODUCTION_GAP_ANALYSIS.md`): Model Single-Admin Passcode tanpa multi-operator RBAC -> **`DEFERRED`** ke Phase 3.
- **`SYS-03`** (`SYSTEM_AUDIT.md`): Backend TypeScript masih dijalankan lewat `tsx` (belum dikompilasi ke `dist-server/` untuk runtime `node` murni) -> **`DEFERRED`** ke Phase 3.

---

## 2. Item Terbuka, Sebagian Terverifikasi & Terjadwal (`PARTIALLY VERIFIED` / `DEFERRED` / `BLOCKED`)

| ID | Item | Status | Detail Kondisi Saat Ini | Target / Rekomendasi Prompt 3 & Infrastruktur |
| :--- | :--- | :---: | :--- | :--- |
| **`DB-04`** | Konsistensi invoice, pembayaran & ledger | **PARTIALLY VERIFIED** | Migrasi `008` telah memasang trigger `BEFORE INSERT` & `BEFORE UPDATE` (`WHEN NEW.is_test = 0`) + guard `createOrder` (`409`) & normalisasi import. Namun `CHECK` constraint lintas-kolom langsung di definisi tabel `service_orders` dan tabel `payment_ledger` terpisah belum dibuat karena butuh DDL rekonstruksi tabel. | Eksekusi DDL rekonstruksi `service_orders_v9` + tabel `payment_ledger` pada **Prompt 3** (spesifikasi di Bagian 3). |
| **`SEC-10`** | Keamanan & enkripsi backup lokal | **PARTIALLY VERIFIED** | Backup harian `.json.enc` kini dienkripsi **AES-256-GCM** (`0o600`, folder `0o700`) bila `KSB_BACKUP_ENCRYPTION_KEY` dipasang. Namun snapshot biner `.sqlite` (`VACUUM INTO`), mode fallback jika env key kosong, dan rotasi kunci KMS belum ditangani di infrastruktur. | Wajibkan `KSB_BACKUP_ENCRYPTION_KEY` pada environment produksi + enkripsi disk volume OS + rotasi kunci berkala. |
| **`GAP-06`** | Off-site backup Cloud Storage & KMS | **BLOCKED** | Replikasi otomatis ke GCS/S3 dan Cloud KMS tidak dapat diimplementasikan atau diuji karena kredensial bucket, IAM service account storage, dan KMS key ring tidak tersedia. | Provisioning bucket + KMS produksi oleh pemilik cloud, lalu integrasikan upload terenkripsi off-site. |
| **`DB-09`** | Tabel `invoice_sequences` atomik per hari | **DEFERRED** | Saat ini generator nomor invoice masih menghitung `MAX` per hari di dalam `BEGIN IMMEDIATE`. | Tambahkan tabel `invoice_sequences(date_key TEXT PRIMARY KEY, last_seq INTEGER)` pada Prompt 3 bersama backfill. |
| **`SEC-11` & `GAP-09`** | Upload foto bukti `multipart` & Object Storage | **DEFERRED** | Foto before/after teknisi masih disimpan sebagai JPEG/WebP Data URL Base64 (batas body JSON `3 MB`). | Pindahkan upload ke `multipart/form-data` + signed Object Storage di Phase 3. |
| **`GAP-10`** | Multi-operator RBAC & account recovery | **DEFERRED** | Sistem masih memakai 1 akun passcode admin tunggal tanpa pemisahan peran (Admin/Kasir/Viewer). | Implementasikan tabel `admin_users` & RBAC per rute pada Phase 3. |
| **`SYS-03`** | Kompilasi backend ke `dist-server/` (`node`) | **DEFERRED** | Server masih dijalankan via `tsx server.ts` di dev/container. | Tambahkan build script backend `esbuild`/`tsc` ke `dist-server/server.js` dan `"start": "node dist-server/server.js"`. |

---

## 3. Spesifikasi DDL yang Didokumentasikan untuk Prompt 3 (Non-Destructive Migration Plan)

Perubahan DDL berikut **disiapkan sebagai rencana untuk Prompt 3** (belum dijalankan di Phase 2B agar tidak mengubah skema tabel inti secara destruktif):

1. **Tabel `service_orders` Cross-Column `CHECK` (via rekonstruksi tabel `PRAGMA foreign_keys = OFF` + pre-migration audit):**
   - Menambahkan constraint tabel langsung:
     - `CHECK (total_price = MAX(0, base_price + condition_cost - discount))`
     - `CHECK ((payment_status = 'Lunas' AND paid_amount = total_price) OR (payment_status = 'Belum Bayar' AND paid_amount = 0) OR (payment_status = 'DP' AND paid_amount >= 0 AND paid_amount <= total_price))`
     - `CHECK (status != 'Dibatalkan' OR (payment_status = 'Belum Bayar' AND paid_amount = 0))`
   - Sebelum rekonstruksi tabel, wajib menjalankan audit pra-migrasi & `createPreRestoreSnapshot()` untuk baris legacy/uji (`is_test = 1`) yang mungkin memiliki nilai lama.
2. **Tabel `payment_ledger` (Append-Only Kas & Refund):**
   - Kolom inti: `id TEXT PRIMARY KEY`, `order_id TEXT NOT NULL REFERENCES service_orders(id) ON DELETE RESTRICT`, `entry_type TEXT NOT NULL CHECK (entry_type IN ('PAYMENT', 'REFUND', 'ADJUSTMENT'))`, `amount_idr INTEGER NOT NULL CHECK (amount_idr > 0)`, `payment_method TEXT NOT NULL`, `reference_note TEXT`, `actor TEXT NOT NULL`, `created_at TEXT NOT NULL` — disertai trigger append-only seperti `audit_events`.
3. **Tabel `invoice_sequences` (`DB-09`):**
   - `CREATE TABLE IF NOT EXISTS invoice_sequences (date_key TEXT PRIMARY KEY, last_seq INTEGER NOT NULL CHECK (last_seq >= 0));` dengan backfill dari nomor invoice eksisting per tanggal.

---

## 4. Keputusan Bisnis yang Memerlukan Konfirmasi Pemilik

1. **Horizon Booking 180 Hari vs UI Picker (`PublicPortalView.tsx`):** Backend menolak tanggal `> 180` hari (`repository.ts`), sedangkan `<input type="date">` di frontend belum membatasi atribut `max`. Perlu konfirmasi batas hari operasional resmi.
2. **Slot Jam Resmi (`08:00–16:00` vs `17:00–19:00`):** Dokumentasi awal sempat menulis `17:00–19:00`, namun kode (`repository.ts` & UI) menggunakan `08:00, 09:00, 10:00, 11:00, 13:00, 14:00, 15:00, 16:00` (jeda `12:00`), sementara UI masih menyediakan `<input type="time">` bebas ketik yang akan ditolak backend bila di luar daftar.
3. **Kapasitas Slot Global vs Spesialisasi Teknisi:** Slot publik menghitung total `technicians WHERE is_active = 1` tanpa filter spesialisasi layanan (`Cuci Toren` vs `Caregiver`) maupun jeda perjalanan antar lokasi.
4. **Kebijakan Pembatalan Order DP/Lunas:** Saat ini pembatalan mewajibkan reset pembayaran ke `Belum Bayar (Rp 0)` sebelum dibatalkan karena belum ada mekanisme refund/credit note terpisah sebelum `payment_ledger` di Prompt 3.

---

## 5. Hambatan Lingkungan (`BLOCKED`) & Instruksi Sinkronisasi Git

| Item | Detail Hambatan | Langkah Sinkronisasi Manual |
| :--- | :--- | :--- |
| **Git Branch `phase-2B-security-bug-remediation`** | Workspace sandbox `/app/applet` tidak memiliki direktori `.git` dan CLI `gh` maupun token GitHub tidak tersedia. | 1. Checkout baseline Phase 2A di repo lokal: `git checkout -b phase-2B-security-bug-remediation`<br>2. Salin seluruh file yang berubah & baru dari workspace ini (pastikan folder `3000/`, `data/`, `backups/` tidak ikut di-commit)<br>3. Jalankan `npm ci && npm test && npm run lint && npm run build && bun audit`<br>4. Push branch dan ajukan Pull Request ke `main`. |

---

<a id="doc-11-docs-phase-2-phase-2b-security-changes-md"></a>
### [11] docs/phase-2/PHASE_2B_SECURITY_CHANGES.md

**Original Path:** `docs/phase-2/PHASE_2B_SECURITY_CHANGES.md`

# PHASE 2B SECURITY CHANGES SUMMARY — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Cakupan:** Perubahan kontrol keamanan pada Phase 2B & Finalisasi (`SEC-04` s/d `SEC-10`, `SYS-01`, `SYS-04` s/d `SYS-07`, `DB-03`, `DB-04`, `DB-05`, `DB-07`, `DB-08`, `GAP-04`, `GAP-06`, `GAP-07`, `GAP-08`, `BUG-01` s/d `BUG-09`, `BUG-12`)

---

## Matriks Kontrol Keamanan & Perbaikan Bug

| ID | Kondisi Sebelum Phase 2B | Perubahan Kontrol Phase 2B (+ Finalisasi) | Status |
| :--- | :--- | :--- | :---: |
| **`SEC-04`** | Header `x-ksb-embedded`/`sec-fetch-site` dapat menurunkan cookie `SameSite=Strict` menjadi `None` di produksi; akses langsung `*.html` tidak diblokir; CSP belum terpasang ketat | Cookie produksi HTTPS dikunci `HttpOnly; Secure; SameSite=Strict`; akses `/admin.html`, `/index.html`, `/tech.html` diblokir `404` di produksi; header keamanan global (`nosniff`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, `no-store`) dan CSP per rute | **VERIFIED** |
| **`SEC-05`** | Payload publik/webhook memungkinkan field ekstra atau `idempotencyKey` lintas channel | Strict whitelist di `/api/public/orders` dan `/api/webhooks/leads`; `isTest` dipaksa `false` untuk jalur eksternal; `idempotencyKey` di-scope `${source}:${key}` dengan cek kesesuaian payload (`409` konflik) | **VERIFIED** |
| **`SEC-06`** | Panjang min passcode 6 karakter, diperbolehkan pakai ulang passcode lama, `/api/admin/auth/change-password` tanpa lockout | Panjang minimal dinaikkan menjadi 8 karakter, melarang penggunaan ulang passcode aktif, dan menambah `adminChangePassLockouts` (5 gagal / 15 menit -> `429`) | **VERIFIED** |
| **`SEC-07`** | `escapeCsvCell` rentan formula injection; `googleSheetsApi.ts` memakai `USER_ENTERED` | Sanitasi `sanitizeSpreadsheetCell()` & `escapeCsvCell()` untuk awalan `=`, `+`, `-`, `@`, `\t`, `\r` (termasuk awalan spasi); mirror & client Google Sheets memakai `valueInputOption=RAW` | **VERIFIED** |
| **`SEC-08`** | Scope OAuth Drive terlalu luas (`drive.readonly`) & query Drive hanya meng-escape tanda kutip | Dipangkas ke `openid email profile`, **`drive.metadata.readonly`** (hanya `files.list` metadata pencarian spreadsheet), `spreadsheets` (`src/lib/googleAuth.ts`); query Drive meng-escape `\` lalu `'` | **VERIFIED** |
| **`SEC-09` & `SYS-01`** | Dependensi `firebase` (5 CVE) dan `@google/genai` terpasang tanpa dipakai | Keduanya dihapus dari `package.json`; `bun audit` kini mencatat **0 vulnerabilities (305 packages)** | **VERIFIED** |
| **`SEC-10`** | Cadangan harian lokal tersimpan sebagai JSON plaintext tanpa enkripsi | Enkripsi lokal **AES-256-GCM** (`ksb-backup-enc-v1`, folder `0o700`, file `0o600`) via `KSB_BACKUP_ENCRYPTION_KEY`, ekspor `?encrypted=1`, & impor otomatis envelope `.json.enc`. Enkripsi disk volume & rotasi KMS tetap dibutuhkan untuk snapshot `.sqlite` di produksi | **PARTIALLY VERIFIED** |
| **`DB-03`** | Tabel `audit_events` belum diproteksi dari `UPDATE`/`DELETE` di level SQLite engine | Migrasi `008` menambahkan trigger `trg_audit_events_prevent_update` & `trg_audit_events_prevent_delete` (`RAISE(ABORT)`) dengan kompatibilitas penuh `INSERT` dan `resetSampleDataTx()` | **VERIFIED** |
| **`DB-04`** | Belum ada proteksi engine cross-column untuk harga/pembayaran dan celah `createOrder` batal berbayar | Migrasi `008` memasang trigger non-destruktif (`WHEN NEW.is_test = 0`) + guard `createOrder` (`409`) & normalisasi import. Rekonstruksi `CHECK` tabel langsung + `payment_ledger` append-only dijadwalkan untuk Prompt 3 | **PARTIALLY VERIFIED** |
| **`DB-05`** | Beberapa metrik ADIS masih membaca baris `is_test = 1` | Seluruh query agregasi, cek aritmetika, pembayaran, relasi orphan, duplikat, dan completeness memakai `WHERE is_test = 0` | **VERIFIED** |
| **`DB-07` & `DB-08`** | Penamaan backup harian memakai tanggal UTC; folder `3000/` belum di `.gitignore` | Backup harian memakai `getJakartaTodayISO()` (`Asia/Jakarta`), snapshot pra-restore memverifikasi `PRAGMA integrity_check`, dan `.gitignore` mengecualikan `3000/`, `*.sqlite*`, `backups/` | **VERIFIED** |
| **`GAP-06`** | Belum ada replikasi backup otomatis ke off-site cloud storage / KMS | Kredensial cloud storage bucket (GCS/S3) dan Cloud KMS tidak tersedia di lingkungan saat ini; konfigurasi tidak dikarang | **BLOCKED** |
| **`GAP-07`** | Graceful shutdown belum diuji dengan proses server terpisah | `server.closeIdleConnections?.()` ditambahkan pada handler `SIGTERM`/`SIGINT` dan diverifikasi melalui child-process integration test (`tests/integration/gracefulShutdown.test.ts`) | **VERIFIED** |
| **`GAP-08`** | `.env.example` belum lengkap & mengandung variabel usang | `.env.example` dibersihkan dan diperbarui (`KSB_TRUST_PROXY`, `KSB_SESSION_SECRET`, `KSB_BACKUP_ENCRYPTION_KEY`, `KSB_DATA_DIR`, `KSB_SHEETS_*`, dll.) pada Batch A | **VERIFIED** |
| **`BUG-01`, `BUG-02`, `SYS-04`** | Mutasi gagal sempat membiarkan UI optimistik & berpindah ke mode `'local'`; edit Master Tarif mengirim request tiap keystroke | `useOpsStore` melakukan snapshot+rollback & rethrow error tanpa fallback `'local'`, ditambah lock `inFlightKeysRef`; `MasterTariffSheet` memakai draft lokal + tombol `Simpan Perubahan`/`Batal` | **VERIFIED** |
| **`BUG-03`** | Order selesai/batal masih bisa diubah bebas atau dibayar/dibatalkan tanpa aturan transisi | `ALLOWED_ORDER_TRANSITIONS` mengunci status `Selesai` & `Dibatalkan`, menolak `Baru Masuk -> Selesai`, melarang pembatalan order berbayar sebelum nominal pembayaran dikembalikan, dan mengunci regresi portal teknisi | **VERIFIED** |
| **`BUG-04`** | Pemesanan publik memungkinkan tanggal lampau/tanpa teknisi atau melebihi kapasitas secara bersamaan | Validasi tanggal kalender WIB (`0..180` hari + slot resmi), ketersediaan 0 teknisi -> `penuh`/`409`, dan pengecekan kapasitas atomik di `BEGIN IMMEDIATE` | **VERIFIED** |
| **`BUG-05`, `BUG-06`, `BUG-09`, `BUG-12`** | Sinkronisasi Sheets menghapus data sebelum menulis, rentang baca terpotong di `R500`, update teknisi mengantrekan order uji & belum ada retry dead-letter | Write-first `PUT`/`batchUpdate` baru membersihkan baris ekor setelah sukses; range diperluas ke `A1:Z`; update teknisi menjaga `is_test === 0`; endpoint `POST /api/admin/sheets-mirror/retry-failed` dan tombol UI `Coba Lagi Gagal` ditambahkan | **VERIFIED** |
| **`SYS-05`, `SYS-06`, `SYS-07`, `GAP-04`** | Type-cast `any` di client Sheets, error handler mentah & tidak ada ErrorBoundary / `/api/ready` | `any` dihapus total di `src/` & `server/`, `<AppErrorBoundary>` membungkus 3 portal, structured redaction logger + `/api/ready` + JSON error masking di produksi | **VERIFIED** |

---

<a id="doc-12-docs-phase-2-phase-2b-test-report-md"></a>
### [12] docs/phase-2/PHASE_2B_TEST_REPORT.md

**Original Path:** `docs/phase-2/PHASE_2B_TEST_REPORT.md`

# PHASE 2B TEST & VERIFICATION REPORT — KITA SIAP BANTU

**Tanggal Eksekusi:** 2026-12-05  
**Test Runner:** Vitest `v5.1.2` + Supertest `v7.3.2` + `@testing-library/react` `v16.3.3` (`node` & `jsdom`)  
**Isolasi Database:** Seluruh tes database dan server menggunakan direktori temporer `os.tmpdir()/ksb-p2a-test-*` via `setDbDataDirOverride()` dan dibersihkan otomatis setiap akhir test case (`afterEach`). Database `/app/applet/3000/` tidak tersentuh.

---

## 1. Ringkasan Hasil Pengujian Otomatis (`npm test`)

| File Pengujian | Environment | Cakupan Temuan | Jumlah Tes | Status |
| :--- | :---: | :--- | :---: | :---: |
| `tests/unit/rateLimiter.test.ts` | Node | `SEC-01`, `GAP-02` | 3 | **PASS** |
| `tests/unit/authSecurity.test.ts` | Node | `SEC-02`, `SEC-03` | 5 | **PASS** |
| `tests/unit/sheetsCsvSecurity.test.ts` | Node | `SEC-07`, `SEC-08`, `BUG-05`, `BUG-12`, `SYS-06` | 3 | **PASS** |
| `tests/integration/rateLimitBypass.test.ts` | Node | `SEC-01`, `BUG-04` | 3 | **PASS** |
| `tests/integration/adminBootstrap.test.ts` | Node | `SEC-02` | 3 | **PASS** |
| `tests/integration/techTokens.test.ts` | Node | `SEC-03`, `DB-02` | 1 | **PASS** |
| `tests/integration/securityHardening2B.test.ts` | Node | `SEC-04`, `SEC-06`, `SYS-05`, `SYS-07`, `GAP-04` | 5 | **PASS** |
| `tests/integration/bookingValidationAndState.test.ts` | Node | `SEC-05`, `BUG-03`, `BUG-04`, `BUG-06` | 3 | **PASS** |
| `tests/integration/gracefulShutdown.test.ts` | Node (Child Process) | `GAP-07` (`SIGTERM` & `SIGINT`) | 2 | **PASS** |
| `tests/db/backupAndSheetsImport.test.ts` | Node | `DB-01` | 3 | **PASS** |
| `tests/db/adisAndBackup2B.test.ts` | Node | `DB-05`, `DB-07`, `BUG-09` | 3 | **PASS** |
| `tests/db/immutabilityAndBackupSecurity.test.ts` | Node | `DB-03`, `DB-04`, `SEC-10`, `SEC-08` | 4 | **PASS** |
| `tests/frontend/opsStoreAndTariff.test.tsx` | JSDOM | `BUG-01`, `BUG-02`, `SYS-04` | 2 | **PASS** |
| **TOTAL** | — | — | **40** | **40 / 40 PASS (13 / 13 Files)** |

---

## 2. Detail Cakupan Test Suite Baru Phase 2B (+ Finalisasi)

### 2.1 `tests/integration/securityHardening2B.test.ts`
1. Memastikan cookie `ksb_admin_session` di produksi HTTPS selalu `HttpOnly; Secure; SameSite=Strict` meskipun klien memalsukan `Sec-Fetch-Site: cross-site` maupun `X-KSB-Embedded: 1`, sementara non-produksi HTTPS tetap `SameSite=None; Secure; Partitioned`.
2. Memastikan header global (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, `Cache-Control: no-store`), menghilangkan `X-Powered-By`, memvalidasi CSP dinamis `frame-ancestors` pada `/pesan`, dan memblokir akses langsung `/admin.html`, `/index.html`, `/tech.html` (`404`) di produksi.
3. Menguji validasi CSRF (`Origin`, `Referer`, dan `X-Requested-With: KSB-CRM`) pada endpoint mutasi admin.
4. Menguji penolakan perubahan passcode bila dikelola environment, panjang minimum `< 8` karakter, larangan penggunaan ulang passcode lama, dan lockout 5 kali gagal (`429`) pada `POST /api/admin/auth/change-password`.
5. Menguji readiness probe `GET /api/ready`, korelasi header `X-Request-Id`, handling JSON rusak (`400` JSON terstruktur tanpa HTML/stack trace), dan fungsi `redactSensitive()` pada field rahasia (`passcode`, `authorization`, `token`, `service_account.private_key`).

### 2.2 `tests/integration/bookingValidationAndState.test.ts`
1. Menguji bahwa payload `isTest: true`, `status`, dan harga custom dari `/api/public/orders` serta `/api/webhooks/leads` diabaikan/dipaksa `isTest = 0`, sedangkan `/api/admin/integrations/test-webhook` tetap dapat menandai `isTest = 1`; juga menguji `idempotencyKey` terisolasi per channel, replay `200 duplicate: true`, dan konflik payload berbeda (`409`).
2. Menguji penolakan tanggal masa lalu (WIB), tanggal `> 180` hari ke depan, tanggal kalender invalid (`2027-02-31`), jam di luar slot online (`23:00`), jadwal tanpa teknisi aktif (`409`), serta eksekusi paralel (`Promise.all`) 3 pemesanan di slot kapasitas 1 teknisi (hasil tepat `[201, 409, 409]`).
3. Menguji state machine order (`Baru Masuk -> Selesai` ditolak `409`; status `Dibatalkan` terkunci dari pembayaran/perubahan status; pembatalan order berbayar ditolak sebelum refund ke `Belum Bayar`; portal teknisi menolak regresi `Dikerjakan -> Dijadwalkan`; pembaruan teknisi hanya masuk antrean mirror bila `is_test = 0`).

### 2.3 `tests/unit/sheetsCsvSecurity.test.ts`
1. Menguji netralisasi formula berbahaya (`=`, `+`, `-`, `@`, spasi+`=`, `\t`, `\r`) pada `sanitizeSpreadsheetCell()` dan `escapeCsvCell()` dengan tetap menjaga tipe numerik kolom nominal.
2. Memastikan `readSheetValues()` membaca range default `'A1:Z'` (menangani >500 baris) dan `listDriveSpreadsheets()` meng-escape backslash serta tanda kutip tunggal pada query Drive.
3. Memverifikasi pola write-first pada `syncKsbDataToSpreadsheet()`: bila `:batchUpdate` gagal (`429`), `:batchClear` tidak pernah dipanggil; saat `:batchUpdate` berhasil, payload memakai `valueInputOption: 'RAW'`, sel formula sudah di-prefix `'`, dan hanya baris ekor usang yang dibersihkan.

### 2.4 `tests/db/adisAndBackup2B.test.ts`
1. Membuktikan seluruh perhitungan integritas ADIS (`runAdisAudit()`) mengecualikan baris `is_test = 1` dari total order, omzet, mismatch aritmetika/pembayaran, dan completeness meskipun baris uji diberi nilai korup.
2. Membuktikan aksi `ROTATE_TECH_TOKEN` dan `REVOKE_TECH_TOKEN` tercatat di `audit_events` tanpa menuliskan token mentah.
3. Menguji `checkSqliteIntegrity()`, snapshot `VACUUM INTO`, nama file backup harian berbasis tanggal WIB (`Asia/Jakarta`), pemulihan antrean dead-letter melalui `retryFailedSheetsQueue()`, dan eksekusi `mirrorOrdersToGoogleSheets()` dengan filter `is_test = 0` + `RAW`.

### 2.5 `tests/db/immutabilityAndBackupSecurity.test.ts` (`DB-03`, `DB-04`, `SEC-10`, `SEC-08`)
1. Menguji penolakan SQLite trigger `BEFORE UPDATE` & `BEFORE DELETE` pada `audit_events`, sambil memastikan `INSERT` audit dan `resetSampleDataTx()` tetap berfungsi (`DB-03`).
2. Menguji trigger `BEFORE INSERT` / `BEFORE UPDATE` (`is_test = 0`) pada `service_orders`: menolak `total_price` tidak sinkron, `Lunas` < `total_price`, `Belum Bayar` > `0`, `DP` > `total_price`, dan `Dibatalkan` dengan `Lunas`/`paid_amount > 0`; juga memverifikasi `createOrder` menolak `409` dan `importBackupTx` / `importOrdersFromSheetsMergeTx` menormalkan baris batal dengan aman (`DB-04`).
3. Menguji enkripsi AES-256-GCM dengan `KSB_BACKUP_ENCRYPTION_KEY`: izin folder `0o700`, izin file `0o600`, nihil plaintext PII & `techPortalToken` di disk, dekripsi balik sukses, penolakan kunci salah/ciphertext rusak, serta endpoint `GET /api/admin/backup/export?encrypted=1` dan `POST /api/admin/backup/import` (`SEC-10`).
4. Memverifikasi konstanta `SCOPES` di `src/lib/googleAuth.ts` hanya meminta `drive.metadata.readonly` + `spreadsheets` tanpa `drive.readonly` (`SEC-08`).

### 2.6 `tests/integration/gracefulShutdown.test.ts` (`GAP-07`)
1. Menjalankan proses server terpisah (`tsx server.ts`) pada port ephemeral & direktori temporer terisolasi, memverifikasi `GET /api/ready` (`200 OK`), mengirim sinyal **`SIGTERM`**, memastikan kode keluar `0`, log `server_shutdown_complete`, file WAL ter-truncate, dan `PRAGMA integrity_check === 'ok'`.
2. Mengulang skenario lengkap di atas menggunakan sinyal **`SIGINT`** dan memastikan kode keluar `0` serta integritas database tetap utuh.

### 2.7 `tests/frontend/opsStoreAndTariff.test.tsx`
1. Menguji `useOpsStore` saat menerima HTTP `409` maupun kegagalan jaringan: state optimistik di-rollback ke snapshot awal, error dilempar kembali ke pemanggil, `storageMode` tetap `'sqlite'` (tidak pernah jatuh ke `'local'`), dan klik ganda simultan dikunci oleh `inFlightKeysRef`.
2. Menguji `MasterTariffSheet`: mengetik perubahan tidak memicu `onUpdateCategory` (`0` panggilan), menampilkan badge `Belum disimpan`, tombol `Batal` mengembalikan nilai awal, `Simpan Perubahan` mempertahankan draft beserta pesan error bila API gagal, dan membersihkan draft ketika retry berhasil.

---

## 3. Verifikasi Build, Typecheck & Dependency Audit

| Pemeriksaan | Perintah | Hasil |
| :--- | :--- | :---: |
| Automated Tests | `npm test` | **PASS** — `13/13` test files, `40/40` tests passed |
| Production Frontend Build | `npm run build` | **PASS** — `vite build` multi-entry (`admin.html`, `tech.html`, `index.html`) |
| TypeScript & Code Verification | `npm run lint` (`tsc --noEmit`) | **PASS** — `0` type/compile errors |
| Dependency Vulnerability Audit | `bun audit` | **PASS** — `0 vulnerabilities found (checked 305 packages)` |

---

## 3. Phase 3 — Production Build, Ledger, RBAC & Cloud Readiness (docs/phase-3/)

<a id="doc-13-docs-phase-3-backup-disaster-recovery-plan-md"></a>
### [13] docs/phase-3/BACKUP_DISASTER_RECOVERY_PLAN.md

**Original Path:** `docs/phase-3/BACKUP_DISASTER_RECOVERY_PLAN.md`

# BACKUP & DISASTER RECOVERY PLAN
## KITA SIAP BANTU — `SEC-10` & `GAP-06` Readiness

**File Implementasi Terkait:** `/server/db/backup.ts`, `/server/db/repository.ts` (`importBackupTx`), `/server.ts` (`/api/admin/backups`, `/api/admin/backup/export`, `/api/admin/backup/run`, `/api/admin/backup/import`).

**Ringkasan Status:**
- Enkripsi backup harian lokal AES-256-GCM (`.json.enc`) & izin file `0o600` (`0o700` dir): **`VERIFIED`** (dengan syarat `KSB_BACKUP_ENCRYPTION_KEY` disetel di env).
- Sanitasi backup dari `techPortalToken` plaintext: **`VERIFIED`**.
- Restore atomik dengan pre-restore snapshot SQLite & rollback saat korup/gagal: **`VERIFIED`** (`importBackupTx` + `verifyEncryptedBackupArtifact`).
- **Catatan Audit Snapshot Pra-Restore:** `createPreRestoreSnapshot()` menulis file `ksb-pre-restore-*.sqlite` (`0o600`) **dalam bentuk biner SQLite terstruktur tanpa enkripsi layer tambahan** di disk lokal agar siap dipakai untuk pemulihan instan SQLite; wajib dienkripsi di tingkat disk/KMS atau dipurge pasca-verifikasi pada server produksi.
- Sinkronisasi otomatis off-site ke Cloud Storage + KMS (`GAP-06`): **`BLOCKED`** — gagal aman (`UnconfiguredOffSiteBackupError`) karena bucket & kredensial cloud belum diprovisioning.

---

## 1. Sasaran Pemulihan (Target RPO & RTO)

| Skenario Gangguan | Target RPO (Batas Maksimal Hilangnya Data) | Target RTO (Batas Maksimal Pemulihan) | Mekanisme Saat Ini (Phase 3 SQLite) | Target Phase 4 (Cloud SQL + GCS) |
|---|---|---|---|---|
| Kesalahan input / impor korup | 0 detik (pra-restore snapshot) | < 15 menit | `createPreRestoreSnapshot()` + rollback transaksi atomik `importBackupTx()` | Point-in-Time Recovery (PITR) Cloud SQL + pre-change export |
| Kegagalan aplikasi / container | <= 24 jam (atau <= 6 jam interval scheduler) | < 30 menit | Cadangan lokal `.json.enc` + restore via `/api/admin/backup/import` | Cloud SQL Automated Daily Backup + Transaction Log (RPO ~1–5 menit) |
| Kerusakan disk host / region | `BLOCKED` (belum ada off-site aktif) | `BLOCKED` | Ekspor manual terenkripsi (`?encrypted=1`) disimpan di luar server | Replikasi lintas-region GCS + Cloud SQL Multi-Zone HA |

---

## 2. Arsitektur Kriptografi & Manajemen Kunci

1. **Algoritma Lokal Saat Ini (`server/db/backup.ts` baris 10–155):**
   - Cipher: `aes-256-gcm` dengan IV acak 12 byte per operasi enkripsi, auth tag 16 byte, dan AAD `'ksb-backup-v1'`.
   - Derivasi Kunci: `crypto.scryptSync(rawSecret, 'ksb-backup-aes-gcm-v1', 32)`.
   - Verifikasi Integritas: Tamper pada `ciphertext`, `iv`, `tag`, atau kesalahan kunci memicu kegagalan autentikasi GCM secara deterministik sebelum JSON pernah di-parse.
2. **Aturan Rotasi Kunci & Pencegahan Kehilangan Kunci:**
   - **Larangan Mutlak:** Jangan menghapus atau menimpa `KSB_BACKUP_ENCRYPTION_KEY` lama sebelum seluruh arsip `.json.enc` retensi aktif didekripsi atau dikonfirmasi tidak lagi dibutuhkan.
   - **Prosedur Rotasi Aman (Phase 4):** Simpan di Google Secret Manager dengan versioning (`KSB_BACKUP_ENCRYPTION_KEY` v1, v2). Saat rotasi, cantumkan `keyVersion` pada envelope atau lakukan re-encrypt batch arsip aktif sebelum menonaktifkan versi kunci lama.
3. **Pencegahan Kebocoran Kredensial:**
   - `buildBackupPayload()` secara eksplisit mengecualikan `techPortalToken` dari seluruh baris order (`includeTechTokens: false`).
   - File cadangan tidak pernah menyertakan passcode hash admin atau session token.

---

## 3. Kebijakan Retensi (Menunggu Keputusan Pemilik)

Saat ini `BACKUP_RETENTION_DAYS = 14` di `server/db/backup.ts` (hanya menyimpan 14 file harian terbaru). Kebijakan retensi produksi untuk backup database, pre-restore snapshot, dan periode arsip transaksi jangka panjang tercatat di `/docs/phase-3/OWNER_DECISIONS_REQUIRED.md`.

---

## 4. Desain Off-Site Cloud Backup & Restore Drill (Phase 4)

1. `uploadDailyBackupOffSite()` di `server/db/backup.ts` mewajibkan payload berbentuk envelope terenkripsi `ksb-backup-enc-v1` sebelum boleh menyentuh sink jarak jauh, serta menghitung checksum SHA-256.
2. Pada Phase 4 setelah Cloud Storage & Cloud KMS diprovisioning:
   - Bucket backup terpisah (`ksb-prod-backups`) dengan **Object Versioning** + **Retention Lock** + **Uniform Bucket-Level Access** (private only).
   - Cloud SQL automated daily backups + **Point-in-Time Recovery (PITR)** minimal 7 hari.
   - Jadwal uji restore kuartalan ke instance staging terisolasi menggunakan metrik `runPhase3Reconciliation()`.

---

<a id="doc-14-docs-phase-3-backup-restore-test-report-md"></a>
### [14] docs/phase-3/BACKUP_RESTORE_TEST_REPORT.md

**Original Path:** `docs/phase-3/BACKUP_RESTORE_TEST_REPORT.md`

# BACKUP & RESTORE TEST REPORT
## KITA SIAP BANTU — Phase 3 DR Drill Evidence (`SEC-10` / `GAP-06`)

**Tanggal Eksekusi:** 2026-12-05  
**Test Suite Terkait:** `tests/db/backupRecoveryPhase3.test.ts` (3 tests), `tests/db/immutabilityAndBackupSecurity.test.ts` (4 tests), `tests/db/backupAndSheetsImport.test.ts` (3 tests).  
**Lingkungan Uji:** Disposable temporary directories (`os.tmpdir()`), terisolasi penuh dari `/app/applet/3000/`.

---

## 1. Skenario & Hasil Pengujian Aktual

| No | Skenario Uji | Berkas Uji | Hasil | Bukti Teknis |
|---|---|---|---|---|
| 1 | Pembuatan cadangan harian terenkripsi AES-256-GCM (`.json.enc`) & pengecualian PII plaintext | `tests/db/backupRecoveryPhase3.test.ts:27` | **PASS (`VERIFIED`)** | Output file di `backups/` terenkripsi (`ksb-backup-enc-v1`), tidak memuat nama pelanggan plaintext, dan terverifikasi lewat `verifyEncryptedBackupArtifact()`. |
| 2 | Penolakan `techPortalToken` pada seluruh payload ekspor/cadangan | `tests/db/backupRecoveryPhase3.test.ts:81`, `tests/integration/techTokens.test.ts` | **PASS (`VERIFIED`)** | `containsTechTokens === false` terverifikasi setelah penugasan teknisi aktif. |
| 3 | Penolakan kunci dekripsi salah & deteksi tamper auth tag AES-256-GCM | `tests/db/backupRecoveryPhase3.test.ts:85-103` | **PASS (`VERIFIED`)** | Melempar error `kunci salah atau integritas ciphertext` saat kunci berbeda atau byte auth tag dibalik (`^= 0xff`). |
| 4 | Fast-fail validasi schema backup korup (`version: 999`) sebelum menyentuh DB aktif | `tests/db/backupRecoveryPhase3.test.ts:136-138` | **PASS (`VERIFIED`)** | Menolak `importBackupTx` dengan pesan `Versi backup` tanpa menghapus baris eksisting. |
| 5 | Kegagalan SQL di tengah proses restore memicu pre-restore snapshot SQLite & rollback penuh | `tests/db/backupRecoveryPhase3.test.ts:140-171` | **PASS (`VERIFIED`)** | Snapshot `ksb-pre-restore-*.sqlite` terbuat dengan izin `0o600`, lulus `PRAGMA integrity_check = ok`, dan jumlah baris `service_orders` tetap utuh. |
| 6 | Sinkronisasi off-site ke bucket & KMS tanpa kredensial nyata (`GAP-06`) | `tests/db/backupRecoveryPhase3.test.ts:173-208` | **PASS (`BLOCKED` runtime cloud)** | `uploadDailyBackupOffSite()` melempar `UnconfiguredOffSiteBackupError` bila env cloud kosong, menolak payload plaintext sebelum menyentuh sink, dan meneruskan error jaringan sink tanpa merusak DB. |

---

## 2. Catatan Penting Pra-Restore Snapshot

- `createPreRestoreSnapshot()` menggunakan `VACUUM INTO` untuk membuat file `.sqlite` dengan permission `0o600` di dalam direktori `backups/` (`0o700`). File snapshot biner SQLite ini belum dibungkus enkripsi tambahan pada disk lokal karena dimaksudkan untuk pemulihan instan engine SQLite; enkripsi disk host/KMS dan retensi otomatis snapshot wajib diaktifkan pada Phase 4.

---

<a id="doc-15-docs-phase-3-build-verification-report-md"></a>
### [15] docs/phase-3/BUILD_VERIFICATION_REPORT.md

**Original Path:** `docs/phase-3/BUILD_VERIFICATION_REPORT.md`

# BUILD VERIFICATION REPORT
## KITA SIAP BANTU — `SYS-03` Frontend + Backend Compilation & Runtime Smoke Verification

**Tanggal Eksekusi:** 2026-12-05  
**Perintah Terverifikasi:**
- `npm run build` (`vite build && npm run build:server`)
- `npm test` (`vitest run`)
- `npm run lint` (`tsc --noEmit`)
- `bun audit`

---

## 1. Hasil Kompilasi & Static Check

| Tahap | Perintah | Hasil | Output Artefak / Catatan |
|---|---|---|---|
| Frontend Vite Multi-Entry | `vite build` | **PASS (exit 0)** | Menghasilkan `dist/index.html`, `dist/admin.html`, `dist/tech.html`, dan aset bundle dalam ~1.1s. |
| Backend Node ESM Bundle | `npm run build:server` (`node scripts/build-server.mjs`) | **PASS (exit 0)** | Mengompilasi `/server.ts` -> `/dist-server/server.mjs` (264.781 bytes / 258.6 KB) + `.map` via `esbuild` dalam ~39 ms (`platform: node`, `target: node22`, `format: esm`, `packages: external`). |
| TypeScript Strict Check | `npm run lint` (`tsc --noEmit`) | **PASS (exit 0)** | 0 error di seluruh source `src/`, `server/`, dan `tests/`. |
| Dependency Security Audit | `bun audit` | **PASS (exit 0)** | 0 kerentanan pada 305 paket yang diperiksa. |

---

## 2. Hasil Runtime Smoke Test Artefak Produksi (`dist-server/server.mjs`)

Dieksekusi melalui `tests/integration/productionBuildSmoke.test.ts` dengan menjalankan `node dist-server/server.mjs` secara langsung (tanpa `tsx`, tanpa dev server Vite) terhadap direktori data terisolasi di `os.tmpdir()` dan port acak bebas:

1. **Production Secret Fail-Fast:** Ketika `NODE_ENV=production` dan `KSB_SESSION_SECRET` tidak disetel, proses keluar seketika dengan kode non-nol (`exitCode !== 0`) sebelum menerima traffic.
2. **Startup & Probe Kesehatan:** Dengan env produksi lengkap, `node dist-server/server.mjs` menyala dan mengembalikan `200 OK` pada `GET /api/ready` (`{ ok: true, sqlite: 'ok' }`) dan `GET /api/health` (`{ ok: true }`).
3. **Hardening Static HTML (`SYS-05`):** Permintaan langsung ke `GET /admin.html` mengembalikan `404` sehingga entry portal selalu lewat handler ber-header CSP.
4. **Graceful Shutdown:** Mengirim `SIGTERM` menghentikan scheduler backup, worker Sheets, server HTTP, dan menutup SQLite dengan kode keluar bersih (`exitCode === 0`).

---

## 3. Hasil Eksekusi Seluruh Test Suite

- **Test Files:** `18 passed (18)`
- **Tests:** `57 passed (57)`
- **Database Produksi / Preview `/app/applet/3000/`:** Tidak disentuh sama sekali selama kompilasi maupun seluruh eksekusi test.

---

<a id="doc-16-docs-phase-3-cloud-infrastructure-architecture-md"></a>
### [16] docs/phase-3/CLOUD_INFRASTRUCTURE_ARCHITECTURE.md

**Original Path:** `docs/phase-3/CLOUD_INFRASTRUCTURE_ARCHITECTURE.md`

# CLOUD INFRASTRUCTURE ARCHITECTURE
## KITA SIAP BANTU — Target Deployment Google Cloud Platform (Phase 4)

**Status:** `ARCHITECTURE SPECIFICATION — CLOUD PROVISIONING BLOCKED`  
**Prinsip:** Tidak ada project ID, nama bucket, instance SQL, atau kredensial GCP fiktif yang dikarang pada fase ini. Dokumen ini mendefinisikan arsitektur target untuk eksekusi Phase 4 setelah akun GCP & persetujuan pemilik tersedia.

---

## 1. Topologi Layanan Target

```
[ Browser Publik / Admin / Teknisi ]
              │ HTTPS (TLS 1.3 + Cloud Armor / Custom Domain)
              ▼
   [ Google Cloud Run (Stateless Node 22 Container) ]
     ├── dist/ (Frontend Vite static bundles)
     ├── dist-server/server.mjs (Express 4 backend)
     ├── /api/health (liveness) & /api/ready (readiness)
     ├────▶ [ Secret Manager ] (KSB_SESSION_SECRET, KSB_BACKUP_ENCRYPTION_KEY,
     │                          KSB_WEBHOOK_SECRET, KSB_ADMIN_BOOTSTRAP_TOKEN,
     │                          GOOGLE_SERVICE_ACCOUNT_JSON, DB DSN)
     ├────▶ [ Cloud SQL for PostgreSQL 16 ] (via Cloud SQL Auth Proxy / Private VPC)
     ├────▶ [ Google Cloud Storage ] (Private Media Bucket + Encrypted Off-Site Backup Bucket)
     ├────▶ [ Cloud Memorystore (Redis) ] (Wajib bila Cloud Run max-instances > 1 untuk rate limit & lockout)
     └────▶ [ Google Sheets API ] (Async mirror one-way via sheets_sync_queue worker)
```

---

## 2. Mengapa SQLite & Local Filesystem Tidak Aman di Cloud Run

1. **Container Disk Ephemeral:** Cloud Run menghapus seluruh filesystem container (`/tmp` atau direktori lokal) saat instance restart, redeploy, atau scale-down ke nol. Menaruh SQLite di disk container menyebabkan kehilangan data permanen.
2. **Larangan Keras SQLite di Atas GCS FUSE:** Cloud Storage FUSE tidak mendukung POSIX byte-range locking (`fcntl`) atau semantik `fsync`/WAL yang dibutuhkan SQLite. Menjalankan SQLite di atas GCS FUSE berisiko merusak file database secara diam-diam (`SQLITE_CORRUPT`).
3. **Konsekuensi Skala Horizontal:** Rate limiter & lockout autentikasi in-memory (`AuthLockoutLimiter`, `SlidingWindowRateLimiter`) dan antrean worker Google Sheets berjalan terpisah per container. Jika `max-instances > 1`, Cloud Run wajib menggunakan store terdistribusi (Redis/Memorystore) untuk rate limiting dan distributed lock/Cloud Tasks untuk worker sinkronisasi.

---

## 3. Keputusan Desain Komponen Cloud

| Komponen | Spesifikasi Target Phase 4 | Catatan Keamanan |
|---|---|---|
| **Compute** | Cloud Run (Node 22 Alpine/Slim, non-root user) | `min-instances = 1` jika ingin menghindari cold start admin; atau `0` untuk efisiensi biaya awal dengan konsekuensi latensi cold start. |
| **Database** | Cloud SQL PostgreSQL 16 (`db-f1-micro` / `db-custom` sesuai beban) | Automated daily backup + Point-in-Time Recovery (PITR) + koneksi terenkripsi SSL/Cloud SQL Auth Proxy + pool koneksi (`max <= 10` per instance). |
| **Media & Backup** | Cloud Storage (2 bucket terpisah: Media & Backup) | **Uniform Bucket-Level Access**, Public Access Prevention **ENFORCED**, Signed URL berumur pendek (<= 15 menit) untuk media, Cloud KMS untuk backup. |
| **Secrets** | Google Secret Manager | Di-inject sebagai env/volume read-only oleh IAM Service Account khusus runtime; dilarang menaruh secret di `.env` dalam image Docker. |
| **Observability** | Cloud Logging (JSON terstruktur dari `server/security/logger.ts`) + Cloud Monitoring | Alert untuk `5xx` rate, failed admin logins, dead-letter `sheets_sync_queue`, dan kegagalan backup. |
| **CORS & Proxy** | `KSB_TRUST_PROXY=1` di balik Cloud Load Balancer / Cloud Run ingress | Hanya mengizinkan `Origin` domain resmi produksi & origin embed terotorisasi di `/pesan`; admin portal selalu `frame-ancestors 'none'`. |

---

<a id="doc-17-docs-phase-3-database-architecture-md"></a>
### [17] docs/phase-3/DATABASE_ARCHITECTURE.md

**Original Path:** `docs/phase-3/DATABASE_ARCHITECTURE.md`

# DATABASE ARCHITECTURE — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Engine Aktif:** SQLite via Node.js `node:sqlite` (`DatabaseSync`) · Mode `WAL` · `PRAGMA foreign_keys = ON` · `PRAGMA busy_timeout = 5000`  
**Sumber Audit:** `server/db/database.ts` (`001`–`008`), `server/db/repository.ts`, `server/db/adisValidator.ts`, `server/auth.ts`, `server/integrations/googleSheetsMirror.ts`.

---

## 1. Inventaris Tabel Aktual SQLite (Pasca-Migrasi `008`)

### 1.1 `service_categories` (Master Kategori Jasa)
- **Primary Key:** `id TEXT` (contoh: `cuci_toren`, `home_cleaning`, `jasa_custom`)
- **Kolom:** `code TEXT NOT NULL`, `name TEXT NOT NULL`, `short_name TEXT NOT NULL`, `description TEXT NOT NULL DEFAULT ''`, `icon_key TEXT NOT NULL DEFAULT 'jasa_custom'`, `spec_label TEXT NOT NULL`, `condition_label TEXT NOT NULL`, `repeat_cycle_days INTEGER CHECK (1..3650)`, `is_custom INTEGER CHECK (0,1)`, `is_active INTEGER CHECK (0,1)`, `show_on_public INTEGER CHECK (0,1)`, `sort_order INTEGER DEFAULT 0`, `updated_at TEXT NOT NULL`.
- **Relasi:** Direferensikan oleh `tariff_specs`, `tariff_conditions` (`ON DELETE CASCADE`) dan `service_orders` (`ON DELETE RESTRICT`).

### 1.2 `tariff_specs` & `tariff_conditions`
- **PK:** `id TEXT`
- **FK:** `category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE`
- **Money Columns:** `base_price INTEGER CHECK (base_price >= 0)` / `extra_cost INTEGER CHECK (extra_cost >= 0)`
- **Indexes:** `idx_tariff_specs_cat(category_id, sort_order)`, `idx_tariff_conds_cat(category_id, sort_order)`

### 1.3 `customers` (Data Induk Pelanggan)
- **PK:** `id TEXT` (`cust-<uuid>`)
- **Unique:** `normalized_phone TEXT NOT NULL UNIQUE` (`628...`)
- **Constraint:** `first_lead_source CHECK IN ('WhatsApp','TikTok','Instagram','Facebook','Website','Langganan/Repeat','Lainnya')`
- **PII Columns:** `name`, `phone`, `normalized_phone`, `latest_address`, `latest_area`, `created_at`, `updated_at`.

### 1.4 `technicians` (Mitra Teknisi)
- **PK:** `id TEXT` (`tech-...`)
- **JSON-as-TEXT:** `specialty_category_ids_json TEXT NOT NULL DEFAULT '[]'` *(belum dinormalisasi ke tabel junction `technician_specialties`)*
- **Status:** `is_active INTEGER CHECK (0,1)`

### 1.5 `service_orders` (Tabel Transaksi Order Inti)
- **PK:** `id TEXT` (`ord-<uuid>`)
- **Unique Keys:** `invoice_number TEXT NOT NULL UNIQUE`, `idx_orders_tracking_code` (`tracking_code`), `idx_orders_idempotency_key` (`idempotency_key WHERE idempotency_key IS NOT NULL`)
- **Foreign Keys:**
  - `customer_id -> customers(id) ON DELETE RESTRICT`
  - `category_id -> service_categories(id) ON DELETE RESTRICT`
  - `technician_id -> technicians(id) ON DELETE SET NULL`
  - *Catatan desain:* `spec_id` & `condition_id` tidak memakai FK agar histori snapshot tarif tetap aman bila tarif master diubah/dihapus.
- **Snapshot & JSON Columns:** `customer_name_snapshot`, `customer_phone_snapshot`, `category_name_snapshot`, `spec_label`, `condition_label`, `technician_name_snapshot`, `before_photos_json TEXT` *(Base64 Data URL JSON)*, `after_photos_json TEXT` *(Base64 Data URL JSON)*.
- **Kolom Uang (`INTEGER` IDR bulat):** `base_price`, `condition_cost`, `discount`, `total_price`, `operational_cost`, `technician_fee`, `paid_amount` (masing-masing `CHECK >= 0`).
- **Enum Checks:** `lead_source` (7 kanal kanonik), `status` (`Baru Masuk`, `Dijadwalkan`, `Dikerjakan`, `Selesai`, `Dibatalkan`), `payment_status` (`Belum Bayar`, `DP`, `Lunas`), `payment_method` (`Transfer Bank`, `QRIS`, `Tunai`), `is_test IN (0,1)`.
- **Indexes:** `idx_orders_date_time`, `idx_orders_customer_date`, `idx_orders_category`, `idx_orders_status`, `idx_orders_lead`, `idx_orders_tech_date`, `idx_orders_is_test`, `idx_orders_tracking_code`, `idx_orders_idempotency_key`.
- **Triggers (`008`):** `trg_service_orders_validate_insert`, `trg_service_orders_validate_update` (`WHEN NEW.is_test = 0`).

### 1.6 `audit_events` (Jejak Audit Append-Only)
- **PK:** `id INTEGER PRIMARY KEY AUTOINCREMENT`
- **Columns:** `event_at TEXT`, `entity_type CHECK IN ('order','tariff','customer','technician','system')`, `entity_id TEXT`, `action TEXT`, `actor TEXT`, `summary TEXT`, `payload_json TEXT` *(JSON-as-TEXT)*.
- **Index:** `idx_audit_event_at(event_at DESC, id DESC)`
- **Triggers (`008`):** `trg_audit_events_prevent_update` (`BEFORE UPDATE -> RAISE(ABORT)`), `trg_audit_events_prevent_delete` (`BEFORE DELETE -> RAISE(ABORT)`).

### 1.7 Tabel Sistem, Keamanan & Integrasi
- `app_settings` (`key PRIMARY KEY`, `value`, `updated_at`) — menyimpan passcode hash admin (`scrypt`), `admin_session_version`, `public_base_url`, `embed_allowed_origins`.
- `admin_sessions` (`token_hash PRIMARY KEY`, `is_persistent`, `expires_at`, `created_at`) + `idx_admin_sessions_exp`.
- `technician_tokens` (`id PRIMARY KEY`, `order_id FK CASCADE`, `technician_id FK CASCADE`, `token_hash UNIQUE`, `token_enc` AES-256-GCM, `expires_at`, `revoked_at`, `created_at`) + `idx_tech_tokens_order`, `idx_tech_tokens_hash`.
- `sheets_sync_queue` (`id AUTOINCREMENT`, `order_id`, `operation CHECK ('sync_order','delete_order','full_resync')`, `payload_json`, `status CHECK ('pending','processing','synced','failed')`, `attempts`, `next_retry_at`, `last_error`, `created_at`, `updated_at`) + `idx_sheets_queue_status_retry`.
- `schema_migrations` (`version PRIMARY KEY`, `description`, `applied_at`, `rollback_sql`).

---

## 2. Riwayat Migrasi Aktual (`001`–`008`)

1. `001_initial_oltp_schema`: 6 tabel inti OLTP.
2. `002_query_indexes`: 8 B-Tree index query operasional.
3. `003_technicians_and_payments`: `technicians`, kolom teknisi & pembayaran di `service_orders`, rekonstruksi `audit_events_v3`.
4. `004_editable_services_and_omnichannel`: metadata `service_categories`, rekonstruksi `customers_v4` & `service_orders_v4`.
5. `005_security_costs_and_field_evidence`: `app_settings`, kolom biaya operasional/komisi + foto Base64 & laporan lapangan.
6. `006_access_isolation_sessions_and_tracking`: `admin_sessions`, `technician_tokens`, `tracking_code`, `status_changed_at`.
7. `007_channels_canon_idempotency_and_sheets_queue`: kanonisasi 7 `lead_source`, `idempotency_key`, `is_test`, `sheets_sync_queue`.
8. `008_audit_immutability_and_order_guards`: trigger immutability `audit_events` (`DB-03`) & validasi konsistensi non-test `service_orders` (`DB-04`).

---

## 3. Data Masih Berbentuk JSON/String & Rencana Normalisasi Phase 3

| Tabel & Kolom | Format Saat Ini | Masalah Skala / Integritas | Rencana Phase 3 / Target PostgreSQL |
| :--- | :--- | :--- | :--- |
| `service_orders.before_photos_json`, `after_photos_json` | JSON array Data URL Base64 | Membesarkan DB, limit body `3mb`, tidak ter-cache | Ekstrak ke tabel `order_media` / Object Storage via `StorageProvider` (`SEC-11`/`GAP-09`) |
| `technicians.specialty_category_ids_json` | JSON string array | Tidak bisa di-query/FK oleh SQL index untuk filter jadwal | Di PostgreSQL dipetakan ke `JSONB` atau tabel junction `technician_specialties` |
| `audit_events.payload_json`, `sheets_sync_queue.payload_json` | JSON string | Sulit diindeks di SQLite | Di PostgreSQL dipetakan ke `JSONB` (GIN index opsional) |

---

## 4. Pemisahan Tegas Metrik Keuangan (`KSB-FIN` Phase 3)

Seluruh laporan tidak boleh mencampur definisi berikut ke dalam satu angka "pendapatan":

| Konsep Keuangan | Definisi Bisnis & Rumus Akurat | Sumber Kebenaran |
| :--- | :--- | :--- |
| **1. Nilai Order Pipeline Aktif** | `SUM(total_price)` untuk `status != 'Dibatalkan' AND is_test = 0` | `service_orders` |
| **2. Pendapatan Transaksi Diakui (Recognized Revenue)** | `SUM(total_price)` untuk `status = 'Selesai' AND is_test = 0` | `service_orders` |
| **3. Uang Diterima Kas Nyata (Net Cash Collected)** | `SUM(PAYMENT + DOWN_PAYMENT + ADDITIONAL_PAYMENT + ADJUSTMENT_PLUS) - SUM(REFUND + REVERSAL + ADJUSTMENT_MINUS)` untuk order `is_test = 0` | `payment_ledger` |
| **4. Uang Muka Ditahan (Active Down Payment / DP)** | Saldo kas masuk pada order berstatus `DP` yang belum `Selesai` dan belum `Dibatalkan` (`is_test = 0`) | `service_orders` + `payment_ledger` |
| **5. Piutang Usaha (Accounts Receivable)** | `SUM(MAX(0, total_price - net_paid_from_ledger))` untuk `status != 'Dibatalkan' AND is_test = 0` | `service_orders` + `payment_ledger` |
| **6. Pengeluaran Langsung Jasa (Direct Service Costs)** | `SUM(operational_cost + technician_fee)` pada order `is_test = 0` | `service_orders` |
| **7. Total Refund** | `SUM(amount)` transaksi `transaction_type = 'REFUND'` pada `payment_ledger` (`is_test = 0`) | `payment_ledger` |
| **8. Laba Kotor Jasa Selesai (Gross Profit)** | `Recognized Revenue (Selesai) - SUM(operational_cost + technician_fee WHERE status = 'Selesai')` | `service_orders` |
| **9. Laba Bersih Usaha (Net Operating Profit)** | `Laba Kotor - Beban Overhead Operasional Non-Order` *(belum ada tabel overhead di Phase 3 -> tidak disamakan dengan Laba Kotor)* | Membutuhkan modul Akuntansi/Expense terpisah (Phase 4) |

---

<a id="doc-18-docs-phase-3-data-reconciliation-plan-md"></a>
### [18] docs/phase-3/DATA_RECONCILIATION_PLAN.md

**Original Path:** `docs/phase-3/DATA_RECONCILIATION_PLAN.md`

# DATA RECONCILIATION PLAN
## KITA SIAP BANTU — Phase 3 Database & Financial Verification

**Implementasi Executable:** `runPhase3Reconciliation(db)` pada `/server/db/phase3LedgerAndInvoice.ts` (baris 436–547).  
**Status:** `VERIFIED` (terverifikasi melalui automated tests terhadap disposable database setelah migrasi `009`–`012` dan mutasi ledger).

---

## 1. Mengapa Row Count Saja Tidak Cukup

Menghitung `COUNT(*)` hanya membuktikan jumlah baris sama, tetapi dapat menyembunyikan:
- Nilai uang bergeser akibat pembulatan/konversi tipe atau kolom `paid_amount` tidak sinkron dengan histori transaksi.
- Order kehilangan referensi pelanggan (`customer_id` yatim).
- Invoice ganda atau order non-test tidak memiliki nomor invoice unik.
- Transaksi `payment_ledger` yang merujuk ke `order_id` tidak ada.

Karena itu, rekonsiliasi KITA SIAP BANTU mengunci **12 kategori metrik wajib** yang harus bernilai identik antara sumber dan target, serta seluruh indikator anomali bernilai `0`.

---

## 2. Daftar 12+ Metrik Rekonsiliasi Wajib

| No | Metrik | Definisi Query / Perhitungan | Kriteria Lulus (`ok`) |
|---|---|---|---|
| 1 | `customersCount` | `SELECT COUNT(*) FROM customers` | Sumber == Target |
| 2 | `ordersCount` | `SELECT COUNT(*) FROM service_orders WHERE is_test = 0` | Sumber == Target |
| 3 | `invoicesCount` | `SELECT COUNT(DISTINCT invoice_number) FROM service_orders WHERE is_test = 0` | `invoicesCount == ordersCount` |
| 4 | `ledgerTransactionsCount` | Jumlah baris `payment_ledger` untuk order non-test | Sumber == Target |
| 5 | `auditEventsCount` | `SELECT COUNT(*) FROM audit_events` | Sumber == Target (immutable) |
| 6 | `totalOrderValueIdr` | `SUM(total_price)` order non-test & status `!= 'Dibatalkan'` | Selisih = `Rp 0` |
| 7 | `grossPaidInflowIdr` | `SUM(amount)` ledger bertipe `PAYMENT`, `DOWN_PAYMENT`, `ADDITIONAL_PAYMENT`, `ADJUSTMENT_PLUS` | Selisih = `Rp 0` |
| 8 | `totalRefundsIdr` | `SUM(amount)` ledger bertipe `REFUND`, `REVERSAL`, `ADJUSTMENT_MINUS` | Selisih = `Rp 0` |
| 9 | `netCollectedIdr` | `grossPaidInflowIdr - totalRefundsIdr` | Selisih = `Rp 0` |
| 10 | `totalReceivableIdr` | `SUM(MAX(0, total_price - paid_amount))` (SQLite) / `GREATEST(0, ...)` (PG) untuk order non-test aktif | Selisih = `Rp 0` |
| 11 | **Referential Integrity** (`orphanOrderCustomers`, `orphanLedgerOrders`) | `LEFT JOIN` order tanpa customer & ledger tanpa order | Wajib `0` dan `0` |
| 12 | **Order-vs-Ledger & Invoice Uniqueness** (`orderLedgerMismatches`, `duplicateInvoices`) | Selisih `service_orders.paid_amount` vs agregat bersih `payment_ledger`, serta `HAVING COUNT(invoice_number) > 1` | Wajib `0` dan `0` |

---

## 3. Verifikasi Integritas Struktural Tambahan

Selain 12 metrik di atas, setiap proses migrasi wajib mengeksekusi:
1. `PRAGMA foreign_key_check;` (SQLite) — hasil wajib 0 baris.
2. `PRAGMA integrity_check;` (SQLite) — hasil wajib `'ok'`.
3. Pengecekan primary key set diff pada tahap ETL PostgreSQL (`EXCEPT` antara daftar ID sumber dan target).

---

## 4. Kondisi Gagal Rekonsiliasi (`ok === false`)

Jika `ok === false` sebelum atau sesudah cutover:
1. Hentikan cutover otomatis (rollback ke database SQLite awal).
2. Ekspor detail `order_id` yang mengalami `orderLedgerMismatches` atau `orphan*`.
3. Jangan lakukan `UPDATE`/`DELETE` langsung pada `payment_ledger`; lakukan investigasi audit log dan perbaiki melalui proses terkontrol sebelum cutover diulang.

---

<a id="doc-19-docs-phase-3-file-storage-architecture-md"></a>
### [19] docs/phase-3/FILE_STORAGE_ARCHITECTURE.md

**Original Path:** `docs/phase-3/FILE_STORAGE_ARCHITECTURE.md`

# FILE STORAGE ARCHITECTURE
## KITA SIAP BANTU — `SEC-11` / `GAP-09` Object Storage Evolution

**Implementasi:** `/server/storage/storageProvider.ts`, tabel metadata `order_media` (Migration `010` di `/server/db/migrations/phase3SqliteMigrations.ts` dan target DDL di `/server/db/migrations/postgresTargetSchema.ts`).  
**Status:**
- `LocalStorageProvider` + `validateMediaUpload()` + `order_media` metadata + orphan cleanup: **`VERIFIED`** (teruji otomatis di Vitest tanpa menyentuh `/app/applet/3000/`).
- `GoogleCloudStorageProvider` (koneksi bucket GCS nyata): **`BLOCKED`** (bucket & kredensial GCS belum tersedia di workspace).
- Migrasi runtime UI teknisi/admin agar beralih penuh dari `before_photos_json` Base64 ke endpoint upload biner: **`DEFERRED`** (dirancang untuk Phase 4 setelah bucket GCS siap).

---

## 1. Audit Kondisi Saat Ini (Base64 di SQLite)

Pada sistem aktif saat ini (`server/db/repository.ts` baris 115–200 dan `src/components/TechnicianPortalView.tsx` baris 123–175):
1. Portal teknisi mengompresi foto lalu mengirim data URL Base64 melalui `PATCH /api/tech/orders/:orderId` (batas JSON Express `3mb`).
2. `sanitizeIncomingPhotos()` memeriksa regex `^data:image/(jpeg|png|webp);base64,...`, membatasi 4 foto per bucket (`before`/`after`), maks `350KB` biner per foto, dan memeriksa magic bytes JPEG/PNG/WebP.
3. Namun, Base64 tetap disimpan langsung di kolom `service_orders.before_photos_json` dan `service_orders.after_photos_json`.
4. **Dampak jangka panjang:** Ukuran database membengkak ~33% lebih besar dari biner asli, setiap `SELECT * FROM service_orders` dan backup `.json`/`.json.enc` membawa seluruh blob foto, dan tidak cocok untuk arsitektur Cloud Run stateless + Cloud SQL.

---

## 2. Desain Abstraksi `StorageProvider`

`server/storage/storageProvider.ts` memisahkan metadata relasional dari biner file:

| Komponen | Peran |
|---|---|
| `StorageProvider` | Kontrak tunggal (`putObject`, `getObject`, `deleteObject`, `exists`, `listKeys`) sehingga aplikasi tidak terikat langsung pada filesystem lokal atau SDK cloud tertentu. |
| `LocalStorageProvider` | Menyimpan objek ke `<dataDir>/media/orders/{orderId}/{bucket}/{uuid}.{ext}` secara atomik (`tmp` + `chmod 0o600` + `rename`) dengan validasi path confinement ketat. |
| `GoogleCloudStorageProvider` | Adapter untuk produksi Cloud Run (Phase 4). Saat `KSB_GCS_MEDIA_BUCKET` atau kredensial belum ada, **gagal aman** dengan `CloudStorageUnconfiguredError` (`BLOCKED`) tanpa upload palsu. |
| `order_media` (DB) | Menyimpan `id`, `order_id` (`FK CASCADE`), `bucket`, `storage_provider`, `storage_key`, `mime_type`, `byte_size`, `sha256`, `original_filename`, `created_by`, `created_at`, `deleted_at`. |

---

## 3. Strategi Akses & Transisi Dari Base64

1. **Private-by-Default Access:** Objek di local media maupun bucket GCS produksi **tidak pernah** dibuka sebagai bucket publik (`allUsers`).
   - Portal Admin (`GET /api/admin/media/:id`) dan Portal Pelacakan/Teknisi hanya boleh mengakses media melalui endpoint terotorisasi (atau Signed URL GCS berumur pendek <= 15 menit pada Phase 4).
2. **Compensating Rollback & Orphan Cleanup:**
   - `storeValidatedOrderMedia()` otomatis menghapus file fisik jika `INSERT INTO order_media` gagal.
   - `cleanupOrphanedMediaFiles()` memindai key pada provider terhadap baris `order_media WHERE deleted_at IS NULL` dan membersihkan file yatim secara aman.
3. **Kebijakan Retensi Media (`OWNER DECISION REQUIRED`):** Berapa lama foto sebelum/sesudah pekerjaan disimpan setelah order selesai/dibatalkan harus diputuskan pemilik bisnis di `OWNER_DECISIONS_REQUIRED.md`.

---

<a id="doc-20-docs-phase-3-invoice-sequence-design-md"></a>
### [20] docs/phase-3/INVOICE_SEQUENCE_DESIGN.md

**Original Path:** `docs/phase-3/INVOICE_SEQUENCE_DESIGN.md`

# INVOICE SEQUENCE DESIGN (`DB-09`) — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Temuan Terkait:** `DB-09` (`DATABASE_AUDIT.md`) — Menggantikan `SELECT invoice_number ... LIKE 'KSB-YYMMDD-%'` + parsing JavaScript di `server/db/repository.ts:776-789`.

---

## 1. Format Invoice Saat Ini (Dipertahankan Tanpa Persetujuan Perubahan)

Format resmi yang sedang aktif:
```
KSB-<YYMMDD>-<XXX>
```
- Contoh: `KSB-261205-001`, `KSB-261205-002`, ..., `KSB-261205-999`, `KSB-261205-1000` (`padStart(3, '0')` mempertahankan >= 3 digit tanpa memotong angka >= 1000).
- `<YYMMDD>` berasal dari tanggal layanan (`order.date`) sehingga invoice tetap selaras dengan kalender layanan `Asia/Jakarta` (WIB).
- Format **tidak diubah** karena perubahan format memerlukan persetujuan pemilik (`OWNER DECISION REQUIRED`).

---

## 2. Desain Tabel `invoice_sequences`

```sql
CREATE TABLE IF NOT EXISTS invoice_sequences (
  date_key TEXT PRIMARY KEY,       -- Format 'YYMMDD' (misal '261205') atau 'YYYY-MM-DD'
  last_seq INTEGER NOT NULL CHECK (last_seq >= 0),
  updated_at TEXT NOT NULL
);
```

### Pilihan Kunci Periode (`date_key`)
- Menggunakan `YYMMDD` (atau `YYYY-MM-DD`) agar kompatibel dengan prefix harian `KSB-YYMMDD-XXX` dan otomatis mulai dari `001` ketika berganti tanggal/hari baru.
- **Unique Constraint Tetap Aktif:** `service_orders.invoice_number TEXT NOT NULL UNIQUE` tetap menjadi jaring pengaman final di database engine.

---

## 3. Algoritma Generasi Atomik & Concurrency-Safe

### SQLite (`BEGIN IMMEDIATE`)
```sql
INSERT INTO invoice_sequences (date_key, last_seq, updated_at)
VALUES (?, 1, ?)
ON CONFLICT(date_key) DO UPDATE SET
  last_seq = invoice_sequences.last_seq + 1,
  updated_at = excluded.updated_at
RETURNING last_seq;
```
- Karena pembuatan order berjalan di dalam `BEGIN IMMEDIATE`, tidak ada dua transaksi tulis yang bisa membaca/menaikkan `last_seq` bersamaan.
- Jika transaksi order gagal dan di-`ROLLBACK`, kenaikan `last_seq` ikut batal ter-rollback di transaksi yang sama sehingga **tidak ada gap palsu saat rollback** dan **tidak mungkin terjadi duplikat** bila dua transaksi sukses.

### PostgreSQL (`Cloud SQL`)
```sql
INSERT INTO invoice_sequences (date_key, last_seq, updated_at)
VALUES ($1, 1, NOW())
ON CONFLICT (date_key) DO UPDATE SET
  last_seq = invoice_sequences.last_seq + 1,
  updated_at = NOW()
RETURNING last_seq;
```
- Pada PostgreSQL, statement `INSERT ... ON CONFLICT DO UPDATE` memegang *row-level lock* eksklusif pada baris `date_key` hingga transaksi `COMMIT` atau `ROLLBACK`. Dua request konkuren akan ter-antre otomatis tanpa *race condition* maupun duplikasi.

---

## 4. Strategi Backfill & Pemeliharaan Invoice Lama

Saat migrasi `012_invoice_sequences` berjalan:
1. Seluruh `invoice_number` lama di `service_orders` tetap utuh 100% dan tidak diubah.
2. Backfill memindai pola `KSB-YYMMDD-<angka>` yang valid, mengambil `MAX(angka)` per `YYMMDD`, dan memasukkannya ke `invoice_sequences` (jika untuk `YYMMDD` tertentu sudah ada angka dari impor lama misal `045`, order berikutnya langsung mendapat `046`).
3. Jika aplikasi restart atau berganti hari (`261205` -> `261206`), row `date_key = '261206'` belum ada sehingga `INSERT ... RETURNING last_seq` langsung mengembalikan `1` (`KSB-261206-001`).

---

<a id="doc-21-docs-phase-3-order-payment-integrity-md"></a>
### [21] docs/phase-3/ORDER_PAYMENT_INTEGRITY.md

**Original Path:** `docs/phase-3/ORDER_PAYMENT_INTEGRITY.md`

# ORDER & PAYMENT INTEGRITY SPECIFICATION (`DB-04`) — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Komponen Terkait:** `service_orders`, `payment_ledger`, `audit_events`, `server/db/adisValidator.ts`, `server/db/repository.ts`.

---

## 1. Constraint Integritas pada `service_orders`

Migrasi `010_service_orders_table_checks_and_order_media` (diuji di database disposable) menaikkan proteksi dari level trigger saja menjadi **table-level cross-column `CHECK` constraints** langsung di skema SQLite (dan identik di PostgreSQL target):

1. **Aritmetika Total Tagihan:**
   ```sql
   CHECK (total_price = MAX(0, base_price + condition_cost - discount))
   ```
2. **Non-Negatif & Batas Pembayaran:**
   ```sql
   CHECK (paid_amount >= 0 AND paid_amount <= total_price)
   ```
   *(Catatan: Batas `paid_amount <= total_price` mengikuti aturan saat ini tanpa overpayment; jika pemilik menyetujui simpanan lebih bayar/tip di ledger, aturan ini perlu ditinjau ulang).*
3. **Konsistensi Status Pembayaran:**
   ```sql
   CHECK (
     (payment_status = 'Lunas' AND paid_amount = total_price)
     OR (payment_status = 'Belum Bayar' AND paid_amount = 0)
     OR (payment_status = 'DP' AND paid_amount > 0 AND paid_amount < total_price)
   )
   ```
   *Penting (`DP` nol rupiah / penuh):* Bila pada model Phase 2B sebelumnya `DP` mengizinkan `0 <= paid_amount <= total_price`, pada model ledger Phase 3 dengan backend penentu status otomatis, nominal `0` diklasifikasikan `'Belum Bayar'` dan nominal `total_price` diklasifikasikan `'Lunas'`.
   *Catatan migrasi non-destruktif:* Pra-kondisi migrasi `010` wajib mendeteksi baris lama berstatus `'DP'` dengan `paid_amount = 0` atau `paid_amount = total_price` dan memastikannya bersih sebelum rekonstruksi tabel.
4. **Konsistensi Order `Dibatalkan`:**
   ```sql
   CHECK (
     status != 'Dibatalkan'
     OR (payment_status = 'Belum Bayar' AND paid_amount = 0)
   )
   ```
   Artinya order `Dibatalkan` hanya valid bila saldo kas bersih pada `payment_ledger` bernilai `0` (baik karena belum pernah dibayar, maupun setelah seluruh pembayaran dibalikkan melalui transaksi `REFUND`/`REVERSAL` yang tercatat di ledger).

---

## 2. Alur Pembatalan Order Berbayar & Refund (`OWNER DECISION REQUIRED`)

Saat ini sistem **melarang** membatalkan order jika `paid_amount > 0`. Dengan hadirnya `payment_ledger`, terdapat dua opsi alur operasional saat pelanggan membatalkan pesanan setelah bayar `DP`/`Lunas`:

- **Opsi A (Two-Step Explicit Refund — Direkomendasikan):** Admin/Finance wajib mencatat transaksi `REFUND` atau `REVERSAL` di `payment_ledger` (memilih metode transfer pengembalian + alasan + referensi transaksi asal) sehingga `netPaid` menjadi `0`, baru kemudian status order boleh diubah ke `Dibatalkan`.
- **Opsi B (Potong Biaya Pembatalan / DP Hangus):** Sebagian `DP` tidak dikembalikan (*forfeited deposit*). Jika opsi ini dipilih pemilik, dibutuhkan tipe transaksi baru `'CANCELLATION_FEE'` atau status pembayaran `'Hangus/Sebagian'` yang **tidak boleh dibuat sepihak tanpa persetujuan pemilik**.

---

## 3. Rekonsiliasi Lintas Komponen (`Orders <-> Ledger <-> Invoice <-> Audit <-> ADIS`)

| Pemeriksaan Rekonsiliasi | Rumus Validasi Otomatis |
| :--- | :--- |
| **Order vs Ledger** | Untuk setiap order (`is_test = 0`): `service_orders.paid_amount == SUM(ledger_masuk) - SUM(ledger_keluar)` |
| **Order vs Harga** | `service_orders.total_price == MAX(0, base_price + condition_cost - discount)` |
| **Status Pembayaran** | `total_price == 0`: `Belum Bayar` *(atau `Lunas` sesuai aturan bisnis—lihat Catatan Owner)*; `netPaid == 0` -> `Belum Bayar`; `0 < netPaid < total_price` -> `DP`; `netPaid == total_price` -> `Lunas` |
| **Ledger vs Audit** | Setiap baris di `payment_ledger` berkorespondensi 1-ke-1 dengan event di `audit_events` (`entity_id = order_id`, memuat `transactionReference`) |
| **Invoice vs Order** | Setiap order memiliki tepat 1 `invoice_number` unik dan sisa piutang tercetak = `total_price - paid_amount` |

---

<a id="doc-22-docs-phase-3-owner-decisions-required-md"></a>
### [22] docs/phase-3/OWNER_DECISIONS_REQUIRED.md

**Original Path:** `docs/phase-3/OWNER_DECISIONS_REQUIRED.md`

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

---

<a id="doc-23-docs-phase-3-payment-ledger-design-md"></a>
### [23] docs/phase-3/PAYMENT_LEDGER_DESIGN.md

**Original Path:** `docs/phase-3/PAYMENT_LEDGER_DESIGN.md`

# PAYMENT LEDGER DESIGN (`DB-04`) — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Status:** Desain + Implementasi Prototype Teruji pada Database Disposable (`server/db/phase3LedgerAndInvoice.ts` & `server/db/migrations/phase3SqliteMigrations.ts`)  
**Catatan Tata Kelola:** Aturan bisnis final untuk mekanisme refund & pembatalan order berstatus `DP`/`Lunas` tetap menunggu persetujuan pemilik (`OWNER DECISION REQUIRED`).

---

## 1. Masalah Model Saat Ini & Tujuan Ledger

Saat ini `service_orders` hanya menyimpan 3 kolom ringkas (`payment_status`, `payment_method`, `paid_amount`). Penimpaan nilai secara langsung menghilangkan jejak kapan uang masuk, metode per cicilan, siapa yang mengoreksi nominal, serta riwayat refund atau pembatalan transaksi.

`payment_ledger` dirancang sebagai **sub-ledger kas append-only** sehingga setiap rupiah perubahan kas pada order memiliki jejak transaksi yang tidak dapat diubah maupun dihapus.

---

## 2. Desain Struktur Tabel `payment_ledger`

Evaluasi berdasarkan kebutuhan operasional aktual KITA SIAP BANTU menghasilkan 13 kolom ber-fungsi jelas:

| Kolom | Tipe SQLite / PostgreSQL | Constraint & Fungsi |
| :--- | :--- | :--- |
| `id` | `TEXT PK` / `TEXT PK` | ID unik transaksi (`pay-<uuid>`). |
| `order_id` | `TEXT NOT NULL` | FK `REFERENCES service_orders(id) ON DELETE RESTRICT` (selalu terikat pada order valid). |
| `transaction_reference` | `TEXT NOT NULL UNIQUE` | Referensi bisnis terbaca manusia (`TRX-YYMMDD-<hex>` / nomor bukti transfer/QRIS). |
| `transaction_type` | `TEXT NOT NULL` | Enum: `'PAYMENT'`, `'DOWN_PAYMENT'`, `'ADDITIONAL_PAYMENT'`, `'REFUND'`, `'REVERSAL'`, `'ADJUSTMENT_PLUS'`, `'ADJUSTMENT_MINUS'`. |
| `amount` | `INTEGER` / `NUMERIC(14,0)` | Selalu **positif (`CHECK (amount > 0)`)**; arah kas (+/-) ditentukan eksplisit oleh `transaction_type`. |
| `payment_method` | `TEXT NOT NULL` | `'Transfer Bank'`, `'QRIS'`, `'Tunai'`. |
| `resulting_payment_status` | `TEXT NOT NULL` | Snapshot status pembayaran order pasca-transaksi (`'Belum Bayar'`, `'DP'`, `'Lunas'`) untuk audit kronologis. |
| `reference_transaction_id` | `TEXT NULL` | Self-FK `REFERENCES payment_ledger(id) ON DELETE RESTRICT`. **Wajib terisi** jika `transaction_type IN ('REFUND', 'REVERSAL')` agar setiap pengembalian/pembatalan menunjuk transaksi asal yang sah. |
| `notes` | `TEXT NOT NULL DEFAULT ''` | Alasan transaksi (wajib non-kosong untuk `REFUND`, `REVERSAL`, dan `ADJUSTMENT_*`). |
| `created_at` | `TEXT` / `TIMESTAMPTZ` | Timestamp UTC pencatatan server. |
| `created_by` | `TEXT NOT NULL` | Identitas operator terautentikasi (`actor_id` / `'admin'`), tidak pernah dari klaim frontend. |
| `idempotency_key` | `TEXT NULL` | Unique partial index (`WHERE idempotency_key IS NOT NULL`) per `(order_id, idempotency_key)` untuk mencegah klik ganda / retry network menggandakan nominal kas. |
| `metadata_json` | `TEXT` / `JSONB` | Metadata tambahan ter-sanitasi (misal `{ source, channel, receiptRef }`). |

### Perlindungan Immutability & Referential Rules
1. Trigger `trg_payment_ledger_prevent_update` (`BEFORE UPDATE -> RAISE(ABORT)`).
2. Trigger `trg_payment_ledger_prevent_delete` (`BEFORE DELETE -> RAISE(ABORT)`).
3. `reference_transaction_id`:
   - Harus mengacu ke transaksi milik `order_id` yang **sama** dan bertipe kredit/masuk (`PAYMENT`, `DOWN_PAYMENT`, `ADDITIONAL_PAYMENT`, `ADJUSTMENT_PLUS`).
   - Total akumulasi `REFUND` + `REVERSAL` terhadap suatu `reference_transaction_id` **tidak boleh melebihi** nominal transaksi asalnya (divalidasi dalam transaksi `BEGIN IMMEDIATE`).

---

## 3. Aturan Transaksi, Kalkulasi & Rekonsiliasi Saldo

- **Kalkulasi Saldo Masuk Bersih (`netPaid`):**
  $$\text{netPaid}(order) = \sum \text{amount}_{\text{masuk}} - \sum \text{amount}_{\text{keluar}}$$
  dengan kategori masuk = `{PAYMENT, DOWN_PAYMENT, ADDITIONAL_PAYMENT, ADJUSTMENT_PLUS}` dan kategori keluar = `{REFUND, REVERSAL, ADJUSTMENT_MINUS}`.
- **Penentuan Status Pembayaran oleh Backend (Frontend dilarang menentukan sendiri):**
  - Jika `netPaid <= 0` (ditolak jika `< 0`): `payment_status = 'Belum Bayar'`, `paid_amount = 0`.
  - Jika `0 < netPaid < total_price`: `payment_status = 'DP'`, `paid_amount = netPaid`.
  - Jika `netPaid === total_price`: `payment_status = 'Lunas'`, `paid_amount = total_price`.
  - Jika penambahan uang membuat `netPaid > total_price`: ditolak secara transaksional (`409`), kecuali bila di masa depan pemilik menyetujui kebijakan *overpayment/credit balance*.
- **Sinkronisasi Atomik (1 Transaksi):**
  1. Validasi `order_id`, status order, `idempotency_key`, tipe transaksi, dan `reference_transaction_id`.
  2. `INSERT INTO payment_ledger (...)`.
  3. Hitung ulang agregat `netPaid` langsung dari `payment_ledger`.
  4. `UPDATE service_orders SET paid_amount = ?, payment_status = ?, payment_method = ?, updated_at = ? WHERE id = ?`.
  5. `INSERT INTO audit_events (...)` berisi `transactionReference`, `transactionType`, `amount`, dan `netPaid`.
  6. `COMMIT`.

---

<a id="doc-24-docs-phase-3-phase-3-baseline-audit-md"></a>
### [24] docs/phase-3/PHASE_3_BASELINE_AUDIT.md

**Original Path:** `docs/phase-3/PHASE_3_BASELINE_AUDIT.md`

# PHASE 3 BASELINE AUDIT — KITA SIAP BANTU

**Tanggal Audit:** 2026-12-05  
**Basis Verifikasi:** Pemeriksaan langsung source code aktual, uji coba database temporer terisolasi (`os.tmpdir()`), serta eksekusi ulang test, typecheck, build, dan audit dependensi.  
**Status Git Sandbox:** **BLOCKED** — Direktori `.git` tidak tersedia di `/app/applet` (`fatal: not a git repository`).  
**Status Database Preview (`/app/applet/3000/`):** **UTUH & TIDAK TERSENTUH**.

---

## 1. Hasil Eksekusi Pengujian & Verifikasi Baseline Aktual

| Pemeriksaan | Perintah / Metode | Hasil Aktual | Status |
| :--- | :--- | :--- | :---: |
| **Automated Test Suite** | `npm test` (`vitest run`) | **13/13 files, 40/40 tests PASSED** (Node & JSDOM) | **VERIFIED** |
| **TypeScript Check** | `npm run lint` (`tsc --noEmit`) | **0 errors** | **VERIFIED** |
| **Frontend Build** | `npm run build` (`vite build`) | **Build succeeded** (`admin.html`, `tech.html`, `index.html`, 2.105 modul) | **VERIFIED** |
| **Dependency Audit** | `bun audit` | **0 vulnerabilities found** (305 packages) | **VERIFIED** |
| **Migration 008 (Fresh DB & v007 Upgrade)** | Skrip verifikasi temporer terisolasi | Fresh DB & DB v007->v008 sama-sama menghasilkan 8 migrasi dan 4 trigger aktif | **VERIFIED** |
| **Audit Trigger Pasca-Restore** | `importBackupTx()` -> `UPDATE audit_events` | Trigger `trg_audit_events_prevent_update` tetap menolak (`DB-03`) setelah restore | **VERIFIED** |
| **Backup Terenkripsi (`.json.enc`)** | `encryptBackupText()` & `decryptBackupText()` | Round-trip dekripsi AES-256-GCM sukses; ciphertext tanpa plaintext PII/token | **VERIFIED** |
| **Snapshot Pra-Restore SQLite** | `createPreRestoreSnapshot()` | File `ksb-pre-restore-*.sqlite` berizin `0o600`, namun header biner masih `SQLite format 3` (**plaintext SQLite di disk**, belum dienkripsi app-level) | **PARTIALLY VERIFIED** |

---

## 2. Verifikasi Status Temuan Phase 2B dari Source Code Aktual

| ID | Klaim Phase 2B | Hasil Audit Source Code Aktual | Status Aktual |
| :--- | :--- | :--- | :---: |
| **`DB-03`** | Audit immutability `VERIFIED` | Trigger `BEFORE UPDATE` & `BEFORE DELETE` aktif di `server/db/database.ts:527-601`, diuji di `tests/db/immutabilityAndBackupSecurity.test.ts` (tetap bertahan pasca restore). Retensi arsip/cleanup `sheets_sync_queue` `'synced'` belum dibuat. | **VERIFIED** *(trigger)* |
| **`GAP-07`** | Graceful shutdown `VERIFIED` | `server.ts:1661-1695` memanggil `stopDailyBackupScheduler()`, `stopSheetsMirrorWorker()`, `server.close()`, `server.closeIdleConnections?.()`, `closeDb()`. Diuji lewat proses child terpisah di `tests/integration/gracefulShutdown.test.ts` (`SIGTERM` & `SIGINT`). | **VERIFIED** |
| **`SEC-08`** | OAuth scope `VERIFIED` | `src/lib/googleAuth.ts:10-18` memakai `openid`, `email`, `profile`, `drive.metadata.readonly`, `spreadsheets`. | **VERIFIED** |
| **`SEC-10`** | Backup encryption `PARTIALLY VERIFIED` | `server/db/backup.ts` mengenkripsi `.json.enc` dengan AES-256-GCM bila `KSB_BACKUP_ENCRYPTION_KEY` diisi. **Celah aktual:** (1) snapshot `.sqlite` pra-restore tetap plaintext di disk (`0o600`), (2) jika env key kosong, daily backup fallback ke JSON plaintext, (3) belum ada key rotation / KMS. | **PARTIALLY VERIFIED** |
| **`DB-04`** | Payment/order integrity `PARTIALLY VERIFIED` | Trigger `service_orders` (`WHEN NEW.is_test = 0`) + guard `createOrder` aktif, namun belum memiliki tabel `payment_ledger` append-only maupun `CHECK` constraint tabel langsung pada `service_orders`. | **PARTIALLY VERIFIED** |
| **`GAP-06`** | Off-site backup `BLOCKED` | Tidak ada integrasi GCS/S3/KMS karena kredensial cloud & bucket belum tersedia. | **BLOCKED** |
| **`GAP-10`** | Multi-operator RBAC `DEFERRED` | `server/auth.ts` masih menggunakan satu passcode admin bersama (`actor = 'admin'`). | **DEFERRED** |
| **`SEC-11` / `GAP-09`** | Object storage foto `DEFERRED` | Foto before/after teknisi masih disimpan sebagai Data URL Base64 JSON di `service_orders` (limit Express `3mb`). | **DEFERRED** |
| **`SYS-03`** | Server compilation `DEFERRED` | `package.json:8` memakai `"start": "node server.ts"` (mengandalkan type-stripping eksperimental Node 22 / belum kompilasi `dist-server/`). | **DEFERRED** |
| **`DB-09`** | Invoice sequence `DEFERRED` | `server/db/repository.ts` `generateNextInvoiceTx()` masih memindai `LIKE 'KSB-YYMMDD-%'` dan menghitung max suffix di JavaScript. | **DEFERRED** |

---

## 3. Risiko Baru & Ketidaksesuaian Dokumentasi vs Source Code

1. **Snapshot SQLite Pra-Restore Tidak Terenkripsi (`SEC-10`):** Meski daily backup sudah mendukung `.json.enc`, file snapshot biner `ksb-pre-restore-*.sqlite` menyimpan seluruh tabel SQLite termasuk hash passcode admin (`app_settings`), `admin_sessions`, dan ciphertext `technician_tokens` tanpa enkripsi envelope. Perlu opsi enkripsi arsip snapshot (`.sqlite.enc`) atau kebijakan volume terenkripsi OS + KMS di produksi.
2. **Engine Migrasi Belum Memiliki Checksum & Guard Re-Run (`schema_migrations`):** Tabel `schema_migrations` di `server/db/database.ts:574-620` hanya mencatat `version`, `description`, `applied_at`, `rollback_sql`. Belum ada `checksum` (`SHA-256` dari SQL migrasi) untuk mendeteksi perubahan skrip yang sudah pernah diterapkan.
3. **Pencabutan `Package.json` `"start": "node server.ts"` vs `SYS-03`:** `server.ts` mengimpor modul `.ts` dengan ekstensi eksplisit; di Node 22.23 masih muncul *ExperimentalWarning* (`node:sqlite` dan type stripping) dan `tsconfig.json` belum mengompilasi server ke JavaScript produksi (`dist-server/`).
4. **Ketidaksesuaian Konsep Keuangan di ADIS (`server/db/adisValidator.ts`):** Saat ini laporan ADIS menggabungkan konsep "Total Pendapatan Selesai" (`SUM(total_price) WHERE status = 'Selesai'`) dan tidak memisahkan secara tegas antara **pendapatan transaksi (recognized revenue)**, **uang diterima kas nyata (cash collected / ledger)**, **uang muka (DP)**, **piutang (receivable)**, dan **refund**.
5. **`STANDARD_BOOKING_SLOTS` UI vs Backend (`PublicPortalView.tsx`):** `PublicPortalView.tsx` masih merender `<input type="time">` yang bisa diketik manual dan `<input type="date">` tanpa atribut `max` 180 hari (validasi backend menolak, namun UI perlu diselaraskan setelah konfirmasi pemilik).

---

## 4. Daftar Pekerjaan yang Membutuhkan Persetujuan Pemilik (`OWNER DECISION REQUIRED`)

1. Batas maksimal pemesanan online (tetap **180 hari** atau diubah, plus pengetatan UI).
2. Jam operasional resmi & daftar slot jam (`08:00–16:00` vs slot sore `17:00–19:00`).
3. Kebijakan kapasitas slot publik (global total teknisi aktif vs spesialisasi kategori & waktu tempuh).
4. Aturan pembatalan order berstatus `DP` atau `Lunas` beserta prosedur resmi **refund** dan pembatalan transaksi.
5. Format nomor invoice (`KSB-YYMMDD-XXX` vs penomoran lain / reset tahunan).
6. Matriks role & hak akses operator (`Owner`, `Administrator`, `Finance`, `Customer Service`, `Operations`, `Technician`).
7. Kebijakan retensi `audit_events`, retensi backup, serta retensi foto dokumentasi pekerjaan.

---

## 5. Kesimpulan Tahap 0

Baseline Phase 2B **SAH untuk dilanjutkan secara bertahap ke Phase 3** (`13/13` test file, `40/40` test lulus, `0` error TypeScript, build sukses, `0` CVE), dengan catatan tidak ada migrasi atau perubahan skema yang dijalankan terhadap `/app/applet/3000/`.

---

<a id="doc-25-docs-phase-3-phase-3-final-report-md"></a>
### [25] docs/phase-3/PHASE_3_FINAL_REPORT.md

**Original Path:** `docs/phase-3/PHASE_3_FINAL_REPORT.md`

# PHASE 3 FINAL REPORT
## KITA SIAP BANTU — Database Evolution, Infrastructure & Go-Live Readiness

**Tanggal Laporan:** 2026-12-05  
**Repository Target:** `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`  
**Direktori Kerja:** `/app/applet`  
**Status Keseluruhan:** **`READY WITH CONDITIONS` (untuk Fase 4 Infrastructure & Owner Approval) / `NOT READY FOR PRODUCTION`**

---

## 1. Executive Summary

Phase 3 merancang arsitektur evolusi database menuju Cloud SQL PostgreSQL, mengimplementasikan mesin migrasi berchecksum SHA-256 yang hanya dijalankan pada database uji terisolasi, membangun ledger pembayaran append-only (`payment_ledger`), urutan nomor invoice atomik (`invoice_sequences`), abstraksi object storage tervalidasi magic-bytes (`StorageProvider`), kebijakan otorisasi RBAC multi-operator (`rbacPolicy.ts`), pipeline kompilasi server backend JavaScript (`dist-server/server.mjs`), serta daftar keputusan bisnis yang harus disahkan pemilik usaha sebelum Phase 4 & Go-Live.

Seluruh implementasi baru telah diverifikasi melalui build pipeline, TypeScript typecheck, `bun audit`, dan **18 test files / 57 automated tests passing**. Database preview `/app/applet/3000/` tetap tidak dimigrasi dan tidak dimodifikasi selama Phase 3.

---

## 2. Phase 2B Baseline Verification

Verifikasi ulang terhadap baseline di `docs/phase-3/PHASE_3_BASELINE_AUDIT.md` membuktikan:
- Baseline test awal (`13/13` file, `40/40` tests), `npm run lint` (`0` errors), `npm run build`, dan `bun audit` (`0` vulnerabilities / 305 packages) lulus.
- Migration `008` pada `server/db/database.ts` bekerja bersih baik dari instalasi baru maupun upgrade v007, serta trigger immutability `audit_events` tetap aktif sesudah `importBackupTx()`.
- **Celah baseline yang teridentifikasi secara faktual pada Tahap 0:**
  1. Direktori `.git` tidak tersedia di `/app/applet` (`fatal: not a git repository`).
  2. Snapshot pra-restore `createPreRestoreSnapshot()` menulis `.sqlite` tanpa enkripsi di disk lokal (`0o600`).
  3. Tabel `schema_migrations` di `database.ts` belum menyimpan SHA-256 checksum.
  4. `package.json` sebelumnya belum memiliki skrip kompilasi backend JS (`server.ts` -> `dist-server/server.mjs`).

---

## 3. Repository & Git Branch Verification

- **Status:** **`BLOCKED`**
- **Fakta Terukur:** Perintah `git status` di `/app/applet` mengembalikan `fatal: not a git repository (or any of the parent directories): .git`. Oleh karena itu, pembuatan branch `phase-3-database-and-infrastructure` tidak dapat dieksekusi dari environment preview ini dan harus disinkronkan secara eksternal ke repository GitHub.

---

## 4. Database Architecture Assessment

- Terdokumentasi lengkap pada `/docs/phase-3/DATABASE_ARCHITECTURE.md` dan `/docs/phase-3/SQLITE_POSTGRES_MAPPING.md`.
- Menyelidiki seluruh 12 tabel aktif di `server/db/database.ts` beserta kolom JSON teks (`specialty_category_ids`, `before_photos_json`, `after_photos_json`, `payload_json`), foreign keys (`ON DELETE RESTRICT`/`SET NULL`/`CASCADE`), indeks unik parsial, dan memisahkan secara tegas 9 metrik keuangan/operasional (Pendapatan Kotor Order, Laba Kotor Layanan, Estimasi Laba Bersih Usaha, Kas Masuk Bruto, Total Refund/Reversal, Kas Bersih Terkumpul, Piutang Outstanding, Kewajiban Fee Teknisi, Biaya Operasional Langsung) agar `adisValidator.ts` tidak mencampur laba usaha dengan mutasi kas/refund pada evolusi berikutnya.

---

## 5. Payment Ledger Design & Implementation

- **Desain:** `/docs/phase-3/PAYMENT_LEDGER_DESIGN.md` & `/docs/phase-3/ORDER_PAYMENT_INTEGRITY.md`.
- **Implementasi:** Migrasi disposable `011_payment_ledger_append_only` (`/server/db/migrations/phase3SqliteMigrations.ts`) + logika transaksi `/server/db/phase3LedgerAndInvoice.ts` (`recordLedgerTransactionTx`, `getLedgerNetForOrder`).
- **Fitur Terverifikasi:**
  - Append-only 100% (trigger SQLite `trg_payment_ledger_prevent_update` & `trg_payment_ledger_prevent_delete` memblokir `UPDATE` dan `DELETE`).
  - Mendukung 7 tipe transaksi (`PAYMENT`, `DOWN_PAYMENT`, `ADDITIONAL_PAYMENT`, `REFUND`, `REVERSAL`, `ADJUSTMENT_PLUS`, `ADJUSTMENT_MINUS`).
  - Backfill otomatis saldo pembukaan dari `service_orders` saat migrasi `011`.
  - Refund/Reversal wajib mencantumkan `referenceTransactionId` & catatan minimal 3 karakter, serta menolak akumulasi refund melebihi nilai transaksi asal, overpayment, saldo negatif, dan mutasi pada order berstatus `Dibatalkan`.
  - Idempotency key per `(order_id, idempotency_key)` mencegah pencatatan ganda.
- **Status:** **`VERIFIED`** (teruji di `tests/db/phase3MigrationAndLedger.test.ts` pada DB uji terisolasi; belum diaktifkan ke database live preview).

---

## 6. Invoice Sequence Design & Concurrency Fix

- **Desain:** `/docs/phase-3/INVOICE_SEQUENCE_DESIGN.md`.
- **Implementasi:** Migrasi `012_invoice_sequences` + `allocateNextInvoiceSequenceTx()` di `/server/db/phase3LedgerAndInvoice.ts`.
- **Solusi:** Mengganti pola `SELECT MAX + 1` dengan upsert atomik `INSERT INTO invoice_sequences ... ON CONFLICT(date_key) DO UPDATE SET last_seq = last_seq + 1 RETURNING last_seq`, mem-backfill `MAX` nomor urut harian eksisting (`KSB-YYMMDD-XXX`), dan mendukung rollover tanggal independen.
- **Status:** **`VERIFIED`** (pada DB uji terisolasi via `tests/db/phase3MigrationAndLedger.test.ts`).

---

## 7. Database Migration Engine & Disposable Tests

- **Implementasi:** `/server/db/migrationEngine.ts` + `/server/db/migrations/phase3SqliteMigrations.ts` (`009`–`012`) + `/docs/phase-3/SCHEMA_MIGRATION_PLAN.md`.
- **Kontrol Keamanan & Reliabilitas:**
  - Hard guard `assertNotActiveLivePreviewDb()` memblokir eksekusi migrasi Phase 3 terhadap direktori `/app/applet/3000/`.
  - SHA-256 checksum per migrasi (`checksumSource`) mendeteksi modifikasi skrip migrasi secara paksa (`Checksum mismatch`).
  - Penolakan migrasi out-of-order, verifikasi `precondition` & `postcondition`, `PRAGMA foreign_key_check`, `PRAGMA integrity_check`, dan rollback aman berurutan dari versi terbaru saja (`rollbackMigrationStep`).
- **Status:** **`VERIFIED`** (`tests/db/phase3MigrationAndLedger.test.ts`).

---

## 8. PostgreSQL Target Schema & Migration Readiness

- **Target DDL:** `/server/db/migrations/postgresTargetSchema.ts` (Cloud SQL PostgreSQL 16 — `NUMERIC(14,0)` untuk seluruh uang IDR, `TIMESTAMPTZ`, `DATE`, `BOOLEAN`, `JSONB`, `BIGINT GENERATED ALWAYS AS IDENTITY`, `GREATEST()`, serta trigger PL/pgSQL `prevent_append_only_mutation()` untuk `audit_events` dan `payment_ledger`).
- **Rencana ETL & Rekonsiliasi:** `/docs/phase-3/POSTGRESQL_MIGRATION_READINESS.md` (14 langkah ETL + gate rollback) & `/docs/phase-3/DATA_RECONCILIATION_PLAN.md` + `runPhase3Reconciliation()` (12 metrik wajib: PK/FK, nilai order, gross inflow, refund, net cash, piutang, orphan check, mismatch ledger, dan duplikat invoice).
- **Status:** **`VERIFIED` (desain, DDL statis & fungsi rekonsiliasi) / `BLOCKED` (live cutover Cloud SQL menunggu provisioning GCP)**.

---

## 9. File Storage & Upload Security

- **Implementasi:** `/server/storage/storageProvider.ts` (`StorageProvider`, `LocalStorageProvider`, `GoogleCloudStorageProvider`, `validateMediaUpload`, `storeValidatedOrderMedia`, `cleanupOrphanedMediaFiles`).
- **Dokumentasi:** `/docs/phase-3/FILE_STORAGE_ARCHITECTURE.md` & `/docs/phase-3/UPLOAD_SECURITY_SPECIFICATION.md`.
- **Kontrol Terverifikasi (`tests/storage/storageProvider.test.ts`):**
  - Penegakan aktor (`admin` / `technician` sesuai `assignedOrderId`).
  - Batas ukuran 2 MB, allowlist MIME (`image/jpeg`, `image/png`, `image/webp`) + kecocokan ekstensi + verifikasi magic bytes biner + pemblokiran payload SVG/HTML/PHP/script.
  - Penamaan key server-side UUID non-tebak (`orders/{orderId}/{bucket}/{uuid}.{ext}`), confinement path traversal, permission `0o600`, kompensasi hapus jika insert DB gagal, dan pembersihan file yatim.
- **Status:** `LocalStorageProvider` & validator **`VERIFIED`**; `GoogleCloudStorageProvider` **`BLOCKED`** (bucket & kredensial GCS belum ada); peralihan endpoint upload biner di UI aktif **`DEFERRED`** ke Phase 4.

---

## 10. Backup & Disaster Recovery

- **Implementasi:** `/server/db/backup.ts` (`verifyEncryptedBackupArtifact`, `uploadDailyBackupOffSite`) + `/docs/phase-3/BACKUP_DISASTER_RECOVERY_PLAN.md` + `/docs/phase-3/BACKUP_RESTORE_TEST_REPORT.md`.
- **Hasil Uji (`tests/db/backupRecoveryPhase3.test.ts`):** Enkripsi AES-256-GCM `.json.enc`, bebas `techPortalToken`, penolakan kunci salah & auth tag korup, pre-restore snapshot SQLite `0o600` yang lolos `PRAGMA integrity_check`, dan rollback atomik saat transaksi restore gagal.
- **Status:** Local encrypted backup & atomic restore **`VERIFIED`**; Off-site Cloud Storage + KMS (`GAP-06`) **`BLOCKED`** (gagal aman dengan `UnconfiguredOffSiteBackupError` tanpa kredensial fiktif).

---

## 11. RBAC Multi-Operator Design & Policy

- **Implementasi:** `/server/security/rbacPolicy.ts` (`CANDIDATE_ROLE_PERMISSIONS`, `assertAuthorized`, `assertRoleAssignmentAllowed`, `isOperatorSessionValid`, `buildRbacAuditEvent`).
- **Dokumentasi:** `/docs/phase-3/RBAC_ARCHITECTURE.md` & `/docs/phase-3/RBAC_PERMISSION_MATRIX.md`.
- **Status:** **`OWNER DECISION REQUIRED` (`tests/security/rbacPolicy.test.ts` `VERIFIED` secara unit/policy)** — Sengaja tidak dipasang ke rute aktif `/server.ts` sebelum pemilik usaha menyetujui struktur 6 role & 15 permission.

---

## 12. Production Server Build Verification (`SYS-03`)

- **Implementasi:** `/scripts/build-server.mjs`, pembaruan `/package.json` (`build`, `build:server`, `start:prod`, `clean`) & `/tsconfig.json`.
- **Dokumentasi:** `/docs/phase-3/PRODUCTION_BUILD_ARCHITECTURE.md` & `/docs/phase-3/BUILD_VERIFICATION_REPORT.md`.
- **Bukti Runtime (`tests/integration/productionBuildSmoke.test.ts`):** `npm run build` mengompilasi `dist/` (`vite build`) dan `/dist-server/server.mjs` (`258.6 KB` via `esbuild`). Menjalankan `node dist-server/server.mjs` langsung (tanpa `tsx`) terbukti gagal cepat bila `KSB_SESSION_SECRET` hilang di mode produksi, melayani `GET /api/health` & `GET /api/ready` (`200`), memblokir `/admin.html` (`404`), dan berhenti bersih pada `SIGTERM` (`exit 0`).
- **Status:** **`VERIFIED`**.

---

## 13. Cloud Infrastructure Architecture

- Terdokumentasi di `/docs/phase-3/CLOUD_INFRASTRUCTURE_ARCHITECTURE.md` & `/docs/phase-3/PRODUCTION_ENVIRONMENT_SPEC.md`.
- Mencakup topologi Cloud Run + Cloud SQL PostgreSQL 16 + Cloud Storage + Secret Manager + Cloud Logging + catatan Redis/Memorystore bila scaling > 1 instance, serta peringatan keras terhadap penggunaan SQLite di container ephemeral atau GCS FUSE.
- **Status:** **`SPECIFICATION COMPLETE — CLOUD PROVISIONING BLOCKED`**.

---

## 14. Test Suite, Lint, Build, & Security Audit Summary

Seluruh pemeriksaan dijalankan setelah perubahan kode terakhir:
- `npm run build` (`vite build && npm run build:server`): **PASS (`exit 0`, `dist/` + `dist-server/server.mjs`)**.
- `npm test` (`vitest run`): **PASS (`18/18` test files, `57/57` tests)** — mencakup 40 test Phase 2A/2B dan 17 test baru Phase 3 di 5 file uji baru.
- `npm run lint` (`tsc --noEmit`): **PASS (`exit 0`, 0 errors)**.
- `bun audit`: **PASS (`0` vulnerabilities across 305 packages)**.
- Verifikasi direktori preview aktif `/app/applet/3000/`: **TIDAK TERMODIFIKASI** (hanya diinspeksi read-only).

---

## 15. Owner Decisions Required (12 Item Bisnis)

Seluruh 12 item terdokumentasi rinci di `/docs/phase-3/OWNER_DECISIONS_REQUIRED.md`:
1. Batas hari booking ke depan (saat ini hardcoded `180` hari).
2. Jam operasional layanan (saat ini slot `08:00`–`16:00` WIB tanpa `12:00`).
3. Metode pembatasan kapasitas & slot booking harian.
4. Kapasitas global (`tecnicians WHERE is_active = 1`) vs filter spesialisasi kategori & waktu tempuh.
5. Kebijakan pembatalan order berstatus `DP`.
6. Kebijakan pembatalan order berstatus `Lunas`.
7. Mekanisme, batas nominal, dan role penyetuju refund.
8. Evaluasi format nomor invoice `KSB-YYMMDD-XXX` jangka panjang.
9. Persetujuan struktur role & permission matrix RBAC multi-operator.
10. Kebijakan retensi `audit_events`.
11. Kebijakan retensi backup harian & pembersihan pre-restore snapshot.
12. Kebijakan retensi foto lapangan & dokumen (`order_media`).

---

## 16. Remaining Risks & Mitigations

| ID | Risiko | Dampak | Mitigasi Phase 3 | Syarat Penutupan (Phase 4) |
|---|---|---|---|---|
| `GAP-06` | Belum ada off-site backup & KMS cloud | Risiko kehilangan data jika host rusak total | `uploadDailyBackupOffSite()` fail-closed + ekspor terenkripsi manual `.json.enc` | Provisioning bucket GCS + KMS + Cloud SQL PITR |
| `DB-05` | Snapshot pra-restore `.sqlite` di disk tidak terenkripsi di layer file | Risiko bila akses OS host bocor | Disimpan di direktori `0o700`, file `0o600` | Disk encryption Cloud / cleanup otomatis snapshot tua |
| `GAP-10` | Auth admin aktif masih 1 passcode bersama | Tidak ada akuntabilitas per individu staf | Modul kebijakan `rbacPolicy.ts` & matrix siap diuji | Persetujuan pemilik atas 6 role -> aktivasi `operator_users` |
| `GAP-09` | Portal aktif masih mengirim/menyimpan foto Base64 di DB | Pembengkakan ukuran baris SQLite/JSON backup | `StorageProvider` + `order_media` teruji | Provisioning bucket media GCS + migrasi endpoint upload |
| `INFRA-01` | Rate limiter masih in-memory per proses | Tidak sinkron jika Cloud Run menjalankan > 1 instance | Terbatas aman pada single-instance | Gunakan Redis/Memorystore saat autoscaling multi-instance |

---

## 17. Blocked Items (Tanpa Kredensial / Infrastruktur Cloud)

1. Pembuatan/push branch Git `phase-3-database-and-infrastructure` (tidak ada `.git` di `/app/applet`).
2. Provisioning Cloud SQL PostgreSQL, Cloud Storage buckets (`KSB_GCS_MEDIA_BUCKET`, `KSB_OFFSITE_BACKUP_BUCKET`), Cloud KMS (`KSB_BACKUP_KMS_KEY`), Secret Manager, dan Cloud Run.
3. Eksekusi ETL cutover SQLite -> PostgreSQL pada data live.

---

## 18. Roadmap Menuju Phase 4 & Go-Live

1. **Owner Sign-Off:** Pemilik usaha meninjau dan memutuskan 12 poin di `/docs/phase-3/OWNER_DECISIONS_REQUIRED.md` (termasuk RBAC matrix).
2. **Git Sync:** Sinkronkan seluruh perubahan `/app/applet` ke repository GitHub pada branch yang disepakati.
3. **GCP Provisioning:** Siapkan project GCP, Cloud SQL PostgreSQL 16, 2 private GCS buckets, Secret Manager, dan Cloud Run (dengan IAM least-privilege).
4. **Phase 4 Code Cutover:** Terapkan driver PostgreSQL + jalankan DDL `postgresTargetSchema.ts`, aktifkan upload biner GCS + signed URL, aktifkan tabel `operator_users` & RBAC sesuai keputusan pemilik, bersihkan data dummy preview, lalu eksekusi pipeline ETL 14 langkah + uji rekonsiliasi 12 metrik (`ok === true`) sebelum Go-Live.

---

## 19. Daftar Artefak Phase 3 (`/docs/phase-3/` & Kode Baru)

**Dokumentasi (`/docs/phase-3/`):**
- `PHASE_3_BASELINE_AUDIT.md`, `DATABASE_ARCHITECTURE.md`, `SQLITE_POSTGRES_MAPPING.md`, `SCHEMA_MIGRATION_PLAN.md`, `PAYMENT_LEDGER_DESIGN.md`, `ORDER_PAYMENT_INTEGRITY.md`, `INVOICE_SEQUENCE_DESIGN.md`, `POSTGRESQL_MIGRATION_READINESS.md`, `DATA_RECONCILIATION_PLAN.md`, `FILE_STORAGE_ARCHITECTURE.md`, `UPLOAD_SECURITY_SPECIFICATION.md`, `BACKUP_DISASTER_RECOVERY_PLAN.md`, `BACKUP_RESTORE_TEST_REPORT.md`, `RBAC_ARCHITECTURE.md`, `RBAC_PERMISSION_MATRIX.md`, `PRODUCTION_BUILD_ARCHITECTURE.md`, `BUILD_VERIFICATION_REPORT.md`, `CLOUD_INFRASTRUCTURE_ARCHITECTURE.md`, `PRODUCTION_ENVIRONMENT_SPEC.md`, `OWNER_DECISIONS_REQUIRED.md`, `PHASE_3_FINAL_REPORT.md`.

**Kode & Script Baru / Diperbarui:**
- `/server/db/migrationEngine.ts`
- `/server/db/migrations/phase3SqliteMigrations.ts`
- `/server/db/migrations/postgresTargetSchema.ts`
- `/server/db/phase3LedgerAndInvoice.ts`
- `/server/storage/storageProvider.ts`
- `/server/security/rbacPolicy.ts`
- `/server/db/backup.ts` (ditambahkan `verifyEncryptedBackupArtifact` & `uploadDailyBackupOffSite`)
- `/scripts/build-server.mjs`, `/package.json`, `/tsconfig.json`
- `/tests/db/phase3MigrationAndLedger.test.ts`, `/tests/storage/storageProvider.test.ts`, `/tests/security/rbacPolicy.test.ts`, `/tests/db/backupRecoveryPhase3.test.ts`, `/tests/integration/productionBuildSmoke.test.ts`

---

## 20. Final Verdict

- **Kesiapan Memasuki Phase 4 (Cloud Provisioning, Owner Policy Approval & Cutover Engineering):** **`READY WITH CONDITIONS`**
- **Kesiapan Menerima Data Pelanggan Asli / Production Go-Live Saat Ini:** **`NOT READY`** (menunggu provisioning Cloud SQL/GCS/Secret Manager, pengesahan 12 keputusan pemilik, aktivasi RBAC, dan pembersihan data dummy).

---

<a id="doc-26-docs-phase-3-postgresql-migration-readiness-md"></a>
### [26] docs/phase-3/POSTGRESQL_MIGRATION_READINESS.md

**Original Path:** `docs/phase-3/POSTGRESQL_MIGRATION_READINESS.md`

# POSTGRESQL MIGRATION READINESS PLAN
## KITA SIAP BANTU — Phase 3 Architecture & Phase 4 Cutover Blueprint

**Status:** `DESIGN & DISPOSABLE VERIFICATION READY — LIVE CUTOVER BLOCKED`  
**Target:** Migrasi terkontrol dari SQLite (`node:sqlite`, `3000/ksb_ops.sqlite` pada environment target nantinya) ke Cloud SQL PostgreSQL 16 (Phase 4).  
**Peringatan Keras:** Migrasi live ke Cloud SQL **BELUM** dijalankan dan berstatus **BLOCKED** karena instance Cloud SQL, kredensial database, Secret Manager, dan persetujuan cutover pemilik belum tersedia.

---

## 1. Prinsip Dasar Migrasi Data

1. **Zero Data Loss & Zero Silent Corruption:** Tidak ada pemotongan data finansial, tanggal, atau relasi secara diam-diam.
2. **Freeze Window:** Penulisan ke SQLite dihentikan (`maintenance mode` / scale-to-zero sementara atau read-only guard) sebelum extract final dimulai.
3. **Deterministic Extract & Idempotent Load:** Setiap batch extract memiliki manifest checksum SHA-256 dan hasil rekonsiliasi 12 metrik wajib bernilai nol selisih sebelum aplikasi beralih ke PostgreSQL.
4. **Never Trust Row Count Alone:** Validasi wajib memeriksa jumlah baris, keutuhan PK/FK, jumlah total nominal IDR (`NUMERIC(14,0)`), tidak ada invoice ganda, dan tidak ada selisih `service_orders.paid_amount` vs `payment_ledger`.

---

## 2. Pipeline ETL 14-Langkah (Phase 4 Execution Blueprint)

| Langkah | Nama Tahap | Detail Eksekusi & Gate |
|---|---|---|
| 1 | **Schema Mapping** | Jalankan DDL target `/server/db/migrations/postgresTargetSchema.ts` pada database PostgreSQL kosong. Verifikasi seluruh tabel, `CHECK` constraints, indeks unik, dan trigger PL/pgSQL `prevent_append_only_mutation()` aktif. |
| 2 | **Data Mapping** | Terapkan pemetaan tipe dari `/docs/phase-3/SQLITE_POSTGRES_MAPPING.md`: `INTEGER` uang -> `NUMERIC(14,0)`, `0/1` -> `BOOLEAN`, JSON TEXT -> `JSONB`, tanggal `YYYY-MM-DD` -> `DATE`, timestamp ISO -> `TIMESTAMPTZ`. |
| 3 | **Extract (Read-Only Snapshot)** | Ambil snapshot SQLite via `VACUUM INTO` atau koneksi read-only (`{ readOnly: true }`) saat write aktif sudah dihentikan. Hitung metrik baseline sumber menggunakan `runPhase3Reconciliation()`. |
| 4 | **Transform & Sanitization** | Validasi JSON (`specialty_category_ids`, `before_photos_json`, `after_photos_json`, `payload_json`, `metadata_json`) valid sebelum diubah ke `JSONB`; validasi seluruh enum & angka negatif/nol; verifikasi relasi FK tidak yatim. |
| 5 | **Load (Topological Dependency Order)** | Muat ke PostgreSQL dalam transaksi terurut berdasarkan graf FK: `(1) schema_migrations -> (2) system_settings -> (3) service_categories -> (4) tariff_specs & tariff_conditions -> (5) customers -> (6) technicians -> (7) invoice_sequences -> (8) service_orders -> (9) order_media -> (10) payment_ledger -> (11) audit_events -> (12) sheets_sync_queue -> (13) admin_auth & sessions (atau reset sesi paksa pasca-cutover)`. |
| 6 | **Foreign Key Validation** | Pastikan tidak ada pelanggaran `ON DELETE RESTRICT` / `SET NULL` dan tidak ada trigger append-only yang ter-bypass (catatan: insert awal diizinkan karena trigger hanya memblokir `UPDATE` dan `DELETE`). |
| 7 | **Row Count Comparison** | Bandingkan exact row count tiap tabel (pelanggan, order non-test, invoice unik, transaksi ledger, event audit, media, teknisi, kategori tarif) antara sumber SQLite dan target PostgreSQL. |
| 8 | **Financial Reconciliation** | Bandingkan 5 angka finansial utama (total nilai order aktif, gross inflow ledger, total refund/reversal, net cash collected, total piutang outstanding) hingga selisih = **Rp 0**. |
| 9 | **Referential Integrity Verification** | Pastikan `orphan_order_customers = 0`, `orphan_ledger_orders = 0`, dan `order_ledger_mismatches = 0` di PostgreSQL. |
| 10 | **Duplicate Detection** | Pastikan `duplicate_invoices = 0`, `tracking_code` unik, `normalized_phone` pelanggan unik, dan `transaction_reference` di `payment_ledger` unik. |
| 11 | **Missing Record Detection** | Bandingkan daftar himpunan `id` primary key antara extract SQLite dan tabel target PostgreSQL; selisih himpunan (`EXCEPT`) wajib kosong pada kedua arah. |
| 12 | **Timestamp & Timezone Validation** | Verifikasi seluruh `created_at`, `updated_at`, `event_at` terkonversi valid menjadi `TIMESTAMPTZ` UTC tanpa geser tanggal `service_date` (`Asia/Jakarta` `DATE`). |
| 13 | **Post-Migration Application Smoke Test** | Jalankan instance backend uji mengarah ke PostgreSQL target: uji `/api/health`, `/api/ready`, `GET /api/public/services`, pembuatan order uji sementara, pelacakan, dan login admin. |
| 14 | **Rollback Gate (If Any Mismatch)** | Jika langkah 6–13 gagal satu poin pun: **BATALKAN CUTOVER**, pertahankan traffic tetap/kembali ke SQLite snapshot awal, arsipkan log ketidaksesuaian, dan jangan hapus database SQLite sumber. |

---

## 3. Urutan Pengisian & Penyesuaian Identity / Sequence

- Pada tabel `audit_events` yang menggunakan `BIGINT GENERATED ALWAYS AS IDENTITY`, impor eksplisit `id` lama harus menggunakan `OVERRIDING SYSTEM VALUE`, diikuti sinkronisasi sequence:
  ```sql
  SELECT setval(pg_get_serial_sequence('audit_events', 'id'), COALESCE(MAX(id), 1)) FROM audit_events;
  ```
- Pada `invoice_sequences`, `last_seq` diimpor langsung lalu diverifikasi terhadap `MAX` nomor urut dari `service_orders.invoice_number` per `date_key`.

---

## 4. Syarat Pra-Cutover (Go / No-Go Gates)

1. Keputusan pemilik bisnis pada `/docs/phase-3/OWNER_DECISIONS_REQUIRED.md` sudah final (terutama format invoice, kebijakan refund/pembatalan, dan retensi data).
2. Data dummy pada database preview telah dibersihkan (start clean atau migrasi hanya master tarif + data valid).
3. Cloud SQL PostgreSQL, Cloud Storage (`order_media`), dan Secret Manager telah diprovisioning dengan akses IAM least-privilege.
4. Uji coba dry-run penuh ETL (langkah 1–14) lulus 100% pada data uji tanpa 1 rupiah pun selisih.

---

<a id="doc-27-docs-phase-3-production-build-architecture-md"></a>
### [27] docs/phase-3/PRODUCTION_BUILD_ARCHITECTURE.md

**Original Path:** `docs/phase-3/PRODUCTION_BUILD_ARCHITECTURE.md`

# PRODUCTION BUILD ARCHITECTURE
## KITA SIAP BANTU — `SYS-03` Server Build & Production Runtime

**File Implementasi:**
- `/scripts/build-server.mjs` (kompilasi `server.ts` -> `dist-server/server.mjs` menggunakan `esbuild`)
- `/package.json` (`build`, `build:server`, `start:prod`, `clean`)
- `/tsconfig.json` (`exclude: ["dist", "dist-server"]`)

**Status:** `VERIFIED` (terkompilasi menjadi JS murni dan diuji runtime langsung via `node dist-server/server.mjs` tanpa `tsx`).

---

## 1. Masalah Sebelumnya

Pada baseline Phase 2B:
- `"build": "vite build"` hanya mengompilasi bundle frontend (`dist/`), sementara server backend belum memiliki artefak JavaScript hasil kompilasi.
- `"start": "node server.ts"` mengandalkan type-stripping eksperimental Node atau membutuhkan `tsx` pada development (`"dev": "tsx server.ts"`).
- Environment container produksi (Cloud Run) membutuhkan artefak backend JavaScript deterministik (`dist-server/server.mjs`) dengan dependency eksternal terisolasi, tidak memuat devDependencies seperti `vite` saat runtime (`NODE_ENV=production`), dan gagal cepat (`fail-fast`) bila secret env wajib hilang.

---

## 2. Alur Kompilasi Produksi (`npm run build`)

1. **Frontend Build (`vite build`):**
   - Menghasilkan 3 entry HTML terisolasi: `dist/index.html` (Publik), `dist/admin.html` (Admin), dan `dist/tech.html` (Teknisi).
   - Aset statis disalin ke `dist/`.
2. **Backend Build (`npm run build:server` -> `node scripts/build-server.mjs`):**
   - Menggunakan `esbuild` dengan `entryPoints: ['server.ts']`, `platform: 'node'`, `target: 'node22'`, `format: 'esm'`, `bundle: true`, `packages: 'external'`, `sourcemap: true`.
   - Menghasilkan `/dist-server/server.mjs` (~258.6 KB) dan `/dist-server/server.mjs.map`.
3. **Isolasi Kode Dev vs Produksi:**
   - Pada `server.ts` baris 1622–1670: `await import('vite')` berada di dalam cabang `if (!IS_PROD)`. Ketika dijalankan via `NODE_ENV=production node dist-server/server.mjs`, Vite tidak pernah di-load; Express menyajikan aset statis dari `path.resolve(process.cwd(), 'dist')` serta memblokir akses langsung ke `/*.html` (`SYS-05`).
4. **Kompatibilitas Script `package.json`:**
   - `"dev": "tsx server.ts"` — mode development lokal dengan Vite middleware.
   - `"start:prod": "node dist-server/server.mjs"` — entrypoint produksi terkompilasi tanpa `tsx`.
   - `"start": "node server.ts"` — dipertahankan untuk kompatibilitas runtime container preview AI Studio.

---

## 3. Verifikasi Environment Fail-Fast & Health Probes

Saat `NODE_ENV=production node dist-server/server.mjs` dijalankan:
1. `validateAdminProductionStartup(true)` (`server/auth.ts`) langsung memeriksa keberadaan & kekuatan `KSB_SESSION_SECRET` (wajib terkonfigurasi dan bukan dev fallback). Jika hilang -> server menolak start (`exit code 1`) sebelum membuka port HTTP.
2. Probe Liveness (`GET /api/health`) mengembalikan `200 { ok: true }`.
3. Probe Readiness (`GET /api/ready`) memverifikasi koneksi database dan izin tulis direktori data sebelum container ditandai sehat.
4. Sinyal `SIGTERM`/`SIGINT` menghentikan scheduler backup, worker Google Sheets, koneksi idle HTTP, dan menutup database dengan bersih (`exit code 0`).

---

<a id="doc-28-docs-phase-3-production-environment-spec-md"></a>
### [28] docs/phase-3/PRODUCTION_ENVIRONMENT_SPEC.md

**Original Path:** `docs/phase-3/PRODUCTION_ENVIRONMENT_SPEC.md`

# PRODUCTION ENVIRONMENT SPECIFICATION
## KITA SIAP BANTU — Runtime Environment Contract & Least-Privilege IAM

**Status:** `SPECIFICATION READY — SECRET VALUES & CLOUD PROVISIONING BLOCKED`

---

## 1. Kontrak Variabel Lingkungan (Environment Variables)

| Variable | Wajib di Produksi | Sumber Disarankan (Phase 4) | Fungsi & Validasi Kode Aktual |
|---|---|---|---|
| `NODE_ENV` | Ya (`production`) | Cloud Run Env | Mengaktifkan mode static `dist/`, CSP ketat, masking error 500, dan fail-fast startup (`server.ts`). |
| `PORT` | Ya (`3000` atau `8080`) | Cloud Run Port | Port HTTP Express (`server.ts:93`). |
| `KSB_TRUST_PROXY` | Ya (`1`) | Cloud Run Env | Memastikan `req.ip` dan `x-forwarded-proto` dibaca aman dari 1 hop reverse proxy (`server/security/startupConfig.ts`). |
| `KSB_SESSION_SECRET` | **Wajib (>= 32 byte acak)** | Secret Manager | Kunci penandatangan HMAC cookie sesi admin (`validateAdminProductionStartup`). Missing -> proses crash saat startup. |
| `KSB_BACKUP_ENCRYPTION_KEY` | **Wajib (>= 16–32 char)** | Secret Manager | Mengaktifkan enkripsi AES-256-GCM `.json.enc` (`server/db/backup.ts`). |
| `KSB_ADMIN_BOOTSTRAP_TOKEN` | Opsional (saat setup awal) | Secret Manager | Melindungi `/api/admin/auth/setup` di produksi hingga admin pertama terdaftar. |
| `KSB_WEBHOOK_SECRET` | Ya (jika webhook aktif) | Secret Manager | Verifikasi constant-time header `x-ksb-webhook-secret`. |
| `KSB_SHEETS_SPREADSHEET_ID` | Opsional | Cloud Run Env / Secret | ID Google Spreadsheet tujuan mirror satu arah. |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Opsional | Secret Manager | Kredensial service account hanya untuk Google Sheets API scope minimal. |
| `KSB_GCS_MEDIA_BUCKET` | Wajib (Phase 4) | Cloud Run Env | Nama bucket privat untuk `GoogleCloudStorageProvider`. |
| `KSB_OFFSITE_BACKUP_BUCKET` | Wajib (Phase 4) | Cloud Run Env | Nama bucket privat untuk backup off-site (`GAP-06`). |
| `KSB_BACKUP_KMS_KEY` | Wajib (Phase 4) | Cloud Run Env | Resource ID Cloud KMS untuk enkripsi amplop backup off-site. |
| `DATABASE_URL` | Wajib (Phase 4 PostgreSQL) | Secret Manager | DSN Cloud SQL PostgreSQL via private IP atau Unix socket `/cloudsql/...`. |

---

## 2. IAM Service Account Least-Privilege (Cloud Run Runtime)

Service account runtime aplikasi **TIDAK BOLEH** memakai role `roles/editor` atau `roles/owner`. Role minimum yang diizinkan:
1. `roles/cloudsql.client` — hanya terhubung ke instance Cloud SQL target.
2. `roles/secretmanager.secretAccessor` — terbatas per-secret yang dipakai runtime (`--member` scoped per secret resource).
3. `roles/storage.objectAdmin` — terbatas hanya pada prefix/bucket `KSB_GCS_MEDIA_BUCKET`, dan `roles/storage.objectCreator` (tanpa delete langsung) pada bucket backup immutable `KSB_OFFSITE_BACKUP_BUCKET`.
4. `roles/logging.logWriter` & `roles/monitoring.metricWriter` — menulis log JSON & metrik kesehatan.

---

## 3. Catatan Rate Limiting & Cloud Run Scaling

- Selama backend masih menjalankan instance tunggal (`Cloud Run max-instances = 1`), `AuthLockoutLimiter` dan `SlidingWindowRateLimiter` in-memory berfungsi konsisten.
- Jika bisnis bertumbuh sehingga membutuhkan `max-instances > 1`, rate limiter & lockout **wajib** dipindahkan ke backend Redis (Memorystore) sebelum autoscaling horizontal diaktifkan, agar penyerang tidak bisa membagi percobaan brute-force ke beberapa instance.

---

<a id="doc-29-docs-phase-3-rbac-architecture-md"></a>
### [29] docs/phase-3/RBAC_ARCHITECTURE.md

**Original Path:** `docs/phase-3/RBAC_ARCHITECTURE.md`

# RBAC ARCHITECTURE (MULTI-OPERATOR ACCESS CONTROL)
## KITA SIAP BANTU — `GAP-10` Phase 3 Architecture

**Implementasi Modul Policy:** `/server/security/rbacPolicy.ts` (`RBAC_ENFORCEMENT_MODE = 'CANDIDATE_OWNER_APPROVAL_REQUIRED'`).  
**Status Saat Ini:** `DESIGN & UNIT-VERIFIED POLICY MODULE — NOT YET WIRED TO ACTIVE ROUTES (OWNER DECISION REQUIRED)`.  
**Aturan Kepatuhan:** Sesuai arahan Phase 3, sistem aktif (`/server.ts`, `/server/auth.ts`) tetap mempertahankan login admin tunggal sampai pemilik usaha menyetujui struktur role & matriks izin di `/docs/phase-3/RBAC_PERMISSION_MATRIX.md`.

---

## 1. Masalah Model Single-Passcode Saat Ini

Pada kondisi Phase 2B (`server/auth.ts`), seluruh akses `/api/admin/*` menggunakan 1 `admin_auth` passcode bersama:
- Tidak ada pemisahan akun per operator (akuntabilitas `actor` di `audit_events` hanya mencatat `'admin'` umum).
- Staf CS atau dispatcher yang hanya butuh menjadwalkan order otomatis memiliki akses penuh menghapus order, memodifikasi tarif, mengekspor backup, mengubah webhook, dan melakukan reset data uji.
- Jika satu staf keluar, seluruh admin harus mengganti passcode bersama.

---

## 2. Desain Model Pengguna, Role & Pencabutan Sesi

### A. Skema Target Tabel Operator (`operator_users` — Phase 4 / Pasca-Persetujuan)
- `id` (TEXT/UUID PK)
- `username` (TEXT UNIQUE)
- `display_name` (TEXT)
- `password_hash` (TEXT `scrypt` per-user salt)
- `role` (`owner` | `administrator` | `finance` | `customer_service` | `operations` | `technician`)
- `is_active` (BOOLEAN) — menonaktifkan akun seketika menolak seluruh request baru (`ACCOUNT_DISABLED`)
- `session_version` (INTEGER) — menaikkan `session_version` atau mengganti password otomatis mencabut semua cookie sesi aktif (`SESSION_REVOKED`)
- `created_at`, `updated_at`

### B. Prinsip Keamanan Otorisasi (`server/security/rbacPolicy.ts`)
1. **Default-Deny / Fail-Closed:** Peran tak dikenal, akun nonaktif (`!isActive`), atau token dengan `tokenSessionVersion !== currentSessionVersion` selalu ditolak (`401`/`403`).
2. **Backend Enforcement First:** Menyembunyikan tombol di UI React tidak pernah cukup. Setiap endpoint Express wajib memeriksa `assertAuthorized(actor, permission)`.
3. **Pencegahan Privilege Escalation (`assertRoleAssignmentAllowed`):**
   - Operator dilarang mengubah/menaikkan role dirinya sendiri.
   - Non-Owner (`administrator`) **dilarang keras** mengangkat siapa pun menjadi `owner` atau mengubah akun `owner`.
4. **Technician Scope Lock:** Role `technician` hanya diizinkan melakukan `tech.task_update` untuk `assignedOrderId` yang sesuai dengan token tugasnya dan tidak boleh membaca data keuangan order.
5. **Audit Trail Wajib:** Perubahan role, penonaktifan akun, pencabutan sesi, dan penolakan akses (`403`) menghasilkan event audit via `buildRbacAuditEvent()`.

---

<a id="doc-30-docs-phase-3-rbac-permission-matrix-md"></a>
### [30] docs/phase-3/RBAC_PERMISSION_MATRIX.md

**Original Path:** `docs/phase-3/RBAC_PERMISSION_MATRIX.md`

# RBAC PERMISSION MATRIX (CANDIDATE)
## KITA SIAP BANTU — Memerlukan Persetujuan Pemilik Usaha (`GAP-10`)

**Referensi Implementasi:** `CANDIDATE_ROLE_PERMISSIONS` di `/server/security/rbacPolicy.ts`.  
**Status:** `OWNER DECISION REQUIRED` (belum diaktifkan ke rute `/api/admin/*` aktif).

---

## 1. Definisi Kandidat Role

| Role | Deskripsi Operasional |
|---|---|
| `owner` | Pemilik bisnis. Kontrol penuh termasuk persetujuan refund, pengelolaan backup terenkripsi, penetapan role `owner`, dan manajemen seluruh sistem. |
| `administrator` | Manajer operasional senior. Dapat mengelola order, tarif, teknisi, integrasi, dan menetapkan role staf operasional/CS/keuangan (bukan `owner`). |
| `finance` | Staf keuangan. Fokus pada pencatatan pembayaran, persetujuan refund/adjustment di ledger, melihat margin/fee, dan audit trail. Tidak mengubah jadwal/teknisi/tarif. |
| `customer_service` | Admin penerimaan order. Dapat membaca order, membuat order baru, mengedit data pelanggan/alamat, dan menjadwalkan teknisi awal. Tidak bisa refund, hapus/batal order, ubah tarif, atau akses backup. |
| `operations` | Dispatcher lapangan. Mengelola penugasan teknisi, jadwal, dan daftar mitra teknisi tanpa akses persetujuan refund atau ekspor backup penuh. |
| `technician` | Mitra teknisi lapangan. Hanya boleh melihat & memperbarui tugas yang ditugaskan kepadanya via token terisolasi (`/t/:token`), tanpa data harga/margin. |

---

## 2. Matriks Izin (15 Scope Permission)

| Permission Key | `owner` | `administrator` | `finance` | `customer_service` | `operations` | `technician` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| `orders.read` | ALLOW | ALLOW | ALLOW | ALLOW | ALLOW | DENY (scoped task only) |
| `orders.create` | ALLOW | ALLOW | DENY | ALLOW | DENY | DENY |
| `orders.edit` | ALLOW | ALLOW | DENY | ALLOW | ALLOW | DENY |
| `orders.cancel` | ALLOW | ALLOW | DENY | DENY | DENY | DENY |
| `orders.assign_technician` | ALLOW | ALLOW | DENY | ALLOW | ALLOW | DENY |
| `orders.view_financials` | ALLOW | ALLOW | ALLOW | DENY | DENY | DENY |
| `orders.payment_record` | ALLOW | ALLOW | ALLOW | DENY | DENY | DENY |
| `orders.refund_approve` | ALLOW | DENY | ALLOW | DENY | DENY | DENY |
| `tariffs.manage` | ALLOW | ALLOW | DENY | DENY | DENY | DENY |
| `technicians.manage` | ALLOW | ALLOW | DENY | DENY | ALLOW | DENY |
| `integrations.manage` | ALLOW | ALLOW | DENY | DENY | DENY | DENY |
| `backups.manage` | ALLOW | DENY | DENY | DENY | DENY | DENY |
| `audit.read` | ALLOW | ALLOW | ALLOW | DENY | DENY | DENY |
| `users.manage_roles` | ALLOW | ALLOW (non-owner) | DENY | DENY | DENY | DENY |
| `tech.task_update` | ALLOW | DENY | DENY | DENY | DENY | ALLOW (own order) |

---

## 3. Catatan Pemisahan Tugas (Separation of Duties)

- `customer_service` **tidak** merangkap `orders.refund_approve` atau `orders.cancel` untuk mencegah penghapusan/pembatalan order fiktif tanpa persetujuan atasan/keuangan.
- `backups.manage` dibatasi hanya untuk `owner` karena ekspor cadangan mengandung seluruh data PII pelanggan & riwayat transaksi bisnis.
- `administrator` boleh mengelola role operasional, namun secara teknis diblokir dari pengangkatan `owner` oleh `assertRoleAssignmentAllowed()`.

---

<a id="doc-31-docs-phase-3-schema-migration-plan-md"></a>
### [31] docs/phase-3/SCHEMA_MIGRATION_PLAN.md

**Original Path:** `docs/phase-3/SCHEMA_MIGRATION_PLAN.md`

# SCHEMA MIGRATION PLAN — KITA SIAP BANTU

**Prinsip Wajib:** Tidak ada migrasi otomatis pada database produksi aktif ataupun `/app/applet/3000/`. Setiap perubahan DDL memiliki tahap pra-kondisi, backup, validasi pasca-kondisi, dan rollback.

---

## 1. Peta Evolusi Skema Bertahap

### Fase A — Evolusi Skema SQLite Phase 3 (Diuji Hanya di Disposable Temp DB)
Terdiri dari paket migrasi ber-checksum (`server/db/migrations/phase3SqliteMigrations.ts`) yang dijalankan oleh `MigrationEngine`:
1. **`009_migration_checksum_and_audit_meta`**: Menambahkan kolom `checksum TEXT`, `execution_ms INTEGER`, `status TEXT` pada `schema_migrations` tanpa menghapus riwayat `001`–`008`.
2. **`010_service_orders_table_checks_and_order_media`**:
   - **Pra-kondisi:** Verifikasi tidak ada baris `is_test = 0` yang melanggar rumus `total_price`, aturan `payment_status`, maupun status `Dibatalkan`. Menormalkan baris uji `is_test = 1` hanya jika diperlukan/ditandai.
   - **DDL:** Rekonstruksi tabel `service_orders_v10` (`PRAGMA foreign_keys = OFF`, `BEGIN IMMEDIATE`) yang menambahkan **table-level cross-column `CHECK` constraints** langsung di definisi tabel, ditambah tabel `order_media` (metadata storage foto tanpa menyimpan Base64 baru).
   - **Pasca-kondisi:** `PRAGMA foreign_key_check`, rebuild seluruh index + trigger `008` yang sempat ter-drop bersama tabel lama, dan verifikasi jumlah baris + total nilai order identik sebelum/sesudah migrasi.
3. **`011_payment_ledger_append_only`**:
   - Membuat tabel `payment_ledger` + index (`order_id`, `transaction_reference`, `idempotency_key`, `created_at`) + trigger immutability `trg_payment_ledger_prevent_update` & `trg_payment_ledger_prevent_delete`.
   - **Backfill terkontrol:** Untuk order eksisting yang memiliki `paid_amount > 0`, menyisipkan entri pembukaan ter-referensi (`idempotency_key = 'backfill:' || order_id`, `transaction_type = 'DOWN_PAYMENT' / 'PAYMENT'`) sehingga saldo ledger langsung cocok 100% dengan `service_orders.paid_amount`.
4. **`012_invoice_sequences`**:
   - Membuat tabel `invoice_sequences(date_key TEXT PRIMARY KEY, last_seq INTEGER NOT NULL CHECK (last_seq >= 0), updated_at TEXT NOT NULL)`.
   - **Backfill:** Memindai `service_orders.invoice_number` berpola `KSB-YYMMDD-NNN` dan mengisi `MAX(seq)` per `date_key` sehingga penomoran berikutnya selalu melanjutkan nomor tertinggi.

### Fase B — Target Skema Cloud SQL PostgreSQL (Phase 4 / Infra Ready)
- Skrip DDL target tersedia terpisah pada `server/db/migrations/postgresTargetSchema.ts` (menggunakan `NUMERIC(14,0)`, `TIMESTAMPTZ`, `BOOLEAN`, `JSONB`, `BIGINT GENERATED ALWAYS AS IDENTITY`, `GREATEST()`, dan fungsi trigger PL/pgSQL).
- Dieksekusi pada instance Cloud SQL baru yang kosong sebelum proses ETL Extract-Transform-Load & rekonsiliasi.

---

## 2. Protokol Eksekusi Aman & Rollback Setiap Migrasi

1. **Backup Pra-Migrasi Wajib:** Eksekusi `createPreRestoreSnapshot()` + `PRAGMA integrity_check` sebelum membuka transaksi migrasi.
2. **Precondition Check:** Jika ada data korup/anomali pada tabel target, transaksi migrasi dibatalkan sebelum menyentuh DDL.
3. **Checksums & Single-Run Lock:** Engine menghitung `SHA-256` dari `upSql`; jika versi sudah tercatat di `schema_migrations` dengan checksum berbeda, startup langsung berhenti dengan error konfigurasi.
4. **Postcondition Verification:** Verifikasi `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, jumlah trigger wajib, dan count/sum record sebelum commit/selesai.
5. **Rollback Plan:**
   - Kegagalan di tengah transaksi otomatis memicu SQLite `ROLLBACK`.
   - Kegagalan pasca-migrasi dipulihkan dengan menghentikan proses dan mengganti file database aktif menggunakan snapshot `ksb-pre-restore-*.sqlite` (untuk SQLite) atau Cloud SQL Point-in-Time Recovery / snapshot pra-cutover (untuk PostgreSQL).

---

<a id="doc-32-docs-phase-3-sqlite-postgres-mapping-md"></a>
### [32] docs/phase-3/SQLITE_POSTGRES_MAPPING.md

**Original Path:** `docs/phase-3/SQLITE_POSTGRES_MAPPING.md`

# SQLITE TO POSTGRESQL MAPPING — KITA SIAP BANTU

**Target Produksi:** Cloud SQL for PostgreSQL 16 (atau 15+)  
**Catatan:** Dokumen ini adalah spesifikasi mapping skema & query. Tidak ada migrasi aktif terhadap `/app/applet/3000/` pada Phase 3.

---

## 1. Pemetaan Tipe Data & Presisi

| Kategori | SQLite Saat Ini | PostgreSQL Target | Alasan & Catatan |
| :--- | :--- | :--- | :--- |
| **Surrogate/Domain ID** | `TEXT PRIMARY KEY` (`ord-<uuid>`, `cust-<uuid>`) | `TEXT PRIMARY KEY` (atau `VARCHAR(64)`) | Mempertahankan ID prefiks existing (`cuci_toren`, `ord-...`, `cust-...`) tanpa memutus tautan eksternal maupun data historis |
| **Auto-Increment ID** | `INTEGER PRIMARY KEY AUTOINCREMENT` (`audit_events.id`, `sheets_sync_queue.id`) | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Aman untuk pertumbuhan jutaan baris `audit_events` & `payment_ledger` |
| **Nominal Uang (IDR)** | `INTEGER` (Rupiah bulat) | `NUMERIC(14, 0)` atau `BIGINT` *(dilarang `REAL` / `DOUBLE PRECISION`)* | Presisi desimal eksak bebas floating-point error hingga triliunan rupiah |
| **Kuantitas / Urutan / Durasi** | `INTEGER` | `INTEGER` | `sort_order`, `repeat_cycle_days`, `attempts`, `last_seq` |
| **Boolean Flags** | `INTEGER CHECK (x IN (0, 1))` (`is_active`, `is_test`, `is_persistent`) | `BOOLEAN NOT NULL DEFAULT FALSE/TRUE` | Native PostgreSQL boolean; transformasi ETL memetakan `0 -> false`, `1 -> true` |
| **Timestamp UTC** | `TEXT` (ISO-8601 `...Z`) | `TIMESTAMPTZ NOT NULL` | Menyimpan waktu absolut UTC dengan dukungan konversi zona `AT TIME ZONE 'Asia/Jakarta'` |
| **Tanggal & Jam Jadwal** | `date TEXT` (`YYYY-MM-DD`), `time TEXT` (`HH:MM`) | `service_date DATE NOT NULL`, `service_time TIME(0) NOT NULL` *(atau `VARCHAR(5)` valid `HH:MM`)* | Memudahkan query kalender & pengurutan jam tanpa ambiguity timezone pada jam kunjungan |
| **JSON Terstruktur** | `TEXT` (`payload_json`, `specialty_category_ids_json`, `metadata_json`) | `JSONB NOT NULL DEFAULT ...` | Mendukung validasi JSON di level engine dan indexing GIN |
| **Binary / File** | Belum ada (`BLOB` tidak dipakai; foto pakai Base64 text) | Metadata di PostgreSQL (`order_media`), payload file biner di **Cloud Storage** | Menghindari pembengkakan database OLTP |

---

## 2. Pemetaan Constraint, Index & Trigger

| Fitur SQLite | Padanan PostgreSQL | Catatan Implementasi |
| :--- | :--- | :--- |
| `PRAGMA foreign_keys = ON` | Aktif bawaan di PostgreSQL | Tetap pakai `ON DELETE RESTRICT` (`customers`, `service_categories`), `ON DELETE SET NULL` (`technicians`), `ON DELETE CASCADE` (`tariff_*`, `technician_tokens`) |
| Partial Unique Index (`WHERE idempotency_key IS NOT NULL`) | Didukung identik (`CREATE UNIQUE INDEX ... WHERE idempotency_key IS NOT NULL`) | Kompatibel 100% di PostgreSQL |
| `UNIQUE` `normalized_phone`, `invoice_number`, `tracking_code` | `UNIQUE` constraint / unique index | Identik; nama constraint eksplisit `uq_orders_invoice_number` |
| Trigger `BEFORE UPDATE / DELETE` (`RAISE(ABORT)`) pada `audit_events` & `payment_ledger` | PL/pgSQL trigger function `prevent_append_only_mutation()` yang melempar `RAISE EXCEPTION` | Proteksi engine-level terhadap `UPDATE`/`DELETE` yang tidak sah |
| Cross-column `CHECK` di `service_orders` | Native table `CHECK (...)` | PostgreSQL mendukung penuh table-level cross-column `CHECK` |
| `PRAGMA wal_checkpoint` / `VACUUM INTO` | Tidak berlaku di PostgreSQL | Digantikan MVCC + `pg_basebackup` / Cloud SQL Automated Backups + PITR |

---

## 3. Semantik Transaksi, Concurrency & Query Compatibility

1. **Transaksi & Locking (`BEGIN IMMEDIATE` -> PostgreSQL):**
   - SQLite memakai `BEGIN IMMEDIATE` karena single-writer lock.
   - Pada PostgreSQL multi-connection/Cloud Run:
     - **Kapasitas Slot (`BUG-04`):** Gunakan transaksi `BEGIN` + `SELECT id FROM technicians WHERE is_active = TRUE FOR UPDATE` (atau `pg_advisory_xact_lock(hashtext('slot:' || date || ':' || hour))`) agar dua request paralel pada detik yang sama ter-serialisasi rapi tanpa melebihi kuota teknisi.
     - **Sequence Invoice (`DB-09`):** `INSERT INTO invoice_sequences (date_key, last_seq, updated_at) VALUES ($1, 1, NOW()) ON CONFLICT (date_key) DO UPDATE SET last_seq = invoice_sequences.last_seq + 1, updated_at = NOW() RETURNING last_seq;` — 100% atomik dan bebas scan.
2. **Perubahan Sintaks Query Wajib Saat Adaptor PostgreSQL Dibuat (Phase 4):**
   - `substr(time, 1, 2)` -> `TO_CHAR(service_time, 'HH24')` atau `LEFT(time_text, 2)`
   - `MAX(0, a - b)` *(2-arg scalar max SQLite)* -> **`GREATEST(0, a - b)`** *(karena di PostgreSQL `MAX()` adalah aggregate function!)*
   - `INSERT ... ON CONFLICT DO UPDATE SET ... = excluded....` -> Kompatibel hampir identik (PostgreSQL menggunakan `EXCLUDED.col`), hanya parameter binding memakai `$1, $2, ...` alih-alih `?`.
   - `PRAGMA integrity_check` -> Digantikan pengecekan konektivitas `SELECT 1`, validasi constraint, dan rekonsiliasi data.

---

<a id="doc-33-docs-phase-3-upload-security-specification-md"></a>
### [33] docs/phase-3/UPLOAD_SECURITY_SPECIFICATION.md

**Original Path:** `docs/phase-3/UPLOAD_SECURITY_SPECIFICATION.md`

# UPLOAD SECURITY SPECIFICATION
## KITA SIAP BANTU — `SEC-11` Media & Attachment Hardening

**Implementasi Terverifikasi:** `/server/storage/storageProvider.ts` (`validateMediaUpload`, `assertUploadAuthorized`, `assertSafeStorageKey`, `hasMagicBytesForMime`, `hasSuspiciousTextHeader`).  
**Status:** `VERIFIED` (teruji melalui automated unit & integration tests di `tests/storage/storageProvider.test.ts`).

---

## 1. Kontrol Keamanan Upload Wajib

| Kontrol | Implementasi Aktual | Perilaku Saat Pelanggaran |
|---|---|---|
| **Autentikasi & Otorisasi Aktor** | `assertUploadAuthorized()` mewajibkan aktor terautentikasi (`admin` atau `technician` yang memiliki `assignedOrderId === orderId`). | Tolak dengan `401 Unauthorized` (tanpa aktor) atau `403 Forbidden` (teknisi mengunggah ke order lain). |
| **Bucket Allowlist** | Hanya `before`, `after`, dan `document` yang diterima. | Tolak `400`. |
| **Ukuran File Maksimal** | Buffer wajib `> 0 byte` dan `<= DEFAULT_MAX_UPLOAD_BYTES` (2 MB untuk object storage, atau batas lebih ketat bila dikonfigurasi per bucket). | Tolak `400`. |
| **MIME Type Allowlist** | Hanya `image/jpeg`, `image/png`, `image/webp`. SVG (`image/svg+xml`), HTML, JS, PDF tak terdaftar, dan executable ditolak. | Tolak `400`. |
| **Kesesuaian Ekstensi vs MIME** | `image/jpeg` -> `.jpg`/`.jpeg`, `image/png` -> `.png`, `image/webp` -> `.webp`. Ekstensi `.svg`, `.html`, `.php`, `.exe`, atau ekstensi silang ditolak. | Tolak `400`. |
| **Verifikasi Magic Bytes** | Memeriksa header biner: JPEG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`), WebP (`RIFF....WEBP`). | Tolak `400` jika tidak cocok (mencegah MIME spoofing). |
| **Deteksi Payload Skrip/XML** | `hasSuspiciousTextHeader()` memblokir `<svg`, `<html`, `<!doctype`, `<?xml`, `<?php`, `<script`, `#!`. | Tolak `400`. |
| **Penamaan Key Aman (No User Path)** | Nama file asli hanya dibersihkan untuk metadata `original_filename`; key fisik dibangkitkan oleh server via UUID v4: `orders/{orderId}/{bucket}/{uuid}.{ext}`. | Mencegah file overwrite dan nama berbahaya. |
| **Path Traversal Confinement** | `assertSafeStorageKey()` menolak `..`, `\`, NUL byte, dan prefix `/`; `LocalStorageProvider.resolveSafePath()` memastikan `path.resolve(baseDir, key)` tetap di dalam `baseDir + path.sep`. | Tolak `400`. |
| **Izin File Lokal Ketat** | Direktori `0o700`, file `0o600`, penulisan via temporary file + `renameSync`. | Mencegah pembacaan partial write maupun akses lintas user OS. |

---

## 2. Mengapa SVG Ditolak Secara Default

File `.svg` pada dasarnya adalah dokumen XML yang dapat mengeksekusi `<script>` atau event handler XSS apabila dibuka langsung pada origin aplikasi. Oleh sebab itu, foto dokumentasi lapangan dibatasi secara ketat hanya ke bitmap terkompresi (`JPEG`, `PNG`, `WebP`) yang terverifikasi magic bytes-nya.

---

## 4. Phase 4 — Backup DR, Media & Constraints Hardening (docs/phase-4/)

<a id="doc-34-docs-phase-4-backup-dr-readiness-md"></a>
### [34] docs/phase-4/BACKUP_DR_READINESS.md

**Original Path:** `docs/phase-4/BACKUP_DR_READINESS.md`

# PHASE 4: BACKUP & DISASTER RECOVERY READINESS
## KITA SIAP BANTU — `SEC-10`, `GAP-06` & DR Verification Report

**Status Keseluruhan:** `READY LOCAL / BLOCKED OFF-SITE CLOUD`

---

## 1. Verifikasi Mekanisme Backup & Restore Lokal (`VERIFIED`)

| Komponen | Implementasi Aktual | Status Verifikasi | Catatan |
|---|---|---|---|
| Enkripsi payload backup (`ksb-backup-enc-v1`) | `server/db/backup.ts` (`AES-256-GCM`, scrypt 32-byte key, 12B IV, 16B tag, AAD) | `VERIFIED` | Diaktifkan otomatis saat `KSB_BACKUP_ENCRYPTION_KEY >= 16 char` disetel |
| File permission lokal | Direktori `0o700`, file backup & pre-restore snapshot `0o600` | `VERIFIED` | Diverifikasi di `tests/db/backupRecoveryPhase3.test.ts` |
| Sanitasi kredensial & token | `buildBackupPayload()` menghapus `techPortalToken`, `password_hash`, `admin_sessions` | `VERIFIED` | Diuji di `tests/integration/phase4BackupEndpoints.test.ts` |
| Endpoint verifikasi pra-restore | `POST /api/admin/backup/verify` (`verifyBackupBundle`) | `VERIFIED` | Mengecek dekripsi GCM, skema versi >= 4, secret leak, & konsistensi harga/paidAmount tanpa memodifikasi DB |
| Proteksi overwrite ledger aktif | `importBackupTx()` menolak overwrite jika `payment_ledger` memiliki baris aktif (HTTP `409`) | `VERIFIED` | Mencegah kehilangan jejak audit keuangan append-only |
| DR restore drill otomatis | Ekspor terenkripsi -> DB bersih -> `POST /api/admin/backup/import` -> `GET /api/admin/reconciliation` | `VERIFIED` | `orderLedgerMismatches === 0`, nominal `netCollectedIdr` sinkron 100% |
| Pembersihan pre-restore snapshot usang | `cleanupStalePreRestoreSnapshots(7)` | `VERIFIED` | Menghapus `ksb-pre-restore-*.sqlite` melewati retensi 7 hari |
| Endpoint kesiapan DR | `GET /api/admin/backup/readiness` | `VERIFIED` | Memeriksa `PRAGMA integrity_check`, status enkripsi, jumlah snapshot, & status off-site |

---

## 2. Target RPO & RTO Saat Ini vs Target Cloud Produksi

| Skenario Gangguan | Target RPO | Target RTO | Mekanisme Terverifikasi Sekarang | Catatan Produksi Cloud Run + Cloud SQL |
|---|---|---|---|---|
| Salah input / import korup | **0 detik** | **< 15 menit** | `createPreRestoreSnapshot()` + `verifyBackupBundle()` + rollback atomik | Cloud SQL Point-in-Time Recovery (PITR) |
| Kegagalan container / restart proses | **<= 24 jam** (interval scheduler 6 jam) | **< 30 menit** | Auto-backup harian terenkripsi `.json.enc` + `/api/admin/backup/import` | Cloud SQL Automated Daily Backup + Transaction Log |
| Kerusakan disk host / bencana region | **`BLOCKED`** | **`BLOCKED`** | Ekspor manual terenkripsi (`GET /api/admin/backup/export?encrypted=1`) | Replikasi GCS `KSB_OFFSITE_BACKUP_BUCKET` + Cloud KMS + Multi-Zone Cloud SQL HA |

---

## 3. Ketergantungan Off-Site Cloud Backup (`BLOCKED`)

Fungsi `uploadDailyBackupOffSite()` dan `getOffSiteBackupConfigStatus()` pada `server/db/backup.ts` **sengaja gagal aman (`BLOCKED`)** hingga Owner/DevOps menyediakan infrastruktur Google Cloud Platform berikut:
1. GCS Bucket privat dengan Object Versioning + Retention Lock (`KSB_OFFSITE_BACKUP_BUCKET`).
2. Cloud KMS Key Ring & CryptoKey untuk enkripsi KMS (`KSB_BACKUP_KMS_KEY`).
3. IAM Service Account Cloud Run dengan izin `roles/storage.objectCreator` (tanpa izin hapus objek ber-retention) dan `roles/cloudkms.cryptoKeyEncrypterDecrypter`.
4. Persetujuan kebijakan retensi final pada `docs/phase-4/OWNER_DECISIONS_CLASSIFIED.md` (`OWNER DECISION REQUIRED`).

**Catatan Keamanan Snapshot Lokal:**
File snapshot pra-restore `ksb-pre-restore-*.sqlite` ditulis sebagai biner SQLite terstruktur berizin `0o600` (bukan JSON terenkripsi) agar siap dipulihkan secara instan oleh SQLite. Pada server produksi berbasis disk host, pastikan volume data memakai Full-Disk Encryption (GCE Persistent Disk / Cloud SQL encryption at rest) dan jalankan pembersihan retensi snapshot secara berkala.

---

<a id="doc-35-docs-phase-4-owner-decisions-classified-md"></a>
### [35] docs/phase-4/OWNER_DECISIONS_CLASSIFIED.md

**Original Path:** `docs/phase-4/OWNER_DECISIONS_CLASSIFIED.md`

# KLASIFIKASI KEPUTUSAN TEKNIS VS KEPUTUSAN BISNIS PEMILIK (PHASE 4)
## KITA SIAP BANTU — Operational Governance & Sign-Off Matrix

Dokumen ini memisahkan secara tegas antara **keputusan teknis yang telah diselesaikan di Phase 4** dan **keputusan bisnis/operasional (`OWNER DECISION REQUIRED`)** yang tidak boleh dipaksakan oleh sistem tanpa persetujuan pemilik usaha.

---

## BAGIAN A — KEPUTUSAN TEKNIS YANG SUDAH DIEKSEKUSI (PHASE 4)

| Domain | Implementasi Final | Bukti Verifikasi |
|---|---|---|
| Integritas Keuangan & Payment Ledger | Seluruh jalur mutasi order/bayar/hapus/restore kini tersinkron ke `payment_ledger` append-only; pengurangan saldo diam-diam & hapus order ber-ledger ditolak `409`; endpoint `/api/admin/orders/:id/ledger`, `/api/admin/reconciliation` aktif. | `tests/integration/phase4LedgerAndInvoice.test.ts` |
| Nomor Invoice Atomik (`invoice_sequences`) | `generateNextInvoiceTx` mendelegasikan alokasi ke `allocateNextInvoiceSequenceTx` berbasis `INSERT ... ON CONFLICT DO UPDATE RETURNING` saat tabel `invoice_sequences` tersedia. | `tests/db/phase4ConstraintsAndMigrations.test.ts` |
| RBAC Multi-Operator & Proteksi Eskalasi | Tabel `operator_users` + per-session `session_version`, 6 role, 15 permission, pemisahan cost/fee bagi non-finance, pencabutan sesi instan `401`, log audit `RBAC_*`, serta kompatibilitas penuh login passcode tunggal Owner. | `tests/integration/phase4RbacAuth.test.ts` |
| Upload Media Biner Multipart | Parser RFC-7578 zero-dependency + magic-byte validation + storage provider terisolasi (`/api/admin/orders/:id/media`, `/api/tech/orders/:orderId/media`), bebas Base64 di `service_orders`. | `tests/integration/phase4MediaUpload.test.ts` |
| Backup Verification & Kesiapan DR | Endpoint `/api/admin/backup/verify`, `/api/admin/backup/readiness`, pembersihan snapshot pra-restore tua (`cleanupStalePreRestoreSnapshots`), & fail-closed off-site guard. | `tests/integration/phase4BackupEndpoints.test.ts` |
| Hardening Runtime & Observabilitas | Correlation ID `X-Request-Id`, JSON error masking produksi, fail-fast secret checks (`KSB_SESSION_SECRET`, `KSB_BACKUP_ENCRYPTION_KEY`, `KSB_WEBHOOK_SECRET`), Dockerfile Node 22 & manifest Cloud Run. | `tests/integration/productionBuildSmoke.test.ts` |
| ADIS Business Intelligence & Rekonsiliasi | Engine analitik `computeAdisBusinessIntelligence()` + endpoint `/api/admin/adis/bi-report` + UI terintegrasi di `AdisAuditView.tsx` untuk laporan harian/mingguan/bulanan/tahunan, profit, retensi, konversi, & bukti rekonsiliasi. | `tests/db/adisBusinessIntelligence.test.ts` |

---

## BAGIAN B — KEPUTUSAN BISNIS PEMILIK (`12 ITEM` — DIIMPLEMENTASIKAN & DAPAT DIKONFIGURASI)

*(Seluruh 12 item kini disimpan di tabel `app_settings`, ditegakkan oleh backend & DB constraint, dapat diubah sewaktu-waktu oleh Owner melalui menu Pengaturan CRM (`SettingsView.tsx`), dan diuji di `tests/integration/operationalPolicies.test.ts`. Hanya eksekusi GCS Lifecycle / Cloud KMS yang menunggu provisioning infrastruktur Phase 5 GCP.)*

### 1. Batas Hari Booking Publik ke Depan
- **Implementasi Sekarang:** Configurable di `app_settings` (`booking_max_days_ahead`, rentang `1–365` hari) dengan default **`90` hari**.
- **Penegakan:** `createPublicOrderTx` (`repository.ts`), `/api/public/availability`, dan batas `max` kalender pada `PublicPortalView.tsx`.

### 2. Jam Operasional & Hari Kerja Resmi
- **Implementasi Sekarang:** Slot resmi `['08:00','09:00','10:00','11:00','13:00','14:00','15:00','16:00']` WIB (istirahat `12:00`), ditambah konfigurasi **hari tutup rutin** (`closed_weekdays`) dan **tanggal libur khusus** (`holiday_dates_iso`).
- **Penegakan:** `getPublicAvailabilityForDate()` menandai `isClosedDay: true` & slot `penuh`; `createPublicOrderTx` menolak order di hari tutup/libur (`400`).

### 3. Slot & Kapasitas Booking Harian
- **Implementasi Sekarang:** Kapasitas atomik per jam (`eligibleTechCount - slotBookedCount`) PLUS batas maksimal pekerjaan harian per teknisi (`max_orders_per_tech_per_day`, default **`4`**, `0 = tanpa batas`).
- **Penegakan:** `getPublicAvailabilityForDate()` & `createPublicOrderTx()` (`409` saat kapasitas harian teknisi tercapai).

### 4. Kapasitas Global vs Spesialisasi Teknisi
- **Implementasi Sekarang:** Configurable toggle `enforce_tech_specialty_filter` (default **`true` / AKTIF**). Teknisi generalis (`specialtyCategoryIds = []`) maupun kategori `jasa_custom` tetap dapat melayani lintas layanan.
- **Penegakan:** `/api/public/availability?date=...&categoryId=...`, `createPublicOrderTx()`, dan `PublicPortalView.tsx`.

### 5. Kebijakan Pembatalan Order berstatus `DP`
- **Implementasi Sekarang:** Configurable `dp_cancellation_policy` (`'refund_or_forfeit'` sebagai default atau `'require_refund'`). Trigger `DB-04` memastikan order `Dibatalkan` harus bersaldo `paid_amount = 0`.
- **Penegakan:** `updateOrderStatusTx()` (`409` dengan instruksi sesuai kebijakan `DP` yang aktif) + mutasi `REFUND` / `ADJUSTMENT_MINUS` (DP hangus) melalui `payment_ledger`.

### 6. Kebijakan Pembatalan Order berstatus `Lunas`
- **Implementasi Sekarang:** Configurable potongan biaya kunjungan/survei (`lunas_survey_deduction_idr`, default `0`) dengan kewajiban penyelesaian saldo via `payment_ledger` sebelum status `Dibatalkan`.
- **Penegakan:** `updateOrderStatusTx()` (`409` menyertakan nilai potongan survei yang berlaku) + `executeLedgerMutationInOpenTx()`.

### 7. Otorisasi, Batas Nominal & Bukti Refund
- **Implementasi Sekarang:** Permission `orders.refund_approve` terkunci hanya di `owner` dan `finance`, disertai toggle `require_refund_reference` (default **`true`**), kewajiban `referenceTransactionId`, dan catatan alasan >= 3 karakter.
- **Penegakan:** `CANDIDATE_ROLE_PERMISSIONS` (`rbacPolicy.ts`), `executeLedgerMutationInOpenTx()`, dan log audit `payment_ledger`.

### 8. Format Nomor Invoice Jangka Panjang
- **Implementasi Sekarang:** Configurable `invoice_format` (`'KSB-YYMMDD-XXX'` default, atau `'KSB-YYYYMMDD-XXXX'`), dialokasikan secara atomik melalui `invoice_sequences`.
- **Penegakan:** `allocateNextInvoiceSequenceTx()` & `generateNextInvoiceTx()`.

### 9. Struktur Role & Matriks Permission RBAC Staf
- **Implementasi Sekarang:** Enam role aktif (`owner`, `administrator`, `finance`, `customer_service`, `operations`, `technician`) dengan 15 permission terverifikasi & kompatibel penuh dengan single passcode Owner.
- **Status:** Terkunci least-privilege dan ditampilkan pada header kebijakan di `SettingsView.tsx`.

### 10. Kebijakan Retensi Audit Log (`audit_events`)
- **Implementasi Sekarang:** Database lokal mempertahankan `audit_events` secara `append-only` penuh (dilindungi trigger `DB-03`), dengan parameter tata kelola retensi aktif `audit_retention_days` (default **`730` hari / 2 tahun**) yang dapat dikonfigurasi di `SettingsView.tsx`.
- **Catatan Phase 5 GCP:** Ekspor arsip tahunan terenkripsi ke GCS menunggu provisioning Cloud Storage & scheduler Cloud Run.

### 11. Kebijakan Retensi Backup Harian & Pre-Restore Snapshot
- **Implementasi Sekarang:** Retensi backup harian (`backup_retention_days`, default **`30` hari**) dan retensi snapshot pra-restore (`pre_restore_retention_days`, default **`7` hari**) dibaca dinamis dari `app_settings` oleh `server/db/backup.ts` (`runDailyBackupIfNeeded`, `cleanupStalePreRestoreSnapshots`, `/api/admin/backup/readiness`).
- **Catatan Phase 5 GCP:** Sinkronisasi off-site & lifecycle GCS/Cloud KMS menunggu konfigurasi `KSB_OFFSITE_BACKUP_BUCKET` & `KSB_BACKUP_KMS_KEY`.

### 12. Kebijakan Retensi Foto Lapangan & Dokumen (`order_media`)
- **Implementasi Sekarang:** Parameter masa simpan media `media_retention_days` (default **`365` hari**) tersedia dan dapat dikonfigurasi di `SettingsView.tsx` (`app_settings`), sambil mempertahankan perlindungan penuh media order aktif di penyimpanan lokal.
- **Catatan Phase 5 GCP:** Lifecycle rule GCS Nearline/Coldline pada `KSB_GCS_MEDIA_BUCKET` menunggu provisioning Cloud Storage.

---

<a id="doc-36-docs-phase-4-phase-4-final-report-md"></a>
### [36] docs/phase-4/PHASE_4_FINAL_REPORT.md

**Original Path:** `docs/phase-4/PHASE_4_FINAL_REPORT.md`

# PHASE 4 FINAL ENGINEERING REPORT
## KITA SIAP BANTU — System Completion & Production Preparation

**Verdict Akhir:** `READY FOR STAGING & CLOUD PROVISIONING / BLOCKED FOR LIVE GO-LIVE PENDING OWNER DECISIONS & GCP PROVISIONING`

Dokumen ini merangkum seluruh hasil implementasi, verifikasi otomatis, kontrol keamanan, artefak deployment Cloud Run/Cloud SQL, serta status hambatan (`BLOCKED`) dan keputusan bisnis pemilik (`OWNER DECISION REQUIRED`) pada akhir **Phase 4**.

---

## 1. ATURAN PELABELAN BUKTI

Setiap klaim pada laporan ini memakai label status berbasis bukti eksekusi aktual:
- `VERIFIED` — Diimplementasikan pada kode sumber dan terbukti lolos oleh eksekusi `npm run lint`, `npm run build`, `npm test`, `bun audit`, atau inspeksi langsung.
- `PARTIALLY VERIFIED` — Fondasi kode dan test unit/lokal sudah berjalan, namun target runtime produksi cloud penuh belum tersedia di preview.
- `DEFERRED` — Sengaja ditunda ke tahap post-Go-Live atau skala multi-instance (mis. Redis distributed rate limit/session store).
- `BLOCKED` — Terhenti oleh ketergantungan eksternal di luar workspace (kredensial GCP, Cloud SQL/GCS/KMS provisioning, atau `.git` remote).
- `OWNER DECISION REQUIRED` — Membutuhkan ketetapan kebijakan bisnis resmi dari pemilik usaha sebelum data pelanggan asli masuk produksi.

---

## 2. STATUS WORKSPACE, PREVIEW DB & INTEGRASI GOOGLE

| Aspek Kritis | Status Aktual | Keterangan & Bukti |
|---|---|---|
| Preview Live DB (`/app/applet/3000/`) | `VERIFIED` (Utuh & Tidak Tersentuh) | Direktori `/app/applet/3000/` tetap hanya berisi `backups/`, `ksb_ops.sqlite`, `ksb_ops.sqlite-shm`, dan `ksb_ops.sqlite-wal`. Seluruh test & migrasi Phase 4 berjalan di `os.tmpdir()` terisolasi. |
| Google OAuth & Spreadsheet Integration | `VERIFIED` (Utuh & Tidak Diubah) | Konfigurasi `KSB_SHEETS_SPREADSHEET_ID`, `src/lib/googleAuth.ts`, tab spreadsheet, serta urutan kolom sheet tidak diubah atau dihapus. |
| Git Repository & Branch Sync (`.git`) | `BLOCKED` | Direktori `.git` tidak tersedia di root workspace `/app/applet`; commit & push ke `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU` harus dijalankan dari lingkungan lokal/CI yang memiliki `.git` dan kredensial GitHub. |

---

## 3. RINGKASAN IMPLEMENTASI BATCH 1 – BATCH 8

### Batch 1 — Financial Integrity & Append-Only Payment Ledger (`VERIFIED`)
- **Modul:** `server/db/phase3LedgerAndInvoice.ts`, `server/db/repository.ts`, `server.ts`.
- **Implementasi:**
  - Sinkronisasi otomatis `payment_ledger` append-only pada pembuatan order admin (`upsertOrderTx`), update pembayaran, hapus/soft-delete, dan restore.
  - Penolakan keras HTTP `409 Conflict` bila terjadi pengurangan `paidAmount` diam-diam tanpa transaksi `REFUND`/`REVERSAL`, atau upaya hapus/timpa order yang memiliki baris ledger aktif.
  - Endpoint `POST /api/admin/orders/:id/ledger` (idempoten via `idempotencyKey`) serta `GET /api/admin/reconciliation`.
- **Test:** `tests/integration/phase4LedgerAndInvoice.test.ts`.

### Batch 2 — Atomic Invoice Sequence & Phase 4 Migrations (`VERIFIED`)
- **Modul:** `server/db/migrationEngine.ts`, `server/db/migrations/phase4SqliteMigrations.ts`, `server/db/migrations/postgresTargetSchema.ts`, `server/db/database.ts`, `server/db/repository.ts`.
- **Implementasi:**
  - Migrasi SQLite non-destruktif `009`–`014` mencakup `invoice_sequences`, `order_media`, `operator_users`, kolom RBAC pada `admin_sessions`, serta indeks komposit analitik ADIS.
  - `allocateNextInvoiceSequenceTx` menggunakan `INSERT ... ON CONFLICT DO UPDATE RETURNING` untuk mencegah duplikasi nomor invoice saat request paralel.
  - Skema target PostgreSQL (`postgresTargetSchema.ts`) disinkronkan untuk target Cloud SQL.
- **Test:** `tests/db/phase4ConstraintsAndMigrations.test.ts`.

### Batch 3 — Multi-Operator RBAC & Session Revocation (`VERIFIED`)
- **Modul:** `server/auth.ts`, `server/security/rbacPolicy.ts`, `server.ts`.
- **Implementasi:**
  - Login multi-operator berbasis kredensial (`POST /api/admin/auth/login`) berdampingan penuh dengan fallback legacy single-passcode `owner`.
  - Manajemen operator lengkap di `/api/admin/operators` (buat operator, ubah role, aktif/nonaktif, dan `revoke-sessions` melalui `session_version` bump -> `401` seketika).
  - Enam role aktif (`owner`, `administrator`, `finance`, `customer_service`, `operations`, `technician`) dengan 15 permission granular melalui middleware `requirePermission(...)`.
  - Redaksi field finansial sensitif (`operationalCost`, `technicianFee`) bagi role non-finance.
  - Seluruh event RBAC tercatat ke `audit_events` (`entity_type = 'system'`).
- **Test:** `tests/integration/phase4RbacAuth.test.ts`, `tests/security/rbacPolicy.test.ts`.

### Batch 4 — Multipart Binary Upload & Isolated Media Storage (`VERIFIED`)
- **Modul:** `server/storage/multipartParser.ts`, `server/storage/storageProvider.ts`, `server.ts`.
- **Implementasi:**
  - Parser RFC-7578 zero-dependency berbatas ketat (maksimal 5 MB total, 4 file, 12 multipart parts) dengan validasi magic-byte MIME.
  - Fail-closed HTTP `409` jika tabel `order_media` belum termigrasi sebelum menulis file ke disk.
  - Endpoint admin (`/api/admin/orders/:id/media`, `/api/admin/media/:mediaId`, `/api/admin/media/cleanup-orphans`) dan teknisi (`/api/tech/orders/:orderId/media`, `/api/tech/media/:mediaId`) dengan isolasi ketat lintas-order (`403`) dan header `X-Content-Type-Options: nosniff`.
  - Kolom `before_photos_json` dan `after_photos_json` di `service_orders` bebas dari penumpukan payload Base64 baru.
- **Test:** `tests/integration/phase4MediaUpload.test.ts`, `tests/storage/storageProvider.test.ts`.

### Batch 5 — Backup Verification & DR Readiness (`VERIFIED` Lokal / `BLOCKED` Off-Site)
- **Modul:** `server/db/backup.ts`, `server.ts`, `docs/phase-4/BACKUP_DR_READINESS.md`.
- **Implementasi:**
  - Fungsi `verifyBackupBundle()` & endpoint `POST /api/admin/backup/verify` (dekripsi GCM, cek versi skema >= 4, cek bebas token/password leak, dan validasi matematis order tanpa mengubah DB).
  - `GET /api/admin/backup/readiness` mengevaluasi `PRAGMA integrity_check`, status enkripsi, snapshot pra-restore, dan status off-site (`BLOCKED` tanpa bucket/KMS).
  - `POST /api/admin/backup/import` mengembalikan `409` saat menimpa database dengan ledger aktif dan membersihkan snapshot pra-restore tua (`cleanupStalePreRestoreSnapshots`).
- **Test:** `tests/integration/phase4BackupEndpoints.test.ts`, `tests/db/backupRecoveryPhase3.test.ts`.

### Batch 6 — Production Server Hardening & Observability (`VERIFIED`)
- **Modul:** `server/security/startupConfig.ts`, `server/auth.ts`, `.github/workflows/ci.yml`, `tests/integration/productionBuildSmoke.test.ts`.
- **Implementasi:**
  - Fail-fast di mode produksi (`IS_PROD`) bila `KSB_SESSION_SECRET`, `KSB_BACKUP_ENCRYPTION_KEY`, atau `KSB_WEBHOOK_SECRET` yang disetel kurang dari 16 karakter.
  - Header korelasi `X-Request-Id`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, serta JSON error masking untuk payload malformed (`400`) dan unhandled error.
  - Urutan CI `.github/workflows/ci.yml` diperbaiki (`lint` -> `build` -> `test`) agar `dist-server/server.mjs` selalu tersedia sebelum smoke test produksi.
- **Test:** `tests/integration/productionBuildSmoke.test.ts`.

### Batch 7 — ADIS Business Intelligence & Rekonsiliasi Finansial (`VERIFIED`)
- **Modul:** `server/db/adisAnalytics.ts`, `server.ts`, `src/types.ts`, `src/components/AdisAuditView.tsx`.
- **Implementasi:**
  - `computeAdisBusinessIntelligence()` membaca order non-test & `payment_ledger` untuk metrik Harian, Mingguan, Bulanan, dan Tahunan (revenue, gross cash, refunds, net cash, piutang/receivables, biaya operasional, laba kotor & bersih, kinerja layanan, performa teknisi, repeat customer & LTV, lead conversion, operational health).
  - Tiga pemeriksaan rekonsiliasi eksplisit dengan bukti nol selisih (`Selisih Rp 0`).
  - Endpoint `GET /api/admin/adis/bi-report` terkunci ke permission `orders.view_financials`, tampil di `AdisAuditView.tsx` saat mode `sqlite` (dengan penanganan `403` bersih bagi role non-finance).
- **Test:** `tests/db/adisBusinessIntelligence.test.ts`.

### Batch 8 — Cloud Production Preparation & Governance (`VERIFIED` Template & Docs / `BLOCKED` Live Infra)
- **Artefak Baru:**
  - `Dockerfile` (multi-stage Node 22 slim, non-root `node`, `HEALTHCHECK` `/api/health`, `CMD ["node", "dist-server/server.mjs"]`).
  - `.dockerignore` (mengecualikan `.git`, `3000/`, `*.sqlite*`, `.env*` selain `.env.example`, `tests`, `docs`, `deploy`).
  - `deploy/cloudrun.service.yaml` (manifest Cloud Run dengan Secret Manager, placeholder Cloud SQL, `maxScale: "1"` sampai Redis store siap, liveness/readiness probe).
  - `.env.example` (ditambahkan variabel opsional Phase 4 tanpa menghapus konfigurasi Google Sheets/OAuth).
  - `deploy/CLOUD_SQL_GCS_SETUP_RUNBOOK.md` & `deploy/DEPLOYMENT_AND_ROLLBACK_RUNBOOK.md`.
  - `docs/phase-4/OWNER_DECISIONS_CLASSIFIED.md` (memisahkan keputusan teknis vs 12 keputusan bisnis `OWNER DECISION REQUIRED`).

---

## 4. BUKTI HASIL VERIFIKASI AKHIR

Semua pemeriksaan dijalankan pada root `/app/applet` setelah perubahan Batch 8 selesai:

| Pemeriksaan | Perintah | Hasil Aktual | Status |
|---|---|---|---|
| TypeScript Check | `npm run lint` (`tsc --noEmit`) | `0` error | `VERIFIED` |
| Client & Server Build | `npm run build` (`vite build` + `build:server`) | Menghasilkan `dist/` & `dist-server/server.mjs` bersih | `VERIFIED` |
| Automated Test Suite | `npm test` (Vitest) | **`24/24` test files passed, `66/66` tests passed** | `VERIFIED` |
| Dependency Security Audit | `bun audit` | **`0` vulnerabilities** (305 packages checked) | `VERIFIED` |
| Live Cloud Run Deployment | `deploy/cloudrun.service.yaml` | Manifest siap, belum di-deploy ke GCP project aktif | `BLOCKED` |

---

## 5. ITEM `BLOCKED` & RISIKO TERSISA

1. **Provisioning Infrastruktur GCP (`BLOCKED`):**
   - Belum ada instance Cloud SQL PostgreSQL aktif, bucket GCS media (`KSB_GCS_MEDIA_BUCKET`), bucket GCS off-site backup (`KSB_OFFSITE_BACKUP_BUCKET`), Cloud KMS key (`KSB_BACKUP_KMS_KEY`), dan Secret Manager produksi yang terpasang di preview ini.
   - `GoogleCloudStorageProvider` (`server/storage/storageProvider.ts`) dan `uploadDailyBackupOffSite()` (`server/db/backup.ts`) tetap fail-closed sampai infrastruktur serta driver cloud disambungkan mengikuti `deploy/CLOUD_SQL_GCS_SETUP_RUNBOOK.md`.
2. **Skalabilitas Horizontal (`DEFERRED` — `maxScale: "1"`):**
   - Rate limiter in-memory (`server/security/rateLimiter.ts`) dan media lokal mengharuskan Cloud Run memakai `maxScale: "1"` hingga Redis + GCS provider diaktifkan.
3. **Sinkronisasi Git Remote (`BLOCKED`):**
   - Workspace `/app/applet` tidak memiliki direktori `.git`; seluruh perubahan perlu di-commit dan di-push dari lingkungan developer dengan akses ke `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`.

---

## 6. RINGKASAN `OWNER DECISION REQUIRED` (12 KEPUTUSAN BISNIS)

Rincian opsi, rekomendasi, konsekuensi, dan fallback aman terdokumentasi lengkap pada `docs/phase-4/OWNER_DECISIONS_CLASSIFIED.md`:
1. Batas hari booking publik ke depan (saat ini fallback `180` hari).
2. Jam operasional & hari libur resmi (saat ini `08:00`–`16:00` WIB jeda `12:00`).
3. Batas kapasitas harian per teknisi / estimasi durasi layanan.
4. Pengaktifan filter spesialisasi teknisi & area layanan pada `/api/public/availability`.
5. Kebijakan pembatalan order `DP` (`REFUND` vs `FORFEIT`).
6. Kebijakan pembatalan order `Lunas` & potongan biaya survei/kunjungan.
7. Otorisasi, batas nominal, dan bukti transfer untuk transaksi `REFUND`.
8. Pengesahan format nomor invoice tahun berjalan (`KSB-YYMMDD-XXX` vs 4 digit).
9. Pembagian role RBAC staf saat rekrutmen operator (`operator_users`).
10. Masa retensi arsip `audit_events`.
11. Retensi backup harian terenkripsi & pre-restore snapshot.
12. Masa simpan & siklus arsip foto lapangan (`order_media`).

---

## 7. LANGKAH BERIKUTNYA MENUJU STAGING & GO-LIVE

1. **Sinkronkan kode ke GitHub** (`phase-4-production-prep` -> review -> `main`).
2. **Owner menandatangani 12 keputusan bisnis** pada `docs/phase-4/OWNER_DECISIONS_CLASSIFIED.md`.
3. **Provisioning GCP** (Cloud SQL, 2 bucket GCS + KMS, Secret Manager, Service Account) sesuai `deploy/CLOUD_SQL_GCS_SETUP_RUNBOOK.md`.
4. **Deploy ke Cloud Run Staging**, jalankan migrasi & `POST /api/admin/backup/verify` + drill restore di staging sebelum memutus traffic produksi atau mengizinkan data pelanggan asli masuk sistem.

---

## 5. Phase 5.x — Better Auth Hybrid Authentication Stage B (docs/phase-5x/)

<a id="doc-37-docs-phase-5x-authentication-audit-md"></a>
### [37] docs/phase-5x/AUTHENTICATION_AUDIT.md

**Original Path:** `docs/phase-5x/AUTHENTICATION_AUDIT.md`

# KITA SIAP BANTU — Phase 5X Authentication Source Code Audit (Stage A)

**Status Stage A:** Audit & Dokumentasi Selesai (Belum Ada Perubahan Kode Autentikasi)  
**Target Upgrade:** Better Auth Stable (`1.7.30`) + `@better-auth/passkey` (`1.7.30`) + `twoFactor` (TOTP & Recovery Codes) — Hybrid Authentication System  
**Identitas Pemilik / Admin Utama:** `zeynnn1925@gmail.com`  
**Prinsip Audit:** Seluruh temuan di bawah diverifikasi langsung dari source code, konfigurasi runtime, database preview (`/app/applet/3000/ksb_ops.sqlite`), dan pipeline test/CI saat ini.

---

## Ringkasan Eksekutif

Sistem autentikasi admin KITA SIAP BANTU saat ini mengimplementasikan dua mekanisme paralel di `server/auth.ts` dan `server.ts`:
1. **Legacy Single Passcode (`admin_passcode_hash` di `app_settings` atau env `KSB_ADMIN_PASSCODE`)** yang otomatis bertindak sebagai actor `legacy-owner` dengan role `owner`.
2. **Phase 4 Multi-Operator RBAC (`operator_users`)** berbasis `username` + password (`scryptSync`), 6 role RBAC, 15 granular permissions (`server/security/rbacPolicy.ts`), serta `session_version` revocation di `admin_sessions`.

Walaupun fondasi session hashing SHA-256, `HttpOnly` cookie, `SameSite` hardening, CSRF `Origin`/`X-Requested-With`, serta RBAC 6 role sudah kuat, terdapat **celah keamanan dan kesiapan arsitektural** yang wajib diselesaikan pada migrasi ke Better Auth:
- Tidak ada primary identity berbasis **Email** (`operator_users` hanya memiliki `username`).
- Tidak ada **MFA (TOTP + recovery codes)** maupun **Passkey/WebAuthn** (termasuk proteksi wajib agar Passkey tidak menonaktifkan/membypass kebijakan MFA).
- Endpoint `/api/admin/auth/login` membocorkan status akun nonaktif (`'Akun operator dinonaktifkan oleh administrator.'` vs `'Username atau password salah.'`) sehingga rentan account enumeration.
- Rate limiter (`AuthLockoutLimiter`) masih **in-memory `Map`** — tidak bertahan saat restart dan tidak terbagi antar instance Cloud Run.
- Database live preview `3000/ksb_ops.sqlite` berada pada skema migrasi `001–008` (`operator_users` belum ada karena `KSB_ENABLE_PHASE4_MIGRATIONS` tidak aktif dan `isProtectedLivePreviewPath()` memblokir migrasi otomatis pada folder `3000/`).
- Pipeline CI (`.github/workflows/ci.yml`) dan `Dockerfile` menjalankan `npm ci`, namun file `package-lock.json` belum tersedia di workspace (hanya `bun.lock`).

---

## Audit Komponen 1–12

### 1. Current Login and Logout Implementation
- **File Path & Relevant Functions:**
  - `server.ts`: `adminRouter.get('/auth/status')` (L1395–1413), `adminRouter.post('/auth/login')` (L1448–1531), `adminRouter.post('/auth/logout')` (L1536–1545), `adminRouter.post('/auth/change-password')` (L1547–1573).
  - `server/auth.ts`: `loginAdminWithPasscode()` (L460–505), `loginOperatorWithCredentials()` (L819–902), `logoutAdminSession()` (L559–573), `changeAdminPasscode()` (L507–557).
  - `src/store/useOpsStore.ts`: `fetchAuthStatus()` (L344–372), `loginAdmin()` (L522–560), `logoutAdmin()` (L562–577), `changeAdminPasscode()` (L579–600).
  - `src/components/AdminAuthScreen.tsx` (L33–355) & `src/components/SettingsView.tsx` (L990–1093).
- **Current Behavior:**
  - `POST /api/admin/auth/login` menerima `{ username, password, remember }` (jika `username` diisi → `loginOperatorWithCredentials`) atau `{ passcode, remember }` (`loginAdminWithPasscode`).
  - Frontend (`AdminAuthScreen.tsx` & `useOpsStore.ts`) saat ini **hanya mengirim `{ passcode, remember }`** dan belum mendukung input Email+Password, alur verifikasi TOTP/Recovery Code, maupun Passkey/WebAuthn.
  - `POST /api/admin/auth/logout` menghapus row `admin_sessions` (berdasarkan hash cookie, atau semua baris jika token kosong) dan menghapus cookie `ksb_admin_session`.
- **Security Risk:**
  1. **Account Enumeration (`server/auth.ts` L864–866 & `server.ts` L1528):** `loginOperatorWithCredentials` melempar `'Akun operator dinonaktifkan oleh administrator.'` untuk user yang valid tetapi nonaktif (berbeda dengan `'Username atau password salah.'`), sementara user role `technician` menerima HTTP `403` berbeda dari `401`, dan catch-block default di `server.ts` L1528 mengembalikan `'Passcode salah'` untuk error selain `AdminBootstrapAuthError`. Penyerang dapat melakukan enumerasi username valid vs nonaktif vs teknisi.
  2. **Legacy Single Shared Credential Risk:** Passcode tunggal (`KSB_ADMIN_PASSCODE` / `admin_passcode_hash`) langsung memberi akses penuh `owner` tanpa MFA maupun identitas email individual.
  3. **No Reauthentication Before Password/MFA Changes:** `changeAdminPasscode` hanya tersedia untuk legacy DB passcode dan tidak mendukung akun operator individual atau alur reauthentication Better Auth.
- **Recommended Correction:**
  - Gunakan Better Auth `emailAndPassword` (`enabled: true`, `disableSignUp: true`) + plugin `twoFactor` + `@better-auth/passkey` pada mount `/api/auth/*` dan tetap sediakan adapter/endpoint status terintegrasi `/api/admin/auth/status` untuk UI.
  - Standarkan seluruh respon kegagalan login (email salah, password salah, akun nonaktif, akun technician, atau user belum terdaftar) ke pesan generik tunggal dan status HTTP `401` (`'Email atau kata sandi tidak valid.'`), sambil tetap mencatat detail sebenarnya di server audit/Sentinel log.
  - Pertahankan dukungan transisi terkendali untuk login env/legacy passcode hanya jika diaktifkan secara eksplisit selama masa migrasi atau setelah admin utama ter-provision di Better Auth, lalu nonaktifkan secara bertahap sesuai Migration Plan.
- **Compatibility Impact:**
  - `tests/integration/phase4RbacAuth.test.ts` dan `tests/integration/securityHardening2B.test.ts` menguji `/api/admin/auth/login`, `/api/admin/auth/status`, dan `/api/admin/auth/logout`. Wrapper endpoint atau adapter test wajib menjaga kompatibilitas kontrak selama fase transisi sampai test suite diperbarui untuk Hybrid Auth.
- **Required Tests:**
  - Login Email+Password valid & invalid (pesan error generik identik untuk email tidak ada, password salah, akun nonaktif, dan role `technician`).
  - Logout membersihkan session di Better Auth table & cookie `ksb_admin_session` / Better Auth session cookie, serta sesi tidak dapat dipakai ulang.

---

### 2. Existing Administrator Account and Account Bootstrap
- **File Path & Relevant Functions:**
  - `server/auth.ts`: `isEnvPasscodeActive()` (L144–146), `hasStoredAdminHash()` (L148–150), `isAdminSetupNeeded()` (L152–155), `requiresBootstrapTokenForSetup()` (L157–165), `claimInitialAdminPasscode()` (L379–458), `createOperatorUserTx()` (L941–1033).
  - `server/security/startupConfig.ts`: `assertProductionSecurityConfig()` (L33–81).
  - `server.ts`: `adminRouter.post('/auth/setup')` (L1415–1446).
  - Preview SQLite DB (`/app/applet/3000/ksb_ops.sqlite`): inspeksi read-only menunjukkan `app_settings` kosong (`[]`) dan tabel `operator_users` belum ada di DB preview.
- **Current Behavior:**
  - Jika `KSB_ADMIN_PASSCODE` tidak disetel dan `admin_passcode_hash` kosong dan belum ada operator aktif, `getAuthStatusSummary` mengembalikan `needsSetup: true` sehingga UI menampilkan form setup awal (`POST /api/admin/auth/setup`) yang diproteksi `KSB_ADMIN_BOOTSTRAP_TOKEN` di mode produksi.
  - Belum ada akun admin dengan identitas email `zeynnn1925@gmail.com` pada `ba_user` / `operator_users`.
- **Security Risk:**
  1. **Public Bootstrap Exposure if Misconfigured:** Meskipun di produksi membutuhkan `KSB_ADMIN_BOOTSTRAP_TOKEN`, di lingkungan non-prod atau saat token bocor endpoint `/auth/setup` mengizinkan klaim akun `owner` tanpa verifikasi email atau MFA.
  2. **No Public Registration Guard on Better Auth:** Tanpa `disableSignUp: true` dan middleware block eksplisit, endpoint bawaan Better Auth (`/api/auth/sign-up/email`) akan membuka registrasi publik.
- **Recommended Correction:**
  - Konfigurasikan Better Auth dengan `emailAndPassword: { enabled: true, disableSignUp: true }` **dan** pasang middleware Express fail-closed sebelum `toNodeHandler(auth)` yang menolak semua request ke `/api/auth/sign-up/*` dengan `403`.
  - Sediakan provisioning CLI/bootstrap admin terotorisasi (seperti `KSB_BOOTSTRAP_ADMIN_EMAIL=zeynnn1925@gmail.com` dengan initial password one-time / `KSB_ADMIN_BOOTSTRAP_TOKEN` atau CLI script aman) agar hanya admin pre-provisioned yang dapat dibuat, dan tetap jaga `operator_users` sinkron sebagai anchor RBAC.
- **Compatibility Impact:**
  - `/api/admin/auth/setup` di `tests/integration/securityHardening2B.test.ts` perlu tetap terdefinisi/teruji atau dimigrasikan secara eksplisit agar perilaku production startup guard (`validateAdminProductionStartup`) tetap fail-fast.
- **Required Tests:**
  - Penolakan `POST /api/auth/sign-up/email` (`403`/`404`).
  - Bootstrap pre-provisioned admin `zeynnn1925@gmail.com` dengan role `owner` berhasil tanpa membuka registrasi publik.
  - Production startup fail-fast menolak boot jika `BETTER_AUTH_SECRET` / `KSB_SESSION_SECRET` < 32 karakter atau tidak ada admin aktif maupun bootstrap secret yang valid.

---

### 3. Password Hashing and Verification
- **File Path & Relevant Functions:**
  - `server/auth.ts`: `hashPasscode()` (L110–114), `verifyPasscodeHash()` (L116–129), `verifyEnvPasscode()` (L131–142), `loginOperatorWithCredentials()` (L835, L861).
- **Current Behavior:**
  - Password/passcode di-hash menggunakan Node `crypto.scryptSync(plain, saltHex16Bytes, 64)` dengan format penyimpanan string `<32-hex-salt>:<128-hex-derived-key>`.
  - `loginOperatorWithCredentials()` dan `claimInitialAdminPasscode()` memanggil `.trim()` pada password (`String(password ?? '').trim()`).
  - Verifikasi menggunakan `crypto.timingSafeEqual`.
- **Security Risk:**
  1. **Format Hash Tidak Kompatibel dengan Better Auth:** Better Auth secara default memakai `@noble/hashes/scrypt` (atau `password.hash`/`password.verify` kustom). String `<32-hex-salt>:<128-hex-key>` dari Node `crypto.scryptSync` (dengan parameter N=16384, r=8, p=1 namun encoding hex salt 16-char vs 32-char) dapat memicu ketidakcocokan verifikasi bila disalin langsung tanpa verifikasi format/wrapper atau kontrol migrasi hash.
  2. **Password Trimming Mutation:** `.trim()` pada password secara diam-diam mengubah input password asli user, yang tidak sesuai praktik terbaik NIST SP 800-63B dan berbeda dengan Better Auth.
  3. **Password Policy Minimal:** Saat ini hanya memvalidasi panjang `8–128` karakter tanpa kebijakan minimum yang konsisten pada skema akun admin produksi.
- **Recommended Correction:**
  - Gunakan password hashing bawaan Better Auth (`scrypt` bawaan Better Auth) untuk seluruh akun baru (`account.password`).
  - Untuk akun legacy `operator_users` yang sudah ada: jalankan strategi **Controlled Hash Migration / Verification**:
    - Opsi 1 (Transparent Upgrade on Verified Legacy Login): jika user `operator_users` belum memiliki `ba_account` atau masih berformat legacy `salt:hex`, verifikasi sekali via `verifyPasscodeHash` pada server, lalu **langsung re-hash menggunakan Better Auth password hasher** ke `ba_account` (atau tandai `mustResetPassword` jika hash korup/invalid).
    - Opsi 2 (Controlled Reset): akun yang tidak dapat dimigrasi otomatis diwajibkan reset terkontrol oleh `owner` / CLI bootstrap.
  - Hentikan pemanggilan `.trim()` pada field `password` di Better Auth.
- **Compatibility Impact:**
  - Hash lama di `operator_users.password_hash` tidak hilang; tetap terbaca sebagai fallback read-only satu kali saat migrasi terkontrol atau saat dual-verify sebelum dihapus.
- **Required Tests:**
  - Verifikasi password baru menggunakan Better Auth hashing (`scrypt`), penolakan password salah dalam constant-time, penolakan password < 8 / > 128 karakter, dan uji migrasi/re-hash terkontrol dari format legacy `salt:hex` ke akun Better Auth tanpa merusak role/userId.

---

### 4. Session Creation, Validation, Expiry, and Revocation
- **File Path & Relevant Functions:**
  - `server/auth.ts`: `PERSISTENT_SESSION_TTL_MS` (24 jam, L18), `BROWSER_SESSION_TTL_MS` (12 jam, L19), `issueServerAdminSession()` (L185–226), `resolveAuthenticatedAdminActor()` (L228–325), `updateOperatorRoleTx()` (L1035–1121), `setOperatorActiveTx()` (L1123–1214), `revokeOperatorSessionsTx()` (L1216–1278).
  - `server/db/database.ts`: tabel `admin_sessions` (L355–361).
  - `server/db/migrations/phase4SqliteMigrations.ts`: penambahan kolom `operator_user_id`, `role_snapshot`, `session_version` (L65–84).
- **Current Behavior:**
  - Session token 32-byte random `base64url` disimpan sebagai `sha256Hex(token)` di `admin_sessions`.
  - Validasi setiap request admin mengecek `expires_at > nowISO`, lalu membaca `operator_users` untuk memastikan `is_active === 1` dan `session_version` cocok.
  - Perubahan role, deaktivasi akun, atau `revoke-sessions` menaikkan `session_version` dan menghapus row `admin_sessions`.
- **Security Risk:**
  1. **Tidak Ada Session Binding Metadata / Active Session List UI:** Tabel `admin_sessions` tidak menyimpan `ip_address`, `user_agent`, atau `amr` (Authentication Methods Reference — misal apakah MFA sudah terverifikasi).
  2. **Tidak Ada Tracking MFA Verification State pada Session Saat Passkey/Password Dipakai:** Tanpa klaim/state terverifikasi MFA pada session, endpoint sensitif atau login via metode alternatif berisiko menganggap session sudah memenuhi syarat MFA padahal MFA belum diverifikasi.
  3. **Absolute vs Idle Expiry & Session Rotation on Privilege/Auth Upgrade:** Saat user menyelesaikan verifikasi TOTP/Passkey atau mengubah password, session lama wajib dirotasi/direvokasi (`revokeOtherSessions`).
- **Recommended Correction:**
  - Pindahkan pengelolaan session cookie & tabel session inti ke Better Auth (`ba_session`: `token`, `expiresAt`, `ipAddress`, `userAgent`, `userId`) + kolom/tabel extension `ksb_session_assurance` (atau custom field session) yang mencatat `mfaVerifiedAt`, `authMethod` (`password+totp` / `passkey+totp` / `passkey`), dan `sessionVersionSnapshot`.
  - Sinkronkan `revokeOperatorSessionsTx`, `updateOperatorRoleTx`, dan `setOperatorActiveTx` untuk **secara atomik menghapus baris di `ba_session`** milik user terkait DAN menaikkan `operator_users.session_version`, sehingga pencabutan sesi langsung efektif seketika di seluruh request (`resolveAuthenticatedAdminActor`).
  - Terapkan rotasi/pencabutan sesi lama saat perubahan password, perubahan konfigurasi MFA, regenerasi recovery codes, atau revokasi passkey.
- **Compatibility Impact:**
  - `requireAdminAuth` di `server.ts` wajib membaca session Better Auth melalui `auth.api.getSession({ headers })` **lalu** memvalidasi status `operator_users` (`is_active`, `role`, `session_version`) dan status **MFA policy compliance** sebelum mengisi `req.adminActor`.
- **Required Tests:**
  - Session expiry (cookie/session kedaluwarsa ditolak `401`).
  - Immediate revocation saat `revoke-sessions`, perubahan role, atau deaktivasi akun diuji terhadap sesi Better Auth aktif.
  - Pencabutan sesi lain saat ganti password / regenerasi recovery code.

---

### 5. Cookie Configuration and CSRF Protection
- **File Path & Relevant Functions:**
  - `server.ts`: `ADMIN_SESSION_COOKIE = 'ksb_admin_session'` (L177), `buildAdminCookieFlags()` (L449–457), `setAdminSessionCookie()` (L459–471), `clearAdminSessionCookie()` (L473–479), `isSameOriginMutationAllowed()` (L481–532), `requireAdminAuth()` (L538–593).
- **Current Behavior:**
  - Di produksi (`IS_PROD = true`): cookie HTTPS memakai `; HttpOnly; Secure; SameSite=Strict` dan mengabaikan header spoof `Sec-Fetch-Site` / `X-KSB-Embedded`.
  - Di non-prod HTTPS (AI Studio preview iFrame): memakai `; HttpOnly; Secure; SameSite=None; Partitioned`.
  - Mutasi pada `/api/admin/*` (di bawah `requireAdminAuth`) memeriksa `isSameOriginMutationAllowed(req)` (validasi `Origin` / `Referer` + `X-Requested-With: KSB-CRM`).
- **Security Risk:**
  1. **Pre-Auth Routes Tidak Melewati `isSameOriginMutationAllowed`:** `POST /api/admin/auth/login` dan `POST /api/admin/auth/setup` didaftarkan **sebelum** `adminRouter.use(requireAdminAuth)` sehingga tidak melewati cek CSRF custom (`Origin`/`X-Requested-With`). Login CSRF (memaksa browser admin login ke akun penyerang) belum terblokir di `/auth/login`.
  2. **Ketidaksinkronan Cookie Flags Better Auth di Preview iFrame vs Production:** Secara default Better Auth menggunakan `SameSite=Lax`. Di dalam AI Studio Preview (`<iframe>`), `SameSite=Lax` akan ditolak browser untuk request cookie lintas-frame kecuali menggunakan `SameSite=None; Secure; Partitioned` saat non-prod HTTPS, sementara di produksi wajib `SameSite=Strict; Secure; HttpOnly`!
  3. **Passkey Origin & RP ID Validation:** WebAuthn wajib mencocokkan `rpID` dan `origin` secara ketat terhadap domain yang terkonfigurasi (`BETTER_AUTH_URL` / `PUBLIC_BASE_URL`) dan menolak origin asing.
- **Recommended Correction:**
  - Konfigurasikan Better Auth `advanced`:
    - `useSecureCookies`: aktif di production/HTTPS.
    - `defaultCookieAttributes`: `{ httpOnly: true, secure: true/dynamic, sameSite: IS_PROD ? 'strict' : 'none', partitioned: !IS_PROD }`, dengan prefix cookie spesifik KSB (mis. `ksb_auth`).
    - `trustedOrigins`: daftar strict origin yang diizinkan (`BETTER_AUTH_URL`, `PUBLIC_BASE_URL`, dan saat `!IS_PROD` origin preview lokal yang valid — **tidak pernah wildcard `*`**).
  - Pasang guard `isSameOriginMutationAllowed` (validasi `Origin`/`Referer`) pada seluruh mutasi `/api/auth/*` (POST/PATCH/DELETE) sebelum diteruskan ke `toNodeHandler(auth)` agar terlindung dari Login-CSRF dan 2FA/Passkey-CSRF.
- **Compatibility Impact:**
  - Test `securityHardening2B.test.ts` yang memverifikasi `SameSite=Strict; Secure; HttpOnly` di prod HTTPS dan `SameSite=None; Secure; Partitioned` di dev HTTPS serta penolakan cross-origin `Origin`/`Referer` tetap harus lulus 100%.
- **Required Tests:**
  - Verifikasi atribut cookie Better Auth (`HttpOnly`, `Secure`, `SameSite=Strict` di prod, `SameSite=None; Partitioned` di preview HTTPS).
  - Penolakan mutasi `/api/auth/*` dan `/api/admin/*` dari `Origin` atau `Referer` lintas-domain (`403`).
  - Penolakan callback/registration WebAuthn dari untrusted origin.

---

### 6. Login Rate Limiting and Trusted Proxy Configuration
- **File Path & Relevant Functions:**
  - `server/security/rateLimiter.ts`: `SlidingWindowRateLimiter` (L7–73), `AuthLockoutLimiter` (L87–191).
  - `server/security/startupConfig.ts`: `resolveTrustProxyConfig()` (L3–21).
  - `server.ts`: `adminLoginLockouts`, `adminSetupLockouts`, `adminChangePassLockouts` (L231–248), `getClientIp()` (L418–420), `isHttpsRequest()` (L422–428), login lockout check (L1449–1525).
- **Current Behavior:**
  - `resolveTrustProxyConfig()` default `1` (1 hop GFE/Cloud Run) saat runtime dan `false` saat `VITEST`/`test`.
  - `AuthLockoutLimiter` memblokir IP selama 15 menit setelah 5 kegagalan dalam window 1 menit, menggunakan `Map` di memori proses Node.js (`maxEntries = 10_000`).
  - `isHttpsRequest(req)` memeriksa `req.secure || fwdProto === 'https'` langsung dari header `x-forwarded-proto`.
- **Security Risk:**
  1. **In-Memory Rate Limit Tidak Shared Antar Instance Cloud Run:** Pada multi-instance Cloud Run, penyerang dapat mencoba `5 × N` kali percobaan brute force di `N` container sebelum terkunci, dan state lockout hilang saat instance scale-down/restart.
  2. **Keying Hanya Berdasarkan IP (`getClientIp(req)`):** Penyerang dengan botnet multi-IP dapat menebak password 1 email tanpa memicu IP lockout, dan sebaliknya 1 IP kantor/NAT yang gagal dapat mengunci semua admin lain.
  3. **Spoofing `x-forwarded-proto` Saat `trustProxy = false`:** `isHttpsRequest` di `server.ts` L423–427 membaca `req.header('x-forwarded-proto')` secara manual meskipun `trustProxy` diset `false` (Express sudah mengatur `req.protocol` / `req.secure` berdasarkan `trust proxy`; membaca header mentah saat untrusted proxy memberi celah downgrade/spoof logika cookie di lingkungan non-proxy).
  4. **Missing Dedicated Rate Limit pada TOTP, Recovery Code & Passkey Endpoints:** Better Auth memiliki default rate limit (`/two-factor/*` 3 req/10s), namun perlu dipastikan penyimpanan rate limit memakai **database storage** (`rateLimit.storage: 'database'`) dan terhubung ke KSB Sentinel alert!
- **Recommended Correction:**
  - Aktifkan `rateLimit: { enabled: true, storage: 'database', modelName: 'ba_rate_limit', customRules: ... }` di Better Auth agar seluruh endpoint auth (`/sign-in/email`, `/two-factor/*`, `/passkey/*`, `/change-password`) berbagi counter secara persisten di SQLite/PostgreSQL.
  - Tambahkan rate limit komposit (**IP + normalized email hash**) serta lockout logging ke `sentinel_security_alerts` (`brute_force`, `suspicious_login`).
  - Perbaiki `isHttpsRequest(req)` agar hanya mempercayai `x-forwarded-proto` jika `app.get('trust proxy')` aktif (atau gunakan `req.secure` yang sudah divalidasi Express `trust proxy`).
- **Compatibility Impact:**
  - Tabel baru `ba_rate_limit` dibutuhkan di SQLite & target Postgres (`postgresTargetSchema.ts` / migrasi Phase 5X). Test `securityHardening2B.test.ts` tetap harus memicu `429` setelah 5 kali gagal.
- **Required Tests:**
  - Brute-force lockout `429` pada login Email+Password, verifikasi TOTP (`/two-factor/verify-totp`), recovery code (`/two-factor/verify-backup-code`), dan change-password.
  - Uji persisten rate limit antar instance app (2 instance `createApp()` berbagi DB SQLite yang sama).
  - Verifikasi spoof `X-Forwarded-For` diabaikan saat `trustProxy: false` dan dihormati hanya 1 hop saat `trustProxy: 1`.

---

### 7. Existing RBAC and Permission Middleware
- **File Path & Relevant Functions:**
  - `server/security/rbacPolicy.ts`: `ALL_RBAC_ROLES` (6 role, L50–57), `ALL_RBAC_PERMISSIONS` (15 izin, L59–75), `CANDIDATE_ROLE_PERMISSIONS` (L86–124), `isOperatorSessionValid()` (L126–141), `assertAuthorized()` (L155–210), `assertRoleAssignmentAllowed()` (L226–268).
  - `server.ts`: `requireAdminAuth` (L538–593), `requirePermission()` (L595–642), `assertReqPermission()` (L644–682), `/api/admin/operators*` (L1575–1704).
- **Current Behavior:**
  - RBAC KSB memisahkan 6 role (`owner`, `administrator`, `finance`, `customer_service`, `operations`, `technician`) dengan least-privilege matrix ketat (mis. hanya `owner` & `finance` yang bisa `orders.refund_approve`; hanya `owner` yang bisa `backups.manage` atau memodifikasi role `owner`; `technician` diblokir dari panel admin dan hanya memakai `/api/tech/*`).
  - Setiap pelanggaran RBAC mencatat `RBAC_ACCESS_DENIED` di `audit_events` dan `sentinel_security_alerts` (`privilege_escalation` atau `unauthorized_access`).
- **Security Risk:**
  1. **Risiko Penggantian atau Duplikasi Role oleh Plugin Better Auth Admin:** Menggunakan `admin()` plugin Better Auth berisiko menimpa/membypass matrix 6 role & 15 izin KSB atau aturan `OWNER_PROTECTED` / `SELF_ROLE_MODIFICATION_FORBIDDEN`.
  2. **Role Sync Drift:** Jika `ba_user` memiliki kolom `role` terpisah dari `operator_users.role`, ketidaksinkronan dapat menimbulkan celah otorisasi.
  3. **Passkey/MFA Enrollment vs Role Sensitivity:** Role berkekuatan tinggi (`owner`, `administrator`, `finance`) wajib mematuhi kebijakan MFA tanpa celah bypass dari perubahan metode auth.
- **Recommended Correction:**
  - **Jangan gunakan Better Auth `admin()` plugin** untuk RBAC bisnis. Jadikan **`operator_users` + `server/security/rbacPolicy.ts` sebagai satu-satunya source of truth** otorisasi bisnis.
  - Hubungkan `ba_user.id` ↔ `operator_users.auth_user_id` (relasi 1:1 opsional/unique) dan selalu resolve `role`, `is_active`, `session_version` dari `operator_users` di `requireAdminAuth`.
  - Pertahankan 100% seluruh endpoint `/api/admin/operators*`, `assertRoleAssignmentAllowed`, dan `requirePermission`.
- **Compatibility Impact:**
  - Zero breaking change pada seluruh 15 permission, endpoint bisnis, data masking financial (`orders.view_financials`), dan Portal Teknisi (`/api/tech/*`).
- **Required Tests:**
  - Seluruh matriks `phase4RbacAuth.test.ts` (6 role, anti-escalation `PRIVILEGE_ESCALATION_BLOCKED`, `SELF_ROLE_MODIFICATION_FORBIDDEN`, `OWNER_PROTECTED`, technician portal block `401/403`, immediate revocation).

---

### 8. Audit Logging and Immutable Audit Events
- **File Path & Relevant Functions:**
  - `server/db/database.ts`: tabel `audit_events` (L129–138, 202–216) + trigger `trg_audit_events_prevent_update` & `trg_audit_events_prevent_delete` (L534–544).
  - `server/auth.ts`: `recordRbacSecurityAuditEvent()` (L788–817).
  - `server/sentinel/securityDetector.ts`: `recordSecurityAlert()` (L114–177) & `sentinelStore.ts`: `appendSentinelAuditTrail()`.
  - `server/security/logger.ts`: `redactSensitive()`.
  - `server/db/migrations/postgresTargetSchema.ts`: `audit_events` CHECK `('order', 'tariff', 'customer', 'technician', 'system', 'rbac', 'rbac_security')` (L225).
- **Current Behavior:**
  - Tabel `audit_events` bersifat append-only di tingkat engine SQLite via trigger `BEFORE UPDATE` & `BEFORE DELETE`.
  - Di SQLite `audit_events.entity_type` hanya mengizinkan `('order', 'tariff', 'customer', 'technician', 'system')`, sehingga `recordRbacSecurityAuditEvent` menulis `entity_type = 'system'`.
  - Kejadian auth dicatat sebagai `CLAIM_ADMIN_PASSCODE`, `ADMIN_LOGIN`, `CHANGE_ADMIN_PASSCODE`, `ADMIN_LOGOUT`, dan `RBAC_*`.
- **Security Risk:**
  1. **Belum Ada Audit Event Khusus MFA & Passkey:** Aktivasi TOTP, gagal verifikasi TOTP, penggunaan/regenerasi recovery code, pendaftaran passkey, autentikasi passkey, dan pencabutan passkey belum tercatat dalam `audit_events` dan `sentinel_security_alerts`.
  2. **Potensi Kebocoran Token/Secret ke Log:** Jika payload auth hook Better Auth dicatat mentah ke audit/log tanpa `redactSensitive` / `sanitizeEvidenceObject`, secret TOTP, recovery code plaintext, atau session token bisa bocor.
  3. **SQLite vs Postgres Entity Type Drift:** `postgresTargetSchema.ts` mengizinkan `'rbac'` dan `'rbac_security'`, sedangkan SQLite `audit_events` belum (semua masih pakai `'system'`).
- **Recommended Correction:**
  - Pasang Better Auth `databaseHooks` / `hooks.after` untuk memancarkan event terstruktur ke `audit_events` (`entity_type = 'system'`, tetap kompatibel dengan trigger DB-03 SQLite) dan ke `sentinel_security_alerts` (`brute_force`, `suspicious_login`, `unauthorized_access`, `csrf_session_abuse`) **setelah disanitasi** (tidak pernah mencatat password, token, secret TOTP, maupun recovery codes).
  - Tambahkan action audit: `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILED`, `AUTH_LOGOUT`, `AUTH_MFA_ENROLL_STARTED`, `AUTH_MFA_ENABLED`, `AUTH_MFA_VERIFIED`, `AUTH_MFA_FAILED`, `AUTH_MFA_RECOVERY_USED`, `AUTH_MFA_RECOVERY_REGENERATED`, `AUTH_PASSKEY_REGISTERED`, `AUTH_PASSKEY_REVOKED`, `AUTH_PASSKEY_LOGIN`, `AUTH_PASSWORD_CHANGED`.
- **Compatibility Impact:**
  - Tidak mengubah tabel atau trigger `audit_events` yang sudah ada (menjaga DB-03 tetap 100% utuh).
- **Required Tests:**
  - Verifikasi bahwa trigger `DB-03` tetap menolak `UPDATE`/`DELETE` pada `audit_events`.
  - Verifikasi setiap alur auth/MFA/passkey menghasilkan entri `audit_events` yang bebas dari secret/password/TOTP URI/recovery code plaintext.

---

### 9. Google OAuth and Google Sheets Integration
- **File Path & Relevant Functions:**
  - `src/lib/googleAuth.ts`: `SCOPES` (L12–18), `googleSignIn()` (L159–205), `getAccessToken()` (L207–214), `logout()` (L221–231).
  - `server/integrations/googleSheetsMirror.ts`: `parseServiceAccountCreds()` (L56–82), `getServiceAccountAccessToken()` (L127–181), `processSheetsQueueTick()` (sync worker).
  - `server.ts`: route `/api/admin/sheets-mirror/*`, `/api/admin/sheets/import-orders`, dan header CSP `script-src`, `connect-src`, `frame-src` untuk `accounts.google.com` & `sheets.googleapis.com` (L374, L384).
- **Current Behavior:**
  - Google OAuth di browser menggunakan Google Identity Services (`gis/client`) **secara terpisah** dari sesi login CRM Admin, menyimpan token akses Google Workspace hanya di memori JS (`cachedAccessToken`) dengan scope minimal (`openid`, `email`, `profile`, `drive.metadata.readonly`, `spreadsheets`).
  - Google Sheets Mirror di backend memakai Service Account RS256 untuk mirror satu arah ke spreadsheet target `KSB_SHEETS_SPREADSHEET_ID`.
- **Security Risk:**
  1. **Risiko Cross-Contamination Jika Better Auth Mengaktifkan `socialProviders.google`:** Jika Better Auth ikut mengkonfigurasi Google OAuth client atau memakai path/cookie yang bertabrakan dengan GIS client, atau mencoba mengubah CSP / `firebase-applet-config.json`, integrasi Google Sheets yang sudah diverifikasi bisa terganggu atau token Workspace bisa disalahartikan sebagai admin login.
  2. **Risiko Regresi CSP:** Mengubah header CSP `/admin` tanpa mempertahankan `https://accounts.google.com/gsi/client`, `https://www.googleapis.com`, dan `https://sheets.googleapis.com` akan mematahkan Google Sheets sync manual.
- **Recommended Correction:**
  - **Isolasi Total:** Jangan aktifkan `socialProviders.google` di Better Auth. Google Identity Services (`src/lib/googleAuth.ts`) dan `googleSheetsMirror.ts` **tidak boleh disentuh**, tidak mengubah scope, client ID, spreadsheet ID, maupun struktur sheet.
  - Login admin tetap eksklusif memakai Better Auth Credential (Email+Password+TOTP) dan Passkey (WebAuthn), terpisah sepenuhnya dari token Google Workspace di browser.
  - Pertahankan seluruh directive CSP Google pada route `/` dan `/admin`.
- **Compatibility Impact:**
  - Nol perubahan pada alur Google Sheets & OAuth Workspace yang sudah terverifikasi.
- **Required Tests:**
  - Test `tests/db/immutabilityAndBackupSecurity.test.ts` (uji `SCOPES` minimal) dan `tests/integration/googleSheetsMirror.test.ts` tetap lulus tanpa modifikasi.
  - Uji header CSP `/admin` tetap mengizinkan `accounts.google.com`, `googleapis.com`, dan `sheets.googleapis.com`.

---

### 10. SQLite Schema and Existing Migrations
- **File Path & Relevant Functions:**
  - `server/db/database.ts`: `MIGRATIONS` (001–008, L55–605), `getDb()` (L794–819).
  - `server/db/migrationEngine.ts`: `isProtectedLivePreviewPath()` (L37–42), `assertNotActiveLivePreviewDb()` (L44–58), `runCheckedMigrations()` (L115–245).
  - `server/db/migrations/phase3SqliteMigrations.ts`: `009–012`.
  - `server/db/migrations/phase4SqliteMigrations.ts`: `013_rbac_operator_users` (L9–108), `014_reporting_and_audit_indexes` (L33–52).
  - `server/db/migrations/postgresTargetSchema.ts`: DDL target PostgreSQL 16 (L10–437).
- **Current Behavior:**
  - `database.ts` L809–814 hanya menjalankan `bootstrapPhase4Schema(db)` apabila `KSB_ENABLE_PHASE4_MIGRATIONS === '1'` **DAN** `!isProtectedLivePreviewPath(dbPath)` (path tidak di dalam `./3000/`).
  - Pemeriksaan live DB `/app/applet/3000/ksb_ops.sqlite` membuktikan bahwa tabel saat ini adalah `001–008` + tabel sentinel? (Catatan: bahkan `operator_users` belum terbuat di `3000/ksb_ops.sqlite`).
  - `server/db/backup.ts` L573–580 memblokir key top-level sensitif (`admin_passcode_hash`, `operator_users`, `admin_sessions`) dari file backup agar kredensial tidak bocor lewat export JSON.
- **Security Risk:**
  1. **Risiko CLI `npx auth migrate` Destruktif terhadap DB Preview / Migration Checksum:** Menjalankan CLI migrasi otomatis Better Auth langsung pada SQLite bisa melewati `schema_migrations`, mengabaikan `isProtectedLivePreviewPath()`, atau tidak tercatat pada target schema Postgres (`postgresTargetSchema.ts`).
  2. **Risiko Kebocoran Kolom/Tabel Auth Baru di Backup (`server/db/backup.ts`):** `verifyBackupBundle` memeriksa key terlarang lama (`operator_users`, `admin_sessions`), tetapi belum memasukkan key tabel auth baru (`ba_user`, `ba_session`, `ba_account`, `ba_two_factor`, `ba_passkey`) ke daftar larangan kebocoran secret.
  3. **Kompatibilitas PostgreSQL 16 (Jalur A):** Jika nama tabel/kolom Better Auth dibuat berbeda antara SQLite dan Postgres, adapter Postgres (`pg`) pada fase berikutnya akan rusak.
- **Recommended Correction:**
  - Gunakan **migrasi SQL aditif deterministik yang dikelola di repo** (`015_better_auth_hybrid_schema` pada SQLite migration & DDL padanan pada `postgresTargetSchema.ts` saat user menyetujui perubahan skema Postgres) — **jangan biarkan Better Auth CLI memodifikasi DB preview `3000/` secara otomatis**.
  - Tetapkan prefix tabel eksplisit dan portabel (`ba_user`, `ba_session`, `ba_account`, `ba_verification`, `ba_two_factor`, `ba_passkey`, `ba_rate_limit`) via opsi `modelName` di konfigurasi Better Auth sehingga identik di SQLite maupun PostgreSQL 16 (`TEXT`, `INTEGER`/`BOOLEAN`, `TIMESTAMP`/`TEXT`).
  - Tambahkan tabel auth baru ke `forbiddenTopKeys` di `server/db/backup.ts` (`verifyBackupBundle`) agar secret TOTP/password hash/passkey private metadata tidak pernah terekspor ke backup JSON.
- **Compatibility Impact:**
  - Membutuhkan kejelasan mekanisme penyimpanan auth saat running di DB isolated/test/staging vs aturan proteksi `3000/` (di preview `3000/`, auth metadata tidak boleh di-reset; perubahan skema aditif hanya dilakukan sesuai aturan migrasi aman & persetujuan user sebelum menyentuh `3000/`).
- **Required Tests:**
  - Uji idempotensi migrasi `015` (precondition, postcondition, `PRAGMA integrity_check = ok`, `PRAGMA foreign_key_check` kosong).
  - Uji `verifyBackupBundle()` menolak bundle yang menyisipkan `ba_account`, `ba_two_factor`, `ba_session`, atau `passkey`.

---

### 11. Express 4 Middleware Ordering
- **File Path & Relevant Functions:**
  - `server.ts`: `createApp()` (L203–3037):
    1. L226–227: `app.disable('x-powered-by')`, `app.set('trust proxy', trustProxy)`
    2. L228: `app.use(requestCorrelationMiddleware)`
    3. L229: `app.use(express.json({ limit: '3mb' }))`
    4. L300–351: Sentinel HTTP metrics & SQLi probe filter (`detectSqlInjectionInRequest`)
    5. L354–416: Global Security Headers & route-scoped CSP
    6. L779–801: `/api/health`, `/api/ready`
    7. L806–1018: `/api/public/*`
    8. L1023–1107: `/api/webhooks/leads`
    9. L1112–1387: `/api/tech/*`
    10. L1392–2937: `/api/admin/*` (`requireAdminAuth` di L1534)
    11. L2946–3023: Unknown `/api` 404 & centralized error handler
    12. L3042–3100: Vite dev middleware / `dist` static serving & entry HTML
- **Current Behavior:**
  - `express.json({ limit: '3mb' })` dipasang secara global di L229 sebelum router mana pun.
  - Security headers dan `requestCorrelationMiddleware` dipasang di level `app`.
- **Security Risk:**
  1. **Express 4 Stream Consumption Bug dengan Better Auth:** Jika `toNodeHandler(auth)` dari `better-auth/node` dipasang **setelah** `app.use(express.json())`, Express sudah mengonsumsi body stream `req`, menyebabkan request handler Better Auth (`/api/auth/sign-in/email`, `/api/auth/two-factor/*`, `/api/auth/passkey/*`) gagal membaca body atau hang/error.
  2. **Bypass Filter Keamanan jika `/api/auth/*` Dipasang Sebelum Security Headers:** Jika `toNodeHandler(auth)` ditaruh di posisi L229 tanpa memindahkan Security Headers & Correlation ID ke atasnya, endpoint `/api/auth/*` akan kehilangan `X-Frame-Options: DENY`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Request-Id`, dan pengecekan Origin/CSRF!
- **Recommended Correction:**
  - Susun ulang urutan middleware Express 4 di `server.ts` secara presisi:
    1. `app.disable('x-powered-by')` + `app.set('trust proxy', trustProxy)`
    2. `requestCorrelationMiddleware`
    3. Global Security Headers & route-scoped CSP + `Cache-Control: no-store` untuk `/api/auth/*`, `/api/admin/*`, `/api/tech/*` (tidak membaca `req.body`, aman dijalankan sebelum body parser)
    4. Guard khusus `/api/auth/*` (sebelum `toNodeHandler` & sebelum `express.json()`):
       - HTTP metrics & `detectSqlInjectionInRequest(req)` pada `req.query`
       - **Hard-block `/api/auth/sign-up/*`** (`403 Forbidden`)
       - **Same-Origin / CSRF Origin-Referer verification** untuk semua mutasi (`POST`, `PUT`, `PATCH`, `DELETE`) ke `/api/auth/*`
       - Rate limit / lockout pre-check
    5. `app.all('/api/auth/*', toNodeHandler(auth))` (langsung menangani stream raw request Better Auth)
    6. `app.use(express.json({ limit: '3mb' }))` (untuk semua route Express non-Better-Auth)
    7. SQLi body scanner + `/api/health`, `/api/ready`, `/api/public`, `/api/webhooks`, `/api/tech`, `/api/admin`
- **Compatibility Impact:**
  - Tidak mengubah path maupun perilaku endpoint `/api/public/*`, `/api/webhooks/*`, `/api/tech/*`, `/api/admin/*`, maupun Vite dev middleware.
- **Required Tests:**
  - Verifikasi `POST /api/auth/sign-in/email`, `POST /api/auth/two-factor/*`, dan endpoint passkey menerima payload JSON normal tanpa stream hang (`express.json()` tidak mendahului `toNodeHandler`).
  - Verifikasi response `/api/auth/*` tetap memiliki header `Cache-Control: no-store`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, dan `X-Request-Id`.

---

### 12. Existing Tests and CI Pipeline
- **File Path & Relevant Functions:**
  - `.github/workflows/ci.yml` (L1–34): Node 22, `npm ci`, `npm run lint`, `npm run build`, `npm test`.
  - `package.json`: Vite 8, TypeScript 7 (`tsc --noEmit`), Vitest 5 (26 test files, 89 tests), `scripts/build-server.mjs` (`esbuild` dengan `packages: 'external'`, `target: 'node22'`, `format: 'esm'`).
  - `Dockerfile`: multi-stage build `node:22-slim`, `COPY package.json package-lock.json ./`, `RUN npm ci`.
- **Current Behavior:**
  - Semua 26 file test (89 tests) saat ini lulus di `vitest run` (`environment: 'node'`).
  - **Temuan Kritis Repo:** File `package-lock.json` **tidak ada di root workspace** (`bun.lock` ada), padahal baik `.github/workflows/ci.yml` maupun `Dockerfile` memanggil `npm ci`.
  - `scripts/build-server.mjs` membundle `server.ts` dengan `packages: 'external'`, sehingga dependensi npm baru (`better-auth`, `@better-auth/passkey`) harus ada di `dependencies` (bukan `devDependencies`) di `package.json` agar ikut terpasang di stage runtime `Dockerfile` (`npm ci --omit=dev`).
- **Security Risk:**
  1. **CI & Docker Build Failure Risk:** Tanpa `package-lock.json` yang sinkron setelah instalasi `better-auth` dan `@better-auth/passkey`, `npm ci` di GitHub Actions dan Docker build akan gagal.
  2. **Better Auth Native/Runtime Dependency Check:** Menggunakan `better-auth` dengan `node:sqlite` (`DatabaseSync` bawaan Node 22) menghindari kompilasi native C++ `better-sqlite3` di `node:22-slim`, menjaga image produksi tetap ramping dan deterministik.
- **Recommended Correction:**
  - Setelah mendapat persetujuan menuju Stage B, instal `better-auth` dan `@better-auth/passkey` (versi stabil non-beta `1.7.30`) ke `dependencies` via `install_applet_package` agar `package.json` dan lockfile tetap valid, serta pastikan `package-lock.json` ada sebelum push ke GitHub CI / Cloud Build.
  - Pertahankan `node:sqlite` (`DatabaseSync`) sebagai driver SQLite untuk Better Auth (atau dialect wrapper ringan yang terbukti ter-kompilasi di TypeScript 7 & `node:22`).
- **Compatibility Impact:**
  - Seluruh test lama (`tests/unit/*`, `tests/integration/*`, `tests/db/*`) harus tetap hijau bersama tambahan suite uji khusus Better Auth Hybrid Auth (email/password, TOTP, recovery codes, passkey, anti-bypass MFA, rate limit, CSRF, RBAC, session revocation).
- **Required Tests:**
  - `npx tsc --noEmit` (`npm run lint`)
  - `npm run build` (`vite build` + `dist-server/server.mjs`)
  - `npm test` (`vitest run` mencakup 89 tes existing + seluruh tes Stage F auth/MFA/passkey).

---

<a id="doc-38-docs-phase-5x-authentication-migration-plan-md"></a>
### [38] docs/phase-5x/AUTHENTICATION_MIGRATION_PLAN.md

**Original Path:** `docs/phase-5x/AUTHENTICATION_MIGRATION_PLAN.md`

# KITA SIAP BANTU — Phase 5X Authentication Migration Plan (Stage A)

**Status Stage A:** Rencana Migrasi Siap Direview (Belum Ada Perubahan Kode atau Database)  
**Target Stack:** Better Auth Stable (`1.7.30`) + `@better-auth/passkey` (`1.7.30`) + `twoFactor` plugin  
**Database Engine Saat Ini:** Node 22 `node:sqlite` (`DatabaseSync`) — kompatibel dengan rencana Cloud SQL PostgreSQL 16 (Jalur A)

---

## 1. Tujuan & Batasan Non-Negotiable

1. **Zero Data Loss & Zero Disruption ke Live Preview:**
   - Direktori `/app/applet/3000/` (`3000/ksb_ops.sqlite`) **tidak boleh di-reset, dihapus, atau dirusak**.
   - Seluruh tabel bisnis (`service_orders`, `customers`, `payment_ledger`, `invoice_sequences`, `audit_events`, `technicians`, `technician_tokens`, `sheets_sync_queue`, `app_settings`) tetap utuh.
2. **Integrasi Google Sheets & Google OAuth Tetap Terisolasi Total:**
   - `src/lib/googleAuth.ts` (GIS client OAuth Workspace), `firebase-applet-config.json`, `server/integrations/googleSheetsMirror.ts`, dan header CSP Google tidak diubah sama sekali.
   - Tidak ada login sosial Google di admin portal (`socialProviders.google` TIDAK diaktifkan).
3. **RBAC KSB Tetap Sebagai Sumber Otoritas Bisnis Tunggal:**
   - 6 role (`owner`, `administrator`, `finance`, `customer_service`, `operations`, `technician`) dan 15 permission pada `server/security/rbacPolicy.ts` **tidak digantikan** oleh plugin Admin Better Auth.
   - Role `technician` tetap diblokir dari dashboard admin dan hanya mengakses `/api/tech/*` melalui per-order `technician_tokens`.

---

## 2. Arsitektur Hybrid Authentication Target

### A. Primary Auth (Email + Password via Better Auth)
- `emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 8, maxPasswordLength: 128 }`
- Password hashing menggunakan skema **scrypt standar Better Auth** (`@noble/hashes/scrypt`).
- Tidak ada pendaftaran publik: middleware sebelum Better Auth juga secara eksplisit menolak `POST /api/auth/sign-up/*` dengan `403`.
- Respon error login diseragamkan (`401` generik `'Email atau kata sandi tidak valid.'`) untuk mencegah account enumeration (termasuk akun nonaktif, akun `technician`, maupun email tidak terdaftar).

### B. Multi-Factor Authentication (TOTP + Recovery Codes)
- Plugin `twoFactor` dari `better-auth/plugins`:
  - `issuer: 'KITA SIAP BANTU'`
  - `totpOptions`: TOTP standar RFC 6238 (kompatibel Google Authenticator, Authy, 1Password, Microsoft Authenticator).
  - `skipVerificationOnEnable: false` (**wajib** verifikasi kode TOTP valid sebelum status `twoFactorEnabled` diaktifkan).
  - `backupCodeOptions`: menghasilkan recovery codes ter-hash di database (`ba_two_factor.backupCodes`); setiap kode sekali pakai.
  - Regenerasi recovery codes mewajibkan re-autentikasi (verifikasi password atau validasi sesi MFA aktif terbaru sesuai mekanisme reauthentication Better Auth).
- **Kebijakan MFA Mandatory & Anti-Bypass:**
  - Kebijakan aplikasi (`requireMfaForRoles`, default mencakup akun `owner` / semua operator admin yang telah mengaktifkan MFA atau saat enforcement aktif) memeriksa `assuranceLevel` pada sesi aktif.
  - **Aturan Kritis:** Karena Better Auth `passkey()` secara bawaan memintas tantangan password `twoFactorRedirect`, arsitektur KSB menambahkan **MFA Policy Guard** pada layer otorisasi admin (`resolveAuthenticatedAdminActor` + endpoint status/challenge MFA):
    - Jika akun memiliki MFA aktif (`twoFactorEnabled = true`) dan melakukan login menggunakan **Passkey** (yang secara WebAuthn hanya 1 langkah kecuali flag `userVerification: 'required'` + policy MFA terpenuhi), atau jika kebijakan admin mewajibkan verifikasi langkah kedua TOTP/Passkey Assurance, sistem **tidak boleh** secara diam-diam mematikan `twoFactorEnabled` maupun melonggarkan verifikasi MFA.
    - Desain eksplisitnya:
      1. Passkey didaftarkan dengan `authenticatorSelection: { userVerification: 'required' }` sehingga authenticator memverifikasi kepemilikan perangkat **dan** biometrik/PIN lokal (WebAuthn UV=1).
      2. Login Passkey **tidak mengubah atau menonaktifkan** status `twoFactorEnabled` atau recovery codes user.
      3. Untuk role/kebijakan yang mewajibkan TOTP step-up saat login via Passkey (atau saat melakukan aksi sensitif seperti ubah password, regenerasi recovery codes, kelola passkey, manajemen operator/backup), session flag `ksb_session_assurance` mewajibkan `mfaVerified = true` (diselesaikan via `/api/auth/two-factor/verify-totp` atau `/api/auth/two-factor/verify-backup-code`) sebelum endpoint `/api/admin/*` non-auth atau endpoint sensitif dapat diakses.

### C. Passkey / WebAuthn (`@better-auth/passkey`)
- Plugin `passkey` dari `@better-auth/passkey` (`1.7.30`):
  - Mendukung Windows Hello, Touch ID / Face ID (platform authenticator), dan kunci keamanan USB/NFC (YubiKey / cross-platform roaming authenticator).
  - Pendaftaran passkey **wajib memiliki session terautentikasi dan terverifikasi MFA** (jika MFA sudah aktif / disyaratkan pada akun).
  - Mendukung multiple registered passkeys per admin (`ba_passkey` relasi 1-to-many ke `ba_user`, dengan nama perangkat, `credentialID`, `deviceType`, `backedUp`, `createdAt`).
  - Revokasi passkey (`DELETE /api/admin/auth/passkeys/:id` atau `passkey.deletePasskey` dengan validasi kepemilikan `userId` + verifikasi ulang / MFA step-up + audit log + opsi cabut sesi aktif jika dicurigai).

---

## 3. Desain Skema Database Aditif (SQLite & Kompatibilitas PostgreSQL 16)

Semua tabel autentikasi Better Auth ditempatkan di **database SQLite yang sama** (`ksb_ops.sqlite`) dengan penamaan tabel eksplisit (`modelName`) agar:
1. Tidak membuat database kedua.
2. Tidak menabrak tabel operasional KSB maupun trigger append-only (`audit_events`, `payment_ledger`).
3. 100% dapat dipetakan ke target PostgreSQL 16 (`server/db/migrations/postgresTargetSchema.ts`) pada fase cutover Jalur A.

### Tabel Baru (Migrasi Aditif `015_better_auth_hybrid_schema`):
1. **`ba_user`**: `id TEXT PK`, `name TEXT NOT NULL`, `email TEXT NOT NULL UNIQUE`, `email_verified INTEGER NOT NULL DEFAULT 0`, `image TEXT`, `two_factor_enabled INTEGER NOT NULL DEFAULT 0`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`.
2. **`ba_session`**: `id TEXT PK`, `expires_at TEXT NOT NULL`, `token TEXT NOT NULL UNIQUE`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`, `ip_address TEXT`, `user_agent TEXT`, `user_id TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE`, `mfa_verified INTEGER NOT NULL DEFAULT 0`, `auth_method TEXT NOT NULL DEFAULT 'password'`, `session_version INTEGER NOT NULL DEFAULT 1`.
3. **`ba_account`**: `id TEXT PK`, `account_id TEXT NOT NULL`, `provider_id TEXT NOT NULL`, `user_id TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE`, `access_token TEXT`, `refresh_token TEXT`, `id_token TEXT`, `access_token_expires_at TEXT`, `refresh_token_expires_at TEXT`, `scope TEXT`, `password TEXT`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`.
4. **`ba_verification`**: `id TEXT PK`, `identifier TEXT NOT NULL`, `value TEXT NOT NULL`, `expires_at TEXT NOT NULL`, `created_at TEXT`, `updated_at TEXT`.
5. **`ba_two_factor`**: `id TEXT PK`, `secret TEXT NOT NULL`, `backup_codes TEXT NOT NULL`, `user_id TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE`.
6. **`ba_passkey`**: `id TEXT PK`, `name TEXT`, `public_key TEXT NOT NULL`, `user_id TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE`, `credential_id TEXT NOT NULL UNIQUE`, `counter INTEGER NOT NULL`, `device_type TEXT NOT NULL`, `backed_up INTEGER NOT NULL DEFAULT 0`, `transports TEXT`, `created_at TEXT`, `aaguid TEXT`.
7. **`ba_rate_limit`**: `id TEXT PK`, `key TEXT NOT NULL UNIQUE`, `count INTEGER NOT NULL`, `last_request INTEGER NOT NULL`.

### Penambahan Kolom Aditif pada Tabel Eksisting (`operator_users`):
- Tambahkan kolom opsional (via `ALTER TABLE` terproteksi cek `PRAGMA table_info`):
  - `email TEXT` (+ unique index case-insensitive `idx_operator_users_email` where `email IS NOT NULL`)
  - `auth_user_id TEXT` (+ unique index `idx_operator_users_auth_user` where `auth_user_id IS NOT NULL`)
  - `must_reset_password INTEGER NOT NULL DEFAULT 0`
  - `mfa_required INTEGER NOT NULL DEFAULT 1`

> **Catatan Live Preview (`3000/`):** Modul migrasi `migrationEngine.ts` memblokir perubahan otomatis pada `/app/applet/3000/`. Saat implementasi Stage B/C dijalankan, kami **tidak akan memodifikasi atau me-reset DB `3000/ksb_ops.sqlite` secara paksa tanpa persetujuan eksplisit atau prosedur migrasi aditif terkontrol yang aman**.

---

## 4. Preservasi Identitas Admin & Migrasi Hash Terkontrol

### A. Akun Pemilik Utama (`zeynnn1925@gmail.com`)
1. Jika `operator_users` sudah memiliki akun `owner` atau terdapat `admin_passcode_hash` / `KSB_ADMIN_PASSCODE` legacy:
   - Pemilik `zeynnn1925@gmail.com` di-link/di-provision secara terkontrol ke pasangan `ba_user` + `ba_account (provider_id = 'credential')` + `operator_users (role = 'owner')` dengan menjaga **1 identitas owner konsisten** dan tetap memelihara sejarah `audit_events`.
2. Bootstrap aman bila belum ada user Email di DB:
   - Melalui endpoint/CLI bootstrap terproteksi `KSB_ADMIN_BOOTSTRAP_TOKEN` (atau `KSB_BOOTSTRAP_ADMIN_PASSWORD` / `KSB_ADMIN_PASSCODE` env yang diotorisasi) untuk akun awal `zeynnn1925@gmail.com` **saja**, **tanpa** membuka endpoint registrasi publik.

### B. Penanganan Hash Password Lama (`salt:hex` Node `scryptSync`)
- Operator yang dibuat pada Phase 4 (`operator_users.password_hash` format `32hex:128hex`) memiliki format hash yang berbeda dari Better Auth `scrypt`:
  - **Fase Transisi Terkontrol:** Saat operator login dengan `email` + `password` dan belum memiliki `ba_account` dengan password Better Auth, atau saat migrasi akun dijalankan:
    1. Jika password lama terverifikasi cocok terhadap `operator_users.password_hash` via `verifyPasscodeHash()` (constant-time `scryptSync`), server melakukan **re-hash sekali jalan ke format Better Auth** di `ba_account`, mengosongkan kebutuhan fallback legacy untuk akun tersebut, dan mencatat `AUTH_PASSWORD_HASH_MIGRATED` di `audit_events`.
    2. Jika akun tidak memiliki email valid atau hash tidak dapat diverifikasi/rusak, akun ditandai `must_reset_password = 1` dan login diblokir hingga `owner` melakukan reset kata sandi terkontrol.
  - **Tidak ada downgrade hash:** Hash lama tidak pernah ditulis ulang menjadi plaintext atau dilemahkan.

---

## 5. Urutan Middleware Express 4 Target (`server.ts`)

```text
1. app.disable('x-powered-by') & app.set('trust proxy', trustProxy)
2. requestCorrelationMiddleware (X-Request-Id)
3. Global Security Headers, route-scoped CSP, Cache-Control: no-store (/api/auth, /api/admin, /api/tech)
4. Pre-Auth Guards untuk /api/auth/* (SEBELUM express.json()!):
   a. SQLi query probe filter (detectSqlInjectionInRequest pada req.query)
   b. Block publik sign-up: POST /api/auth/sign-up/* -> 403 Forbidden
   c. Same-Origin / CSRF Origin-Referer validation untuk mutasi (/api/auth/*)
   d. Shared DB Rate Limit / Lockout audit hook ke Sentinel
5. app.all('/api/auth/*', toNodeHandler(betterAuthInstance))   <-- RAW STREAM!
6. app.use(express.json({ limit: '3mb' }))                     <-- SETELAH Better Auth!
7. Post-JSON SQLi body scanner & /api/health, /api/ready
8. /api/public/*, /api/webhooks/leads, /api/tech/*
9. /api/admin/* (auth status/passkey/mfa helpers -> requireAdminAuth -> requirePermission RBAC -> routes)
```

---

## 6. Dukungan Driver Database Masa Depan (SQLite → Cloud SQL PostgreSQL 16)

- Modul Better Auth (`server/auth/betterAuth.ts`) akan membungkus konfigurasi database melalui factory `createBetterAuthDbConfig()`:
  - **Saat ini (SQLite):** memakai `DatabaseSync` (`node:sqlite`) dari `getDb()`, karena Better Auth `1.7.30` mendukung instance `DatabaseSync` bawaan Node 22 secara native tanpa kompilasi C++.
  - **Saat Jalur A Fase 2/3 (PostgreSQL 16):** cukup menukar input `database` di factory tersebut dengan `pg.Pool` (`dialect: 'postgresql'`) memakai nama tabel `ba_*` yang identik, tanpa mengubah logika bisnis, RBAC, TOTP, maupun Passkey.

---

## 7. Rencana Persiapan Rollback (Stage B–H)

1. **Feature Flag & Dual-Middleware Guard:** Kemampuan mengisolasi atau memutar balik router auth tanpa menghapus tabel operasional maupun `audit_events` (yang dilindungi trigger DB-03).
2. **Additive-Only Schema:** Semua tabel `ba_*` dan kolom tambahan di `operator_users` bersifat aditif; rollback kode tidak mematahkan data order, ledger, atau invoice.
3. **Backup Snapshot Wajib Sebelum Migrasi:** Sebelum migrasi dijalankan di environment mana pun, wajib mengambil salinan snapshot DB + verifikasi hash (`backup.ts`).
4. Detail operasional langkah demi langkah akan dituangkan ke `docs/phase-5x/ROLLBACK_PLAN.md` setelah implementasi dan verifikasi.

---

<a id="doc-39-docs-phase-5x-authentication-threat-model-md"></a>
### [39] docs/phase-5x/AUTHENTICATION_THREAT_MODEL.md

**Original Path:** `docs/phase-5x/AUTHENTICATION_THREAT_MODEL.md`

# KITA SIAP BANTU — Phase 5X Authentication Threat Model (Stage A)

**Ruang Lingkup:** Sistem Autentikasi Hybrid Admin KITA SIAP BANTU (Email+Password via Better Auth, TOTP MFA + Recovery Codes, Passkey/WebAuthn), Middleware Express 4, Integrasi RBAC KSB, Sesi & Cookie, dan Isolasi Google Workspace/Sheets.

---

## 1. Aset yang Dilindungi (Protected Assets)
1. **Akses Dashboard & Data CRM Admin** (data pelanggan PII, order, laporan keuangan `payment_ledger`, master tarif, jadwal teknisi).
2. **Hak Otoritas Tertinggi (`owner` & `administrator`)** serta pemisahan 6 role RBAC (`users.manage_roles`, `orders.refund_approve`, `backups.manage`).
3. **Integritas Kredensial Admin** (password hash, TOTP secret, hashed recovery codes, WebAuthn public keys & sign counters, session tokens).
4. **Integritas Jejak Audit (`audit_events` & `sentinel_audit_trail`)** — tidak dapat diubah/dihapus.
5. **Kredensial & Koneksi Google Sheets / Google OAuth Workspace** — terpisah dan tidak boleh diakses/tercampur dari alur autentikasi CRM.

---

## 2. Matriks Ancaman & Kontrol Mitigasi

| ID | Kategori Ancaman | Skenario Serangan | Dampak | Mitigasi Wajib dalam Desain Phase 5X |
|---|---|---|---|---|
| **TM-01** | **Account Enumeration** | Penyerang mengirim email/username acak atau menarget akun nonaktif/teknisi ke endpoint login atau forgot-password untuk memetakan daftar email admin aktif. | Tinggi | Respon HTTP & pesan error **identik secara konstan** (`401`: `'Email atau kata sandi tidak valid.'`) untuk email tidak ada, password salah, akun nonaktif, dan akun role `technician`. Timing verifikasi hash dijaga seragam (dummy scrypt bila user tidak ditemukan). |
| **TM-02** | **Credential Stuffing & Brute-Force** | Penyerang mencoba ribuan kombinasi email+password atau menebak kode TOTP 6-digit / recovery code secara paralel ke multi-instance Cloud Run. | Kritis | Rate limiting **berbasis database (`ba_rate_limit`)** agar terbagi lintas instance Cloud Run: lockout progresif pada `/sign-in/email`, batas ketat pada `/two-factor/verify-totp` & `/verify-backup-code` (mis. maks 5 gagal → kunci sementara), keyed per kombinasi IP + email hash, serta notifikasi otomatis ke KSB Sentinel. |
| **TM-03** | **MFA Bypass via Passkey / Endpoint Alternatif** | Pengguna yang memiliki TOTP MFA aktif login melalui Passkey tanpa `userVerification`, atau penyerang memanggil `/api/admin/*` menggunakan session partial sebelum tantangan 2FA selesai, atau switching ke passkey menonaktifkan flag `twoFactorEnabled`. | Kritis | 1) Login Passkey **dilarang** mengubah/menonaktifkan `twoFactorEnabled` atau recovery codes.<br>2) Passkey mewajibkan `userVerification: 'required'`.<br>3) Guard `requireAdminAuth` memvalidasi `mfaVerified` / `assuranceLevel` sesuai kebijakan akun (`mfa_required` / `twoFactorEnabled`); endpoint `/api/admin/*` menolak akses penuh (`403 MFA_REQUIRED`) jika sesi belum memenuhi kebijakan MFA. |
| **TM-04** | **Public Sign-Up / Rogue Admin Creation** | Penyerang memanggil endpoint bawaan Better Auth `POST /api/auth/sign-up/email` untuk mendaftarkan akun admin baru sendiri. | Kritis | Konfigurasi `disableSignUp: true` **ditambah** middleware Express pre-handler yang menolak keras semua `/api/auth/sign-up/*` dengan `403 Forbidden`, serta verifikasi ketat pada `resolveAuthenticatedAdminActor` bahwa setiap user **wajib** terhubung ke `operator_users` aktif dengan role bukan `technician`. |
| **TM-05** | **Privilege Escalation (RBAC Bypass)** | Operator level `customer_service`/`administrator` memodifikasi role sendiri ke `owner`, mengaktifkan passkey untuk admin lain, atau menyalahgunakan fitur plugin auth untuk menaikkan hak akses. | Kritis | Plugin Better Auth `admin()` tidak digunakan. Semua manajemen role/operator tetap melewati `assertRoleAssignmentAllowed()` & `requirePermission('users.manage_roles')` (`OWNER_PROTECTED`, `SELF_ROLE_MODIFICATION_FORBIDDEN`, `PRIVILEGE_ESCALATION_BLOCKED`), ditambah pencabutan sesi instan di `ba_session` + increment `session_version`. |
| **TM-06** | **Unauthorized Passkey Registration / Account Takeover** | Penyerang dengan session curian sementara atau CSRF mendaftarkan passkey baru miliknya ke akun admin untuk persistensi akses jangka panjang. | Kritis | 1) Registrasi passkey (`addPasskey`) **wajib** memiliki sesi penuh yang sudah lolos MFA (`mfaVerified = true`) + re-autentikasi terkini (password atau challenge MFA).<br>2) Wajib validasi Same-Origin CSRF.<br>3) Audit event `AUTH_PASSKEY_REGISTERED` + alert keamanan tercatat. |
| **TM-07** | **WebAuthn Replay, Cloned Authenticator & Origin Spoofing** | Penyerang memutar ulang assertion WebAuthn lama, menggunakan authenticator kloningan, atau mengarahkan challenge ke origin palsu (`evil.example`). | Tinggi | Better Auth `@better-auth/passkey` memverifikasi challenge one-time ber-TTL di `ba_verification`, memvalidasi `rpID` dan `origin` secara ketat terhadap `trustedOrigins`, serta memeriksa peningkatan `counter` (signature counter regression detection). |
| **TM-08** | **CSRF & Login-CSRF** | Situs berbahaya memaksa browser admin mengirim `POST /api/auth/sign-in`, `logout`, `two-factor/disable`, atau `passkey/delete-passkey`. | Tinggi | 1) Cookie di produksi menggunakan `SameSite=Strict; HttpOnly; Secure`.<br>2) Validasi `Origin`/`Referer` + header `X-Requested-With` pada **seluruh** mutasi `/api/auth/*` dan `/api/admin/*`.<br>3) `trustedOrigins` eksplisit tanpa wildcard. |
| **TM-09** | **Session Fixation & Stale Revoked Sessions** | Session lama tetap valid setelah admin mengganti password, me-regenerate recovery codes, di-nonaktifkan, atau di-revoke oleh Owner. | Tinggi | 1) Rotasi ID/token session baru pada login & step-up auth.<br>2) Hapus semua session aktif lain saat ganti password / regenerasi recovery code / revokasi passkey.<br>3) Validasi real-time `operator_users.is_active` & `session_version` di `requireAdminAuth`. |
| **TM-10** | **Untrusted Proxy / IP & Protocol Spoofing** | Penyerang mengirim `X-Forwarded-For` atau `X-Forwarded-Proto: https` palsu untuk memintas rate limit atau menurunkan keamanan cookie. | Sedang-Tinggi | Express `trust proxy` dikunci oleh `resolveTrustProxyConfig()` (`1` hop di Cloud Run/GFE, `false` di lokal/test). Perbaiki `isHttpsRequest()` agar hanya memakai `req.secure` (hasil evaluasi `trust proxy`), bukan pembacaan header `x-forwarded-proto` mentah tanpa trust verification. |
| **TM-11** | **Sensitive Secret Exposure in Logs, Sentinel, or Backups** | TOTP secret, QR `totpURI`, recovery codes plaintext, password, atau session token masuk ke `audit_events`, console log, AI Sentinel, atau export `backup.json`. | Kritis | 1) Enkripsi/hashing secret TOTP & recovery codes di `ba_two_factor`.<br>2) Sanitasi semua event via `redactSensitive()` & `sanitizeEvidenceObject()`.<br>3) Tambahkan tabel/properti auth (`ba_*`) ke daftar larangan `verifyBackupBundle()` dan jangan sertakan dalam payload ekspor backup operasional. |
| **TM-12** | **Google OAuth / Sheets Cross-Contamination** | Perubahan alur login admin atau CSP memutus Google Sheets Mirror atau memungkinkan token Google Workspace browser disalahgunakan untuk bypass autentikasi CRM admin. | Tinggi | Isolasi total: `googleAuth.ts` & `googleSheetsMirror.ts` terpisah penuh dari Better Auth; CSP admin mempertahankan domain Google resmi; token Google Workspace tidak pernah diterima sebagai kredensial sesi `/api/admin/*`. |

---

## 3. Keputusan Desain Pengamanan Tambahan untuk Tahap Implementasi (Stage B–F)

1. **Re-Authentication Policy untuk Operasi Sensitif:**
   - Mengaktifkan/menonaktifkan TOTP MFA, melihat/meregenerasi recovery codes, mendaftarkan passkey baru, mencabut passkey, dan mengubah password wajib memverifikasi **fresh authentication** (input kata sandi saat ini atau verifikasi faktor aktif dalam jendela waktu singkat).
2. **Zero Legacy Bypass:**
   - Jika `operator_users` + Better Auth telah aktif dan seorang admin mengaktifkan MFA, akses via legacy single passcode tidak boleh menjadi backdoor untuk menembus kebijakan MFA akun individual. Pada tahap transisi, mekanisme legacy passcode hanya dipertahankan apabila secara eksplisit kompatibel dan tercatat di audit, serta akan digantikan setelah identitas admin (`zeynnn1925@gmail.com`) terverifikasi penuh.
3. **Observabilitas KSB Sentinel:**
   - Semua lonjakan gagal login, gagal TOTP, registrasi/revokasi passkey mencurigakan, dan penolakan `sign-up`/`CSRF` otomatis dikirim ke `sentinel_security_alerts` agar Owner mendapat visibilitas instan tanpa eksposur data rahasia.

---

<a id="doc-40-docs-phase-5x-stage-b-acceptance-checklist-md"></a>
### [40] docs/phase-5x/STAGE_B_ACCEPTANCE_CHECKLIST.md

**Original Path:** `docs/phase-5x/STAGE_B_ACCEPTANCE_CHECKLIST.md`

# STAGE B ACCEPTANCE CHECKLIST — Phase 5X Control Gate

Checklist penerimaan ini merangkum status verifikasi aktual seluruh kriteria Stage B Review Corrections sebelum Stage C boleh dipertimbangkan.

| # | Kriteria Penerimaan | Status | Bukti Teknis Terverifikasi |
| :--- | :--- | :--- | :--- |
| 1 | **DB Referential Integrity (`016` & Postgres Companion)** | **PASS** | `ba_session_assurance` ber-FK deklaratif `ON DELETE CASCADE ON UPDATE CASCADE`; trigger SQLite `016` menegakkan `operator_users.auth_user_id -> ba_user(id)` (`ON DELETE SET NULL`, `ON UPDATE CASCADE`); `POSTGRES_PHASE5X_ADDITIVE_DDL` menyediakan FK deklaratif tanpa mengubah `postgresTargetSchema.ts` (Test #18). |
| 2 | **Migrasi Aditif Non-Destruktif & Precondition/Postcondition** | **PASS** | `015` tetap immutable; `016` memeriksa 0 baris orphan sebelum eksekusi serta memverifikasi 4 trigger + FK `ba_session_assurance`; database preview `/app/applet/3000/ksb_ops.sqlite` tetap dilindungi guard (Test #5, #6, #18). |
| 3 | **Kelengkapan Rollback (A/B/C & Audit 4 Kolom `operator_users`)** | **PASS** | `STAGE_B_ROLLBACK_PLAN.md` & `STAGE_B_REVIEW_ROLLBACK.md` memisahkan Application, Auth Data, dan Schema rollback (LIFO `016 -> 015`) serta mendokumentasikan kebijakan retensi aman untuk 4 kolom aditif (`email`, `auth_user_id`, `must_reset_password`, `mfa_required`). |
| 4 | **Docker CI Validation Workflow & Non-Secret Production Config** | **PASS (CI + Smoke Lokal)** | Workflow `.github/workflows/docker-ci.yml` terpisah dari `ci.yml`, memvalidasi `USER node`, nol artifact rahasia, fail-fast startup, dan smoke endpoints; sandbox lokal tidak memiliki `docker` CLI, sehingga `node dist-server/server.mjs` diuji langsung (`health=200`, `ready=200`, `auth/ok=503`, `sign-up=403`, `admin.html=404`, fail-fast exit `1`). |
| 5 | **Passkey MFA Assurance & Tidak Mem-bypass MFA via UV** | **PASS** | Login Passkey (`UV=1`) mencatat `mfaVerified = false`, `requiresMfaStepUp = true`, `userVerificationSatisfiesMfa = false`, dan ditolak `403 MFA_ASSURANCE_REQUIRED` di seluruh endpoint manajemen Passkey/2FA/akun hingga step-up TOTP berhasil (Test #19-#21). |
| 6 | **Kebijakan Reautentikasi Segar (<= 10 Menit) & Proteksi Disable MFA** | **PASS** | Mutasi sensitif (`generate-register-options`, `verify-registration`, `update-passkey`, `delete-passkey`, `change-password`, `generate-backup-codes`, dll.) diblokir `403 REAUTHENTICATION_REQUIRED` bila > 10 menit dan dipulihkan via `POST /api/auth/ksb/reauthenticate`; `/two-factor/disable` diblokir `403 MFA_POLICY_MANDATORY`. |
| 7 | **Penegakan Identitas Aktif & Anti-Technician** | **PASS** | Akun dengan `operator_users.is_active = 0` (`ACCOUNT_DISABLED`) atau `role = 'technician'` (`TECHNICIAN_ROLE_FORBIDDEN`) ditolak baik di `databaseHooks.session.create.before` maupun pre/post gate `server.ts`. |
| 8 | **Integrasi Eksisting CRM & Google OAuth/Sheets Tetap Utuh** | **PASS** | `ksb_admin_session`, RBAC 6 peran, Google OAuth/Sheets routes & CSP, serta seluruh 27 file suite tes (101 tes) lulus 100%. |
| 9 | **Batas Stage B (Tidak Memulai Stage C / Deploy Produksi)** | **PASS** | UI admin login/MFA/Passkey belum diubah, autentikasi admin aktif belum diganti, dan tidak ada deployment ke produksi. |

---

<a id="doc-41-docs-phase-5x-stage-b-database-changes-md"></a>
### [41] docs/phase-5x/STAGE_B_DATABASE_CHANGES.md

**Original Path:** `docs/phase-5x/STAGE_B_DATABASE_CHANGES.md`

# STAGE B DATABASE CHANGES — Additive Better Auth Schema (`015`)

**File Migrasi:** `server/db/migrations/phase5xAuthSqliteMigrations.ts`  
**Versi Migrasi:** `015_better_auth_hybrid_schema`  
**Sifat Perubahan:** 100% Aditif & Non-Destructive (Tidak mengubah tabel bisnis, trigger append-only ledger/audit, maupun data operasional).  
**Status Live Preview DB (`/app/applet/3000/ksb_ops.sqlite`):** **TIDAK DIMODIFIKASI** (dilindungi oleh `assertNotActiveLivePreviewDb()` dan runtime guard `hasBetterAuthTables()`).

---

## 1. Tabel Baru (`ba_*` namespace)

Penamaan tabel menggunakan prefix eksplisit `ba_` sesuai `modelName` pada `server/auth/betterAuth.ts`, dan nama kolom mengikuti skema terkompilasi `better-auth@1.7.30` / `@better-auth/passkey@1.7.30`.

| Tabel | Kolom Utama & Constraint | Indeks |
|---|---|---|
| `ba_user` | `id TEXT PK`, `name TEXT NOT NULL`, `email TEXT NOT NULL UNIQUE`, `emailVerified INTEGER NOT NULL DEFAULT 0 CHECK (IN (0,1))`, `image TEXT`, `createdAt DATE NOT NULL`, `updatedAt DATE NOT NULL`, `twoFactorEnabled INTEGER NOT NULL DEFAULT 0 CHECK (IN (0,1))` | `UNIQUE(email)` |
| `ba_session` | `id TEXT PK`, `expiresAt DATE NOT NULL`, `token TEXT NOT NULL UNIQUE`, `createdAt DATE NOT NULL`, `updatedAt DATE NOT NULL`, `ipAddress TEXT`, `userAgent TEXT`, `userId TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE` | `ba_session_userId_idx`, `ba_session_expiresAt_idx` |
| `ba_account` | `id TEXT PK`, `accountId TEXT NOT NULL`, `providerId TEXT NOT NULL`, `userId TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE`, `accessToken`, `refreshToken`, `idToken`, `accessTokenExpiresAt`, `refreshTokenExpiresAt`, `scope`, `password`, `createdAt DATE NOT NULL`, `updatedAt DATE NOT NULL` | `ba_account_userId_idx`, `UNIQUE ba_account_provider_account_idx(providerId, accountId)` |
| `ba_verification` | `id TEXT PK`, `identifier TEXT NOT NULL`, `value TEXT NOT NULL`, `expiresAt DATE NOT NULL`, `createdAt DATE NOT NULL`, `updatedAt DATE NOT NULL` | `ba_verification_identifier_idx`, `ba_verification_expiresAt_idx` |
| `ba_two_factor` | `id TEXT PK`, `secret TEXT NOT NULL`, `backupCodes TEXT NOT NULL`, `userId TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE`, `verified INTEGER DEFAULT 0 CHECK (IS NULL OR IN (0,1))`, `failedVerificationCount INTEGER DEFAULT 0`, `lockedUntil DATE` | `ba_two_factor_secret_idx`, `ba_two_factor_userId_idx` |
| `ba_passkey` | `id TEXT PK`, `name TEXT`, `publicKey TEXT NOT NULL`, `userId TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE`, `credentialID TEXT NOT NULL UNIQUE`, `counter INTEGER NOT NULL DEFAULT 0 CHECK (counter >= 0)`, `deviceType TEXT NOT NULL`, `backedUp INTEGER NOT NULL DEFAULT 0 CHECK (IN (0,1))`, `transports TEXT`, `createdAt DATE`, `aaguid TEXT` | `ba_passkey_userId_idx`, `ba_passkey_credentialID_idx` |
| `ba_rate_limit` | `id TEXT PK`, `key TEXT NOT NULL UNIQUE`, `count INTEGER NOT NULL CHECK (count >= 0)`, `lastRequest BIGINT NOT NULL` | `UNIQUE(key)` |

---

## 2. Perubahan Aditif pada `operator_users`

Penambahan kolom dilakukan secara kondisional menggunakan inspeksi `PRAGMA table_info(operator_users)` (tidak me-reset tabel):

| Kolom / Indeks Baru | Definisi | Tujuan (Untuk Stage C+) |
|---|---|---|
| `email` | `TEXT` | Menautkan operator ke identitas email unik |
| `auth_user_id` | `TEXT` | Foreign reference ke `ba_user.id` |
| `must_reset_password` | `INTEGER NOT NULL DEFAULT 0 CHECK (IN (0,1))` | Penanda rotasi kredensial bila diperlukan |
| `mfa_required` | `INTEGER NOT NULL DEFAULT 1 CHECK (IN (0,1))` | Kebijakan wajib MFA per operator |
| `idx_operator_users_email` | `UNIQUE INDEX ON operator_users(lower(email)) WHERE email IS NOT NULL` | Keunikan email case-insensitive tanpa memutus row lama yang `NULL` |
| `idx_operator_users_auth_user` | `UNIQUE INDEX ON operator_users(auth_user_id) WHERE auth_user_id IS NOT NULL` | Pemetaan 1:1 antara `operator_users` dan `ba_user` |

---

## 3. Pengamanan Backup & Restore (`server/db/backup.ts`)

`verifyBackupBundle()` menambahkan keenam tabel akun/kredensial/sesi Better Auth (`ba_user`, `ba_session`, `ba_account`, `ba_verification`, `ba_two_factor`, `ba_passkey`) ke `forbiddenTopKeys` sehingga payload backup JSON dari operasional CRM tidak dapat menyuntikkan atau menimpa data autentikasi hibrid.

---

## 4. Keselarasan dengan Rencana PostgreSQL 16 (Jalur A)

- Seluruh tabel Stage B terisolasi dengan prefix `ba_*` dan tidak menyentuh `server/db/migrations/postgresTargetSchema.ts` atau trigger append-only pada `payment_ledger` dan `audit_events`.
- Pengisian `postgresTargetSchema.ts` baru akan dilakukan melalui PR/migrasi resmi saat transisi Postgres disetujui.

---

<a id="doc-42-docs-phase-5x-stage-b-implementation-report-md"></a>
### [42] docs/phase-5x/STAGE_B_IMPLEMENTATION_REPORT.md

**Original Path:** `docs/phase-5x/STAGE_B_IMPLEMENTATION_REPORT.md`

# STAGE B IMPLEMENTATION REPORT — Better Auth Backend Foundation

**Status Stage B:** `VERIFIED IN DEVELOPMENT` (Isolated Foundation Complete; Legacy Admin Auth Untouched; Stage C Belum Dimulai)  
**Target Stack:** `better-auth@1.7.30` + `@better-auth/passkey@1.7.30` + `twoFactor` (`better-auth/plugins`)  
**Runtime Terverifikasi:** Node `v22.23.5`, npm `10.9.9`, `node:sqlite` (`DatabaseSync`), Express `4.21.2`

---

## 1. Ringkasan Eksekutif

Stage B berhasil mengimplementasikan fondasi backend **Better Auth Hybrid Authentication** secara **terisolasi total** tanpa menggantikan sistem login admin aktif (`ksb_admin_session`), tanpa mengubah matriks RBAC 6-role/15-permission, tanpa menyentuh integrasi Google OAuth/Sheets (`src/lib/googleAuth.ts` & `server/integrations/googleSheetsMirror.ts`), serta tanpa memodifikasi database preview aktif `/app/applet/3000/ksb_ops.sqlite`.

Seluruh perubahan dilakukan secara aditif, dapat di-rollback per komponen, dan telah diverifikasi melalui `npx tsc --noEmit`, `npm run build`, serta `npm test` (**27 file uji, 99 tes lulus 100%**).

---

## 2. Validasi Pra-Implementasi & Keputusan Adapter Database

### A. Hasil Audit Runtime & Kompatibilitas
- **Node.js & npm:** `v22.23.5` dan `npm 10.9.9`.
- **Adapter Database (`node:sqlite` `DatabaseSync`):**
  - Diverifikasi langsung terhadap `better-auth@1.7.30` (Kysely built-in SQLite dialect).
  - Terbukti mendukung siklus koneksi `DatabaseSync`, transaksi `BEGIN IMMEDIATE ... COMMIT/ROLLBACK`, query terparameterisasi, request konkuren paralel, serta **nol DDL/write** saat diinisialisasi di atas SQLite `{ readOnly: true }`.
  - Tidak ada database produksi kedua yang ditambahkan.
- **Keterbatasan Sandbox Container:**
  - Binary `docker` CLI tidak tersedia di lingkungan sandbox (`docker_cli_unavailable`).
  - Sebagai pengganti langsung verifikasi perintah instalasi Dockerfile/CI, `npm ci --no-audit --no-fund`, `npm ci --omit=dev --no-audit --no-fund`, dan `npm run build` diverifikasi penuh pada direktori bersih terisolasi (`/tmp/ksb-ci-verify`, kemudian dibersihkan) dengan exit code `0`.

### B. Manajemen Dependensi & Lockfile (`package-lock.json`)
- Paket terpasang dengan versi exact/pinned:
  - `better-auth@1.7.30`
  - `@better-auth/passkey@1.7.30`
- Perbaikan minimal lockfile: saat generate `package-lock.json`, `vite@8.3.8` mensyaratkan `peerOptional esbuild: "^0.27.0 || ^0.28.0"` sementara `package.json` mencantumkan `"esbuild": "^0.25.0"`. Hanya `devDependencies.esbuild` yang diperbarui minimal ke `^0.27.3` tanpa melakukan upgrade dependensi luas.
- `package-lock.json` berhasil dibuat dan lolos `npm ci` maupun `npm ci --omit=dev` tanpa flag bypass.

---

## 3. Komponen Backend yang Dibangun / Dimodifikasi

| Komponen | Lokasi | Peran & Jaminan Keamanan |
|---|---|---|
| Konfigurasi Better Auth Terisolasi | `server/auth/betterAuth.ts` | Mengonfigurasi `betterAuth` dengan `DatabaseSync`, pemetaan model `ba_*`, `emailAndPassword` (`disableSignUp: true`), plugin `twoFactor` (`issuer: 'KITA SIAP BANTU'`, `skipVerificationOnEnable: false`, `allowPasswordless: false`, `accountLockout: 5 attempts / 900s`), plugin `passkey` (`userVerification: 'required'`, `registration.requireSession: true`), `rateLimit` berbasis tabel DB `ba_rate_limit`, cookie aman `ksb_ba`, logger ter-redaksi, serta `databaseHooks.user.create.before` penolak `/sign-up*`. |
| Migrasi Aditif Phase 5.x | `server/db/migrations/phase5xAuthSqliteMigrations.ts` | Menambahkan langkah migrasi `015_better_auth_hybrid_schema` (7 tabel `ba_*` + 4 kolom aditif `operator_users`) melalui `runCheckedMigrations()` yang dilindungi `assertNotActiveLivePreviewDb` terhadap `/app/applet/3000/`. |
| Proteksi Backup Bundle | `server/db/backup.ts` | Memasukkan `ba_user`, `ba_session`, `ba_account`, `ba_verification`, `ba_two_factor`, dan `ba_passkey` ke `forbiddenTopKeys` dalam `verifyBackupBundle()` agar restore backup operasional tidak dapat menyuntikkan akun/sesi/kredensial autentikasi. |
| Integrasi Express 4 & Guards | `server.ts` | Memasang security headers global + `Cache-Control: no-store` untuk `/api/auth/*`, middleware pre-guard `/api/auth/*`, dan `toNodeHandler(...)` **sebelum** `express.json({ limit: '3mb' })`. |
| Contoh Variabel Lingkungan | `.env.example` | Mendokumentasikan `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, dan `BETTER_AUTH_RP_ID` (tanpa secret). |
| Suite Uji Terisolasi Stage B | `tests/integration/phase5xStageBAuthFoundation.test.ts` | Menguji seluruh 17 skenario Stage B pada SQLite temporer terisolasi. |

---

## 4. Urutan Middleware & Pengamanan `/api/auth/*` pada Express 4

Urutan pada `createApp()` di `server.ts`:
1. `app.disable('x-powered-by')` & `app.set('trust proxy', trustProxy)`
2. `requestCorrelationMiddleware` (`X-Request-Id`)
3. Global Security Headers + Route-Scoped CSP + `Cache-Control: no-store` (mencakup `/api/auth/*`, `/api/admin/*`, `/api/tech/*`)
4. Pre-guard `/api/auth/*`:
   - Rekam metrik HTTP Sentinel (`sentinelMetrics.recordHttpOutcome`)
   - Inspeksi SQL injection pada query/URL sebelum stream body dibaca (`detectSqlInjectionInRequest`)
   - Blokir eksplisit `POST /api/auth/sign-up` & `/api/auth/sign-up/*` dengan `403` + alert Sentinel `unauthorized_access`
   - Validasi CSRF (`Origin`, `Referer`, `Sec-Fetch-Site: cross-site`) dengan `403` + alert Sentinel `csrf_session_abuse`
   - Normalisasi header IP internal `x-ksb-client-ip` dari `getClientIp(req)` dan penghapusan `x-forwarded-*` saat `trustProxy` nonaktif agar rate limiter tidak dapat di-spoof
   - Fail-closed `503` bila tabel `ba_*` belum dimigrasikan pada DB target (melindungi `3000/ksb_ops.sqlite`)
5. `toNodeHandler` memanggil `betterAuthInstance.handler` (plus normalisasi error `400/401/403` pada `/api/auth/sign-in/email` menjadi `401` generik anti-enumeration, sambil meneruskan `429` dan `200` apa adanya)
6. `app.use(express.json({ limit: '3mb' }))` untuk route JSON CRM/Publik/Teknisi/Admin di hilir

---

## 5. Batasan Stage B (Tidak Dilakukan pada Tahap Ini)

- **Tidak ada** auto-provisioning akun admin (`zeynnn1925@gmail.com` atau akun lain) — menunggu Stage C.
- **Tidak ada** penggantian login aktif `/api/admin/auth/login` atau cookie `ksb_admin_session`.
- **Tidak ada** perubahan UI frontend, Google OAuth, Google Sheets mirror, atau database `/app/applet/3000/ksb_ops.sqlite`.
- **Tidak ada** eksekusi deployment produksi maupun cutover ke Stage C otomatis.

---

<a id="doc-43-docs-phase-5x-stage-b-review-report-md"></a>
### [43] docs/phase-5x/STAGE_B_REVIEW_REPORT.md

**Original Path:** `docs/phase-5x/STAGE_B_REVIEW_REPORT.md`

# STAGE B REVIEW REPORT — Better Auth Backend Foundation (Phase 5X)

Laporan ini mendokumentasikan pemeriksaan faktual dan perbaikan terkendali terhadap **4 temuan review teknis** pada Stage B tanpa memulai Stage C dan tanpa deployment ke produksi.

---

## 1. Database Referential Integrity

### Temuan Awal
- Migrasi `015_better_auth_hybrid_schema` menambahkan kolom `operator_users.auth_user_id TEXT` dan indeks unik parsial `idx_operator_users_auth_user` (`WHERE auth_user_id IS NOT NULL`), **tanpa** foreign key database pada `operator_users.auth_user_id -> ba_user(id)` (terverifikasi melalui `PRAGMA foreign_key_list(operator_users)` yang kosong).
- Hanya mengandalkan `UNIQUE` index tidak mencegah nilai yatim (*orphan* `auth_user_id`) maupun perubahan/penghapusan parent di `ba_user`.

### Remediasi yang Diterapkan
1. **Migrasi `015` dipertahankan immutable** (`checksumSource` tidak diubah agar tidak memecah DB staging yang telah menjalankan `015`).
2. **Migrasi aditif `016_better_auth_referential_integrity_and_assurance`** ditambahkan di `server/db/migrations/phase5xAuthSqliteMigrations.ts`:
   - **Precondition**: Memastikan tabel `015` ada, kolom `operator_users.auth_user_id` tersedia, dan **0 baris orphan** (`auth_user_id IS NOT NULL` tanpa `ba_user.id` padanan).
   - **Tabel `ba_session_assurance`**: Dibuat dengan foreign key deklaratif `ON DELETE CASCADE ON UPDATE CASCADE` ke `"ba_session"("id")` dan `"ba_user"("id")`.
   - **Trigger Integritas Referensial Non-Destruktif (`operator_users.auth_user_id -> ba_user.id`)**:
     - `trg_operator_users_auth_user_fk_ins` (BEFORE INSERT — menolak `auth_user_id` yatim dengan `FOREIGN KEY constraint failed`).
     - `trg_operator_users_auth_user_fk_upd` (BEFORE UPDATE OF `auth_user_id` — menolak pembaruan `auth_user_id` ke `ba_user.id` yang tidak ada).
     - `trg_ba_user_delete_nullify_operator` (AFTER DELETE ON `ba_user` — menegakkan `ON DELETE SET NULL` agar baris `operator_users` tidak ikut terhapus).
     - `trg_ba_user_update_cascade_operator` (AFTER UPDATE OF `id` ON `ba_user` — menegakkan `ON UPDATE CASCADE`).
   - **Postcondition**: Memverifikasi `PRAGMA foreign_key_list("ba_session_assurance")` dan keberadaan keempat trigger tersebut.
3. **Skema Pendamping PostgreSQL (`server/db/migrations/phase5xAuthPostgresSchema.ts`)**:
   - Menyediakan `POSTGRES_PHASE5X_ADDITIVE_DDL` dan `POSTGRES_PHASE5X_ROLLBACK_DDL` terpisah dari `postgresTargetSchema.ts` sehingga skema target utama maupun trigger ledger append-only tidak disentuh.
   - Menggunakan foreign key deklaratif PostgreSQL: `CONSTRAINT fk_operator_users_auth_user FOREIGN KEY (auth_user_id) REFERENCES "ba_user"("id") ON DELETE SET NULL ON UPDATE CASCADE`, ditambah indeks unik parsial `idx_operator_users_email` dan `idx_operator_users_auth_user`, serta tabel `ba_session_assurance`.
4. **Pembaruan Guard Backup (`server/db/backup.ts`)**:
   - Menambahkan `ba_rate_limit` dan `ba_session_assurance` ke `forbiddenTopKeys` dalam `verifyBackupBundle()`.

> **Catatan Kejujuran Teknis**: Pada SQLite, keterbatasan `ALTER TABLE ... ADD COLUMN ... REFERENCES` yang tidak selalu dapat ditambahkan secara aman ke tabel eksisting diatasi secara non-destruktif menggunakan trigger SQLite pada migrasi `016` (untuk `operator_users.auth_user_id`) dan FK deklaratif pada `ba_session_assurance` serta seluruh tabel `ba_*` (`015`). Pada PostgreSQL, `fk_operator_users_auth_user` dideklarasikan langsung melalui `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY`.

---

## 2. Rollback Completeness

### Temuan Awal
- Dokumen rollback sebelumnya belum memisahkan rollback aplikasi, rollback data autentikasi, dan rollback skema, serta belum mengaudit dampak 4 kolom tambahan pada `operator_users`.

### Remediasi yang Diterapkan
- Pembaruan `docs/phase-5x/STAGE_B_ROLLBACK_PLAN.md` dan pembuatan `docs/phase-5x/STAGE_B_REVIEW_ROLLBACK.md`:
  - **A. Application Rollback**: Memulihkan `server.ts`, dependensi `package.json`/`package-lock.json`, dan modul Stage B tanpa mengganggu `ksb_admin_session` atau Google Sheets.
  - **B. Authentication Data Rollback**: Snapshot SQLite terenkripsi + SHA-256, pembersihan `ba_session`, pencegahan kebocoran `ba_*` di backup JSON (`verifyBackupBundle`).
  - **C. Schema Rollback**: Prosedur LIFO `016` -> `015` via `rollbackMigrationStep()`. Keempat kolom aditif `operator_users` (`email`, `auth_user_id`, `must_reset_password`, `mfa_required`) **tidak dihapus otomatis** guna menghindari table rebuild destruktif pada SQLite dan risiko terganggunya FK `operator_sessions`.

---

## 3. Docker CI Validation

### Temuan Awal
- CLI `docker` tidak tersedia di sandbox lokal sehingga `Dockerfile` belum tervalidasi via build & runtime smoke test otomatis.

### Remediasi & Keterbatasan Eksplisit
- Dibuat workflow terpisah **`.github/workflows/docker-ci.yml`** (tanpa mengubah `.github/workflows/ci.yml` yang sudah berjalan) untuk:
  1. Membangun Docker image dari `Dockerfile` (`docker build --no-cache`).
  2. Memastikan image berjalan sebagai user non-root `node` (`Config.User = "node"`) dan **tidak** mengandung `.env`, file `.sqlite*`, direktori `data/`, maupun `3000/`.
  3. Menguji **fail-fast startup** saat `NODE_ENV=production` berjalan tanpa secret (`exit code != 0`).
  4. Menjalankan container smoke test menggunakan secret acak ephemeral (`openssl rand -hex`) dan bind mount sementara ke `/mnt/ksb-data`, memvalidasi `/api/health` (`200`), `/api/ready` (`200`), `/api/auth/ok` (`503` saat DB belum migrasi `015`/`016`), `/api/auth/sign-up/email` (`403`), `/admin.html` (`404`), dan security headers (`X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, `X-Frame-Options: DENY`).
  5. Tanpa langkah deployment apa pun.
- **Keterbatasan Sandbox Lokal**: Perintah `docker --version` di sandbox mengembalikan tidak tersedianya `docker` CLI. Validasi Docker container penuh dilakukan oleh runner GitHub Actions (`ubuntu-latest`) melalui `.github/workflows/docker-ci.yml`, sementara runtime bundle produksi (`node dist-server/server.mjs`) tetap diuji langsung secara lokal pada port terisolasi.

---

## 4. Passkey MFA Assurance & Kebijakan Reautentikasi Backend

### Temuan Awal
- Plugin `@better-auth/passkey` pada Better Auth `1.7.30` membuat `ba_session` aktif segera setelah `/api/auth/passkey/verify-authentication` berhasil, meskipun `twoFactorEnabled = 1`, dan endpoint seperti `/passkey/delete-passkey` serta `/passkey/update-passkey` hanya memakai `sessionMiddleware` (tanpa cek kesegaran sesi maupun status MFA KSB).

### Remediasi yang Diterapkan
1. **Modul `server/auth/sessionAssurance.ts`**:
   - Menegakkan kebijakan bahwa **WebAuthn `userVerification: 'required'` tidak pernah dihitung sebagai MFA** (`mfaVerified` tetap `false`, `requiresMfaStepUp = true`, `mfaSatisfied = false` saat `mfa_required = 1`).
   - Memeriksa eligibilitas identitas (`evaluateIdentityAccess`): menolak user tidak terdaftar, operator dengan `is_active = 0` (`ACCOUNT_DISABLED`), serta peran `technician` (`TECHNICIAN_ROLE_FORBIDDEN`).
   - Memusatkan kebijakan per-endpoint pada `resolveSensitiveAuthPolicy()` dan `checkSensitiveEndpointPolicy()` (`REAUTH_MAX_AGE_MS = 10 menit`).
2. **Database Hooks di `server/auth/betterAuth.ts`**:
   - `session.create.before`: Mencegat pembuatan sesi untuk akun nonaktif atau peran `technician`.
   - `session.create.after`: Mencatat `ba_session_assurance` (`authMethod: 'passkey', mfaVerified: false` untuk login Passkey).
   - `hasBetterAuthTables(db)`: Memerlukan tabel `015` **dan** `ba_session_assurance` (`016`), sehingga app otomatis fail-closed (`503`) sebelum kedua migrasi lengkap.
3. **Gerbang Pre-Handler, Post-Handler, & Reautentikasi di `server.ts`**:
   - **Login Passkey (`POST /api/auth/passkey/verify-authentication`)**: Memvalidasi eligibilitas identitas sebelum menerbitkan sesi; mengembalikan `authMethod: 'passkey'`, `mfaVerified: false`, `mfaAssuranceRequired: true`, `mfaSatisfied: false`, dan `userVerificationSatisfiesMfa: false` serta mempertahankan `Set-Cookie`.
   - **Step-up MFA (`POST /api/auth/two-factor/verify-totp` & `/two-factor/verify-backup-code`)**: Meningkatkan `ba_session_assurance` menjadi `passkey_totp` / `passkey_backup_code` (`mfaVerified = true`, `mfaSatisfied = true`), sekaligus menangani pergantian `session.id` oleh `replaceSession()` saat aktivasi TOTP pertama kali agar FK `ba_session_assurance` tetap konsisten.
   - **Endpoint KSB Khusus**:
     - `GET /api/auth/ksb/session-assurance`: Mengembalikan status autentikasi, validitas sesi, metode auth, status MFA, dan kesegaran reautentikasi (`401`/`403` bila tidak sah).
     - `POST /api/auth/ksb/reauthenticate`: Memverifikasi `password` (`verifyPassword`) atau `totpCode` (`betterAuthInstance.api.verifyTOTP`), dilindungi `reauthLockouts` (`AuthLockoutLimiter`), lalu memperbarui `ba_session_assurance.reauthenticatedAt` serta menyelaraskan `ba_session.createdAt`/`updatedAt`.
   - **Penegakan Kebijakan Ketat**:
     - Endpoint baca sensitif (`GET /passkey/list-user-passkeys`, `/list-sessions`, `/list-accounts`): wajib sesi sah + identitas aktif non-technician + **MFA terverifikasi** (`403 MFA_ASSURANCE_REQUIRED` bila login hanya via Passkey).
     - Endpoint mutasi sensitif (`GET /passkey/generate-register-options`, `POST /passkey/verify-registration`, `POST /passkey/delete-passkey`, `POST /passkey/update-passkey`, `POST /change-password`, `POST /change-email`, `POST /update-user`, `POST /delete-user`, `POST /unlink-account`, `POST /link-social`, `POST /revoke-session*`, `POST /two-factor/generate-backup-codes`): wajib sesi sah + identitas aktif + **MFA terverifikasi** + **reautentikasi segar (<= 10 menit)** (`403 REAUTHENTICATION_REQUIRED` bila kedaluwarsa).
     - `POST /two-factor/disable`: Diblokir dengan `403 MFA_POLICY_MANDATORY` saat kebijakan `mfa_required` berlaku.
     - `POST /two-factor/enable` & `POST /two-factor/get-totp-uri`: Memerlukan reautentikasi segar, serta memerlukan MFA terverifikasi jika 2FA sudah aktif (mencegah pembacaan rahasia TOTP oleh sesi Passkey tanpa MFA).

---

<a id="doc-44-docs-phase-5x-stage-b-review-rollback-md"></a>
### [44] docs/phase-5x/STAGE_B_REVIEW_ROLLBACK.md

**Original Path:** `docs/phase-5x/STAGE_B_REVIEW_ROLLBACK.md`

# STAGE B REVIEW ROLLBACK AUDIT — Phase 5X Acceptance Gate

Dokumen ini merangkum hasil audit kelengkapan rollback Stage B beserta prosedur verifikasi terpisah untuk **Application Rollback**, **Authentication Data Rollback**, dan **Schema Rollback**.

---

## 1. Ringkasan Temuan Review & Perbaikan

- **Temuan Sebelumnya**: Rencana rollback awal hanya membahas rollback kode dan `015_better_auth_hybrid_schema`, tanpa memisahkan rollback data autentikasi dari rollback skema serta belum mengaudit keempat kolom aditif pada `operator_users`.
- **Perbaikan yang Diterapkan**:
  1. Pemisahan tegas menjadi **A. Application Rollback**, **B. Authentication Data Rollback**, dan **C. Schema Rollback** di `docs/phase-5x/STAGE_B_ROLLBACK_PLAN.md`.
  2. Penambahan prosedur rollback LIFO **016 -> 015** menyusul penambahan migrasi `016_better_auth_referential_integrity_and_assurance`.
  3. Penegasan bahwa keempat kolom aditif (`email`, `auth_user_id`, `must_reset_password`, `mfa_required`) pada `operator_users` **tidak dihapus otomatis** saat rollback untuk menghindari table-rebuild destruktif dan potensi putusnya FK `operator_sessions`.
  4. Penambahan `POSTGRES_PHASE5X_ROLLBACK_DDL` di `server/db/migrations/phase5xAuthPostgresSchema.ts` sebagai pasangan non-destruktif untuk target PostgreSQL.

---

## 2. Matriks Prosedur Rollback Terpisah

| Domain | Cakupan | Dampak ke Layanan CRM Aktif | Bukti Pengujian Lokal |
| :--- | :--- | :--- | :--- |
| **A. Application** | `server.ts` mount `/api/auth/*`, `betterAuth.ts`, `sessionAssurance.ts`, `package.json`/`package-lock.json` | Zero downtime ke `/api/admin/*` (`ksb_admin_session`) & OLTP pesanan | Route `/api/auth/*` tetap terisolasi sebelum `express.json()` |
| **B. Auth Data** | Backup fisik SQLite + checksum, pencabutan `ba_session`, pencegahan ekspor `ba_*` via `verifyBackupBundle()` | Tidak mencemari JSON backup operasional (`ba_session_assurance` & `ba_rate_limit` juga diblokir) | Diverifikasi di test #14 (`verifyBackupBundle`) |
| **C. Schema** | LIFO `rollbackMigrationStep`: `016` (4 trigger + `ba_session_assurance`) -> `015` (indeks & tabel `ba_*`), 4 kolom `operator_users` dipertahankan | Data `service_orders`, `customers`, `operator_users`, dan `payment_ledger` 100% utuh | Diverifikasi di test #5/#6 dan test #18 (`phase5xStageBAuthFoundation.test.ts`) |

---

## 3. Verifikasi Urutan Rollback Migrasi (016 -> 015)

Urutan eksekusi yang teruji pada database terisolasi (`tests/integration/phase5xStageBAuthFoundation.test.ts`, Test #5/#6 & #18):

1. `rollbackMigrationStep(db, step016)`:
   - `isBetterAuthAssuranceSchemaAvailable(db)` kembali menjadi `false`.
   - Keempat trigger `trg_operator_users_auth_user_fk_ins`, `trg_operator_users_auth_user_fk_upd`, `trg_ba_user_delete_nullify_operator`, `trg_ba_user_update_cascade_operator` terhapus.
   - Baris pada `operator_users` dan 4 kolom aditif tetap utuh tanpa kehilangan data.
2. `rollbackMigrationStep(db, step015)`:
   - `isBetterAuthSchemaAvailable(db)` kembali menjadi `false`.
   - Seluruh tabel `ba_*` dan indeksnya terhapus; `service_orders` dan tabel inti tetap utuh.
3. Jalur balik PostgreSQL (untuk skema pendamping Stage B masa depan):
   - Mengacu `POSTGRES_PHASE5X_ROLLBACK_DDL` pada `server/db/migrations/phase5xAuthPostgresSchema.ts` (menghapus `CONSTRAINT fk_operator_users_auth_user`, indeks parsial, dan tabel `ba_*` secara `IF EXISTS`).

---

<a id="doc-45-docs-phase-5x-stage-b-review-test-report-md"></a>
### [45] docs/phase-5x/STAGE_B_REVIEW_TEST_REPORT.md

**Original Path:** `docs/phase-5x/STAGE_B_REVIEW_TEST_REPORT.md`

# STAGE B REVIEW TEST REPORT — Phase 5X Acceptance Gate

Laporan ini merangkum seluruh pengujian aktual yang dieksekusi setelah perbaikan 4 temuan review Stage B.

---

## 1. Lingkungan Uji

- **Runtime Node.js**: `v22.23.5`
- **Database Uji**: `node:sqlite` (`DatabaseSync`, direktori sementara terisolasi via `setupIsolatedTestEnv`)
- **Database Preview Terproteksi (`/app/applet/3000/ksb_ops.sqlite`)**: Tetap tidak tersentuh (`4096 bytes`, `mtime: 2026-12-09T01:58:59.323Z`; `/api/auth/ok` mengembalikan `503`, `/api/ready` mengembalikan `200`).
- **Docker CLI Lokal**: Tidak tersedia di sandbox (`docker: not found`). Validasi image Docker didelegasikan ke `.github/workflows/docker-ci.yml`, sementara runtime produksi terkompilasi (`node dist-server/server.mjs`) diverifikasi langsung secara lokal.

---

## 2. Ringkasan Eksekusi Perintah Validasi

| Pemeriksaan | Perintah | Hasil | Catatan |
| :--- | :--- | :--- | :--- |
| TypeScript Typecheck | `npm run lint` (`tsc --noEmit`) | **LULUS (0 errors)** | Seluruh modul `server/`, `src/`, dan `tests/` tervalidasi |
| Build Produksi | `npm run build` | **LULUS** | Menghasilkan bundle `dist/` dan `dist-server/server.mjs` |
| Suite Tes Otomatis | `npm test` | **LULUS: 27 file, 101 tes** | Mencakup 12 test suite mendalam di `tests/integration/phase5xStageBAuthFoundation.test.ts` |
| Runtime Produksi Lokal | `node dist-server/server.mjs` (port `18082`, temp `KSB_DATA_DIR`) | **LULUS** | Fail-fast exit `1` tanpa secret; `/api/health=200`, `/api/ready=200`, `/api/auth/ok=503`, `/api/auth/sign-up/email=403`, `/admin.html=404`, header keamanan aktif |
| Docker Image Build | `docker build` | **TERBATAS DI LOKAL -> CI** | `docker` CLI tidak tersedia di sandbox; workflow CI terpisah ditambahkan di `.github/workflows/docker-ci.yml` |

---

## 3. Cakupan Tes Baru & Pembaruan pada `phase5xStageBAuthFoundation.test.ts`

1. **Test #3, #4, #5 & #6 (Skema & Rollback LIFO `016` -> `015`)**:
   - Memverifikasi seluruh tabel `ba_*` (`015`) dan `ba_session_assurance` (`016`), idempotensi migrasi berulang, proteksi `/app/applet/3000`, serta rollback LIFO `016` -> `015` yang mempertahankan data `service_orders` dan `operator_users`.
2. **Test #18 (Database Referential Integrity — Temuan 1)**:
   - Memverifikasi `PRAGMA foreign_key_list("ba_session_assurance")` ke `ba_session` dan `ba_user` (`ON DELETE CASCADE ON UPDATE CASCADE`).
   - Memverifikasi trigger SQLite pada `operator_users.auth_user_id`: `INSERT` / `UPDATE` nilai orphan ditolak (`FOREIGN KEY constraint failed`), `UPDATE ba_user.id` melakukan cascade (`ON UPDATE CASCADE`), dan `DELETE FROM ba_user` menegakkan `ON DELETE SET NULL` tanpa menghapus baris `operator_users`.
   - Memverifikasi precondition `016` menolak migrasi jika terdapat baris `auth_user_id` yatim, rollback `016` menjaga 4 kolom aditif tetap utuh, serta `POSTGRES_PHASE5X_ADDITIVE_DDL` memuat constraint FK dan rollback pendamping.
3. **Test #19, #20 & #21 (Passkey WebAuthn + MFA Assurance + Reautentikasi + Identity Gating — Temuan 4)**:
   - Memverifikasi registrasi Passkey ditolak (`403 MFA_ASSURANCE_REQUIRED`) sebelum TOTP diverifikasi.
   - Menjalankan aktivasi TOTP (`/two-factor/enable` + `/two-factor/verify-totp`), memverifikasi `two-factor/disable` diblokir (`403 MFA_POLICY_MANDATORY`), lalu mendaftarkan Passkey ES256 (WebAuthn `P-256` nyata via `node:crypto`).
   - Melakukan login via Passkey (`/passkey/verify-authentication` dengan flag `UV=1`) dan membuktikan response menandai `authMethod: 'passkey'`, `mfaVerified: false`, `mfaAssuranceRequired: true`, `mfaSatisfied: false`, `userVerificationSatisfiesMfa: false`.
   - Membuktikan sesi Passkey-only ditolak `403 MFA_ASSURANCE_REQUIRED` pada `list-user-passkeys`, `generate-register-options`, `update-passkey`, `delete-passkey`, `change-password`, `two-factor/get-totp-uri`, dan `two-factor/generate-backup-codes`.
   - Melakukan step-up TOTP pada sesi Passkey yang sama (`/two-factor/verify-totp`) hingga status berubah menjadi `passkey_totp`, `mfaVerified: true`, `mfaSatisfied: true`, dan `list-user-passkeys` mengembalikan `200 OK`.
   - Menguji kedaluwarsa jendela reautentikasi (> 10 menit), memverifikasi penolakan `403 REAUTHENTICATION_REQUIRED` pada `update-passkey` dan `delete-passkey`, penolakan `401` pada kredensial salah di `/api/auth/ksb/reauthenticate`, pemulihan jendela reautentikasi lewat password maupun TOTP (`200`), dan keberhasilan `update-passkey` & `delete-passkey`.
   - Memverifikasi penolakan `403 ACCOUNT_DISABLED` untuk operator nonaktif (baik pada sesi berjalan maupun saat login Passkey) serta `403 TECHNICIAN_ROLE_FORBIDDEN` untuk peran `technician`.

---

<a id="doc-46-docs-phase-5x-stage-b-rollback-plan-md"></a>
### [46] docs/phase-5x/STAGE_B_ROLLBACK_PLAN.md

**Original Path:** `docs/phase-5x/STAGE_B_ROLLBACK_PLAN.md`

# STAGE B ROLLBACK PLAN — Better Auth Backend Foundation (Revised)

Dokumen ini menetapkan prosedur rollback terkontrol untuk fondasi backend Better Auth (Stage B) apabila ditemukan kendala teknis, dipisahkan menjadi tiga domain independen (**Application Rollback**, **Authentication Data Rollback**, dan **Schema Rollback**) agar sistem operasional CRM dan autentikasi admin eksisting (`ksb_admin_session`) tetap utuh tanpa kehilangan data.

---

## 0. Status Preview Database & Kebijakan Umum

- Database preview `/app/applet/3000/ksb_ops.sqlite` **tidak pernah dimigrasi** ke `015_better_auth_hybrid_schema` maupun `016_better_auth_referential_integrity_and_assurance` (dijaga oleh guard `isProtectedLivePreviewPath()`). Tidak ada rollback skema yang diperlukan pada direktori `3000/`.
- Selama Stage B, endpoint admin operasional `/api/admin/*`, cookie `ksb_admin_session`, RBAC 6 peran `operator_users`, dan integrasi Google OAuth/Sheets tetap aktif dan independen dari `/api/auth/*`.
- **Aturan Wajib**: Rollback **dilarang** menghapus baris `operator_users` atau menjatuhkan kolom secara otomatis (`DROP COLUMN` / table rebuild) karena dapat memicu risiko penguncian WAL, kegagalan constraint, atau hilangnya jejak audit pemetaan identitas.

---

## A. Application Rollback (Mengembalikan Aplikasi ke Kondisi Pra-Stage B)

1. **Rollback Kode Runtime Server (`server.ts`)**:
   - Hapus import `toNodeHandler` (`better-auth/node`), `verifyPassword` (`better-auth/crypto`), `./server/auth/betterAuth.ts`, dan `./server/auth/sessionAssurance.ts`.
   - Hapus `validateBetterAuthSecurityConfig(...)`, `reauthLockouts`, `betterAuthInstance`, `betterAuthNodeHandler`, dan route `app.all('/api/auth/*', ...)` sebelum `express.json()`.
2. **Hapus Modul Stage B** (jika ingin menghapus kode Stage B sepenuhnya):
   - `server/auth/betterAuth.ts`
   - `server/auth/sessionAssurance.ts`
   - `server/db/migrations/phase5xAuthSqliteMigrations.ts`
   - `server/db/migrations/phase5xAuthPostgresSchema.ts`
   - `tests/integration/phase5xStageBAuthFoundation.test.ts`
   - `.github/workflows/docker-ci.yml` (opsional; tidak memengaruhi `.github/workflows/ci.yml`)
3. **Pertahankan Kebersihan Backup & Env**:
   - Pertahankan key `ba_*` pada `forbiddenTopKeys` di `server/db/backup.ts` hingga seluruh tabel `ba_*` bersih jika diinginkan, atau kembalikan diff pada `server/db/backup.ts` dan `.env.example`.
4. **Restore Dependensi (`package.json` & `package-lock.json`)**:
   - Kembalikan ke commit sebelum Stage B (`git checkout <pre-stage-b-commit> -- package.json package-lock.json`) lalu jalankan `npm ci`.
5. **Verifikasi Layanan Pasca Application Rollback**:
   - Pastikan `/api/health` dan `/api/ready` mengembalikan `200 OK`.
   - Pastikan `/api/admin/auth/login` (cookie `ksb_admin_session`) dan integrasi Google Sheets berjalan normal.
   - Jalankan `npx tsc --noEmit`, `npm run build`, dan `npm test`.

---

## B. Authentication Data Rollback (Prosedur Backup, Verifikasi, dan Retensi Data Auth)

Jika tabel `ba_*` pernah diisi pada lingkungan staging/uji sebelum Stage B ditarik kembali:

1. **Hentikan Penulisan Auth & Ambil Snapshot Terenkripsi**:
   - Hentikan sementara container/proses aplikasi (agar WAL SQLite di-checkpoint bersih).
   - Jalankan backup file SQLite fisik secara konsisten (`sqlite3 ksb_ops.sqlite ".backup 'ksb_ops_pre_rollback.sqlite'"`) plus checksum SHA-256.
   - Catat bahwa `buildBackupPayload()` / `verifyBackupBundle()` CRM **memblokir** ekspor/impor `ba_user`, `ba_session`, `ba_session_assurance`, `ba_account`, `ba_verification`, `ba_two_factor`, `ba_passkey`, dan `ba_rate_limit` agar kredensial & token autentikasi tidak bocor ke file backup operasional JSON.
2. **Validasi Sebelum Modifikasi Data**:
   - Hitung jumlah record aktif pada `ba_user`, `ba_session`, `ba_session_assurance`, `ba_two_factor`, `ba_passkey`, dan baris `operator_users` yang memiliki `email IS NOT NULL OR auth_user_id IS NOT NULL`.
   - Jika terdapat sesi aktif (`ba_session`), cabut dengan `DELETE FROM "ba_session";` terlebih dahulu tanpa menyentuh `operator_users` atau `admin_sessions` (cookie `ksb_admin_session`).
3. **Audit Relasi Operator Link**:
   - Sebelum menonaktifkan atau mengosongkan `ba_user`, verifikasi tidak ada ketergantungan autentikasi aktif pada `/api/auth/*`. Karena trigger `016` menerapkan `ON DELETE SET NULL`, penghapusan baris `ba_user` tidak menghapus baris `operator_users`.

---

## C. Schema Rollback (Tabel `ba_*`, Trigger `016`, dan 4 Kolom Aditif `operator_users`)

Urutan rollback skema wajib mengikuti **LIFO (`016` lalu `015`)** melalui `rollbackMigrationStep()` di `server/db/migrationEngine.ts`.

### C.1 Langkah Rollback Otomatis yang Aman (`016` -> `015`)

1. **Rollback Migrasi `016_better_auth_referential_integrity_and_assurance`**:
   - Menjalankan `MIG_016_DOWN`:
     - Menghapus trigger `trg_ba_user_update_cascade_operator`, `trg_ba_user_delete_nullify_operator`, `trg_operator_users_auth_user_fk_upd`, `trg_operator_users_auth_user_fk_ins`.
     - Menghapus indeks `ba_session_assurance_userId_idx` dan tabel `ba_session_assurance`.
     - Menghapus catatan `016_better_auth_referential_integrity_and_assurance` dari `schema_migrations`.
2. **Rollback Migrasi `015_better_auth_hybrid_schema`**:
   - Menjalankan `MIG_015_DOWN`:
     - Menghapus indeks `idx_operator_users_auth_user`, `idx_operator_users_email`, dan seluruh indeks `ba_*`.
     - Menghapus tabel `ba_rate_limit`, `ba_passkey`, `ba_two_factor`, `ba_verification`, `ba_account`, `ba_session`, `ba_user`.
     - Menghapus catatan `015_better_auth_hybrid_schema` dari `schema_migrations`.

### C.2 Audit 4 Kolom Aditif pada `operator_users` (Tidak Dihapus Otomatis)

Migrasi `015` menambahkan 4 kolom aditif non-destruktif pada `operator_users`:

| Kolom | Tipe & Constraint | Kebijakan Rollback | Risiko Jika Dihapus Otomatis |
| :--- | :--- | :--- | :--- |
| `email` | `TEXT` (nullable, diindeks via `idx_operator_users_email` yang di-drop oleh `015` DOWN) | **Dipertahankan (retention)** pada rollback otomatis | `ALTER TABLE DROP COLUMN` pada SQLite berisiko gagal saat ada dependensi indeks/view atau memicu table-rebuild penuh |
| `auth_user_id` | `TEXT` (nullable; trigger `016` & indeks unik di-drop saat rollback) | **Dipertahankan (retention)** sebagai nilai `NULL`/audit histori link | Table rebuild berisiko memutus FK `operator_sessions.operator_id -> operator_users(id)` dan mengunci write OLTP |
| `must_reset_password` | `INTEGER NOT NULL DEFAULT 0 CHECK (IN (0, 1))` | **Dipertahankan (retention)** dengan default aman `0` | Menghapus kolom pada SQLite lama atau table rebuild meningkatkan risiko downtime & korupsi WAL |
| `mfa_required` | `INTEGER NOT NULL DEFAULT 1 CHECK (IN (0, 1))` | **Dipertahankan (retention)** dengan default aman `1` | Menghilangkan catatan kebijakan per-operator jika Stage B kembali diaktifkan |

- Seluruh query `server/auth.ts` saat ini menggunakan daftar kolom eksplisit (tidak bergantung pada posisi `SELECT *` yang memecah UI/API jika kolom aditif bernilai `NULL`/default).
- Jika di lingkungan PostgreSQL atau SQLite staging benar-benar diperlukan pembersihan total kolom pasca-verifikasi backup, prosedur manual terpisah barulah dapat dijalankan setelah jendela pemeliharaan (`VACUUM`/maintenance window), **bukan** lewat rollback otomatis.
- Untuk skema pendamping PostgreSQL (`server/db/migrations/phase5xAuthPostgresSchema.ts`), rollback tersedia secara eksplisit pada `POSTGRES_PHASE5X_ROLLBACK_DDL` (mengurutkan `DROP CONSTRAINT fk_operator_users_auth_user`, drop indeks parsial, dan drop tabel `ba_session_assurance` / `ba_*`).

---

<a id="doc-47-docs-phase-5x-stage-b-test-report-md"></a>
### [47] docs/phase-5x/STAGE_B_TEST_REPORT.md

**Original Path:** `docs/phase-5x/STAGE_B_TEST_REPORT.md`

# STAGE B TEST REPORT — Better Auth Backend Foundation

**Tanggal Verifikasi:** 2026-12-08  
**Hasil Akhir:** `PASS` (27 file uji, 99 tes lulus 100%, TypeScript `--noEmit` bersih, build produksi Vite + server berhasil)  
**Catatan Lingkungan:** `docker` CLI tidak tersedia di container sandbox sehingga build image container penuh belum dijalankan langsung di sandbox; sebagai gantinya, perintah instalasi & build identik `Dockerfile` (`npm ci`, `npm ci --omit=dev`, `npm run build`) diverifikasi dengan exit code `0`.

---

## 1. Ringkasan Eksekusi Command Verifikasi

| Pemeriksaan | Perintah | Hasil | Catatan |
|---|---|---|---|
| Typecheck | `npx tsc --noEmit` (`npm run lint`) | `PASS` (exit `0`) | 0 error tipe di seluruh codebase client, server, dan tests. |
| Production Build | `npm run build` (`vite build && node scripts/build-server.mjs`) | `PASS` (exit `0`) | Client bundle (`dist/`) dan server bundle (`dist-server/server.mjs` = `570,727` bytes) berhasil dikompilasi. |
| Lockfile CI (`dev + prod`) | `npm ci --no-audit --no-fund` (pada `/tmp/ksb-ci-verify`) | `PASS` (exit `0`) | `added 311 packages in 13s`. |
| Lockfile Prod (`Dockerfile` parity) | `npm ci --omit=dev --no-audit --no-fund` (pada `/tmp/ksb-ci-verify`) | `PASS` (exit `0`) | `added 216 packages in 9s`. |
| Full Test Suite | `npm test` (`vitest run`) | `PASS` (`27 passed`, `99 passed`) | Semua suite eksisting + suite baru Stage B lulus tanpa skip/mock bypass. |
| Integritas Preview DB | `stat -c '%n %s %Y' /app/applet/3000/ksb_ops.sqlite` | `UNCHANGED` (`4096 1796698981`) | Ukuran & timestamp sebelum/sesudah identik; dev server `/api/ready` tetap `200 OK`. |

---

## 2. Matriks Verifikasi Suite Baru (`tests/integration/phase5xStageBAuthFoundation.test.ts`)

| # | Skenario Uji Stage B | Status | Fakta Terverifikasi |
|---|---|---|---|
| 1 | Better Auth initialization & read-only DB safety | `PASS` | `createBetterAuthInstance` pada SQLite `{ readOnly: true }` menghasilkan `Buffer.compare === 0` (nol DDL/write). |
| 2 | `node:sqlite` (`DatabaseSync`) transactions, parameterized queries, & concurrency | `PASS` | `BEGIN IMMEDIATE ... COMMIT`, parameterized query, serta 6 request HTTP paralel ke `/api/auth/ok` dan `/api/auth/get-session` lulus. |
| 3 | Schema creation (`bootstrapPhase5xAuthSchema`) | `PASS` | Seluruh 7 tabel `ba_*` + 4 kolom aditif `operator_users` tercipta melalui `015_better_auth_hybrid_schema`. |
| 4 | Schema constraints & FK cascades | `PASS` | Email unik, `credentialID` unik, `counter >= 0`, serta `ON DELETE CASCADE` dari `ba_user` ke `ba_session` dan `ba_passkey` teruji. |
| 5 | Migration repeatability, checksums, & preview DB guard | `PASS` | Eksekusi ulang `015` masuk `skippedVersions`; jalur `/app/applet/3000/ksb_ops.sqlite` ditolak `MIGRATION BLOCKED`. |
| 6 | Migration rollback (`rollbackMigrationStep`) | `PASS` | Rollback `015_better_auth_hybrid_schema` menghapus tabel `ba_*` sambil menjaga `service_orders` & data operasional tetap utuh. |
| 7 | Express 4 route integration & pre-migration fail-closed | `PASS` | `GET /api/auth/ok` mengembalikan `503` sebelum migrasi, `200 { ok: true }` setelah migrasi; `POST /api/auth/sign-in/email` memproses body JSON cleanly. |
| 8 | Middleware ordering (`express.json()` pasca Better Auth) & security headers | `PASS` | Header `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy`, dan `X-Request-Id` hadir; route hilir `POST /api/public/orders` (`201`) tetap normal. |
| 9 | Public sign-up blocking | `PASS` | `POST /api/auth/sign-up/email` diblokir `403` oleh guard Express dan juga diblokir pada pemanggilan langsung `auth.handler` (`disableSignUp` + `databaseHooks`); nol baris masuk `ba_user`. |
| 10 | Generic login errors & anti-enumeration | `PASS` | Email tidak terdaftar vs password salah mengembalikan HTTP `401` dan body identik (`INVALID_CREDENTIALS`). |
| 11 | Shared SQLite DB rate limit & anti IP-spoofing | `PASS` | Tabel `ba_rate_limit` mengunci percobaan ke-6 (`429`) lintas 2 instance `createApp()` terpisah dan mengabaikan header palsu `X-Forwarded-For` / `x-ksb-client-ip` saat `trustProxy: false`. |
| 12 | Secure cookie configuration | `PASS` | Mode produksi HTTPS (`trustProxy: 1`, `X-Forwarded-Proto: https`) menyetel cookie `ksb_ba` dengan atribut `HttpOnly`, `Secure`, dan `SameSite=Strict`. |
| 13 | CSRF `Origin`/`Referer`/`Sec-Fetch-Site` checks & prod secret check | `PASS` | Origin/Referer cross-site serta `Sec-Fetch-Site: cross-site` ditolak `403` dan tercatat di `sentinel_security_alerts` (`csrf_session_abuse`); `validateBetterAuthSecurityConfig` menolak secret `< 32` atau URL non-HTTPS di produksi. |
| 14 | Log redaction & backup injection guard | `PASS` | `redactSensitive` menyensor `secret`, `password`, `token`, `credential`; `verifyBackupBundle` menolak semua payload mengandung kunci `ba_*`. |
| 15 | Coexistence dengan legacy admin auth | `PASS` | `POST /api/admin/auth/login` tetap mengeluarkan cookie `ksb_admin_session` secara normal. |
| 16 | Coexistence dengan RBAC 6-role | `PASS` | Seluruh 6 role (`owner`, `administrator`, `finance`, `customer_service`, `operations`, `technician`) dan penolakan `403` untuk `customer_service` pada `PUT /api/admin/settings` tetap berlaku. |
| 17 | Coexistence dengan Google OAuth/Sheets & CSP | `PASS` | Header CSP `/api/admin/settings` tetap mempertahankan `accounts.google.com/gsi/client` dan `sheets.googleapis.com`; `getSheetsMirrorStatus()` tetap operasional. |

---

## 3. Isolasi Lingkungan Uji

Seluruh eksekusi `phase5xStageBAuthFoundation.test.ts` menggunakan `setupIsolatedTestEnv()` (`os.tmpdir()` unik per test + `cleanup()` menghapus direktori temporer) serta mereset variabel lingkungan `BETTER_AUTH_*` dan cache secret dev di setiap `beforeEach`/`afterEach`.

---

## 6. Phase 5.x — Environment Security Remediation & Phase D1 (docs/phase-5x/environment-remediation/)

<a id="doc-48-docs-phase-5x-environment-remediation-checkpoint-3-backup-encryption-design-md"></a>
### [48] docs/phase-5x/environment-remediation/CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN.md

**Original Path:** `docs/phase-5x/environment-remediation/CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN.md`

# Checkpoint 3 Design — Production Backup Encryption, Key Derivation, Compatibility & Recovery

**Project:** KITA SIAP BANTU (KSB)  
**Phase / Gate:** Checkpoint 3 — Design-Only Specification (NO code or DB modifications performed)  
**Scope:** Covers items 1–5 of the Checkpoint 3 Design Scope:
1. Production backup encryption architecture
2. AES-256-GCM implementation review (`server/db/backup.ts`)
3. Backup key derivation and entropy requirements
4. Existing backup compatibility analysis
5. Backup recovery and rollback design

---

## 1. Current Baseline Audit (Verified Against Source & Disk)

### 1.1 Source Modules & Endpoints Audited
- `server/db/backup.ts` (`lines 1-781`):
  - Encryption format `BACKUP_ENVELOPE_FORMAT = 'ksb-backup-enc-v1'` (`line 11`), fixed `BACKUP_AAD = Buffer.from('ksb-backup-v1', 'utf8')` (`line 12`), static hardcoded salt `BACKUP_KEY_SALT = 'ksb-backup-aes-gcm-v1'` (`line 13`).
  - `resolveBackupEncryptionKey()` (`lines 86-102`): checks `raw.length >= 16` chars, runs `crypto.scryptSync(raw, BACKUP_KEY_SALT, 32)` with Node default parameters (`N=16384, r=8, p=1`), caches raw secret string -> derived `Buffer` in process-local `Map` (`max 8` entries).
  - `runDailyBackupIfNeeded()` (`lines 278-344`): if `resolveBackupEncryptionKey()` returns `null`, writes **plaintext** `ksb-auto-backup-YYYY-MM-DD.json` (`0o600`), even when `NODE_ENV === 'production'`.
  - `createPreRestoreSnapshot()` (`lines 224-276`): uses `VACUUM INTO` to write unencrypted `ksb-pre-restore-<timestamp>-<hex>.sqlite` (`0o600`) inside `<dataDir>/backups/` (`line 776` acknowledges it contains structured SQLite binary data with no encryption layer).
  - `uploadDailyBackupOffSite()` / `getOffSiteBackupConfigStatus()` (`lines 459-502, 717-746`): returns `BLOCKED` (`UnconfiguredOffSiteBackupError`) awaiting Cloud Storage + Cloud KMS (`KSB_OFFSITE_BACKUP_BUCKET`, `KSB_BACKUP_KMS_KEY`) integration.
- `server/security/startupConfig.ts` (`lines 125-130`):
  - `assertProductionSecurityConfig()` only validates `backupKey.length >= 16` **when non-empty**. Omitting `KSB_BACKUP_ENCRYPTION_KEY` in production is allowed at startup!
- `server.ts` (`lines 765-779`, `3260-3392`):
  - Startup logs `'backup_encryption_unconfigured'` on `{ channel: 'critical' }` if `IS_PROD && !isEncryptedBackupConfigured()`, then proceeds to run `startDailyBackupScheduler()` and write plaintext daily JSON backups.
  - `GET /api/admin/backup/export`: defaults to plaintext JSON unless `?encrypted=1|true` is passed (`line 3271`).
  - `POST /api/admin/backup/import`: supports both plaintext JSON and `ksb-backup-enc-v1` envelope (`lines 3372-3375`).
- `server/db/repository.ts` (`lines 3207-3505`):
  - `importBackupTx()` creates an unencrypted pre-restore SQLite snapshot (`line 3226`), rejects overwrite if `payment_ledger` has rows (`lines 3231-3243`), and restores `service_categories`, `tariff_specs`, `tariff_conditions`, `technicians`, `customers`, `service_orders`, and opening ledger rows. It does **not** back up or restore `operator_users`, `audit_events`, `order_media`, or `ba_*` tables.
- **Disk Artifact Observed (Read-Only)**:
  - `/app/applet/3000/backups/ksb-auto-backup-2026-12-09.json` (`18,941` bytes) currently exists on preview disk as a plaintext logical backup (`orders`, `tariffs`, `technicians`, `version: 4`, without `techPortalToken`).

---

## 2. AES-256-GCM Implementation Review (`server/db/backup.ts`)

| Dimension | Current Implementation (`backup.ts`) | Cryptographic Assessment | Risk / Defect Classification |
|---|---|---|---|
| **Cipher & Mode** | `aes-256-gcm` (`lines 133, 181`), Node OpenSSL EVP | Sound AEAD primitive (256-bit key, authenticated encryption). | Acceptable primitive |
| **IV / Nonce** | 12 bytes via `crypto.randomBytes(12)` (`line 132`) | Standard 96-bit NIST SP 800-38D IV; safe per-key up to ~2^32 random encryptions with negligible collision risk if key/salt is rotated cleanly. | Acceptable (improved further when paired with per-envelope salt/HKDF subkey) |
| **Auth Tag** | Default 16 bytes (128-bit) (`tag.length !== 16` check at `line 176`) | Full 128-bit GCM tag verified via `decipher.setAuthTag(tag)` + `decipher.final()`. | Sound |
| **Key Derivation (KDF)** | `crypto.scryptSync(raw, 'ksb-backup-aes-gcm-v1', 32)` (`line 96`) | **Hardcoded global salt** enables precomputation/rainbow-table attacks across deployments/files using the same passphrase and reuses the exact same 256-bit AES key across every backup file forever (no domain separation, no per-file DEK or salt). Uses implicit default `N=16384`. | **HIGH — Static Salt & No Per-Artifact Key Separation** |
| **Secret Entropy & Length** | `raw.length >= 16` (`lines 89, 105`; `startupConfig.ts:126`) | Accepts low-entropy 16-char strings (e.g., `"1111111111111111"` or `"password12345678"` -> < 64 bits entropy for 256-bit AES-256-GCM). | **HIGH — Weak Key Acceptance** |
| **Associated Authenticated Data (AAD)** | Fixed `Buffer.from('ksb-backup-v1', 'utf8')` (`lines 12, 134, 182`) | Envelope metadata (`format`, `alg`, `kid`/keyVersion, `createdAt`, `kdf`, `salt`) is **not bound** into GCM AAD. An attacker could tamper with `createdAt` or metadata headers without invalidating the tag. | **MEDIUM — Unauthenticated Envelope Metadata** |
| **Key Rotation (`kid`)** | None (`EncryptedBackupEnvelope` has no `kid` or `keyVersion`) | Changing `KSB_BACKUP_ENCRYPTION_KEY` makes every historical `.json.enc` backup undecryptable unless an admin manually stores and passes old secrets to `secretOverride`. | **HIGH — No Multi-Key Rotation Support** |
| **Production Fail-Closed** | Optional at startup; plaintext `.json` written when unset (`lines 291-318`) | Production instances missing `KSB_BACKUP_ENCRYPTION_KEY` silently write plaintext customer PII (`customers`, `orders`, phone numbers, addresses) to disk. | **CRITICAL — Silent Plaintext Fallback in Production** |
| **Pre-Restore Snapshot Security** | `ksb-pre-restore-*.sqlite` written unencrypted (`line 239`) | Contains **full** SQLite DB including `operator_users`, `admin_sessions`, `ba_user`, `ba_account`, `ba_two_factor`, and `audit_events` in unencrypted binary form on disk. | **HIGH — Unencrypted Full-DB Snapshot Exposure** |
| **Key Caching Hygiene** | `derivedBackupKeyCache` caches `raw` secret string as JS `Map` key (`line 94`) | Retains raw key strings in V8 heap unnecessarily; no zeroization / bounded secret digest keying. | **LOW — Heap Key Hygiene** |

---

## 3. Target Production Backup Encryption Architecture

### 3.1 Core Architectural Principles
1. **Fail-Closed Encryption in Production (`NODE_ENV === 'production'`)**:
   - `KSB_BACKUP_ENCRYPTION_KEY` (or a configured keyring `KSB_BACKUP_ENCRYPTION_KEYS`) MUST be **mandatory** in production startup (`assertProductionSecurityConfig()`).
   - `runDailyBackupIfNeeded()` in production MUST refuse to write unencrypted `.json` backups (explicitly fail-closed rather than silently downgrading to plaintext).
   - `GET /api/admin/backup/export` in production MUST default to encrypted (`.json.enc`) or require explicit authenticated break-glass override only in non-production (`!IS_PROD`).
2. **Two-Tier Logical + Physical Backup Architecture**:
   - **Tier 1 — Logical CRM Bundle (`ksb-backup-enc-v2`)**: Exports orders (scrubbed of `techPortalToken`), tariffs, and technicians. Encrypted client-side/app-side using AES-256-GCM envelope v2 with per-backup random 16-byte salt/nonce and authenticated metadata AAD.
   - **Tier 2 — Pre-Restore Snapshots & Physical Disaster Recovery (`.sqlite.enc`)**: `createPreRestoreSnapshot()` writes `VACUUM INTO` into a restricted temp file (`0o600`), **immediately encrypts** it into `ksb-pre-restore-<stamp>-<hex>.sqlite.enc` using AES-256-GCM (streaming chunked AEAD or bounded buffer AEAD), verifies decryption/integrity header, and **securely deletes** the plaintext `.sqlite` temp file in `finally`. (Plaintext `.sqlite` snapshots are forbidden from persisting on disk when encryption is enabled / in production.)
   - **Tier 3 — Off-Site Cloud Backup (GCS + Cloud KMS Envelope Encryption)**:
     When `KSB_OFFSITE_BACKUP_BUCKET` and `KSB_BACKUP_KMS_KEY` are provisioned (Phase 4/F):
     1. Generate a fresh 256-bit random Data Encryption Key (`DEK = crypto.randomBytes(32)`).
     2. Encrypt the payload (logical `.json` or full DB snapshot `.sqlite`) locally with AES-256-GCM using `DEK` and canonical AAD.
     3. Wrap `DEK` via Google Cloud KMS `encrypt(name = KSB_BACKUP_KMS_KEY, plaintext = DEK, additionalAuthenticatedData = artifactAad)`.
     4. Store envelope (`ksb-backup-kms-v2`) containing `{ format, alg, kmsKeyVersion, wrappedDek, iv, tag, aadMeta, ciphertext, payloadSha256 }` in `KSB_OFFSITE_BACKUP_BUCKET` (with GCS Object Versioning + Bucket Lock / retention policy + Uniform Bucket-Level Access).
     5. Zeroize plaintext `DEK.fill(0)` immediately after encryption.
     6. *Local-only vs KMS independence*: Local `KSB_BACKUP_ENCRYPTION_KEY(S)` remains supported even during Cloud KMS outages or local disaster recovery without GCP KMS reachability, unless policy explicitly requires KMS-only mode.

### 3.2 Canonical Encrypted Envelope Schema (`ksb-backup-enc-v2`)

```json
{
  "format": "ksb-backup-enc-v2",
  "alg": "aes-256-gcm",
  "kid": "k2",
  "kdf": "hkdf-sha256",
  "salt": "<base64 16 bytes>",
  "iv": "<base64 12 bytes>",
  "tag": "<base64 16 bytes>",
  "createdAt": "2026-12-09T00:00:00.000Z",
  "artifactType": "logical-crm-v4",
  "ciphertext": "<base64>"
}
```
*(When key material is supplied as a passphrase instead of a 256-bit raw key, `"kdf": "scrypt-v1"` with explicit parameters `"kdfParams": { "N": 32768, "r": 8, "p": 1 }` may be used—see Section 4.)*

**AAD Binding Specification (`aadBuffer`)**:
Instead of static `'ksb-backup-v1'`, v2 MUST bind canonical envelope metadata into GCM AAD:
```ts
const aadString = `${envelope.format}|${envelope.alg}|${envelope.kid}|${envelope.kdf}|${envelope.salt}|${envelope.createdAt}|${envelope.artifactType}`;
cipher.setAAD(Buffer.from(aadString, 'utf8'));
```
Any modification to `kid`, `kdf`, `salt`, `createdAt`, or `artifactType` fails GCM tag verification before plaintext ever exits `decipher.final()`.

---

## 4. Backup Key Derivation and Entropy Requirements

### 4.1 Key Input Modes & Validation Rules
Support two cleanly typed key formats inside `KSB_BACKUP_ENCRYPTION_KEY` (and keyring `KSB_BACKUP_ENCRYPTION_KEYS`), while rejecting weak inputs **fail-closed in production**:

1. **Recommended Production Format — 256-Bit High-Entropy Key (`hex:` or `base64:`)**:
   - `hex:<64 hex chars>` (exact 32 bytes / 256 bits) or `base64:<44 chars decoding to 32 bytes>`.
   - Recommended generation command: `openssl rand -hex 32` or `openssl rand -base64 32`.
   - **Key Derivation**: **HKDF-SHA256** (`crypto.hkdfSync('sha256', masterKeyBytes, perFileSalt16, Buffer.from('ksb-backup-dek-v2:' + artifactType), 32)`).
   - **Why HKDF-SHA256 for 256-bit keys?** Derives a unique cryptographic 256-bit subkey per backup file using a 16-byte random salt + domain info without unnecessary scrypt latency/memory spikes on Cloud Run (`512Mi` RAM limit in `deploy/cloudrun.service.yaml:31`), while limiting cryptoperiod/nonce accumulation per derived key to a single file (`1` message per derived key!).
2. **Legacy / Raw String Master Secret Format (Minimum 32 Chars, High Entropy)**:
   - Unprefixed string in `KSB_BACKUP_ENCRYPTION_KEY` (required `>= 32` chars in production, upgrading from current `>= 16`!).
   - Reject trivial/low-entropy values in production:
     - Minimum length `32` characters (`>= 128` bits estimated character-set entropy, e.g., unique char count & Shannon check blocking repeated patterns like `"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"` or sequential strings, and rejecting equality with `KSB_SESSION_SECRET` and `BETTER_AUTH_SECRET`!).
   - **Key Derivation**: `crypto.scryptSync(secretBuf, perFileSalt16, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })` (~32 MiB RAM, safely within Cloud Run `512Mi` container limit), followed by HKDF-SHA256 domain expansion if needed.
   - Cache key identifier must use `SHA-256(masterSecret + salt)` or not cache per-file salts at all (since HKDF-SHA256 takes microseconds and scrypt runs once per backup write/read, avoiding storing plaintext secrets in `Map` keys).

### 4.2 Key Separation Requirement
- `assertProductionSecurityConfig()` MUST enforce that `KSB_BACKUP_ENCRYPTION_KEY` (and every entry in `KSB_BACKUP_ENCRYPTION_KEYS`) is **distinct** from `KSB_SESSION_SECRET`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS`, `KSB_WEBHOOK_SECRET`, and `KSB_ADMIN_BOOTSTRAP_TOKEN`.

---

## 5. Multi-Key Versioning & Rotation for Backups

Introduce additive keyring support:
- **Env Variable**: `KSB_BACKUP_ENCRYPTION_KEYS` (format: `"k2:base64:...,k1:hex:..."`, where the **first entry** is the active encryption `kid`, and subsequent entries remain decryption-capable for historical backups).
- **Backward Compatibility with `KSB_BACKUP_ENCRYPTION_KEY`**:
  - If only `KSB_BACKUP_ENCRYPTION_KEY` is set, treat it as `kid: "v1"` (for v1 envelopes or single-key v2 envelopes).
  - If both `KSB_BACKUP_ENCRYPTION_KEYS` and `KSB_BACKUP_ENCRYPTION_KEY` are set, active key encrypts with `KSB_BACKUP_ENCRYPTION_KEYS[0]`, while `KSB_BACKUP_ENCRYPTION_KEY` is registered as fallback `"legacy-v1"` for decrypting older v1 artifacts.
- **Redaction Requirement (Phase C Alignment)**:
  - `server/security/redaction.ts` already discovers `*_ENCRYPTION_KEY` and `*_KEYS`? Wait: `EXPLICIT_SENSITIVE_ENV_KEYS` lists `KSB_BACKUP_ENCRYPTION_KEY`, and `DISCOVERED_SENSITIVE_ENV_KEY_SUFFIX` checks `_ENCRYPTION_KEY` (`redaction.ts:24`)—NOT `_ENCRYPTION_KEYS` plural! Therefore, **Phase D implementation MUST add `'KSB_BACKUP_ENCRYPTION_KEYS'` (with comma/`kid:` inner-segment parsing just like `BETTER_AUTH_SECRETS`) to `server/security/redaction.ts`**.

---

## 6. Existing Backup Compatibility Analysis

### 6.1 Concrete Artifacts Identified
1. **Existing `ksb-backup-enc-v1` Encrypted Files**:
   - Format: `{ format: 'ksb-backup-enc-v1', alg: 'aes-256-gcm', iv, tag, ciphertext, createdAt }`.
   - Derived key: `scryptSync(raw, 'ksb-backup-aes-gcm-v1', 32)` with default `N=16384, r=8, p=1` and static AAD `'ksb-backup-v1'`.
   - **Compatibility Rule**: `decryptBackupText()` MUST continue supporting `ksb-backup-enc-v1` in read-only / decrypt mode by checking `parsed.format === 'ksb-backup-enc-v1'` and iterating the configured keyring (preferring `'legacy-v1'` / `KSB_BACKUP_ENCRYPTION_KEY`, or trying configured keys in order if no `kid` exists on v1).
   - **Do NOT modify existing v1 backups in place**; provide an explicit opt-in re-encryption utility/admin action (`POST /api/admin/backup/reencrypt`) that writes new atomic `.tmp -> rename` `v2` artifacts only after decryption & schema verification succeed.
2. **Existing Plaintext `.json` Backups (Confirmed Present on Disk)**:
   - `/app/applet/3000/backups/ksb-auto-backup-2026-12-09.json` (`18,941` bytes) exists in the preview directory without `ksb-backup-enc-*` envelope.
   - **Preservation Guarantee**: Nothing in Phase D may touch or alter `/app/applet/3000/backups/ksb-auto-backup-2026-12-09.json`.
   - **Production Policy for Plaintext Imports**:
     - `verifyBackupBundle()` / `POST /api/admin/backup/verify`: reports `encrypted: false` clearly.
     - `POST /api/admin/backup/import`: in `isProd === true`, reject plaintext JSON backup imports by default (`400/403`) **unless** an explicit emergency migration flag/header (`allowPlaintextLegacyImport: true` + `backups.manage` permission + audit event `BACKUP_PLAINTEXT_LEGACY_IMPORTED`) is supplied, preventing accidental unencrypted backup workflows while preserving emergency migration paths.
3. **Existing Unencrypted `ksb-pre-restore-*.sqlite` Snapshots**:
   - Historical unencrypted snapshots remain readable by `sqlite3` / `DatabaseSync` recovery tools; newly created pre-restore snapshots under Phase D use `.sqlite.enc` when encryption is active (mandatory in production).

---

## 7. Backup Recovery & Rollback Design

### 7.1 Restore Pre-Conditions & Verification Flow (`POST /api/admin/backup/import`)
1. **Strict Validation Before Any Write**:
   - Detect format (`ksb-backup-enc-v2`, `ksb-backup-enc-v1`, or plaintext in dev/explicit override).
   - Decrypt with keyring lookup by `kid` (v2) or legacy fallback (v1). Reject on any GCM auth-tag failure or AAD mismatch (`400`, record `backup_integrity_failure` alert via Sentinel).
   - Run `verifyBackupBundle()` checks: version `>= 4`, collection schemas, zero `techPortalToken` / `ba_*` / `operator_users` credential leaks, financial equation `totalPrice = max(0, basePrice + conditionCost - discount)`, `paidAmount <= totalPrice`.
   - Verify `payment_ledger` guard (`409 Conflict` if active append-only ledger rows exist—preserving ADIS financial immutability).
2. **Atomic Encrypted Pre-Restore Snapshot**:
   - Execute `VACUUM INTO <tmp.sqlite>` -> verify `PRAGMA integrity_check = ok` on `<tmp.sqlite>` -> encrypt `<tmp.sqlite>` into `ksb-pre-restore-<stamp>-<hex>.sqlite.enc` -> delete `<tmp.sqlite>` in `finally`.
3. **Transactional Restore (`BEGIN IMMEDIATE ... COMMIT`)**:
   - Any failure mid-transaction rolls back SQLite cleanly while leaving the `.sqlite.enc` pre-restore snapshot intact on disk.

### 7.2 Disaster Recovery & Rollback Playbook
- **Scenario A — Failed Logical Import**: SQLite transaction rolls back automatically. If post-commit operator intervention requires reverting, decrypt the corresponding `ksb-pre-restore-*.sqlite.enc` using offline CLI tool / admin recovery script (`decryptPreRestoreSnapshot(encPath, keyRing)` -> verify `PRAGMA integrity_check = ok` -> stop Node process -> atomically swap SQLite DB + remove stale `-wal`/`-shm` -> restart service).
- **Scenario B — `KSB_BACKUP_ENCRYPTION_KEY` Rotation Rollback**:
  - Because `KSB_BACKUP_ENCRYPTION_KEYS` keeps `<newKid>:<newKey>,<oldKid>:<oldKey>`, reverting primary encryption back to `<oldKid>` merely reorders the env list (`<oldKid>:<oldKey>,<newKid>:<newKey>`); both old and newly written `v2` backups remain decryptable without data loss.
- **Scenario C — Application Code Rollback (v2 -> v1)**:
  - Before retiring `v1` code compatibility or deleting pre-rotation secrets, keep dual-read support in place for at least 1 full retention cycle (`30` days default). Never rotate and immediately purge the previous key until new verified `v2` + pre-restore `.sqlite.enc` backups exist across local and off-site storage.

---

## 8. Phase D Acceptance Criteria (Backup Encryption)

1. Production startup (`createApp({ isProd: true })`) fails closed if neither `KSB_BACKUP_ENCRYPTION_KEY` nor `KSB_BACKUP_ENCRYPTION_KEYS` is configured with `>= 32` chars (or valid `hex:`/`base64:` 256-bit key), or if the key matches `KSB_SESSION_SECRET` / `BETTER_AUTH_SECRET`, or fails entropy checks.
2. `runDailyBackupIfNeeded()` in production refuses plaintext writes and always emits `ksb-auto-backup-YYYY-MM-DD.json.enc` (`ksb-backup-enc-v2`).
3. `createPreRestoreSnapshot()` produces `ksb-pre-restore-*.sqlite.enc` with zero residual plaintext `.sqlite` temp file on disk.
4. `decryptBackupText()` successfully decrypts both historical `ksb-backup-enc-v1` payloads and rotated `ksb-backup-enc-v2` payloads across multi-key versions (`kid`), while rejecting tampered `ciphertext`, `iv`, `tag`, `createdAt`, `kid`, or `salt` (AAD enforcement).
5. `redaction.ts` masks `KSB_BACKUP_ENCRYPTION_KEYS` (and inner rotated segments) in logs and Sentinel payloads.

---

<a id="doc-49-docs-phase-5x-environment-remediation-checkpoint-3-backup-encryption-design-revision-md"></a>
### [49] docs/phase-5x/environment-remediation/CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN_REVISION.md

**Original Path:** `docs/phase-5x/environment-remediation/CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN_REVISION.md`

# Checkpoint 3 Design Revision — Production Backup Encryption, Streaming AEAD, Keyring Grammar & Recovery

**Project:** KITA SIAP BANTU (KSB)  
**Document Status:** Revision to `CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN.md` (Checkpoint 3 Design Correction)  
**Execution Mode:** Design-Only — **Zero** source code, environment, secret, backup, or database modifications performed.

---

## 1. Purpose of Revision

This revision resolves seven technical design gaps identified during Checkpoint 3 review of `CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN.md` against KSB's actual runtime (`node:sqlite` on Node 22, `server/db/backup.ts`, `server/db/database.ts`, `server/db/repository.ts`, `server/security/startupConfig.ts`, `server/security/redaction.ts`, and `deploy/cloudrun.service.yaml`'s `512Mi` RAM ceiling).

---

## 2. Plaintext Temporary Snapshot Exposure & Filesystem Deletion Limitations

### 2.1 Current Limitation (`server/db/backup.ts:224-276`)
`createPreRestoreSnapshot()` calls `db.exec("VACUUM INTO '<backupDir>/.ksb-pre-restore-...sqlite.tmp'")`, verifies `PRAGMA integrity_check`, and renames it to an unencrypted `ksb-pre-restore-*.sqlite` file (`0o600`). Even if immediately encrypted and followed by `fs.unlinkSync(tmpPath)`:
- **POSIX `unlink()` is not cryptographic erasure**: `unlink()` removes only the directory entry. Data blocks remain readable at the block layer on SSD wear-leveling / FTL, Copy-on-Write filesystems (btrfs, ZFS, APFS), container `overlay2` layers, and ext4/xfs journals.
- **Process crash / OOM window**: A `SIGKILL` or OOM between `VACUUM INTO` completion and `unlinkSync` leaves an unencrypted full-database snapshot (`ba_user`, `ba_two_factor`, `operator_users`, `customers`, `payment_ledger`) on persistent `<dataDir>/backups/`.
- **Why `VACUUM INTO` cannot be bypassed directly in `node:sqlite`**: Node 22's built-in `DatabaseSync` exposes no `db.serialize()` in-memory buffer API, and `ksb_ops.sqlite` runs in `WAL` mode (`server/db/database.ts:805`), making `VACUUM INTO` the only transactional snapshot primitive that merges live WAL pages into a self-contained SQLite image.

### 2.2 Revised Plaintext Containment Controls
1. **Volatile RAM Staging Priority (`/dev/shm`)**:
   - Inspect `/dev/shm` availability (`statfsSync('/dev/shm')` on Linux) and estimated DB footprint (`page_count * page_size` via `PRAGMA`).
   - When `/dev/shm` is writable and free capacity exceeds `max(64 MiB, 2.5 * dbSizeBytes)`, create an ephemeral `0o700` staging directory inside `/dev/shm/ksb-snap-XXXXXX` so plaintext snapshot bytes never touch persistent disk blocks.
   - Fallback when `/dev/shm` is absent or undersized: create ephemeral staging directory under `os.tmpdir()` (`0o700`)—**never** inside persistent `<dataDir>/backups/`—with file mode `0o600`.
2. **Best-Effort Overwrite-Before-Unlink (Defense-in-Depth Only)**:
   - On `finally` cleanup of temporary `.sqlite.tmp` files (especially when not on `/dev/shm`), open `O_RDWR`, overwrite blocks with zeros (`Buffer.alloc(65536)`), call `fs.fsyncSync(fd)`, close, and `unlinkSync` + `fs.rmSync(tmpDir, { recursive: true, force: true })`.
   - **Explicit Caveat**: Document in ops runbooks that zero-overwrite is *best-effort defense-in-depth* and does **not** erase COW/SSD FTL copies; therefore, **host/cloud disk encryption (GCP Persistent Disk CMEK / container ephemeral disk encryption) MUST be enabled** in production so physical media never holds plaintext blocks.
3. **Verification Without Sidecars**:
   - `VACUUM INTO` emits a standalone `journal_mode=DELETE` SQLite file. Opening it strictly with `new DatabaseSync(tmpPath, { readOnly: true })` and executing `PRAGMA temp_store = MEMORY; PRAGMA integrity_check;` ensures SQLite creates zero `-wal` / `-shm` / `-journal` sidecars in staging.
4. **Orphan Temp Sweeper**:
   - Startup and backup scheduler ticks sweep stale `ksb-snap-*` and `.ksb-pre-restore-*.sqlite.tmp` staging artifacts older than `15` minutes while strictly preserving valid `.sqlite`, `.sqlite.enc`, `.json`, and `.json.enc` backup artifacts.

---

## 3. Bounded-Buffer vs. Chunked AEAD Encryption Strategy

### 3.1 Memory Budget Constraint (`deploy/cloudrun.service.yaml:31`)
Production Cloud Run container limit is **`512Mi`**. Base64 JSON encoding expands ciphertext by `+33%` plus UTF-8 string overhead in V8, so loading large database snapshots as monolithic base64 JSON strings creates severe OOM risk.

### 3.2 Split Artifact Strategy

| Artifact Class | Format & Extension | Encryption Mode | Size & Memory Ceiling |
|---|---|---|---|
| **Logical CRM Bundle** (`orders`, `tariffs`, `technicians`) | `ksb-backup-enc-v2` JSON (`*.json.enc`) | Bounded single-shot AES-256-GCM + per-file HKDF/scrypt salt & full metadata AAD | Hard ceiling **`32 MiB`** plaintext (`MAX_LOGICAL_BACKUP_BYTES`). Fail-closed above limit with directive to use physical snapshot. |
| **Physical SQLite Pre-Restore Snapshot** (`ksb-pre-restore-*.sqlite.enc`) | `ksb-sqlite-enc-v2` Binary Framed (`*.sqlite.enc`) | **Chunked Streaming AES-256-GCM** (`256 KiB` chunks) using `fs.createReadStream` / FD read loop | Constant **`~2–4 MiB`** heap footprint for any DB size (`100 MiB+` safe under `512Mi` Cloud Run). |

### 3.3 `ksb-sqlite-enc-v2` Chunked Streaming AEAD Binary Specification
```
[ 8B Magic: "KSBENC2\0" ]
[ 4B Header Length (uint32 BE, max 16 KiB) ]
[ Header JSON (UTF-8): {
    "format": "ksb-sqlite-enc-v2",
    "alg": "aes-256-gcm",
    "kid": "<activeKid>",
    "kdf": "hkdf-sha256" | "scrypt-v1",
    "kdfParams": { "N": 32768, "r": 8, "p": 1 }?,
    "salt": "<base64 16B>",
    "baseNonce": "<base64 12B>",
    "chunkSize": 262144,
    "createdAt": "<ISO-8601>",
    "artifactType": "sqlite-snapshot",
    "plaintextBytes": <integer>
  } ]
Followed by 1..N encrypted chunk frames (even when plaintextBytes == 0 -> 1 final empty chunk):
  [ 4B Plaintext Chunk Length (uint32 BE, 0..262144) ]
  [ Ciphertext (exact same byte length as Plaintext Chunk Length) ]
  [ 16B GCM Auth Tag ]
```

**Per-Chunk Nonce & AAD Binding (Anti-Reorder & Anti-Truncation Guarantee):**
- Let `headerHash = SHA-256(rawHeaderBytes)` (`32` bytes).
- For chunk index `i` (`0, 1, ..., N-1`), let `isFinal = (offsetAfterChunk === plaintextBytes) ? 1 : 0`:
  - **Chunk Nonce (`12` bytes)**: `baseNonce XOR [0x00000000, uint64be(i)]` (deterministic unique nonce per chunk under a single per-file DEK; never repeats across `2^64` chunks).
  - **Chunk AAD (`41` bytes)**: `headerHash (32B) || uint64be(i) (8B) || uint8(isFinal) (1B)`.
- **Decryption Rules (Fail-Closed)**:
  1. Verify magic bytes, parse header JSON cleanly, derive file DEK from `kid`, and check `chunkSize` bounds (`4096..1048576`).
  2. Stream chunks sequentially from `i = 0`; each chunk tag MUST verify against `chunkAAD(headerHash, i, isFinal)`.
  3. **Truncation Protection**: If EOF is encountered before a verified chunk with `isFinal === 1`, or if any trailing bytes exist after the verified `isFinal === 1` chunk, or if decoded total bytes `!== header.plaintextBytes`, abort immediately, zeroize DEK, and delete the incomplete staging target!

---

## 4. Strict Keyring Parser Grammar & Malformed-Input Handling

### 4.1 Formal ABNF Grammar (`KSB_BACKUP_ENCRYPTION_KEYS`)
```abnf
keyring      = entry *( "," entry )
entry        = kid ":" keyspec
kid          = ALPHA_NUM *( ALPHA_NUM / "_" / "-" )  ; 1..32 chars, /^[a-z0-9][a-z0-9_-]{0,31}$/
ALPHA_NUM    = %x30-39 / %x61-7A                     ; lowercase a-z and 0-9 only
keyspec      = hex-key / b64-key / raw-secret
hex-key      = "hex:" 64HEXDIG                       ; exact 32 bytes (256 bits)
b64-key      = "base64:" 43B64CHAR "="               ; strict canonical 44-char base64 decoding to 32 bytes
raw-secret   = 32*VCHAR                              ; >=32 chars in prod (>=16 in non-prod), no leading/trailing space
```
*(No whitespace around `,` or `:` should be silently ignored in malformed entries; outer env trim is permitted, inner spaces fail unless explicit valid token; empty segments like `"k1:..., "` or `",k1:..."` MUST throw!)*

### 4.2 Parser & Validation Rules (Fail-Closed)
1. **Split on First Colon Only**: Allow `:` only between `kid` and `keyspec` (plus at most the single format prefix `hex:` or `base64:`). Reject unknown prefixes (`kms:`, `file:`, `raw:`, `arn:`) so typos never silently get hashed as weak passphrases!
2. **Strict `kid` Check**: `/^[a-z0-9][a-z0-9_-]{0,31}$/` — blocks `|`, whitespace, `/` or control characters because `kid` is serialized into filename metadata and AAD strings.
3. **Cryptographic Sanity & Entropy Floor**:
   - `hex:` MUST match `/^hex:[0-9a-fA-F]{64}$/` -> exact 32-byte buffer; reject degenerate keys (`new Set(bytes).size < 8`, e.g., all zeros).
   - `base64:` MUST match strict canonical 44-char base64 encoding (`Buffer.from(payload, 'base64').toString('base64') === payload` and `buf.length === 32` and `new Set(buf).size >= 8`).
   - Unprefixed raw secrets MUST satisfy `isProd ? len >= 32 : len >= 16`, plus in production: `uniqueChars >= 10` and `len * Math.log2(uniqueChars) >= 120` (rejecting `"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"` or low-entropy repetitive phrases).
4. **Uniqueness & Key Separation**:
   - Reject duplicate `kid` identifiers within `KSB_BACKUP_ENCRYPTION_KEYS`.
   - Reject duplicate key material (identical SHA-256 fingerprint across two `kid`s).
   - Reject any key equal to `KSB_SESSION_SECRET`, `BETTER_AUTH_SECRET`, any entry in `BETTER_AUTH_SECRETS`, `KSB_WEBHOOK_SECRET`, or `KSB_ADMIN_BOOTSTRAP_TOKEN`.
5. **Malformed-Input Behavior**:
   - Any syntax error when `KSB_BACKUP_ENCRYPTION_KEYS` is non-empty MUST **throw immediately at startup (`assertProductionSecurityConfig`) and on any encrypt/decrypt call**, even in non-production environments when the env var is explicitly set.
   - Error messages MUST cite **only** the 1-based entry index or `kid` name and structural rule violated—**never** any portion of the secret value (`redaction.ts` will also scrub `KSB_BACKUP_ENCRYPTION_KEYS` segments).

---

## 5. Backup Key Recovery & Disaster Recovery When Secret Manager / Cloud KMS Is Unavailable

### 5.1 Failure Modes Addressed
If Google Secret Manager or Cloud KMS (`KSB_BACKUP_KMS_KEY`) is unreachable due to IAM revocation, GCP regional outage, billing lock, or key destruction:
1. **Local Tier 1 & Tier 2 Backups (`ksb-backup-enc-v2`, `.sqlite.enc`) remain 100% independent of Cloud KMS**: They derive DEKs locally from `KSB_BACKUP_ENCRYPTION_KEYS` without GCP network calls.
2. **Off-Site Tier 3 (`ksb-backup-kms-v2`) Dependency Hazard**: A pure KMS-wrapped envelope (`wrappedDek` sealed solely by `KSB_BACKUP_KMS_KEY`) becomes permanently unrecoverable if the KMS CryptoKeyVersion is destroyed!

### 5.2 Revised Multi-Path Disaster Recovery Architecture
1. **Mandatory GCP Key Protection Policy (`CLOUD_SQL_GCS_SETUP_RUNBOOK.md` Alignment)**:
   - Cloud KMS CryptoKey MUST configure `destroy_scheduled_duration = 30d` (minimum) and prevent automated version destruction (`IAM roles/cloudkms.admin` separated from runtime `ksb-cloudrun-runtime` SA which receives **only** `cryptoKeyEncrypter` in runtime and **not** `cryptoKeyDecrypter`!).
2. **Dual-Wrap Envelope Option for Off-Site Recovery (`ksb-backup-kms-v2`)**:
   - Wrap the random 32-byte `DEK` twice inside the off-site envelope:
     - `wrappedDekKms`: sealed via Cloud KMS `KSB_BACKUP_KMS_KEY` (primary cloud restore).
     - `wrappedDekEscrow` (optional/recommended): sealed via an **offline hardware-backed or asymmetric recovery public key** (`KSB_BACKUP_RECOVERY_PUBKEY`, e.g., RSA-4096-OAEP-SHA256) whose private key **never exists on Cloud Run or in Secret Manager**, allowing off-site GCS backup recovery even during a Cloud KMS outage.
3. **Split-Custody Offline Emergency Recovery Kit (Owner Governance)**:
   - Store an offline copy of `KSB_BACKUP_ENCRYPTION_KEYS` (and recovery private key) across two independent physical/offline custody factors (e.g., encrypted hardware-protected password manager / YubiKey GPG vault + sealed physical safe copy held by the business owner), **never** relying exclusively on GCP Secret Manager as single source of truth.
4. **Offline DR Drill Verification**:
   - Provide a standalone CLI verification workflow (`decrypt` + `PRAGMA integrity_check`) runnable completely offline without GCP network access to prove backups remain recoverable during Secret Manager / KMS downtime.

---

## 6. Logical Backup vs. Full Physical Snapshot Recovery Boundaries

Mixing partial logical restores into a running system with immutable financial ledgers or auth tables causes split-brain corruption. The boundary between Tier 1 and Tier 2/PITR is strictly defined:

| Database / Data Domain | Tier 1 Logical JSON (`*.json` / `ksb-backup-enc-v2`) | Tier 2 Physical Snapshot (`*.sqlite.enc`) / Cloud SQL PITR |
|---|---|---|
| `service_categories`, `tariff_specs`, `tariff_conditions` | **Included** (exported & restored) | **Included** |
| `technicians` | **Included** | **Included** |
| `service_orders` (excluding `techPortalToken`) | **Included** | **Included** |
| `customers` | **Re-synthesized** from `service_orders` during `importBackupTx` | **Included** (exact historical rows) |
| `payment_ledger` & `invoice_sequences` | **NOT exported**; `importBackupTx` writes initial opening balance ONLY when `payment_ledger` is empty (`repository.ts:3231-3243` returns `409` if ledger rows exist) | **Included** (complete append-only financial journal & counters) |
| `order_media` metadata & binary assets | **NOT included** | **Included** (metadata; binary files live in `<dataDir>/media` or `KSB_GCS_MEDIA_BUCKET`) |
| `audit_events` (`DB-03` append-only) | **NOT exported** (single `BACKUP_IMPORT` event appended) | **Included** (full immutable chain) |
| `operator_users`, `admin_sessions`, `technician_tokens` | **Explicitly FORBIDDEN** (`verifyBackupBundle` rejects with `secretLeakDetected: true`) | **Included** |
| `ba_user`, `ba_session`, `ba_account`, `ba_verification`, `ba_two_factor`, `ba_passkey`, `ba_rate_limit`, `ba_session_assurance` | **Explicitly FORBIDDEN** (`verifyBackupBundle` rejects) | **Included** (preserves all password hashes, TOTP secrets, backup codes, and passkeys) |
| `sentinel_*`, `sheets_sync_queue`, `app_settings` | **NOT included** | **Included** |

**Operational Boundary Rule:**
- Use **Tier 1 Logical JSON** *only* for catalog/order portability onto a fresh/empty ledger DB (`repository.ts` `409 Conflict` guard remains mandatory).
- Use **Tier 2 Physical `.sqlite.enc` (or Cloud SQL PITR)** for full disaster recovery, schema rollback, MFA/auth recovery, financial ledger restoration, and media reconciliation. Note also that physical `.sqlite.enc` restoration must be paired with matching media bucket/directory state (`<dataDir>/media` or GCS object versioning).

---

## 7. Atomic Restore & Integrity Verification Before Database Replacement

### 7.1 Logical JSON Restore (`POST /api/admin/backup/import` -> `importBackupTx`)
1. Decrypt `ksb-backup-enc-v2` (or `v1` legacy) and verify AAD + GCM tag before JSON parsing.
2. Run `verifyBackupBundle()` + `validateAndNormalizeBackupPayload()` (`repository.ts:3040-3205`). Reject on any secret leakage, financial formula mismatch, or missing FK reference.
3. Enforce `payment_ledger` emptiness check (`409 Conflict` if active ledger rows exist).
4. Create verified encrypted `ksb-pre-restore-<stamp>-<hex>.sqlite.enc` snapshot **before** opening the restore write transaction.
5. Execute all deletes/inserts inside single `BEGIN IMMEDIATE ... COMMIT` transaction; any error triggers SQLite `ROLLBACK` leaving live DB untouched and `.sqlite.enc` snapshot preserved.

### 7.2 Physical `.sqlite.enc` Full Database Replacement (Offline CLI / Maintenance Restore Flow)
Because replacing `ksb_ops.sqlite` while Express holds an open WAL connection causes file-descriptor skew and WAL corruption, physical `.sqlite.enc` restoration MUST follow this strict 6-stage atomic protocol:
1. **Stage & Stream-Decrypt**: Decrypt `*.sqlite.enc` (checking magic, header hash, sequential chunk indexes, `isFinal === 1`, and exact `plaintextBytes`) into `<dataDir>/.restore-stage-<hex>/candidate.sqlite.tmp` (`0o600`) on the **same filesystem mount** as `<dataDir>/ksb_ops.sqlite` (guaranteeing atomic `rename()`).
2. **Pre-Replacement SQLite & ADIS Verification (Read-Only)**:
   - Open `candidate.sqlite.tmp` with `{ readOnly: true }`:
     - Verify `PRAGMA integrity_check === 'ok'`.
     - Verify `PRAGMA foreign_key_check` returns **0** rows.
     - Verify `schema_migrations` contains required schema baseline (`>= 008_audit_immutability_and_order_guards`, and `015`/`016` if Better Auth tables exist).
     - Verify order-ledger financial consistency (`non-test` order totals vs `payment_ledger` net sums).
   - Close read-only handle (`verifyDb.close()`). Any failure aborts cleanly, overwrites/deletes `<dataDir>/.restore-stage-*`, and **never** touches live `ksb_ops.sqlite`.
3. **Process Quiesce & Handle Closure**: Stop HTTP/worker writers (`stopDailyBackupScheduler()`, `stopSheetsMirrorWorker()`, `closeDb()` which executes `PRAGMA wal_checkpoint(TRUNCATE)` and closes `DatabaseSync`; in Cloud Run/systemd stop active service instance so zero external writers hold `ksb_ops.sqlite`).
4. **Pre-Swap Emergency Backup**: Capture/encrypt the outgoing `ksb_ops.sqlite` to `<backupDir>/ksb-pre-replace-<stamp>-<hex>.sqlite.enc` before overwriting it.
5. **WAL/SHM Removal & Atomic Same-Mount Swap**:
   - Delete stale `<dataDir>/ksb_ops.sqlite-wal`, `ksb_ops.sqlite-shm`, and `ksb_ops.sqlite-journal` if present.
   - `fs.chmodSync(candidate, 0o600)`.
   - `fs.renameSync(candidate, liveDbPath)` (single atomic POSIX directory entry replacement).
   - Remove empty staging directory and `fsync` `<dataDir>`.
6. **Post-Swap Smoke Verification**: Open swapped DB read-only (or start service into `/api/ready`), re-check `PRAGMA integrity_check === 'ok'`; if anything fails, immediately swap back `ksb-pre-replace-*.sqlite.enc` via the exact same staged flow.

---

## 8. Compatibility With Historical `v1` Encrypted and Plaintext Backups

### 8.1 Exact Compatibility Matrix

| Historical Artifact | Format / Location Verified | Phase D Read / Import Behavior | Write / Modification Policy |
|---|---|---|---|
| **Existing `ksb-backup-enc-v1` JSON** | `format: "ksb-backup-enc-v1"`, static AAD `"ksb-backup-v1"`, `scryptSync(rawSecretString, "ksb-backup-aes-gcm-v1", 32)` (`N=16384,r=8,p=1`) | **Full Read Compatibility**: `decryptBackupText()` parses `format === 'ksb-backup-enc-v1'`, first tries `KSB_BACKUP_ENCRYPTION_KEY` (exact trimmed string via `v1` scrypt), then iterates raw passphrase entries (or exact raw entry string if an operator previously passed a string directly) in `KSB_BACKUP_ENCRYPTION_KEYS`. | **Never mutated in place.** Opt-in re-encryption endpoint/CLI creates a new `ksb-backup-enc-v2` file atomically without overwriting the `v1` original unless explicitly requested. |
| **New `ksb-backup-enc-v2` JSON** | `format: "ksb-backup-enc-v2"`, per-file 16B `salt`, `kid`, HKDF-SHA256 (`hex:`/`base64:`) or `scrypt-v1` (`N=32768`), metadata-bound AAD | Encrypts always using `KSB_BACKUP_ENCRYPTION_KEYS[0]` (or `KSB_BACKUP_ENCRYPTION_KEY` as `kid: "v1"`). Decrypts using exact `kid` lookup from keyring (never brute-forcing wrong `kid`!). | Default format for all newly written daily `.json.enc` and `/api/admin/backup/export?encrypted=1` files. |
| **Existing Plaintext Daily Backup** | `/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json` (`18,941` bytes observed on disk; previously `2026-12-09.json` in earlier container snapshot) | Readable by `verifyBackupBundle()`. In `isProd === true`, `POST /api/admin/backup/import` **rejects plaintext imports by default** (`400/403`) unless explicit emergency override (`allowPlaintextLegacyImport: true` + `backups.manage` permission + immutable `audit_events` + `security` channel log). | **Never altered, encrypted in place, moved, or deleted.** `runDailyBackupIfNeeded()` in `isProd` strictly refuses to create *new* plaintext `.json` files. |
| **Historical Unencrypted Pre-Restore Snapshots** | `ksb-pre-restore-*.sqlite` | Readable by SQLite tools and physical restore staging; `cleanupStalePreRestoreSnapshots()` and `getBackupReadinessSummary()` recognize both `*.sqlite` and `*.sqlite.enc` patterns. | Retained intact per retention policy; all newly created pre-restore snapshots under encryption use `*.sqlite.enc` (`ksb-sqlite-enc-v2`). |

---

<a id="doc-50-docs-phase-5x-environment-remediation-checkpoint-3-better-auth-design-revision-md"></a>
### [50] docs/phase-5x/environment-remediation/CHECKPOINT_3_BETTER_AUTH_DESIGN_REVISION.md

**Original Path:** `docs/phase-5x/environment-remediation/CHECKPOINT_3_BETTER_AUTH_DESIGN_REVISION.md`

# Checkpoint 3 Design Revision — `BETTER_AUTH_SECRETS` Rotation, Ciphertext Migration, Passkey/MFA Assurance & Recovery Governance

**Project:** KITA SIAP BANTU (KSB)  
**Document Status:** Revision to `CHECKPOINT_3_BETTER_AUTH_ROTATION_AND_MFA_DESIGN.md` (Checkpoint 3 Design Correction)  
**Verified Against:** Installed `better-auth@1.7.30` and `@better-auth/passkey@1.7.30` source modules, `server/auth/betterAuth.ts`, `server/auth/sessionAssurance.ts`, `server/db/migrations/phase5xAuthSqliteMigrations.ts`, `server/db/migrations/phase5xAuthPostgresSchema.ts`, and `server.ts`.  
**Execution Mode:** Design-Only — **Zero** source code, environment, secret, backup, or database modifications performed.

---

## 1. Explicit KSB Validation & Parsing of `BETTER_AUTH_SECRETS`

### 1.1 Current Gap (`server/auth/betterAuth.ts:331-365, 494-582` & `server.ts:231-238`)
`createBetterAuthConfig()` only resolves `BETTER_AUTH_SECRET` and omits `options.secrets`. However, installed `better-auth@1.7.30` (`node_modules/better-auth/dist/context/create-context.mjs:70`) executes:
```js
const secretsArray = options.secrets ?? parseSecretsEnv(env.BETTER_AUTH_SECRETS);
```
If `BETTER_AUTH_SECRETS` is set in the environment today, Better Auth parses it **directly from `process.env.BETTER_AUTH_SECRETS`** without KSB's `>= 32` char length enforcement, entropy threshold, or cross-secret separation check against `KSB_SESSION_SECRET` and `KSB_BACKUP_ENCRYPTION_KEY(S)`—and `secret-utils.mjs:40-41` only emits a `logger.warn` rather than failing closed!

### 1.2 Explicit KSB `BETTER_AUTH_SECRETS` Parser & Validation Specification
Implement deterministic parser `parseAndValidateBetterAuthSecrets()` in `server/auth/betterAuth.ts`:

1. **Formal Grammar**:
   ```abnf
   secrets-ring = entry *( "," entry )
   entry        = version ":" secret
   version      = "0" / ( %x31-39 *DIGIT )     ; canonical base-10 non-negative int, no leading zero, no '+' or '-'
   secret       = 1*VCHAR                     ; trimmed non-empty string
   ```
   - Reject empty strings between commas, trailing/leading commas, whitespace-only values, non-canonical versions (`"01"`, `"+1"`, `"-1"`, `"1.5"`), and Better Auth's fallback sentinel `"better-auth-secret-12345678901234567890"`.
2. **Entry & Ring Invariants (Fail-Closed)**:
   - Reject duplicate version numbers across entries.
   - Reject duplicate secret values reused under multiple version IDs (compare via SHA-256 digests).
   - **Length & Entropy**:
     - When `isProd === true`: EVERY entry's secret MUST satisfy `value.length >= 32`, `new Set(value).size >= 10`, and `value.length * Math.log2(new Set(value).size) >= 120` bits.
     - When `isProd === false` and `BETTER_AUTH_SECRETS` is explicitly provided: EVERY entry MUST satisfy `value.length >= 16`.
   - **Strict Key Separation (Production Fail-Closed)**:
     - Reject if ANY entry in `BETTER_AUTH_SECRETS` or `BETTER_AUTH_SECRET` matches `KSB_SESSION_SECRET`, `KSB_BACKUP_ENCRYPTION_KEY`, any entry in `KSB_BACKUP_ENCRYPTION_KEYS`, `KSB_WEBHOOK_SECRET`, or `KSB_ADMIN_BOOTSTRAP_TOKEN`.
   - Reject if `process.env.AUTH_SECRET` is set independently while conflicting with KSB's validated configuration (`create-context.mjs:71` falls back to `env.AUTH_SECRET` if `options.secret` is empty).
3. **Explicit Pass-Through Into `betterAuth(config)`**:
   - `createBetterAuthConfig()` MUST return explicit `secrets` (`Array<{ version: number; value: string }>`) whenever `BETTER_AUTH_SECRETS` is configured, and pass `secret` explicitly—guaranteeing Better Auth never parses unvalidated `env.BETTER_AUTH_SECRETS` or falls back to `env.AUTH_SECRET`.

---

## 2. Exact `legacySecret` & `secretConfig` Behavior (`better-auth@1.7.30`)

Direct audit of `create-context.mjs:70-86`, `secret-utils.mjs:43-51`, `crypto/index.mjs:14-59`, `api/routes/session.mjs:42-110`, `plugins/two-factor/index.mjs:36,46`, `plugins/two-factor/verify-two-factor.mjs:19,25,52,58`, and `@better-auth/passkey/dist/index.mjs:289,429,552` establishes exact runtime semantics:

| Mechanism | When Only `options.secret` Is Set (`BETTER_AUTH_SECRETS` absent) | When `options.secrets` (`[S_curr, S_prev, ...]`) Is Set |
|---|---|---|
| `ctx.context.secret` | `legacySecret` (`create-context.mjs:79`) | **`secretsArray[0].value`** (`create-context.mjs:76`) — overrides any `options.secret` on line 85! |
| `ctx.context.secretConfig` | Bare string (`secret`) | `{ keys: Map<number, string>, currentVersion: secretsArray[0].version, legacySecret }` (`secret-utils.mjs:43-50`) |
| `secretConfig.legacySecret` | N/A | `options.secret \|\| env.BETTER_AUTH_SECRET \|\| env.AUTH_SECRET`, stripped to `undefined` if `=== "better-auth-secret-12345678901234567890"` (`secret-utils.mjs:49`) |
| `symmetricEncrypt()` output | **Bare hex** XChaCha20-Poly1305 (`crypto/index.mjs:43`) | **`$ba$<currentVersion>$<hex>`** (`crypto/index.mjs:47`) |
| `symmetricDecrypt()` lookup | `rawDecrypt(keyString, data)` | If `$ba$<ver>$<hex>` -> `keys.get(ver)` (throws if retired). Else -> `rawDecrypt(legacySecret, data)` (throws if `legacySecret` undefined!) |
| Signed cookies & HMACs (`ksb_ba.session_token`, `two_factor`, `trust_device` cookie & `HMAC-SHA256`, `dont_remember`, `better-auth-passkey`) | Signed & verified with `ctx.context.secret` | Signed & verified **ONLY with `secretsArray[0].value`** (`ctx.context.secret`), NEVER `secretsArray[1..]` or `legacySecret`! |

### Critical Configuration Subtlety for `options.secret`
Because `create-context.mjs:71` reads `options.secret || env.BETTER_AUTH_SECRET || env.AUTH_SECRET || ""`:
- If an environment has **bare-hex legacy rows** encrypted under `BETTER_AUTH_SECRET = S1` and rotates to `BETTER_AUTH_SECRETS = "2:S2,1:S1"`, `options.secret` MUST be explicitly passed as `S1` (so `secretConfig.legacySecret = S1` while `ctx.context.secret = S2`).
- Conversely, once all bare-hex rows are migrated (or on a fresh installation with zero bare-hex rows) and `BETTER_AUTH_SECRET` is retired, pass `options.secret = undefined` AND confirm `process.env.BETTER_AUTH_SECRET` / `AUTH_SECRET` are unset so `legacySecret` cleanly becomes `undefined`.

---

## 3. Safe Migration From Bare-Hex Ciphertext to Versioned Ciphertext (`$ba$<v>$...`)

### 3.1 Complete Inventory of `secretConfig`-Encrypted Columns
Verified across `better-auth@1.7.30`:
1. `ba_two_factor."secret"` — TOTP shared secret (plain base string or `base32:<secret>`).
2. `ba_two_factor."backupCodes"` — JSON stringified `string[]` recovery codes (`backup-codes/index.mjs:47,212,222`).
3. `ba_account."accessToken"`, `ba_account."refreshToken"`, `ba_account."idToken"` — encrypted when non-null and non-empty because `betterAuth.ts:607` sets `account.encryptOAuthTokens: true` (`oauth2/utils.mjs:15,23`).

*(Note: `ba_account."password"` uses Better Auth's password KDF hash `scrypt`—NOT `secretConfig`. `ba_passkey."publicKey"` is base64 public key material—NOT encrypted.)*

### 3.2 Transactional Re-Encryption Protocol (`migrateBetterAuthEncryptedRows`)
1. **Pre-Flight Snapshot & Guard**:
   - Require a freshly created & verified encrypted DB snapshot (`ksb-pre-restore-*.sqlite.enc` / Cloud SQL snapshot) before any write.
   - Verify `secretConfig` is a versioned keyring (`$ba$<currentVersion>$...` target) and record row inventory (`bareHexCount`, `staleVersionCount`, `alreadyCurrentCount`).
2. **Dry-Run Decryption & Structural Validation Pass (Zero Writes)**:
   - Read every candidate column not already prefixed with `` `$ba$${currentVersion}$` ``:
     - Decrypt with `symmetricDecrypt({ key: secretConfig, data: col })`. Abort entire batch immediately if **any** row throws (e.g., missing `legacySecret` or retired key version).
     - Validate plaintext semantics before accepting:
       - `ba_two_factor.secret`: non-empty string (`>= 16` chars or valid `base32:` payload).
       - `ba_two_factor.backupCodes`: valid `JSON.parse(plain)` returning `string[]` (can be empty `[]` if all used, or `>= 1` `string` elements).
       - `ba_account.*Token`: non-empty UTF-8 string.
     - Re-encrypt in memory with `symmetricEncrypt({ key: secretConfig, data: plaintext })` (`$ba$<currentVersion>$...`) and assert roundtrip `symmetricDecrypt` returns exact plaintext.
3. **Compare-And-Swap Transactional Commit (`BEGIN IMMEDIATE ... COMMIT`)**:
   - Update each row inside SQLite `BEGIN IMMEDIATE` using optimistic CAS guard matching the exact pre-migration column ciphertexts (`WHERE id = ? AND "secret" = ? AND "backupCodes" = ?` for `ba_two_factor`; `WHERE id = ? AND COALESCE("accessToken", '') = ? ...` for `ba_account`).
   - Any concurrent modification (e.g., user consuming a backup code mid-job -> `changes === 0`) skips/re-reads safely instead of clobbering state.
   - Append a single `audit_events` row (`action = 'BETTER_AUTH_SECRET_REENCRYPT'`) containing **only counts** (`migratedCount`, `skippedCount`, `targetVersion`)—zero ciphertexts or plaintexts.
4. **Rollback**:
   - SQLite errors roll back automatically inside `BEGIN IMMEDIATE`. Post-commit rollback restores from the pre-migration `.sqlite.enc` snapshot or keeps the prior secret in `BETTER_AUTH_SECRETS` alongside `<currentVersion>`.

---

## 4. Atomic MFA Reset, Session Revocation & Trusted-Device Revocation

### 4.1 Gap in Better Auth's Built-In `/two-factor/disable` (`two-factor/index.mjs:275-281`)
Direct inspection of `two-factor/index.mjs:275-281` proves that Better Auth's `/two-factor/disable` only reads the *single current request's* `trust_device` cookie (`disableTrustValue`) and deletes that one row from `ba_verification`—**leaving all other trusted browsers (`trust-device-*`) and active sessions (`ba_session`) intact**! Furthermore, `/two-factor/disable` is intentionally blocked by KSB (`403 MFA_POLICY_MANDATORY`) whenever `mfa_required = 1` (`sessionAssurance.ts:449-455, 491-498`).

### 4.2 Exact `ba_verification` Token Shapes Verified in `better-auth@1.7.30`
- **Trusted Device Row** (`verify-two-factor.mjs:51-57`):
  - `identifier`: `` `trust-device-${32 random chars}` `` (`LIKE 'trust-device-%'`)
  - `value`: **`user.id`** (exact `ba_user.id`)
  - `expiresAt`: `Date(now + trustDeviceMaxAge * 1000)` (`14` days in `betterAuth.ts:777`)
- **Pending 2FA Login Challenge Row** (`two-factor/index.mjs:337-350`, `verify-two-factor.mjs:21-28`):
  - `identifier`: `` `2fa-${20 random chars}` `` (`LIKE '2fa-%'`, **not** `'2fa-attempts-%'`)
  - `value`: **`user.id`**
- **2FA Attempt Counter Row** (`verify-two-factor.mjs:74-96`):
  - `identifier`: `` `2fa-attempts-${challengeIdentifier}` `` (e.g., `2fa-attempts-2fa-...`)
  - `value`: numeric string `"0"`..`"5"` (does **not** contain `userId`, so it MUST be matched via the user's `2fa-%` identifiers!).

### 4.3 Atomic MFA Reset & Full Revocation Transaction (`revokeAllMfaAndSessionsTx`)
Must execute inside a single `BEGIN IMMEDIATE ... COMMIT` transaction (SQLite) / `BEGIN ... COMMIT` (PostgreSQL):
```sql
-- Step 1: Collect pending 2fa challenge identifiers for targetUserId so matching attempt counters are also purged
SELECT "identifier" FROM "ba_verification"
WHERE "value" = ? AND "identifier" LIKE '2fa-%' AND "identifier" NOT LIKE '2fa-attempts-%';

-- Step 2: Delete all TOTP secrets, backup codes, and lockout counters for user
DELETE FROM "ba_two_factor" WHERE "userId" = ?;

-- Step 3: Reset user twoFactorEnabled flag cleanly
UPDATE "ba_user" SET "twoFactorEnabled" = 0, "updatedAt" = ? WHERE "id" = ?;

-- Step 4: Revoke ALL active session assurance records and ALL Better Auth sessions
DELETE FROM "ba_session_assurance" WHERE "userId" = ?;
DELETE FROM "ba_session" WHERE "userId" = ?;

-- Step 5: Revoke ALL trusted-device tokens AND pending 2FA challenges + attempt counters
DELETE FROM "ba_verification"
WHERE ("value" = ? AND ("identifier" LIKE 'trust-device-%' OR "identifier" LIKE '2fa-%'))
   OR "identifier" IN (<'2fa-attempts-' + collected_2fa_identifiers>);

-- Step 6: If operator account is temporarily forced to re-enroll / rotate credentials
UPDATE operator_users SET must_reset_password = 1, updated_at = ? WHERE auth_user_id = ?;

-- Step 7: Append immutable core audit_events row + emit security channel log
INSERT INTO audit_events (...) VALUES (...);
```
*(After transaction commit, any operator calling `POST /api/auth/two-factor/enable` -> `verify-totp` starts cleanly with new secret, 10 new backup codes, zero inherited trusted devices, and zero surviving pre-reset sessions.)*

---

## 5. Exact Better Auth Database Schema & Token Lookup Conditions

Verified across `node_modules/@better-auth/core/dist/db/get-tables.mjs`, `plugins/two-factor/schema.mjs`, `@better-auth/passkey/dist/index.mjs:766-813`, `phase5xAuthSqliteMigrations.ts:21-160`, and `phase5xAuthPostgresSchema.ts:17-150`:

| Table | Primary Key & Unique Keys | Foreign Keys & Constraints | Key Columns & Runtime Lookup Condition |
|---|---|---|---|
| **`ba_user`** | `id` (`PK`), `email` (`UNIQUE`) | `emailVerified` (`0/1` / `BOOLEAN`), `twoFactorEnabled` (`0/1` / `BOOLEAN`) | `id, name, email, emailVerified, image, createdAt, updatedAt, twoFactorEnabled`. Lookup by `id` or `email` (`sign-in/email`). |
| **`ba_session`** | `id` (`PK`), `token` (`UNIQUE`) | `userId -> ba_user(id) ON DELETE CASCADE` (PG: `+ ON UPDATE CASCADE`). Indexes: `userId`, `expiresAt`. | `id, expiresAt, token, createdAt, updatedAt, ipAddress, userAgent, userId`. Lookup: verify HMAC of cookie `ksb_ba.session_token` (`ctx.context.secret`) -> extract raw `token` -> `WHERE "token" = ?` (`session.mjs:42,155`), then check `expiresAt > now`. |
| **`ba_account`** | `id` (`PK`), `UNIQUE(providerId, accountId)` | `userId -> ba_user(id) ON DELETE CASCADE`. Index: `userId`. | `id, accountId, providerId, userId, accessToken, refreshToken, idToken, accessTokenExpiresAt, refreshTokenExpiresAt, scope, password, createdAt, updatedAt`. Lookup: `WHERE "userId" = ? AND "providerId" = 'credential'` for password check (`password` = Better Auth scrypt hash). |
| **`ba_verification`** | `id` (`PK`) | Indexes: `identifier`, `expiresAt`. | `id, identifier, value, expiresAt, createdAt, updatedAt`. Lookup by `identifier`: `trust-device-<32>` (`value = userId`), `2fa-<20>` (`value = userId`), `2fa-attempts-2fa-<20>` (`value = "0".."5"`), or 32-char Passkey WebAuthn challenge (`value = JSON`). |
| **`ba_two_factor`** | `id` (`PK`) *(note: `userId` is indexed, not DB-`UNIQUE` in 015—add pre-check / optional additive unique index in future schema polish)* | `userId -> ba_user(id) ON DELETE CASCADE`. Indexes: `secret`, `userId`. | `id, secret, backupCodes, userId, verified (0/1), failedVerificationCount (>=0), lockedUntil`. Lookup: `WHERE "userId" = ?`. Lockout uses `lockedUntil` + `failedVerificationCount`. |
| **`ba_passkey`** | `id` (`PK`), `credentialID` (`UNIQUE`) | `userId -> ba_user(id) ON DELETE CASCADE`. Indexes: `userId`, `credentialID`. | `id, name, publicKey, userId, credentialID, counter (>=0), deviceType, backedUp (0/1), transports, createdAt, aaguid`. Lookup: `WHERE "credentialID" = ?` on auth (`passkey/dist/index.mjs:558-564`); `WHERE "userId" = ?` on list/exclude. |
| **`ba_rate_limit`** | `id` (`PK`), `key` (`UNIQUE`) | `count >= 0`, `lastRequest` (`BIGINT`). | `id, key, count, lastRequest`. Lookup: `WHERE "key" = ?` keyed by resolved client IP (`x-ksb-client-ip`) + endpoint path. |
| **`ba_session_assurance`** | `sessionId` (`PK`) | `sessionId -> ba_session(id) ON DELETE CASCADE ON UPDATE CASCADE`, `userId -> ba_user(id) ON DELETE CASCADE ON UPDATE CASCADE`. Index: `userId`. | `sessionId, userId, authMethod CHECK(...), mfaVerified, mfaVerifiedAt, reauthenticatedAt, requiresMfaStepUp, updatedAt`. Lookup: `WHERE "sessionId" = ? AND "userId" = ?` (`sessionAssurance.ts:364-370`). |
| **`operator_users`** *(linked columns)* | `idx_operator_users_email` (`lower(email)`), `idx_operator_users_auth_user` (`auth_user_id`) | SQLite 016 triggers / PG `fk_operator_users_auth_user` (`ON DELETE SET NULL ON UPDATE CASCADE`). | `email, auth_user_id, must_reset_password (0/1), mfa_required (0/1 default 1)`. Lookup: `WHERE auth_user_id = ?` then `lower(email) = lower(?)`. |

---

## 6. Passkey vs. MFA Assurance Enforcement (Including Verified `isSignIn` Lockout Gap)

### 6.1 Passkey Does Not Equal MFA in KSB
In `@better-auth/passkey@1.7.30` (`index.mjs:596-607`), `POST /passkey/verify-authentication` directly creates a `ba_session` and sets `ksb_ba.session_token`. KSB (`betterAuth.ts:714-723` and `server.ts:676-715`) correctly records:
- `authMethod = 'passkey'`, `mfaVerified = 0`, `requiresMfaStepUp = mfaRequired ? 1 : 0`, `userVerificationSatisfiesMfa = false`.
- Sensitive Better Auth endpoints (`/change-password`, `/passkey/verify-registration`, `/two-factor/generate-backup-codes`, `/list-sessions`, etc.) are blocked by `checkSensitiveEndpointPolicy` (`sessionAssurance.ts:499-507`) with `403 MFA_ASSURANCE_REQUIRED` until TOTP/backup-code step-up upgrades the session to `passkey_totp` or `passkey_backup_code`.

### 6.2 CRITICAL VERIFIED GAP — Post-Passkey MFA Step-Up Bypasses Better Auth's `accountLockout`!
Inspection of installed `better-auth@1.7.30` revealed an important bug/limitation in Better Auth's two-factor plugin when upgrading an existing session (such as a Passkey login requiring MFA step-up):
- `verify-two-factor.mjs:15-16, 104-118`: When an active `ba_session` is present (Passkey login), `verifyTwoFactor(ctx)` enters the session branch where `session.session` is non-null and `beginAttempt()` is a no-op!
- `totp/index.mjs:139, 149-150, 167, 170` AND `backup-codes/index.mjs:205-220`:
  ```js
  const isSignIn = !session.session; // FALSE for Passkey sessions!
  if (isSignIn) await assertTwoFactorNotLocked(ctx, twoFactorTable, twoFactor);
  ...
  if (isSignIn) await recordTwoFactorFailure(ctx, twoFactorTable, twoFactor);
  ```
- **Impact**: During post-Passkey step-up (`POST /api/auth/two-factor/verify-totp` or `/verify-backup-code`), Better Auth **completely skips `ba_two_factor.lockedUntil` / `failedVerificationCount` lockout**, leaving only the `5/60s` IP-based rate limiter (`betterAuth.ts:620`). An attacker with a stolen passkey/device could retry 5 TOTP guesses every 60 seconds indefinitely across distributed IPs without triggering the 15-minute `accountLockout`!

**Required Mitigation (Phase D / Pre-Cutover):**
In `server.ts` around `betterAuthNodeHandler` (`lines 576-605, 718-759`):
1. For ALL `POST /two-factor/verify-totp` and `POST /two-factor/verify-backup-code` requests that have `preSession`, enforce KSB persistent lockout **before** delegating to `betterAuthInstance.handler(webReq)`:
   - Check `ba_two_factor.lockedUntil` (reject `429` if `lockedUntil > now`) AND `reauthLockouts.getLockoutRemainingMs(`${preSession.user.id}:${clientIp}`)`.
2. On non-200 failure from `betterAuthInstance.handler(webReq)`, increment `ba_two_factor.failedVerificationCount` (setting `lockedUntil = now + 900_000` at threshold `5`) AND `reauthLockouts.recordFailure(...)` + emit `security` alert. On 200 success, reset `failedVerificationCount = 0, lockedUntil = NULL`.

### 6.3 Stage C `/api/admin/*` Cutover & IP Header Enforcement Invariants
1. **`/api/admin/*` Enforcement Boundary**: Currently `server.ts:1259-1314` (`requireAdminAuth`) reads `ksb_admin_session` (Stage B kept Better Auth isolated). When Stage C connects Better Auth to `/api/admin/*`, `requireAdminAuth` MUST reject any Better Auth session where `!evalResult.authenticated || !evalResult.mfaSatisfied` (`403 MFA_ASSURANCE_REQUIRED`), allowing `mfaVerified === false` ONLY on `/api/auth/ksb/session-assurance`, `/api/auth/ksb/reauthenticate`, `/api/auth/two-factor/*`, `/api/auth/sign-out`, and `/api/auth/get-session`.
2. **Client IP Anti-Spoofing (`server.ts:993-998`)**: Preserve unconditional overwrite `req.headers[BETTER_AUTH_CLIENT_IP_HEADER] = getClientIp(req)` so external callers can never forge `x-ksb-client-ip` to evade `/two-factor/*` or `/sign-in/email` database rate limits.

---

## 7. Backup-Code Compromise & Recovery Governance

### 7.1 Threat Analysis of `storeBackupCodes: 'encrypted'` (`two-factor/index.mjs:60-63`)
Better Auth defaults to symmetric encryption (`$ba$<ver>$<hex>`) of the JSON backup-code array (`backup-codes/index.mjs:20,47,212,222`), and protects `viewBackupCodes` as `createAuthEndpoint.serverOnly` (`backup-codes/index.mjs:330`).
- **Implication**: Backup codes can still be decrypted offline if an attacker compromises **both** the SQLite/Cloud SQL database **and** `BETTER_AUTH_SECRET(S)`.
- **Compensating Governance**:
  1. Never allow logical JSON backups (`backup.ts:584`) to include `ba_two_factor`; encrypt all physical `.sqlite.enc` backups under a strictly **separated** key (`KSB_BACKUP_ENCRYPTION_KEYS !== BETTER_AUTH_SECRETS`).
  2. Enforce `reauthFresh <= 10m` + `mfaSatisfied` + password check (`backup-codes/index.mjs:76`) on `POST /api/auth/two-factor/generate-backup-codes`.
  3. Evaluate Stage C upgrade to Better Auth `backupCodeOptions.customBackupCodesFn` / HMAC-SHA256-salted one-way hashes (preserving CAS single-use verification via `incrementOne` on `backupCodes`) if `viewBackupCodes` is never needed.

### 7.2 Role-Bounded Recovery Governance Policy

| Scenario | Authorized Initiator | Mandatory Preconditions | Execution Channel & Audit Outcome |
|---|---|---|---|
| **Subordinate Admin (`admin` / `staff`) Lost Authenticator + Backup Codes** | **`owner` role ONLY** | Owner holds active session with `mfaVerified = true`, `reauthFresh <= 10 min`, and passes fresh password/TOTP reauthentication immediately prior to reset. | Authenticated owner admin route calling `revokeAllMfaAndSessionsTx(targetUserId)` + `must_reset_password = 1` + `audit_events` (`MFA_ADMIN_RESET`) + Sentinel `HIGH` alert. Self-service HTTP MFA reset is **strictly prohibited**. |
| **`owner` Total Lockout (Lost Device + All 10 Backup Codes)** | **Business Owner + Infrastructure Custodian** | Out-of-band identity verification + direct host/Cloud Run Job / Cloud SQL Bastion shell + GCP Secret Manager access (never reachable over HTTP!). | Offline break-glass CLI executes `revokeAllMfaAndSessionsTx(ownerUserId)`, writes immutable `audit_events` (`MFA_BREAK_GLASS_RESET`), emits `critical` channel JSON log, and forces fresh TOTP enrollment upon next login. |
| **Backup Code Leakage or Compromise Suspected** | Owner or Automated Compromise Playbook | Any evidence of DB exfiltration alongside secret access, or suspected recovery-code disclosure. | Immediate regeneration (`generate-backup-codes`) if secret intact; if secret also exposed -> full secret rotation + `revokeAllMfaAndSessionsTx` for all affected accounts + password & OAuth token reset. |

---

## 8. Rotation Rollback & Key-Retirement Prerequisites

### 8.1 Mandatory SQL Verification Gates Before Retiring Any Key Version (`v_old`) or `BETTER_AUTH_SECRET`
An operator or automation script MUST NOT remove `<v_old>` from `BETTER_AUTH_SECRETS` or unset legacy `BETTER_AUTH_SECRET` until **ALL FOUR** zero-row checks pass:

```sql
-- Gate 1: Zero bare-hex TOTP or backup-code rows remaining (required before removing legacy BETTER_AUTH_SECRET)
SELECT COUNT(*) AS legacy_bare_hex_2fa
FROM "ba_two_factor"
WHERE "secret" NOT LIKE '$ba$%'
   OR "backupCodes" NOT LIKE '$ba$%';

-- Gate 2: Zero rows encrypted under v_old in ba_two_factor (required before removing v_old from BETTER_AUTH_SECRETS)
SELECT COUNT(*) AS old_ver_2fa
FROM "ba_two_factor"
WHERE "secret" LIKE '$ba$' || :v_old || '$%'
   OR "backupCodes" LIKE '$ba$' || :v_old || '$%';

-- Gate 3: Zero bare-hex or v_old OAuth tokens in ba_account
SELECT COUNT(*) AS legacy_or_old_oauth
FROM "ba_account"
WHERE ("accessToken" IS NOT NULL AND "accessToken" != '' AND ("accessToken" NOT LIKE '$ba$%' OR "accessToken" LIKE '$ba$' || :v_old || '$%'))
   OR ("refreshToken" IS NOT NULL AND "refreshToken" != '' AND ("refreshToken" NOT LIKE '$ba$%' OR "refreshToken" LIKE '$ba$' || :v_old || '$%'))
   OR ("idToken" IS NOT NULL AND "idToken" != '' AND ("idToken" NOT LIKE '$ba$%' OR "idToken" LIKE '$ba$' || :v_old || '$%'));
```
- **Additional Time-Based Gate**: Wait at least `max(sessionExpiresIn=12h, twoFactorCookieMaxAge=10m, trustDeviceMaxAge=14d)` OR accept deterministic cookie re-login after primary rotation (`secrets[0]` swap). Retain `<v_old>` in secondary position (`secrets[1+]`) until migration SQL gates return `0` across production and all staging replicas.

### 8.2 Rotation Rollback Rules
1. **Before `v_old` Retirement (Non-Destructive Reorder Rollback)**:
   - Reorder `BETTER_AUTH_SECRETS` from `"<N+1>:<S_{N+1}>,<N>:<S_N>"` back to `"<N>:<S_N>,<N+1>:<S_{N+1}>"`.
   - **Invariant**: NEVER remove `<N+1>` from `BETTER_AUTH_SECRETS` after any row has been written with `$ba$<N+1>$`, unless rolling back the entire database to the pre-rotation `.sqlite.enc` / Cloud SQL PITR snapshot! Keeping `<N+1>` secondary prevents admin lockout on any TOTP enrolled or backup code rotated during the cutover window.
2. **Post-Compromise Emergency Rotation Rollback Decision Tree**:
   - **Case 1 — Secret `S_N` leaked, DB NOT leaked**: Run `migrateBetterAuthEncryptedRows` (`N -> N+1`) in an isolated admin job with temporary keyring `"<N+1>:<S_{N+1}>,<N>:<S_N>"`, verify Gates 1–3 return `0`, then deploy `"<N+1>:<S_{N+1}>"` (purging `S_N`, immediately invalidating all `v_N` sessions and `trust_device` cookies while preserving admin TOTP seeds).
   - **Case 2 — BOTH DB AND Secret `S_N` leaked**: **Do NOT migrate compromised TOTP seeds.** Deploy `"<N+1>:<S_{N+1}>"` without `S_N`, execute `revokeAllMfaAndSessionsTx` for every user, clear OAuth tokens in `ba_account`, force password resets (`must_reset_password = 1`), and re-enroll TOTP + Passkeys cleanly via owner/offline break-glass governance.

---

<a id="doc-51-docs-phase-5x-environment-remediation-checkpoint-3-better-auth-rotation-and-mfa-design-md"></a>
### [51] docs/phase-5x/environment-remediation/CHECKPOINT_3_BETTER_AUTH_ROTATION_AND_MFA_DESIGN.md

**Original Path:** `docs/phase-5x/environment-remediation/CHECKPOINT_3_BETTER_AUTH_ROTATION_AND_MFA_DESIGN.md`

# Checkpoint 3 Design — `BETTER_AUTH_SECRET` Rotation, TOTP Compatibility & MFA Recovery Threat Model

**Project:** KITA SIAP BANTU (KSB)  
**Phase / Gate:** Checkpoint 3 — Design-Only Specification (NO code, secret, or DB modifications performed)  
**Scope:** Covers items 6–10 of the Checkpoint 3 Design Scope:
6. `BETTER_AUTH_SECRET` rotation architecture
7. TOTP encrypted-secret compatibility analysis
8. Key versioning and recovery strategy
9. MFA recovery threat model
10. Test and acceptance strategy

---

## 1. Ground-Truth Baseline (`better-auth@1.7.30` + KSB Source Audit)

### 1.1 Exact Crypto & Key-Resolution Internals Verified in `better-auth@1.7.30`
Direct inspection of installed `node_modules/better-auth/dist/` established the following exact mechanics:

1. **Key Ring Parsing (`node_modules/better-auth/dist/context/create-context.mjs:70-82` & `secret-utils.mjs:13-51`)**:
   - Better Auth natively reads `options.secrets ?? parseSecretsEnv(env.BETTER_AUTH_SECRETS)` with format `"<version>:<secret>,<version>:<secret>"` (non-negative unique integer versions).
   - `secretsArray[0]` is designated `currentVersion` for encryption and **also assigned directly to `ctx.context.secret` (`create-context.mjs:76`)**.
   - `legacySecret` (`options.secret || env.BETTER_AUTH_SECRET || env.AUTH_SECRET`) is stored on `secretConfig.legacySecret` (`secret-utils.mjs:49`) solely for decrypting un-versioned legacy payloads.
2. **Envelope Symmetric Encryption (`node_modules/better-auth/dist/crypto/index.mjs:14-59`)**:
   - Cipher: **XChaCha20-Poly1305** (`@noble/ciphers/chacha.js` `managedNonce(xchacha20poly1305)`), key = `SHA-256(secret)` (32 bytes).
   - Versioned output format when `secretConfig` is a keyring: `$ba$<currentVersion>$<hexCiphertext>`.
   - Unversioned output format when `secretConfig` is a single string: `<hexCiphertext>` (bare hex, no `$ba$` prefix).
   - Decryption (`symmetricDecrypt`):
     - Parses `$ba$<version>$<hex>` -> looks up `key.keys.get(version)`. Fails with `"Secret version X not found in keys (key may have been retired)"` if missing.
     - Falls back to `key.legacySecret` for bare-hex legacy ciphertexts (throws `"Cannot decrypt legacy bare-hex payload: no legacy secret available"` if `legacySecret` is absent).
3. **Symmetric Encryption Consumers in KSB (`better-auth` plugins)**:
   - **TOTP Secret Seed (`ba_two_factor.secret`)**: Encrypted/decrypted with `ctx.context.secretConfig` (`plugins/two-factor/index.mjs:189`, `totp/index.mjs:103,154`).
   - **Backup / Recovery Codes (`ba_two_factor.backupCodes`)**: In `plugins/two-factor/index.mjs:60-63`, `storeBackupCodes` defaults to `"encrypted"`, encrypting/decrypting JSON array `string[]` with `ctx.context.secretConfig` (`backup-codes/index.mjs:20,47,212,222,303,342`). *(Note: Better Auth encrypts rather than hashes `ba_two_factor.backupCodes` by default so `verifyBackupCode` can remove used codes and `viewBackupCodes` can function—meaning compromise of BOTH database AND `BETTER_AUTH_SECRET` would expose unused backup codes unless custom hashing is added!)*
   - **OAuth Account Tokens (`ba_account.accessToken`, `refreshToken`, `idToken`)**: Enabled via `account.encryptOAuthTokens: true` (`server/auth/betterAuth.ts:607`) using `ctx.context.secretConfig` (`oauth2/utils.mjs:15,23`).
4. **Single-Secret (`ctx.context.secret`) Consumers — CRITICAL ROTATION FINDING**:
   - Direct grep across `node_modules/better-auth/dist/` proved that signed cookies and HMAC tokens use **`ctx.context.secret` (ONLY `secretsArray[0].value`)**, NOT `secretConfig`:
     - Session cookie `ksb_ba.session_token`: `api/routes/session.mjs:42,110` (`getSignedCookie` / `setSignedCookie`).
     - Pending 2FA challenge cookie (`two_factor`, 10-min TTL): `plugins/two-factor/index.mjs:351`, `verify-two-factor.mjs:19`.
     - Trusted-device cookie & HMAC (`trust_device`, 14-day TTL): `plugins/two-factor/index.mjs:36,46,309`, `verify-two-factor.mjs:52,58`.
     - `dont_remember` cookie & sign-out cookie clearing: `session.mjs:53`, `sign-out.mjs:42`.

### 1.2 Current KSB Gaps Verified in `server/auth/betterAuth.ts` & Database State
- `server/auth/betterAuth.ts` (`lines 331-365, 494-515, 562-582`):
  - Only reads `process.env.BETTER_AUTH_SECRET` and passes a single `secret` string into `betterAuth(config)`. It does **not** parse, validate, or pass `BETTER_AUTH_SECRETS`!
  - Even if `BETTER_AUTH_SECRETS` were set in the environment today, Better Auth (`create-context.mjs:70`) would read `env.BETTER_AUTH_SECRETS` **unvalidated**—bypassing KSB's `>= 32` char length check, entropy check, and cross-secret check against `KSB_SESSION_SECRET`!
- **Read-Only Database State Verified**:
  - Active preview DB `/app/applet/3000/ksb_ops.sqlite` contains `13` core tables (`001`–`008`), **zero `ba_*` tables**, **zero `operator_users` rows**, and **zero encrypted TOTP secrets or backup codes** today.

---

## 2. `BETTER_AUTH_SECRET` Rotation Architecture

### 2.1 Configuration Contract (`BETTER_AUTH_SECRETS` + `BETTER_AUTH_SECRET`)
To achieve deterministic, auditable secret rotation without breaking `better-auth@1.7.30` validation:

1. **Primary Keyring (`BETTER_AUTH_SECRETS`) + Legacy Anchor (`BETTER_AUTH_SECRET`)**:
   - Format: `BETTER_AUTH_SECRETS="<currentVer>:<secret>,<prevVer>:<prevSecret>,..."` (e.g., `"2:<secret_v2>,1:<secret_v1>"`).
   - Passing explicit `secrets: Array<{ version: number; value: string }>` + `secret: legacyOrCurrentSecret` in `createBetterAuthConfig()` ensures KSB's validator controls what reaches `betterAuth(...)` instead of letting Better Auth inspect unvalidated env strings implicitly.
2. **Startup Validation Rules (`validateBetterAuthSecurityConfig`)**:
   - In production (`isProd === true`):
     - Require at least one valid secret via `BETTER_AUTH_SECRETS` or `BETTER_AUTH_SECRET`.
     - **Every** secret in `BETTER_AUTH_SECRETS` (and `BETTER_AUTH_SECRET` if present) MUST be `>= 32` chars, pass entropy floor (`>= 120` bits estimated or unique-char density threshold), and MUST NOT equal `KSB_SESSION_SECRET` or `KSB_BACKUP_ENCRYPTION_KEY`.
     - Reject duplicate version numbers, negative versions, non-integer versions, empty segments, or duplicate secret values reused across different version IDs.
   - In non-production (`isProd === false`):
     - Allow omission (ephemeral process-local random secret), or validate `>= 16` chars per entry if provided.
3. **Logging & Redaction Alignment**:
   - `server/security/redaction.ts` already parses `BETTER_AUTH_SECRETS` comma-separated `<ver>:<secret>` entries (`lines 160-166`) and masks all versioned secret values in stdout, stderr, errors, and Sentinel DB tables.

### 2.2 Operational Impact During Rotation (`v1 -> v2`)
Because `better-auth@1.7.30` verifies cookies against `ctx.context.secret` (`secrets[0]`) and decrypts DB secrets against `ctx.context.secretConfig`:

| Artifact / Flow | Behavior When Deploying `BETTER_AUTH_SECRETS="2:<new>,1:<old>"` | Design Consequence |
|---|---|---|
| **TOTP verification (`ba_two_factor.secret`)** | **Zero downtime.** Existing `$ba$1$...` (or bare-hex with `BETTER_AUTH_SECRET=<old>`) decrypts seamlessly via `secretConfig`. | Safe across rotation. |
| **Backup codes (`ba_two_factor.backupCodes`)** | **Zero downtime.** Existing `$ba$1$...` decrypts seamlessly; verifying a code re-saves the remaining codes encrypted under `currentVersion = 2` (`$ba$2$...`) automatically (`backup-codes/index.mjs:222`). | Auto-upgrades on use; bulk re-encrypt cleans up unused rows. |
| **OAuth tokens (`ba_account.*`)** | **Zero downtime.** Decrypts with `v1` via `secretConfig`. | Safe across rotation. |
| **Active `ksb_ba.session_token` cookies** | **Immediate invalidation on cookie signature mismatch.** `getSignedCookie(..., ctx.context.secret)` uses `v2` only; `v1`-signed cookies fail HMAC check and prompt clean re-login. | Expected security property—or schedule rotation in maintenance window / low-traffic hours. |
| **In-flight 2FA cookie (`two_factor`, 10m TTL)** | Invalidated on cutover; user simply restarts sign-in flow. | Negligible impact during low-traffic cutover. |
| **`trust_device` cookie (14d TTL)** | `v1`-signed `trust_device` cookies stop matching HMAC -> fail **safe** (forces fresh TOTP step-up!). | Fail-closed (desirable). |

---

## 3. TOTP Encrypted-Secret Compatibility Analysis

### 3.1 Encryption Envelope Matrix Across Code & Environments
1. **Stage B Initial Single-Secret State (`BETTER_AUTH_SECRET` only)**:
   - Better Auth passes string `secret` as `secretConfig` -> writes **bare-hex** XChaCha20-Poly1305 ciphertext (`no $ba$ prefix`) into `ba_two_factor.secret` and `ba_two_factor.backupCodes`.
2. **Versioned Keyring State (`BETTER_AUTH_SECRETS` configured)**:
   - Better Auth passes `{ keys: Map<ver, secret>, currentVersion, legacySecret }` -> writes **`$ba$<ver>$<hex>`** into `ba_two_factor.secret` and `ba_two_factor.backupCodes`.
   - Reads `$ba$<ver>$<hex>` via `keys.get(ver)` and bare-hex via `legacySecret`.

### 3.2 Compatibility & Migration Risks Identified
- **Risk R1 — Premature Removal of `BETTER_AUTH_SECRET` When Adopting `BETTER_AUTH_SECRETS`**:
  If an environment starts using bare-hex `ba_two_factor` rows under `BETTER_AUTH_SECRET=S1`, then switches strictly to `BETTER_AUTH_SECRETS="2:S2"` *while deleting `BETTER_AUTH_SECRET`*, `key.legacySecret` becomes `undefined` and **every existing admin's TOTP and backup codes immediately fail decryption** (`symmetricDecrypt` throws `"Cannot decrypt legacy bare-hex payload"`), locking out admins!
  - **Mitigation**: Keep `BETTER_AUTH_SECRET=S1` alongside `BETTER_AUTH_SECRETS="2:S2,1:S1"` until all bare-hex rows in `ba_two_factor` and `ba_account` are re-encrypted into `$ba$2$...` format (verified via SQL check `WHERE secret NOT LIKE '$ba$%'`), and enforce a pre-retirement check script before retiring `BETTER_AUTH_SECRET` or any old version `v1`.
- **Risk R2 — Pre-Rotation Check Before Production Cutover**:
  - Current preview DB has `0` TOTP rows, so Phase D/E adoption starts cleanly in versioned `$ba$1$...` mode from day one if `BETTER_AUTH_SECRETS="1:<secret>"` is configured from initial Stage C/D rollout!
- **Risk R3 — Non-Destructive Idempotent Re-Encryption Design (Future CLI/Admin Task)**:
  ```
  For each row in ba_two_factor (and encrypted columns in ba_account):
    1. Parse prefix: if startsWith("$ba$<currentVersion>$") -> skip (already current).
    2. Decrypt plaintext using symmetricDecrypt({ key: secretConfig, data: col })
       (fail-closed if decryption fails; abort row without mutation, log alert).
    3. Verify decrypted TOTP secret / backupCodes JSON integrity before re-encrypting.
    4. Re-encrypt with symmetricEncrypt({ key: secretConfig, data: plaintext }) -> "$ba$<currentVersion>$...".
    5. Execute inside SQLite/PG transaction UPDATE WHERE id = ? AND secret = <oldCiphertext> (CAS guard).
    6. Record summary counts (migrated, alreadyCurrent, failed) in audit_events without logging secrets.
  ```

---

## 4. Key Versioning and Recovery Strategy

### 4.1 Planned Rotation Lifecycle (Routine 90–180 Day Rotation)
1. **Step 1 (Pre-Flight)**: Query DB (`COUNT` of rows in `ba_two_factor` and `ba_account` still on bare-hex or older `$ba$<v>$` prefixes). Verify `ksb-pre-restore-*.sqlite.enc` / Cloud SQL snapshot exists.
2. **Step 2 (Add New Secret Version)**: Generate 256-bit secret `S_(N+1)` in GCP Secret Manager (`better-auth-secrets` new revision): set `BETTER_AUTH_SECRETS="<N+1>:<S_(N+1)>,<N>:<S_N>"` (keeping `<N>` in keyring; keeping `BETTER_AUTH_SECRET` only if un-prefixed rows remain).
3. **Step 3 (Deploy & Verify)**: Deploy Cloud Run revision. Confirm `/api/ready`, admin sign-in + TOTP verification (`$ba$N$...` decrypt works), and new MFA enrollment writes `$ba$(N+1)$...`.
4. **Step 4 (Re-Encrypt Stored Ciphertexts)**: Run idempotent transactional re-encryption job (`migrateBetterAuthEncryptedRows`) converting `$ba$N$...` and bare-hex rows to `$ba$(N+1)$...`. Verify zero legacy/N rows remain.
5. **Step 5 (Retire Version N)**: Update Secret Manager revision to `BETTER_AUTH_SECRETS="<N+1>:<S_(N+1)>"` (only after verifying zero rows reference `$ba$N$`).

### 4.2 Emergency Key Compromise Procedure
1. **Immediate Containment**: Deploy `BETTER_AUTH_SECRETS="<N+1>:<S_emergency>"` **WITHOUT** old `<N>` only AFTER (or atomically while) running offline re-encryption using `<N>` in a secure admin bastion/job OR resetting compromised credentials:
   - Deleting `<N>` immediately invalidates all sessions, `trust_device` tokens, and `two_factor` challenge cookies.
   - If the DB was **not** leaked, re-encrypt `ba_two_factor` + `ba_account` from `<N>` -> `<N+1>` offline/in-cutover first so admins keep their TOTP apps.
   - If **both** the DB and `BETTER_AUTH_SECRET` were compromised: treat **all** stored TOTP seeds, backup codes, and OAuth tokens as compromised! Revoke all `ba_session`, purge `ba_two_factor` rows (`twoFactorEnabled = 0`, invalidate OAuth tokens), force admin password resets + fresh TOTP re-enrollment via out-of-band `owner` bootstrap/recovery.

### 4.3 Secret Rotation Rollback
- Because re-encryption uses CAS updates (`WHERE secret = oldCiphertext`) and pre-rotation encrypted DB backups exist:
  - Rolling back application secret config before Step 5 simply reverts `BETTER_AUTH_SECRETS` order to `"<N>:<S_N>,<N+1>:<S_(N+1)>"` (keeping `<N+1>` as secondary so any newly enrolled TOTP under `N+1` remains decryptable!).
  - **Never delete `<N+1>` from the keyring after any row has been written with `$ba$(N+1)$...`** unless rolling back the DB to the pre-rotation snapshot.

---

## 5. MFA Recovery Threat Model

Grounded directly in KSB's existing controls (`server/auth/betterAuth.ts`, `server/auth/sessionAssurance.ts`, `server/db/migrations/phase5xAuthSqliteMigrations.ts`, `server/auth.ts`):

| # | Threat / Attack Vector | Existing Control in KSB | Residual Gap / Hardening Requirement |
|---|---|---|---|
| **T1** | **Account Takeover via MFA Bypass using Passkey (`/passkey/verify-authentication`)** | `betterAuth.ts:714-723` records `authMethod: 'passkey'`, `mfaVerified: false`, `requiresMfaStepUp: mfaRequired`. `sessionAssurance.ts:471-518` requires `mfaSatisfied` on sensitive admin endpoints. | Stage C route middleware MUST enforce `evalResult.authenticated && evalResult.mfaSatisfied` universally on `/api/admin/*` (with only explicit allowlist for MFA step-up/enrollment routes when `mfaRequired === true`). Passkey alone MUST NOT grant full admin CRM access without TOTP/recovery step-up policy alignment (or explicit dual-factor assurance). |
| **T2** | **Backup Code Extraction via DB + Secret Compromise / Plaintext Backup Leak** | `storeBackupCodes: 'encrypted'` (`two-factor/index.mjs:61`) encrypts codes using `secretConfig`; `backup.ts:573-594` forbids `ba_two_factor` inside logical JSON backups; Phase D encrypts `.sqlite.enc` pre-restore snapshots. | Better Auth's built-in `storeBackupCodes: 'encrypted'` stores **recoverable plaintext** under `BETTER_AUTH_SECRET` (not one-way salted hashes). Consider evaluating custom `{ encrypt, decrypt }` or one-way HMAC/Argon2/scrypt verification in future Stage C/E, OR strictly treat `BETTER_AUTH_SECRET` compromise + DB dump as full backup-code compromise (see Section 4.2). |
| **T3** | **Backup Code Brute-Force or Replay** | 10 codes of 10 alphanumeric chars (`xxxxx-xxxxx`, ~59.5 bits each); `rateLimit` `/two-factor/*: 5/60s` (`betterAuth.ts:620`); Better Auth `accountLockout: 5 attempts -> 900s lock` (`betterAuth.ts:778-782`); verified code removed from array (`backup-codes/index.mjs:42`). | Enforce `ba_rate_limit` persistence + ensure `BETTER_AUTH_CLIENT_IP_HEADER` (`x-ksb-client-ip`) cannot be spoofed by untrusted clients (must overwrite unconditionally from Express `req.ip` on `/api/auth` proxy!). |
| **T4** | **Unauthorized Regeneration or Viewing of Recovery Codes / TOTP URI** | `sessionAssurance.ts:444,458-466` requires BOTH `mfaSatisfied` (if MFA enabled) AND `reauthFresh` (`<= 10 min`) for `/two-factor/generate-backup-codes` and `/two-factor/get-totp-uri`; Better Auth `generate-backup-codes` requires password (`backup-codes/index.mjs:76`). | Verify `betterAuth.ts` session `freshAge` (`10m`) matches `REAUTH_MAX_AGE_MS` (`10m`) and ensure `POST /api/auth/two-factor/view-backup-codes` (if exposed—currently `viewBackupCodes` is serverOnly or gated, verify in Stage C!) is blocked/requires fresh reauth + MFA + password. |
| **T5** | **Silent MFA Downgrade (`POST /two-factor/disable`)** | `sessionAssurance.ts:449-455, 491-498` sets `forbidDisableWhenMfaRequired: true` returning `403 MFA_POLICY_MANDATORY` when `mfaRequired === true`; `operator_users.mfa_required` defaults `1`. | Audit any `operator_users` admin update route so lowering `mfa_required` from `1 -> 0` requires `owner` role + fresh MFA + reauth + immutable `audit_events` log + Sentinel CRITICAL/HIGH security alert. |
| **T6** | **MFA Lockout Recovery Abuse (Social Engineering / Rogue Admin Reset)** | Currently Stage B has no self-service MFA reset endpoint (good—prevents weak email-link bypass). | **Required Recovery Governance Design for Stage C/D**: Only `owner` role (with active verified MFA + fresh reauth <= 10 min) may initiate MFA reset for a locked-out subordinate operator; owner self-recovery when all authenticators & backup codes are lost requires **offline break-glass CLI procedure** (console/Cloud Run job with Secret Manager / DB access + mandatory audit log + revocation of all `ba_session` and `ba_two_factor` rows + fresh enrollment on next login). Never expose unauthenticated MFA reset over HTTP. |
| **T7** | **Session Cookie / `trust_device` Forgery or Persistence After MFA Reset** | `ba_session` store validation (`session.cookieCache.enabled: false`), `sameSite: 'strict'`, `httpOnly: true`, `secure: true` in prod (`betterAuth.ts:601-635`). | Any MFA reset or backup-code exhaustion MUST atomically execute `DELETE FROM ba_session WHERE userId = ?` (and revoke `trust_device` verification tokens in `ba_verification` where `value = userId`) so previously trusted browsers or stolen sessions cannot survive recovery. |
| **T8** | **Logging / Telemetry Leakage During Enrollment or Recovery** | Phase C `redaction.ts` scrubs `otpauth://`, `totp`, `otp`, `backupCodes`, `recoveryCode`, `ksb_ba.*`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS` across `logger.ts` and Sentinel. | Maintain invariant that Better Auth `logger` / `onAPIError` / Express error handlers never log request/response bodies of `/two-factor/*` routes. |

---

## 6. Test and Acceptance Strategy (Pre-Phase D/E Implementation Gate)

All tests MUST use **synthetic secrets only** (`tests/helpers/testEnv.ts`), preserve fail-closed `isProd: true` enforcement with **zero `VITEST` bypasses**, and NEVER touch `/app/applet/3000/ksb_ops.sqlite`.

### 6.1 Backup Encryption & Recovery Test Matrix
| Test ID | Scenario | Expected Assertion |
|---|---|---|
| `BKP-01` | `createApp({ isProd: true })` without `KSB_BACKUP_ENCRYPTION_KEY` / `KEYS` | Throws fail-closed startup configuration error (no secret leaked in error). |
| `BKP-02` | `createApp({ isProd: true })` with weak key (`< 32` chars, low entropy `"aaaa..."`, or equal to `KSB_SESSION_SECRET` / `BETTER_AUTH_SECRET`) | Rejects configuration fail-closed. |
| `BKP-03` | Encrypt with `ksb-backup-enc-v2` (`hex:` 256-bit key via HKDF-SHA256 + per-file salt) and inspect two encryptions of identical JSON | Produces different `salt`, `iv`, `tag`, `ciphertext`; decrypts identically. |
| `BKP-04` | Tamper `ciphertext`, `tag`, `iv`, OR metadata (`createdAt`, `kid`, `salt`, `artifactType`) in v2 envelope | `decryptBackupText()` and `verifyBackupBundle()` reject with integrity error (AAD verified). |
| `BKP-05` | Multi-key rotation: encrypt `A` with `k1`, rotate `KSB_BACKUP_ENCRYPTION_KEYS="k2:...,k1:..."`, encrypt `B` with `k2` | Both `A` (`v2/k1`) and `B` (`v2/k2`) decrypt cleanly; `B` uses `kid: "k2"`; historical `ksb-backup-enc-v1` fixture also decrypts cleanly. |
| `BKP-06` | `createPreRestoreSnapshot()` when encryption enabled | Creates `ksb-pre-restore-*.sqlite.enc`; zero unencrypted `.sqlite` or `.tmp` remains in `backups/`; decrypted snapshot passes `PRAGMA integrity_check = ok`. |
| `BKP-07` | Production `POST /api/admin/backup/import` with plaintext JSON | Rejected in production unless explicit legacy override; `importBackupTx` rolls back DB atomically on injected mid-tx failure. |
| `BKP-08` | Phase C redaction check on `KSB_BACKUP_ENCRYPTION_KEYS` | All rotated backup key segments scrubbed from `logEvent` and Sentinel telemetry. |

### 6.2 `BETTER_AUTH_SECRET` Rotation & MFA Recovery Test Matrix
| Test ID | Scenario | Expected Assertion |
|---|---|---|
| `BA-ROT-01` | `validateBetterAuthSecurityConfig({ isProd: true })` with `BETTER_AUTH_SECRETS` containing short `<32` entry, low entropy, duplicate version, negative version, or reuse of `KSB_SESSION_SECRET` | Throws fail-closed validation error without printing secret values. |
| `BA-ROT-02` | Enroll TOTP + generate backup codes under `v1` (`$ba$1$...`), then rotate `BETTER_AUTH_SECRETS="2:<v2>,1:<v1>"` | TOTP verification and backup-code verification succeed against existing user; used backup code list re-encrypts under `$ba$2$...`. |
| `BA-ROT-03` | Legacy bare-hex `ba_two_factor` row encrypted under single `BETTER_AUTH_SECRET=S1`, then upgraded to `BETTER_AUTH_SECRETS="2:S2,1:S1"` + `BETTER_AUTH_SECRET=S1` | Decryption succeeds seamlessly via `legacySecret`; re-encryption utility converts bare-hex -> `$ba$2$...` inside transaction; subsequent removal of `BETTER_AUTH_SECRET` still decrypts TOTP & backup codes! |
| `BA-ROT-04` | Active `v1` session cookie & `v1` `trust_device` cookie presented after rotation to `2:<v2>,1:<v1>` | Rejected fail-closed (no forged session acceptance; `trust_device` falls back to requiring TOTP verification). |
| `BA-ROT-05` | Passkey authentication vs MFA policy (`operator_users.mfa_required = 1`) | Passkey login produces `mfaVerified: false, requiresMfaStepUp: true` and is blocked (`403 MFA_ASSURANCE_REQUIRED`) on sensitive admin/auth endpoints until TOTP/backup-code step-up completes. |
| `BA-ROT-06` | Backup code single-use & rate-limit/lockout | Used backup code cannot be replayed; 5 invalid TOTP/backup attempts trigger account lockout (`lockedUntil`) and `ba_rate_limit` enforcement. |
| `BA-ROT-07` | Fresh reauthentication & MFA disable guard | `/two-factor/generate-backup-codes` fails after `REAUTH_MAX_AGE_MS` expires; `/two-factor/disable` fails with `403 MFA_POLICY_MANDATORY`. |
| `BA-ROT-08` | MFA reset / revocation flow | Resetting MFA revokes all `ba_session` rows + `trust_device` entries in `ba_verification` and writes immutable `audit_events` record. |

---

## 7. Checkpoint 3 Design Deliverables Sign-Off

- **Zero runtime code, tests, configs, secrets, or database files modified during Checkpoint 3.**
- **Implementation Deferred:** Phase D (implementation of approved backup encryption & `BETTER_AUTH_SECRETS` validation/migration) and Phase E/F (deploy & `.env.example` hardening) await explicit review approval of this Checkpoint 3 design.

---

<a id="doc-52-docs-phase-5x-environment-remediation-phase-a-source-verification-md"></a>
### [52] docs/phase-5x/environment-remediation/PHASE_A_SOURCE_VERIFICATION.md

**Original Path:** `docs/phase-5x/environment-remediation/PHASE_A_SOURCE_VERIFICATION.md`

# PHASE A: READ-ONLY SOURCE VERIFICATION — KITA SIAP BANTU

**Tanggal Verifikasi:** 2026-12-08 (UTC `2026-12-09`)  
**Cakupan:** Audit konfigurasi environment variable, validasi startup, redaksi log/Sentinel, enkripsi backup, deployment artifacts, dan status Stage B Better Auth sebelum remediasi (Phase B–F).  
**Status Modifikasi Kode/DB/Runtime:** **TIDAK ADA** — 0 baris source code, 0 file konfigurasi, 0 secret, 0 migrasi, dan 0 byte data preview `/app/applet/3000/ksb_ops.sqlite` diubah pada fase ini.

---

## 1. Status Repositori, Runtime & Workspace

| Item | Nilai Terverifikasi | Bukti |
| :--- | :--- | :--- |
| **Root Workspace** | `/app/applet` | `list_dir` `/` |
| **Git Repository** | Tidak ada direktori `.git` di container sandbox (snapshot workspace) | `ls -d .git` -> tidak ditemukan |
| **Runtime Node.js / npm** | Node `v22.23.5` (`node:sqlite` `DatabaseSync`), npm `10.9.9` | `node -v && npm -v` |
| **Docker CLI di Sandbox** | **Tidak tersedia** (`DOCKER=missing`) | `command -v docker` |
| **File `.env*` Aktif** | Hanya `.env.example` (`3756` bytes); tidak ada `.env` atau `.env.local` | `ls -la .env*` |
| **Docker Compose Files** | Tidak ada (`docker-compose*` tidak ditemukan) | `ls -la docker-compose*` |
| **Database Preview Aktif** | `/app/applet/3000/ksb_ops.sqlite` (`4096` bytes + WAL `531512` bytes, `mtime: 2026-12-09T01:58:59.323Z`) | `fs.statSync` + `DatabaseSync(..., { readOnly: true })` |
| **Integritas & Skema Preview DB** | `PRAGMA integrity_check = ok`, `13` tabel, `maxSchemaVersion = 008_audit_immutability_and_order_guards`, `service_orders = 0`, `service_categories = 13`, `technicians = 0`, `customers = 0`, `audit_events = 1` | Inspeksi read-only Node SQLite |
| **Catatan Path Entrypoint Server** | Prompt menyebut `server/server.ts`, sedangkan implementasi aktual berada di root **`server.ts`** (`package.json:7-9`, `scripts/build-server.mjs:12`, `Dockerfile:12`) | `package.json`, `Dockerfile` |

---

## 2. Inventaris Dokumen Sumber yang Ditemukan

Seluruh 11 dokumen yang disebutkan pada instruksi berhasil ditemukan (tidak ada yang hilang):

### A. Dokumen Audit Konfigurasi Sebelumnya
1. `docs/ENVIRONMENT_SECURITY_AUDIT.md` (136 baris) — ditemukan
2. `docs/ENVIRONMENT_VARIABLE_REFERENCE.md` (333 baris) — ditemukan
3. `docs/ENVIRONMENT_CONFIGURATION_MATRIX.md` (79 baris) — ditemukan

### B. Dokumen Stage B (`docs/phase-5x/`)
1. `docs/phase-5x/STAGE_B_IMPLEMENTATION_REPORT.md` (75 baris) — ditemukan
2. `docs/phase-5x/STAGE_B_TEST_REPORT.md` (49 baris) — ditemukan
3. `docs/phase-5x/STAGE_B_DATABASE_CHANGES.md` (51 baris) — ditemukan
4. `docs/phase-5x/STAGE_B_ROLLBACK_PLAN.md` (85 baris) — ditemukan
5. `docs/phase-5x/STAGE_B_REVIEW_REPORT.md` (88 baris) — ditemukan
6. `docs/phase-5x/STAGE_B_REVIEW_TEST_REPORT.md` (44 baris) — ditemukan
7. `docs/phase-5x/STAGE_B_REVIEW_ROLLBACK.md` (41 baris) — ditemukan
8. `docs/phase-5x/STAGE_B_ACCEPTANCE_CHECKLIST.md` (16 baris) — ditemukan

---

## 3. Daftar File Konfigurasi & Source Code yang Diinspeksi

- **Konfigurasi Build, Package & Container**: `.env.example`, `.gitignore`, `.dockerignore`, `Dockerfile`, `package.json`, `scripts/build-server.mjs`, `vite.config.ts`, `firebase-applet-config.json`
- **Deployment & CI**: `deploy/cloudrun.service.yaml`, `deploy/CLOUD_SQL_GCS_SETUP_RUNBOOK.md`, `deploy/DEPLOYMENT_AND_ROLLBACK_RUNBOOK.md`, `.github/workflows/ci.yml`, `.github/workflows/docker-ci.yml`
- **Server & Autentikasi**: `server.ts`, `server/auth.ts`, `server/auth/betterAuth.ts`, `server/auth/sessionAssurance.ts`, `server/security/startupConfig.ts`
- **Logging, Sanitasi & Sentinel**: `server/security/logger.ts`, `server/sentinel/sanitizer.ts`, `server/sentinel/securityDetector.ts`, `server/sentinel/sentinelCoordinator.ts`, `server/sentinel/notificationService.ts`, `server/sentinel/policyEngine.ts`, `server/sentinel/aiDiagnosisEngine.ts`
- **Database, Backup & Storage**: `server/db/database.ts`, `server/db/migrationEngine.ts`, `server/db/backup.ts`, `server/db/repository.ts`, `server/storage/storageProvider.ts`
- **Integrasi Google & Frontend**: `server/integrations/googleSheetsMirror.ts`, `src/lib/googleAuth.ts`
- **Suite Uji Referensi**: `tests/helpers/testEnv.ts`, `tests/unit/authSecurity.test.ts`, `tests/db/immutabilityAndBackupSecurity.test.ts`, `tests/integration/phase4BackupEndpoints.test.ts`, `tests/integration/phase5xStageBAuthFoundation.test.ts`, `tests/integration/productionBuildSmoke.test.ts`

---

## 4. Inventaris Awal Environment Variables (45 Variabel Terverifikasi)

Hasil pencarian penuh `process.env` dan `import.meta.env` di seluruh codebase menemukan **45 variabel** (29 variabel yang diminta pada Phase A + **16 variabel tambahan** hasil inspeksi kode).

### Bagian 1: 29 Variabel yang Diminta pada Phase A

| # | Variable | Consumer Aktual (File:Baris) | Timing | Wajib / Opsional | Dev / Prod Behavior & Default | Validasi Kode Saat Ini | Klasifikasi | Status Runtime | Ekspos Frontend | Ref Deploy |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `TZ` | Container/OS (`Dockerfile:23`, `cloudrun.service.yaml:35`, `.env.example:4`); tanggal bisnis pakai `Asia/Jakarta` eksplisit di `server/utils/time.ts:1-12` | Runtime OS/Node | Opsional | Dev: host OS (`Asia/Jakarta` di `.env.example`); Prod: `Asia/Jakarta` | Tidak divalidasi di JS | Public | Aktif (OS/Container) | Tidak | Ya (`cloudrun.service.yaml`, `Dockerfile`) |
| 2 | `NODE_ENV` | `server.ts:221,3755`; `server/auth.ts:63,158,168,333,387`; `betterAuth.ts:55,135,150,179,206`; `startupConfig.ts:17` | Runtime Server | Opsional (Prod wajib `"production"`) | Non-prod (`development`/`test`): Vite dev, cookie relaxed; `"production"`: static `dist/`, HSTS, strict secrets | Perbandingan `=== 'production'` & `=== 'test'` | Public | Aktif | Tidak (Node only; Vite mengatur mode tersendiri) | Ya (`Dockerfile`, `cloudrun.service.yaml`) |
| 3 | `PORT` | `server.ts:187`; `betterAuth.ts:145`; `Dockerfile:22,40` | Runtime Server | Opsional | Default `3000` (`server.ts:190`); `8080` di `Dockerfile:22` | Integer `1..65535`; invalid -> silent `3000` | Public | Aktif | Tidak | Ya (`Dockerfile`, `cloudrun.service.yaml` containerPort `8080`) |
| 4 | `APP_URL` | **Tidak dibaca** oleh kode TS/frontend mana pun; hanya `.env.example:7-10` | None | Tidak terpakai | Tidak berdampak di runtime | Tidak ada | Public (Unused Template) | **Dormant / Unused** | Tidak | Tidak (kecuali `.env.example`) |
| 5 | `PUBLIC_APP_URL` | `server/auth/betterAuth.ts:138` (`resolveBetterAuthBaseUrl`) | Runtime Server | Opsional (Undocumented) | Fallback #2 sesudah `BETTER_AUTH_URL` | `normalizeOrigin()` (silent null bila rusak) | Public | Aktif (Hidden Fallback) | Tidak | **Tidak** (tidak ada di `.env.example` / `cloudrun.service.yaml`) |
| 6 | `PUBLIC_BASE_URL` | `server/db/repository.ts:627`; `.env.example:42`; `cloudrun.service.yaml:45` | Runtime Server | Opsional | Default `""` (DB `app_settings` meng-override env); tidak dibaca Better Auth | Validasi HTTP/HTTPS hanya saat disimpan via Settings UI | Public | Aktif | Ya (disajikan ke UI via `/api/admin/settings`) | Ya (`cloudrun.service.yaml`) |
| 7 | `KSB_REQUEST_LOG_LEVEL` | `server/security/logger.ts:52-56` (`logEvent`) | Runtime Server | Opsional | Default `""` (`info` aktif kecuali `VITEST=true`); `"silent"` membungkam log; unknown -> silent `'info'` | Tidak ada allowlist strict; silent fallback ke `'info'` | Public | Aktif | Tidak | Ya (`.env.example`) |
| 8 | `KSB_SESSION_SECRET` | `server/auth.ts:62,172`; `startupConfig.ts:40`; `betterAuth.ts:68,106`; `sanitizer.ts:98,131` | Runtime Server | Opsional (Dev) / **Wajib Prod (`>=32`)** | Dev `<16`: kunci acak in-memory (`auth.ts:79`); Prod `<32`: startup crash; dipakai HMAC fallback untuk `BETTER_AUTH_SECRET` | Length `>= 32` di prod; tanpa cek entropi | **SECRET** | Aktif | Tidak | Ya (`cloudrun.service.yaml` Secret Manager) |
| 9 | `KSB_ADMIN_PASSCODE` | `server/auth.ts:145,173,475`; `startupConfig.ts:61`; `sanitizer.ts:99,132` | Runtime Server | Opsional | Jika diisi: mengaktifkan passcode env & memblokir setup UI; Prod min `8` char (`startupConfig.ts:63`) | Length `>= 8` jika diisi di prod | **SECRET** | Aktif | Tidak | Hanya `.env.example` |
| 10 | `KSB_ADMIN_BOOTSTRAP_TOKEN` | `server/auth.ts:163,175,397`; `startupConfig.ts:75` | Runtime Server | Wajib di Prod jika belum ada passcode/hash | Mengamankan `/api/admin/auth/setup` pertama kali; Prod min `16` char; **TIDAK di `sanitizer.ts`** | Length `>= 16` | **SECRET** | Aktif | Tidak | Ya (`cloudrun.service.yaml` Secret Manager) |
| 11 | `KSB_BACKUP_ENCRYPTION_KEY` | `backup.ts:87,105`; `auth.ts:176`; `startupConfig.ts:47`; `sanitizer.ts:100,133`; `server.ts:762` | Runtime Server | Opsional (Dev & Prod saat ini) | Jika kosong: menulis `.json` **plaintext** meski Prod (`server.ts:762-766`); jika diisi: AES-256-GCM + `>= 16` char (`startupConfig.ts:48`) | Length `>= 16` hanya jika non-kosong | **SECRET** | Aktif | Tidak | Ya (`cloudrun.service.yaml` Secret Manager) |
| 12 | `KSB_WEBHOOK_SECRET` | `server.ts:1435,3165`; `auth.ts:177`; `startupConfig.ts:54`; `sanitizer.ts:101,134` | Runtime Server | Opsional | Kosong -> webhook endpoint menolak secret; jika diisi di Prod min `16` char (`startupConfig.ts:55`) | Length `>= 16` jika diisi di prod; `timingSafeEqual` SHA-256 | **SECRET** | Aktif | Tidak (hanya boolean flag status) | Ya (`cloudrun.service.yaml` Secret Manager) |
| 13 | `KSB_ENABLE_PHASE4_MIGRATIONS` | `server/db/database.ts:810`; guard `migrationEngine.ts:37` | Runtime Server | Opsional | Default `0`; `=== '1'` menjalankan `009`–`014` (kecuali di `3000/`); nilai `'true'` diabaikan | Strict `=== '1'` (selainnya false) | Public | Aktif | Tidak | Ya (`cloudrun.service.yaml:39`) |
| 14 | `KSB_STORAGE_PROVIDER` | `server/storage/storageProvider.ts:564-570` | Runtime Server | Opsional | Default `"local"`; `"gcs"` selalu throw `CloudStorageUnconfiguredError`; unknown -> silent `"local"` | Tidak ada validasi allowlist | Public | Aktif (`local`) / Blocked (`gcs`) | Tidak | Ya (`cloudrun.service.yaml:41`) |
| 15 | `KSB_GCS_MEDIA_BUCKET` | `server/storage/storageProvider.ts:360` | Runtime Server | Opsional (`gcs` blocked) | Default `""`; adapter GCS fail-closed di Phase 3/4 stub | `.trim()` saja | Public | **Infrastructure-Dependent / Blocked** | Tidak | Hanya docs/runbook & `.env.example` |
| 16 | `KSB_GCS_CREDENTIALS_JSON` | `server/storage/storageProvider.ts:363` | Runtime Server | Opsional (`gcs` blocked) | Default `""`; **TIDAK di `.env.example` & TIDAK di `sanitizer.ts`**; mengecek truthiness JSON/token | Boolean non-empty check | **SECRET** | **Infrastructure-Dependent / Blocked** | Tidak | Tidak (belum tercantum di `.env.example`) |
| 17 | `KSB_OFFSITE_BACKUP_BUCKET` | `server/db/backup.ts:480,724` | Runtime Server | Opsional (offsite blocked) | Default `""`; `getOffSiteBackupConfigStatus()` selalu `'BLOCKED'` | `.trim()` saja | Public | **Infrastructure-Dependent / Blocked** | Tidak | Hanya `.env.example` & runbook |
| 18 | `KSB_BACKUP_KMS_KEY` | `server/db/backup.ts:481,725` | Runtime Server | Opsional (offsite blocked) | Default `""`; terikat `'BLOCKED'` dengan bucket backup | `.trim()` saja (tanpa cek pola resource KMS) | Public Resource ID | **Infrastructure-Dependent / Blocked** | Tidak | Hanya `.env.example` & runbook |
| 19 | `KSB_TRUST_PROXY` | `server/security/startupConfig.ts:9-21` | Runtime Server | Opsional | Default `1` (`false` saat `NODE_ENV=test`/`VITEST`); `cloudrun.service.yaml` set `"1"` | Parse `'false'/'0'/'off'`, `'true'`, integer string, atau raw subnet | Public | Aktif | Tidak | Ya (`Dockerfile:24`, `cloudrun.service.yaml:37`) |
| 20 | `KSB_DATA_DIR` | `server/db/database.ts:15-17` | Runtime Server | Opsional | Default `<cwd>/data`; container set `/mnt/ksb-data` | `path.resolve()`; tidak cek apakah mount persisten di Cloud Run | Public (Path) | Aktif | Hanya ke endpoint `/api/admin/backups` (admin auth) | Ya (`Dockerfile:25`, `cloudrun.service.yaml:43`) |
| 21 | `VITE_GOOGLE_OAUTH_CLIENT_ID` | `src/lib/googleAuth.ts:59` (`getOAuthClientId`) | **Build-Time (Vite)** | Opsional | Default `""` -> fallback ke `firebase-applet-config.json:9` (`oAuthClientId`) | `.trim()` | Public | Aktif | **Ya (Bundled Frontend)** | Hanya `.env.example` |
| 22 | `GOOGLE_SERVICE_ACCOUNT_JSON` | `server/integrations/googleSheetsMirror.ts:57` | Runtime Server | Opsional | Kosong -> status mirror nonaktif; mendukung JSON atau Base64 JSON; **TIDAK di `sanitizer.ts` `runtimeSecrets`** | `JSON.parse` + cek `client_email` & `private_key` | **SECRET** | Aktif | Tidak | Ya (`cloudrun.service.yaml:71`) |
| 23 | `DATABASE_URL` | **Tidak dibaca** di kode TS mana pun (`grep` nol hasil di `server/`) | None (Future PG) | Dormant saat ini | Runtime 100% `node:sqlite`; **TIDAK di `sanitizer.ts` `runtimeSecrets`**; `cloudrun.service.yaml` mereferensikan secret yg belum ada | Tidak ada | **SECRET** | **Dormant / Infrastructure-Dependent** | Tidak | Ya (`cloudrun.service.yaml:76`) |
| 24 | `BETTER_AUTH_SECRET` | `server.ts:231`; `server/auth/betterAuth.ts:58,105` | Runtime Server | Opsional (Dev) / **Wajib Prod kecuali fallback** | Prod `<32` crash; jika kosong fallback HMAC `KSB_SESSION_SECRET`; Dev: ephemeral random bytes; **TIDAK di `sanitizer.ts` & `cloudrun.service.yaml`** | Length `>= 32` di prod; mencampur secret session bila kosong | **SECRET** | Aktif (Stage B `/api/auth/*`) | Tidak | Hanya `.github/workflows/docker-ci.yml` & `.env.example` |
| 25 | `BETTER_AUTH_TRUSTED_ORIGINS` | `server/auth/betterAuth.ts:155-184` | Runtime Server | Opsional | Comma-separated; token invalid diam-diam diabaikan; wildcard diizinkan bila ditulis; `VITEST=true` bypass menambah `localhost:*` di prod; **TIDAK di `cloudrun.service.yaml`** | `normalizeOrigin()` (silent drop, no fail-closed) | Public | Aktif (Stage B `/api/auth/*`) | Tidak | Tidak (belum ada di `cloudrun.service.yaml`) |
| 26 | `BETTER_AUTH_URL` | `server.ts:233`; `server/auth/betterAuth.ts:118-146` | Runtime Server | Opsional (Dev) / Kritis Prod | Jika kosong di Prod -> tidak error & jatuh ke `PUBLIC_APP_URL` atau `http://localhost:8080`; juga meloloskan `http://localhost` saat `isProd=true`; **TIDAK di `cloudrun.service.yaml`** | `new URL` + `https:` (kecuali localhost/127.0.0.1) | Public | Aktif (Stage B `/api/auth/*`) | Tidak | Hanya `docker-ci.yml:71` & `.env.example` |
| 27 | `BETTER_AUTH_RP_ID` | `server/auth/betterAuth.ts:187-194` | Runtime Server | Opsional | Default `new URL(baseURL).hostname || 'localhost'`; `.trim()` langsung tanpa validasi scheme/port/path/PSL; **TIDAK di `cloudrun.service.yaml`** | **Tidak ada validasi** | Public | Aktif (Stage B Passkey) | Tidak | Tidak (belum ada di `cloudrun.service.yaml`) |
| 28 | `GOOGLE_APPLICATION_CREDENTIALS` | `server/storage/storageProvider.ts:363` | Runtime Server (ADC Path / Stub) | Opsional (`gcs` blocked) | Default `""`; dipakai `GoogleCloudStorageProvider` sbg truthiness; tidak masuk `.env.example` | Boolean non-empty check | Public Path / Credential Pointer | **Infrastructure-Dependent / Blocked** | Tidak | Tidak |
| 29 | `GEMINI_API_KEY` | `server/sentinel/aiDiagnosisEngine.ts:59,367`; `sanitizer.ts:102,135` | Runtime Server | Opsional | Hanya dipanggil saat `ReportIncidentInput.useGemini = true` (default express error handler sets `useGemini: false`); **TIDAK di `.env.example`** | Boolean non-empty check | **SECRET** | Aktif (On-Demand Sentinel AI) | Tidak | Tidak |

### Bagian 2: 16 Variabel Tambahan Hasil Penemuan Source Code

| # | Variable | Consumer Aktual (File:Baris) | Klasifikasi | Catatan Temuan |
| :--- | :--- | :--- | :--- | :--- |
| 30 | `KSB_SHEETS_SPREADSHEET_ID` | `server/integrations/googleSheetsMirror.ts:85` | Public Config (Resource ID) | Aktif; tercantum di `.env.example:51` & `cloudrun.service.yaml:47`. |
| 31 | `KSB_SHEETS_TAB_NAME` | `server/integrations/googleSheetsMirror.ts:89` | Public Config | Aktif (default `'Orders'`); tercantum di `.env.example:52` & `cloudrun.service.yaml:49`. |
| 32 | `KSB_EMBED_ALLOWED_ORIGINS` | `server/db/repository.ts:630` | Public Config | Aktif; tercantum di `.env.example:46` & editable di Settings. |
| 33 | `KSB_REQUIRE_BOOTSTRAP_TOKEN` | `server/auth.ts:162` | Public Policy Flag | Aktif (`=== 'true'`); mewajibkan bootstrap token meski non-prod. Tidak di `.env.example`. |
| 34 | `KSB_USE_AI_STUDIO_ORIGIN` | `server/auth/betterAuth.ts:142` | Public Dev Flag | Aktif hanya `!isProd` (`=== '1'`); mengandung URL dev hardcoded. Tidak di `.env.example`. |
| 35 | `KSB_DISABLE_AUTOSTART` | `server.ts:3854` | Test/CLI Flag | Mencegah `startServer()` auto-listen saat `=== '1'`. |
| 36 | `VITEST` | `server.ts:3854`, `logger.ts:56`, `startupConfig.ts:17`, `betterAuth.ts:170` | Test Runner Flag | Memengaruhi trustProxy, info logging, dan wildcard trustedOrigins di `betterAuth.ts:170` meski `isProd=true`. |
| 37 | `DISABLE_HMR` | `server.ts:3761`, `vite.config.ts:48,50` | Dev Server Flag | Mematikan Vite HMR & file watcher (`=== 'true'`). |
| 38 | `KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED` | `server/sentinel/notificationService.ts:68` | Public Policy Flag | Default off; gate eksplisit (`=== '1'`) untuk alert eksternal Sentinel. Tidak di `.env.example`. |
| 39 | `KSB_SENTINEL_TELEGRAM_BOT_TOKEN` | `server/sentinel/notificationService.ts:77` | **SECRET** | Token bot Telegram Sentinel. **Tidak di `.env.example` dan TIDAK ada di `sanitizer.ts`!** |
| 40 | `KSB_SENTINEL_TELEGRAM_CHAT_ID` | `server/sentinel/notificationService.ts:78` | Public/Internal Config | Chat ID target alert Sentinel. Tidak di `.env.example`. |
| 41 | `KSB_SENTINEL_WEBHOOK_URL` | `server/sentinel/notificationService.ts:114` | **SENSITIVE URL/SECRET** | Dapat memuat token webhook/SSRF target tanpa allowlist URL. **Tidak di `.env.example` / `sanitizer.ts`.** |
| 42 | `KSB_SENTINEL_EMAIL_RELAY_URL` | `server/sentinel/notificationService.ts:137` | Internal Config / Endpoint | URL relay email Sentinel (tidak divalidasi scheme). Tidak di `.env.example`. |
| 43 | `KSB_SENTINEL_KILL_SWITCH` | `server/sentinel/policyEngine.ts:141` | Operational Safety Flag | Memaksa kill switch Sentinel aktif (`=== '1'`). |
| 44 | `KSB_SENTINEL_AI_MAX_CALLS_PER_HOUR` | `server/sentinel/aiDiagnosisEngine.ts:42` | Public Tuning Config | Batas panggilan AI per jam (default `20`). |
| 45 | `KSB_SENTINEL_AI_DAILY_CALL_BUDGET` | `server/sentinel/aiDiagnosisEngine.ts:43` | Public Tuning Config | Anggaran panggilan AI harian (default `100`). |

---

## 5. Perbedaan Antara Dokumen Audit Sebelumnya vs Kode Aktual

Verifikasi kode aktual mengonfirmasi beberapa kontradiksi atau celah signifikan dibandingkan klaim pada dokumen sebelumnya:

1. **Klaim "Tidak ada fallback secret lemah di production" (`ENVIRONMENT_SECURITY_AUDIT.md` #3) vs Pemisahan Secret & Backup Key**:
   - `ENVIRONMENT_SECURITY_AUDIT.md` menyatakan fallback prod kuat, namun:
     - `server/auth/betterAuth.ts:68-74` **secara diam-diam menurunkan** secret Better Auth dari `KSB_SESSION_SECRET` (`HMAC-SHA256`) apabila `BETTER_AUTH_SECRET` kosong. Kedua domain kriptografi (legacy tech-token AES vs Better Auth cookie/TOTP encryption) belum dipisahkan secara tegas.
     - `server/security/startupConfig.ts:47-52` **mengizinkan `KSB_BACKUP_ENCRYPTION_KEY` kosong (`""`) di `NODE_ENV=production`**, yang menyebabkan `runDailyBackupIfNeeded()` menulis backup harian **plaintext `.json`** berisi PII pelanggan (`server.ts:762-766`, `backup.ts:291-312`).
2. **Klaim "Log JSON redaksi token/secret" (`CLOUD_SQL_GCS_SETUP_RUNBOOK.md:30` & `ENVIRONMENT_SECURITY_AUDIT.md` §2) vs Kode Aktual `logger.ts` & `sanitizer.ts`**:
   - **Celah `backupCodes` di `logger.ts:20-21`**: `SENSITIVE_KEY_PATTERN` (`/(passcode|password|token|secret|authorization|cookie|private_key|service_account|credential)/i`) **TIDAK menyensor** key bernama **`backupCodes`**, `backup_codes`, `recoveryCode`, `totp`, `otp`, atau `databaseUrl`! Terlihat langsung di `phase5xStageBAuthFoundation.test.ts:726` bahwa `backupCodes: 'unused'` ikut lolos dalam `redactSensitive()` tanpa dicek oleh assertion test!
   - **Celah `KSB_REQUEST_LOG_LEVEL="silent"` (`logger.ts:52-53`)**: Walaupun namanya `KSB_REQUEST_LOG_LEVEL`, ketika diset `"silent"` ia mematikan **seluruh** pemanggilan `logEvent()`, termasuk `sentinel_security_alert`, `better_auth_session_blocked`, `better_auth_api_error`, `backup_encryption_unconfigured`, dan `unhandled_express_error`.
   - **Celah `Error` & String Value di `redactSensitive()` (`logger.ts:23-45`)**: `Object.entries(err)` mengembalikan `[]` pada instance `Error` (non-enumerable `message`/`stack`), dan string non-key tidak disanitasi oleh `sanitizeTelemetryString()` kecuali lewat `sentinel/securityDetector.ts` / `error` handler Express.
   - **Daftar `runtimeSecrets` (`sanitizer.ts:97-105, 130-138`)**: Hanya menyertakan 5 variabel (`KSB_SESSION_SECRET`, `KSB_ADMIN_PASSCODE`, `KSB_BACKUP_ENCRYPTION_KEY`, `KSB_WEBHOOK_SECRET`, `GEMINI_API_KEY`); belum mencakup `BETTER_AUTH_SECRET`, `KSB_ADMIN_BOOTSTRAP_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON` (beserta `private_key` hasil decode), `KSB_GCS_CREDENTIALS_JSON`, `DATABASE_URL`, `KSB_SENTINEL_TELEGRAM_BOT_TOKEN`, `KSB_SENTINEL_WEBHOOK_URL`.
3. **Klaim Stage B "Siap" untuk `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, dan `BETTER_AUTH_RP_ID` (`ENVIRONMENT_SECURITY_AUDIT.md` §5.A #8)**:
   - Faktanya validasi pada `betterAuth.ts` **belum memenuhi kriteria keamanan production**:
     - `validateBetterAuthSecurityConfig()` melewatkan cek ketika `BETTER_AUTH_URL` kosong (jatuh diam-diam ke `PUBLIC_APP_URL` atau `http://localhost:8080` di production!) dan masih meloloskan `http://localhost` / `http://127.0.0.1` saat `isProd === true`.
     - `resolveBetterAuthTrustedOrigins()` diam-diam mengabaikan URL rusak (`normalizeOrigin` null), mengizinkan wildcard `*` bila dikonfigurasi di prod, serta `if (!isProd || process.env.VITEST === 'true')` (`betterAuth.ts:170`) tetap membuka origin wildcard `http://localhost:*` saat Vitest menguji mode `isProd: true`.
     - `resolvePasskeyRpId()` tidak memvalidasi hostname, port, protokol, karakter, Public Suffix List (`run.app`), ataupun kesesuaian dengan `BETTER_AUTH_URL`.
4. **Ketidaksinkronan `deploy/cloudrun.service.yaml` & `dotenv` (`ENVIRONMENT_CONFIGURATION_MATRIX.md` & `package.json`)**:
   - `deploy/cloudrun.service.yaml` menyetel `KSB_STORAGE_PROVIDER="local"` dan `KSB_DATA_DIR="/mnt/ksb-data"` **tanpa deklarasi `volumes` / `volumeMounts`** (risiko kehilangan data SQLite & media saat container restart di Cloud Run), serta mewajibkan Secret Manager `ksb-cloudsql-database-url` padahal runtime masih 100% SQLite, sekaligus tidak mencantumkan variabel wajib `BETTER_AUTH_*`.
   - `dotenv` terdaftar di `package.json:24` (`"dotenv": "^17.2.3"`), namun tidak pernah di-import di `server.ts` ataupun skrip aplikasi mana pun.
   - Dokumen audit & kode lama menyebut `server/server.ts` (di prompt), sementara file nyata adalah root `server.ts`.

---

## 6. Klasifikasi Temuan Berdasarkan Tingkat Keparahan (Severity)

### CRITICAL
- **C-01: Backup Harian & Ekspor Produksi Diizinkan Plaintext jika `KSB_BACKUP_ENCRYPTION_KEY` Kosong**  
  - *Lokasi:* `server/security/startupConfig.ts:47-52`, `server/db/backup.ts:291-312`, `server.ts:762-766, 3267-3290`  
  - *Dampak:* Saat `NODE_ENV=production` dan `KSB_BACKUP_ENCRYPTION_KEY` kosong, scheduler otomatis menulis `.json` plaintext berisi seluruh PII pelanggan & tarif, dan admin dapat mengekspor plaintext via `/api/admin/backup/export`. Selain itu `createPreRestoreSnapshot()` menyimpan `.sqlite` mentah (0o600, tidak terenkripsi payload).
- **C-02: Secret `BETTER_AUTH_URL` Kosong atau `http://localhost` Diloloskan di Production + `PUBLIC_APP_URL` Drift**  
  - *Lokasi:* `server/auth/betterAuth.ts:118-147`  
  - *Dampak:* Di `NODE_ENV=production`, `BETTER_AUTH_URL=""` tidak ditolak saat startup sehingga jatuh ke `PUBLIC_APP_URL` (variabel tak terdokumentasi) atau `http://localhost:8080`, merusak validasi origin CSRF, cookie/URL auth, dan menurunkan Passkey `rpID` ke `localhost`. Validator juga membolehkan `http://localhost` di mode produksi.

### HIGH
- **H-01: Pemisahan Kriptografi `BETTER_AUTH_SECRET` dan `KSB_SESSION_SECRET` Belum Ditegakkan**  
  - *Lokasi:* `server/auth/betterAuth.ts:68-74, 105-116`  
  - *Dampak:* Jika `BETTER_AUTH_SECRET` kosong di production, kode diam-diam menurunkan secret Better Auth dari `KSB_SESSION_SECRET`. Rotasi satu kunci tanpa sadar merusak enkripsi TOTP (`ba_two_factor.secret`) atau token sesi domain lain.
- **H-02: `redactSensitive()` Tidak Menyensor `backupCodes` / TOTP / Recovery Code & Query/Header Secrets**  
  - *Lokasi:* `server/security/logger.ts:20-45`, `server/sentinel/sanitizer.ts:40-44, 97-144`  
  - *Dampak:* Properti objek bernama `backupCodes`, `recoveryCodes`, `totpUri`, `totpSecret`, `otp`, atau nilai `Authorization: Basic ...` / query `?token=` / secret runtime tambahan (`BETTER_AUTH_SECRET`, `KSB_ADMIN_BOOTSTRAP_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `KSB_GCS_CREDENTIALS_JSON`, `DATABASE_URL`, `KSB_SENTINEL_TELEGRAM_BOT_TOKEN`, `KSB_SENTINEL_WEBHOOK_URL`) berisiko lolos dari redaksi di log JSON atau Sentinel.
- **H-03: `KSB_REQUEST_LOG_LEVEL="silent"` Mematikan Log Security Alert & Error Kritis**  
  - *Lokasi:* `server/security/logger.ts:47-57`  
  - *Dampak:* Menyetel `KSB_REQUEST_LOG_LEVEL="silent"` dengan niat menonaktifkan log akses HTTP ikut membungkam event `sentinel_security_alert`, `better_auth_session_blocked`, `better_auth_api_error`, `backup_encryption_unconfigured`, dan `unhandled_express_error`.
- **H-04: `BETTER_AUTH_RP_ID` Tanpa Validasi Hostname/PSL & Kesesuaian Origin**  
  - *Lokasi:* `server/auth/betterAuth.ts:186-194`  
  - *Dampak:* Input `https://...`, port `:8080`, path, domain Public Suffix (`run.app`), atau hostname di luar hierarki domain `BETTER_AUTH_URL` diterima tanpa error saat boot sehingga WebAuthn Passkey gagal saat runtime.
- **H-05: Ketidakkonsistenan Arsitektur `deploy/cloudrun.service.yaml` (Ephemeral `/mnt/ksb-data` + Secret Missing)**  
  - *Lokasi:* `deploy/cloudrun.service.yaml:17, 41-44, 51-80`  
  - *Dampak:* Menggunakan `KSB_STORAGE_PROVIDER="local"` dan SQLite di `/mnt/ksb-data` tanpa persistent volume mount akan kehilangan data pada rotasi/restart container Cloud Run, dan referensi `DATABASE_URL` (`ksb-cloudsql-database-url`) belum aktif di kode runtime.

### MEDIUM
- **M-01: `BETTER_AUTH_TRUSTED_ORIGINS` Silent-Drop, Mengizinkan Wildcard di Prod & `VITEST=true` Bypass**  
  - *Lokasi:* `server/auth/betterAuth.ts:155-175`  
  - *Dampak:* Origin rusak dibuang diam-diam tanpa fail-fast di staging/prod; wildcard `*` dalam input user diterima di production; serta flag `VITEST === 'true'` menginjeksi `http://localhost:*` ke `trustedOrigins` meski `isProd === true`.
- **M-02: `KSB_REQUEST_LOG_LEVEL` & `KSB_STORAGE_PROVIDER` Silent Fallback pada Nilai Tak Dikenal**  
  - *Lokasi:* `server/security/logger.ts:52-56`, `server/storage/storageProvider.ts:564-570`  
  - *Dampak:* Typo seperti `KSB_STORAGE_PROVIDER="gcs-prod"` atau `KSB_REQUEST_LOG_LEVEL="debug"` diam-diam fallback ke `'local'` dan `'info'` tanpa peringatan atau penolakan eksplisit.
- **M-03: `GoogleCloudStorageProvider` Mengabaikan Cloud Run Workload Identity / ADC Tanpa Env Key**  
  - *Lokasi:* `server/storage/storageProvider.ts:362-375`  
  - *Dampak:* Pemeriksaan `hasCredentials` hanya melihat `KSB_GCS_CREDENTIALS_JSON` atau `GOOGLE_APPLICATION_CREDENTIALS`, padahal di Cloud Run autentikasi yang direkomendasikan memakai attached service account + ADC (tanpa long-lived JSON key).
- **M-04: Prosedur Rotasi `BETTER_AUTH_SECRET` & Dampak `ba_two_factor.secret` Belum Didokumentasikan / Diuji**  
  - *Lokasi:* `server/auth/betterAuth.ts:54-96, 408-420`  
  - *Dampak:* Better Auth mengenkripsi rahasia TOTP dengan secret aktif; rotasi mendadak tanpa versioning/re-encrypt atau prosedur pemulihan admin terkelola mengunci admin dari verifikasi 2FA.

### LOW / INFO
- **L-01: `dotenv` Terdaftar di `package.json:24` Namun Tidak Pernah Di-load**  
  - Server Node tidak membaca `.env` otomatis; env lokal harus di-export di shell atau via `--env-file`.
- **L-02: Variabel `APP_URL` di `.env.example` Bersifat Yatiman (Dead Variable)**  
  - Tidak ada satu pun referensi di kode server maupun client.
- **L-03: Variabel Sentinel Eksternal & Pembatas AI Belum Tercantum di `.env.example`**  
  - `KSB_SENTINEL_*` (6 variabel) dan `GEMINI_API_KEY` belum terdokumentasi di `.env.example`.

---

## 7. Dampak Terhadap Tes Eksisting (Sebelum Implementasi Phase B–D)

Pemeriksaan suite tes eksisting menemukan **beberapa tes menguji mode `isProd: true` / `NODE_ENV=production` tanpa mengisi `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, dan/atau `KSB_BACKUP_ENCRYPTION_KEY`**:
- `tests/integration/productionBuildSmoke.test.ts:93-101` (spawns `node dist-server/server.mjs` dengan `NODE_ENV=production` pada `127.0.0.1`, hanya menyetel `KSB_SESSION_SECRET` & `KSB_ADMIN_PASSCODE`).
- `tests/integration/gracefulShutdown.test.ts:75-80` (perlu diverifikasi pada Phase B sebelum perubahan).
- `tests/integration/phase5xStageBAuthFoundation.test.ts:607-611, 665-670, 762-765` (`createApp({ isProd: true })` diuji dengan `KSB_SESSION_SECRET` tanpa `BETTER_AUTH_SECRET`, dan sebagian tanpa `BETTER_AUTH_URL` & `KSB_BACKUP_ENCRYPTION_KEY`).
- `tests/integration/adminBootstrap.test.ts` & `tests/integration/phase4BackupEndpoints.test.ts` (`createApp({ isProd: true })` tanpa `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`).
- `tests/integration/rateLimitBypass.test.ts`, `bookingValidationAndState.test.ts`, `operationalPolicies.test.ts`, `securityHardening2B.test.ts`, `techTokens.test.ts`, `phase4LedgerAndInvoice.test.ts`, `phase4RbacAuth.test.ts`, `phase4MediaUpload.test.ts` (seluruhnya memanggil `createApp({ isProd: true })` dengan `KSB_SESSION_SECRET` saja!).

> **Stop Gate Sebelum Implementasi:** Karena mengubah `assertProductionSecurityConfig()` dan `validateBetterAuthSecurityConfig()` agar mewajibkan `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (`https://`), dan `KSB_BACKUP_ENCRYPTION_KEY` di `NODE_ENV=production` merupakan **potentially breaking behavior change** bagi local `productionBuildSmoke.test.ts`, Docker CI smoke test (`docker-ci.yml`), dan 12+ file test integrasi yang memanggil `createApp({ isProd: true })`, rincian perubahan yang diusulkan, risiko, rollback, dan penyesuaian test terkait wajib dipaparkan pada **Phase B** sebelum memodifikasi kode sumber.

---

<a id="doc-53-docs-phase-5x-environment-remediation-phase-b-remediation-report-md"></a>
### [53] docs/phase-5x/environment-remediation/PHASE_B_REMEDIATION_REPORT.md

**Original Path:** `docs/phase-5x/environment-remediation/PHASE_B_REMEDIATION_REPORT.md`

# Phase B Remediation Report — Secret Management and Startup Validation

**Project**: KITA SIAP BANTU (KSB)  
**Phase / Checkpoint**: Checkpoint 1 — Phase B (Secret Management & Validation)  
**Execution Mode**: Controlled Remediation (STOP gate after Checkpoint 1 for review)  
**Preview Database**: `/app/applet/3000/ksb_ops.sqlite` (read-only preserved; zero modifications)

---

## 1. Summary of Changes & Security Findings Addressed

Phase B enforces strict fail-closed startup configuration, cryptographic secret isolation between Better Auth and legacy session encryption, canonical URL resolution, trusted-origin enforcement without test bypasses, WebAuthn RP ID hardening, and strict enum validation.

### 1.1 Findings & Approval Conditions Addressed

1. **Condition #2 / Finding H-01 — Independent `BETTER_AUTH_SECRET` Separation**
   - Removed the `HMAC-SHA256(KSB_SESSION_SECRET, 'ksb-better-auth-secret-v1')` fallback in `server/auth/betterAuth.ts`.
   - `BETTER_AUTH_SECRET` (`>= 32` chars) is now independently required when `isProd === true` and is explicitly rejected if identical to `KSB_SESSION_SECRET`.
   - Pre-change read-only verification confirmed `0` `ba_two_factor` rows, `0` `ba_*` tables, and `0` `operator_users` rows in `/app/applet/3000/ksb_ops.sqlite` (and absence of `/app/applet/data/`), guaranteeing zero disruption or secret incompatibility for existing workspace accounts/sessions.
   - Non-production environments retain an ephemeral process-local random 32-byte secret when `BETTER_AUTH_SECRET` is omitted, completely decoupled from `KSB_SESSION_SECRET`.

2. **Finding M-01 — Secret Validation Without Secret Value Exposure**
   - Strengthened `assertProductionSecurityConfig()` in `server/security/startupConfig.ts` so `KSB_SESSION_SECRET` (`>= 32`), `KSB_ADMIN_PASSCODE` (`>= 8` when set), `KSB_ADMIN_BOOTSTRAP_TOKEN` (`>= 16` whenever set, and mandatory when uninitialized without passcode/hash), `KSB_WEBHOOK_SECRET` (`>= 16` when set), and `BETTER_AUTH_SECRET` never print secret values in error messages or logs.

3. **Findings H-02 & H-03 — Canonical `BETTER_AUTH_URL` Resolution (`PUBLIC_APP_URL` / `PUBLIC_BASE_URL` Disambiguation)**
   - Eliminated the silent `PUBLIC_APP_URL` fallback in `resolveBetterAuthBaseUrl()`.
   - In `isProd === true`, `BETTER_AUTH_URL` is strictly required, must parse as an origin-only `https://` URL (no userinfo, path, query, or hash), and must not target `localhost`, loopback (`127.0.0.1`, `::1`, `0.0.0.0`), private/link-local IPs (RFC1918 / `169.254.0.0/16` / `fc00::/7` / `fe80::/10`), `.local`, `.internal`, `.localhost`, or raw IP literals.
   - If deprecated `PUBLIC_APP_URL` is set in production without `BETTER_AUTH_URL`, startup fails closed with an explicit migration error; in non-production it emits a one-time warning and does not fall back to it.
   - `PUBLIC_BASE_URL` remains strictly scoped to customer booking, tracking, and embed links (`server/db/repository.ts`).

4. **Findings C-01 & M-02 — Strict `BETTER_AUTH_TRUSTED_ORIGINS` Parsing & Removal of `VITEST` Production Bypass**
   - Removed the `|| process.env.VITEST === 'true'` condition that injected `http://localhost:*` and `http://127.0.0.1:*` into production `trustedOrigins`.
   - `resolveBetterAuthTrustedOrigins()` now rejects empty comma-separated entries, wildcards (`*`), malformed URLs, credentials, non-root paths, queries/fragments, and (when `isProd === true`) non-HTTPS or local/private/IP origins.
   - Non-production retains `http://localhost:3000`, `http://127.0.0.1:3000`, localhost wildcards, and AI Studio preview origins cleanly.

5. **Finding M-03 — Strict `BETTER_AUTH_RP_ID`, Public Suffix List (PSL) & Origin Consistency Validation**
   - Implemented `validatePasskeyRpIdCandidate()` in `server/auth/betterAuth.ts`:
     - Enforces RFC 1123 hostname-only format (rejects schemes, ports, paths, `@`, wildcards `*`, whitespace, and IP literals).
     - Rejects single-label / local / internal hostnames in production and blocks multi-label public suffixes including Indonesian SLDs (`co.id`, `or.id`, `web.id`, `my.id`, `go.id`, `ac.id`, `sch.id`, `net.id`, etc.) and Cloud Run shared regional suffixes (`run.app`, `a.run.app`, `<region>.run.app`), while permitting exact full Cloud Run service hostnames (e.g., `<svc>.<region>.run.app`) or custom registrable domains.
     - Enforces WebAuthn origin compatibility (`originHost === rpId || originHost.endsWith('.' + rpId)`) against `BETTER_AUTH_URL` and all trusted origins.

6. **Findings H-04 & H-05 — Strict Enum Validation (`KSB_REQUEST_LOG_LEVEL`, `KSB_STORAGE_PROVIDER`)**
   - Added `resolveRequestLogLevelConfig()`, `resolveStorageProviderMode()`, and `validateStartupEnumConfig()` in `server/security/startupConfig.ts`.
   - Wired into `createApp()` (`server.ts`), `logEvent()` (`server/security/logger.ts`), and `resolveActiveStorageProvider()` (`server/storage/storageProvider.ts`):
     - `KSB_REQUEST_LOG_LEVEL`: `info | warn | error | silent`
     - `KSB_STORAGE_PROVIDER`: `local | gcs`
   - Unknown values fail fast in production (`isProd === true`) and emit a single visible `console.warn` before defaulting cleanly (`info` / `local`) in non-production.

---

## 2. Files Modified & Created

### Runtime / Backend Source Files
- `/server/security/startupConfig.ts`
- `/server/auth/betterAuth.ts`
- `/server/security/logger.ts`
- `/server/storage/storageProvider.ts`
- `/server.ts`

### Test Files Added / Updated (Condition #1 Compliance)
All tests calling `createApp({ isProd: true })` or spawning compiled/runtime production processes were updated with explicit, synthetic, non-production credential fixtures (`BETTER_AUTH_SECRET` independent from `KSB_SESSION_SECRET`, HTTPS `BETTER_AUTH_URL`), with negative fail-closed tests retained and expanded:
- **New**: `/tests/unit/phaseBEnvValidation.test.ts` (12 unit & `createApp` validation tests covering all Phase B rules)
- **Updated**:
  - `/tests/helpers/testEnv.ts` (isolates `PORT`, `PUBLIC_APP_URL`, `KSB_REQUEST_LOG_LEVEL`, `KSB_STORAGE_PROVIDER`, and `BETTER_AUTH_*` across tests and resets config warning caches)
  - `/tests/integration/adminBootstrap.test.ts`
  - `/tests/integration/productionBuildSmoke.test.ts`
  - `/tests/integration/gracefulShutdown.test.ts`
  - `/tests/integration/phase5xStageBAuthFoundation.test.ts`
  - `/tests/integration/phase4BackupEndpoints.test.ts`
  - `/tests/integration/phase4LedgerAndInvoice.test.ts`
  - `/tests/integration/phase4RbacAuth.test.ts`
  - `/tests/integration/phase4MediaUpload.test.ts`
  - `/tests/integration/bookingValidationAndState.test.ts`
  - `/tests/integration/operationalPolicies.test.ts`
  - `/tests/integration/securityHardening2B.test.ts`
  - `/tests/integration/techTokens.test.ts`
  - `/tests/integration/rateLimitBypass.test.ts`
  - `/tests/db/adisBusinessIntelligence.test.ts`
  - `/tests/db/backupAndSheetsImport.test.ts`
  - `/tests/db/immutabilityAndBackupSecurity.test.ts`
  - `/tests/sentinel/ksbSentinel.test.ts`

---

## 3. Verification Commands & Exact Results

| Check | Command | Outcome | Notes |
|---|---|---|---|
| Typecheck / Lint | `npx tsc --noEmit` / `lint_applet` | **PASS** (0 errors) | Clean TypeScript types across frontend + server + tests |
| Production Build | `npm run build` | **PASS** | Vite client built (`dist/*`); server bundle rebuilt (`dist-server/server.mjs`, `612,728` bytes) |
| Full Test Suite | `npx vitest run` | **PASS** (`28` test files, `116/116` tests passed) | Includes `phaseBEnvValidation.test.ts` (`12/12`), `phase5xStageBAuthFoundation.test.ts` (`17/17`), `productionBuildSmoke.test.ts` (`1/1`), `gracefulShutdown.test.ts` (`2/2`), `adminBootstrap.test.ts` (`3/3`), `ksbSentinel.test.ts` (`11/11`), plus all Phase 2B/3/4 tests |

---

## 4. Remaining Risks (Deferred to Subsequent Approved Checkpoints)

- **Checkpoint 2 (Phase C — Logging & Sentinel Redaction)**: `KSB_REQUEST_LOG_LEVEL=silent` currently still suppresses `logEvent` calls including security telemetry (`C-02`), and `logger.ts` / `sentinel` sanitizer pattern hardening against connection-string/Bearer/Better Auth token variants remains for Phase C.
- **Checkpoints 3–4 (Phases D & E — Backup Encryption & TOTP/Secret Rotation Design & Implementation)**: Production currently still allows running without `KSB_BACKUP_ENCRYPTION_KEY` (only logs a warning when `enableSchedulers=true`), and formal KMS / TOTP rotation design + verification awaits Checkpoint 3 design approval.
- **Checkpoint 5 (Phase F — Deployment & `.env.example` Artifacts)**: `deploy/cloudrun.service.yaml`, `.env.example`, `.github/workflows/*.yml`, and `Dockerfile` are untouched pending Checkpoint 5 review. Note also that Docker CLI is absent in this environment (`DOCKER=missing`).

---

## 5. Rollback Procedure (Phase B Only)

If Checkpoint 1 changes need to be reverted independently:
1. Restore pre-Phase B revisions of:
   - `server/security/startupConfig.ts`
   - `server/auth/betterAuth.ts`
   - `server/security/logger.ts`
   - `server/storage/storageProvider.ts`
   - `server.ts`
   - The modified test files in `tests/` (and remove `tests/unit/phaseBEnvValidation.test.ts`).
2. Rebuild `dist-server/server.mjs` via `npm run build`.
3. Re-run `npx vitest run` to confirm baseline suite passes.
4. No database schema or data migrations were applied in Phase B, so **no database rollback is required**.

---

## 6. Preview Database Preservation Proof

Read-only verification of `/app/applet/3000/ksb_ops.sqlite` executed after `npm run build` and `npx vitest run`:
- **File size**: `4096` bytes (unchanged vs Phase A baseline)
- **Modification time (`mtime`)**: `2026-12-09T01:58:59.323Z` (unchanged vs Phase A baseline)
- **WAL size**: `531512` bytes (unchanged vs Phase A baseline)
- **`PRAGMA integrity_check;`**: `ok`
- **Table count**: `13` (unchanged; `ba_*` tables: `[]`; `operator_users`: `0`)
- **`maxSchemaVersion`**: `008_audit_immutability_and_order_guards` (unchanged)
- **Row counts**: `service_orders = 0`, `service_categories = 13` (unchanged)

---

<a id="doc-54-docs-phase-5x-environment-remediation-phase-b-source-change-inventory-md"></a>
### [54] docs/phase-5x/environment-remediation/PHASE_B_SOURCE_CHANGE_INVENTORY.md

**Original Path:** `docs/phase-5x/environment-remediation/PHASE_B_SOURCE_CHANGE_INVENTORY.md`

# Phase B Source-Level Change Inventory

**Project**: KITA SIAP BANTU (KSB)  
**Checkpoint**: Checkpoint 1 (Phase B — Secret Management & Startup Validation)  
**Status**: Provisionally Approved (preserved intact prior to Phase C modifications)

---

## 1. Runtime & Backend Source Modifications

| File | Symbols Modified / Added | Source-Level Behavioral Change |
|---|---|---|
| `server/security/startupConfig.ts` | `ALLOWED_REQUEST_LOG_LEVELS`, `ALLOWED_STORAGE_PROVIDERS`, `resetStartupConfigWarningsForTest`, `resolveRequestLogLevelConfig`, `resolveStorageProviderMode`, `validateStartupEnumConfig`, `assertProductionSecurityConfig` | Added strict allowlist validation for `KSB_REQUEST_LOG_LEVEL` (`info`, `warn`, `error`, `silent`) and `KSB_STORAGE_PROVIDER` (`local`, `gcs`) with fail-fast throws in production and one-time `console.warn` fallbacks in non-production. Tightened `KSB_ADMIN_BOOTSTRAP_TOKEN` so any non-empty token `< 16` chars fails in production regardless of passcode/hash state. |
| `server/auth/betterAuth.ts` | `PUBLIC_SUFFIX_DISALLOWLIST`, `isPrivateOrLocalHostname`, `parseStrictOriginUrl`, `isPublicSuffixHostname`, `isOriginHostCompatibleWithRpId`, `validatePasskeyRpIdCandidate`, `resolveBetterAuthSecret`, `resolveBetterAuthBaseUrl`, `resolveBetterAuthTrustedOrigins`, `resolveBetterAuthExactOrigins`, `resolvePasskeyRpId`, `validateBetterAuthSecurityConfig`, `createBetterAuthConfig` | Removed `KSB_SESSION_SECRET` HMAC derivation fallback; enforced independent `BETTER_AUTH_SECRET >= 32` chars and distinctness from `KSB_SESSION_SECRET` in production. Removed silent `PUBLIC_APP_URL` fallback; required origin-only HTTPS `BETTER_AUTH_URL` in production rejecting local/private/loopback/IP/userinfo/path/query/fragment URLs. Removed `\|\| process.env.VITEST === 'true'` trusted-origin bypass and added strict comma-token parsing without wildcards. Added RFC 1123 hostname, PSL/Cloud Run suffix, and origin-compatibility validation for `BETTER_AUTH_RP_ID`. |
| `server/security/logger.ts` | `logEvent` | Replaced silent `.toLowerCase()` fallback on `KSB_REQUEST_LOG_LEVEL` with `resolveRequestLogLevelConfig(...)`. |
| `server/storage/storageProvider.ts` | `resolveActiveStorageProvider` | Replaced silent `.toLowerCase()` fallback on `KSB_STORAGE_PROVIDER` with `resolveStorageProviderMode(...)`. |
| `server.ts` | `createApp` | Wired `validateStartupEnumConfig(IS_PROD)` and passed `trustedOriginsRaw` and `rpId` into `validateBetterAuthSecurityConfig(...)`. |

---

## 2. Test Suite Additions & Fixture Updates

| File | Scope of Change |
|---|---|
| `tests/unit/phaseBEnvValidation.test.ts` *(new)* | 12 unit & `createApp` tests verifying secret separation, secret non-exposure in error messages, canonical `BETTER_AUTH_URL`, trusted origins & `VITEST` non-bypass, `BETTER_AUTH_RP_ID` PSL/Cloud Run/origin checks, and `KSB_REQUEST_LOG_LEVEL`/`KSB_STORAGE_PROVIDER` enum validation. |
| `tests/helpers/testEnv.ts` | Added `PORT`, `PUBLIC_APP_URL`, `KSB_REQUEST_LOG_LEVEL`, `KSB_STORAGE_PROVIDER`, and `BETTER_AUTH_*` env key isolation and reset of `resetBetterAuthDevSecretForTest()` & `resetStartupConfigWarningsForTest()`. |
| `tests/integration/adminBootstrap.test.ts` | Retained negative fail-fast tests (expanded for `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`) and added valid synthetic Better Auth env vars to positive production test. |
| `tests/integration/productionBuildSmoke.test.ts` | Cleared `BETTER_AUTH_*` in negative spawn test and provided synthetic `BETTER_AUTH_SECRET` & `BETTER_AUTH_URL` for compiled `dist-server/server.mjs` smoke test. |
| `tests/integration/gracefulShutdown.test.ts` | Provided synthetic `BETTER_AUTH_SECRET` & `BETTER_AUTH_URL` for child-process production shutdown tests. |
| `tests/integration/phase5xStageBAuthFoundation.test.ts` | Updated `isProd: true` tests (11, 12–13, 15–17) with independent `BETTER_AUTH_SECRET` and HTTPS `BETTER_AUTH_URL`, and added empty/missing `BETTER_AUTH_SECRET` negative test. |
| `tests/integration/phase4BackupEndpoints.test.ts`, `tests/integration/phase4LedgerAndInvoice.test.ts`, `tests/integration/phase4RbacAuth.test.ts`, `tests/integration/phase4MediaUpload.test.ts`, `tests/integration/bookingValidationAndState.test.ts`, `tests/integration/operationalPolicies.test.ts`, `tests/integration/securityHardening2B.test.ts`, `tests/integration/techTokens.test.ts`, `tests/integration/rateLimitBypass.test.ts`, `tests/db/adisBusinessIntelligence.test.ts`, `tests/db/backupAndSheetsImport.test.ts`, `tests/db/immutabilityAndBackupSecurity.test.ts`, `tests/sentinel/ksbSentinel.test.ts` | Added synthetic independent `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` to `beforeEach` fixtures for `createApp({ isProd: true })` tests. |

---

<a id="doc-55-docs-phase-5x-environment-remediation-phase-c-final-gap-assessment-md"></a>
### [55] docs/phase-5x/environment-remediation/PHASE_C_FINAL_GAP_ASSESSMENT.md

**Original Path:** `docs/phase-5x/environment-remediation/PHASE_C_FINAL_GAP_ASSESSMENT.md`

# Phase C Final Gap Assessment — Sentinel Persistence, Identifier Allowlists & Direct Console Logging

**Project:** KITA SIAP BANTU (KSB)  
**Gate:** Checkpoint 3 Pre-Implementation Design Review (Follow-Up to `PHASE_C_FINAL_REVIEW.md`)  
**Execution Mode:** Strictly Read-Only Audit — **Zero** source code, configuration, schema, migration, secret, or database modifications performed.

---

## 1. Executive Summary

Following Checkpoint 2 provisional acceptance (`PHASE_C_FINAL_REVIEW.md`), a deeper boundary-by-boundary inspection of `appendSentinelAuditTrail()`, every Sentinel SQLite writer, policy/job/remediation identifier validation, and all direct `console.*` / `process.std*.write` sinks across `server.ts` and `server/` identified **7 concrete defense-in-depth gaps** (`1 High`, `4 Medium`, `2 Low`) that should be resolved in Phase D alongside backup encryption and Better Auth secret rotation:

1. **HIGH — Unvalidated & Unsanitized `eventType` in `appendSentinelAuditTrail()`**: Arbitrary strings can be written directly into append-only `sentinel_audit_trail.event_type` and mirrored into `audit_events.action`.
2. **MEDIUM — Unsanitized `actionKey`, `requestedBy`, and `approvedBy` in Remediation Store + Policy Rejection Logging**: `insertRemediationAction` and `updateRemediationAction` persist raw `actionKey`, `requestedBy`, and `approvedBy` without `sanitizeTelemetryString` or strict allowlist enforcement on rejected/unknown action keys.
3. **MEDIUM — Direct `console.error(..., err)` Bypassing Redaction in `server/db/backup.ts` and `server/integrations/googleSheetsMirror.ts`**: Raw `Error` instances (including `message`, `stack`, `cause`, and non-enumerable properties) are emitted directly to `stderr`, bypassing `server/security/redaction.ts`.
4. **MEDIUM — Unsanitized `setSentinelPolicyValue()` Keys/Values/Actors**: `sentinel_policy_state` accepts arbitrary `key`, `value`, and `updatedBy` at the store boundary without allowlist or string sanitization.
5. **MEDIUM — Unsanitized & Unallowlisted `jobType` in Retry & Dead-Letter Queues (`reliability.ts`) + Raw Error Return in Recovery Drill**: `enqueueRetryJob` writes arbitrary `jobType` strings without allowlisting/sanitizing, and `runIsolatedRecoverySimulation` returns raw `err.message` in `detail`.
6. **LOW — Incomplete Actor Identifier Format Validation & Missing Store-Layer Checks on `insertIncident` / `updateIncidentFields` / `insertSecurityAlert`**: `actor` is redacted and length-capped (`120`) but not validated against canonical actor syntax; `requestId`, `approvedBy`, `sourceLayer`, and `actorIp` masking are enforced only at upstream callers rather than inside `sentinelStore.ts`.
7. **LOW — Legacy Unstructured `console.warn` Startup Messages**: Static config warnings in `startupConfig.ts:45` and `betterAuth.ts:400` emit plain text rather than structured JSON via `logEvent()`.

---

## 2. Inspection of `appendSentinelAuditTrail()` & All Callers

### 2.1 Implementation Audit (`server/sentinel/sentinelStore.ts:245-295`)

| Field | Sanitization Applied? | Allowlist / Format Check? | Persistence Sink(s) |
|---|---|---|---|
| `actor` | Yes (`sanitizeTelemetryString(params.actor, 120)` at `line 256`) | **No** (accepts empty/whitespace strings, unvalidated free text, or spoofed system labels) | `sentinel_audit_trail.actor` (`line 266`), `audit_events.actor` (`line 277`) |
| `eventType` | **No** (written completely raw at `lines 266, 276, 290`) | **No** (`sentinelTypes.ts:223` types it as bare `string`) | `sentinel_audit_trail.event_type` (`line 266`), `audit_events.action` (`line 276`) |
| `targetId` | Yes (`sanitizeTelemetryString(params.targetId, 120)` at `line 257`) | **No** (empty/whitespace allowed) | `sentinel_audit_trail.target_id` (`line 266`), `audit_events.entity_id` (`line 275`) |
| `summary` | Yes (`sanitizeTelemetryString(params.summary, 600)` at `line 258`) | N/A | `sentinel_audit_trail.summary` (`line 266`), `audit_events.summary` (`line 278`) |
| `payload` | Yes (`sanitizeEvidenceObject(params.payload ?? {})` at `line 259`) | N/A | `sentinel_audit_trail.payload_json` (`line 266`), `audit_events.payload_json` (`line 279`) |

Because both `sentinel_audit_trail` (`sentinelStore.ts:187-197`) and `audit_events` (`database.ts:534-544`) are protected by immutable `BEFORE UPDATE` / `BEFORE DELETE` SQLite triggers, **any unsanitized or forged `eventType` string written into `appendSentinelAuditTrail()` is permanently stored in append-only audit logs.**

### 2.2 Complete Inventory of Current `appendSentinelAuditTrail()` Callers

| Caller Location | `actor` Supplied | `eventType` Supplied | Dynamic? |
|---|---|---|---|
| `server/sentinel/sentinelCoordinator.ts:138-146` | `'ai_sentinel'` | `'SENTINEL_INCIDENT_DEDUPLICATED'` | Static |
| `server/sentinel/sentinelCoordinator.ts:228-238` | `'ai_sentinel'` | `'SENTINEL_INCIDENT_CREATED'` | Static |
| `server/sentinel/sentinelCoordinator.ts:350-359` | `params.adminUsername` | `'SENTINEL_INCIDENT_CLOSED'` | Static |
| `server/sentinel/remediationExecutor.ts:351-363` | `params.requestedBy` | `` `REMEDIATION_${status}` `` (`REMEDIATION_PENDING_APPROVAL` \| `REMEDIATION_DENIED`) | Constrained |
| `server/sentinel/remediationExecutor.ts:449-457` | `params.approvedBy ?? 'ai_sentinel'` | `'REMEDIATION_ROLLED_BACK'` | Static |
| `server/sentinel/remediationExecutor.ts:485-493` | `params.approvedBy ?? 'ai_sentinel'` | `'REMEDIATION_VERIFIED'` | Static |
| `server/sentinel/remediationExecutor.ts:537-545` | `params.approvedBy ?? 'ai_sentinel'` | `'REMEDIATION_FAILED_ESCALATED'` | Static |
| `server/sentinel/remediationExecutor.ts:657-665` | `params.adminUsername` | `'REMEDIATION_REJECTED_BY_ADMIN'` | Static |
| `server/sentinel/securityDetector.ts:152-164` | `'security_detector'` | `` `SECURITY_ALERT_${alert.category.toUpperCase()}` `` | Dynamic from category |
| `server/sentinel/policyEngine.ts:160-169` | `actor` | `'SENTINEL_KILL_SWITCH_ENABLED'` \| `'SENTINEL_KILL_SWITCH_DISABLED'` | Static pair |
| `server/sentinel/notificationService.ts:219-227` | `'sentinel_notifier'` | `` `NOTIFICATION_${channel.toUpperCase()}_${outcome.status}` `` | Dynamic from channel + outcome |
| `server/sentinel/reliability.ts:299-306` | `'sentinel_retry_worker'` | `'JOB_MOVED_TO_DLQ'` | Static |
| `server/sentinel/reliability.ts:354-361` | `actor` | `'DLQ_JOB_REQUEUED'` | Static |
| `server/sentinel/sentinelStore.ts:581-587` | `actor` | `'SECURITY_ALERT_ACKNOWLEDGED'` | Static |
| `server/sentinel/aiDiagnosisEngine.ts:500-511` | `'ai_diagnosis_engine'` | `'SENTINEL_AI_DIAGNOSIS_COMPLETED'` | Static |

---

## 3. Complete Sentinel Persistence Boundary Audit

Every direct `.prepare(...)` / `.exec(...)` SQLite write path across `server/sentinel/` was audited.

| Writer Function (`File:Lines`) | Target Table | Sanitized Fields | Unsanitized / Unvalidated Fields & Boundary Risk |
|---|---|---|---|
| `ensureSentinelSchema` (`sentinelStore.ts:39-202`) | DDL + triggers | N/A | Properly blocks writes to protected preview path `/3000/` (`assertDbWritableForSentinel`). |
| `setSentinelPolicyValue` (`sentinelStore.ts:230-243`) | `sentinel_policy_state` | **None** | `key`, `value`, `updatedBy` written verbatim. Today callers (`policyEngine.ts:159`, `remediationExecutor.ts:146-230`, `aiDiagnosisEngine.ts:72`) pass fixed keys (`kill_switch_active`, `safe_fallback_mode`, `actor_quarantine_enforced`, `strict_lockdown_mode`, `ai_budget_calls_<date>`), `'true'`/`'false'`/counts, and internal/admin actors—**no store-level guard prevents raw/secret inputs from future callers**. |
| `appendSentinelAuditTrail` (`sentinelStore.ts:245-295`) | `sentinel_audit_trail`, `audit_events` | `actor`, `targetId`, `summary`, `payload` | **`eventType` completely unsanitized & unallowlisted**; `actor` / `targetId` lack format/non-empty validation. |
| `insertIncident` (`sentinelStore.ts:365-413`) | `sentinel_incidents` | `affectedModule`, `errorCode`, `errorDescription`, `evidence`, `rootCause`, `businessImpact`, `aiDiagnosis`, `actionTaken` | `id`, `fingerprint`, `sourceLayer`, `requestId`, `approvedBy`, `approvedAt` written unsanitized (`requestId` relies on upstream `logger.ts:111` regex when HTTP-originated, not enforced at store layer). |
| `updateIncidentFields` (`sentinelStore.ts:415-503`) | `sentinel_incidents` | `evidence`, `rootCause`, `businessImpact`, `aiDiagnosis`, `actionTaken` | **`approvedBy` written unsanitized** (`line 498`). |
| `insertSecurityAlert` (`sentinelStore.ts:513-545`) | `sentinel_security_alerts` | `actorUsername`, `path`, `summary`, `evidence` | **`actorIp`** is masked in `securityDetector.ts:140` (`maskIpForAudit`), **not** enforced in `insertSecurityAlert`; `category` (`SentinelSecurityCategory`) has no runtime check at store layer. |
| `acknowledgeSecurityAlert` (`sentinelStore.ts:571-591`) | `sentinel_security_alerts` | Via `appendSentinelAuditTrail` (`summary`) | `alertId` passed raw; `actor` interpolated before `appendSentinelAuditTrail` sanitizes `summary`. |
| `insertRemediationAction` (`sentinelStore.ts:593-636`) | `sentinel_remediation_actions` | `beforeState`, `afterState`, `verificationDetail`, `rollbackDetail`, `errorMessage` | **`actionKey`, `requestedBy`, `approvedBy` written raw (`lines 621, 624, 625`)!** When `runRemediationPipeline` rejects an `UNKNOWN_ACTION` or `FORBIDDEN_OPERATION`, `remediationExecutor.ts:315-336` still inserts the unvalidated raw `params.actionKey` into `sentinel_remediation_actions.action_key`. |
| `updateRemediationAction` (`sentinelStore.ts:638-700`) | `sentinel_remediation_actions` | `afterState`, `verificationDetail`, `rollbackDetail`, `errorMessage` | **`approvedBy` written raw (`line 691`)**. |
| `insertNotification` (`sentinelStore.ts:748-782`) | `sentinel_notifications` | `title`, `affectedModule`, `operationalImpact`, `aiActionSummary`, `incidentLink` | `channel`, `deliveryStatus`, `severity` constrained by SQLite `CHECK` constraints (`lines 136-139`); `resolutionStatus` written raw without `sanitizeTelemetryString`. |
| `enqueueRetryJob` (`reliability.ts:172-205`) | `sentinel_retry_queue` | `payload` | **`jobType` written raw (`line 191`)** with no allowlist and no `sanitizeTelemetryString`. |
| `processRetryQueueTick` (`reliability.ts:233-321`) | `sentinel_retry_queue`, `sentinel_dead_letter_queue` | `errMsg`, `safePayload` | Copies `job.jobType` raw to DLQ (`line 292`). |
| `requeueDeadLetterJob` (`reliability.ts:323-364`) | `sentinel_dead_letter_queue`, `sentinel_retry_queue` | Via `enqueueRetryJob` + `appendSentinelAuditTrail` | Reads `row.job_type` from DB without allowlist check before re-enqueuing (`line 348`). |
| `markNotificationRead` (`sentinelStore.ts:809-815`) | `sentinel_notifications` | Timestamp only (`WHERE id = ?`) | Safe. |
| `runIsolatedRecoverySimulation` (`reliability.ts:366-440`) | In-memory / temp snapshot | Read-only SQLite + `verifyBackupBundle` | Returns raw `err instanceof Error ? err.message : String(err)` in `detail` (`line 429`), returned verbatim by `server.ts:3572-3575`. |

---

## 4. Direct Console Logging & Stdout/Stderr Audit

A repository-wide search across `server.ts` and `server/` for `console.*`, `process.stdout.write`, and `process.stderr.write` verified:
- **Zero** `process.stdout.write` or `process.stderr.write` calls exist in `server.ts` or `server/`.
- **Six** direct `console.*` call sites exist:

| File & Line | Function | Call | Severity | Exposure Analysis |
|---|---|---|---|---|
| `server/security/logger.ts:101,103,105` | `logEvent` | `console.info/warn/error(JSON.stringify(entry))` | **None (Compliant)** | Canonical redacted JSON emitter (`redactSensitiveValue` applied at `line 93`). |
| `server/db/backup.ts:375` | `startDailyBackupScheduler` | `console.error('Gagal menjalankan auto-backup awal:', err);` | **MEDIUM** | **Bypasses `redaction.ts`**. Prints raw `Error` (`message`, `stack`, `cause`, custom Node properties) if daily backup encryption/file-write fails (e.g., if an error wraps `KSB_BACKUP_ENCRYPTION_KEY` context or filesystem path). |
| `server/db/backup.ts:384` | `startDailyBackupScheduler` | `console.error('Gagal menjalankan auto-backup berkala:', err);` | **MEDIUM** | Same raw `Error` stderr bypass on the 6-hour periodic interval timer. |
| `server/integrations/googleSheetsMirror.ts:389` | `enqueueSheetsSync` | `console.error('Gagal memasukkan antrean mirror Sheets:', err);` | **MEDIUM** | Passes raw `err` directly to `console.error`, bypassing `redaction.ts` (note: Google integration behavior itself stays intact; only the error sink needs redaction via `logEvent` or `redactSensitive`). |
| `server/security/startupConfig.ts:45` | `warnOnceInDev` | `console.warn(message);` | **LOW** | Only emits two hardcoded static strings (`lines 66, 89`) with zero secrets/user input, but emits unstructured text outside JSON `logEvent`. |
| `server/auth/betterAuth.ts:400` | `resolveBetterAuthBaseUrl` | `console.warn('[KSB Config Warning] PUBLIC_APP_URL sudah tidak digunakan...');` | **LOW** | Hardcoded static deprecation string in non-prod only (`!isProd`), unstructured outside JSON `logEvent`. |

---

## 5. Finding Register & Concrete Phase D Remediation Recommendations

| ID | Severity | Location | Finding | Concrete Remediation Recommendation |
|---|---|---|---|---|
| **PC-GAP-01** | **HIGH** | `server/sentinel/sentinelStore.ts:245-295`, `sentinelTypes.ts:223` | `appendSentinelAuditTrail()` does not validate or sanitize `eventType`. | Introduce a canonical `SENTINEL_AUDIT_EVENT_TYPES` allowlist / strict enum + union covering all 15 static and bounded dynamic values (`SECURITY_ALERT_<CATEGORY>`, `NOTIFICATION_<CHANNEL>_<STATUS>`). Inside `appendSentinelAuditTrail()`, reject unrecognized/malformed `eventType` (or coerce to `'SENTINEL_UNCLASSIFIED_EVENT'` + emit critical telemetry, or fail closed with `Error` in strict helper validation + `sanitizeTelemetryString` fallback before SQL `INSERT`) and keep runtime validation synchronized with `SentinelSecurityCategory`, `SentinelNotificationChannel`, and `SentinelNotificationDeliveryStatus`. |
| **PC-GAP-02** | **MEDIUM** | `server/sentinel/sentinelStore.ts:593-700`, `remediationExecutor.ts:315-336` | `insertRemediationAction` & `updateRemediationAction` persist `actionKey`, `requestedBy`, and `approvedBy` unsanitized; `runRemediationPipeline` writes raw unknown/forbidden `actionKey` strings to DB on denial. | Inside `insertRemediationAction` and `updateRemediationAction`, validate `actionKey` against `[a-z0-9_:-]{1,64}` (or sanitize and redact via `sanitizeTelemetryString(action.actionKey, 64)` when recording a blocked `UNKNOWN_ACTION`/`FORBIDDEN_OPERATION`), and apply canonical actor validation + `sanitizeTelemetryString(..., 120)` to `requestedBy` and `approvedBy`. |
| **PC-GAP-03** | **MEDIUM** | `server/db/backup.ts:375,384`, `server/integrations/googleSheetsMirror.ts:389` | Direct `console.error(..., err)` passes raw `Error` objects outside `logger.ts`/`redaction.ts`. | Replace both `backup.ts` `console.error` calls with `logEvent('error', 'daily_backup_failed', { err }, { channel: 'critical' })`. For `googleSheetsMirror.ts:389`, replace raw `console.error(..., err)` with `logEvent('error', 'sheets_queue_enqueue_failed', { err }, { channel: 'lifecycle' })` (preserving all Sheets API logic/payloads untouched). |
| **PC-GAP-04** | **MEDIUM** | `server/sentinel/sentinelStore.ts:230-243` | `setSentinelPolicyValue()` accepts unvalidated `key`, `value`, and `updatedBy`. | Enforce an explicit key allowlist (`kill_switch_active`, `safe_fallback_mode`, `actor_quarantine_enforced`, `strict_lockdown_mode`, or `/^ai_budget_calls_\d{4}-\d{2}-\d{2}$/`), validate `value` (`'true' \| 'false'` or non-negative integer string), and sanitize/validate `updatedBy` (`<= 120` chars) before SQL `INSERT/UPDATE`. |
| **PC-GAP-05** | **MEDIUM** | `server/sentinel/reliability.ts:172-205, 347-361, 425-432` | `enqueueRetryJob` / `requeueDeadLetterJob` lack a strict `jobType` allowlist/sanitizer; `runIsolatedRecoverySimulation` leaks raw `err.message`. | Define `SENTINEL_ALLOWED_JOB_TYPES = ['backup_verify', 'sqlite_integrity_probe', 'cache_cleanup', 'noop_probe', 'sheets_sync_retry'] as const` and reject/fail-closed unknown `jobType` in `enqueueRetryJob()` and `requeueDeadLetterJob()`. Wrap `runIsolatedRecoverySimulation` `catch (err)` detail with `sanitizeTelemetryString(..., 300)`. |
| **PC-GAP-06** | **LOW** | `server/sentinel/sentinelStore.ts:245-295, 365-545` | Actor validation relies solely on `sanitizeTelemetryString(..., 120)` without format/empty checks; `insertIncident`, `updateIncidentFields`, `insertSecurityAlert`, and `insertNotification` omit store-level checks on `requestId`, `approvedBy`, `actorIp`, and `resolutionStatus`. | Add shared `normalizeSentinelActor(actor)` enforcing non-empty trimmed `[A-Za-z0-9_.@-]{1,120}` (fallback `'system_unknown'` if blank) plus store-boundary `sanitizeTelemetryString` on `approvedBy`, `requestId`, `resolutionStatus`, and idempotent IP masking in `insertSecurityAlert`. |
| **PC-GAP-07** | **LOW** | `server/security/startupConfig.ts:45`, `server/auth/betterAuth.ts:400` | Unstructured `console.warn(...)` for static dev/config notices. | Migrate both static `console.warn` calls to `logEvent('warn', ...)` (using `{ channel: 'lifecycle' }`) so 100% of server stdout/stderr goes through the central redacted logger. |

---

## 6. Verification & Scope Attestation

- All findings above were verified directly against source files in `server/sentinel/`, `server/security/`, `server/db/`, `server/auth/`, `server/integrations/`, and `server.ts`.
- **Zero files were modified outside creating this assessment report.** No database, environment variable, secret, migration, or backup file was altered.

---

<a id="doc-56-docs-phase-5x-environment-remediation-phase-c-final-review-md"></a>
### [56] docs/phase-5x/environment-remediation/PHASE_C_FINAL_REVIEW.md

**Original Path:** `docs/phase-5x/environment-remediation/PHASE_C_FINAL_REVIEW.md`

# Phase C Final Technical Review — Logging Security, Sentinel Redaction & Telemetry Integrity

**Project:** KITA SIAP BANTU (KSB)  
**Phase / Gate:** Checkpoint 2 Final Review (Phase C — Controlled Review Prior to Checkpoint 3 Design)  
**Decision Basis:** Source-level audit against actual TypeScript modules, test suite, production build state, and read-only preview database inspection.  
**Scope Integrity:** Zero source code, configuration, schema, migration, or database edits were performed during this review.

---

## 1. Executive Review Verdict

**VERDICT: PASSED — READY TO CLOSE CHECKPOINT 2 (PHASE C)**

All seven verification criteria requested under the Provisional Approval of Phase C are confirmed against actual source code:

1. **Sentinel DB persistence boundaries** sanitize strings, errors, and structured payloads before SQLite writes.
2. **External transmission paths** (AI diagnosis, Telegram/Webhook/Email alerts, and Sentinel SSE events) transmit only sanitized/redacted payloads.
3. **Final AI prompt payload** undergoes an explicit `detectSecretsInString` / `redactSecretsInString` check immediately before `ai.models.generateContent(...)`.
4. **Notification error handlers** never read or emit upstream HTTP response bodies and sanitize thrown `fetch()` errors (including URL-encoded Telegram bot tokens) before returning or auditing.
5. **Critical and security telemetry** remains observable under `KSB_REQUEST_LOG_LEVEL=silent` (and in `VITEST` runs) without weakening Phase B invalid-enum fail-closed checks.
6. **Redaction traversal** performs non-mutating cloning with `WeakSet` cycle protection, scrubs `Error.message`/`Error.stack`/`Error.cause` and non-enumerable properties, and preserves core diagnostic context (with two minor, explicitly documented edge nuances below).
7. **Phase C file inventory and verification suite** (`29` test files, `122/122` tests, `tsc --noEmit`, `npm run lint`, `npm run build`, and untouched `/app/applet/3000/ksb_ops.sqlite`) are confirmed intact.

---

## 2. Criterion-by-Criterion Verification Evidence

### 2.1 Sentinel Persistence Paths (Pre-Database Write Sanitization)

Every Sentinel table and core security-audit write path enforces sanitization before executing SQL `INSERT` or `UPDATE`:

| Target Table / Sink | Writer Function (File:Line) | Pre-Write Sanitization Verified |
|---|---|---|
| `sentinel_incidents` | `insertIncident` (`server/sentinel/sentinelStore.ts:365-413`) | `sanitizeTelemetryString` on `affectedModule`, `errorCode`, `errorDescription`, `rootCause`, `businessImpact`, `actionTaken`; `sanitizeEvidenceObject` on `evidence` and `aiDiagnosis`. |
| `sentinel_incidents` (updates) | `updateIncidentFields` (`server/sentinel/sentinelStore.ts:415-503`) | Conditionally sanitizes `evidence`, `rootCause`, `businessImpact`, `actionTaken`, and `aiDiagnosis` on partial patches prior to `UPDATE`. |
| `sentinel_security_alerts` | `recordSecurityAlert` (`server/sentinel/securityDetector.ts:114-183`) & `insertSecurityAlert` (`server/sentinel/sentinelStore.ts:513-545`) | `maskIpForAudit` masks actor IPs; `detectSecretExposure` replaces flagged summaries with `[REDACTED SUMMARY DUE TO SECRET PATTERN]`; `insertSecurityAlert` enforces `sanitizeTelemetryString` (`actorUsername`, `path`, `summary`) and `sanitizeEvidenceObject` (`evidence`). |
| `sentinel_security_alerts` (link update) | `reportAndHandleIncident` (`server/sentinel/sentinelCoordinator.ts:218-222`) | Writes only generated `INC-...` ID matched against already-sanitized `sanitizedModule`. |
| `sentinel_remediation_actions` | `insertRemediationAction` & `updateRemediationAction` (`server/sentinel/sentinelStore.ts:593-700`) | Sanitizes `beforeState`, `afterState`, `verificationDetail`, `rollbackDetail`, `errorMessage` at write boundary; `remediationExecutor.ts` also pre-sanitizes `afterState`, `verification.detail`, `rollbackMsg`, `errMsg`, and `rejectPendingRemediation` `safeReason`. |
| `sentinel_notifications` | `insertNotification` (`server/sentinel/sentinelStore.ts:748-782`) | Sanitizes `title`, `affectedModule`, `operationalImpact`, `aiActionSummary`, `incidentLink` prior to `INSERT`. |
| `sentinel_retry_queue` | `enqueueRetryJob` & `processRetryQueueTick` (`server/sentinel/reliability.ts:172-205, 269-317`) | `sanitizeEvidenceObject(params.payload ?? {})` on enqueue; `sanitizeTelemetryString(errMsg, 500)` on retry failure update. |
| `sentinel_dead_letter_queue` | `processRetryQueueTick` (`server/sentinel/reliability.ts:273-298`) | Writes `safePayload = sanitizeEvidenceObject(job.payload ?? {})` and sanitized `errMsg` before `INSERT INTO sentinel_dead_letter_queue`. |
| `sentinel_audit_trail` + mirrored `audit_events` | `appendSentinelAuditTrail` (`server/sentinel/sentinelStore.ts:245-295`) | Sanitizes `actor`, `targetId`, `summary`, and `payload` before writing `sentinel_audit_trail` and optionally core `audit_events`. |
| Core `audit_events` (RBAC security) | `recordRbacSecurityAuditEvent` (`server/auth.ts:790-837`) | Sanitizes `actorUsername`, `targetId`, `summary`, and `metadata` prior to emitting `security_audit_event` and inserting into `audit_events`. |
| `sentinel_policy_state` | `setSentinelPolicyValue` (`server/sentinel/sentinelStore.ts:230-243`) | **Verified callers**: Only receives fixed literals (`'true'`/`'false'`), numeric counters (`ai_budget_calls_*`), and internal actors or authenticated admin usernames (`policyEngine.ts:159`, `remediationExecutor.ts:146-230`, `aiDiagnosisEngine.ts:72`). Not exposed to raw exception payloads. *(Minor hardening note: adding `sanitizeTelemetryString` inside `setSentinelPolicyValue` itself would harden future callers.)* |

**Non-Sentinel `audit_events` Note:** Remaining direct `INSERT INTO audit_events` statements in `server/db/repository.ts`, `server/auth.ts`, and `server.ts` (`lines 2027, 2831, 2913, 2944`) record business order, ledger, media-metadata, and legacy auth actions using structured IDs and were intentionally outside Phase C's Sentinel/logger scope.

---

### 2.2 External Transmission Paths (Pre-Transmission Sanitization)

| External Transmission Path | Source Location | Pre-Send Guarantee Verified |
|---|---|---|
| **Gemini AI Diagnosis** | `server/sentinel/aiDiagnosisEngine.ts:399-453` | Gated by `!input.useGemini`, `isKillSwitchActive`, `!apiKey`, `promptInjectionDetected \|\| INSUFFICIENT_EVIDENCE`, and hourly/daily budget caps before instantiating `GoogleGenAI`. All payload fields are sanitized via `sanitizeTelemetryString` / `sanitizeEvidenceObject` / `inspectAndNeutralizePromptInjection` plus a final `detectSecretsInString` -> `redactSecretsInString` pass immediately before `generateContent`. |
| **Telegram Bot API** | `server/sentinel/notificationService.ts:77-116` | Gated by `KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED === '1'`. Composed exclusively from sanitized `SentinelNotificationRecord` fields and passed through `redactSecretsInString(rawText, { maxLength: 2000 })` (retaining line breaks while scrubbing secrets before `fetch()`). |
| **Admin Webhook** | `server/sentinel/notificationService.ts:118-144` | Gated by `KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED === '1'`. Passes `sanitizeEvidenceObject(notif)` into `JSON.stringify(sanitizedPayload)` immediately prior to `fetch()`. |
| **Email Relay Webhook** | `server/sentinel/notificationService.ts:146-172` | Gated by `KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED === '1'`. Passes `sanitizeEvidenceObject(notif)` into `JSON.stringify(sanitizedPayload)` immediately prior to `fetch()`. |
| **Sentinel SSE Stream (`broadcastSentinelEvent`)** | `server.ts:1485-1498`, callers at `lines 1080, 1127, 1721, 2240, 2642, 2748, 3490, 3515, 3537, 3557, 3752` | Receives only store-sanitized `SentinelIncidentRecord`, store-sanitized `SentinelNotificationRecord`, or `{ active: boolean }` kill-switch state. |

*(Non-Sentinel external path note: `server/integrations/googleSheetsMirror.ts` makes authenticated Google Sheets API `fetch()` calls using Service Account JWT OAuth tokens as an excluded Google integration module untouched by Phase C.)*

---

### 2.3 Final AI Payload Check Immediately Before `generateContent`

Verified in `server/sentinel/aiDiagnosisEngine.ts:410-428`:
1. Coordinator already passes `sanitizeTelemetryString`-cleaned `errorMessage`, `stackSummary`, `affectedModule`, `errorCode`, and `sanitizeEvidenceObject`-cleaned `evidence` (`server/sentinel/sentinelCoordinator.ts:154-166`).
2. `diagnoseIncidentWithSentinel` performs a second pass (`inspectAndNeutralizePromptInjection` + `sanitizeEvidenceObject`).
3. Immediately prior to `ai.models.generateContent(...)` (`lines 418-420`), `promptPayload` is inspected and redacted in full:
   ```ts
   if (detectSecretsInString(promptPayload).exposed) {
     promptPayload = redactSecretsInString(promptPayload);
   }
   ```
   This guarantees no runtime env secret (including `GEMINI_API_KEY`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS`, `DATABASE_URL`, `GOOGLE_SERVICE_ACCOUNT_JSON`, etc.) or secret regex pattern (`Bearer`, `otpauth://`, `ya29.`, `1//`, PEM blocks, `backupCodes`, `recoveryCode`, `totp`, `otp`) enters the outbound Gemini request.

---

### 2.4 Notification Error Handlers (No Response-Body, Credential, or URL-Token Leaks)

Verified in `server/sentinel/notificationService.ts:96-172, 217-227`:
- **Non-2xx HTTP responses (`!res.ok`)**:
  - Telegram (`line 104`): returns `{ status: 'FAILED', detail: 'Telegram HTTP ' + res.status }`.
  - Webhook (`line 132`): returns `{ status: 'FAILED', detail: 'Webhook HTTP ' + res.status }`.
  - Email relay (`line 163`): returns `{ status: 'FAILED', detail: 'Email relay HTTP ' + res.status }`.
  - Upstream HTTP response bodies (`res.text()` / `res.json()`) are **never read or included** in details, logs, or audit rows.
- **Thrown network / `fetch()` exceptions (`catch (err)`)**:
  - Telegram (`lines 107-115`), Webhook (`lines 135-143`), and Email relay (`lines 164-172`) pass `err instanceof Error ? err.message : ...` through `sanitizeTelemetryString(..., 300)`.
  - Verified against URL-encoded Telegram bot tokens (`https://api.telegram.org/bot<encoded_token>/sendMessage`): `redaction.ts:60-61` (`telegram_bot_url` regex) + `redaction.ts:153-158` (raw + `encodeURIComponent` extraction of `KSB_SENTINEL_TELEGRAM_BOT_TOKEN`) + `KSB_SENTINEL_WEBHOOK_URL` / `KSB_SENTINEL_EMAIL_RELAY_URL` / `query_string_credential` strip credentials before `outcome.detail` is returned or passed to `appendSentinelAuditTrail` (`line 223`).
- **Residual architectural observation (non-leak)**: `notificationService.ts` currently trusts operator-configured `KSB_SENTINEL_WEBHOOK_URL` and `KSB_SENTINEL_EMAIL_RELAY_URL` without SSRF/private-IP scheme validation (can be tightened in a later configuration hardening phase if operator-editable webhook URLs are ever introduced).

---

### 2.5 Critical Security Telemetry Under `KSB_REQUEST_LOG_LEVEL=silent`

Verified in `server/security/logger.ts:22-107`:
- `resolveRequestLogLevelConfig()` still executes first (`lines 69-72`), preserving Phase B fail-closed behavior for invalid `KSB_REQUEST_LOG_LEVEL` values in production.
- `resolveTelemetryChannel()` assigns channels explicitly:
  - `'request'`: `http_request`, `malformed_json_payload` (explicit option) — suppressed by `silent` / `warn` / `error`.
  - `'lifecycle'`: startup/shutdown info/warn events — suppressed by `silent` (and by `VITEST === 'true'` when info level is not explicit).
  - `'security'`: `sentinel_security_alert`, `security_audit_event`, `better_auth_session_blocked`, `better_auth_api_error`, `secret_exposure_blocked`, and `better_auth_log` at `warn`/`error`.
  - `'critical'`: `unhandled_express_error`, `server_startup_failed`, `backup_encryption_unconfigured`.
- `if (!isCriticalOrSecurity)` (`line 79`) gates level filtering solely to `'request'` and `'lifecycle'`. All `'security'` and `'critical'` events always serialize as redacted JSON to `console.log`/`console.warn`/`console.error`, confirmed under `KSB_REQUEST_LOG_LEVEL=silent` by Test 4 (`tests/unit/phaseCLoggingAndSentinelRedaction.test.ts:328-407`).

---

### 2.6 Non-Mutation & Diagnostic Context Preservation

Verified in `server/security/redaction.ts:286-436` and `server/sentinel/sanitizer.ts:70-99`:
- **Strict Non-Mutation**: `redactObjectInternal` never modifies properties on source arrays, objects, `Map`, `Set`, or `Error` instances; uses `WeakSet` (`seen.add` / `finally { seen.delete }`) to replace cycles with `'[CIRCULAR]'` and cap recursion at depth `> 6 -> '[TRUNCATED]'`. Verified in Test 1 (`originalPayload.self === originalPayload` and nested secrets remain untouched on the caller object).
- **Non-Enumerable & `Error` Handling**: Explicitly extracts `err.name`, `err.message`, `err.stack`, `err.cause` and iterates `Object.getOwnPropertyNames(value)` inside a `try/catch` (`[UNREADABLE]`). `Buffer`/TypedArrays serialize safely as `[Binary len=N]`.
- **Diagnostic Context Preserved**:
  - `requestId`, `method`, `path`, `status`, `durationMs`, `action`, `actor`, `targetId`, `category`, `severity`, `errorCode`, `affectedModule`, `matchedPatterns`, `Error.name`, non-secret error text, and stack trace file/line frames (capped at `1500` chars) remain intact.
  - Truncation in both `redactSecretsInString` and `sanitizeTelemetryString` executes **after** runtime-secret and regex scrubbing, preventing clipped secrets at string boundaries.
- **Documented Nuances / Edge Cases**:
  1. `SENSITIVE_KEY_PATTERN` (`redaction.ts:2`) uses substring matching for `token` and `secret`, so benign numeric/boolean metric keys containing those substrings (e.g., hypothetical `tokenCount` or `maxTokens`) would be redacted to `'[REDACTED]'` if logged inside an object. None of the existing KSB telemetry schemas use such metric keys.
  2. Non-Phase-C modules outside `logger.ts` (`server/db/backup.ts:375,384`, `server/integrations/googleSheetsMirror.ts:389`, `server/security/startupConfig.ts:45`, `server/auth/betterAuth.ts:400`) still invoke `console.error`/`console.warn` directly for operational startup/backup/queue messages; migrating `backup.ts` operational error logs onto `logEvent` can be included in Phase D.

---

## 3. Phase C Source Inventory & Verification Report Inspection

### 3.1 File Change Inventory
- **Created (`3`)**:
  - `server/security/redaction.ts`
  - `tests/unit/phaseCLoggingAndSentinelRedaction.test.ts`
  - `docs/phase-5x/environment-remediation/PHASE_C_REMEDIATION_REPORT.md`
- **Modified (`11`)**:
  - `server/security/logger.ts`
  - `server/sentinel/sanitizer.ts`
  - `server/sentinel/sentinelStore.ts`
  - `server/sentinel/securityDetector.ts`
  - `server/sentinel/sentinelCoordinator.ts`
  - `server/sentinel/aiDiagnosisEngine.ts`
  - `server/sentinel/notificationService.ts`
  - `server/sentinel/remediationExecutor.ts`
  - `server/sentinel/reliability.ts`
  - `server/auth.ts`
  - `server.ts`
- **Untouched Areas Verified**: `server/auth/betterAuth.ts`, `server/auth/sessionAssurance.ts`, `server/db/backup.ts`, `server/db/migrations/*`, `deploy/*`, `.env.example`, `server/integrations/googleSheetsMirror.ts`, `PHASE_B_REMEDIATION_REPORT.md`, `PHASE_B_SOURCE_CHANGE_INVENTORY.md`.

### 3.2 Test Report & Runtime Evidence Inspected
- **Unit & Integration Suite (`npx vitest run`)**: `29/29` test files passed, `122/122` tests passed (including all `6` tests in `tests/unit/phaseCLoggingAndSentinelRedaction.test.ts`, using synthetic secrets only and verifying zero raw secret emission in mocked Gemini prompts, external HTTP payloads, Sentinel SQLite tables, `audit_events`, and captured console streams).
- **TypeScript / Lint / Production Build**: `npx tsc --noEmit`, `npm run lint`, `npm run build` (`dist-server/server.mjs`), `compile_applet`, and `lint_applet` all passed cleanly.
- **Preview Database Preservation (`/app/applet/3000/ksb_ops.sqlite`)**: Read-only check confirmed `13` tables (`001`–`008`, zero `ba_*` tables), `PRAGMA integrity_check = ok`, unchanged file metadata (`4096` bytes, `mtime: 2026-12-09T01:58:59.323Z`).

---

## 4. Final Checkpoint 2 Sign-Off

Phase C remediation is verified complete without regressions or unauthorized scope expansion. Proceeding to **Checkpoint 3 (Design-Only)** deliverables:
- `docs/phase-5x/environment-remediation/CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN.md`
- `docs/phase-5x/environment-remediation/CHECKPOINT_3_BETTER_AUTH_ROTATION_AND_MFA_DESIGN.md`

---

<a id="doc-57-docs-phase-5x-environment-remediation-phase-c-remediation-report-md"></a>
### [57] docs/phase-5x/environment-remediation/PHASE_C_REMEDIATION_REPORT.md

**Original Path:** `docs/phase-5x/environment-remediation/PHASE_C_REMEDIATION_REPORT.md`

# Phase C Remediation Report — Logger Security, Sentinel Redaction & Critical Security Telemetry

Project: **KITA SIAP BANTU (KSB)**  
Phase: **5X — Environment Security Remediation (Checkpoint 2 / Phase C)**  
Scope Boundary: **Phase C ONLY** (Better Auth flow, MFA assurance, Phase B validation, database migrations, `server/db/backup.ts`, Cloud Run deployment, Google OAuth & Google Sheets remain untouched; `/app/applet/3000/ksb_ops.sqlite` unchanged).

---

## 1. Files Modified & Created

### Created
- `server/security/redaction.ts` — Shared, leaf-level, non-mutating redaction engine (`SECRET_VALUE_PATTERNS`, `collectRuntimeSecrets`, `detectSecretsInString`, `redactSecretsInString`, `isSensitiveKeyName`, `redactSensitiveValue`).
- `tests/unit/phaseCLoggingAndSentinelRedaction.test.ts` — Dedicated Phase C test suite (6 test groups using synthetic secrets only, verifying zero leakage in stdout/stderr, DB persistence, external webhooks, and mocked Gemini AI payloads).
- `docs/phase-5x/environment-remediation/PHASE_C_REMEDIATION_REPORT.md` — This completion report.

### Modified
- `server/security/logger.ts` — Delegated `redactSensitive` to `redactSensitiveValue`; added `LogTelemetryChannel` (`'request' | 'lifecycle' | 'security' | 'critical'`) and `CRITICAL_SECURITY_EVENTS`; decoupled `'security'` and `'critical'` telemetry from `KSB_REQUEST_LOG_LEVEL=silent` and `VITEST` suppression while preserving Phase B invalid-enum validation; tagged `http_request` as `'request'`.
- `server/sentinel/sanitizer.ts` — Replaced duplicated pattern arrays and 5-var env list with `../security/redaction.ts`; layered PII masking (`08****`, email masking) and prompt-injection neutralization; fixed `sanitizeEvidenceObject` for `Error` and `Array` inputs without mutating originals.
- `server/sentinel/sentinelStore.ts` — Enforced persistence-boundary sanitization inside `appendSentinelAuditTrail`, `insertIncident`, `updateIncidentFields`, `insertSecurityAlert`, `insertRemediationAction`, `updateRemediationAction`, and `insertNotification`.
- `server/sentinel/securityDetector.ts` — Tagged `sentinel_security_alert` emission with `{ channel: 'security' }` and included sanitized summary metadata.
- `server/sentinel/sentinelCoordinator.ts` — Pre-sanitized `errorMessage` and `stackSummary` before passing to `diagnoseIncidentWithSentinel`, routed initial incident insert through `insertIncident`, and sanitized `closeIncidentByAdmin` notes.
- `server/sentinel/aiDiagnosisEngine.ts` — Added final defense-in-depth `detectSecretsInString` + `redactSecretsInString` check on `promptPayload` immediately before `ai.models.generateContent`.
- `server/sentinel/notificationService.ts` — Sanitized `affectedModule`, Telegram alert text (preserving line breaks), webhook/email POST bodies via `sanitizeEvidenceObject`, caught external fetch error messages (`err.message` containing Telegram bot URLs), and audit summaries.
- `server/sentinel/remediationExecutor.ts` — Sanitized `afterState`, `verification.detail`, `rollbackMsg`, `errMsg`, and admin rejection `reason` prior to persistence and audit logging.
- `server/sentinel/reliability.ts` — Sanitized `circuitBreakers.recordFailure` / `forceOpen` messages, `enqueueRetryJob` payloads, and `processRetryQueueTick` errors before writing `sentinel_retry_queue`, `sentinel_dead_letter_queue`, and `sentinel_audit_trail`.
- `server/auth.ts` — Hardened `recordRbacSecurityAuditEvent` to sanitize `actorUsername`, `targetId`, `summary`, and `metadata` before inserting into `audit_events` and emit `security_audit_event` on `{ channel: 'security' }`.
- `server.ts` — Updated centralized Express error handler to scan BOTH `err.message` and `err.stack` with `detectSecretExposure`, pass `error: err` and `stackSummary` through sanitization/redaction on `{ channel: 'critical' }`, and marked `backup_encryption_unconfigured` and `server_startup_failed` on `{ channel: 'critical' }`.

*(Preserved untouched: `docs/phase-5x/environment-remediation/PHASE_B_REMEDIATION_REPORT.md`, `docs/phase-5x/environment-remediation/PHASE_B_SOURCE_CHANGE_INVENTORY.md`, `server/auth/betterAuth.ts`, `server/db/backup.ts`, migrations, deploy files.)*

---

## 2. Findings Addressed

1. **Logger key and string coverage gaps**: `backupCodes`, `recoveryCode`, `totp`, `otp`, `otpauth://` URIs, `Cookie`/`Set-Cookie` headers, `ksb_ba.*`/`better-auth.*` session tokens, OAuth `ya29.`/`1//` tokens, query-string credentials, database connection URIs, PEM private keys, and service account JSON fields can appear in string values, error stacks, or headers even under non-sensitive property names.
2. **`Error` non-enumerable properties**: `Object.entries(err)` skipped `Error.message`, `Error.stack`, `Error.cause`, and custom non-enumerable properties attached to errors.
3. **Truncation-before-redaction & mutation risks**: Truncating raw strings before redaction risked leaving partial secrets or mis-scrubbing long payloads; naive recursive cloning risked crashing on circular references (`TypeError: Converting circular structure to JSON`).
4. **Sentinel runtime env coverage gaps**: `sanitizer.ts` previously scrubbed only 5 runtime env vars, missing `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS`, `KSB_ADMIN_BOOTSTRAP_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `KSB_GCS_CREDENTIALS_JSON`, `DATABASE_URL`, `KSB_SENTINEL_TELEGRAM_BOT_TOKEN`, `KSB_SENTINEL_WEBHOOK_URL`, `KSB_SENTINEL_EMAIL_RELAY_URL`, and dynamically discovered `*_SECRET` / `*_TOKEN` / `*_PASSWORD` / `*_API_KEY` / etc. environment variables.
5. **Sentinel pre-persistence / pre-external bypasses**: Caught Telegram `fetch()` errors (containing `https://api.telegram.org/bot<encoded_token>/...`), remediation errors/states, retry/DLQ payloads/errors, admin close/reject notes, `sentinelCoordinator` diagnosis inputs, `recordRbacSecurityAuditEvent`, and webhook POST payloads bypassed central sanitization.
6. **Blindness under `KSB_REQUEST_LOG_LEVEL=silent`**: Setting `KSB_REQUEST_LOG_LEVEL=silent` suppressed `sentinel_security_alert`, `better_auth_session_blocked`, `better_auth_api_error`, `unhandled_express_error`, `server_startup_failed`, and `security_audit_event`.

---

## 3. Root Causes

- **Split, shallow sanitization**: `logger.ts` only checked 10 key substrings via `Object.entries()` and ignored string patterns, while `sentinel/sanitizer.ts` duplicated a partial list of regexes and 5 env keys and converted `Error` objects into empty `{}` via `redactSensitive`.
- **Single log-level gate for all telemetry**: `logEvent()` applied `KSB_REQUEST_LOG_LEVEL` globally to both noisy HTTP access logs (`http_request`) and critical security/failure events.
- **Caller-dependent Sentinel sanitization**: Persistence helpers in `sentinelStore.ts` trusted callers (`notificationService.ts`, `remediationExecutor.ts`, `reliability.ts`, `sentinelCoordinator.ts`) to sanitize strings and payloads beforehand.

---

## 4. Redaction Architecture

- **Leaf Module (`server/security/redaction.ts`)**: Imports no logger, Sentinel, or DB modules, eliminating circular dependency risks so both `logger.ts` and `sentinel/sanitizer.ts` consume one canonical implementation.
- **Two-pass String Scrubbing (`redactSecretsInString`)**:
  1. **Runtime Secret Extraction (`collectRuntimeSecrets`)**: Dynamically collects values (and inner parsed credentials: `BETTER_AUTH_SECRETS` rotated segments, `GOOGLE_SERVICE_ACCOUNT_JSON` / `KSB_GCS_CREDENTIALS_JSON` `private_key` both unescaped & `\n`-escaped + `private_key_id` + `client_secret`, `DATABASE_URL` password + `?password=`, URL-encoded Telegram bot tokens, and non-`VITE_*` env vars matching sensitive suffixes), sorted longest-first, and scrubs before any truncation.
  2. **Pattern Matching (`SECRET_VALUE_PATTERNS`)**: Scrubs Google API keys, OAuth `ya29.` / `1//` tokens, Stripe/OpenAI prefixed keys, GitHub tokens, `otpauth://` URIs, Telegram bot URLs/tokens, Slack/Discord/Google Chat webhooks, DB/HTTP `user:pass@` URIs, multiline & escaped PEM private keys, service account JSON fields, `Bearer`/`Basic` auth headers, `Cookie:`/`Set-Cookie:` headers, query-string credentials, session cookies (`ksb_admin_session`, `ksb_ba.*`, `better-auth.*`), backup/recovery code arrays, and quoted/unquoted KV assignments (`totp`, `otp`, `backupCodes`, `recoveryCode`, `cookie`, `authorization`, etc.).
- **Structural Traversal (`redactSensitiveValue`)**:
  - Uses a `WeakSet<object>` cycle guard (`[CIRCULAR]`) and depth cap (`> 6 -> '[TRUNCATED]'`), constructing new plain return values with zero mutation of input objects.
  - Explicitly extracts `Error` `name`, `message`, `stack`, `cause`, and iterates `Object.getOwnPropertyNames(value)` so non-enumerable properties on errors and objects are safely redacted.
  - Safely handles `Array`, `Set`, `Map`, `Buffer`/TypedArrays (`[Binary len=...]`), `Date`, `RegExp`, and `URL`.

---

## 5. Sentinel & Telemetry Behavior

- **Channel Decoupling (`logger.ts`)**:
  - `'request'` (`http_request`, `malformed_json_payload`) and `'lifecycle'` (`server_listening`, `server_shutdown_*`) follow `KSB_REQUEST_LOG_LEVEL` (`silent`, `error`, `warn`, `info`) and Vitest info suppression.
  - `'security'` (`sentinel_security_alert`, `security_audit_event`, `better_auth_session_blocked`, `better_auth_api_error`, `better_auth_log` warn/error, `secret_exposure_blocked`) and `'critical'` (`unhandled_express_error`, `server_startup_failed`, `backup_encryption_unconfigured`) are always emitted and always redacted—even under `KSB_REQUEST_LOG_LEVEL=silent`.
  - Invalid `KSB_REQUEST_LOG_LEVEL` values in production still fail closed before channel filtering (Phase B requirement preserved).
- **Pre-Persistence Guarantee**: `sentinelStore.ts` sanitizes strings and objects at the SQLite write boundary (`sentinel_incidents`, `sentinel_security_alerts`, `sentinel_remediation_actions`, `sentinel_notifications`, `sentinel_audit_trail`, `audit_events`), supplemented by `reliability.ts` (`sentinel_retry_queue`, `sentinel_dead_letter_queue`) and `server/auth.ts` (`recordRbacSecurityAuditEvent`).
- **Pre-External Guarantee**:
  - `aiDiagnosisEngine.ts` sanitizes inputs on entry AND runs a final `detectSecretsInString` / `redactSecretsInString` guard on `promptPayload` prior to calling `GoogleGenAI.models.generateContent`.
  - `notificationService.ts` scrubs Telegram text (preserving newlines), webhook/email JSON payloads (`sanitizeEvidenceObject`), and caught HTTP client error messages before persistence or external transmission.

---

## 6. Test Coverage Summary

### Verified in Source Implementation
- All modules listed in Section 1 were inspected after edits; `server/auth/betterAuth.ts`, `server/db/backup.ts`, and migration files were not modified.

### Executed Test Scenarios (`tests/unit/phaseCLoggingAndSentinelRedaction.test.ts` + Existing Suites)
- **Non-mutating deep redaction**: Nested objects, arrays, circular references, and input immutability verified.
- **`Error` non-enumerable scrubbing**: `Error.message`, `Error.stack`, `Error.cause`, and custom `Object.defineProperty(..., { enumerable: false })` verified scrubbed.
- **Pattern & runtime env coverage**: `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS`, `KSB_ADMIN_BOOTSTRAP_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `KSB_GCS_CREDENTIALS_JSON`, `DATABASE_URL`, `KSB_SENTINEL_TELEGRAM_BOT_TOKEN` (including `%3A`-encoded URL fetch error), `KSB_SENTINEL_WEBHOOK_URL`, `KSB_SENTINEL_EMAIL_RELAY_URL`, discovered `*_TOKEN`, multiline & escaped PEM keys, `Authorization: Bearer/Basic`, `Cookie`/`Set-Cookie`, `otpauth://`, `totp`, `otp`, `backupCodes`, `recoveryCode`, query credentials, and OAuth tokens.
- **Silent mode telemetry decoupling**: Verified under `KSB_REQUEST_LOG_LEVEL=silent` that `http_request` and `server_listening` are suppressed while `unhandled_express_error`, `sentinel_security_alert` (`LOW`), `security_audit_event`, `better_auth_session_blocked`, `better_auth_api_error`, and `server_startup_failed` still emit fully redacted JSON telemetry.
- **Pre-persistence & pre-external boundaries**: Verified zero secret presence in mocked `GoogleGenAI.models.generateContent` payloads, webhook/email fetch bodies, Telegram failure audit records, Sentinel tables, `audit_events`, and test `console.log`/`warn`/`error` captures.

---

## 7. Verification Results

All checks were executed after the final source edit:

- `npx tsc --noEmit` — **PASSED** (exit code 0)
- `npm run lint` (`tsc --noEmit`) — **PASSED** (exit code 0)
- `npm run build` (`vite build && node scripts/build-server.mjs`) — **PASSED** (`dist-server/server.mjs` rebuilt, 630,940 bytes)
- `npx vitest run` — **PASSED** (**29 test files passed**, **122/122 tests passed**)
- `compile_applet` — **PASSED**
- `lint_applet` — **PASSED**

---

## 8. Remaining Security Risks

1. **Direct `console.warn` / `console.error` calls outside `logger.ts`**: Excluded modules not modified in Phase C (`server/db/backup.ts`, `server/integrations/googleSheetsMirror.ts`, `server/security/startupConfig.ts`, and Better Auth bootstrap fallback warning in `server/auth/betterAuth.ts`) log directly via `console.error`/`console.warn`; if an upstream library throws a secret inside a backup or Sheets error before `logger.ts` handles it, `backup.ts` / `googleSheetsMirror.ts` could emit that error string directly.
2. **Opaque short arbitrary strings**: High-entropy/short literals (< 6–8 chars) that do not appear in a sensitive key, URL credential slot, known token prefix, or tracked env variable cannot be heuristically distinguished from ordinary operational text without risking false positives.
3. **Production log aggregation**: Console JSON streams (`stdout`/`stderr`) assume downstream Cloud Logging IAM and retention policies prevent unauthorized log access.

---

## 9. Rollback Instructions

To revert Phase C cleanly while preserving Phase B:
1. Delete `server/security/redaction.ts`, `tests/unit/phaseCLoggingAndSentinelRedaction.test.ts`, and `docs/phase-5x/environment-remediation/PHASE_C_REMEDIATION_REPORT.md`.
2. Restore the prior Phase B revisions of:
   - `server/security/logger.ts`
   - `server/sentinel/sanitizer.ts`
   - `server/sentinel/sentinelStore.ts`
   - `server/sentinel/securityDetector.ts`
   - `server/sentinel/sentinelCoordinator.ts`
   - `server/sentinel/aiDiagnosisEngine.ts`
   - `server/sentinel/notificationService.ts`
   - `server/sentinel/remediationExecutor.ts`
   - `server/sentinel/reliability.ts`
   - `server/auth.ts`
   - `server.ts`
3. Rebuild (`npm run build`) and re-run `npx vitest run`. No database migrations or schema rollbacks are required.

---

## 10. Preview Database Preservation Evidence

Read-only verification of `/app/applet/3000/ksb_ops.sqlite` after all Phase C edits and tests:

- Path: `/app/applet/3000/ksb_ops.sqlite`
- File size: `4096` bytes (`mtime`: `2026-12-09T01:58:59.323Z`, unchanged from pre-Phase C baseline)
- WAL file size: `531512` bytes (`mtime`: `2026-12-09T01:58:59.339Z`, unchanged)
- `PRAGMA integrity_check`: `ok`
- Tables: `13`
- `service_orders` rows: `0`
- `service_categories` rows: `13`
- Max migration version: `008_audit_immutability_and_order_guards`

---

<a id="doc-58-docs-phase-5x-environment-remediation-phase-d1-implementation-report-md"></a>
### [58] docs/phase-5x/environment-remediation/PHASE_D1_IMPLEMENTATION_REPORT.md

**Original Path:** `docs/phase-5x/environment-remediation/PHASE_D1_IMPLEMENTATION_REPORT.md`

# Phase D — Checkpoint D1 Implementation Report (Redaction & Structured Logging)

**Project:** KITA SIAP BANTU (KSB)  
**Checkpoint Completed:** **D1 — Redaction & Structured Logging (`PC-GAP-03`, `PC-GAP-07`, Backup Keyring Redaction)**  
**Execution Boundaries:** Strictly D1 only. Checkpoints **D2–D6 have NOT been started**, zero database migrations or schema edits were executed, Google OAuth / Google Sheets sync behavior is unchanged, Stage C `/api/admin/*` cutover was NOT performed, and `/app/applet/3000/ksb_ops.sqlite` + `/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json` remain completely untouched.

---

## 1. Pre-D1 Baseline Verification

Before any source modification, baseline inspections confirmed:
- **Approved Design Documents Inspected**:
  - `docs/phase-5x/environment-remediation/PHASE_C_FINAL_GAP_ASSESSMENT.md`
  - `docs/phase-5x/environment-remediation/CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN_REVISION.md`
  - `docs/phase-5x/environment-remediation/CHECKPOINT_3_BETTER_AUTH_DESIGN_REVISION.md`
  - `docs/phase-5x/environment-remediation/PHASE_D_PRE_IMPLEMENTATION_READINESS.md`
- **Dependencies Verified**: `better-auth@1.7.30` and `@better-auth/passkey@1.7.30` in `package.json`.
- **Preview Database & Backup Baseline**:
  - `/app/applet/3000/ksb_ops.sqlite`: `PRAGMA integrity_check = ok`, `13` tables, `{ orders: 0, categories: 13, technicians: 0, audit: 1 }`.
  - `/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json`: `18,941` bytes.
- **Baseline Test Suite (`npx vitest run` pre-edit)**:
  - `26/29` test files (`118/122` tests) passed.
  - `4` pre-existing failures prior to any D1 edit:
    1. `tests/integration/productionBuildSmoke.test.ts` (1 test): failed before edit because `dist/` and `dist-server/server.mjs` had not yet been built via `npm run build` (**passes** once `npm run build` runs).
    2. `tests/unit/authSecurity.test.ts:100` (1 test) and `tests/integration/phase5xStageBAuthFoundation.test.ts:447,523,534` (2 tests): failed due to hardcoded `'2026-12-10'` / `'2026-12-12'` order dates rejecting past bookings against current WIB date (`2026-12-14`).

---

## 2. Summary of D1 Source Changes

### 2.1 `server/security/redaction.ts`
- Added `'KSB_BACKUP_ENCRYPTION_KEYS'` to `EXPLICIT_SENSITIVE_ENV_KEYS`.
- Expanded `SENSITIVE_KEY_PATTERN` (`encryption_?keys?`) and `DISCOVERED_SENSITIVE_ENV_KEY_SUFFIX` (`_ENCRYPTION_KEYS?`) to cover plural keyring variables and structured properties (`backupEncryptionKeys`, `KSB_*_ENCRYPTION_KEYS`).
- Expanded `kv_secret_quoted_assignment` and `kv_secret_assignment` in `SECRET_VALUE_PATTERNS` to recognize `better_?auth_?secrets?`, `backup_?encryption_?keys?`, and `encryption_?keys?`.
- Extended `extractInnerSecretsFromEnvValue()` to decompose `KSB_BACKUP_ENCRYPTION_KEYS` (and `*_ENCRYPTION_KEYS`) comma-delimited entries (`kid:hex:<secret>`, `kid:base64:<secret>`, `kid:<rawSecret>`), extracting:
  1. the full env value,
  2. each individual `kid:<keyspec>` entry,
  3. the `<keyspec>` after the first `:`, and
  4. the unprefixed secret payload after `hex:` (`slice(4)`) or `base64:` (`slice(7)`).
- Added equivalent `hex:` / `base64:` prefix extraction for `KSB_BACKUP_ENCRYPTION_KEY` / `*_ENCRYPTION_KEY`.

### 2.2 `server/security/logger.ts`
- Added `'daily_backup_failed'` to `CRITICAL_SECURITY_EVENTS` and mapped it to the `'critical'` telemetry channel inside `resolveTelemetryChannel()` so daily backup failures remain observable even when `KSB_REQUEST_LOG_LEVEL=silent`.

### 2.3 `server/db/backup.ts`
- Imported `logEvent` from `../security/logger.ts`.
- Replaced both direct `console.error(..., err)` calls inside `startDailyBackupScheduler()` (previously lines `375` and `384`) with:
  ```ts
  logEvent(
    'error',
    'daily_backup_failed',
    { stage: 'initial' | 'periodic', error: err },
    { channel: 'critical' }
  );
  ```

### 2.4 `server/integrations/googleSheetsMirror.ts`
- Imported `logEvent` from `../security/logger.ts`.
- Replaced direct `console.error('Gagal memasukkan antrean mirror Sheets:', err)` inside `enqueueSheetsSync()` (previously line `389`) with:
  ```ts
  logEvent(
    'error',
    'sheets_queue_enqueue_failed',
    { operation, orderId, error: err },
    { channel: 'lifecycle' }
  );
  ```
- Preserved all Google OAuth, Sheets sync, queue SQL, retry, and payload formatting logic unchanged.

### 2.5 `server/security/startupConfig.ts`
- Imported `logEvent` from `./logger.ts`.
- Updated `warnOnceInDev(dedupeKey, message)` to route non-production enum fallback warnings through `logEvent('warn', 'startup_config_warning', { dedupeKey, message }, { channel: 'lifecycle' })`.
- Added re-entrancy protection (`insideWarnOnce` guard alongside `warnedInvalidEnumKeys.add(dedupeKey)` before invoking `logEvent`) to prevent circular recursion when `logEvent()` queries `resolveRequestLogLevelConfig()` on an unrecognized `KSB_REQUEST_LOG_LEVEL`.

### 2.6 `server/auth/betterAuth.ts`
- Replaced direct `console.warn(...)` for deprecated `PUBLIC_APP_URL` inside `resolveBetterAuthBaseUrl()` (previously line `400`) with:
  ```ts
  logEvent(
    'warn',
    'deprecated_public_app_url',
    {
      message:
        '[KSB Config Warning] PUBLIC_APP_URL sudah tidak digunakan; gunakan BETTER_AUTH_URL sebagai URL kanonis Better Auth.',
    },
    { channel: 'lifecycle' }
  );
  ```

### 2.7 Test Infrastructure & D1 Focused Tests
- Updated `tests/helpers/testEnv.ts`: added `'KSB_BACKUP_ENCRYPTION_KEYS'` and `'BETTER_AUTH_SECRETS'` to `ENV_KEYS_TO_RESTORE` for clean test isolation.
- Created `tests/unit/phaseDRedactionAndLogging.test.ts` covering:
  1. `KSB_BACKUP_ENCRYPTION_KEYS` (`kid:hex:`, `kid:base64:`, `kid:<raw>`), `KSB_BACKUP_ENCRYPTION_KEY`, `*_ENCRYPTION_KEYS`, and `backupEncryptionKeys` redaction.
  2. `startDailyBackupScheduler()` critical `logEvent` emission under `KSB_REQUEST_LOG_LEVEL=silent` and secret scrubbing on `Error` instances.
  3. `enqueueSheetsSync()` normal queue insertion + redacted `sheets_queue_enqueue_failed` emission on SQL error.
  4. `startupConfig.ts` and `betterAuth.ts` structured JSON warnings (`startup_config_warning`, `deprecated_public_app_url`) without recursion.

---

## 3. Verification Results

| Check | Command / Tool | Result | Notes |
|---|---|---|---|
| **Backend Direct Console Audit** | `grep -rnIE 'console\.(log\|warn\|error\|info\|debug)\|process\.std(out\|err)\.write' server.ts server --exclude-dir=node_modules` | **PASS** | Only `server/security/logger.ts:103,105,107` remains across `server.ts` and `server/`. |
| **Focused D1 + Phase B + Phase C Tests** | `npx vitest run tests/unit/phaseDRedactionAndLogging.test.ts tests/unit/phaseCLoggingAndSentinelRedaction.test.ts tests/unit/phaseBEnvValidation.test.ts` | **PASS (`3/3` files, `25/25` tests)** | `phaseDRedactionAndLogging` (`4/4`), `phaseCLoggingAndSentinelRedaction` (`6/6`), `phaseBEnvValidation` (`15/15`). |
| **TypeScript Check** | `lint_applet` (`tsc --noEmit`) | **PASS** | Zero type errors. |
| **Applet & Production Server Build** | `compile_applet` & `npm run build` | **PASS** | Built `dist/` and `dist-server/server.mjs` cleanly. |
| **Full Regression Suite (`npx vitest run`)** | `npm run build && npx vitest run` | **28/30 files (`123/126` tests) PASS** | `productionBuildSmoke.test.ts` now passes after build. Remaining `3` failures are pre-existing hardcoded `'2026-12-10'` / `'2026-12-12'` past-date booking tests in `authSecurity.test.ts` and `phase5xStageBAuthFoundation.test.ts` (unchanged from pre-D1 baseline). |

---

## 4. Database & Artifact Preservation Verification

Post-verification read-only inspection confirmed zero unintended side effects:
- **`/app/applet/3000/ksb_ops.sqlite`**:
  - `PRAGMA integrity_check` = `ok`
  - Tables (`13`): `admin_sessions`, `app_settings`, `audit_events`, `customers`, `schema_migrations`, `service_categories`, `service_orders`, `sheets_sync_queue`, `sqlite_sequence`, `tariff_conditions`, `tariff_specs`, `technician_tokens`, `technicians`
  - Row counts unchanged: `{ orders: 0, categories: 13, technicians: 0, audit: 1 }`
- **`/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json`**: preserved intact (`18,941` bytes).

---

## 5. Checkpoint D1 Status & Next Gate

- **Checkpoint D1 Status**: **COMPLETE AND VERIFIED.**
- **Locked Next Checkpoint**: **Checkpoint D2** (Sentinel persistence allowlists & store-boundary sanitization — `PC-GAP-01`, `PC-GAP-02`, `PC-GAP-04`, `PC-GAP-05`, `PC-GAP-06`). Execution paused awaiting reviewer approval to proceed to D2.

---

<a id="doc-59-docs-phase-5x-environment-remediation-phase-d-pre-implementation-readiness-md"></a>
### [59] docs/phase-5x/environment-remediation/PHASE_D_PRE_IMPLEMENTATION_READINESS.md

**Original Path:** `docs/phase-5x/environment-remediation/PHASE_D_PRE_IMPLEMENTATION_READINESS.md`

# Phase D Pre-Implementation Readiness Report (Checkpoint 3 Gate)

**Project:** KITA SIAP BANTU (KSB)  
**Gate:** Checkpoint 3 -> Phase D Controlled Implementation Authorization  
**Execution Mode:** Read-Only & Design-Only Audit Completed (**Zero** edits to source code, environment files, secrets, backups, migrations, or preview DB).

---

## 1. Executive Decision

### **RECOMMENDATION: GO (CONDITIONAL ON PHASE D SCOPE CONTROLS)**

All design ambiguities identified across Phase C persistence boundaries (`PHASE_C_FINAL_GAP_ASSESSMENT.md`), production backup encryption (`CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN_REVISION.md`), and Better Auth secret rotation & MFA governance (`CHECKPOINT_3_BETTER_AUTH_DESIGN_REVISION.md`) have been resolved against the actual codebase and installed `better-auth@1.7.30` / `@better-auth/passkey@1.7.30` internals.

Phase D controlled implementation is **safe to authorize** provided it executes strictly in the sequence below, preserves fail-closed production invariants (no `VITEST` bypasses), keeps existing admin authentication and Google Sheets integration intact, and leaves `/app/applet/3000/ksb_ops.sqlite` and `/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json` completely untouched.

---

## 2. Consolidated Resolved Findings (Checkpoint 3 Design Corrections)

### 2.1 Task 1 — Phase C Sentinel Persistence & Direct Console Logging Gaps
- **Resolved (`PC-GAP-01`)**: `appendSentinelAuditTrail()` (`sentinelStore.ts:245-295`) now has an explicit canonical `eventType` allowlist design covering all 15 static and bounded dynamic values (`SECURITY_ALERT_<CATEGORY>`, `NOTIFICATION_<CHANNEL>_<STATUS>`) with pre-SQL sanitization/rejection before permanent `BEFORE UPDATE/DELETE` append-only writes.
- **Resolved (`PC-GAP-02`)**: `insertRemediationAction` & `updateRemediationAction` (`sentinelStore.ts:593-700`, `remediationExecutor.ts:315-336`) design enforces sanitization/validation of `actionKey`, `requestedBy`, and `approvedBy` even on policy-rejected `UNKNOWN_ACTION` / `FORBIDDEN_OPERATION` writes.
- **Resolved (`PC-GAP-03` & `PC-GAP-07`)**: All remaining direct `console.error(..., err)` / `console.warn(...)` sinks (`server/db/backup.ts:375,384`, `server/integrations/googleSheetsMirror.ts:389`, `server/security/startupConfig.ts:45`, `server/auth/betterAuth.ts:400`) are mapped to `logEvent(...)` so 100% of error telemetry flows through `redaction.ts`.
- **Resolved (`PC-GAP-04`, `PC-GAP-05`, `PC-GAP-06`)**: Defined store-layer allowlists and sanitizers for `setSentinelPolicyValue`, `enqueueRetryJob`/`requeueDeadLetterJob` (`jobType`), `runIsolatedRecoverySimulation` error details (`reliability.ts:429`), `insertIncident`, `updateIncidentFields`, and `insertSecurityAlert`.

### 2.2 Task 2 — Production Backup Encryption Architecture
- **Resolved (Plaintext Temp Exposure & `unlink` Caveats)**: Staging uses `/dev/shm` volatile RAM first (`statfsSync` capacity guard), falls back to isolated `0o700` `os.tmpdir()` (never `<dataDir>/backups/`), executes best-effort zero-overwrite + `fsync` before `unlink` with explicit documentation of COW/SSD FTL caveats, and requires host/PD encryption at rest in production.
- **Resolved (Bounded vs. Chunked Streaming AEAD)**: Logical CRM JSON keeps bounded single-shot `ksb-backup-enc-v2` (hard cap `32 MiB`); physical SQLite snapshots use constant-memory (`~2–4 MiB` heap) `ksb-sqlite-enc-v2` chunked `256 KiB` AES-256-GCM framing with per-chunk nonce (`baseNonce XOR chunkIdx`) and AAD (`headerSha256 || chunkIdx || isFinal`) to prevent reordering and truncation under Cloud Run's `512Mi` RAM ceiling.
- **Resolved (Strict Keyring Grammar)**: Formal ABNF for `KSB_BACKUP_ENCRYPTION_KEYS` supporting `hex:<64>`, canonical `base64:<44>`, and entropy-checked `>= 32`-char raw secrets, rejecting unknown prefixes, duplicate `kid`/key material, and cross-secret reuse.
- **Resolved (KMS-Unavailable DR & Scope Boundaries)**: Local/offline `KSB_BACKUP_ENCRYPTION_KEYS` recovery remains independent of Cloud KMS; off-site tier specifies 30-day KMS destruction delay + optional dual-wrap offline recovery public key + split-custody escrow; logical vs. physical recovery tables and 6-stage same-mount atomic `.sqlite.enc` replacement with pre-swap `PRAGMA integrity_check` + `foreign_key_check` are fully specified.
- **Resolved (v1 & Plaintext Compatibility)**: Historical `ksb-backup-enc-v1` (using v1 `scryptSync(rawEntry, 'ksb-backup-aes-gcm-v1', 32)`) and `/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json` remain intact and readable, while `isProd === true` fails closed on missing backup keys and rejects plaintext imports unless an explicit audited override is supplied.

### 2.3 Task 3 — `BETTER_AUTH_SECRETS` Rotation, Ciphertext Migration & MFA Governance
- **Resolved (Explicit Keyring Parsing)**: Defined fail-closed `BETTER_AUTH_SECRETS` ABNF parser (`<ver>:<secret>,...`), entropy & key-separation enforcement, and explicit `secrets` + `secret` injection into `betterAuth(...)` so Better Auth (`create-context.mjs:70`) never consumes unvalidated env vars.
- **Resolved (`legacySecret` & `secretConfig` Semantics)**: Documented exact `better-auth@1.7.30` split between `ctx.context.secret` (`secrets[0].value` for cookies & `trust_device` HMACs) and `secretConfig` (`keys` map + `legacySecret` for XChaCha20-Poly1305 `$ba$<v>$<hex>` and bare-hex decryption).
- **Resolved (Ciphertext Migration)**: Designed dry-run-validated, CAS-guarded `migrateBetterAuthEncryptedRows()` across `ba_two_factor.{secret,backupCodes}` and `ba_account.{accessToken,refreshToken,idToken}` with roundtrip verification.
- **Resolved (Atomic MFA Reset & `ba_verification` Token Shapes)**: Specified single-transaction `revokeAllMfaAndSessionsTx()` covering `ba_two_factor`, `ba_user`, `ba_session_assurance`, `ba_session`, and `ba_verification` (`trust-device-%`, `2fa-%`, and matched `2fa-attempts-2fa-%`).
- **Resolved (Post-Passkey `isSignIn` Lockout Bug Found in `better-auth@1.7.30`)**: Verified in `totp/index.mjs:149-167`, `backup-codes/index.mjs:205-220`, and `verify-two-factor.mjs:104-118` that Passkey sessions skip Better Auth's `assertTwoFactorNotLocked` / `recordTwoFactorFailure`. Designed KSB pre/post wrapper enforcement around `/two-factor/verify-totp` and `/two-factor/verify-backup-code` to enforce persistent `ba_two_factor.lockedUntil` lockout equally for Passkey step-up!

---

## 3. Remaining Risks & Explicitly Deferred Scope

| Item | Classification | Target Phase | Rationale |
|---|---|---|---|
| **Universal Better Auth enforcement across `/api/admin/*` (`requireAdminAuth` cutover)** | Deferred Architectural Scope | **Stage C** | Currently `/api/admin/*` (`server.ts:1259-1314`) uses legacy `ksb_admin_session`; Stage B/Phase D intentionally keeps Better Auth isolated while hardening auth foundation. |
| **One-way hashed backup-code storage (`customBackupCodesFn`)** | Residual Defense-in-Depth | **Stage C** | Better Auth defaults to `storeBackupCodes: 'encrypted'`; Phase D mitigates this via separated backup keys (`KSB_BACKUP_ENCRYPTION_KEYS !== BETTER_AUTH_SECRETS`) and atomic compromise resets. |
| **Non-unique `ba_two_factor.userId` index in `015`** | Minor Schema Polish | **Stage C** | Better Auth queries via `findOne`; additive `CREATE UNIQUE INDEX` can be safely added after verifying zero duplicate `userId` rows. |
| **GCP Cloud KMS / GCS / Secret Manager / Cloud Run deployment provisioning & `cloudrun.service.yaml` update** | Deferred Infrastructure | **Phase E / Phase F** | Blocked on owner GCP billing/IAM provisioning; deployment configs (`deploy/*`, `.env.example`) remain untouched in Phase D. |
| **Distributed Redis rate limiter & SSE fan-out (`maxScale > 1`)** | Deferred Infrastructure | **Phase F+** | Cloud Run template safely caps `maxScale: "1"` until Memorystore Redis is provisioned. |

---

## 4. Required Phase D Implementation Sequence

Execute in strict dependency order (no skipping earlier security layers):

1. **Step 1 — Redaction & Logger Sink Expansion**:
   - Add `KSB_BACKUP_ENCRYPTION_KEYS` (with comma/`kid:` inner-segment parsing) to `server/security/redaction.ts`.
   - Replace direct `console.error` / `console.warn` calls in `server/db/backup.ts`, `server/integrations/googleSheetsMirror.ts:389`, `server/security/startupConfig.ts:45`, and `server/auth/betterAuth.ts:400` with `logEvent()`.
2. **Step 2 — Sentinel Store Validation & Allowlist Hardening (`PC-GAP-01..06`)**:
   - Add canonical allowlists (`SENTINEL_AUDIT_EVENT_TYPES`, `SENTINEL_ALLOWED_JOB_TYPES`, `SENTINEL_POLICY_KEY_PATTERN`) and store-boundary actor/action/detail sanitizers in `server/sentinel/sentinelTypes.ts`, `sentinelStore.ts`, `remediationExecutor.ts`, and `reliability.ts`.
3. **Step 3 — Backup Keyring Parser & Production Startup Gate**:
   - Implement strict ABNF keyring parser + entropy/cross-secret validation for `KSB_BACKUP_ENCRYPTION_KEYS` / `KSB_BACKUP_ENCRYPTION_KEY`.
   - Update `assertProductionSecurityConfig()` (`startupConfig.ts`) and `server.ts` so `isProd: true` fails closed if neither valid `KSB_BACKUP_ENCRYPTION_KEYS` nor valid `KSB_BACKUP_ENCRYPTION_KEY` is configured (`>= 32` chars or `hex:`/`base64:` 256-bit).
4. **Step 4 — `ksb-backup-enc-v2` (Logical), `ksb-sqlite-enc-v2` (Chunked Streaming), & Temp Containment**:
   - Implement `ksb-backup-enc-v2` (HKDF-SHA256 / scrypt-v1 + metadata AAD + `v1` legacy read compatibility).
   - Implement `/dev/shm`-prioritized `VACUUM INTO` staging + streaming chunked `ksb-sqlite-enc-v2` for `createPreRestoreSnapshot()` + best-effort overwrite cleanup + staged physical `.sqlite.enc` restore/verify helper (`PRAGMA integrity_check` & `foreign_key_check`).
   - Enforce fail-closed plaintext refusal in `runDailyBackupIfNeeded()` and `POST /api/admin/backup/import` when `isProd === true` (with explicit audited legacy override flag on import).
5. **Step 5 — `BETTER_AUTH_SECRETS` Validator, Post-Passkey Lockout Guard, Migration & Atomic MFA Reset**:
   - Implement `parseAndValidateBetterAuthSecrets()` in `server/auth/betterAuth.ts` (entropy + uniqueness + cross-secret separation against session & backup keys) and pass explicit `secrets` + `secret` to `betterAuth(...)`.
   - Add persistent `ba_two_factor.lockedUntil` / `failedVerificationCount` lockout enforcement in `server.ts` around `/api/auth/two-factor/verify-totp` & `/verify-backup-code` when `preSession` exists (closing the verified `isSignIn = false` Passkey bypass).
   - Implement `migrateBetterAuthEncryptedRows()` (CAS dry-run + commit + SQL pre-retirement verification helper) and `revokeAllMfaAndSessionsTx()` (atomic reset across `ba_two_factor`, `ba_user`, `ba_session`, `ba_session_assurance`, and `ba_verification` `trust-device-%` / `2fa-%` / `2fa-attempts-%`).
6. **Step 6 — Verification Suite & Final Checks**:
   - Update existing test helpers (`tests/helpers/testEnv.ts` and any `createApp({ isProd: true })` tests) with valid synthetic `KSB_BACKUP_ENCRYPTION_KEYS` / `BETTER_AUTH_SECRETS` while adding negative fail-closed tests.
   - Run full `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, and verify preview DB `/app/applet/3000/ksb_ops.sqlite` remains untouched.

---

## 5. Files Expected to Change in Phase D

| Action | File Path | Scope Summary |
|---|---|---|
| Modify | `server/security/redaction.ts` | Add `KSB_BACKUP_ENCRYPTION_KEYS` outer & inner segment redaction |
| Modify | `server/security/startupConfig.ts` | Fail-closed prod backup key requirement (`>= 32` chars / `hex:` / `base64:`), entropy, key separation, migrate `console.warn` -> `logEvent` |
| Modify | `server/integrations/googleSheetsMirror.ts` | Line `389` only: replace raw `console.error` with redacted `logEvent` (no Sheets sync changes) |
| Modify | `server/sentinel/sentinelTypes.ts` | Define `SentinelAuditEventType` and `SentinelAllowedJobType` union constants |
| Modify | `server/sentinel/sentinelStore.ts` | Enforce `eventType` allowlist, actor/action/policy key validation & sanitization |
| Modify | `server/sentinel/reliability.ts` | Enforce `jobType` allowlist & `sanitizeTelemetryString` in recovery drill |
| Modify | `server/db/backup.ts` | Strict keyring parser, `ksb-backup-enc-v2`, chunked `ksb-sqlite-enc-v2`, `/dev/shm` staging, `v1` compat, physical restore verify, `logEvent` |
| Modify | `server/auth/betterAuth.ts` | Explicit `BETTER_AUTH_SECRETS` parser/validator, `secrets` pass-through, `logEvent` |
| Create/Modify | `server/auth/secretRotation.ts` *(or helper in `server/auth/`)* | `migrateBetterAuthEncryptedRows()`, SQL key-retirement verification gates, `revokeAllMfaAndSessionsTx()` |
| Modify | `server.ts` | Wire `BETTER_AUTH_SECRETS` + `KSB_BACKUP_ENCRYPTION_KEYS` startup validation, post-Passkey 2FA lockout parity wrapper, prod plaintext import/export guards |
| Modify | `tests/helpers/testEnv.ts` & affected `isProd` tests | Synthetic backup & Better Auth keyring fixtures (zero `VITEST` bypasses) |
| Create | `tests/unit/phaseDBackupEncryption.test.ts` | Backup `BKP-01..BKP-10` verification suite |
| Create | `tests/unit/phaseDBetterAuthRotationAndMfa.test.ts` | Better Auth `BA-ROT-01..BA-ROT-10` & `PC-GAP` verification suite |

---

## 6. Database Impact Assessment

- **Schema Migrations Required in Phase D**: **NONE (`0` new migrations)**. All Better Auth tables (`015`: `ba_user`, `ba_session`, `ba_account`, `ba_verification`, `ba_two_factor`, `ba_passkey`, `ba_rate_limit`) and assurance/referential integrity (`016`: `ba_session_assurance` + triggers) already exist cleanly in `phase5xAuthSqliteMigrations.ts` and `phase5xAuthPostgresSchema.ts`, including `ba_two_factor.failedVerificationCount` and `ba_two_factor.lockedUntil`.
- **Active Preview Database (`/app/applet/3000/ksb_ops.sqlite`)**: **Zero runtime mutations**. All tests operate strictly against isolated temporary SQLite databases via `setDbDataDirOverride`.
- **Historical Backup Preservation**: `/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json` remains completely unmodified.

---

## 7. Phase D Test Acceptance Criteria

All automated tests MUST pass using synthetic secrets only, with zero `VITEST` production validation bypasses:

1. **Sentinel & Logging Gap Tests (`PC-GAP`)**:
   - `appendSentinelAuditTrail()` rejects/flags invalid `eventType` outside allowlist and blocks secret-bearing strings from reaching `sentinel_audit_trail` or `audit_events`.
   - `insertRemediationAction` with `UNKNOWN_ACTION` / `FORBIDDEN_OPERATION` sanitizes `actionKey` and `requestedBy`.
   - `enqueueRetryJob` rejects unknown `jobType`; `setSentinelPolicyValue` rejects invalid keys/values.
   - Backup scheduler & Sheets enqueue error paths emit only redacted JSON via `logEvent` (no raw `Error` secrets to `console.error`).
2. **Backup Encryption Tests (`BKP-01`–`BKP-10`)**:
   - `createApp({ isProd: true })` fails closed if backup keys are absent, `< 32` chars, low-entropy, malformed (`KSB_BACKUP_ENCRYPTION_KEYS`), or equal to session/auth secrets.
   - `ksb-backup-enc-v2` produces unique `salt`/`iv`/`tag` per write, detects any tamper of `kid`/`salt`/`createdAt`/`artifactType`/`ciphertext` (AAD bound), and decrypts historical `ksb-backup-enc-v1` + rotated `kid`s cleanly.
   - `createPreRestoreSnapshot()` emits streaming chunked `ksb-sqlite-enc-v2` (`.sqlite.enc`), rejects truncated/reordered chunks, leaves zero residual `.sqlite.tmp` in staging/backups, and verifies `PRAGMA integrity_check = ok` + `foreign_key_check` before physical swap.
   - `runDailyBackupIfNeeded()` and `POST /api/admin/backup/import` enforce fail-closed encryption in `isProd: true` (unless explicit audited legacy override on import), and `redaction.ts` scrubs all `KSB_BACKUP_ENCRYPTION_KEYS` segments.
3. **Better Auth Rotation & MFA Tests (`BA-ROT-01`–`BA-ROT-10`)**:
   - `validateBetterAuthSecurityConfig({ isProd: true })` rejects malformed, duplicate-version, duplicate-secret, `< 32`-char, low-entropy, or cross-secret-reusing `BETTER_AUTH_SECRETS`.
   - TOTP & backup codes encrypted under `v1` (`$ba$1$...`) and bare-hex (`legacySecret`) verify cleanly after rotating `BETTER_AUTH_SECRETS="2:<S2>,1:<S1>"`; `migrateBetterAuthEncryptedRows()` converts bare-hex/`v1` -> `$ba$2$...` atomically via CAS and allows safe `legacySecret`/`v1` retirement once Gates 1–3 return `0`.
   - `v1` session cookies and `v1` `trust_device` cookies fail verification immediately on `v2` primary cutover (`ctx.context.secret = S2`), requiring clean re-auth / TOTP.
   - Passkey session (`mfaVerified: false`) stays blocked on sensitive endpoints AND enforces `ba_two_factor.lockedUntil` / `failedVerificationCount` lockout after 5 invalid TOTP or backup-code step-up attempts!
   - `revokeAllMfaAndSessionsTx()` atomically deletes `ba_two_factor`, clears `twoFactorEnabled`, deletes all `ba_session` + `ba_session_assurance`, deletes all `trust-device-%` / `2fa-%` / `2fa-attempts-%` rows in `ba_verification`, and appends immutable `audit_events`.

---

## 8. Rollback Procedures (If Phase D Regression Occurs)

1. **Application Code Rollback**: Revert Phase D commits cleanly; zero DB schema migrations were applied in Phase D, so Stage B binaries remain 100% schema-compatible.
2. **Backup Encryption Rollback**: Reorder `KSB_BACKUP_ENCRYPTION_KEYS` to `"<oldKid>:<oldKey>,<newKid>:<newKey>"` (keeping `<newKid>` so any post-cutover `.json.enc` or `.sqlite.enc` remains readable). If rolling back code to `v1` (`server/db/backup.ts`), restore pre-Phase-D `ksb-pre-restore-*` or keep `KSB_BACKUP_ENCRYPTION_KEY` populated for `v1` decryption.
3. **Better Auth Secret Rotation Rollback**: Reorder `BETTER_AUTH_SECRETS` to `"<oldVer>:<S_old>,<newVer>:<S_new>"` — **never** delete `<newVer>` once any `$ba$<newVer>$` row has been written, unless simultaneously restoring the entire database from pre-rotation `.sqlite.enc` or Cloud SQL PITR.
4. **Database Emergency Recovery**: If DB corruption occurs in non-preview storage, execute the 6-stage staged `.sqlite.enc` swap (`Section 7.2` of `CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN_REVISION.md`) after verifying `PRAGMA integrity_check === 'ok'` and `PRAGMA foreign_key_check` is empty.

---

## 7. AI Sentinel Telemetry & Self-Healing Architecture (docs/sentinel/)

<a id="doc-60-docs-sentinel-ksb-sentinel-report-md"></a>
### [60] docs/sentinel/KSB_SENTINEL_REPORT.md

**Original Path:** `docs/sentinel/KSB_SENTINEL_REPORT.md`

# KSB SENTINEL — Security, Observability, AI Incident Response & Self-Healing Report
**Project:** KITA SIAP BANTU  
**Status:** Implemented & Verified Locally (External GitHub / GCP Cloud Provisioning `BLOCKED`)

---

## 1. Executive Summary

**KSB Sentinel** has been implemented and integrated into **KITA SIAP BANTU** without altering the live preview database (`/app/applet/3000/`), Google OAuth configuration, Google Sheets schema/tabs, or Phase 4 migration version numbers (`009`–`014`).

Sentinel provides unified telemetry across frontend portals (`admin`, `public`, `technician`), Express HTTP middleware, authentication/RBAC guards, payment ledger integrity hooks, Google Sheets sync queues, and backup verification, coupled with an evidence-grounded diagnosis engine, strict allowlist/policy boundaries, kill switch controls, verified rollback, append-only audit trails, circuit breakers, retry/dead-letter queues, and an Admin Incident Management UI (`?tab=sentinel`).

---

## 2. Architecture & Modules Implemented

### Backend Core (`server/sentinel/`)
- `server/sentinel/sentinelTypes.ts` — Strongly typed unions and interfaces for severities (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), lifecycle statuses (`OPEN`, `DIAGNOSING`, `AWAITING_APPROVAL`, `REMEDIATING`, `VERIFIED_RESOLVED`, `ROLLBACK_TRIGGERED`, `ESCALATED`, `CLOSED`), alerts, remediations, notifications, retry/DLQ jobs, and snapshots.
- `server/sentinel/sentinelStore.ts` — SQLite schema initialization (`ensureSentinelSchema`) creating 8 tables:
  - `sentinel_policy_state`
  - `sentinel_incidents`
  - `sentinel_security_alerts`
  - `sentinel_remediation_actions`
  - `sentinel_notifications`
  - `sentinel_retry_queue`
  - `sentinel_dead_letter_queue`
  - `sentinel_audit_trail` (protected by `BEFORE UPDATE` and `BEFORE DELETE` SQLite append-only triggers)
  - Guarded by `isProtectedLivePreviewPath()` so `/app/applet/3000/` is never written to.
- `server/sentinel/sanitizer.ts` — Secret pattern scanning (`detectSecretExposure` for Google API keys, `sk_/pk_/rk_` keys, GitHub tokens, PEM private keys, Bearer tokens, connection URIs with credentials, session cookies, and active runtime env secrets), PII masking (`08****1234`, `ab***@domain`), ASCII control-character stripping, recursive object redaction, and prompt-injection detection + neutralization (`inspectAndNeutralizePromptInjection`).
- `server/sentinel/securityDetector.ts` — Request SQL injection probe detection (`detectSqlInjectionInRequest`), IP masking for audit logs, and persisted `recordSecurityAlert()`.
- `server/sentinel/aiDiagnosisEngine.ts` — Deterministic forensic rules baseline + optional `@google/genai` (`gemini-4-hydrogen`, `User-Agent: aistudio-build`) enrichment gated by prompt-injection checks, kill switch state, `GEMINI_API_KEY` presence, hourly/daily budget limits (`KSB_SENTINEL_AI_MAX_CALLS_PER_HOUR`, `KSB_SENTINEL_AI_DAILY_CALL_BUDGET`), and `INSUFFICIENT_EVIDENCE` safeguards.
- `server/sentinel/policyEngine.ts` — Hard-coded `FORBIDDEN_AI_OPERATIONS` deny list (10 forbidden actions such as `drop_database`, `alter_financial_balance`, `modify_admin_role`, `delete_audit_log`, `deploy_production`), 11-entry `ALLOWLISTED_REMEDIATIONS` policy matrix, kill switch management (`isKillSwitchActive`, `setKillSwitchState`), and `evaluateRemediationPolicy()`.
- `server/sentinel/remediationExecutor.ts` — Bounded timeout execution pipeline capturing `beforeState`, running allowlisted actions, verifying post-remediation state, automatically invoking `rollback()` when execution or verification fails, and managing Admin Approval / Rejection workflows (`approvePendingRemediation`, `rejectPendingRemediation`).
- `server/sentinel/reliability.ts` — `CircuitBreakerRegistry` (`google_sheets_sync`, `gemini_diagnosis`, `database_primary`, `external_notifications`), in-memory HTTP metrics collector, bounded exponential-backoff retry queue, Dead-Letter Queue (DLQ) promotion/requeue, and non-destructive `runIsolatedRecoverySimulation()` using SQLite `VACUUM INTO` in `os.tmpdir()`.
- `server/sentinel/notificationService.ts` — Honest incident notification dispatcher enforcing all 8 structured fields (`title`, `severity`, `affectedModule`, `operationalImpact`, `aiActionSummary`, `resolutionStatus`, `incidentLink`, timestamp/channel), ensuring unresolved or rolled-back incidents are never reported as resolved, and gating external channels (`email`, `telegram`, `webhook`) behind `KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED=1`.
- `server/sentinel/sentinelCoordinator.ts` — `resolveSentinelDb()` (isolating to `:memory:` if `/app/applet/3000/` is mounted), 15-minute incident fingerprint deduplication, end-to-end orchestration (`reportAndHandleIncident`), `closeIncidentByAdmin`, and `getSentinelDashboardSnapshot`.

### Server, Database & Integration Wiring
- `server.ts` — HTTP metrics & SQLi guard middleware, 401/403 CSRF & RBAC alert capture, login brute-force lockout alert + incident capture, payment conflict `409` tamper detection on both `/orders/:id/payment` and `/orders/:id/ledger`, `/backup/verify` integrity failure alerts, `POST /api/public/telemetry/client-error`, SSE `sentinel_incident` / `sentinel_notification` / `sentinel_kill_switch` broadcasts, centralized secret-exposure & 500 error capture, and admin Sentinel APIs (`/api/admin/sentinel/*`).
- `server/integrations/googleSheetsMirror.ts` — Non-invasive `registerSheetsFailureHook()` notifying Sentinel when background Sheets sync fails, without modifying OAuth or spreadsheet layout.
- `server/db/migrations/postgresTargetSchema.ts` — Additive PostgreSQL 16 DDL and append-only triggers for all 8 Sentinel tables.

### Frontend Telemetry & Admin Dashboard (`src/`)
- `src/lib/sentinelClient.ts` — Portal error telemetry (`installGlobalErrorTelemetry`, `reportFrontendClientError`) + typed Admin Sentinel API client.
- `src/components/AppErrorBoundary.tsx` & `src/entries/{admin,public,tech}.tsx` — Global `window.onerror`, `unhandledrejection`, and React `ErrorBoundary` telemetry reporting.
- `src/components/SentinelView.tsx` & `src/components/AdminDashboard.tsx`, `Sidebar.tsx`, `TopBar.tsx`, `MobileBottomNav.tsx`, `CommandMenu.tsx`, `KsbIcons.tsx`, `types.ts` — Dedicated **KSB Sentinel** admin tab (`?tab=sentinel&incident=...`) with kill switch toggle, isolated recovery simulation trigger, incident inspection, approve/reject/close controls, security alerts ack, notifications feed, and retry/DLQ management.

---

## 3. Verification Results (Observed)

| Check | Command / Tool | Result | Notes |
| --- | --- | --- | --- |
| Full Test Suite | `npm test` (`vitest run`) | **PASSED — 25/25 files, 85/85 tests** | Includes `tests/sentinel/ksbSentinel.test.ts` covering all 19 required scenarios + retry/DLQ + isolated recovery simulation |
| TypeScript Lint | `lint_applet` (`tsc --noEmit`) | **PASSED — 0 errors** | Verified after final code edits |
| Production Build | `compile_applet` (`vite build && npm run build:server`) | **PASSED** | Frontend bundles & `dist-server/server.mjs` compiled cleanly |
| Live Preview Guard | `ls -la 3000 3000/backups` | **UNTOUCHED** | Files in `3000/` remain untouched (`Dec 6 10:01` / `10:06`); `resolveSentinelDb()` isolates Sentinel to `:memory:` when `3000/` is active |

---

## 4. Phase 5, 6, 7 & Remaining Risks Status

- **Phase 5 (GitHub Synchronization & Cloud Provisioning): `BLOCKED`**
  - No `.git` repository remote/credentials or authenticated `gcloud` / GCP IAM / Cloud Run / Cloud SQL / GCS / Cloud KMS / Secret Manager credentials exist inside this sandboxed workspace.
  - Furthermore, KSB Sentinel Section 12 strictly prohibits automated deployment to production.
  - All local production-prep artifacts (Dockerfile, Cloud Run server bundle, PostgreSQL target DDL including Sentinel tables, and GCS storage abstraction) remain preserved and ready for operator execution outside the sandbox.
- **Phase 6 & Phase 7 Readiness**
  - Operational monitoring, incident response, RBAC enforcement, append-only audit trails, and self-healing guardrails are in place in code and verified locally.
  - **Known Limitations / Operational Conditions**:
    1. When running directly against the protected `/app/applet/3000/` live preview database, `resolveSentinelDb()` writes Sentinel tables to an isolated in-memory SQLite instance so `3000/ksb_ops.sqlite` is never mutated; persistent Sentinel storage takes effect whenever `KSB_DATA_DIR` points to an operational writable data directory (or PostgreSQL in Cloud SQL).
    2. External alert channels (`email`, `telegram`, `webhook`) intentionally stay `SKIPPED_UNAPPROVED` until an administrator explicitly sets `KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED=1` alongside channel credentials.
    3. Gemini enrichment (`gemini-4-hydrogen`) runs only when `GEMINI_API_KEY` is configured and within hourly/daily call budgets; otherwise Sentinel cleanly executes its forensic rules baseline and marks `aiStatus` transparently (`UNAVAILABLE_NO_KEY`, `RATE_LIMITED`, `BUDGET_EXCEEDED`, or `KILL_SWITCH_ACTIVE`).

---
