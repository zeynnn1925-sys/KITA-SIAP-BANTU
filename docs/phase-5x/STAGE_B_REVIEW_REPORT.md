# STAGE B REVIEW REPORT — Better Auth Backend Foundation (Phase 5X)

Laporan ini mendokumentasikan pemeriksaan faktual dan perbaikan terkendali terhadap **4 temuan review teknis** pada Stage B tanpa memulai Stage C dan tanpa deployment ke produksi.

---

## 1. Database Referential Integrity

### Temuan Awal
- Migrasi `015_better_auth_hybrid_schema` menambahkan kolom `operator_users.auth_user_id TEXT` dan indeks unik parsial `idx_operator_users_auth_user` (`WHERE auth_user_id IS NOT NULL`), **tanpa** foreign key database pada `operator_users.auth_user_id -> ba_user(id)` (terverifikasi melalui `PRAGMA foreign_key_list(operator_users)` yang kosong).
- Hanya mengandalkan `UNIQUE` index tidak mencegah nilai yatim (*orphan* `auth_user_id`) maupun perubahan/penghapusan parent di `ba_user`.

### Remediasi yang Diterapkan
1. **Migrasi `015` dipertahankan immutable** (`checksumSource` tidak diubah agar tidak memecah DB staging yang telah menjalankan `015`).
2. **Migrasi aditif `016_better_auth_referential_integrity_and_assurance`** ditambahkan di `server/db/migrations/phase5xAuthSqliteMigrations.ts`:
   - **Precondition**: Memastikan tabel `015` ada, kolom `operator_users.auth_user_id` tersedia, dan **0 baris orphan** (`auth_user_id IS NOT NULL` tanpa `ba_user.id` padanan).
   - **Tabel `ba_session_assurance`**: Dibuat dengan foreign key deklaratif `ON DELETE CASCADE ON UPDATE CASCADE` ke `"ba_session"("id")` dan `"ba_user"("id")`.
   - **Trigger Integritas Referensial Non-Destruktif (`operator_users.auth_user_id -> ba_user.id`)**:
     - `trg_operator_users_auth_user_fk_ins` (BEFORE INSERT — menolak `auth_user_id` yatim dengan `FOREIGN KEY constraint failed`).
     - `trg_operator_users_auth_user_fk_upd` (BEFORE UPDATE OF `auth_user_id` — menolak pembaruan `auth_user_id` ke `ba_user.id` yang tidak ada).
     - `trg_ba_user_delete_nullify_operator` (AFTER DELETE ON `ba_user` — menegakkan `ON DELETE SET NULL` agar baris `operator_users` tidak ikut terhapus).
     - `trg_ba_user_update_cascade_operator` (AFTER UPDATE OF `id` ON `ba_user` — menegakkan `ON UPDATE CASCADE`).
   - **Postcondition**: Memverifikasi `PRAGMA foreign_key_list("ba_session_assurance")` dan keberadaan keempat trigger tersebut.
3. **Skema Pendamping PostgreSQL (`server/db/migrations/phase5xAuthPostgresSchema.ts`)**:
   - Menyediakan `POSTGRES_PHASE5X_ADDITIVE_DDL` dan `POSTGRES_PHASE5X_ROLLBACK_DDL` terpisah dari `postgresTargetSchema.ts` sehingga skema target utama maupun trigger ledger append-only tidak disentuh.
   - Menggunakan foreign key deklaratif PostgreSQL: `CONSTRAINT fk_operator_users_auth_user FOREIGN KEY (auth_user_id) REFERENCES "ba_user"("id") ON DELETE SET NULL ON UPDATE CASCADE`, ditambah indeks unik parsial `idx_operator_users_email` dan `idx_operator_users_auth_user`, serta tabel `ba_session_assurance`.
4. **Pembaruan Guard Backup (`server/db/backup.ts`)**:
   - Menambahkan `ba_rate_limit` dan `ba_session_assurance` ke `forbiddenTopKeys` dalam `verifyBackupBundle()`.

