# BUSINESS RULES — KITA SIAP BANTU

**Versi Dokumen:** Phase 2B (2026-12-05)

---

## 1. Perhitungan Harga & Pembayaran Order (`KSB-FIN`)

- **Rumus Total Tagihan:** `totalPrice = Math.max(0, basePrice + conditionCost - discount)` dalam rupiah bulat (`INTEGER`).
- **Jalur Publik & Webhook (`SEC-05`):** Harga dasar (`basePrice`) dan biaya kondisi (`conditionCost`) selalu diambil dari tabel `tariff_specs` & `tariff_conditions` di server; `discount = 0`, `operationalCost = 0`, `technicianFee = 0`, dan `paymentStatus = 'Belum Bayar'`. Input harga dari payload luar diabaikan total.
- **Konsistensi Pembayaran:**
  - `Lunas`: `paidAmount === totalPrice`
  - `Belum Bayar`: `paidAmount === 0`
  - `DP`: `0 <= paidAmount <= totalPrice`
  - Status pembayaran **tidak boleh** diubah pada order yang sudah berstatus `Dibatalkan`.

---

## 2. State Machine Status Order (`BUG-03`)

Transisi status order yang diizinkan oleh backend (`ALLOWED_ORDER_TRANSITIONS`):

| Dari Status | Boleh Berpindah Ke |
| :--- | :--- |
| `Baru Masuk` | `Baru Masuk`, `Dijadwalkan`, `Dikerjakan`, `Dibatalkan` |
| `Dijadwalkan` | `Baru Masuk`, `Dijadwalkan`, `Dikerjakan`, `Selesai`, `Dibatalkan` |
| `Dikerjakan` | `Dijadwalkan`, `Dikerjakan`, `Selesai`, `Dibatalkan` |
| `Selesai` | `Selesai` *(terminal — terkunci)* |
| `Dibatalkan` | `Dibatalkan` *(terminal — terkunci)* |

Aturan tambahan:
1. Order yang sudah menerima pembayaran (`paidAmount > 0` atau `paymentStatus !== 'Belum Bayar'`) **tidak dapat langsung dibatalkan** sebelum admin mengembalikan status pembayaran menjadi `Belum Bayar` (`paidAmount = 0`).
2. Di **Portal Teknisi**, teknisi hanya dapat mengirim status `Dijadwalkan`, `Dikerjakan`, atau `Selesai`, tidak dapat memundurkan `Dikerjakan -> Dijadwalkan`, dan ditolak (`409`) jika order sudah `Selesai` atau `Dibatalkan`.

---

## 3. Aturan Penjadwalan Publik & Kapasitas Slot (`BUG-04`)

- **Zona Waktu Operasional:** Seluruh tanggal layanan (`today`, backup harian, horizon booking) dievaluasi menurut kalender **`Asia/Jakarta` (WIB)**.
- **Rentang Tanggal Pemesanan Online:** Hanya tanggal hari ini (WIB) hingga **180 hari ke depan** dengan tanggal kalender valid (mis. `2027-02-31` ditolak `400`).
- **Slot Jam Resmi (`STANDARD_BOOKING_SLOTS`):** `'08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'` (sinkron dengan `server/db/repository.ts` & `PublicPortalView.tsx`).
- **Kapasitas Atomik:** Dalam transaksi `BEGIN IMMEDIATE`, server menghitung `activeTechCount` (`technicians WHERE is_active = 1`) dan `bookedCount` (order pada tanggal & jam sama dengan `status != 'Dibatalkan'` dan `is_test = 0`). Jika `activeTechCount <= 0` atau `bookedCount >= activeTechCount`, pemesanan ditolak (`409`).

---

## 4. Isolasi Data Uji (`is_test = 1`) (`SEC-05`, `DB-05`, `BUG-06`)

- Order berpenanda `is_test = 1` hanya boleh dibuat dari sesi admin terautentikasi (`isTest: true` di form/simulasi admin). Permintaan dari `/api/public/orders` atau `/api/webhooks/leads` selalu dipaksa `is_test = 0`.
- Baris `is_test = 1` **dikecualikan** dari:
  - Perhitungan kapasitas slot publik (`BUG-04`).
  - Seluruh metrik pendapatan, rekonsiliasi, duplikasi, dan kelengkapan di **ADIS Audit** (`DB-05`).
  - Sinkronisasi ke **Google Sheets** (baik mirror penuh maupun pembaruan status dari portal teknisi).
- Order dengan `idempotencyKey` di-scope berdasarkan kanal sumber (`public_portal:<key>` vs `webhook:<key>`). Replay identik mengembalikan order yang sudah ada (`200 duplicate: true`); pemakaian key sama dengan detail berbeda ditolak (`409`).

---

## 5. Keputusan Bisnis yang Memerlukan Konfirmasi Pemilik (Audit Finalisasi Phase 2B)

Aturan berikut **tidak diubah sepihak** karena memerlukan keputusan operasional pemilik bisnis sebelum Phase 3 / Go-Live:

1. **Horizon Booking 180 Hari:** Backend membatasi pemesanan publik hingga 180 hari (`repository.ts`), namun `<input type="date">` di `PublicPortalView.tsx` baru memasang `min` tanpa atribut `max` 180 hari. Perlu konfirmasi apakah batas 180 hari tepat (mis. 30/90/180 hari) dan apakah UI perlu membatasi picker.
2. **Jam Layanan Sore/Malam (`17:00–19:00`) & Istirahat `12:00`:** Dokumentasi awal sempat mencantumkan `17:00–19:00`, namun implementasi kode hanya menyediakan `08:00–11:00` dan `13:00–16:00` (serta `PublicPortalView.tsx` masih merender `<input type="time">` yang dapat diketik manual oleh user di luar slot tombol sehingga ditolak backend). Perlu konfirmasi jam operasional resmi dan pengetatan picker UI.
3. **Kapasitas Slot Berbasis Total Teknisi Aktif Global:** Saat ini `getPublicAvailabilityForDate` & `createOrder` menghitung semua `technicians WHERE is_active = 1` secara global per jam (`substr(time, 1, 2)`), belum memperhitungkan spesialisasi kategori jasa per teknisi (`specialty_category_ids_json`) maupun durasi perjalanan antar area.
4. **Pembatalan Order DP/Lunas & Pencatatan Refund:** Saat ini `createOrder`, `upsertOrderTx`, `updateOrderStatusTx`, serta trigger SQLite `DB-04` mewajibkan order `Dibatalkan` berstatus `Belum Bayar` (`paid_amount = 0`) tanpa tabel riwayat pengembalian dana terpisah. Perlu konfirmasi alur pencatatan refund aktual untuk desain `payment_ledger` di Prompt 3.
