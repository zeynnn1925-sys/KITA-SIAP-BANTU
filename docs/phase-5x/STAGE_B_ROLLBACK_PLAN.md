# STAGE B ROLLBACK PLAN — Better Auth Backend Foundation (Revised)

Dokumen ini menetapkan prosedur rollback terkontrol untuk fondasi backend Better Auth (Stage B) apabila ditemukan kendala teknis, dipisahkan menjadi tiga domain independen (**Application Rollback**, **Authentication Data Rollback**, dan **Schema Rollback**) agar sistem operasional CRM dan autentikasi admin eksisting (`ksb_admin_session`) tetap utuh tanpa kehilangan data.

---

## 0. Status Preview Database & Kebijakan Umum

- Database preview `/app/applet/3000/ksb_ops.sqlite` **tidak pernah dimigrasi** ke `015_better_auth_hybrid_schema` maupun `016_better_auth_referential_integrity_and_assurance` (dijaga oleh guard `isProtectedLivePreviewPath()`). Tidak ada rollback skema yang diperlukan pada direktori `3000/`.
- Selama Stage B, endpoint admin operasional `/api/admin/*`, cookie `ksb_admin_session`, RBAC 6 peran `operator_users`, dan integrasi Google OAuth/Sheets tetap aktif dan independen dari `/api/auth/*`.
- **Aturan Wajib**: Rollback **dilarang** menghapus baris `operator_users` atau menjatuhkan kolom secara otomatis (`DROP COLUMN` / table rebuild) karena dapat memicu risiko penguncian WAL, kegagalan constraint, atau hilangnya jejak audit pemetaan identitas.

---

## A. Application Rollback (Mengembalikan Aplikasi ke Kondisi Pra-Stage B)

1. **Rollback Kode Runtime Server (`server.ts`)**:
   - Hapus import `toNodeHandler` (`better-auth/node`), `verifyPassword` (`better-auth/crypto`), `./server/auth/betterAuth.ts`, dan `./server/auth/sessionAssurance.ts`.
   - Hapus `validateBetterAuthSecurityConfig(...)`, `reauthLockouts`, `betterAuthInstance`, `betterAuthNodeHandler`, dan route `app.all('/api/auth/*', ...)` sebelum `express.json()`.
2. **Hapus Modul Stage B** (jika ingin menghapus kode Stage B sepenuhnya):
   - `server/auth/betterAuth.ts`
   - `server/auth/sessionAssurance.ts`
   - `server/db/migrations/phase5xAuthSqliteMigrations.ts`
   - `server/db/migrations/phase5xAuthPostgresSchema.ts`
   - `tests/integration/phase5xStageBAuthFoundation.test.ts`
   - `.github/workflows/docker-ci.yml` (opsional; tidak memengaruhi `.github/workflows/ci.yml`)
3. **Pertahankan Kebersihan Backup & Env**:
   - Pertahankan key `ba_*` pada `forbiddenTopKeys` di `server/db/backup.ts` hingga seluruh tabel `ba_*` bersih jika diinginkan, atau kembalikan diff pada `server/db/backup.ts` dan `.env.example`.
4. **Restore Dependensi (`package.json` & `package-lock.json`)**:
   - Kembalikan ke commit sebelum Stage B (`git checkout <pre-stage-b-commit> -- package.json package-lock.json`) lalu jalankan `npm ci`.
5. **Verifikasi Layanan Pasca Application Rollback**:
   - Pastikan `/api/health` dan `/api/ready` mengembalikan `200 OK`.
   - Pastikan `/api/admin/auth/login` (cookie `ksb_admin_session`) dan integrasi Google Sheets berjalan normal.
   - Jalankan `npx tsc --noEmit`, `npm run build`, dan `npm test`.

---

## B. Authentication Data Rollback (Prosedur Backup, Verifikasi, dan Retensi Data Auth)

Jika tabel `ba_*` pernah diisi pada lingkungan staging/uji sebelum Stage B ditarik kembali:

1. **Hentikan Penulisan Auth & Ambil Snapshot Terenkripsi**:
   - Hentikan sementara container/proses aplikasi (agar WAL SQLite di-checkpoint bersih).
   - Jalankan backup file SQLite fisik secara konsisten (`sqlite3 ksb_ops.sqlite ".backup 'ksb_ops_pre_rollback.sqlite'"`) plus checksum SHA-256.
   - Catat bahwa `buildBackupPayload()` / `verifyBackupBundle()` CRM **memblokir** ekspor/impor `ba_user`, `ba_session`, `ba_session_assurance`, `ba_account`, `ba_verification`, `ba_two_factor`, `ba_passkey`, dan `ba_rate_limit` agar kredensial & token autentikasi tidak bocor ke file backup operasional JSON.
