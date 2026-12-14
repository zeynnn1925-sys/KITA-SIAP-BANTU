# ENVIRONMENT CONFIGURATION MATRIX — KITA SIAP BANTU

Dokumen ini memetakan matriks konfigurasi lintas lingkungan (**Development**, **Staging**, **Production**), hasil validasi mekanisme parsing/tipe di source code aktual, serta pengelompokan **Infrastructure Readiness Status**.

---

## 1. Matriks Nilai & Perilaku Lintas Lingkungan

> Semua contoh pada tabel di bawah menggunakan placeholder/nama non-rahasia; tidak ada kredensial asli yang dicantumkan.

| Environment Variable | Klasifikasi | Development (Lokal / Preview) | Staging (Cloud Run / Test) | Production (Cloud Run Target) | Status Infrastruktur |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TZ` | Public | `"Asia/Jakarta"` | `"Asia/Jakarta"` | `"Asia/Jakarta"` | **Ready for development** |
| `KSB_REQUEST_LOG_LEVEL` | Public | `"info"` (atau `""`) | `"info"` | `"info"` (atau `"warn"`) | **Ready for development** |
| `KSB_BACKUP_ENCRYPTION_KEY` | **SECRET** | `""` (opsional) atau `<DEV_16+_CHAR_KEY>` | `<SECRET_MANAGER:ksb-staging-backup-key>` (`>=32` char) | `<SECRET_MANAGER:ksb-backup-encryption-key>` (`>=32` char) | **Requires configuration** (Secret Manager) |
| `VITE_GOOGLE_OAUTH_CLIENT_ID` | Public | `""` (pakai fallback `firebase-applet-config.json`) | `<STAGING_WEB_OAUTH_CLIENT_ID>.apps.googleusercontent.com` | `<PROD_WEB_OAUTH_CLIENT_ID>.apps.googleusercontent.com` (atau fallback terverifikasi) | **Ready for development** (override build-time bila domain baru) |
| `KSB_ENABLE_PHASE4_MIGRATIONS` | Public | `"0"` (wajib `"0"` untuk `3000/`) | `"1"` (DB terisolasi non-preview) | `"1"` (SQLite persisten; non-aktif saat Postgres cutover nanti) | **Ready for development** / **Requires configuration** |
| `KSB_STORAGE_PROVIDER` | Public | `"local"` | `"local"` (saat ini) | `"local"` (hingga Phase 4 GCS SDK & bucket aktif) | **Ready (`local`)** / **Blocked (`gcs` SDK Phase 4)** |
| `KSB_GCS_MEDIA_BUCKET` | Public | `""` | `<KSB_STAGING_MEDIA_BUCKET>` (saat Phase 4 aktif) | `<KSB_PROD_MEDIA_BUCKET>` (saat Phase 4 aktif) | **Requires Google Cloud provisioning** (+ aktivasi SDK) |
| `KSB_OFFSITE_BACKUP_BUCKET` | Public | `""` | `<KSB_STAGING_BACKUP_BUCKET>` (saat Phase 4 aktif) | `<KSB_PROD_BACKUP_BUCKET>` (saat Phase 4 aktif) | **Requires Google Cloud provisioning** (+ aktivasi SDK) |
| `KSB_BACKUP_KMS_KEY` | Public Resource ID | `""` | `projects/<PROJ>/locations/asia-southeast2/keyRings/<RING>/cryptoKeys/<KEY>` | `projects/<PROJ>/locations/asia-southeast2/keyRings/<RING>/cryptoKeys/<KEY>` | **Requires Google Cloud provisioning** (+ aktivasi SDK) |
| `DATABASE_URL` | **SECRET** | `""` (masih 100% SQLite) | `<SECRET_MANAGER:ksb-staging-database-url>` (pasca Jalur A + Cloud SQL) | `<SECRET_MANAGER:ksb-cloudsql-database-url>` (pasca Jalur A + Cloud SQL) | **Requires Google Cloud provisioning** (+ Jalur A Fase 1–3) |
| `BETTER_AUTH_SECRET` | **SECRET** | `""` (in-memory fallback) atau `<DEV_32+_CHAR_SECRET>` | `<SECRET_MANAGER:ksb-staging-better-auth-secret>` (`>=32` char) | `<SECRET_MANAGER:ksb-prod-better-auth-secret>` (`>=32` char) | **Requires configuration** (Secret Manager) |
| `BETTER_AUTH_URL` | Public | `"http://localhost:3000"` | `"https://<STAGING_ADMIN_DOMAIN>"` | `"https://<PROD_ADMIN_DOMAIN>"` | **Requires domain configuration** |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Public | `""` (localhost & AI Studio otomatis) | `"https://<STAGING_ADMIN_DOMAIN>"` | `"https://<PROD_ADMIN_DOMAIN>"` | **Requires domain configuration** |
| `BETTER_AUTH_RP_ID` | Public | `"localhost"` (atau `""`) | `"<STAGING_RP_DOMAIN>"` | `"<PROD_RP_DOMAIN>"` (mis. domain puncak/admin) | **Requires domain configuration** (Passkey WebAuthn) |

---

## 2. Hasil Validasi Teknis terhadap Implementasi Kode

| Area Validasi | Implementasi Aktual di Source Code | Celah / Catatan Teknis yang Teridentifikasi |
| :--- | :--- | :--- |
| **Accepted enum values** | • `KSB_REQUEST_LOG_LEVEL`: `'info'`, `'warn'`, `'error'`, `'silent'` (`startupConfig.ts:25-82`).<br>• `KSB_STORAGE_PROVIDER`: `'local'`, `'gcs'` (`startupConfig.ts:33-105`). | Sudah **fail-closed di production** (nilai tidak dikenal melempar Error saat `validateStartupEnumConfig(true)`). Di non-prod menampilkan `startup_config_warning` terdeduplikasi dan fallback ke `'info'` / `'local'`. |
| **Boolean parsing** | • `KSB_ENABLE_PHASE4_MIGRATIONS === '1'` (`database.ts`).<br>• Pembanding boolean lain menggunakan `'true'` (`DISABLE_HMR`, `KSB_REQUIRE_BOOTSTRAP_TOKEN`) atau `'1'` (`KSB_DISABLE_AUTOSTART`, `KSB_USE_AI_STUDIO_ORIGIN`). | Konsistensi campuran (`"1"` vs `"true"`); pastikan `KSB_ENABLE_PHASE4_MIGRATIONS` **selalu `"1"`** (bukan `"true"`). |
| **URL validation** | • `BETTER_AUTH_URL`: wajib diisi & ber-skema `https://` valid (non-lokal/non-privat) di production via `parseStrictOriginUrl()` (`betterAuth.ts:367-389`); `PUBLIC_APP_URL` ditolak di production dan memicu `deprecated_public_app_url` di non-prod.<br>• `BETTER_AUTH_TRUSTED_ORIGINS`: entri kosong di antara koma maupun URL cacat langsung melempar Error (`betterAuth.ts:428-446`). | Tanpa bypass `VITEST` pada `isProd: true`. Pastikan `BETTER_AUTH_URL` dan `BETTER_AUTH_TRUSTED_ORIGINS` selalu eksplisit tanpa trailing slash/path. |
| **Required environment conditions** | • `NODE_ENV=production` mewajibkan `KSB_SESSION_SECRET >= 32` (`startupConfig.ts:131-136`) dan `BETTER_AUTH_SECRET >= 32` secara **independen** serta `!== KSB_SESSION_SECRET` (`betterAuth.ts:338-350, 507-516`).<br>• Jika `KSB_BACKUP_ENCRYPTION_KEY` diisi, panjangnya wajib `>= 16` (`startupConfig.ts:138-143`). | Tidak ada lagi derivasi HMAC `BETTER_AUTH_SECRET` dari `KSB_SESSION_SECRET`. Rotasi `BETTER_AUTH_SECRET` tetap harus berhati-hati bila `ba_two_factor` sudah berisi data TOTP terenkripsi. |
| **Secret length & encoding** | • `BETTER_AUTH_SECRET`: min `32` char di production (`>= 16` di non-prod bila diisi eksplisit).<br>• `KSB_BACKUP_ENCRYPTION_KEY`: min `16` char (`scryptSync` 32-byte key derivation di `backup.ts`). | `KSB_BACKUP_ENCRYPTION_KEYS` (keyring multi-key v2) baru terdaftar di `server/security/redaction.ts` (sanitasi telemetry); parser keyring v2 di `backup.ts` masih backlog desain Phase D. |
| **Database driver compatibility** | • Runtime aktif: 100% `node:sqlite` (`DatabaseSync`, `server/db/database.ts`).<br>• `DATABASE_URL` belum dibaca oleh modul TypeScript apa pun; driver `pg` belum diinstal di `package.json`. | **Kesiapan cutover PostgreSQL**: Skema DDL tersedia (`postgresTargetSchema.ts`, `phase5xAuthPostgresSchema.ts`), tetapi lapisan async `DbClient` + adapter `pg` (Jalur A Fase 1–3) belum dibangun. Jangan aktifkan ketergantungan `DATABASE_URL` ke app sampai Fase 2–3 selesai & Cloud SQL di-provision. |
| **GCS bucket configuration** | • `KSB_GCS_MEDIA_BUCKET` dibaca di `storageProvider.ts` bersama `KSB_GCS_CREDENTIALS_JSON` / `GOOGLE_APPLICATION_CREDENTIALS`.<br>• `KSB_OFFSITE_BACKUP_BUCKET` dibaca di `backup.ts`. | Keduanya masih **fail-closed `BLOCKED`**: `GoogleCloudStorageProvider` & `uploadDailyBackupOffSite` belum memiliki klien `@google-cloud/storage` runtime. |
| **KMS resource format** | • `KSB_BACKUP_KMS_KEY` dibaca di `backup.ts` hanya dengan `.trim()` truthiness check. | Belum ada validasi regex `projects/.../locations/.../keyRings/.../cryptoKeys/...` di kode saat ini. |
| **Better Auth trusted origins** | • `resolveBetterAuthExactOrigins()` membuang wildcard `*` khusus untuk `passkey.origin` (`betterAuth.ts:460-470`). | Aman dan kompatibel dengan `@better-auth/passkey` (`verifyRegistrationResponse`/`verifyAuthenticationResponse` membutuhkan daftar origin exact). |
| **Passkey RP ID compatibility** | • `resolvePasskeyRpId()` & `validatePasskeyRpIdCandidate()` (`betterAuth.ts:232-320, 472-498`) memvalidasi hostname RFC 1123, menolak skema/port/path/wildcard, alamat IP, localhost di prod, public suffix (`co.id`, `run.app`, `<region>.run.app`), dan ketidakselarasan dengan `BETTER_AUTH_URL` / `BETTER_AUTH_TRUSTED_ORIGINS`. | Sudah divalidasi fail-fast sejak startup; tetap tidak boleh diubah sembarangan setelah admin mendaftarkan Passkey (`rpIdHash`). |

