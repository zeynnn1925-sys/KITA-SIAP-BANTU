# ENVIRONMENT VARIABLE REFERENCE — KITA SIAP BANTU

Dokumen ini merupakan referensi konfigurasi terverifikasi berdasarkan **audit read-only source code aktual** sebelum melanjutkan ke Stage C. Tidak ada asumsi yang digunakan; seluruh lokasi baris, aturan validasi, default, dan perilaku *fail-closed* merujuk langsung pada kode sumber di repositori ini.

---

## Ringkasan 14 Environment Variables yang Diaudit

| # | Variable | Digunakan di Runtime Saat Ini? | Wajib / Opsional | Klasifikasi | Status Kesiapan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `TZ` | Ya (OS / Node.js / Container) | Opsional (direkomendasikan) | Public Config | Ready for development |
| 2 | `KSB_REQUEST_LOG_LEVEL` | Ya (`server/security/logger.ts`) | Opsional | Public Config | Ready for development |
| 3 | `KSB_BACKUP_ENCRYPTION_KEY` | Ya (`server/db/backup.ts`, `startupConfig.ts`) | Opsional (Dev) / Direkomendasikan (Prod; wajib `>=16` char bila diisi) | **SECRET** | Requires configuration (Secret Manager di Prod) |
| 4 | `VITE_GOOGLE_OAUTH_CLIENT_ID` | Ya (`src/lib/googleAuth.ts`) | Opsional (fallback ke `firebase-applet-config.json`) | Public Config | Ready for development / Requires configuration bila override |
| 5 | `KSB_ENABLE_PHASE4_MIGRATIONS` | Ya (`server/db/database.ts`) | Opsional (`"0"` Dev, `"1"` Dedicated/Prod DB) | Public Config | Ready for development / Requires configuration di Prod |
| 6 | `KSB_STORAGE_PROVIDER` | Ya (`server/storage/storageProvider.ts`) | Opsional (default `"local"`) | Public Config | `"local"` Ready; `"gcs"` **BLOCKED** (Phase 4 SDK & GCP) |
| 7 | `KSB_GCS_MEDIA_BUCKET` | Ya (dibaca constructor, adapter **BLOCKED**) | Opsional (wajib jika `"gcs"` aktif nanti) | Public Config | Requires Google Cloud provisioning (+ aktivasi SDK) |
| 8 | `KSB_OFFSITE_BACKUP_BUCKET` | Ya (status & upload check, adapter **BLOCKED**) | Opsional (wajib untuk off-site DR) | Public Config | Requires Google Cloud provisioning (+ aktivasi SDK) |
| 9 | `KSB_BACKUP_KMS_KEY` | Ya (status & upload check, adapter **BLOCKED**) | Opsional (wajib bersama off-site bucket) | Public Resource ID | Requires Google Cloud provisioning (+ aktivasi SDK) |
| 10 | `DATABASE_URL` | **Belum** dibaca kode `.ts` (hanya template & docs) | Belum aktif di runtime SQLite; wajib saat cutover PostgreSQL | **SECRET** (URI kredensial DB) | Requires Google Cloud provisioning (+ Jalur A Fase 1–3) |
| 11 | `BETTER_AUTH_SECRET` | Ya (`server/auth/betterAuth.ts`, `server.ts`) | Wajib di Prod (kecuali `KSB_SESSION_SECRET >= 32` char terisi) | **SECRET** | Requires configuration (Secret Manager di Prod) |
| 12 | `BETTER_AUTH_TRUSTED_ORIGINS` | Ya (`server/auth/betterAuth.ts`) | Opsional (direkomendasikan eksplisit di Staging/Prod) | Public Config | Requires domain configuration (Staging/Prod) |
| 13 | `BETTER_AUTH_URL` | Ya (`server/auth/betterAuth.ts`, `server.ts`) | Opsional (Dev) / **Sangat krusial di Prod** (`https://`) | Public Config | Requires domain configuration (Staging/Prod) |
| 14 | `BETTER_AUTH_RP_ID` | Ya (`server/auth/betterAuth.ts`) | Opsional (default hostname dari `BETTER_AUTH_URL`) | Public Config | Requires domain configuration (Passkey Prod) |

---

## Rincian Teknis per Environment Variable

> **Catatan Keamanan**: Seluruh contoh di bawah memakai nilai non-rahasia / placeholder ilustratif saja. Jangan pernah menaruh secret asli di file `.env` yang tersimpan di Git atau pada variabel `VITE_*`.

---

### 1. `TZ`

1. **Benar-benar digunakan?**: **Ya (di level container/OS/Node.js runtime)**, tidak dibaca melalui `process.env.TZ` di kode TypeScript aplikasi. Helper tanggal bisnis `server/utils/time.ts:1-12` secara eksplisit memformat `Asia/Jakarta` melalui `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })`, sehingga tanggal transaksi `getJakartaTodayISO()` tetap WIB meskipun `TZ` berbeda; namun fungsi waktu Node.js standar, SQLite `'localtime'`, dan timestamp lokal proses tetap mengikuti `TZ`.
2. **File dan baris kode**:
   - `Dockerfile:23` (`ENV TZ=Asia/Jakarta`)
   - `deploy/cloudrun.service.yaml:35-36` (`TZ="Asia/Jakarta"`)
   - `.env.example:4` (`TZ="Asia/Jakarta"`)
