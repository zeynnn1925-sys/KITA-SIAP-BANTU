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
