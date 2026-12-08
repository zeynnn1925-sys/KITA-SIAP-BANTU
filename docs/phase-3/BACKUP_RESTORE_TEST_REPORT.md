# BACKUP & RESTORE TEST REPORT
## KITA SIAP BANTU — Phase 3 DR Drill Evidence (`SEC-10` / `GAP-06`)

**Tanggal Eksekusi:** 2026-12-05  
**Test Suite Terkait:** `tests/db/backupRecoveryPhase3.test.ts` (3 tests), `tests/db/immutabilityAndBackupSecurity.test.ts` (4 tests), `tests/db/backupAndSheetsImport.test.ts` (3 tests).  
**Lingkungan Uji:** Disposable temporary directories (`os.tmpdir()`), terisolasi penuh dari `/app/applet/3000/`.

---

## 1. Skenario & Hasil Pengujian Aktual

| No | Skenario Uji | Berkas Uji | Hasil | Bukti Teknis |
|---|---|---|---|---|
| 1 | Pembuatan cadangan harian terenkripsi AES-256-GCM (`.json.enc`) & pengecualian PII plaintext | `tests/db/backupRecoveryPhase3.test.ts:27` | **PASS (`VERIFIED`)** | Output file di `backups/` terenkripsi (`ksb-backup-enc-v1`), tidak memuat nama pelanggan plaintext, dan terverifikasi lewat `verifyEncryptedBackupArtifact()`. |
| 2 | Penolakan `techPortalToken` pada seluruh payload ekspor/cadangan | `tests/db/backupRecoveryPhase3.test.ts:81`, `tests/integration/techTokens.test.ts` | **PASS (`VERIFIED`)** | `containsTechTokens === false` terverifikasi setelah penugasan teknisi aktif. |
| 3 | Penolakan kunci dekripsi salah & deteksi tamper auth tag AES-256-GCM | `tests/db/backupRecoveryPhase3.test.ts:85-103` | **PASS (`VERIFIED`)** | Melempar error `kunci salah atau integritas ciphertext` saat kunci berbeda atau byte auth tag dibalik (`^= 0xff`). |
| 4 | Fast-fail validasi schema backup korup (`version: 999`) sebelum menyentuh DB aktif | `tests/db/backupRecoveryPhase3.test.ts:136-138` | **PASS (`VERIFIED`)** | Menolak `importBackupTx` dengan pesan `Versi backup` tanpa menghapus baris eksisting. |
| 5 | Kegagalan SQL di tengah proses restore memicu pre-restore snapshot SQLite & rollback penuh | `tests/db/backupRecoveryPhase3.test.ts:140-171` | **PASS (`VERIFIED`)** | Snapshot `ksb-pre-restore-*.sqlite` terbuat dengan izin `0o600`, lulus `PRAGMA integrity_check = ok`, dan jumlah baris `service_orders` tetap utuh. |
| 6 | Sinkronisasi off-site ke bucket & KMS tanpa kredensial nyata (`GAP-06`) | `tests/db/backupRecoveryPhase3.test.ts:173-208` | **PASS (`BLOCKED` runtime cloud)** | `uploadDailyBackupOffSite()` melempar `UnconfiguredOffSiteBackupError` bila env cloud kosong, menolak payload plaintext sebelum menyentuh sink, dan meneruskan error jaringan sink tanpa merusak DB. |

---

## 2. Catatan Penting Pra-Restore Snapshot

- `createPreRestoreSnapshot()` menggunakan `VACUUM INTO` untuk membuat file `.sqlite` dengan permission `0o600` di dalam direktori `backups/` (`0o700`). File snapshot biner SQLite ini belum dibungkus enkripsi tambahan pada disk lokal karena dimaksudkan untuk pemulihan instan engine SQLite; enkripsi disk host/KMS dan retensi otomatis snapshot wajib diaktifkan pada Phase 4.
