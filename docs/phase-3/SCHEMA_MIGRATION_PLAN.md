# SCHEMA MIGRATION PLAN — KITA SIAP BANTU

**Prinsip Wajib:** Tidak ada migrasi otomatis pada database produksi aktif ataupun `/app/applet/3000/`. Setiap perubahan DDL memiliki tahap pra-kondisi, backup, validasi pasca-kondisi, dan rollback.

---

## 1. Peta Evolusi Skema Bertahap

### Fase A — Evolusi Skema SQLite Phase 3 (Diuji Hanya di Disposable Temp DB)
Terdiri dari paket migrasi ber-checksum (`server/db/migrations/phase3SqliteMigrations.ts`) yang dijalankan oleh `MigrationEngine`:
1. **`009_migration_checksum_and_audit_meta`**: Menambahkan kolom `checksum TEXT`, `execution_ms INTEGER`, `status TEXT` pada `schema_migrations` tanpa menghapus riwayat `001`–`008`.
2. **`010_service_orders_table_checks_and_order_media`**:
   - **Pra-kondisi:** Verifikasi tidak ada baris `is_test = 0` yang melanggar rumus `total_price`, aturan `payment_status`, maupun status `Dibatalkan`. Menormalkan baris uji `is_test = 1` hanya jika diperlukan/ditandai.
   - **DDL:** Rekonstruksi tabel `service_orders_v10` (`PRAGMA foreign_keys = OFF`, `BEGIN IMMEDIATE`) yang menambahkan **table-level cross-column `CHECK` constraints** langsung di definisi tabel, ditambah tabel `order_media` (metadata storage foto tanpa menyimpan Base64 baru).
   - **Pasca-kondisi:** `PRAGMA foreign_key_check`, rebuild seluruh index + trigger `008` yang sempat ter-drop bersama tabel lama, dan verifikasi jumlah baris + total nilai order identik sebelum/sesudah migrasi.
3. **`011_payment_ledger_append_only`**:
   - Membuat tabel `payment_ledger` + index (`order_id`, `transaction_reference`, `idempotency_key`, `created_at`) + trigger immutability `trg_payment_ledger_prevent_update` & `trg_payment_ledger_prevent_delete`.
   - **Backfill terkontrol:** Untuk order eksisting yang memiliki `paid_amount > 0`, menyisipkan entri pembukaan ter-referensi (`idempotency_key = 'backfill:' || order_id`, `transaction_type = 'DOWN_PAYMENT' / 'PAYMENT'`) sehingga saldo ledger langsung cocok 100% dengan `service_orders.paid_amount`.
4. **`012_invoice_sequences`**:
   - Membuat tabel `invoice_sequences(date_key TEXT PRIMARY KEY, last_seq INTEGER NOT NULL CHECK (last_seq >= 0), updated_at TEXT NOT NULL)`.
   - **Backfill:** Memindai `service_orders.invoice_number` berpola `KSB-YYMMDD-NNN` dan mengisi `MAX(seq)` per `date_key` sehingga penomoran berikutnya selalu melanjutkan nomor tertinggi.

### Fase B — Target Skema Cloud SQL PostgreSQL (Phase 4 / Infra Ready)
- Skrip DDL target tersedia terpisah pada `server/db/migrations/postgresTargetSchema.ts` (menggunakan `NUMERIC(14,0)`, `TIMESTAMPTZ`, `BOOLEAN`, `JSONB`, `BIGINT GENERATED ALWAYS AS IDENTITY`, `GREATEST()`, dan fungsi trigger PL/pgSQL).
- Dieksekusi pada instance Cloud SQL baru yang kosong sebelum proses ETL Extract-Transform-Load & rekonsiliasi.

---

## 2. Protokol Eksekusi Aman & Rollback Setiap Migrasi

1. **Backup Pra-Migrasi Wajib:** Eksekusi `createPreRestoreSnapshot()` + `PRAGMA integrity_check` sebelum membuka transaksi migrasi.
2. **Precondition Check:** Jika ada data korup/anomali pada tabel target, transaksi migrasi dibatalkan sebelum menyentuh DDL.
3. **Checksums & Single-Run Lock:** Engine menghitung `SHA-256` dari `upSql`; jika versi sudah tercatat di `schema_migrations` dengan checksum berbeda, startup langsung berhenti dengan error konfigurasi.
4. **Postcondition Verification:** Verifikasi `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, jumlah trigger wajib, dan count/sum record sebelum commit/selesai.
5. **Rollback Plan:**
   - Kegagalan di tengah transaksi otomatis memicu SQLite `ROLLBACK`.
   - Kegagalan pasca-migrasi dipulihkan dengan menghentikan proses dan mengganti file database aktif menggunakan snapshot `ksb-pre-restore-*.sqlite` (untuk SQLite) atau Cloud SQL Point-in-Time Recovery / snapshot pra-cutover (untuk PostgreSQL).
