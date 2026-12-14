# STAGE B DATABASE CHANGES — Additive Better Auth Schema (`015`)

**File Migrasi:** `server/db/migrations/phase5xAuthSqliteMigrations.ts`  
**Versi Migrasi:** `015_better_auth_hybrid_schema`  
**Sifat Perubahan:** 100% Aditif & Non-Destructive (Tidak mengubah tabel bisnis, trigger append-only ledger/audit, maupun data operasional).  
**Status Live Preview DB (`/app/applet/3000/ksb_ops.sqlite`):** **TIDAK DIMODIFIKASI** (dilindungi oleh `assertNotActiveLivePreviewDb()` dan runtime guard `hasBetterAuthTables()`).

---

## 1. Tabel Baru (`ba_*` namespace)

Penamaan tabel menggunakan prefix eksplisit `ba_` sesuai `modelName` pada `server/auth/betterAuth.ts`, dan nama kolom mengikuti skema terkompilasi `better-auth@1.7.30` / `@better-auth/passkey@1.7.30`.

| Tabel | Kolom Utama & Constraint | Indeks |
|---|---|---|
| `ba_user` | `id TEXT PK`, `name TEXT NOT NULL`, `email TEXT NOT NULL UNIQUE`, `emailVerified INTEGER NOT NULL DEFAULT 0 CHECK (IN (0,1))`, `image TEXT`, `createdAt DATE NOT NULL`, `updatedAt DATE NOT NULL`, `twoFactorEnabled INTEGER NOT NULL DEFAULT 0 CHECK (IN (0,1))` | `UNIQUE(email)` |
| `ba_session` | `id TEXT PK`, `expiresAt DATE NOT NULL`, `token TEXT NOT NULL UNIQUE`, `createdAt DATE NOT NULL`, `updatedAt DATE NOT NULL`, `ipAddress TEXT`, `userAgent TEXT`, `userId TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE` | `ba_session_userId_idx`, `ba_session_expiresAt_idx` |
| `ba_account` | `id TEXT PK`, `accountId TEXT NOT NULL`, `providerId TEXT NOT NULL`, `userId TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE`, `accessToken`, `refreshToken`, `idToken`, `accessTokenExpiresAt`, `refreshTokenExpiresAt`, `scope`, `password`, `createdAt DATE NOT NULL`, `updatedAt DATE NOT NULL` | `ba_account_userId_idx`, `UNIQUE ba_account_provider_account_idx(providerId, accountId)` |
| `ba_verification` | `id TEXT PK`, `identifier TEXT NOT NULL`, `value TEXT NOT NULL`, `expiresAt DATE NOT NULL`, `createdAt DATE NOT NULL`, `updatedAt DATE NOT NULL` | `ba_verification_identifier_idx`, `ba_verification_expiresAt_idx` |
| `ba_two_factor` | `id TEXT PK`, `secret TEXT NOT NULL`, `backupCodes TEXT NOT NULL`, `userId TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE`, `verified INTEGER DEFAULT 0 CHECK (IS NULL OR IN (0,1))`, `failedVerificationCount INTEGER DEFAULT 0`, `lockedUntil DATE` | `ba_two_factor_secret_idx`, `ba_two_factor_userId_idx` |
| `ba_passkey` | `id TEXT PK`, `name TEXT`, `publicKey TEXT NOT NULL`, `userId TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE`, `credentialID TEXT NOT NULL UNIQUE`, `counter INTEGER NOT NULL DEFAULT 0 CHECK (counter >= 0)`, `deviceType TEXT NOT NULL`, `backedUp INTEGER NOT NULL DEFAULT 0 CHECK (IN (0,1))`, `transports TEXT`, `createdAt DATE`, `aaguid TEXT` | `ba_passkey_userId_idx`, `ba_passkey_credentialID_idx` |
| `ba_rate_limit` | `id TEXT PK`, `key TEXT NOT NULL UNIQUE`, `count INTEGER NOT NULL CHECK (count >= 0)`, `lastRequest BIGINT NOT NULL` | `UNIQUE(key)` |

---

## 2. Perubahan Aditif pada `operator_users`

Penambahan kolom dilakukan secara kondisional menggunakan inspeksi `PRAGMA table_info(operator_users)` (tidak me-reset tabel):

| Kolom / Indeks Baru | Definisi | Tujuan (Untuk Stage C+) |
|---|---|---|
| `email` | `TEXT` | Menautkan operator ke identitas email unik |
| `auth_user_id` | `TEXT` | Foreign reference ke `ba_user.id` |
| `must_reset_password` | `INTEGER NOT NULL DEFAULT 0 CHECK (IN (0,1))` | Penanda rotasi kredensial bila diperlukan |
| `mfa_required` | `INTEGER NOT NULL DEFAULT 1 CHECK (IN (0,1))` | Kebijakan wajib MFA per operator |
| `idx_operator_users_email` | `UNIQUE INDEX ON operator_users(lower(email)) WHERE email IS NOT NULL` | Keunikan email case-insensitive tanpa memutus row lama yang `NULL` |
| `idx_operator_users_auth_user` | `UNIQUE INDEX ON operator_users(auth_user_id) WHERE auth_user_id IS NOT NULL` | Pemetaan 1:1 antara `operator_users` dan `ba_user` |

---

## 3. Pengamanan Backup & Restore (`server/db/backup.ts`)

`verifyBackupBundle()` menambahkan keenam tabel akun/kredensial/sesi Better Auth (`ba_user`, `ba_session`, `ba_account`, `ba_verification`, `ba_two_factor`, `ba_passkey`) ke `forbiddenTopKeys` sehingga payload backup JSON dari operasional CRM tidak dapat menyuntikkan atau menimpa data autentikasi hibrid.

---

## 4. Keselarasan dengan Rencana PostgreSQL 16 (Jalur A)

- Seluruh tabel Stage B terisolasi dengan prefix `ba_*` dan tidak menyentuh `server/db/migrations/postgresTargetSchema.ts` atau trigger append-only pada `payment_ledger` dan `audit_events`.
- Pengisian `postgresTargetSchema.ts` baru akan dilakukan melalui PR/migrasi resmi saat transisi Postgres disetujui.
