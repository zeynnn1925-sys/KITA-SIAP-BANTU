# ENVIRONMENT VARIABLE REFERENCE — KITA SIAP BANTU

Dokumen ini merupakan referensi konfigurasi terverifikasi berdasarkan **audit source code aktual** (direkonsiliasi pasca-Phase B, C, dan D1 pada 2026-12-14). Seluruh lokasi modul, aturan validasi, default, dan perilaku *fail-closed* merujuk langsung pada kode sumber di repositori ini.

---

## Ringkasan 14 Environment Variables Utama yang Diaudit

| # | Variable | Digunakan di Runtime Saat Ini? | Wajib / Opsional | Klasifikasi | Status Kesiapan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `TZ` | Ya (OS / Node.js / Container) | Opsional (direkomendasikan) | Public Config | Ready for development |
| 2 | `KSB_REQUEST_LOG_LEVEL` | Ya (`server/security/logger.ts`, `startupConfig.ts`) | Opsional (`'info'`\|`'warn'`\|`'error'`\|`'silent'`; **fail-closed di Prod**) | Public Config | Ready for development |
| 3 | `KSB_BACKUP_ENCRYPTION_KEY` | Ya (`server/db/backup.ts`, `startupConfig.ts`) | Opsional (Dev) / Direkomendasikan (Prod; wajib `>=16` char bila diisi) | **SECRET** | Requires configuration (Secret Manager di Prod) |
| 4 | `VITE_GOOGLE_OAUTH_CLIENT_ID` | Ya (`src/lib/googleAuth.ts`) | Opsional (fallback ke `firebase-applet-config.json`) | Public Config | Ready for development / Requires configuration bila override |
| 5 | `KSB_ENABLE_PHASE4_MIGRATIONS` | Ya (`server/db/database.ts`) | Opsional (`"0"` Dev, `"1"` Dedicated/Prod DB) | Public Config | Ready for development / Requires configuration di Prod |
| 6 | `KSB_STORAGE_PROVIDER` | Ya (`server/storage/storageProvider.ts`, `startupConfig.ts`) | Opsional (default `"local"`; **fail-closed di Prod** untuk nilai invalid) | Public Config | `"local"` Ready; `"gcs"` **BLOCKED** (Phase 4 SDK & GCP) |
| 7 | `KSB_GCS_MEDIA_BUCKET` | Ya (dibaca constructor, adapter **BLOCKED**) | Opsional (wajib jika `"gcs"` aktif nanti) | Public Config | Requires Google Cloud provisioning (+ aktivasi SDK) |
| 8 | `KSB_OFFSITE_BACKUP_BUCKET` | Ya (status & upload check, adapter **BLOCKED**) | Opsional (wajib untuk off-site DR) | Public Config | Requires Google Cloud provisioning (+ aktivasi SDK) |
| 9 | `KSB_BACKUP_KMS_KEY` | Ya (status & upload check, adapter **BLOCKED**) | Opsional (wajib bersama off-site bucket) | Public Resource ID | Requires Google Cloud provisioning (+ aktivasi SDK) |
| 10 | `DATABASE_URL` | **Belum** dibaca kode `.ts` (template & redaction only) | Belum aktif di runtime SQLite; wajib saat cutover PostgreSQL | **SECRET** (URI kredensial DB) | Requires Google Cloud provisioning (+ Jalur A Fase 1–3) |
| 11 | `BETTER_AUTH_SECRET` | Ya (`server/auth/betterAuth.ts`, `server.ts`) | **Wajib independen di Prod** (`>= 32` char, `!== KSB_SESSION_SECRET`) | **SECRET** | Requires configuration (Secret Manager di Prod) |
| 12 | `BETTER_AUTH_TRUSTED_ORIGINS` | Ya (`server/auth/betterAuth.ts`) | Opsional (ketat tanpa entri kosong/URL rusak) | Public Config | Requires domain configuration (Staging/Prod) |
| 13 | `BETTER_AUTH_URL` | Ya (`server/auth/betterAuth.ts`, `server.ts`) | Opsional (Dev) / **Wajib `https://` di Prod** (`PUBLIC_APP_URL` ditolak) | Public Config | Requires domain configuration (Staging/Prod) |
| 14 | `BETTER_AUTH_RP_ID` | Ya (`server/auth/betterAuth.ts`) | Opsional (divalidasi ketat RFC 1123, anti-IP, anti-PSL) | Public Config | Requires domain configuration (Passkey Prod) |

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
   - `server/security/startupConfig.ts:25-31, 61-82, 110` (`resolveRequestLogLevelConfig`, `validateStartupEnumConfig`)
   - `server/security/logger.ts:71-86` (`logEvent` + pengecualian kanal `security` & `critical`)
   - `.env.example:5`
