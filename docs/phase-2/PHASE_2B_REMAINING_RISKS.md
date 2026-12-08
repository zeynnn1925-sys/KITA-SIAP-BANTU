# PHASE 2B REMAINING RISKS, TRACEABILITY & PROMPT 3 HANDOFF — KITA SIAP BANTU

**Tanggal:** 2026-12-05  
**Status Kesiapan:** Sistem telah diperkuat dan terverifikasi untuk pengujian terkendali, namun **BELUM** dinyatakan siap menerima data pelanggan asli (produksi penuh) sampai seluruh item sisa dan kesiapan infrastruktur di bawah ini diselesaikan.

---

## 1. Perbaikan Traceability ID Audit Phase 1

Audit silang terhadap lima laporan Phase 1 (`docs/audit/*`) memastikan pemetaan ID yang tepat sebagai berikut:
- **`GAP-08`** (`PRODUCTION_GAP_ANALYSIS.md`): Kelengkapan `.env.example` -> **VERIFIED / FIXED** (dibersihkan di Batch A dan dilengkapi `KSB_BACKUP_ENCRYPTION_KEY` di Finalisasi).
- **`GAP-10`** (`PRODUCTION_GAP_ANALYSIS.md`): Model Single-Admin Passcode tanpa multi-operator RBAC -> **`DEFERRED`** ke Phase 3.
- **`SYS-03`** (`SYSTEM_AUDIT.md`): Backend TypeScript masih dijalankan lewat `tsx` (belum dikompilasi ke `dist-server/` untuk runtime `node` murni) -> **`DEFERRED`** ke Phase 3.

---

## 2. Item Terbuka, Sebagian Terverifikasi & Terjadwal (`PARTIALLY VERIFIED` / `DEFERRED` / `BLOCKED`)

| ID | Item | Status | Detail Kondisi Saat Ini | Target / Rekomendasi Prompt 3 & Infrastruktur |
| :--- | :--- | :---: | :--- | :--- |
| **`DB-04`** | Konsistensi invoice, pembayaran & ledger | **PARTIALLY VERIFIED** | Migrasi `008` telah memasang trigger `BEFORE INSERT` & `BEFORE UPDATE` (`WHEN NEW.is_test = 0`) + guard `createOrder` (`409`) & normalisasi import. Namun `CHECK` constraint lintas-kolom langsung di definisi tabel `service_orders` dan tabel `payment_ledger` terpisah belum dibuat karena butuh DDL rekonstruksi tabel. | Eksekusi DDL rekonstruksi `service_orders_v9` + tabel `payment_ledger` pada **Prompt 3** (spesifikasi di Bagian 3). |
| **`SEC-10`** | Keamanan & enkripsi backup lokal | **PARTIALLY VERIFIED** | Backup harian `.json.enc` kini dienkripsi **AES-256-GCM** (`0o600`, folder `0o700`) bila `KSB_BACKUP_ENCRYPTION_KEY` dipasang. Namun snapshot biner `.sqlite` (`VACUUM INTO`), mode fallback jika env key kosong, dan rotasi kunci KMS belum ditangani di infrastruktur. | Wajibkan `KSB_BACKUP_ENCRYPTION_KEY` pada environment produksi + enkripsi disk volume OS + rotasi kunci berkala. |
| **`GAP-06`** | Off-site backup Cloud Storage & KMS | **BLOCKED** | Replikasi otomatis ke GCS/S3 dan Cloud KMS tidak dapat diimplementasikan atau diuji karena kredensial bucket, IAM service account storage, dan KMS key ring tidak tersedia. | Provisioning bucket + KMS produksi oleh pemilik cloud, lalu integrasikan upload terenkripsi off-site. |
| **`DB-09`** | Tabel `invoice_sequences` atomik per hari | **DEFERRED** | Saat ini generator nomor invoice masih menghitung `MAX` per hari di dalam `BEGIN IMMEDIATE`. | Tambahkan tabel `invoice_sequences(date_key TEXT PRIMARY KEY, last_seq INTEGER)` pada Prompt 3 bersama backfill. |
| **`SEC-11` & `GAP-09`** | Upload foto bukti `multipart` & Object Storage | **DEFERRED** | Foto before/after teknisi masih disimpan sebagai JPEG/WebP Data URL Base64 (batas body JSON `3 MB`). | Pindahkan upload ke `multipart/form-data` + signed Object Storage di Phase 3. |
| **`GAP-10`** | Multi-operator RBAC & account recovery | **DEFERRED** | Sistem masih memakai 1 akun passcode admin tunggal tanpa pemisahan peran (Admin/Kasir/Viewer). | Implementasikan tabel `admin_users` & RBAC per rute pada Phase 3. |
| **`SYS-03`** | Kompilasi backend ke `dist-server/` (`node`) | **DEFERRED** | Server masih dijalankan via `tsx server.ts` di dev/container. | Tambahkan build script backend `esbuild`/`tsc` ke `dist-server/server.js` dan `"start": "node dist-server/server.js"`. |

