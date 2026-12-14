# ENVIRONMENT SECURITY AUDIT — KITA SIAP BANTU

Audit keamanan read-only atas seluruh konfigurasi environment variables sebelum memasuki **Stage C**, berbasis pemeriksaan source code aktual (`server.ts`, `server/auth/*`, `server/security/*`, `server/sentinel/*`, `server/db/*`, `server/storage/*`, `src/lib/*`, `deploy/*`, `.env.example`, `.gitignore`, `.dockerignore`, dan `.github/workflows/*`).

---

## 1. Kepatuhan Kontrol Keamanan Utama

| Kontrol Keamanan | Status Audit | Bukti Implementasi Kode Aktual |
| :--- | :--- | :--- |
| **1. Tidak ada secret dengan prefix `VITE_`** | **PASS** | Satu-satunya variabel `VITE_*` di seluruh repositori (`grep -rn VITE_`) adalah `VITE_GOOGLE_OAUTH_CLIENT_ID` (`src/lib/googleAuth.ts:59`), yang merupakan OAuth 2.0 Web Client ID publik untuk Google Identity Services (tanpa Client Secret). |
| **2. Tidak ada secret production hardcoded di source code** | **PASS** | Tidak ditemukan kunci API pribadi, password produksi, atau secret JWT/session tertanam di `server/` maupun `src/`. `firebase-applet-config.json` hanya memuat konfigurasi web Firebase/GIS publik (non-secret). |
| **3. Tidak ada fallback secret lemah di production** | **PASS** | Saat `NODE_ENV=production`:<br>• `assertProductionSecurityConfig()` (`startupConfig.ts:33-81`) melempar error fatal bila `KSB_SESSION_SECRET < 32` atau admin bootstrap tidak terkonfigurasi.<br>• `validateBetterAuthSecurityConfig()` & `resolveBetterAuthSecret()` (`betterAuth.ts:54-116`) melempar error fatal bila `BETTER_AUTH_SECRET` & `KSB_SESSION_SECRET` tidak memenuhi minimal 32 karakter.<br>• Kunci acak in-memory (`ephemeralDevAuthSecret` di `betterAuth.ts:92-94`) dan fallback non-prod di `auth.ts:62-77` hanya diizinkan saat `!isProd`. |
| **4. Pemisahan tegas development vs production** | **PASS** | • Cookie Better Auth di production memakai `httpOnly: true`, `sameSite: 'strict'`, `secure: true` (`betterAuth.ts:264-272`).<br>• Trusted origins wildcard (`localhost:*`) & AI Studio dev origin hanya ditambahkan saat `!isProd` (`betterAuth.ts:163-173`).<br>• HTTP non-TLS untuk `BETTER_AUTH_URL` non-localhost ditolak di production (`betterAuth.ts:125-131`).<br>• Database live preview `/app/applet/3000/` dilindungi dari migrasi Phase 4 & 5X via `isProtectedLivePreviewPath()` (`migrationEngine.ts:37-58`). |
| **5. Tidak ada kredensial masuk ke Git / Docker Image** | **PASS** | • `.gitignore:7-14` mengecualikan `.env*` (kecuali `!.env.example`), `data/`, `3000/`, `*.sqlite*`, dan `backups/`.<br>• `.dockerignore:8-15` mengecualikan `3000`, `data`, `*.sqlite*`, `.env`, `.env.*` (kecuali `!.env.example`).<br>• `.github/workflows/docker-ci.yml` memverifikasi bahwa `/app` di image Docker bebas `.env` maupun `.sqlite*`. |
| **6. Integrasi Google OAuth / Sheets eksisting utuh** | **PASS** | • `src/lib/googleAuth.ts` (GIS client-side token di memori, scope `drive.metadata.readonly` & `spreadsheets`) dan `server/integrations/googleSheetsMirror.ts` (`GOOGLE_SERVICE_ACCOUNT_JSON`, `KSB_SHEETS_SPREADSHEET_ID`, `KSB_SHEETS_TAB_NAME`) tidak diubah dan seluruh tes terkait tetap lulus. |

---

## 2. Audit Perlindungan Secret di Logging & Telemetry

1. **Redaksi Berbasis Kunci (`server/security/logger.ts:20-45`)**:
   - `SENSITIVE_KEY_PATTERN` secara rekursif mengganti nilai property dengan `'[REDACTED]'` untuk kunci yang cocok dengan:
     `/(passcode|password|token|secret|authorization|cookie|private_key|service_account|credential)/i`
   - Mencakup `BETTER_AUTH_SECRET`, `KSB_SESSION_SECRET`, `KSB_BACKUP_ENCRYPTION_KEY` (tidak pernah dikirim ke `logEvent` maupun `http_request`), `secret`, `backupCodes`, `token`, `credential`, `password`.