3. **Wajib atau opsional?**: **Opsional** (sudah ditanamkan di `Dockerfile` & template Cloud Run).
4. **Format nilai yang benar**: Nama zona waktu IANA yang valid, mis. `Asia/Jakarta`.
5. **Contoh nilai development**: `Asia/Jakarta`
6. **Contoh nilai staging**: `Asia/Jakarta`
7. **Contoh nilai production**: `Asia/Jakarta`
8. **Default value**: Di `Dockerfile` & `.env.example`: `Asia/Jakarta`. Jika dijalankan langsung di OS tanpa `Dockerfile`, mengikuti timezone host.
9. **Risiko jika kosong atau salah**: Penjadwal backup harian, log timestamp lokal non-ISO, atau operasi OS yang mengandalkan timezone default host bisa bergeser ke UTC/PST bila runtime di luar container. Nilai salah dapat membuat `Intl`/OS fallback ke UTC.
10. **Secret atau public configuration?**: **Public configuration**.

---

### 2. `KSB_REQUEST_LOG_LEVEL`

1. **Benar-benar digunakan?**: **Ya**.
2. **File dan baris kode**:
   - `server/security/logger.ts:52-56` (`logEvent`)
   - `.env.example:5`
3. **Wajib atau opsional?**: **Opsional**.
4. **Format nilai yang benar**: String lowercase (di-`trim().toLowerCase()`):
   - Nilai yang dikenal eksplisit oleh kode: `'silent'`, `'error'`, `'warn'`, `'info'`.
   - *Catatan*: Level `'debug'` **tidak tersedia** pada `logEvent(level: 'info' | 'warn' | 'error')`; nilai lain selain `'silent'|'error'|'warn'` diperlakukan sama seperti `'info'` (menampilkan semua log `info`, `warn`, `error`).
5. **Contoh nilai development**: `info`
6. **Contoh nilai staging**: `info`
7. **Contoh nilai production**: `info` (atau `warn` jika ingin mengurangi volume log 2xx/3xx)
8. **Default value**: Kosong (`""`) -> mencatat `info`, `warn`, dan `error` di runtime normal; khusus saat `VITEST === 'true'` dan `KSB_REQUEST_LOG_LEVEL` kosong, log `info` ditekan (`logger.ts:56`).
9. **Risiko jika kosong atau salah**:
   - Jika diset `"silent"` di production: membungkam seluruh JSON log HTTP, Sentinel security alert, dan Better Auth warn/error sehingga Cloud Logging buta insiden.
   - Jika typo (mis. `"warning"` atau `"err"`): tidak cocok dengan cabang `'warn'`/`'error'` dan diam-diam jatuh ke mode penuh (`info`+`warn`+`error`).
10. **Secret atau public configuration?**: **Public configuration**.

---

### 3. `KSB_BACKUP_ENCRYPTION_KEY`

1. **Benar-benar digunakan?**: **Ya**. Mengaktifkan enkripsi terautentikasi AES-256-GCM (key diturunkan via `crypto.scryptSync(raw, 'ksb-backup-aes-gcm-v1', 32)`) untuk cadangan harian lokal `.json.enc` dan endpoint `/api/admin/backup/export?encrypted=1`.
2. **File dan baris kode**:
   - `server/db/backup.ts:87-106` (`resolveBackupEncryptionKey`, `isEncryptedBackupConfigured`)
   - `server/auth.ts:176` -> `server/security/startupConfig.ts:47-52` (`assertProductionSecurityConfig`)
   - `server/sentinel/sanitizer.ts:100, 133` (pemeriksaan redaksi secret telemetry)
   - `server.ts:765` (peringatan startup scheduler di production), `server.ts:3250, 3268-3274, 3302`
   - `deploy/cloudrun.service.yaml:56-60` (Secret Manager `ksb-backup-encryption-key`)
   - `.env.example:28-30`
3. **Wajib atau opsional?**:
   - **Development**: Opsional.
   - **Production**: **Kondisional / Sangat direkomendasikan**. Jika dibiarkan kosong, server tetap berjalan dengan log warning `backup_encryption_unconfigured` (`server.ts:765`), **tetapi** jika diisi dengan panjang `< 16` karakter pada `NODE_ENV=production`, startup **dibatalkan secara fatal** (`startupConfig.ts:48-51`).