---

## 3. Pengelompokan Status Infrastruktur

### A. Ready for Development
Dapat digunakan langsung di mesin lokal / environment dev tanpa provisioning GCP tambahan:
- `TZ` (`Asia/Jakarta`)
- `KSB_REQUEST_LOG_LEVEL` (`info`)
- `VITE_GOOGLE_OAUTH_CLIENT_ID` (kosong -> fallback `firebase-applet-config.json` sudah tersedia)
- `KSB_ENABLE_PHASE4_MIGRATIONS` (`"0"` pada workspace/preview; `"1"` untuk DB uji terisolasi di luar `3000/`)
- `KSB_STORAGE_PROVIDER` (`"local"`)

### B. Requires Configuration (Untuk Staging / Production App Startup)
Harus disiapkan dan diisi pada lingkungan target (terutama Secret Manager di Cloud Run):
- `KSB_BACKUP_ENCRYPTION_KEY` (disarankan `>= 32` char acak; wajib `>= 16` char bila diisi)
- `BETTER_AUTH_SECRET` (`>= 32` char acak kriptografis; terpisah dari `KSB_SESSION_SECRET`)
- `KSB_ENABLE_PHASE4_MIGRATIONS` (`"1"` saat menjalankan SQLite terisolasi non-preview di container)

