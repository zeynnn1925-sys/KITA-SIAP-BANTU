# ENVIRONMENT SECURITY AUDIT — KITA SIAP BANTU

Audit keamanan atas konfigurasi environment variables berbasis pemeriksaan source code aktual (`server.ts`, `server/auth/*`, `server/security/*`, `server/sentinel/*`, `server/db/*`, `server/storage/*`, `src/lib/*`, `deploy/*`, `.env.example`, `.gitignore`, `.dockerignore`, dan `.github/workflows/*`). **Direkonsiliasi pasca-Phase B, C, dan D1 (2026-12-14).**

---

## 1. Kepatuhan Kontrol Keamanan Utama

| Kontrol Keamanan | Status Audit | Bukti Implementasi Kode Aktual |
| :--- | :--- | :--- |
| **1. Tidak ada secret dengan prefix `VITE_`** | **PASS** | Satu-satunya variabel `VITE_*` di seluruh repositori (`grep -rn VITE_`) adalah `VITE_GOOGLE_OAUTH_CLIENT_ID` (`src/lib/googleAuth.ts`), yang merupakan OAuth 2.0 Web Client ID publik untuk Google Identity Services (tanpa Client Secret). |
| **2. Tidak ada secret production hardcoded di source code** | **PASS** | Tidak ditemukan kunci API pribadi, password produksi, atau secret JWT/session tertanam di `server/` maupun `src/`. `firebase-applet-config.json` hanya memuat konfigurasi web Firebase/GIS publik (non-secret). |
| **3. Tidak ada fallback secret lemah di production** | **PASS** | Saat `NODE_ENV=production`:<br>• `assertProductionSecurityConfig()` (`startupConfig.ts:124-178`) melempar error fatal bila `KSB_SESSION_SECRET < 32` atau admin bootstrap tidak terkonfigurasi.<br>• `validateBetterAuthSecurityConfig()` & `resolveBetterAuthSecret()` (`betterAuth.ts:331-365, 500-521`) melempar error fatal bila `BETTER_AUTH_SECRET < 32` karakter atau bernilai sama dengan `KSB_SESSION_SECRET` (**independen, tanpa fallback HMAC**).<br>• Kunci acak in-memory (`ephemeralDevAuthSecret` di `betterAuth.ts:361-364`) hanya diizinkan saat `!isProd`. |
| **4. Pemisahan tegas development vs production** | **PASS** | • `resolveRequestLogLevelConfig()` & `resolveStorageProviderMode()` (`startupConfig.ts:61-112`) **fail-closed** di production bila bernilai tidak valid.<br>• `BETTER_AUTH_URL` wajib HTTPS non-lokal di production (`betterAuth.ts:367-389`), `PUBLIC_APP_URL` ditolak di production, dan tidak ada bypass `VITEST` pada `isProd: true`.<br>• Trusted origins wildcard (`localhost:*`) & AI Studio dev origin hanya ditambahkan saat `!isProd` (`betterAuth.ts:448-455`).<br>• Database live preview `/app/applet/3000/` dilindungi dari migrasi Phase 4 & 5X via `isProtectedLivePreviewPath()` (`migrationEngine.ts`). |
| **5. Tidak ada kredensial masuk ke Git / Docker Image** | **PASS** | • `.gitignore` mengecualikan `.env*` (kecuali `!.env.example`), `data/`, `3000/`, `*.sqlite*`, dan `backups/`.<br>• `.dockerignore` mengecualikan `3000`, `data`, `*.sqlite*`, `.env`, `.env.*` (kecuali `!.env.example`).<br>• `.github/workflows/docker-ci.yml` memverifikasi bahwa `/app` di image Docker bebas `.env` maupun `.sqlite*`. |
| **6. Integrasi Google OAuth / Sheets eksisting utuh** | **PASS** | • `src/lib/googleAuth.ts` (GIS client-side token di memori, scope `drive.metadata.readonly` & `spreadsheets`) dan `server/integrations/googleSheetsMirror.ts` (`GOOGLE_SERVICE_ACCOUNT_JSON`, `KSB_SHEETS_SPREADSHEET_ID`, `KSB_SHEETS_TAB_NAME`) utuh dan terverifikasi lulus tes. |

