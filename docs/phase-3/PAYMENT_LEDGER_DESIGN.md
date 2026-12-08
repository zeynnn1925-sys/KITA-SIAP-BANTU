# PAYMENT LEDGER DESIGN (`DB-04`) — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Status:** Desain + Implementasi Prototype Teruji pada Database Disposable (`server/db/phase3LedgerAndInvoice.ts` & `server/db/migrations/phase3SqliteMigrations.ts`)  
**Catatan Tata Kelola:** Aturan bisnis final untuk mekanisme refund & pembatalan order berstatus `DP`/`Lunas` tetap menunggu persetujuan pemilik (`OWNER DECISION REQUIRED`).

---

## 1. Masalah Model Saat Ini & Tujuan Ledger

Saat ini `service_orders` hanya menyimpan 3 kolom ringkas (`payment_status`, `payment_method`, `paid_amount`). Penimpaan nilai secara langsung menghilangkan jejak kapan uang masuk, metode per cicilan, siapa yang mengoreksi nominal, serta riwayat refund atau pembatalan transaksi.

`payment_ledger` dirancang sebagai **sub-ledger kas append-only** sehingga setiap rupiah perubahan kas pada order memiliki jejak transaksi yang tidak dapat diubah maupun dihapus.

---

## 2. Desain Struktur Tabel `payment_ledger`

Evaluasi berdasarkan kebutuhan operasional aktual KITA SIAP BANTU menghasilkan 13 kolom ber-fungsi jelas:

| Kolom | Tipe SQLite / PostgreSQL | Constraint & Fungsi |
| :--- | :--- | :--- |
| `id` | `TEXT PK` / `TEXT PK` | ID unik transaksi (`pay-<uuid>`). |
| `order_id` | `TEXT NOT NULL` | FK `REFERENCES service_orders(id) ON DELETE RESTRICT` (selalu terikat pada order valid). |
| `transaction_reference` | `TEXT NOT NULL UNIQUE` | Referensi bisnis terbaca manusia (`TRX-YYMMDD-<hex>` / nomor bukti transfer/QRIS). |
| `transaction_type` | `TEXT NOT NULL` | Enum: `'PAYMENT'`, `'DOWN_PAYMENT'`, `'ADDITIONAL_PAYMENT'`, `'REFUND'`, `'REVERSAL'`, `'ADJUSTMENT_PLUS'`, `'ADJUSTMENT_MINUS'`. |
| `amount` | `INTEGER` / `NUMERIC(14,0)` | Selalu **positif (`CHECK (amount > 0)`)**; arah kas (+/-) ditentukan eksplisit oleh `transaction_type`. |
| `payment_method` | `TEXT NOT NULL` | `'Transfer Bank'`, `'QRIS'`, `'Tunai'`. |
| `resulting_payment_status` | `TEXT NOT NULL` | Snapshot status pembayaran order pasca-transaksi (`'Belum Bayar'`, `'DP'`, `'Lunas'`) untuk audit kronologis. |
| `reference_transaction_id` | `TEXT NULL` | Self-FK `REFERENCES payment_ledger(id) ON DELETE RESTRICT`. **Wajib terisi** jika `transaction_type IN ('REFUND', 'REVERSAL')` agar setiap pengembalian/pembatalan menunjuk transaksi asal yang sah. |
| `notes` | `TEXT NOT NULL DEFAULT ''` | Alasan transaksi (wajib non-kosong untuk `REFUND`, `REVERSAL`, dan `ADJUSTMENT_*`). |
| `created_at` | `TEXT` / `TIMESTAMPTZ` | Timestamp UTC pencatatan server. |
| `created_by` | `TEXT NOT NULL` | Identitas operator terautentikasi (`actor_id` / `'admin'`), tidak pernah dari klaim frontend. |
| `idempotency_key` | `TEXT NULL` | Unique partial index (`WHERE idempotency_key IS NOT NULL`) per `(order_id, idempotency_key)` untuk mencegah klik ganda / retry network menggandakan nominal kas. |
| `metadata_json` | `TEXT` / `JSONB` | Metadata tambahan ter-sanitasi (misal `{ source, channel, receiptRef }`). |

### Perlindungan Immutability & Referential Rules
1. Trigger `trg_payment_ledger_prevent_update` (`BEFORE UPDATE -> RAISE(ABORT)`).
2. Trigger `trg_payment_ledger_prevent_delete` (`BEFORE DELETE -> RAISE(ABORT)`).
3. `reference_transaction_id`:
   - Harus mengacu ke transaksi milik `order_id` yang **sama** dan bertipe kredit/masuk (`PAYMENT`, `DOWN_PAYMENT`, `ADDITIONAL_PAYMENT`, `ADJUSTMENT_PLUS`).
   - Total akumulasi `REFUND` + `REVERSAL` terhadap suatu `reference_transaction_id` **tidak boleh melebihi** nominal transaksi asalnya (divalidasi dalam transaksi `BEGIN IMMEDIATE`).

---

## 3. Aturan Transaksi, Kalkulasi & Rekonsiliasi Saldo

- **Kalkulasi Saldo Masuk Bersih (`netPaid`):**
  $$\text{netPaid}(order) = \sum \text{amount}_{\text{masuk}} - \sum \text{amount}_{\text{keluar}}$$
  dengan kategori masuk = `{PAYMENT, DOWN_PAYMENT, ADDITIONAL_PAYMENT, ADJUSTMENT_PLUS}` dan kategori keluar = `{REFUND, REVERSAL, ADJUSTMENT_MINUS}`.
- **Penentuan Status Pembayaran oleh Backend (Frontend dilarang menentukan sendiri):**
  - Jika `netPaid <= 0` (ditolak jika `< 0`): `payment_status = 'Belum Bayar'`, `paid_amount = 0`.
  - Jika `0 < netPaid < total_price`: `payment_status = 'DP'`, `paid_amount = netPaid`.
  - Jika `netPaid === total_price`: `payment_status = 'Lunas'`, `paid_amount = total_price`.
  - Jika penambahan uang membuat `netPaid > total_price`: ditolak secara transaksional (`409`), kecuali bila di masa depan pemilik menyetujui kebijakan *overpayment/credit balance*.
- **Sinkronisasi Atomik (1 Transaksi):**
  1. Validasi `order_id`, status order, `idempotency_key`, tipe transaksi, dan `reference_transaction_id`.
  2. `INSERT INTO payment_ledger (...)`.
  3. Hitung ulang agregat `netPaid` langsung dari `payment_ledger`.
  4. `UPDATE service_orders SET paid_amount = ?, payment_status = ?, payment_method = ?, updated_at = ? WHERE id = ?`.
  5. `INSERT INTO audit_events (...)` berisi `transactionReference`, `transactionType`, `amount`, dan `netPaid`.
  6. `COMMIT`.