---

## 3. Spesifikasi DDL yang Didokumentasikan untuk Prompt 3 (Non-Destructive Migration Plan)

Perubahan DDL berikut **disiapkan sebagai rencana untuk Prompt 3** (belum dijalankan di Phase 2B agar tidak mengubah skema tabel inti secara destruktif):

1. **Tabel `service_orders` Cross-Column `CHECK` (via rekonstruksi tabel `PRAGMA foreign_keys = OFF` + pre-migration audit):**
   - Menambahkan constraint tabel langsung:
     - `CHECK (total_price = MAX(0, base_price + condition_cost - discount))`
     - `CHECK ((payment_status = 'Lunas' AND paid_amount = total_price) OR (payment_status = 'Belum Bayar' AND paid_amount = 0) OR (payment_status = 'DP' AND paid_amount >= 0 AND paid_amount <= total_price))`
     - `CHECK (status != 'Dibatalkan' OR (payment_status = 'Belum Bayar' AND paid_amount = 0))`
   - Sebelum rekonstruksi tabel, wajib menjalankan audit pra-migrasi & `createPreRestoreSnapshot()` untuk baris legacy/uji (`is_test = 1`) yang mungkin memiliki nilai lama.
2. **Tabel `payment_ledger` (Append-Only Kas & Refund):**
   - Kolom inti: `id TEXT PRIMARY KEY`, `order_id TEXT NOT NULL REFERENCES service_orders(id) ON DELETE RESTRICT`, `entry_type TEXT NOT NULL CHECK (entry_type IN ('PAYMENT', 'REFUND', 'ADJUSTMENT'))`, `amount_idr INTEGER NOT NULL CHECK (amount_idr > 0)`, `payment_method TEXT NOT NULL`, `reference_note TEXT`, `actor TEXT NOT NULL`, `created_at TEXT NOT NULL` — disertai trigger append-only seperti `audit_events`.
3. **Tabel `invoice_sequences` (`DB-09`):**
   - `CREATE TABLE IF NOT EXISTS invoice_sequences (date_key TEXT PRIMARY KEY, last_seq INTEGER NOT NULL CHECK (last_seq >= 0));` dengan backfill dari nomor invoice eksisting per tanggal.

---

## 4. Keputusan Bisnis yang Memerlukan Konfirmasi Pemilik

1. **Horizon Booking 180 Hari vs UI Picker (`PublicPortalView.tsx`):** Backend menolak tanggal `> 180` hari (`repository.ts`), sedangkan `<input type="date">` di frontend belum membatasi atribut `max`. Perlu konfirmasi batas hari operasional resmi.
2. **Slot Jam Resmi (`08:00–16:00` vs `17:00–19:00`):** Dokumentasi awal sempat menulis `17:00–19:00`, namun kode (`repository.ts` & UI) menggunakan `08:00, 09:00, 10:00, 11:00, 13:00, 14:00, 15:00, 16:00` (jeda `12:00`), sementara UI masih menyediakan `<input type="time">` bebas ketik yang akan ditolak backend bila di luar daftar.
3. **Kapasitas Slot Global vs Spesialisasi Teknisi:** Slot publik menghitung total `technicians WHERE is_active = 1` tanpa filter spesialisasi layanan (`Cuci Toren` vs `Caregiver`) maupun jeda perjalanan antar lokasi.
4. **Kebijakan Pembatalan Order DP/Lunas:** Saat ini pembatalan mewajibkan reset pembayaran ke `Belum Bayar (Rp 0)` sebelum dibatalkan karena belum ada mekanisme refund/credit note terpisah sebelum `payment_ledger` di Prompt 3.

---

## 5. Hambatan Lingkungan (`BLOCKED`) & Instruksi Sinkronisasi Git

| Item | Detail Hambatan | Langkah Sinkronisasi Manual |
| :--- | :--- | :--- |
| **Git Branch `phase-2B-security-bug-remediation`** | Workspace sandbox `/app/applet` tidak memiliki direktori `.git` dan CLI `gh` maupun token GitHub tidak tersedia. | 1. Checkout baseline Phase 2A di repo lokal: `git checkout -b phase-2B-security-bug-remediation`<br>2. Salin seluruh file yang berubah & baru dari workspace ini (pastikan folder `3000/`, `data/`, `backups/` tidak ikut di-commit)<br>3. Jalankan `npm ci && npm test && npm run lint && npm run build && bun audit`<br>4. Push branch dan ajukan Pull Request ke `main`. |
