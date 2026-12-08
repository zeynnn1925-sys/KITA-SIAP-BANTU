# INVOICE SEQUENCE DESIGN (`DB-09`) — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Temuan Terkait:** `DB-09` (`DATABASE_AUDIT.md`) — Menggantikan `SELECT invoice_number ... LIKE 'KSB-YYMMDD-%'` + parsing JavaScript di `server/db/repository.ts:776-789`.

---

## 1. Format Invoice Saat Ini (Dipertahankan Tanpa Persetujuan Perubahan)

Format resmi yang sedang aktif:
```
KSB-<YYMMDD>-<XXX>
```
- Contoh: `KSB-261205-001`, `KSB-261205-002`, ..., `KSB-261205-999`, `KSB-261205-1000` (`padStart(3, '0')` mempertahankan >= 3 digit tanpa memotong angka >= 1000).
- `<YYMMDD>` berasal dari tanggal layanan (`order.date`) sehingga invoice tetap selaras dengan kalender layanan `Asia/Jakarta` (WIB).
- Format **tidak diubah** karena perubahan format memerlukan persetujuan pemilik (`OWNER DECISION REQUIRED`).

---

## 2. Desain Tabel `invoice_sequences`

```sql
CREATE TABLE IF NOT EXISTS invoice_sequences (
  date_key TEXT PRIMARY KEY,       -- Format 'YYMMDD' (misal '261205') atau 'YYYY-MM-DD'
  last_seq INTEGER NOT NULL CHECK (last_seq >= 0),
  updated_at TEXT NOT NULL
);
```

### Pilihan Kunci Periode (`date_key`)
- Menggunakan `YYMMDD` (atau `YYYY-MM-DD`) agar kompatibel dengan prefix harian `KSB-YYMMDD-XXX` dan otomatis mulai dari `001` ketika berganti tanggal/hari baru.
- **Unique Constraint Tetap Aktif:** `service_orders.invoice_number TEXT NOT NULL UNIQUE` tetap menjadi jaring pengaman final di database engine.

---

## 3. Algoritma Generasi Atomik & Concurrency-Safe

### SQLite (`BEGIN IMMEDIATE`)
```sql
INSERT INTO invoice_sequences (date_key, last_seq, updated_at)
VALUES (?, 1, ?)
ON CONFLICT(date_key) DO UPDATE SET
  last_seq = invoice_sequences.last_seq + 1,
  updated_at = excluded.updated_at
RETURNING last_seq;
```
- Karena pembuatan order berjalan di dalam `BEGIN IMMEDIATE`, tidak ada dua transaksi tulis yang bisa membaca/menaikkan `last_seq` bersamaan.
- Jika transaksi order gagal dan di-`ROLLBACK`, kenaikan `last_seq` ikut batal ter-rollback di transaksi yang sama sehingga **tidak ada gap palsu saat rollback** dan **tidak mungkin terjadi duplikat** bila dua transaksi sukses.

### PostgreSQL (`Cloud SQL`)
```sql
INSERT INTO invoice_sequences (date_key, last_seq, updated_at)
VALUES ($1, 1, NOW())
ON CONFLICT (date_key) DO UPDATE SET
  last_seq = invoice_sequences.last_seq + 1,
  updated_at = NOW()
RETURNING last_seq;
```
- Pada PostgreSQL, statement `INSERT ... ON CONFLICT DO UPDATE` memegang *row-level lock* eksklusif pada baris `date_key` hingga transaksi `COMMIT` atau `ROLLBACK`. Dua request konkuren akan ter-antre otomatis tanpa *race condition* maupun duplikasi.

---

## 4. Strategi Backfill & Pemeliharaan Invoice Lama

Saat migrasi `012_invoice_sequences` berjalan:
1. Seluruh `invoice_number` lama di `service_orders` tetap utuh 100% dan tidak diubah.
2. Backfill memindai pola `KSB-YYMMDD-<angka>` yang valid, mengambil `MAX(angka)` per `YYMMDD`, dan memasukkannya ke `invoice_sequences` (jika untuk `YYMMDD` tertentu sudah ada angka dari impor lama misal `045`, order berikutnya langsung mendapat `046`).
3. Jika aplikasi restart atau berganti hari (`261205` -> `261206`), row `date_key = '261206'` belum ada sehingga `INSERT ... RETURNING last_seq` langsung mengembalikan `1` (`KSB-261206-001`).
