# PHASE 4: BACKUP & DISASTER RECOVERY READINESS
## KITA SIAP BANTU — `SEC-10`, `GAP-06` & DR Verification Report

**Status Keseluruhan:** `READY LOCAL / BLOCKED OFF-SITE CLOUD`

---

## 1. Verifikasi Mekanisme Backup & Restore Lokal (`VERIFIED`)

| Komponen | Implementasi Aktual | Status Verifikasi | Catatan |
|---|---|---|---|
| Enkripsi payload backup (`ksb-backup-enc-v1`) | `server/db/backup.ts` (`AES-256-GCM`, scrypt 32-byte key, 12B IV, 16B tag, AAD) | `VERIFIED` | Diaktifkan otomatis saat `KSB_BACKUP_ENCRYPTION_KEY >= 16 char` disetel |
| File permission lokal | Direktori `0o700`, file backup & pre-restore snapshot `0o600` | `VERIFIED` | Diverifikasi di `tests/db/backupRecoveryPhase3.test.ts` |
| Sanitasi kredensial & token | `buildBackupPayload()` menghapus `techPortalToken`, `password_hash`, `admin_sessions` | `VERIFIED` | Diuji di `tests/integration/phase4BackupEndpoints.test.ts` |
| Endpoint verifikasi pra-restore | `POST /api/admin/backup/verify` (`verifyBackupBundle`) | `VERIFIED` | Mengecek dekripsi GCM, skema versi >= 4, secret leak, & konsistensi harga/paidAmount tanpa memodifikasi DB |
| Proteksi overwrite ledger aktif | `importBackupTx()` menolak overwrite jika `payment_ledger` memiliki baris aktif (HTTP `409`) | `VERIFIED` | Mencegah kehilangan jejak audit keuangan append-only |
| DR restore drill otomatis | Ekspor terenkripsi -> DB bersih -> `POST /api/admin/backup/import` -> `GET /api/admin/reconciliation` | `VERIFIED` | `orderLedgerMismatches === 0`, nominal `netCollectedIdr` sinkron 100% |
| Pembersihan pre-restore snapshot usang | `cleanupStalePreRestoreSnapshots(7)` | `VERIFIED` | Menghapus `ksb-pre-restore-*.sqlite` melewati retensi 7 hari |
| Endpoint kesiapan DR | `GET /api/admin/backup/readiness` | `VERIFIED` | Memeriksa `PRAGMA integrity_check`, status enkripsi, jumlah snapshot, & status off-site |

---

## 2. Target RPO & RTO Saat Ini vs Target Cloud Produksi

| Skenario Gangguan | Target RPO | Target RTO | Mekanisme Terverifikasi Sekarang | Catatan Produksi Cloud Run + Cloud SQL |
|---|---|---|---|---|
| Salah input / import korup | **0 detik** | **< 15 menit** | `createPreRestoreSnapshot()` + `verifyBackupBundle()` + rollback atomik | Cloud SQL Point-in-Time Recovery (PITR) |
| Kegagalan container / restart proses | **<= 24 jam** (interval scheduler 6 jam) | **< 30 menit** | Auto-backup harian terenkripsi `.json.enc` + `/api/admin/backup/import` | Cloud SQL Automated Daily Backup + Transaction Log |
| Kerusakan disk host / bencana region | **`BLOCKED`** | **`BLOCKED`** | Ekspor manual terenkripsi (`GET /api/admin/backup/export?encrypted=1`) | Replikasi GCS `KSB_OFFSITE_BACKUP_BUCKET` + Cloud KMS + Multi-Zone Cloud SQL HA |

---

## 3. Ketergantungan Off-Site Cloud Backup (`BLOCKED`)

Fungsi `uploadDailyBackupOffSite()` dan `getOffSiteBackupConfigStatus()` pada `server/db/backup.ts` **sengaja gagal aman (`BLOCKED`)** hingga Owner/DevOps menyediakan infrastruktur Google Cloud Platform berikut:
1. GCS Bucket privat dengan Object Versioning + Retention Lock (`KSB_OFFSITE_BACKUP_BUCKET`).
2. Cloud KMS Key Ring & CryptoKey untuk enkripsi KMS (`KSB_BACKUP_KMS_KEY`).
3. IAM Service Account Cloud Run dengan izin `roles/storage.objectCreator` (tanpa izin hapus objek ber-retention) dan `roles/cloudkms.cryptoKeyEncrypterDecrypter`.
4. Persetujuan kebijakan retensi final pada `docs/phase-4/OWNER_DECISIONS_CLASSIFIED.md` (`OWNER DECISION REQUIRED`).

**Catatan Keamanan Snapshot Lokal:**
File snapshot pra-restore `ksb-pre-restore-*.sqlite` ditulis sebagai biner SQLite terstruktur berizin `0o600` (bukan JSON terenkripsi) agar siap dipulihkan secara instan oleh SQLite. Pada server produksi berbasis disk host, pastikan volume data memakai Full-Disk Encryption (GCE Persistent Disk / Cloud SQL encryption at rest) dan jalankan pembersihan retensi snapshot secara berkala.