4. **Format nilai yang benar**: String UTF-8 acak berentropi tinggi minimal **16 karakter** (direkomendasikan `>= 32` karakter / 64 hex atau base64url dari Secret Manager). Di-`trim()` sebelum derivasi `scrypt`.
5. **Contoh nilai development**: `<DEV_BACKUP_KEY_MIN_16_CHARS_OR_EMPTY>` (atau dikosongkan bila tidak menguji backup terenkripsi)
6. **Contoh nilai staging**: `<SECRET_MANAGER:ksb-staging-backup-encryption-key (min 32 char random)>`
7. **Contoh nilai production**: `<SECRET_MANAGER:ksb-backup-encryption-key (min 32 char random)>`
8. **Default value**: Kosong (`""` -> enkripsi backup tidak aktif; `isEncryptedBackupConfigured() === false`).
9. **Risiko jika kosong atau salah**:
   - **Kosong di production**: Backup harian JSON lokal tersimpan tanpa enkripsi payload (plaintext JSON `0o600`), endpoint `/api/admin/backup/export?encrypted=1` gagal `400`, dan `uploadDailyBackupOffSite()` menolak mengirim payload tak terenkripsi.
   - **Panjang `< 16` karakter**: Gagal fatal saat boot production dan melempar error di `resolveBackupEncryptionKey()`.
   - **Diganti tanpa arsip kunci lama**: File `.json.enc` lama tidak akan dapat didekripsi lagi.
10. **Secret atau public configuration?**: **SECRET** (wajib di Secret Manager; disanitasi di `sanitizer.ts`).

---

### 4. `VITE_GOOGLE_OAUTH_CLIENT_ID`

1. **Benar-benar digunakan?**: **Ya**, pada frontend Vite saat waktu build/dev (`import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID`).
2. **File dan baris kode**:
   - `src/lib/googleAuth.ts:56-62` (`getOAuthClientId`)
   - Fallback default: `firebase-applet-config.json:9` (`oAuthClientId`)
   - `.env.example:55`
3. **Wajib atau opsional?**: **Opsional** sebagai override. Jika kosong, `getOAuthClientId()` otomatis menggunakan `firebaseConfig.oAuthClientId` dari `firebase-applet-config.json`.
4. **Format nilai yang benar**: Google OAuth 2.0 Web Client ID berformat `<NUMERIC_PROJECT_NUMBER>-<CLIENT_HASH>.apps.googleusercontent.com`. **Catatan Vite**: variabel ini disematkan secara statis ke bundle frontend saat `vite build` (`npm run build`), bukan dibaca dinamis saat `node dist-server/server.mjs` start.
5. **Contoh nilai development**: `""` (memakai fallback `firebase-applet-config.json`) atau `<PROJECT_NUM>-<DEV_CLIENT_HASH>.apps.googleusercontent.com`
6. **Contoh nilai staging**: `<PROJECT_NUM>-<STAGING_CLIENT_HASH>.apps.googleusercontent.com`
7. **Contoh nilai production**: `<PROJECT_NUM>-<PROD_CLIENT_HASH>.apps.googleusercontent.com` (atau mempertahankan client ID terverifikasi jika origin domain didaftarkan di Google Cloud OAuth Consent / Authorized JavaScript Origins)
8. **Default value**: `""` -> jatuh kembali ke `firebase-applet-config.json:9`.
9. **Risiko jika kosong atau salah**:
   - Jika kosong *dan* `firebase-applet-config.json` tidak memuat `oAuthClientId`: `googleSignIn()` gagal dengan error `'Google OAuth Client ID belum dikonfigurasi.'`.
   - Jika salah / tidak terdaftar *Authorized JavaScript Origins* untuk domain aktif di Google Cloud Console: popup Google Identity Services (GIS) menolak otorisasi (`redirect_uri_mismatch` / `origin_mismatch`), mengganggu koneksi Sheets client-side.
   - Jika diubah hanya di runtime container tanpa membangun ulang `dist/`: frontend tetap memakai nilai saat `npm run build`.
10. **Secret atau public configuration?**: **Public configuration** (OAuth 2.0 public Web Client ID untuk alur client-side GIS; tidak menggunakan Client Secret).

---

### 5. `KSB_ENABLE_PHASE4_MIGRATIONS`

1. **Benar-benar digunakan?**: **Ya**.
2. **File dan baris kode**:
   - `server/db/database.ts:809-814` (`getDb`)
   - Guard proteksi preview: `server/db/migrationEngine.ts:37-58` (`isProtectedLivePreviewPath`)
   - `deploy/cloudrun.service.yaml:39-40` (`value: "1"`)
   - `.env.example:61-63`