2. **Sanitasi & Deteksi Paparan Secret di Sentinel (`server/sentinel/sanitizer.ts:3-44, 97-145`)**:
   - `SECRET_VALUE_PATTERNS` mendeteksi & menyensor pola `postgresql://user:pass@` (`connection_uri_credentials`, sehingga kebocoran string `DATABASE_URL` tersensor), `Bearer ...`, `ksb_admin_session=...`, private key PEM, dan `secret=...`.
   - `runtimeSecrets` (`sanitizer.ts:97-105, 130-138`) memindai kecocokan literal runtime untuk:
     `KSB_SESSION_SECRET`, `KSB_ADMIN_PASSCODE`, `KSB_BACKUP_ENCRYPTION_KEY`, `KSB_WEBHOOK_SECRET`, dan `GEMINI_API_KEY`.
   - **Temuan Audit Minor (Rekomendasi Non-Blocking Pra-Stage C/Prod)**: `BETTER_AUTH_SECRET`, `KSB_ADMIN_BOOTSTRAP_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON`, dan `DATABASE_URL` belum masuk ke array `runtimeSecrets` pada `sanitizer.ts`. Meskipun `logger.ts` sudah menyensor berdasarkan nama kunci dan `sanitizer.ts` sudah menyensor pola URI DB/PEM, menambahkan variabel-variabel rahasia tersebut ke `runtimeSecrets` di fase hardening berikutnya akan memberi pertahanan berlapis jika nilai mentahnya pernah muncul dalam pesan error pihak ketiga.

---

## 3. Temuan Risiko Konfigurasi & Rekomendasi Perbaikan Sebelum Stage C

1. **Inkonsistensi Fallback URL (`PUBLIC_APP_URL` vs `PUBLIC_BASE_URL`)**:
   - `server/auth/betterAuth.ts:138` membaca fallback `process.env.PUBLIC_APP_URL`, sedangkan `.env.example:40-42`, `deploy/cloudrun.service.yaml:45-46`, dan `server/db/repository.ts:627` menggunakan `PUBLIC_BASE_URL`.
   - **Mitigasi Operasional**: Selalu isi **`BETTER_AUTH_URL` secara eksplisit** pada environment Staging & Production agar tidak bergantung pada fallback sekunder maupun jatuh ke `http://localhost:8080`.
2. **`BETTER_AUTH_RP_ID` Tanpa Validasi Format Hostname**:
   - `resolvePasskeyRpId()` (`betterAuth.ts:187-194`) melakukan `.trim()` langsung tanpa menolak protokol (`https://`) atau nomor port (`:3000`). Jika operator keliru mengisi URL penuh ke `BETTER_AUTH_RP_ID`, seluruh upacara registrasi/login Passkey akan gagal.
3. **Kesesuaian `BETTER_AUTH_SECRET` dengan Enkripsi 2FA Eksisting**:
   - Better Auth men-encrypt `ba_two_factor.secret` menggunakan kunci dari `BETTER_AUTH_SECRET` (atau fallback HMAC `KSB_SESSION_SECRET`). Mengubah nilai `BETTER_AUTH_SECRET` setelah akun admin mengaktifkan TOTP akan membuat secret TOTP lama tidak dapat didekripsi tanpa prosedur migrasi/rotasi kunci.
4. **Kesiapan Template Cloud Run (`deploy/cloudrun.service.yaml`)**:
   - Saat ini `deploy/cloudrun.service.yaml` mereferensikan `DATABASE_URL` (secret `ksb-cloudsql-database-url`) dan belum mencantumkan `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, maupun `BETTER_AUTH_RP_ID`. Template ini harus diselaraskan saat provisioning Cloud SQL & Stage C/D dijalankan (dengan tetap menjaga `BETTER_AUTH_SECRET` bersumber dari Google Secret Manager).
5. **Ketergantungan `.env` Lokal (`dotenv`)**:
   - `dotenv` terdaftar di `package.json:24` tetapi tidak di-import di `server.ts`. Saat menjalankan server secara lokal di luar Vitest/shell yang menginjeksi env, env vars harus diekspor oleh shell/runtime (`env` / Cloud Run / Docker `--env-file`) agar terbaca oleh `process.env`.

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