### C. Requires Domain Configuration (Prasyarat Stage C / Staging / Production WebAuthn & HTTPS)
Membutuhkan keputusan hostname/domain resmi (`HTTPS`) untuk callback, validasi CSRF/Origin Better Auth, dan WebAuthn Passkey:
- `BETTER_AUTH_URL` (`https://<DOMAIN_ADMIN>`)
- `BETTER_AUTH_TRUSTED_ORIGINS` (`https://<DOMAIN_ADMIN>[,...]`)
- `BETTER_AUTH_RP_ID` (`<HOSTNAME_ATAU_REGISTRABLE_DOMAIN>`, mis. `kitasiapbantu.id`)
- *(Opsional sinkronisasi)*: Jika domain produksi baru ditambahkan, origin tersebut juga harus didaftarkan di **Authorized JavaScript Origins** Google OAuth Client (`VITE_GOOGLE_OAUTH_CLIENT_ID`) agar Google Sheets client-side tetap berfungsi.

### D. Requires Google Cloud Provisioning (Belum Tersedia / `BLOCKED` di Codebase Saat Ini)
Memerlukan project GCP + Billing + Region `asia-southeast2` + IAM + **implementasi driver/SDK di fase infrastruktur berikutnya** sebelum variabel ini aktif bekerja di runtime:
- `DATABASE_URL` — menunggu provisioning **Cloud SQL PostgreSQL 16** + Secret Manager + implementasi **Jalur A Fase 1–3 (`pg` driver & async `DbClient`)**.
- `KSB_GCS_MEDIA_BUCKET` (bersama `KSB_STORAGE_PROVIDER="gcs"`) — menunggu provisioning **GCS Bucket Media** + IAM + implementasi runtime `@google-cloud/storage` pada `GoogleCloudStorageProvider`.
- `KSB_OFFSITE_BACKUP_BUCKET` & `KSB_BACKUP_KMS_KEY` — menunggu provisioning **GCS Bucket Backup + Cloud KMS CMEK** + IAM + implementasi SDK upload pada `uploadDailyBackupOffSite()`.

### E. Blocked Pending Security Verification / Dependency Notes
- **Peralihan ke `KSB_STORAGE_PROVIDER="gcs"`**: **DIBLOKIR** pada codebase saat ini karena melempar `CloudStorageUnconfiguredError` pada seluruh operasi media (`storageProvider.ts:367-376`).
- **Aktivasi `deploy/cloudrun.service.yaml` apa adanya**: **DIBLOKIR** hingga 6 secret di Secret Manager (termasuk `ksb-cloudsql-database-url`) dan Cloud SQL/driver `pg` benar-benar tersedia, serta ditambahkan `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, dan `BETTER_AUTH_RP_ID` sebelum Stage C diaktifkan di production.