---

## 2. Audit Perlindungan Secret di Logging & Telemetry

1. **Redaksi Terpusat di `server/security/redaction.ts` (`Phase C & D1`)**:
   - `SENSITIVE_KEY_PATTERN` (`redaction.ts:1-2`) secara non-mutatif menyanitasi kunci sensitif termasuk `backupCodes`, `recoveryCode`, `totp`, `otpauth`, `otp`, `passcode`, `password`, `authorization`, `cookie`, `ksb_admin_session`, `ksb_ba.*`, `token`, `secret`, `private_key`, `service_account`, `credential`, `encryption_keys`, `database_url`, dan header/token teknis.
   - `EXPLICIT_SENSITIVE_ENV_KEYS` (`redaction.ts:4-22`) & `DISCOVERED_SENSITIVE_ENV_KEY_SUFFIX` (`redaction.ts:24-25`) mendeteksi dan menyanitasi nilai literal runtime untuk `KSB_SESSION_SECRET`, `KSB_ADMIN_PASSCODE`, `KSB_ADMIN_BOOTSTRAP_TOKEN`, `KSB_BACKUP_ENCRYPTION_KEY`, `KSB_BACKUP_ENCRYPTION_KEYS`, `KSB_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `KSB_GCS_CREDENTIALS_JSON`, `DATABASE_URL`, token/webhook Sentinel, serta `GOOGLE_CLIENT_SECRET`/`OAUTH_CLIENT_SECRET`.
   - `SECRET_VALUE_PATTERNS` (`redaction.ts:33-133`) menyanitasi pola nilai URI kredensial DB (`postgresql://...`), `Bearer`/`Basic`, cookie/session param, query string credential, PEM private key, `otpauth://`, webhook URL, dan pasangan key-value berkuotasi maupun tak berkuotasi, termasuk sanitasi `Error.message` / `Error.stack`.
2. **Logger Terstruktur & Kanal Telemetry (`server/security/logger.ts`)**:
   - `logEvent()` (`logger.ts:65-109`) menggunakan `redactSensitiveValue()` dan memisahkan kanal `request | lifecycle | security | critical`. Telemetry `security` dan `critical` (termasuk `sentinel_security_alert`, `security_audit_event`, `server_startup_failed`, `backup_encryption_unconfigured`, `daily_backup_failed`) tetap tercatat meskipun `KSB_REQUEST_LOG_LEVEL="silent"`.
3. **Sanitasi & Guard Sentinel (`server/sentinel/sanitizer.ts`)**:
   - Mendelegasikan deteksi & redaksi secret ke `server/security/redaction.ts`, lalu masking PII (nomor HP / email) dan deteksi/netralisasi prompt injection sebelum persistensi maupun pengiriman payload ke AI/notifikasi.

---

## 3. Status Temuan & Sisa Pekerjaan Pra-Stage C / Phase D3

