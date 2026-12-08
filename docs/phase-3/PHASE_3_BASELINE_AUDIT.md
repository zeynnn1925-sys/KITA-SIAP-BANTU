# PHASE 3 BASELINE AUDIT — KITA SIAP BANTU

**Tanggal Audit:** 2026-12-05  
**Basis Verifikasi:** Pemeriksaan langsung source code aktual, uji coba database temporer terisolasi (`os.tmpdir()`), serta eksekusi ulang test, typecheck, build, dan audit dependensi.  
**Status Git Sandbox:** **BLOCKED** — Direktori `.git` tidak tersedia di `/app/applet` (`fatal: not a git repository`).  
**Status Database Preview (`/app/applet/3000/`):** **UTUH & TIDAK TERSENTUH**.

---

## 1. Hasil Eksekusi Pengujian & Verifikasi Baseline Aktual

| Pemeriksaan | Perintah / Metode | Hasil Aktual | Status |
| :--- | :--- | :--- | :---: |
| **Automated Test Suite** | `npm test` (`vitest run`) | **13/13 files, 40/40 tests PASSED** (Node & JSDOM) | **VERIFIED** |
| **TypeScript Check** | `npm run lint` (`tsc --noEmit`) | **0 errors** | **VERIFIED** |
| **Frontend Build** | `npm run build` (`vite build`) | **Build succeeded** (`admin.html`, `tech.html`, `index.html`, 2.105 modul) | **VERIFIED** |
| **Dependency Audit** | `bun audit` | **0 vulnerabilities found** (305 packages) | **VERIFIED** |
| **Migration 008 (Fresh DB & v007 Upgrade)** | Skrip verifikasi temporer terisolasi | Fresh DB & DB v007->v008 sama-sama menghasilkan 8 migrasi dan 4 trigger aktif | **VERIFIED** |
| **Audit Trigger Pasca-Restore** | `importBackupTx()` -> `UPDATE audit_events` | Trigger `trg_audit_events_prevent_update` tetap menolak (`DB-03`) setelah restore | **VERIFIED** |
| **Backup Terenkripsi (`.json.enc`)** | `encryptBackupText()` & `decryptBackupText()` | Round-trip dekripsi AES-256-GCM sukses; ciphertext tanpa plaintext PII/token | **VERIFIED** |
| **Snapshot Pra-Restore SQLite** | `createPreRestoreSnapshot()` | File `ksb-pre-restore-*.sqlite` berizin `0o600`, namun header biner masih `SQLite format 3` (**plaintext SQLite di disk**, belum dienkripsi app-level) | **PARTIALLY VERIFIED** |

---

## 2. Verifikasi Status Temuan Phase 2B dari Source Code Aktual

| ID | Klaim Phase 2B | Hasil Audit Source Code Aktual | Status Aktual |
| :--- | :--- | :--- | :---: |
| **`DB-03`** | Audit immutability `VERIFIED` | Trigger `BEFORE UPDATE` & `BEFORE DELETE` aktif di `server/db/database.ts:527-601`, diuji di `tests/db/immutabilityAndBackupSecurity.test.ts` (tetap bertahan pasca restore). Retensi arsip/cleanup `sheets_sync_queue` `'synced'` belum dibuat. | **VERIFIED** *(trigger)* |
| **`GAP-07`** | Graceful shutdown `VERIFIED` | `server.ts:1661-1695` memanggil `stopDailyBackupScheduler()`, `stopSheetsMirrorWorker()`, `server.close()`, `server.closeIdleConnections?.()`, `closeDb()`. Diuji lewat proses child terpisah di `tests/integration/gracefulShutdown.test.ts` (`SIGTERM` & `SIGINT`). | **VERIFIED** |
| **`SEC-08`** | OAuth scope `VERIFIED` | `src/lib/googleAuth.ts:10-18` memakai `openid`, `email`, `profile`, `drive.metadata.readonly`, `spreadsheets`. | **VERIFIED** |
| **`SEC-10`** | Backup encryption `PARTIALLY VERIFIED` | `server/db/backup.ts` mengenkripsi `.json.enc` dengan AES-256-GCM bila `KSB_BACKUP_ENCRYPTION_KEY` diisi. **Celah aktual:** (1) snapshot `.sqlite` pra-restore tetap plaintext di disk (`0o600`), (2) jika env key kosong, daily backup fallback ke JSON plaintext, (3) belum ada key rotation / KMS. | **PARTIALLY VERIFIED** |
| **`DB-04`** | Payment/order integrity `PARTIALLY VERIFIED` | Trigger `service_orders` (`WHEN NEW.is_test = 0`) + guard `createOrder` aktif, namun belum memiliki tabel `payment_ledger` append-only maupun `CHECK` constraint tabel langsung pada `service_orders`. | **PARTIALLY VERIFIED** |
| **`GAP-06`** | Off-site backup `BLOCKED` | Tidak ada integrasi GCS/S3/KMS karena kredensial cloud & bucket belum tersedia. | **BLOCKED** |
| **`GAP-10`** | Multi-operator RBAC `DEFERRED` | `server/auth.ts` masih menggunakan satu passcode admin bersama (`actor = 'admin'`). | **DEFERRED** |
| **`SEC-11` / `GAP-09`** | Object storage foto `DEFERRED` | Foto before/after teknisi masih disimpan sebagai Data URL Base64 JSON di `service_orders` (limit Express `3mb`). | **DEFERRED** |
| **`SYS-03`** | Server compilation `DEFERRED` | `package.json:8` memakai `"start": "node server.ts"` (mengandalkan type-stripping eksperimental Node 22 / belum kompilasi `dist-server/`). | **DEFERRED** |
| **`DB-09`** | Invoice sequence `DEFERRED` | `server/db/repository.ts` `generateNextInvoiceTx()` masih memindai `LIKE 'KSB-YYMMDD-%'` dan menghitung max suffix di JavaScript. | **DEFERRED** |