3. **Wajib atau opsional?**: **Opsional** (default `"0"` di development lokal; `"1"` di template Cloud Run `deploy/cloudrun.service.yaml`).
4. **Format nilai yang benar**: String eksak `"1"` untuk mengaktifkan. **Pengecekan ketat** memakai `=== '1'` (`database.ts:810`), sehingga `"true"`, `"yes"`, atau `"on"` dianggap nonaktif.
5. **Contoh nilai development**: `"0"` (default aman di `.env.example`; khusus untuk jalur DB non-preview)
6. **Contoh nilai staging**: `"1"` (pada instance DB staging khusus, bukan `3000/`)
7. **Contoh nilai production**: `"1"` (saat masih memakai SQLite persisten; untuk PostgreSQL nantinya menggunakan skema migrasi Postgres)
8. **Default value**: Tidak diset / `"0"` -> hanya migrasi `001`–`008` yang dijalankan oleh `getDb()`.
9. **Risiko jika kosong atau salah**:
   - Jika tidak `"1"` pada DB baru yang memerlukan tabel Phase 3/4 (`payment_ledger`, `order_media`, `operator_users`, `sentinel_*`): tabel `009`–`014` tidak otomatis terbuat saat `getDb()` pertama kali dipanggil.
   - **Penting (Stage B)**: Flag ini hanya menjalankan `bootstrapPhase4Schema(db)` (`009`–`014`), **bukan** migrasi Stage B Phase 5X (`015`–`016`). Selain itu `isProtectedLivePreviewPath` selalu memblokir migrasi pada `/app/applet/3000/`.
10. **Secret atau public configuration?**: **Public configuration**.

---

### 6. `KSB_STORAGE_PROVIDER`

1. **Benar-benar digunakan?**: **Ya**. Menentukan provider media order (upload bukti/foto) di `resolveActiveStorageProvider()`.
2. **File dan baris kode**:
   - `server/storage/storageProvider.ts:563-571` (`resolveActiveStorageProvider`)
   - `deploy/cloudrun.service.yaml:41-42` (`value: "local"`)
   - `.env.example:66`
3. **Wajib atau opsional?**: **Opsional** (default `"local"`).
4. **Format nilai yang benar**: Enum string lowercase (di-`trim().toLowerCase()`): `"local"` atau `"gcs"`. Nilai lain apa pun diam-diam jatuh kembali ke `"local"` (`LocalStorageProvider` di `<KSB_DATA_DIR>/media`).
5. **Contoh nilai development**: `"local"`
6. **Contoh nilai staging**: `"local"` (saat ini; `"gcs"` belum aktif di SDK runtime)
7. **Contoh nilai production**: `"local"` (selama masih menggunakan volume persisten `/mnt/ksb-data` dan sebelum SDK GCS Phase 4 diaktifkan)
8. **Default value**: `"local"`.
9. **Risiko jika kosong atau salah**:
   - **Jika diset `"gcs"` pada codebase saat ini**: `GoogleCloudStorageProvider.assertConfigured()` (`storageProvider.ts:367-376`) **selalu melempar `CloudStorageUnconfiguredError` (`BLOCKED`)**, membuat seluruh upload/baca/hapus media order gagal *fail-closed* karena SDK `@google-cloud/storage` belum diintegrasikan pada codebase.
   - Jika diset nilai salah (mis. `"s3"` atau `"gcp"`): diam-diam jatuh ke `"local"` tanpa error startup.
10. **Secret atau public configuration?**: **Public configuration**.

---

### 7. `KSB_GCS_MEDIA_BUCKET`

1. **Benar-benar digunakan?**: **Ya**, dibaca oleh `GoogleCloudStorageProvider` saat `KSB_STORAGE_PROVIDER === 'gcs'`, namun eksekusi runtime bucket GCS saat ini sengaja diblokir (`BLOCKED`) menunggu provisioning Phase 4 & integrasi SDK.
2. **File dan baris kode**:
   - `server/storage/storageProvider.ts:358-375` (`GoogleCloudStorageProvider`)
   - `deploy/CLOUD_SQL_GCS_SETUP_RUNBOOK.md:18`
   - `.env.example:67`
3. **Wajib atau opsional?**: **Opsional** saat `KSB_STORAGE_PROVIDER="local"`; **Wajib** bersama kredensial (`KSB_GCS_CREDENTIALS_JSON` atau `GOOGLE_APPLICATION_CREDENTIALS`) bila kelak mode `"gcs"` diaktifkan.
4. **Format nilai yang benar**: Nama bucket GCS murni **tanpa** prefix `gs://` dan tanpa trailing slash (3–63 karakter huruf kecil, angka, `-`, `_`, mis. `ksb-prod-order-media`).
5. **Contoh nilai development**: `""` (kosong, pakai `local`)
6. **Contoh nilai staging**: `<KSB_STAGING_MEDIA_BUCKET_NAME>` (setelah bucket staging dibuat & SDK diaktifkan)
7. **Contoh nilai production**: `<KSB_PROD_MEDIA_BUCKET_NAME>` (mis. `ksb-prod-order-media` setelah provisioning GCP)
8. **Default value**: `""`.
9. **Risiko jika kosong atau salah**: Saat `KSB_STORAGE_PROVIDER="gcs"`, nilai kosong menyebabkan `CloudStorageUnconfiguredError`. Bahkan saat terisi, kode saat ini tetap melempar `CloudStorageUnconfiguredError` (`menunggu provisioning Phase 4`) hingga integrasi `@google-cloud/storage` diimplementasikan. Perhatikan pula `storageProvider.ts:363` memeriksa `KSB_GCS_CREDENTIALS_JSON` atau `GOOGLE_APPLICATION_CREDENTIALS` (belum memakai Metadata Workload Identity tanpa env kredensial).
10. **Secret atau public configuration?**: **Public configuration** (nama bucket; kredensial aksesnya terpisah).

