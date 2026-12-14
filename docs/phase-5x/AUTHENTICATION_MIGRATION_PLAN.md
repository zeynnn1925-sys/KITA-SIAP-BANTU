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