---

## 3. Risiko Baru & Ketidaksesuaian Dokumentasi vs Source Code

1. **Snapshot SQLite Pra-Restore Tidak Terenkripsi (`SEC-10`):** Meski daily backup sudah mendukung `.json.enc`, file snapshot biner `ksb-pre-restore-*.sqlite` menyimpan seluruh tabel SQLite termasuk hash passcode admin (`app_settings`), `admin_sessions`, dan ciphertext `technician_tokens` tanpa enkripsi envelope. Perlu opsi enkripsi arsip snapshot (`.sqlite.enc`) atau kebijakan volume terenkripsi OS + KMS di produksi.
2. **Engine Migrasi Belum Memiliki Checksum & Guard Re-Run (`schema_migrations`):** Tabel `schema_migrations` di `server/db/database.ts:574-620` hanya mencatat `version`, `description`, `applied_at`, `rollback_sql`. Belum ada `checksum` (`SHA-256` dari SQL migrasi) untuk mendeteksi perubahan skrip yang sudah pernah diterapkan.
3. **Pencabutan `Package.json` `"start": "node server.ts"` vs `SYS-03`:** `server.ts` mengimpor modul `.ts` dengan ekstensi eksplisit; di Node 22.23 masih muncul *ExperimentalWarning* (`node:sqlite` dan type stripping) dan `tsconfig.json` belum mengompilasi server ke JavaScript produksi (`dist-server/`).
4. **Ketidaksesuaian Konsep Keuangan di ADIS (`server/db/adisValidator.ts`):** Saat ini laporan ADIS menggabungkan konsep "Total Pendapatan Selesai" (`SUM(total_price) WHERE status = 'Selesai'`) dan tidak memisahkan secara tegas antara **pendapatan transaksi (recognized revenue)**, **uang diterima kas nyata (cash collected / ledger)**, **uang muka (DP)**, **piutang (receivable)**, dan **refund**.
5. **`STANDARD_BOOKING_SLOTS` UI vs Backend (`PublicPortalView.tsx`):** `PublicPortalView.tsx` masih merender `<input type="time">` yang bisa diketik manual dan `<input type="date">` tanpa atribut `max` 180 hari (validasi backend menolak, namun UI perlu diselaraskan setelah konfirmasi pemilik).

---

## 4. Daftar Pekerjaan yang Membutuhkan Persetujuan Pemilik (`OWNER DECISION REQUIRED`)

1. Batas maksimal pemesanan online (tetap **180 hari** atau diubah, plus pengetatan UI).
2. Jam operasional resmi & daftar slot jam (`08:00–16:00` vs slot sore `17:00–19:00`).
3. Kebijakan kapasitas slot publik (global total teknisi aktif vs spesialisasi kategori & waktu tempuh).
4. Aturan pembatalan order berstatus `DP` atau `Lunas` beserta prosedur resmi **refund** dan pembatalan transaksi.
5. Format nomor invoice (`KSB-YYMMDD-XXX` vs penomoran lain / reset tahunan).
6. Matriks role & hak akses operator (`Owner`, `Administrator`, `Finance`, `Customer Service`, `Operations`, `Technician`).
7. Kebijakan retensi `audit_events`, retensi backup, serta retensi foto dokumentasi pekerjaan.

---

## 5. Kesimpulan Tahap 0

Baseline Phase 2B **SAH untuk dilanjutkan secara bertahap ke Phase 3** (`13/13` test file, `40/40` test lulus, `0` error TypeScript, build sukses, `0` CVE), dengan catatan tidak ada migrasi atau perubahan skema yang dijalankan terhadap `/app/applet/3000/`.
