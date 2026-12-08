# ORDER & PAYMENT INTEGRITY SPECIFICATION (`DB-04`) — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Komponen Terkait:** `service_orders`, `payment_ledger`, `audit_events`, `server/db/adisValidator.ts`, `server/db/repository.ts`.

---

## 1. Constraint Integritas pada `service_orders`

Migrasi `010_service_orders_table_checks_and_order_media` (diuji di database disposable) menaikkan proteksi dari level trigger saja menjadi **table-level cross-column `CHECK` constraints** langsung di skema SQLite (dan identik di PostgreSQL target):

1. **Aritmetika Total Tagihan:**
   ```sql
   CHECK (total_price = MAX(0, base_price + condition_cost - discount))
   ```
2. **Non-Negatif & Batas Pembayaran:**
   ```sql
   CHECK (paid_amount >= 0 AND paid_amount <= total_price)
   ```
   *(Catatan: Batas `paid_amount <= total_price` mengikuti aturan saat ini tanpa overpayment; jika pemilik menyetujui simpanan lebih bayar/tip di ledger, aturan ini perlu ditinjau ulang).*
3. **Konsistensi Status Pembayaran:**
   ```sql
   CHECK (
     (payment_status = 'Lunas' AND paid_amount = total_price)
     OR (payment_status = 'Belum Bayar' AND paid_amount = 0)
     OR (payment_status = 'DP' AND paid_amount > 0 AND paid_amount < total_price)
   )
   ```
   *Penting (`DP` nol rupiah / penuh):* Bila pada model Phase 2B sebelumnya `DP` mengizinkan `0 <= paid_amount <= total_price`, pada model ledger Phase 3 dengan backend penentu status otomatis, nominal `0` diklasifikasikan `'Belum Bayar'` dan nominal `total_price` diklasifikasikan `'Lunas'`.
   *Catatan migrasi non-destruktif:* Pra-kondisi migrasi `010` wajib mendeteksi baris lama berstatus `'DP'` dengan `paid_amount = 0` atau `paid_amount = total_price` dan memastikannya bersih sebelum rekonstruksi tabel.
4. **Konsistensi Order `Dibatalkan`:**
   ```sql
   CHECK (
     status != 'Dibatalkan'
     OR (payment_status = 'Belum Bayar' AND paid_amount = 0)
   )
   ```
   Artinya order `Dibatalkan` hanya valid bila saldo kas bersih pada `payment_ledger` bernilai `0` (baik karena belum pernah dibayar, maupun setelah seluruh pembayaran dibalikkan melalui transaksi `REFUND`/`REVERSAL` yang tercatat di ledger).

---

## 2. Alur Pembatalan Order Berbayar & Refund (`OWNER DECISION REQUIRED`)

Saat ini sistem **melarang** membatalkan order jika `paid_amount > 0`. Dengan hadirnya `payment_ledger`, terdapat dua opsi alur operasional saat pelanggan membatalkan pesanan setelah bayar `DP`/`Lunas`:

- **Opsi A (Two-Step Explicit Refund — Direkomendasikan):** Admin/Finance wajib mencatat transaksi `REFUND` atau `REVERSAL` di `payment_ledger` (memilih metode transfer pengembalian + alasan + referensi transaksi asal) sehingga `netPaid` menjadi `0`, baru kemudian status order boleh diubah ke `Dibatalkan`.
- **Opsi B (Potong Biaya Pembatalan / DP Hangus):** Sebagian `DP` tidak dikembalikan (*forfeited deposit*). Jika opsi ini dipilih pemilik, dibutuhkan tipe transaksi baru `'CANCELLATION_FEE'` atau status pembayaran `'Hangus/Sebagian'` yang **tidak boleh dibuat sepihak tanpa persetujuan pemilik**.

---

## 3. Rekonsiliasi Lintas Komponen (`Orders <-> Ledger <-> Invoice <-> Audit <-> ADIS`)

| Pemeriksaan Rekonsiliasi | Rumus Validasi Otomatis |
| :--- | :--- |
| **Order vs Ledger** | Untuk setiap order (`is_test = 0`): `service_orders.paid_amount == SUM(ledger_masuk) - SUM(ledger_keluar)` |
| **Order vs Harga** | `service_orders.total_price == MAX(0, base_price + condition_cost - discount)` |
| **Status Pembayaran** | `total_price == 0`: `Belum Bayar` *(atau `Lunas` sesuai aturan bisnis—lihat Catatan Owner)*; `netPaid == 0` -> `Belum Bayar`; `0 < netPaid < total_price` -> `DP`; `netPaid == total_price` -> `Lunas` |
| **Ledger vs Audit** | Setiap baris di `payment_ledger` berkorespondensi 1-ke-1 dengan event di `audit_events` (`entity_id = order_id`, memuat `transactionReference`) |
| **Invoice vs Order** | Setiap order memiliki tepat 1 `invoice_number` unik dan sisa piutang tercetak = `total_price - paid_amount` |