> **Catatan Kejujuran Teknis**: Pada SQLite, keterbatasan `ALTER TABLE ... ADD COLUMN ... REFERENCES` yang tidak selalu dapat ditambahkan secara aman ke tabel eksisting diatasi secara non-destruktif menggunakan trigger SQLite pada migrasi `016` (untuk `operator_users.auth_user_id`) dan FK deklaratif pada `ba_session_assurance` serta seluruh tabel `ba_*` (`015`). Pada PostgreSQL, `fk_operator_users_auth_user` dideklarasikan langsung melalui `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY`.

---

## 2. Rollback Completeness

### Temuan Awal
- Dokumen rollback sebelumnya belum memisahkan rollback aplikasi, rollback data autentikasi, dan rollback skema, serta belum mengaudit dampak 4 kolom tambahan pada `operator_users`.

### Remediasi yang Diterapkan
- Pembaruan `docs/phase-5x/STAGE_B_ROLLBACK_PLAN.md` dan pembuatan `docs/phase-5x/STAGE_B_REVIEW_ROLLBACK.md`:
  - **A. Application Rollback**: Memulihkan `server.ts`, dependensi `package.json`/`package-lock.json`, dan modul Stage B tanpa mengganggu `ksb_admin_session` atau Google Sheets.
  - **B. Authentication Data Rollback**: Snapshot SQLite terenkripsi + SHA-256, pembersihan `ba_session`, pencegahan kebocoran `ba_*` di backup JSON (`verifyBackupBundle`).
  - **C. Schema Rollback**: Prosedur LIFO `016` -> `015` via `rollbackMigrationStep()`. Keempat kolom aditif `operator_users` (`email`, `auth_user_id`, `must_reset_password`, `mfa_required`) **tidak dihapus otomatis** guna menghindari table rebuild destruktif pada SQLite dan risiko terganggunya FK `operator_sessions`.

---

## 3. Docker CI Validation

### Temuan Awal
- CLI `docker` tidak tersedia di sandbox lokal sehingga `Dockerfile` belum tervalidasi via build & runtime smoke test otomatis.