---

### 8. `KSB_OFFSITE_BACKUP_BUCKET`

1. **Benar-benar digunakan?**: **Ya**, dibaca untuk mengevaluasi kesiapan dan menolak/mengizinkan off-site backup upload.
2. **File dan baris kode**:
   - `server/db/backup.ts:480-489` (`uploadDailyBackupOffSite`)
   - `server/db/backup.ts:724-745` (`getOffSiteBackupConfigStatus`)
   - `deploy/CLOUD_SQL_GCS_SETUP_RUNBOOK.md:19`
   - `.env.example:70`
3. **Wajib atau opsional?**: **Opsional** (belum aktif untuk eksekusi runtime otomatis; modul off-site backup masih berstatus `BLOCKED`).
4. **Format nilai yang benar**: Nama bucket GCS murni tanpa `gs://` (mis. `ksb-prod-backups-enc`). Kode saat ini hanya memeriksa truthiness (`.trim()` non-kosong), belum memvalidasi pola DNS/bucket GCS.
5. **Contoh nilai development**: `""`
6. **Contoh nilai staging**: `<KSB_STAGING_OFFSITE_BACKUP_BUCKET>` (menunggu provisioning GCS + KMS + aktivasi SDK)
7. **Contoh nilai production**: `<KSB_PROD_OFFSITE_BACKUP_BUCKET>` (menunggu provisioning GCS + KMS + aktivasi SDK)
8. **Default value**: `""`.
9. **Risiko jika kosong atau salah**: Laporan `getBackupReadinessSummary()` melaporkan `offSite.status: 'BLOCKED'`, dan pemanggilan `uploadDailyBackupOffSite()` tanpa custom sink melempar `UnconfiguredOffSiteBackupError`. Bahkan jika sudah terisi, `getOffSiteBackupConfigStatus()` tetap mengembalikan `status: 'BLOCKED'` hingga SDK GCS + Cloud KMS + IAM diaktifkan.
10. **Secret atau public configuration?**: **Public configuration**.

---

### 9. `KSB_BACKUP_KMS_KEY`

1. **Benar-benar digunakan?**: **Ya**, berpasangan dengan `KSB_OFFSITE_BACKUP_BUCKET` dalam validasi status & upload off-site backup.
2. **File dan baris kode**:
   - `server/db/backup.ts:481-486` (`uploadDailyBackupOffSite`)
   - `server/db/backup.ts:725-745` (`getOffSiteBackupConfigStatus`)
   - `deploy/CLOUD_SQL_GCS_SETUP_RUNBOOK.md:19`
   - `.env.example:71`
3. **Wajib atau opsional?**: **Opsional** (belum aktif; terikat status `BLOCKED` bersama `KSB_OFFSITE_BACKUP_BUCKET`).
4. **Format nilai yang benar**: Full Google Cloud KMS CryptoKey resource name:
   `projects/<GCP_PROJECT_ID>/locations/asia-southeast2/keyRings/<KEY_RING>/cryptoKeys/<KEY_NAME>`
   *(Catatan: Kode `backup.ts` baru memeriksa truthiness string non-kosong dan belum melakukan validasi regex format resource KMS).*
5. **Contoh nilai development**: `""`
6. **Contoh nilai staging**: `projects/<STAGING_PROJECT_ID>/locations/asia-southeast2/keyRings/ksb-staging-ring/cryptoKeys/backup-key`
7. **Contoh nilai production**: `projects/<PROD_PROJECT_ID>/locations/asia-southeast2/keyRings/ksb-prod-ring/cryptoKeys/backup-key`
8. **Default value**: `""`.
9. **Risiko jika kosong atau salah**: Jika salah satu dari `KSB_OFFSITE_BACKUP_BUCKET` atau `KSB_BACKUP_KMS_KEY` kosong, status kesiapan tetap `BLOCKED`. Jika format resource KMS salah saat integrasi Cloud Storage CMEK nanti diaktifkan, upload off-site akan ditolak oleh Cloud Storage/KMS API (`PERMISSION_DENIED` / `INVALID_ARGUMENT`).
10. **Secret atau public configuration?**: **Public resource identifier** (akses kriptografi dikontrol oleh Cloud IAM Service Account, bukan isi kunci).

---

### 10. `DATABASE_URL`

1. **Benar-benar digunakan?**: **BELUM digunakan di kode TypeScript runtime mana pun**. Seluruh database runtime saat ini 100% menggunakan `node:sqlite` (`DatabaseSync` pada `<KSB_DATA_DIR>/ksb_ops.sqlite`), dan tidak ada driver `pg` di `package.json`. Variabel ini disiapkan di template Cloud Run & `.env.example` untuk target cutover Cloud SQL PostgreSQL 16 (Jalur A Fase 1–4).
2. **File dan baris kode yang merujuknya**:
   - `.env.example:74`
   - `deploy/cloudrun.service.yaml:76-80` (merujuk Secret Manager `ksb-cloudsql-database-url`)
   - `deploy/DEPLOYMENT_AND_ROLLBACK_RUNBOOK.md:54` (dokumentasi runbook PITR Cloud SQL)
   - Skema target terkait: `server/db/migrations/postgresTargetSchema.ts` dan `server/db/migrations/phase5xAuthPostgresSchema.ts`
