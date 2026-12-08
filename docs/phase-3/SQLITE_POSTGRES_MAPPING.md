# SQLITE TO POSTGRESQL MAPPING — KITA SIAP BANTU

**Target Produksi:** Cloud SQL for PostgreSQL 16 (atau 15+)  
**Catatan:** Dokumen ini adalah spesifikasi mapping skema & query. Tidak ada migrasi aktif terhadap `/app/applet/3000/` pada Phase 3.

---

## 1. Pemetaan Tipe Data & Presisi

| Kategori | SQLite Saat Ini | PostgreSQL Target | Alasan & Catatan |
| :--- | :--- | :--- | :--- |
| **Surrogate/Domain ID** | `TEXT PRIMARY KEY` (`ord-<uuid>`, `cust-<uuid>`) | `TEXT PRIMARY KEY` (atau `VARCHAR(64)`) | Mempertahankan ID prefiks existing (`cuci_toren`, `ord-...`, `cust-...`) tanpa memutus tautan eksternal maupun data historis |
| **Auto-Increment ID** | `INTEGER PRIMARY KEY AUTOINCREMENT` (`audit_events.id`, `sheets_sync_queue.id`) | `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Aman untuk pertumbuhan jutaan baris `audit_events` & `payment_ledger` |
| **Nominal Uang (IDR)** | `INTEGER` (Rupiah bulat) | `NUMERIC(14, 0)` atau `BIGINT` *(dilarang `REAL` / `DOUBLE PRECISION`)* | Presisi desimal eksak bebas floating-point error hingga triliunan rupiah |
| **Kuantitas / Urutan / Durasi** | `INTEGER` | `INTEGER` | `sort_order`, `repeat_cycle_days`, `attempts`, `last_seq` |
| **Boolean Flags** | `INTEGER CHECK (x IN (0, 1))` (`is_active`, `is_test`, `is_persistent`) | `BOOLEAN NOT NULL DEFAULT FALSE/TRUE` | Native PostgreSQL boolean; transformasi ETL memetakan `0 -> false`, `1 -> true` |
| **Timestamp UTC** | `TEXT` (ISO-8601 `...Z`) | `TIMESTAMPTZ NOT NULL` | Menyimpan waktu absolut UTC dengan dukungan konversi zona `AT TIME ZONE 'Asia/Jakarta'` |
| **Tanggal & Jam Jadwal** | `date TEXT` (`YYYY-MM-DD`), `time TEXT` (`HH:MM`) | `service_date DATE NOT NULL`, `service_time TIME(0) NOT NULL` *(atau `VARCHAR(5)` valid `HH:MM`)* | Memudahkan query kalender & pengurutan jam tanpa ambiguity timezone pada jam kunjungan |
| **JSON Terstruktur** | `TEXT` (`payload_json`, `specialty_category_ids_json`, `metadata_json`) | `JSONB NOT NULL DEFAULT ...` | Mendukung validasi JSON di level engine dan indexing GIN |
| **Binary / File** | Belum ada (`BLOB` tidak dipakai; foto pakai Base64 text) | Metadata di PostgreSQL (`order_media`), payload file biner di **Cloud Storage** | Menghindari pembengkakan database OLTP |

---

## 2. Pemetaan Constraint, Index & Trigger

| Fitur SQLite | Padanan PostgreSQL | Catatan Implementasi |
| :--- | :--- | :--- |
| `PRAGMA foreign_keys = ON` | Aktif bawaan di PostgreSQL | Tetap pakai `ON DELETE RESTRICT` (`customers`, `service_categories`), `ON DELETE SET NULL` (`technicians`), `ON DELETE CASCADE` (`tariff_*`, `technician_tokens`) |
| Partial Unique Index (`WHERE idempotency_key IS NOT NULL`) | Didukung identik (`CREATE UNIQUE INDEX ... WHERE idempotency_key IS NOT NULL`) | Kompatibel 100% di PostgreSQL |
| `UNIQUE` `normalized_phone`, `invoice_number`, `tracking_code` | `UNIQUE` constraint / unique index | Identik; nama constraint eksplisit `uq_orders_invoice_number` |
| Trigger `BEFORE UPDATE / DELETE` (`RAISE(ABORT)`) pada `audit_events` & `payment_ledger` | PL/pgSQL trigger function `prevent_append_only_mutation()` yang melempar `RAISE EXCEPTION` | Proteksi engine-level terhadap `UPDATE`/`DELETE` yang tidak sah |
| Cross-column `CHECK` di `service_orders` | Native table `CHECK (...)` | PostgreSQL mendukung penuh table-level cross-column `CHECK` |
| `PRAGMA wal_checkpoint` / `VACUUM INTO` | Tidak berlaku di PostgreSQL | Digantikan MVCC + `pg_basebackup` / Cloud SQL Automated Backups + PITR |

---

## 3. Semantik Transaksi, Concurrency & Query Compatibility

1. **Transaksi & Locking (`BEGIN IMMEDIATE` -> PostgreSQL):**
   - SQLite memakai `BEGIN IMMEDIATE` karena single-writer lock.
   - Pada PostgreSQL multi-connection/Cloud Run:
     - **Kapasitas Slot (`BUG-04`):** Gunakan transaksi `BEGIN` + `SELECT id FROM technicians WHERE is_active = TRUE FOR UPDATE` (atau `pg_advisory_xact_lock(hashtext('slot:' || date || ':' || hour))`) agar dua request paralel pada detik yang sama ter-serialisasi rapi tanpa melebihi kuota teknisi.
     - **Sequence Invoice (`DB-09`):** `INSERT INTO invoice_sequences (date_key, last_seq, updated_at) VALUES ($1, 1, NOW()) ON CONFLICT (date_key) DO UPDATE SET last_seq = invoice_sequences.last_seq + 1, updated_at = NOW() RETURNING last_seq;` — 100% atomik dan bebas scan.
2. **Perubahan Sintaks Query Wajib Saat Adaptor PostgreSQL Dibuat (Phase 4):**
   - `substr(time, 1, 2)` -> `TO_CHAR(service_time, 'HH24')` atau `LEFT(time_text, 2)`
   - `MAX(0, a - b)` *(2-arg scalar max SQLite)* -> **`GREATEST(0, a - b)`** *(karena di PostgreSQL `MAX()` adalah aggregate function!)*
   - `INSERT ... ON CONFLICT DO UPDATE SET ... = excluded....` -> Kompatibel hampir identik (PostgreSQL menggunakan `EXCLUDED.col`), hanya parameter binding memakai `$1, $2, ...` alih-alih `?`.
   - `PRAGMA integrity_check` -> Digantikan pengecekan konektivitas `SELECT 1`, validasi constraint, dan rekonsiliasi data.
