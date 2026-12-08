# POSTGRESQL MIGRATION READINESS PLAN
## KITA SIAP BANTU — Phase 3 Architecture & Phase 4 Cutover Blueprint

**Status:** `DESIGN & DISPOSABLE VERIFICATION READY — LIVE CUTOVER BLOCKED`  
**Target:** Migrasi terkontrol dari SQLite (`node:sqlite`, `3000/ksb_ops.sqlite` pada environment target nantinya) ke Cloud SQL PostgreSQL 16 (Phase 4).  
**Peringatan Keras:** Migrasi live ke Cloud SQL **BELUM** dijalankan dan berstatus **BLOCKED** karena instance Cloud SQL, kredensial database, Secret Manager, dan persetujuan cutover pemilik belum tersedia.

---

## 1. Prinsip Dasar Migrasi Data

1. **Zero Data Loss & Zero Silent Corruption:** Tidak ada pemotongan data finansial, tanggal, atau relasi secara diam-diam.
2. **Freeze Window:** Penulisan ke SQLite dihentikan (`maintenance mode` / scale-to-zero sementara atau read-only guard) sebelum extract final dimulai.
3. **Deterministic Extract & Idempotent Load:** Setiap batch extract memiliki manifest checksum SHA-256 dan hasil rekonsiliasi 12 metrik wajib bernilai nol selisih sebelum aplikasi beralih ke PostgreSQL.
4. **Never Trust Row Count Alone:** Validasi wajib memeriksa jumlah baris, keutuhan PK/FK, jumlah total nominal IDR (`NUMERIC(14,0)`), tidak ada invoice ganda, dan tidak ada selisih `service_orders.paid_amount` vs `payment_ledger`.

---

## 2. Pipeline ETL 14-Langkah (Phase 4 Execution Blueprint)

| Langkah | Nama Tahap | Detail Eksekusi & Gate |
|---|---|---|
| 1 | **Schema Mapping** | Jalankan DDL target `/server/db/migrations/postgresTargetSchema.ts` pada database PostgreSQL kosong. Verifikasi seluruh tabel, `CHECK` constraints, indeks unik, dan trigger PL/pgSQL `prevent_append_only_mutation()` aktif. |
| 2 | **Data Mapping** | Terapkan pemetaan tipe dari `/docs/phase-3/SQLITE_POSTGRES_MAPPING.md`: `INTEGER` uang -> `NUMERIC(14,0)`, `0/1` -> `BOOLEAN`, JSON TEXT -> `JSONB`, tanggal `YYYY-MM-DD` -> `DATE`, timestamp ISO -> `TIMESTAMPTZ`. |
| 3 | **Extract (Read-Only Snapshot)** | Ambil snapshot SQLite via `VACUUM INTO` atau koneksi read-only (`{ readOnly: true }`) saat write aktif sudah dihentikan. Hitung metrik baseline sumber menggunakan `runPhase3Reconciliation()`. |
| 4 | **Transform & Sanitization** | Validasi JSON (`specialty_category_ids`, `before_photos_json`, `after_photos_json`, `payload_json`, `metadata_json`) valid sebelum diubah ke `JSONB`; validasi seluruh enum & angka negatif/nol; verifikasi relasi FK tidak yatim. |
| 5 | **Load (Topological Dependency Order)** | Muat ke PostgreSQL dalam transaksi terurut berdasarkan graf FK: `(1) schema_migrations -> (2) system_settings -> (3) service_categories -> (4) tariff_specs & tariff_conditions -> (5) customers -> (6) technicians -> (7) invoice_sequences -> (8) service_orders -> (9) order_media -> (10) payment_ledger -> (11) audit_events -> (12) sheets_sync_queue -> (13) admin_auth & sessions (atau reset sesi paksa pasca-cutover)`. |
| 6 | **Foreign Key Validation** | Pastikan tidak ada pelanggaran `ON DELETE RESTRICT` / `SET NULL` dan tidak ada trigger append-only yang ter-bypass (catatan: insert awal diizinkan karena trigger hanya memblokir `UPDATE` dan `DELETE`). |
| 7 | **Row Count Comparison** | Bandingkan exact row count tiap tabel (pelanggan, order non-test, invoice unik, transaksi ledger, event audit, media, teknisi, kategori tarif) antara sumber SQLite dan target PostgreSQL. |
| 8 | **Financial Reconciliation** | Bandingkan 5 angka finansial utama (total nilai order aktif, gross inflow ledger, total refund/reversal, net cash collected, total piutang outstanding) hingga selisih = **Rp 0**. |
| 9 | **Referential Integrity Verification** | Pastikan `orphan_order_customers = 0`, `orphan_ledger_orders = 0`, dan `order_ledger_mismatches = 0` di PostgreSQL. |
| 10 | **Duplicate Detection** | Pastikan `duplicate_invoices = 0`, `tracking_code` unik, `normalized_phone` pelanggan unik, dan `transaction_reference` di `payment_ledger` unik. |
| 11 | **Missing Record Detection** | Bandingkan daftar himpunan `id` primary key antara extract SQLite dan tabel target PostgreSQL; selisih himpunan (`EXCEPT`) wajib kosong pada kedua arah. |
| 12 | **Timestamp & Timezone Validation** | Verifikasi seluruh `created_at`, `updated_at`, `event_at` terkonversi valid menjadi `TIMESTAMPTZ` UTC tanpa geser tanggal `service_date` (`Asia/Jakarta` `DATE`). |
| 13 | **Post-Migration Application Smoke Test** | Jalankan instance backend uji mengarah ke PostgreSQL target: uji `/api/health`, `/api/ready`, `GET /api/public/services`, pembuatan order uji sementara, pelacakan, dan login admin. |
| 14 | **Rollback Gate (If Any Mismatch)** | Jika langkah 6–13 gagal satu poin pun: **BATALKAN CUTOVER**, pertahankan traffic tetap/kembali ke SQLite snapshot awal, arsipkan log ketidaksesuaian, dan jangan hapus database SQLite sumber. |

---

## 3. Urutan Pengisian & Penyesuaian Identity / Sequence

- Pada tabel `audit_events` yang menggunakan `BIGINT GENERATED ALWAYS AS IDENTITY`, impor eksplisit `id` lama harus menggunakan `OVERRIDING SYSTEM VALUE`, diikuti sinkronisasi sequence:
  ```sql
  SELECT setval(pg_get_serial_sequence('audit_events', 'id'), COALESCE(MAX(id), 1)) FROM audit_events;
  ```
- Pada `invoice_sequences`, `last_seq` diimpor langsung lalu diverifikasi terhadap `MAX` nomor urut dari `service_orders.invoice_number` per `date_key`.

---

## 4. Syarat Pra-Cutover (Go / No-Go Gates)

1. Keputusan pemilik bisnis pada `/docs/phase-3/OWNER_DECISIONS_REQUIRED.md` sudah final (terutama format invoice, kebijakan refund/pembatalan, dan retensi data).
2. Data dummy pada database preview telah dibersihkan (start clean atau migrasi hanya master tarif + data valid).
3. Cloud SQL PostgreSQL, Cloud Storage (`order_media`), dan Secret Manager telah diprovisioning dengan akses IAM least-privilege.
4. Uji coba dry-run penuh ETL (langkah 1–14) lulus 100% pada data uji tanpa 1 rupiah pun selisih.