### Remediasi & Keterbatasan Eksplisit
- Dibuat workflow terpisah **`.github/workflows/docker-ci.yml`** (tanpa mengubah `.github/workflows/ci.yml` yang sudah berjalan) untuk:
  1. Membangun Docker image dari `Dockerfile` (`docker build --no-cache`).
  2. Memastikan image berjalan sebagai user non-root `node` (`Config.User = "node"`) dan **tidak** mengandung `.env`, file `.sqlite*`, direktori `data/`, maupun `3000/`.
  3. Menguji **fail-fast startup** saat `NODE_ENV=production` berjalan tanpa secret (`exit code != 0`).
  4. Menjalankan container smoke test menggunakan secret acak ephemeral (`openssl rand -hex`) dan bind mount sementara ke `/mnt/ksb-data`, memvalidasi `/api/health` (`200`), `/api/ready` (`200`), `/api/auth/ok` (`503` saat DB belum migrasi `015`/`016`), `/api/auth/sign-up/email` (`403`), `/admin.html` (`404`), dan security headers (`X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, `X-Frame-Options: DENY`).
  5. Tanpa langkah deployment apa pun.
- **Keterbatasan Sandbox Lokal**: Perintah `docker --version` di sandbox mengembalikan tidak tersedianya `docker` CLI. Validasi Docker container penuh dilakukan oleh runner GitHub Actions (`ubuntu-latest`) melalui `.github/workflows/docker-ci.yml`, sementara runtime bundle produksi (`node dist-server/server.mjs`) tetap diuji langsung secara lokal pada port terisolasi.

---

## 4. Passkey MFA Assurance & Kebijakan Reautentikasi Backend

### Temuan Awal
- Plugin `@better-auth/passkey` pada Better Auth `1.7.30` membuat `ba_session` aktif segera setelah `/api/auth/passkey/verify-authentication` berhasil, meskipun `twoFactorEnabled = 1`, dan endpoint seperti `/passkey/delete-passkey` serta `/passkey/update-passkey` hanya memakai `sessionMiddleware` (tanpa cek kesegaran sesi maupun status MFA KSB).

### Remediasi yang Diterapkan
1. **Modul `server/auth/sessionAssurance.ts`**:
   - Menegakkan kebijakan bahwa **WebAuthn `userVerification: 'required'` tidak pernah dihitung sebagai MFA** (`mfaVerified` tetap `false`, `requiresMfaStepUp = true`, `mfaSatisfied = false` saat `mfa_required = 1`).
   - Memeriksa eligibilitas identitas (`evaluateIdentityAccess`): menolak user tidak terdaftar, operator dengan `is_active = 0` (`ACCOUNT_DISABLED`), serta peran `technician` (`TECHNICIAN_ROLE_FORBIDDEN`).
   - Memusatkan kebijakan per-endpoint pada `resolveSensitiveAuthPolicy()` dan `checkSensitiveEndpointPolicy()` (`REAUTH_MAX_AGE_MS = 10 menit`).
2. **Database Hooks di `server/auth/betterAuth.ts`**:
   - `session.create.before`: Mencegat pembuatan sesi untuk akun nonaktif atau peran `technician`.
   - `session.create.after`: Mencatat `ba_session_assurance` (`authMethod: 'passkey', mfaVerified: false` untuk login Passkey).
   - `hasBetterAuthTables(db)`: Memerlukan tabel `015` **dan** `ba_session_assurance` (`016`), sehingga app otomatis fail-closed (`503`) sebelum kedua migrasi lengkap.
3. **Gerbang Pre-Handler, Post-Handler, & Reautentikasi di `server.ts`**:
   - **Login Passkey (`POST /api/auth/passkey/verify-authentication`)**: Memvalidasi eligibilitas identitas sebelum menerbitkan sesi; mengembalikan `authMethod: 'passkey'`, `mfaVerified: false`, `mfaAssuranceRequired: true`, `mfaSatisfied: false`, dan `userVerificationSatisfiesMfa: false` serta mempertahankan `Set-Cookie`.
   - **Step-up MFA (`POST /api/auth/two-factor/verify-totp` & `/two-factor/verify-backup-code`)**: Meningkatkan `ba_session_assurance` menjadi `passkey_totp` / `passkey_backup_code` (`mfaVerified = true`, `mfaSatisfied = true`), sekaligus menangani pergantian `session.id` oleh `replaceSession()` saat aktivasi TOTP pertama kali agar FK `ba_session_assurance` tetap konsisten.
   - **Endpoint KSB Khusus**:
     - `GET /api/auth/ksb/session-assurance`: Mengembalikan status autentikasi, validitas sesi, metode auth, status MFA, dan kesegaran reautentikasi (`401`/`403` bila tidak sah).
     - `POST /api/auth/ksb/reauthenticate`: Memverifikasi `password` (`verifyPassword`) atau `totpCode` (`betterAuthInstance.api.verifyTOTP`), dilindungi `reauthLockouts` (`AuthLockoutLimiter`), lalu memperbarui `ba_session_assurance.reauthenticatedAt` serta menyelaraskan `ba_session.createdAt`/`updatedAt`.
   - **Penegakan Kebijakan Ketat**:
     - Endpoint baca sensitif (`GET /passkey/list-user-passkeys`, `/list-sessions`, `/list-accounts`): wajib sesi sah + identitas aktif non-technician + **MFA terverifikasi** (`403 MFA_ASSURANCE_REQUIRED` bila login hanya via Passkey).
     - Endpoint mutasi sensitif (`GET /passkey/generate-register-options`, `POST /passkey/verify-registration`, `POST /passkey/delete-passkey`, `POST /passkey/update-passkey`, `POST /change-password`, `POST /change-email`, `POST /update-user`, `POST /delete-user`, `POST /unlink-account`, `POST /link-social`, `POST /revoke-session*`, `POST /two-factor/generate-backup-codes`): wajib sesi sah + identitas aktif + **MFA terverifikasi** + **reautentikasi segar (<= 10 menit)** (`403 REAUTHENTICATION_REQUIRED` bila kedaluwarsa).
     - `POST /two-factor/disable`: Diblokir dengan `403 MFA_POLICY_MANDATORY` saat kebijakan `mfa_required` berlaku.
     - `POST /two-factor/enable` & `POST /two-factor/get-totp-uri`: Memerlukan reautentikasi segar, serta memerlukan MFA terverifikasi jika 2FA sudah aktif (mencegah pembacaan rahasia TOTP oleh sesi Passkey tanpa MFA).