3. **Wajib atau opsional?**: **Opsional** (default `'info'`).
4. **Format nilai yang benar**: Enum string lowercase (`'info' | 'warn' | 'error' | 'silent'`).
   - Pada `NODE_ENV=production`, nilai di luar daftar tersebut melempar error fatal saat startup (*fail-closed*).
   - Pada non-production, nilai tak dikenal memicu `startup_config_warning` terdeduplikasi dan fallback ke `'info'`.
   - Event dengan kanal `'security'` atau `'critical'` (`sentinel_security_alert`, `security_audit_event`, `server_startup_failed`, `daily_backup_failed`, dll.) tetap tercatat meskipun level diset `'silent'`.
5. **Contoh nilai development**: `info`
6. **Contoh nilai staging**: `info`
7. **Contoh nilai production**: `info` (atau `warn` untuk mengurangi volume log HTTP 2xx/3xx; event security/critical tetap tercatat)
8. **Default value**: Kosong (`""`) -> `'info'` (selama `VITEST === 'true'` dan `KSB_REQUEST_LOG_LEVEL` kosong, log `'info'` non-security/non-critical ditekan).
9. **Risiko jika kosong atau salah**:
   - Typo saat `NODE_ENV=production` -> startup ditolak *fail-closed* (`validateStartupEnumConfig(true)`).
   - Diset `'silent'` di production -> menekan log HTTP request & lifecycle biasa, namun event `security` dan `critical` tetap masuk ke stdout/stderr.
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

1. **Benar-benar digunakan?**: **Ya**. Menentukan provider media order (upload bukti/foto) via `resolveStorageProviderMode()` / `resolveActiveStorageProvider()`.
2. **File dan baris kode**:
   - `server/security/startupConfig.ts:33-34, 84-112` (`resolveStorageProviderMode`, `validateStartupEnumConfig`)
   - `server/storage/storageProvider.ts:568` (`resolveActiveStorageProvider`)
   - `deploy/cloudrun.service.yaml:41-42` (`value: "local"`)
   - `.env.example:66`
3. **Wajib atau opsional?**: **Opsional** (default `"local"`).
4. **Format nilai yang benar**: Enum string lowercase (`"local"` atau `"gcs"`). Pada `NODE_ENV=production`, nilai di luar keduanya melempar error fatal saat startup (*fail-closed*). Pada non-production, nilai invalid memicu warning terdeduplikasi lalu fallback ke `"local"`.
5. **Contoh nilai development**: `"local"`
6. **Contoh nilai staging**: `"local"` (saat ini; `"gcs"` belum aktif di SDK runtime)
7. **Contoh nilai production**: `"local"` (selama masih menggunakan volume persisten `/mnt/ksb-data` dan sebelum SDK GCS Phase 4 diaktifkan)
8. **Default value**: `"local"`.
9. **Risiko jika kosong atau salah**:
   - **Jika diset `"gcs"` pada codebase saat ini**: `GoogleCloudStorageProvider.assertConfigured()` selalu melempar `CloudStorageUnconfiguredError` (`BLOCKED`), membuat upload/baca/hapus media order gagal *fail-closed* karena `@google-cloud/storage` belum diintegrasikan.
   - **Jika diset nilai tak dikenal di production**: server gagal start (*fail-closed* dari `validateStartupEnumConfig(true)`).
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
   - **Setelah cutover Postgres**: Nilai kosong/salah menyebabkan kegagalan koneksi DB saat startup (`/api/ready` gagal). Juga berisiko kebocoran kredensial jika string koneksi dicetak ke log tanpa redaksi (saat ini pola URI DB dan key `DATABASE_URL` disanitasi oleh `server/security/redaction.ts`).