2. **Validasi Sebelum Modifikasi Data**:
   - Hitung jumlah record aktif pada `ba_user`, `ba_session`, `ba_session_assurance`, `ba_two_factor`, `ba_passkey`, dan baris `operator_users` yang memiliki `email IS NOT NULL OR auth_user_id IS NOT NULL`.
   - Jika terdapat sesi aktif (`ba_session`), cabut dengan `DELETE FROM "ba_session";` terlebih dahulu tanpa menyentuh `operator_users` atau `admin_sessions` (cookie `ksb_admin_session`).
3. **Audit Relasi Operator Link**:
   - Sebelum menonaktifkan atau mengosongkan `ba_user`, verifikasi tidak ada ketergantungan autentikasi aktif pada `/api/auth/*`. Karena trigger `016` menerapkan `ON DELETE SET NULL`, penghapusan baris `ba_user` tidak menghapus baris `operator_users`.

---

## C. Schema Rollback (Tabel `ba_*`, Trigger `016`, dan 4 Kolom Aditif `operator_users`)

Urutan rollback skema wajib mengikuti **LIFO (`016` lalu `015`)** melalui `rollbackMigrationStep()` di `server/db/migrationEngine.ts`.

### C.1 Langkah Rollback Otomatis yang Aman (`016` -> `015`)

1. **Rollback Migrasi `016_better_auth_referential_integrity_and_assurance`**:
   - Menjalankan `MIG_016_DOWN`:
     - Menghapus trigger `trg_ba_user_update_cascade_operator`, `trg_ba_user_delete_nullify_operator`, `trg_operator_users_auth_user_fk_upd`, `trg_operator_users_auth_user_fk_ins`.
     - Menghapus indeks `ba_session_assurance_userId_idx` dan tabel `ba_session_assurance`.
     - Menghapus catatan `016_better_auth_referential_integrity_and_assurance` dari `schema_migrations`.
2. **Rollback Migrasi `015_better_auth_hybrid_schema`**:
   - Menjalankan `MIG_015_DOWN`:
     - Menghapus indeks `idx_operator_users_auth_user`, `idx_operator_users_email`, dan seluruh indeks `ba_*`.
     - Menghapus tabel `ba_rate_limit`, `ba_passkey`, `ba_two_factor`, `ba_verification`, `ba_account`, `ba_session`, `ba_user`.
     - Menghapus catatan `015_better_auth_hybrid_schema` dari `schema_migrations`.

### C.2 Audit 4 Kolom Aditif pada `operator_users` (Tidak Dihapus Otomatis)

Migrasi `015` menambahkan 4 kolom aditif non-destruktif pada `operator_users`:

| Kolom | Tipe & Constraint | Kebijakan Rollback | Risiko Jika Dihapus Otomatis |
| :--- | :--- | :--- | :--- |
| `email` | `TEXT` (nullable, diindeks via `idx_operator_users_email` yang di-drop oleh `015` DOWN) | **Dipertahankan (retention)** pada rollback otomatis | `ALTER TABLE DROP COLUMN` pada SQLite berisiko gagal saat ada dependensi indeks/view atau memicu table-rebuild penuh |
| `auth_user_id` | `TEXT` (nullable; trigger `016` & indeks unik di-drop saat rollback) | **Dipertahankan (retention)** sebagai nilai `NULL`/audit histori link | Table rebuild berisiko memutus FK `operator_sessions.operator_id -> operator_users(id)` dan mengunci write OLTP |
| `must_reset_password` | `INTEGER NOT NULL DEFAULT 0 CHECK (IN (0, 1))` | **Dipertahankan (retention)** dengan default aman `0` | Menghapus kolom pada SQLite lama atau table rebuild meningkatkan risiko downtime & korupsi WAL |
| `mfa_required` | `INTEGER NOT NULL DEFAULT 1 CHECK (IN (0, 1))` | **Dipertahankan (retention)** dengan default aman `1` | Menghilangkan catatan kebijakan per-operator jika Stage B kembali diaktifkan |

- Seluruh query `server/auth.ts` saat ini menggunakan daftar kolom eksplisit (tidak bergantung pada posisi `SELECT *` yang memecah UI/API jika kolom aditif bernilai `NULL`/default).
- Jika di lingkungan PostgreSQL atau SQLite staging benar-benar diperlukan pembersihan total kolom pasca-verifikasi backup, prosedur manual terpisah barulah dapat dijalankan setelah jendela pemeliharaan (`VACUUM`/maintenance window), **bukan** lewat rollback otomatis.
- Untuk skema pendamping PostgreSQL (`server/db/migrations/phase5xAuthPostgresSchema.ts`), rollback tersedia secara eksplisit pada `POSTGRES_PHASE5X_ROLLBACK_DDL` (mengurutkan `DROP CONSTRAINT fk_operator_users_auth_user`, drop indeks parsial, dan drop tabel `ba_session_assurance` / `ba_*`).
