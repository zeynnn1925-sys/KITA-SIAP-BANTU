# BACKUP AND RECOVERY RUNBOOK — KITA SIAP BANTU

**Versi Dokumen:** Post-Phase D1 Reconciliation (2026-12-14)

---

## 1. Mekanisme Cadangan Otomatis & Manual

| Jenis Cadangan | Lokasi & Format | Jadwal / Pemicu | Retensi & Izin File |
| :--- | :--- | :--- | :--- |
| **Daily Auto-Backup JSON / Terenkripsi** | `<KSB_DATA_DIR>/backups/ksb-auto-backup-YYYY-MM-DD.json.enc` *(bila `KSB_BACKUP_ENCRYPTION_KEY` min. 16 char aktif)* atau `.json` | Otomatis saat startup server + setiap 6 jam + manual via `POST /api/admin/backup/run` | Default **30 hari** (`DEFAULT_BACKUP_RETENTION_DAYS = 30`; dapat diatur via `app_settings.backup_retention_days` dalam rentang `7–365` hari); folder `0o700`, atomic temp-file -> `chmod 0o600` -> `renameSync`; bila key aktif, dienkripsi **AES-256-GCM** (`ksb-backup-enc-v1`) tanpa menulis plaintext ke disk |
| **Export Backup Manual JSON / Terenkripsi** | Unduhan HTTP via `GET /api/admin/backup/export` (`?encrypted=1` untuk format `.json.enc`) | Diminta admin dari Dashboard/Settings | Format JSON `version: 4` (bebas `techPortalToken` & rahasia server, `DB-02`); `POST /api/admin/backup/import` mendukung dekripsi otomatis envelope `ksb-backup-enc-v1` (`.json.enc`) |
| **Pre-Restore SQLite Snapshot** | `<KSB_DATA_DIR>/backups/ksb-pre-restore-<timestamp>-<hex>.sqlite` | Otomatis sebelum setiap eksekusi `importBackupTx()` (`POST /api/admin/backup/import`) | Default **7 hari** (`DEFAULT_PRE_RESTORE_RETENTION_DAYS = 7`; rentang `app_settings` `1–90` hari); snapshot biner `VACUUM INTO`, diverifikasi langsung dengan `PRAGMA integrity_check === 'ok'`, izin `0o600` |

---

## 2. Alur Pemulihan Aman (Restore JSON v1–v4 & Envelope `.json.enc`)

1. **Validasi Pra-Mutasi:** Server mendekripsi envelope `ksb-backup-enc-v1` (jika payload terenkripsi) lalu memvalidasi versi backup (`1` s/d `4`), struktur array `orders`, keunikan `id` / `invoiceNumber` / `trackingCode` / `idempotencyKey`, validitas `categoryId`, dan angka non-negatif **sebelum** membuat snapshot maupun menyentuh baris database yang ada.
2. **Pre-Restore Snapshot + Integrity Check:** Jika validasi lolos, server menjalankan `createPreRestoreSnapshot()` yang mengeksekusi `VACUUM INTO` dan membuka ulang file snapshot secara read-only untuk memeriksa `PRAGMA integrity_check`. Restore dibatalkan bila snapshot gagal verifikasi.
3. **Transaksi Atomik (`BEGIN IMMEDIATE`):** Penghapusan dan penulisan ulang `orders`, `customers`, `tariffs`, serta `technicians` berjalan di dalam 1 transaksi SQLite. Kegagalan di tengah proses akan melakukan `ROLLBACK` total sehingga data lama tetap 100% utuh, ditambah file snapshot pra-restore tetap tersimpan di disk.
4. **Preservasi Kunci Operasional:** `tracking_code` dan `idempotency_key` dipertahankan agar link lacak pelanggan lama dan proteksi duplikat webhook tetap konsisten pasca-restore.

---

## 3. Pemisahan Restore Penuh vs Google Sheets Merge (`DB-01`)

- **Full Backup Restore (`POST /api/admin/backup/import`)**: Menggantikan snapshot sistem secara menyeluruh (khusus file backup JSON resmi / `.json.enc`).
- **Google Sheets Merge Import (`POST /api/admin/sheets/import-orders`)**: Menggabungkan baris tab Google Sheets ke database secara *non-destructive* — order lama di luar daftar Sheets tetap utuh, sedangkan order yang cocok hanya memperbarui kolom operasional dari sheet tanpa menghapus foto bukti, catatan lapangan teknisi, biaya operasional/komisi, atau `technician_tokens`.

---

## 4. Prosedur Rollback Darurat

Jika terjadi kesalahan restore:
1. Hentikan proses server (`SIGTERM`) agar tidak ada penulisan baru.
2. Temukan file snapshot terbaru `ksb-pre-restore-*.sqlite` di `<KSB_DATA_DIR>/backups/`.
3. Salin cadangan file SQLite aktif yang bermasalah ke lokasi terpisah untuk forensik, lalu ganti database utama (beserta hapus file `-wal` / `-shm` lama) dengan file snapshot `ksb-pre-restore-*.sqlite` yang telah lolos `PRAGMA integrity_check`.
4. Jalankan kembali server dan verifikasi `GET /api/ready` mengembalikan `200 OK`.

---

## 5. Status Keamanan Backup (`SEC-10`) & Hambatan Off-Site (`GAP-06`)

- **Format Implementasi Aktif (`ksb-backup-enc-v1`):** Enkripsi lokal **AES-256-GCM** (`scryptSync` + IV acak 12-byte + authTag 16-byte + AAD) sudah aktif dan teruji untuk backup harian maupun ekspor/impor terenkripsi bila `KSB_BACKUP_ENCRYPTION_KEY` dipasang.
- **Status Rancangan v2 (`ksb-backup-enc-v2` / `ksb-sqlite-enc-v2` / `KSB_BACKUP_ENCRYPTION_KEYS`):** Desain rotasi keyring multi-key dan enkripsi biner snapshot pre-restore tercatat sebagai spesifikasi rancangan di `docs/ENGINEERING_HISTORY.md` (Checkpoint 3 / Phase D); **belum diimplementasikan di runtime `server/db/backup.ts`** (kecuali redaksi nama kunci env `KSB_BACKUP_ENCRYPTION_KEYS` pada `server/security/redaction.ts`).
- **`GAP-06` (`BLOCKED`):** Replikasi otomatis ke **off-site Cloud Object Storage (GCS) dan Cloud KMS** (`uploadDailyBackupOffSite`) masih berstatus **`BLOCKED`** karena kredensial cloud bucket, SDK `@google-cloud/storage`, IAM service account, dan KMS key ring belum tersedia di lingkungan saat ini.
