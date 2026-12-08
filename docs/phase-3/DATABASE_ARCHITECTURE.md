# DATABASE ARCHITECTURE — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Engine Aktif:** SQLite via Node.js `node:sqlite` (`DatabaseSync`) · Mode `WAL` · `PRAGMA foreign_keys = ON` · `PRAGMA busy_timeout = 5000`  
**Sumber Audit:** `server/db/database.ts` (`001`–`008`), `server/db/repository.ts`, `server/db/adisValidator.ts`, `server/auth.ts`, `server/integrations/googleSheetsMirror.ts`.

---

## 1. Inventaris Tabel Aktual SQLite (Pasca-Migrasi `008`)

### 1.1 `service_categories` (Master Kategori Jasa)
- **Primary Key:** `id TEXT` (contoh: `cuci_toren`, `home_cleaning`, `jasa_custom`)
- **Kolom:** `code TEXT NOT NULL`, `name TEXT NOT NULL`, `short_name TEXT NOT NULL`, `description TEXT NOT NULL DEFAULT ''`, `icon_key TEXT NOT NULL DEFAULT 'jasa_custom'`, `spec_label TEXT NOT NULL`, `condition_label TEXT NOT NULL`, `repeat_cycle_days INTEGER CHECK (1..3650)`, `is_custom INTEGER CHECK (0,1)`, `is_active INTEGER CHECK (0,1)`, `show_on_public INTEGER CHECK (0,1)`, `sort_order INTEGER DEFAULT 0`, `updated_at TEXT NOT NULL`.
- **Relasi:** Direferensikan oleh `tariff_specs`, `tariff_conditions` (`ON DELETE CASCADE`) dan `service_orders` (`ON DELETE RESTRICT`).

### 1.2 `tariff_specs` & `tariff_conditions`
- **PK:** `id TEXT`
- **FK:** `category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE`
- **Money Columns:** `base_price INTEGER CHECK (base_price >= 0)` / `extra_cost INTEGER CHECK (extra_cost >= 0)`
- **Indexes:** `idx_tariff_specs_cat(category_id, sort_order)`, `idx_tariff_conds_cat(category_id, sort_order)`

### 1.3 `customers` (Data Induk Pelanggan)
- **PK:** `id TEXT` (`cust-<uuid>`)
- **Unique:** `normalized_phone TEXT NOT NULL UNIQUE` (`628...`)
- **Constraint:** `first_lead_source CHECK IN ('WhatsApp','TikTok','Instagram','Facebook','Website','Langganan/Repeat','Lainnya')`
- **PII Columns:** `name`, `phone`, `normalized_phone`, `latest_address`, `latest_area`, `created_at`, `updated_at`.

### 1.4 `technicians` (Mitra Teknisi)
- **PK:** `id TEXT` (`tech-...`)
- **JSON-as-TEXT:** `specialty_category_ids_json TEXT NOT NULL DEFAULT '[]'` *(belum dinormalisasi ke tabel junction `technician_specialties`)*
- **Status:** `is_active INTEGER CHECK (0,1)`

### 1.5 `service_orders` (Tabel Transaksi Order Inti)
- **PK:** `id TEXT` (`ord-<uuid>`)
- **Unique Keys:** `invoice_number TEXT NOT NULL UNIQUE`, `idx_orders_tracking_code` (`tracking_code`), `idx_orders_idempotency_key` (`idempotency_key WHERE idempotency_key IS NOT NULL`)
- **Foreign Keys:**
  - `customer_id -> customers(id) ON DELETE RESTRICT`
  - `category_id -> service_categories(id) ON DELETE RESTRICT`
  - `technician_id -> technicians(id) ON DELETE SET NULL`
  - *Catatan desain:* `spec_id` & `condition_id` tidak memakai FK agar histori snapshot tarif tetap aman bila tarif master diubah/dihapus.
