# BACKUP & DISASTER RECOVERY PLAN
## KITA SIAP BANTU — `SEC-10` & `GAP-06` Readiness

**File Implementasi Terkait:** `/server/db/backup.ts`, `/server/db/repository.ts` (`importBackupTx`), `/server.ts` (`/api/admin/backups`, `/api/admin/backup/export`, `/api/admin/backup/run`, `/api/admin/backup/import`).

**Ringkasan Status:**
- Enkripsi backup harian lokal AES-256-GCM (`.json.enc`) & izin file `0o600` (`0o700` dir): **`VERIFIED`** (dengan syarat `KSB_BACKUP_ENCRYPTION_KEY` disetel di env).
- Sanitasi backup dari `techPortalToken` plaintext: **`VERIFIED`**.
- Restore atomik dengan pre-restore snapshot SQLite & rollback saat korup/gagal: **`VERIFIED`** (`importBackupTx` + `verifyEncryptedBackupArtifact`).
- **Catatan Audit Snapshot Pra-Restore:** `createPreRestoreSnapshot()` menulis file `ksb-pre-restore-*.sqlite` (`0o600`) **dalam bentuk biner SQLite terstruktur tanpa enkripsi layer tambahan** di disk lokal agar siap dipakai untuk pemulihan instan SQLite; wajib dienkripsi di tingkat disk/KMS atau dipurge pasca-verifikasi pada server produksi.
- Sinkronisasi otomatis off-site ke Cloud Storage + KMS (`GAP-06`): **`BLOCKED`** — gagal aman (`UnconfiguredOffSiteBackupError`) karena bucket & kredensial cloud belum diprovisioning.

---

## 1. Sasaran Pemulihan (Target RPO & RTO)

| Skenario Gangguan | Target RPO (Batas Maksimal Hilangnya Data) | Target RTO (Batas Maksimal Pemulihan) | Mekanisme Saat Ini (Phase 3 SQLite) | Target Phase 4 (Cloud SQL + GCS) |
|---|---|---|---|---|
| Kesalahan input / impor korup | 0 detik (pra-restore snapshot) | < 15 menit | `createPreRestoreSnapshot()` + rollback transaksi atomik `importBackupTx()` | Point-in-Time Recovery (PITR) Cloud SQL + pre-change export |
| Kegagalan aplikasi / container | <= 24 jam (atau <= 6 jam interval scheduler) | < 30 menit | Cadangan lokal `.json.enc` + restore via `/api/admin/backup/import` | Cloud SQL Automated Daily Backup + Transaction Log (RPO ~1–5 menit) |
| Kerusakan disk host / region | `BLOCKED` (belum ada off-site aktif) | `BLOCKED` | Ekspor manual terenkripsi (`?encrypted=1`) disimpan di luar server | Replikasi lintas-region GCS + Cloud SQL Multi-Zone HA |

---

## 2. Arsitektur Kriptografi & Manajemen Kunci

1. **Algoritma Lokal Saat Ini (`server/db/backup.ts` baris 10–155):**
   - Cipher: `aes-256-gcm` dengan IV acak 12 byte per operasi enkripsi, auth tag 16 byte, dan AAD `'ksb-backup-v1'`.
   - Derivasi Kunci: `crypto.scryptSync(rawSecret, 'ksb-backup-aes-gcm-v1', 32)`.
   - Verifikasi Integritas: Tamper pada `ciphertext`, `iv`, `tag`, atau kesalahan kunci memicu kegagalan autentikasi GCM secara deterministik sebelum JSON pernah di-parse.
2. **Aturan Rotasi Kunci & Pencegahan Kehilangan Kunci:**
   - **Larangan Mutlak:** Jangan menghapus atau menimpa `KSB_BACKUP_ENCRYPTION_KEY` lama sebelum seluruh arsip `.json.enc` retensi aktif didekripsi atau dikonfirmasi tidak lagi dibutuhkan.
   - **Prosedur Rotasi Aman (Phase 4):** Simpan di Google Secret Manager dengan versioning (`KSB_BACKUP_ENCRYPTION_KEY` v1, v2). Saat rotasi, cantumkan `keyVersion` pada envelope atau lakukan re-encrypt batch arsip aktif sebelum menonaktifkan versi kunci lama.
3. **Pencegahan Kebocoran Kredensial:**
   - `buildBackupPayload()` secara eksplisit mengecualikan `techPortalToken` dari seluruh baris order (`includeTechTokens: false`).
   - File cadangan tidak pernah menyertakan passcode hash admin atau session token.

---

## 3. Kebijakan Retensi (Menunggu Keputusan Pemilik)

Saat ini `BACKUP_RETENTION_DAYS = 14` di `server/db/backup.ts` (hanya menyimpan 14 file harian terbaru). Kebijakan retensi produksi untuk backup database, pre-restore snapshot, dan periode arsip transaksi jangka panjang tercatat di `/docs/phase-3/OWNER_DECISIONS_REQUIRED.md`.

---

## 4. Desain Off-Site Cloud Backup & Restore Drill (Phase 4)

1. `uploadDailyBackupOffSite()` di `server/db/backup.ts` mewajibkan payload berbentuk envelope terenkripsi `ksb-backup-enc-v1` sebelum boleh menyentuh sink jarak jauh, serta menghitung checksum SHA-256.
2. Pada Phase 4 setelah Cloud Storage & Cloud KMS diprovisioning:
   - Bucket backup terpisah (`ksb-prod-backups`) dengan **Object Versioning** + **Retention Lock** + **Uniform Bucket-Level Access** (private only).
   - Cloud SQL automated daily backups + **Point-in-Time Recovery (PITR)** minimal 7 hari.
   - Jadwal uji restore kuartalan ke instance staging terisolasi menggunakan metrik `runPhase3Reconciliation()`.
