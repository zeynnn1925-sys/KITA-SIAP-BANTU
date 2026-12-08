# DATA RECONCILIATION PLAN
## KITA SIAP BANTU — Phase 3 Database & Financial Verification

**Implementasi Executable:** `runPhase3Reconciliation(db)` pada `/server/db/phase3LedgerAndInvoice.ts` (baris 436–547).  
**Status:** `VERIFIED` (terverifikasi melalui automated tests terhadap disposable database setelah migrasi `009`–`012` dan mutasi ledger).

---

## 1. Mengapa Row Count Saja Tidak Cukup

Menghitung `COUNT(*)` hanya membuktikan jumlah baris sama, tetapi dapat menyembunyikan:
- Nilai uang bergeser akibat pembulatan/konversi tipe atau kolom `paid_amount` tidak sinkron dengan histori transaksi.
- Order kehilangan referensi pelanggan (`customer_id` yatim).
- Invoice ganda atau order non-test tidak memiliki nomor invoice unik.
- Transaksi `payment_ledger` yang merujuk ke `order_id` tidak ada.

Karena itu, rekonsiliasi KITA SIAP BANTU mengunci **12 kategori metrik wajib** yang harus bernilai identik antara sumber dan target, serta seluruh indikator anomali bernilai `0`.

---

## 2. Daftar 12+ Metrik Rekonsiliasi Wajib

| No | Metrik | Definisi Query / Perhitungan | Kriteria Lulus (`ok`) |
|---|---|---|---|
| 1 | `customersCount` | `SELECT COUNT(*) FROM customers` | Sumber == Target |
| 2 | `ordersCount` | `SELECT COUNT(*) FROM service_orders WHERE is_test = 0` | Sumber == Target |
| 3 | `invoicesCount` | `SELECT COUNT(DISTINCT invoice_number) FROM service_orders WHERE is_test = 0` | `invoicesCount == ordersCount` |
| 4 | `ledgerTransactionsCount` | Jumlah baris `payment_ledger` untuk order non-test | Sumber == Target |
| 5 | `auditEventsCount` | `SELECT COUNT(*) FROM audit_events` | Sumber == Target (immutable) |
| 6 | `totalOrderValueIdr` | `SUM(total_price)` order non-test & status `!= 'Dibatalkan'` | Selisih = `Rp 0` |
| 7 | `grossPaidInflowIdr` | `SUM(amount)` ledger bertipe `PAYMENT`, `DOWN_PAYMENT`, `ADDITIONAL_PAYMENT`, `ADJUSTMENT_PLUS` | Selisih = `Rp 0` |
| 8 | `totalRefundsIdr` | `SUM(amount)` ledger bertipe `REFUND`, `REVERSAL`, `ADJUSTMENT_MINUS` | Selisih = `Rp 0` |
| 9 | `netCollectedIdr` | `grossPaidInflowIdr - totalRefundsIdr` | Selisih = `Rp 0` |
| 10 | `totalReceivableIdr` | `SUM(MAX(0, total_price - paid_amount))` (SQLite) / `GREATEST(0, ...)` (PG) untuk order non-test aktif | Selisih = `Rp 0` |
| 11 | **Referential Integrity** (`orphanOrderCustomers`, `orphanLedgerOrders`) | `LEFT JOIN` order tanpa customer & ledger tanpa order | Wajib `0` dan `0` |
| 12 | **Order-vs-Ledger & Invoice Uniqueness** (`orderLedgerMismatches`, `duplicateInvoices`) | Selisih `service_orders.paid_amount` vs agregat bersih `payment_ledger`, serta `HAVING COUNT(invoice_number) > 1` | Wajib `0` dan `0` |

---

## 3. Verifikasi Integritas Struktural Tambahan

Selain 12 metrik di atas, setiap proses migrasi wajib mengeksekusi:
1. `PRAGMA foreign_key_check;` (SQLite) — hasil wajib 0 baris.
2. `PRAGMA integrity_check;` (SQLite) — hasil wajib `'ok'`.
3. Pengecekan primary key set diff pada tahap ETL PostgreSQL (`EXCEPT` antara daftar ID sumber dan target).

---

## 4. Kondisi Gagal Rekonsiliasi (`ok === false`)

Jika `ok === false` sebelum atau sesudah cutover:
1. Hentikan cutover otomatis (rollback ke database SQLite awal).
2. Ekspor detail `order_id` yang mengalami `orderLedgerMismatches` atau `orphan*`.
3. Jangan lakukan `UPDATE`/`DELETE` langsung pada `payment_ledger`; lakukan investigasi audit log dan perbaiki melalui proses terkontrol sebelum cutover diulang.