- **Snapshot & JSON Columns:** `customer_name_snapshot`, `customer_phone_snapshot`, `category_name_snapshot`, `spec_label`, `condition_label`, `technician_name_snapshot`, `before_photos_json TEXT` *(Base64 Data URL JSON)*, `after_photos_json TEXT` *(Base64 Data URL JSON)*.
- **Kolom Uang (`INTEGER` IDR bulat):** `base_price`, `condition_cost`, `discount`, `total_price`, `operational_cost`, `technician_fee`, `paid_amount` (masing-masing `CHECK >= 0`).
- **Enum Checks:** `lead_source` (7 kanal kanonik), `status` (`Baru Masuk`, `Dijadwalkan`, `Dikerjakan`, `Selesai`, `Dibatalkan`), `payment_status` (`Belum Bayar`, `DP`, `Lunas`), `payment_method` (`Transfer Bank`, `QRIS`, `Tunai`), `is_test IN (0,1)`.
- **Indexes:** `idx_orders_date_time`, `idx_orders_customer_date`, `idx_orders_category`, `idx_orders_status`, `idx_orders_lead`, `idx_orders_tech_date`, `idx_orders_is_test`, `idx_orders_tracking_code`, `idx_orders_idempotency_key`.
- **Triggers (`008`):** `trg_service_orders_validate_insert`, `trg_service_orders_validate_update` (`WHEN NEW.is_test = 0`).

### 1.6 `audit_events` (Jejak Audit Append-Only)
- **PK:** `id INTEGER PRIMARY KEY AUTOINCREMENT`
- **Columns:** `event_at TEXT`, `entity_type CHECK IN ('order','tariff','customer','technician','system')`, `entity_id TEXT`, `action TEXT`, `actor TEXT`, `summary TEXT`, `payload_json TEXT` *(JSON-as-TEXT)*.
- **Index:** `idx_audit_event_at(event_at DESC, id DESC)`
- **Triggers (`008`):** `trg_audit_events_prevent_update` (`BEFORE UPDATE -> RAISE(ABORT)`), `trg_audit_events_prevent_delete` (`BEFORE DELETE -> RAISE(ABORT)`).

### 1.7 Tabel Sistem, Keamanan & Integrasi
- `app_settings` (`key PRIMARY KEY`, `value`, `updated_at`) — menyimpan passcode hash admin (`scrypt`), `admin_session_version`, `public_base_url`, `embed_allowed_origins`.
- `admin_sessions` (`token_hash PRIMARY KEY`, `is_persistent`, `expires_at`, `created_at`) + `idx_admin_sessions_exp`.
- `technician_tokens` (`id PRIMARY KEY`, `order_id FK CASCADE`, `technician_id FK CASCADE`, `token_hash UNIQUE`, `token_enc` AES-256-GCM, `expires_at`, `revoked_at`, `created_at`) + `idx_tech_tokens_order`, `idx_tech_tokens_hash`.
- `sheets_sync_queue` (`id AUTOINCREMENT`, `order_id`, `operation CHECK ('sync_order','delete_order','full_resync')`, `payload_json`, `status CHECK ('pending','processing','synced','failed')`, `attempts`, `next_retry_at`, `last_error`, `created_at`, `updated_at`) + `idx_sheets_queue_status_retry`.
- `schema_migrations` (`version PRIMARY KEY`, `description`, `applied_at`, `rollback_sql`).

---

## 2. Riwayat Migrasi Aktual (`001`–`008`)

1. `001_initial_oltp_schema`: 6 tabel inti OLTP.
2. `002_query_indexes`: 8 B-Tree index query operasional.
3. `003_technicians_and_payments`: `technicians`, kolom teknisi & pembayaran di `service_orders`, rekonstruksi `audit_events_v3`.
4. `004_editable_services_and_omnichannel`: metadata `service_categories`, rekonstruksi `customers_v4` & `service_orders_v4`.
5. `005_security_costs_and_field_evidence`: `app_settings`, kolom biaya operasional/komisi + foto Base64 & laporan lapangan.
6. `006_access_isolation_sessions_and_tracking`: `admin_sessions`, `technician_tokens`, `tracking_code`, `status_changed_at`.
7. `007_channels_canon_idempotency_and_sheets_queue`: kanonisasi 7 `lead_source`, `idempotency_key`, `is_test`, `sheets_sync_queue`.
8. `008_audit_immutability_and_order_guards`: trigger immutability `audit_events` (`DB-03`) & validasi konsistensi non-test `service_orders` (`DB-04`).