10. **Secret atau public configuration?**: **SECRET** (memuat username & password koneksi database; wajib disimpan di Secret Manager).

---

### 11. `BETTER_AUTH_SECRET`

1. **Benar-benar digunakan?**: **Ya**, untuk penandatanganan sesi, token verifikasi, dan enkripsi simetris rahasia 2FA/OAuth pada `better-auth` (`Stage B`).
2. **File dan baris kode**:
   - `server.ts:231-238` -> `validateBetterAuthSecurityConfig`
   - `server/auth/betterAuth.ts:331-365` (`resolveBetterAuthSecret`)
   - `server/auth/betterAuth.ts:500-521` (`validateBetterAuthSecurityConfig`)
   - `server/security/redaction.ts:12-13` (redaksi `BETTER_AUTH_SECRET` & `BETTER_AUTH_SECRETS`)
   - `.github/workflows/docker-ci.yml:70`, `.env.example:80-82`
3. **Wajib atau opsional?**:
   - **Development / Test**: Opsional (bila diisi minimal `16` karakter; bila kosong menggunakan `ephemeralDevAuthSecret` acak in-memory per proses).
   - **Production (`NODE_ENV=production`)**: **Wajib secara independen minimal 32 karakter**, dan **dilarang sama** dengan `KSB_SESSION_SECRET`. Derivasi fallback dari `KSB_SESSION_SECRET` sudah dihapus demi isolasi kriptografi.
4. **Format nilai yang benar**: String UTF-8 / hex / base64url acak minimal **32 karakter** (disarankan >= 48–64 karakter dari `openssl rand -hex 32`), tanpa spasi tepi.
5. **Contoh nilai development**: `<DEV_LOCAL_SECRET_MIN_16_TO_32_CHARS>` (atau kosong agar pakai fallback dev in-memory)
6. **Contoh nilai staging**: `<SECRET_MANAGER:ksb-staging-better-auth-secret (min 32 char random)>`
7. **Contoh nilai production**: `<SECRET_MANAGER:ksb-prod-better-auth-secret (min 32 char random, berbeda dari KSB_SESSION_SECRET)>`
8. **Default value**: Tidak ada nilai statis! Dev fallback ke `crypto.randomBytes(32).toString('hex')` in-memory; **Production tidak memiliki fallback default sama sekali** (gagal fatal jika kosong, `< 32` karakter, atau identik dengan `KSB_SESSION_SECRET`).
9. **Risiko jika kosong atau salah**:
   - Kosong, `< 32` karakter, atau sama dengan `KSB_SESSION_SECRET` di production -> proses server gagal startup *fail-fast* (`throw new Error`).
   - Kosong di dev -> cookie sesi `ksb_ba` dan rahasia `ba_two_factor` terenkripsi tidak bertahan saat restart server.
   - Berubah setelah `ba_two_factor` berisi data -> secret TOTP terenkripsi lama gagal didekripsi (`symmetricDecrypt`).
10. **Secret atau public configuration?**: **SECRET** (kritis; tidak boleh muncul di `VITE_*`, Git, maupun log).

---

### 12. `BETTER_AUTH_TRUSTED_ORIGINS`

1. **Benar-benar digunakan?**: **Ya**, mengonfigurasi whitelist origin Better Auth (`trustedOrigins`) dan diekstrak menjadi daftar origin eksak untuk verifikasi WebAuthn/Passkey (`passkeyOrigins`, menyaring wildcard `*`).
2. **File dan baris kode**:
   - `server/auth/betterAuth.ts:418-470` (`resolveBetterAuthTrustedOrigins`, `resolveBetterAuthExactOrigins`)
   - `server/auth/betterAuth.ts:524-548` (`validateBetterAuthSecurityConfig`)
   - `.env.example:84`