3. **Wajib atau opsional?**: **Opsional / Tidak berdampak saat ini** (selama masih driver `node:sqlite`); akan menjadi **Wajib** di staging/production setelah driver PostgreSQL (Jalur A Fase 2–3) diimplementasikan dan Cloud SQL di-provision.
4. **Format nilai yang benar (untuk PostgreSQL nanti)**:
   - Cloud Run Unix Socket (Cloud SQL Auth Proxy): `postgresql://<DB_USER>:<URL_ENCODED_PASSWORD>@/<DB_NAME>?host=/cloudsql/<GCP_PROJECT_ID>:asia-southeast2:<CLOUD_SQL_INSTANCE>`
   - TCP + TLS: `postgresql://<DB_USER>:<URL_ENCODED_PASSWORD>@<HOST>:5432/<DB_NAME>?sslmode=require`
5. **Contoh nilai development**: `""` (kosong saat memakai SQLite lokal; bila kelak menguji Postgres lokal: `postgresql://<DEV_USER>:<DEV_PASS>@127.0.0.1:5432/ksb_dev`)
6. **Contoh nilai staging**: `<SECRET_MANAGER:ksb-staging-database-url>` (`postgresql://<USER>:<PASS>@/<DB>?host=/cloudsql/<PROJECT>:asia-southeast2:<STAGING_PG_INSTANCE>`)
7. **Contoh nilai production**: `<SECRET_MANAGER:ksb-cloudsql-database-url>` (`postgresql://<USER>:<PASS>@/<DB>?host=/cloudsql/<PROJECT>:asia-southeast2:<PROD_PG_INSTANCE>`)
8. **Default value**: `""` (runtime saat ini mengabaikannya dan membuka `<KSB_DATA_DIR>/ksb_ops.sqlite`).
9. **Risiko jika kosong atau salah**:
   - **Saat ini (SQLite)**: Tidak ada risiko runtime; mengisi `DATABASE_URL` sekarang **tidak** mengalihkan database ke PostgreSQL dan tetap memicu `deploy/cloudrun.service.yaml` gagal deploy apabila secret `ksb-cloudsql-database-url` direferensikan sebelum dibuat di Secret Manager.
   - **Setelah cutover Postgres**: Nilai kosong/salah menyebabkan kegagalan koneksi DB saat startup (`/api/ready` gagal). Juga berisiko kebocoran kredensial jika string koneksi dicetak ke log tanpa redaksi (saat ini pola URI `postgresql://user:pass@` sudah disanitasi oleh `server/sentinel/sanitizer.ts:15-18`).
10. **Secret atau public configuration?**: **SECRET** (memuat username & password koneksi database; wajib disimpan di Secret Manager).

---

### 11. `BETTER_AUTH_SECRET`

1. **Benar-benar digunakan?**: **Ya**, untuk penandatanganan sesi, token verifikasi, dan enkripsi simetris rahasia 2FA/OAuth pada `better-auth` (`Stage B`).
2. **File dan baris kode**:
   - `server.ts:227-235` -> `validateBetterAuthSecurityConfig`
   - `server/auth/betterAuth.ts:54-96` (`resolveBetterAuthSecret`)
   - `server/auth/betterAuth.ts:98-116` (`validateBetterAuthSecurityConfig`)
   - `server/auth/betterAuth.ts:208, 218` (`createBetterAuthConfig`)
   - `.github/workflows/docker-ci.yml:70`
   - `.env.example:80-82`
3. **Wajib atau opsional?**:
   - **Development / Test**: Opsional (jika kosong dan `KSB_SESSION_SECRET` juga kosong, menghasilkan kunci acak in-memory per proses `ephemeralDevAuthSecret`).
   - **Production (`NODE_ENV=production`)**: **Wajib minimal 32 karakter**, ATAU boleh dikosongkan **hanya jika** `KSB_SESSION_SECRET` diisi minimal 32 karakter (membentuk kunci deterministik melalui `HMAC-SHA256(KSB_SESSION_SECRET, 'ksb-better-auth-secret-v1')`). Jika `BETTER_AUTH_SECRET` diisi namun panjangnya `1..31` karakter di production, aplikasi **selalu gagal startup (fail-fast)** meskipun `KSB_SESSION_SECRET` valid.
