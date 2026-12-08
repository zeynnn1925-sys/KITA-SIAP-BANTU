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