3. **Wajib atau opsional?**: **Opsional** secara tipe (otomatis selalu menyertakan `BETTER_AUTH_URL`), namun **direkomendasikan eksplisit di Staging/Production** jika ada beberapa hostname/origin akses admin yang sah.
4. **Format nilai yang benar**: Daftar origin valid dipisahkan koma (`,`), setiap item berformat `http(s)://host[:port]` via `parseStrictOriginUrl()` (tanpa trailing slash/path/query). Entri kosong di antara koma atau sintaks URL tidak valid langsung melempar Error (`fail-fast`). Di production, skema wajib `https:` dan domain lokal/privat ditolak. Di non-prod, `localhost`/`127.0.0.1` dan AI Studio origin ditambahkan otomatis.
5. **Contoh nilai development**: `""` (otomatis mencakup `localhost:3000`, `127.0.0.1:3000`, dan AI Studio dev/shared origins saat `!isProd`)
6. **Contoh nilai staging**: `https://staging-admin.kitasiapbantu.id`
7. **Contoh nilai production**: `https://admin.kitasiapbantu.id` (atau daftar koma: `https://admin.kitasiapbantu.id,https://ops.kitasiapbantu.id`)
8. **Default value**: `[resolveBetterAuthBaseUrl(isProd)]` di production; di non-prod ditambah `http://localhost:3000`, `http://127.0.0.1:3000`, AI Studio origins, dan wildcard localhost.
9. **Risiko jika kosong atau salah**:
   - Jika berisi koma berlebih (`a,,b`), URL cacat, atau domain non-HTTPS/lokal di production -> startup gagal *fail-fast*.
   - Jika origin akses browser admin tidak tercakup -> Better Auth menolak mutasi (`403` invalid origin) dan upacara Passkey gagal.
10. **Secret atau public configuration?**: **Public configuration**.

---

### 13. `BETTER_AUTH_URL`

1. **Benar-benar digunakan?**: **Ya**, menentukan `baseURL` kanonik Better Auth, asal default `trustedOrigins`, serta sumber penurunan default `BETTER_AUTH_RP_ID`.
2. **File dan baris kode**:
   - `server.ts:235` -> `validateBetterAuthSecurityConfig`
   - `server/auth/betterAuth.ts:367-416` (`resolveBetterAuthBaseUrl`)
   - `server/auth/betterAuth.ts:523` (`validateBetterAuthSecurityConfig`)
   - `.github/workflows/docker-ci.yml:71`, `.env.example:83`
3. **Wajib atau opsional?**:
   - **Development**: Opsional (default `http://localhost:${PORT}`, atau `AI_STUDIO_DEV_ORIGIN` bila `KSB_USE_AI_STUDIO_ORIGIN=1`). Jika `PUBLIC_APP_URL` terpasang di non-prod, memicu log peringatan `deprecated_public_app_url`.
   - **Production (`NODE_ENV=production`)**: **WAJIB eksplisit** menggunakan origin HTTPS publik yang valid. Variabel `PUBLIC_APP_URL` ditolak keras di production.
4. **Format nilai yang benar**: Origin URL valid `https://<HOST>[:PORT]` di production (`parseStrictOriginUrl` dengan `requireHttps: true` dan `forbidLocalOrPrivate: true`). BasePath endpoint selalu `/api/auth`.
5. **Contoh nilai development**: `http://localhost:3000` (atau `""`)
6. **Contoh nilai staging**: `https://staging-admin.kitasiapbantu.id`
7. **Contoh nilai production**: `https://admin.kitasiapbantu.id`
8. **Default value**: `http://localhost:${PORT || 3000}` di non-prod; **tidak ada fallback di production** (kosong -> startup crash).
9. **Risiko jika kosong atau salah**:
   - Kosong, non-HTTPS, lokal/privat, atau masih memakai `PUBLIC_APP_URL` saat `NODE_ENV=production` -> startup crash fail-fast.
10. **Secret atau public configuration?**: **Public configuration**.

---

### 14. `BETTER_AUTH_RP_ID`