4. **Format nilai yang benar**: String UTF-8 / hex / base64url acak minimal **32 karakter** (disarankan >= 48–64 karakter dari `openssl rand -hex 32`), tanpa spasi tepi.
5. **Contoh nilai development**: `<DEV_LOCAL_SECRET_MIN_32_CHARS>` (atau kosong agar pakai fallback dev)
6. **Contoh nilai staging**: `<SECRET_MANAGER:ksb-staging-better-auth-secret (min 32 char random)>`
7. **Contoh nilai production**: `<SECRET_MANAGER:ksb-prod-better-auth-secret (min 32 char random)>` (disarankan terpisah dari `KSB_SESSION_SECRET` untuk isolasi domain kriptografi)
8. **Default value**: Tidak ada nilai statis! Dev fallback ke HMAC(`KSB_SESSION_SECRET`) lalu `crypto.randomBytes(32).toString('hex')` in-memory; **Production tidak memiliki fallback default sama sekali** (gagal fatal jika keduanya kosong).
9. **Risiko jika kosong atau salah**:
   - Kosong bersama `KSB_SESSION_SECRET` atau `< 32` char di production -> proses server crash fail-fast saat startup (`throw new Error`).
   - Kosong di dev (tanpa `KSB_SESSION_SECRET`) -> cookie sesi `ksb_ba` dan rahasia `ba_two_factor` terenkripsi tidak bertahan saat restart server.
   - Berubah setelah `ba_two_factor` berisi data -> secret TOTP terenkripsi lama gagal didekripsi (`symmetricDecrypt`).
10. **Secret atau public configuration?**: **SECRET** (kritis; tidak boleh muncul di `VITE_*`, Git, maupun log).

---

### 12. `BETTER_AUTH_TRUSTED_ORIGINS`

1. **Benar-benar digunakan?**: **Ya**, mengonfigurasi whitelist origin Better Auth (`trustedOrigins`) dan diekstrak menjadi daftar origin eksak untuk verifikasi WebAuthn/Passkey (`passkeyOrigins`, menyaring wildcard `*`).
2. **File dan baris kode**:
   - `server/auth/betterAuth.ts:149-184` (`resolveBetterAuthTrustedOrigins`, `resolveBetterAuthExactOrigins`)
   - `server/auth/betterAuth.ts:209-212, 221, 424`
   - `.env.example:84`
3. **Wajib atau opsional?**: **Opsional** secara tipe (otomatis selalu menyertakan `BETTER_AUTH_URL`), namun **direkomendasikan eksplisit di Staging/Production** jika ada beberapa hostname/origin akses admin yang sah.
4. **Format nilai yang benar**: Daftar origin dipisahkan koma (`,`), setiap item berformat `http://host[:port]` atau `https://host[:port]` (di-normalisasi via `new URL(part).origin`, tanpa path/trailing slash). Di non-prod, wildcard `http://localhost:*` & `http://127.0.0.1:*` ditambah otomatis untuk `trustedOrigins` Better Auth (tetapi **dibuang** dari `passkey.origin` oleh `resolveBetterAuthExactOrigins`).
5. **Contoh nilai development**: `""` (otomatis sudah mencakup `localhost:3000`, `127.0.0.1:3000`, dan AI Studio dev/shared origins saat `!isProd`)
6. **Contoh nilai staging**: `https://staging-admin.kitasiapbantu.id`
7. **Contoh nilai production**: `https://admin.kitasiapbantu.id` (atau daftar koma jika ada beberapa origin resmi: `https://admin.kitasiapbantu.id,https://ops.kitasiapbantu.id`)
8. **Default value**: Hasil dari `[resolveBetterAuthBaseUrl(isProd)]` di production; di non-prod ditambah `http://localhost:3000`, `http://127.0.0.1:3000`, AI Studio origins, dan wildcard localhost.
9. **Risiko jika kosong atau salah**:
   - Jika origin yang dipakai admin di browser (mis. domain khusus atau URL Cloud Run) tidak cocok dengan `BETTER_AUTH_URL` maupun `BETTER_AUTH_TRUSTED_ORIGINS`, Better Auth menolak request mutasi (`403` invalid origin) dan upacara Passkey gagal pada pemeriksaan `expectedOrigin`.
   - Entry dengan sintaks URL rusak diam-diam diabaikan oleh `normalizeOrigin()` (`betterAuth.ts:33-45`).
10. **Secret atau public configuration?**: **Public configuration**.

---

### 13. `BETTER_AUTH_URL`

1. **Benar-benar digunakan?**: **Ya**, menentukan `baseURL` kanonik Better Auth, asal default `trustedOrigins`, serta sumber penurunan default `BETTER_AUTH_RP_ID`.
2. **File dan baris kode**:
   - `server.ts:233` -> `validateBetterAuthSecurityConfig`
   - `server/auth/betterAuth.ts:118-132` (`validateBetterAuthSecurityConfig`)
   - `server/auth/betterAuth.ts:135-147` (`resolveBetterAuthBaseUrl`)
   - `server/auth/betterAuth.ts:207, 219`
   - `.github/workflows/docker-ci.yml:71`
   - `.env.example:83`