1. **`[RESOLVED — Phase B]` Ketergantungan & Fallback Secret Better Auth**: `BETTER_AUTH_SECRET` kini wajib independen (`>= 32` karakter dan `!== KSB_SESSION_SECRET`) di production. *(Catatan operasional tetap berlaku: jangan rotasi secret secara mendadak bila tabel `ba_two_factor` sudah menyimpan secret TOTP terenkripsi tanpa skrip migrasi).*
2. **`[RESOLVED — Phase B]` Inkonsistensi `PUBLIC_APP_URL` & Validasi `BETTER_AUTH_RP_ID`**: `PUBLIC_APP_URL` kini **ditolak fatal di production** dan memicu warning `deprecated_public_app_url` di non-prod; `BETTER_AUTH_RP_ID` sudah divalidasi ketat via `validatePasskeyRpIdCandidate()` (RFC 1123 hostname, anti-IP, anti-PSL seperti `run.app`/`co.id`, dan konsistensi dengan `BETTER_AUTH_URL` + `BETTER_AUTH_TRUSTED_ORIGINS`).
3. **`[RESOLVED — Phase C & D1]` Kelengkapan Redaksi & Observabilitas `silent`**: `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS`, `KSB_BACKUP_ENCRYPTION_KEYS`, `DATABASE_URL`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `KSB_ADMIN_BOOTSTRAP_TOKEN`, error stack/non-enumerable properties, dan kanal kritikal sudah tercakup dan terverifikasi unit test.
4. **`[OPEN — Pra-Stage C Deployment]` Penyelarasan `deploy/cloudrun.service.yaml`**: Template Cloud Run belum mencantumkan `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, maupun `BETTER_AUTH_RP_ID`, dan masih mereferensikan `DATABASE_URL` (`ksb-cloudsql-database-url`) sebelum provisioning Cloud SQL & driver `pg` (Jalur A Fase 1–3).
5. **`[OPEN — Phase D3 Backlog]` Backup Envelope v2 & Keyring (`KSB_BACKUP_ENCRYPTION_KEYS`)**: Sanitasi env var keyring sudah aktif di `redaction.ts`, namun implementasi parser keyring & format envelope `ksb-backup-enc-v2` / `ksb-sqlite-enc-v2` di `server/db/backup.ts` masih menunggu tahap implementasi lanjutan (lihat arsip desain di `docs/ENGINEERING_HISTORY.md`).
6. **`[CATATAN OPERASIONAL]` Ketergantungan `.env` Lokal (`dotenv`)**: `dotenv` terpasang di `package.json:24` tetapi tidak di-import di `server.ts`. Env vars harus disuntikkan via shell / Docker `--env-file` / Secret Manager Cloud Run.

---

## 4. Template `.env.example` Terverifikasi (Tanpa Secret Asli)

Template berikut mencerminkan seluruh variabel aktual yang digunakan di repositori (beserta anotasi status provisioning untuk 14 variabel yang diaudit):

```dotenv
# =============================================================================
# Runtime & Logging
# =============================================================================
NODE_ENV="development"
PORT="3000"
TZ="Asia/Jakarta"
KSB_REQUEST_LOG_LEVEL="info"

# =============================================================================
# URL & CORS / Frame Policy
# =============================================================================
APP_URL="MY_APP_URL"
PUBLIC_BASE_URL=""
KSB_TRUST_PROXY="1"
KSB_DATA_DIR=""
KSB_EMBED_ALLOWED_ORIGINS=""

# =============================================================================
# Existing Admin Auth, Sessions, Webhooks & Backups (Secrets: Keep in Secret Manager in Prod)
# =============================================================================
KSB_SESSION_SECRET=""
KSB_ADMIN_PASSCODE=""
KSB_ADMIN_BOOTSTRAP_TOKEN=""
KSB_WEBHOOK_SECRET=""
KSB_BACKUP_ENCRYPTION_KEY=""

# =============================================================================
# Google Workspace / Sheets Integration
# =============================================================================
# Client-side GIS public Web Client ID override (optional; falls back to firebase-applet-config.json)
VITE_GOOGLE_OAUTH_CLIENT_ID=""
# Server-side 1-way Sheets Mirror
GOOGLE_SERVICE_ACCOUNT_JSON=""
KSB_SHEETS_SPREADSHEET_ID=""
KSB_SHEETS_TAB_NAME="Orders"

# =============================================================================
# Database Migrations & Storage Abstraction (Phase 4 / Future Cloud Provisioning)
# =============================================================================
# Use "1" ONLY on dedicated/production DB instances (009-014); NEVER enable on live preview 3000/
KSB_ENABLE_PHASE4_MIGRATIONS="0"

