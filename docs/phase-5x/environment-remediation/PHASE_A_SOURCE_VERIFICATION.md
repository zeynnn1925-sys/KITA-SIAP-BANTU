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