3. **Wajib atau opsional?**:
   - **Development**: Opsional (default `http://localhost:${PORT}`, atau `PUBLIC_APP_URL`, atau `AI_STUDIO_DEV_ORIGIN` bila `KSB_USE_AI_STUDIO_ORIGIN=1`).
   - **Production (`NODE_ENV=production`)**: Secara teknis opsional dalam kode (`if (rawUrl)`), **tetapi secara fungsional wajib** diisi origin HTTPS produksi agar tidak fallback ke `http://localhost:8080`.
4. **Format nilai yang benar**: Origin URL valid `https://<HOST>` di production (`http://` hanya diizinkan oleh validator untuk `localhost` atau `127.0.0.1` pada `betterAuth.ts:125-131`). Path/query diabaikan oleh `normalizeOrigin()` sehingga hanya skema+host+port yang diambil; basePath selalu `/api/auth`.
5. **Contoh nilai development**: `http://localhost:3000` (atau `""`)
6. **Contoh nilai staging**: `https://staging-admin.kitasiapbantu.id` (atau URL layanan Cloud Run staging `https://<CLOUD_RUN_STAGING_HOST>`)
7. **Contoh nilai production**: `https://admin.kitasiapbantu.id`
8. **Default value**: Dicek berurutan (`betterAuth.ts:136-146`): `BETTER_AUTH_URL` -> `PUBLIC_APP_URL` *(catatan: `.env.example` memakai `PUBLIC_BASE_URL`, bukan `PUBLIC_APP_URL`)* -> (`!isProd && KSB_USE_AI_STUDIO_ORIGIN === '1'` -> AI Studio dev origin) -> `http://localhost:${PORT || 3000}`.
9. **Risiko jika kosong atau salah**:
   - Kosong di production (dan `PUBLIC_APP_URL` kosong) -> `baseURL` menjadi `http://localhost:8080` sehingga callback/origin check dan fallback `rpID` menjadi `localhost` (merusak Passkey di browser produksi).
   - Diisi `http://` untuk domain non-localhost saat `NODE_ENV=production` -> startup crash fail-fast (`BETTER_AUTH_URL wajib menggunakan HTTPS`).
   - Format URL tidak valid (tanpa `http://`/`https://`) saat `NODE_ENV=production` -> startup crash fail-fast (`Konfigurasi BETTER_AUTH_URL tidak valid`).
10. **Secret atau public configuration?**: **Public configuration**.

---

### 14. `BETTER_AUTH_RP_ID`

1. **Benar-benar digunakan?**: **Ya**, menjadi `rpID` pada konfigurasi plugin WebAuthn `@better-auth/passkey`.
2. **File dan baris kode**:
   - `server/auth/betterAuth.ts:186-194` (`resolvePasskeyRpId`)
   - `server/auth/betterAuth.ts:213, 422` (`createBetterAuthConfig`)
   - `.env.example:85`
3. **Wajib atau opsional?**: **Opsional** (direkomendasikan eksplisit pada Staging/Production bila ingin menstabilkan Passkey pada root/registrable domain tertentu).
4. **Format nilai yang benar**: Hostname / domain murni **tanpa protokol (`https://`), tanpa port (`:3000`), dan tanpa path** (sesuai spesifikasi WebAuthn RP ID, mis. `kitasiapbantu.id`, `admin.kitasiapbantu.id`, atau `localhost`).
5. **Contoh nilai development**: `localhost` (atau `""` sehingga turun dari `http://localhost:3000` -> `localhost`)
6. **Contoh nilai staging**: `staging-admin.kitasiapbantu.id` (atau domain efektif staging; jika masih URL `*.run.app`, harus sama persis dengan hostname `run.app` service tersebut karena `run.app` berada di Public Suffix List)
7. **Contoh nilai production**: `kitasiapbantu.id` (bila ingin Passkey berlaku lintas subdomain seperti `admin.kitasiapbantu.id`) atau `admin.kitasiapbantu.id`
8. **Default value**: `new URL(baseURL).hostname || 'localhost'`.
9. **Risiko jika kosong atau salah**:
   - Jika berisi protokol (`https://...`) atau port (`:3000`): kode `resolvePasskeyRpId()` saat ini hanya melakukan `.trim()` tanpa validasi tambahan, sehingga WebAuthn di browser dan verifikasi `verifyRegistrationResponse` / `verifyAuthenticationResponse` akan gagal (`SecurityError` / `Invalid RP ID`).
   - Jika `BETTER_AUTH_RP_ID` tidak cocok (bukan domain/suffix sah) dari origin browser -> browser menolak pembuatan & pemakaian Passkey.
   - Jika diubah setelah admin mendaftarkan Passkey -> seluruh Passkey lama gagal verifikasi karena `rpIdHash` terikat pada RP ID lama.
   - *Catatan Cloud Run*: `*.run.app` dan `*.asia-southeast1.run.app` masuk daftar Public Suffix List (PSL), sehingga `BETTER_AUTH_RP_ID` tidak boleh diset `run.app`; harus memakai hostname penuh service atau domain kustom milik sendiri.
10. **Secret atau public configuration?**: **Public configuration**.
