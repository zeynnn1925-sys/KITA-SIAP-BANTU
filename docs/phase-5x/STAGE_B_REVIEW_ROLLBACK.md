# STAGE B REVIEW ROLLBACK AUDIT — Phase 5X Acceptance Gate

Dokumen ini merangkum hasil audit kelengkapan rollback Stage B beserta prosedur verifikasi terpisah untuk **Application Rollback**, **Authentication Data Rollback**, dan **Schema Rollback**.

---

## 1. Ringkasan Temuan Review & Perbaikan

- **Temuan Sebelumnya**: Rencana rollback awal hanya membahas rollback kode dan `015_better_auth_hybrid_schema`, tanpa memisahkan rollback data autentikasi dari rollback skema serta belum mengaudit keempat kolom aditif pada `operator_users`.
- **Perbaikan yang Diterapkan**:
  1. Pemisahan tegas menjadi **A. Application Rollback**, **B. Authentication Data Rollback**, dan **C. Schema Rollback** di `docs/phase-5x/STAGE_B_ROLLBACK_PLAN.md`.
  2. Penambahan prosedur rollback LIFO **016 -> 015** menyusul penambahan migrasi `016_better_auth_referential_integrity_and_assurance`.
  3. Penegasan bahwa keempat kolom aditif (`email`, `auth_user_id`, `must_reset_password`, `mfa_required`) pada `operator_users` **tidak dihapus otomatis** saat rollback untuk menghindari table-rebuild destruktif dan potensi putusnya FK `operator_sessions`.
  4. Penambahan `POSTGRES_PHASE5X_ROLLBACK_DDL` di `server/db/migrations/phase5xAuthPostgresSchema.ts` sebagai pasangan non-destruktif untuk target PostgreSQL.

---

## 2. Matriks Prosedur Rollback Terpisah

| Domain | Cakupan | Dampak ke Layanan CRM Aktif | Bukti Pengujian Lokal |
| :--- | :--- | :--- | :--- |
| **A. Application** | `server.ts` mount `/api/auth/*`, `betterAuth.ts`, `sessionAssurance.ts`, `package.json`/`package-lock.json` | Zero downtime ke `/api/admin/*` (`ksb_admin_session`) & OLTP pesanan | Route `/api/auth/*` tetap terisolasi sebelum `express.json()` |
| **B. Auth Data** | Backup fisik SQLite + checksum, pencabutan `ba_session`, pencegahan ekspor `ba_*` via `verifyBackupBundle()` | Tidak mencemari JSON backup operasional (`ba_session_assurance` & `ba_rate_limit` juga diblokir) | Diverifikasi di test #14 (`verifyBackupBundle`) |
| **C. Schema** | LIFO `rollbackMigrationStep`: `016` (4 trigger + `ba_session_assurance`) -> `015` (indeks & tabel `ba_*`), 4 kolom `operator_users` dipertahankan | Data `service_orders`, `customers`, `operator_users`, dan `payment_ledger` 100% utuh | Diverifikasi di test #5/#6 dan test #18 (`phase5xStageBAuthFoundation.test.ts`) |

---

## 3. Verifikasi Urutan Rollback Migrasi (016 -> 015)

Urutan eksekusi yang teruji pada database terisolasi (`tests/integration/phase5xStageBAuthFoundation.test.ts`, Test #5/#6 & #18):

1. `rollbackMigrationStep(db, step016)`:
   - `isBetterAuthAssuranceSchemaAvailable(db)` kembali menjadi `false`.
   - Keempat trigger `trg_operator_users_auth_user_fk_ins`, `trg_operator_users_auth_user_fk_upd`, `trg_ba_user_delete_nullify_operator`, `trg_ba_user_update_cascade_operator` terhapus.
   - Baris pada `operator_users` dan 4 kolom aditif tetap utuh tanpa kehilangan data.
2. `rollbackMigrationStep(db, step015)`:
   - `isBetterAuthSchemaAvailable(db)` kembali menjadi `false`.
   - Seluruh tabel `ba_*` dan indeksnya terhapus; `service_orders` dan tabel inti tetap utuh.
3. Jalur balik PostgreSQL (untuk skema pendamping Stage B masa depan):
   - Mengacu `POSTGRES_PHASE5X_ROLLBACK_DDL` pada `server/db/migrations/phase5xAuthPostgresSchema.ts` (menghapus `CONSTRAINT fk_operator_users_auth_user`, indeks parsial, dan tabel `ba_*` secara `IF EXISTS`).