1. **Benar-benar digunakan?**: **Ya**, menjadi `rpID` pada konfigurasi plugin WebAuthn `@better-auth/passkey`.
2. **File dan baris kode**:
   - `server/auth/betterAuth.ts:232-320` (`validatePasskeyRpIdCandidate`)
   - `server/auth/betterAuth.ts:472-498` (`resolvePasskeyRpId`)
   - `server/auth/betterAuth.ts:550-556` (`validateBetterAuthSecurityConfig`)
   - `.env.example:85`
3. **Wajib atau opsional?**: **Opsional** (default diambil dari `new URL(baseURL).hostname`; direkomendasikan eksplisit pada Staging/Production bila memakai registrable domain untuk berbagi Passkey antar subdomain).
4. **Format nilai yang benar**: Hostname domain RFC 1123 murni tanpa skema, port, path, maupun wildcard.
   - `validatePasskeyRpIdCandidate()` menolak keras: alamat IP, wildcard `*`, public suffix (`co.id`, `run.app`, `<region>.run.app`), hostname single-label atau host lokal/internal di production, serta ketidakcocokan dengan host `BETTER_AUTH_URL` / `BETTER_AUTH_TRUSTED_ORIGINS`.
5. **Contoh nilai development**: `localhost` (atau `""` sehingga turun dari `http://localhost:3000` -> `localhost`)
6. **Contoh nilai staging**: `staging-admin.kitasiapbantu.id`
7. **Contoh nilai production**: `kitasiapbantu.id` (jika Passkey dipakai lintas subdomain `admin.kitasiapbantu.id`) atau `admin.kitasiapbantu.id`
8. **Default value**: `new URL(baseURL).hostname`.
9. **Risiko jika kosong atau salah**:
   - Format tidak valid / PSL / tidak cocok origin -> startup crash fail-fast sejak server start.
   - Mengubah `BETTER_AUTH_RP_ID` setelah admin mendaftarkan Passkey -> seluruh Passkey eksisting gagal verifikasi (`rpIdHash` terikat pada RP ID lama).
10. **Secret atau public configuration?**: **Public configuration**.

---

## Inventaris Variabel Environment Lain di Repositori

Selain 14 variabel prioritas Review Stage C di atas, codebase aktual (`server.ts`, `server/**`, `src/**`) membaca variabel runtime & deployment berikut (rincian historis audit 45 variabel tersedia di `docs/ENGINEERING_HISTORY.md`):

- **Runtime & Jaringan**: `NODE_ENV`, `PORT`, `KSB_TRUST_PROXY`, `KSB_DISABLE_AUTOSTART`, `KSB_USE_AI_STUDIO_ORIGIN`, `DISABLE_HMR`, `VITEST`, `PUBLIC_BASE_URL`, `PUBLIC_APP_URL` *(deprecated/forbidden in prod)*, `KSB_EMBED_ALLOWED_ORIGINS`, `KSB_DATA_DIR`, `APP_URL` *(template `.env.example` / CI)*.
- **Admin Auth, Webhook & Keamanan**: `KSB_SESSION_SECRET`, `KSB_ADMIN_PASSCODE`, `KSB_ADMIN_BOOTSTRAP_TOKEN`, `KSB_REQUIRE_BOOTSTRAP_TOKEN`, `KSB_WEBHOOK_SECRET`, `KSB_BACKUP_ENCRYPTION_KEYS` *(Phase D1 redaction-only; keyring parser belum aktif di `backup.ts`)*.
- **Google Integrations & GCS**: `GOOGLE_SERVICE_ACCOUNT_JSON`, `KSB_SHEETS_SPREADSHEET_ID`, `KSB_SHEETS_TAB_NAME`, `KSB_GCS_CREDENTIALS_JSON`, `GOOGLE_APPLICATION_CREDENTIALS`, `GEMINI_API_KEY`.
- **Sentinel Telemetry & Notifikasi**: `KSB_SENTINEL_KILL_SWITCH`, `KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED`, `KSB_SENTINEL_TELEGRAM_BOT_TOKEN`, `KSB_SENTINEL_TELEGRAM_CHAT_ID`, `KSB_SENTINEL_WEBHOOK_URL`, `KSB_SENTINEL_EMAIL_RELAY_URL`.