# Media storage: "local" active; "gcs" requires Phase 4 SDK + GCS bucket provisioning
KSB_STORAGE_PROVIDER="local"
KSB_GCS_MEDIA_BUCKET=""

# Off-site backup target (requires Phase 4 SDK + GCS bucket + Cloud KMS provisioning)
KSB_OFFSITE_BACKUP_BUCKET=""
KSB_BACKUP_KMS_KEY=""

# PostgreSQL target URI (unused while on node:sqlite; required after Jalur A + Cloud SQL cutover)
DATABASE_URL=""

# =============================================================================
# Phase 5.x Better Auth Hybrid Authentication
# =============================================================================
# Production secret >= 32 chars (or falls back to HMAC of KSB_SESSION_SECRET >= 32 chars)
BETTER_AUTH_SECRET=""
BETTER_AUTH_URL=""
BETTER_AUTH_TRUSTED_ORIGINS=""
BETTER_AUTH_RP_ID=""
```

---

## 5. Kesimpulan Akhir: Siap Diisi vs Menunggu Provisioning

### A. Benar-benar Siap Diisi / Digunakan Sekarang (Code & Runtime Aktif)
1. **`TZ`** -> `"Asia/Jakarta"` (sudah aktif di `Dockerfile` & `cloudrun.service.yaml`).
2. **`KSB_REQUEST_LOG_LEVEL`** -> `"info"` / `"warn"` / `"error"` / `"silent"`.
3. **`VITE_GOOGLE_OAUTH_CLIENT_ID`** -> kosong (memakai `firebase-applet-config.json`) atau diisi Web Client ID publik jika mengganti OAuth client saat `npm run build`.
4. **`KSB_BACKUP_ENCRYPTION_KEY`** -> siap diisi (`>= 32` karakter acak via Secret Manager di production) untuk mengenkripsi backup harian lokal `.json.enc`.
5. **`KSB_ENABLE_PHASE4_MIGRATIONS`** -> `"0"` di development/preview, `"1"` pada container/DB terisolasi non-preview.
6. **`KSB_STORAGE_PROVIDER`** -> siap dengan nilai **`"local"`** (untuk penyimpanan `/mnt/ksb-data/media`).
7. **`BETTER_AUTH_SECRET`** -> siap diisi (`>= 32` karakter acak via Secret Manager di production).
8. **`BETTER_AUTH_URL`**, **`BETTER_AUTH_TRUSTED_ORIGINS`**, dan **`BETTER_AUTH_RP_ID`** -> kode validasi & parsing backend **sudah siap**, tinggal diisi nilai domain `HTTPS` + RP ID yang ditetapkan untuk lingkungan Staging/Production.

### B. Masih Menunggu Provisioning GCP & Pekerjaan Fase Lanjutan (Belum Siap Diaktifkan di Runtime Saat Ini)
1. **`KSB_STORAGE_PROVIDER="gcs"` & `KSB_GCS_MEDIA_BUCKET`** -> menunggu provisioning **GCS Media Bucket + IAM** dan implementasi runtime `@google-cloud/storage` (saat ini *fail-closed* `CloudStorageUnconfiguredError`).
2. **`KSB_OFFSITE_BACKUP_BUCKET` & `KSB_BACKUP_KMS_KEY`** -> menunggu provisioning **GCS Backup Bucket + Cloud KMS CMEK + IAM** dan implementasi runtime SDK upload off-site (saat ini berstatus `BLOCKED`).
3. **`DATABASE_URL`** -> menunggu provisioning **Cloud SQL PostgreSQL 16 (`asia-southeast2`) + Secret Manager** serta implementasi adapter PostgreSQL **Jalur A Fase 1–3** (saat ini variabel belum dibaca di runtime `.ts`).
