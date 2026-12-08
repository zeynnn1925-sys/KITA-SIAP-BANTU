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