---

## 3. Data Masih Berbentuk JSON/String & Rencana Normalisasi Phase 3

| Tabel & Kolom | Format Saat Ini | Masalah Skala / Integritas | Rencana Phase 3 / Target PostgreSQL |
| :--- | :--- | :--- | :--- |
| `service_orders.before_photos_json`, `after_photos_json` | JSON array Data URL Base64 | Membesarkan DB, limit body `3mb`, tidak ter-cache | Ekstrak ke tabel `order_media` / Object Storage via `StorageProvider` (`SEC-11`/`GAP-09`) |
| `technicians.specialty_category_ids_json` | JSON string array | Tidak bisa di-query/FK oleh SQL index untuk filter jadwal | Di PostgreSQL dipetakan ke `JSONB` atau tabel junction `technician_specialties` |
| `audit_events.payload_json`, `sheets_sync_queue.payload_json` | JSON string | Sulit diindeks di SQLite | Di PostgreSQL dipetakan ke `JSONB` (GIN index opsional) |

---

## 4. Pemisahan Tegas Metrik Keuangan (`KSB-FIN` Phase 3)

Seluruh laporan tidak boleh mencampur definisi berikut ke dalam satu angka "pendapatan":

| Konsep Keuangan | Definisi Bisnis & Rumus Akurat | Sumber Kebenaran |
| :--- | :--- | :--- |
| **1. Nilai Order Pipeline Aktif** | `SUM(total_price)` untuk `status != 'Dibatalkan' AND is_test = 0` | `service_orders` |
| **2. Pendapatan Transaksi Diakui (Recognized Revenue)** | `SUM(total_price)` untuk `status = 'Selesai' AND is_test = 0` | `service_orders` |
| **3. Uang Diterima Kas Nyata (Net Cash Collected)** | `SUM(PAYMENT + DOWN_PAYMENT + ADDITIONAL_PAYMENT + ADJUSTMENT_PLUS) - SUM(REFUND + REVERSAL + ADJUSTMENT_MINUS)` untuk order `is_test = 0` | `payment_ledger` |
| **4. Uang Muka Ditahan (Active Down Payment / DP)** | Saldo kas masuk pada order berstatus `DP` yang belum `Selesai` dan belum `Dibatalkan` (`is_test = 0`) | `service_orders` + `payment_ledger` |
| **5. Piutang Usaha (Accounts Receivable)** | `SUM(MAX(0, total_price - net_paid_from_ledger))` untuk `status != 'Dibatalkan' AND is_test = 0` | `service_orders` + `payment_ledger` |
| **6. Pengeluaran Langsung Jasa (Direct Service Costs)** | `SUM(operational_cost + technician_fee)` pada order `is_test = 0` | `service_orders` |
| **7. Total Refund** | `SUM(amount)` transaksi `transaction_type = 'REFUND'` pada `payment_ledger` (`is_test = 0`) | `payment_ledger` |
| **8. Laba Kotor Jasa Selesai (Gross Profit)** | `Recognized Revenue (Selesai) - SUM(operational_cost + technician_fee WHERE status = 'Selesai')` | `service_orders` |
| **9. Laba Bersih Usaha (Net Operating Profit)** | `Laba Kotor - Beban Overhead Operasional Non-Order` *(belum ada tabel overhead di Phase 3 -> tidak disamakan dengan Laba Kotor)* | Membutuhkan modul Akuntansi/Expense terpisah (Phase 4) |
