# PRODUCTION ENVIRONMENT SPECIFICATION
## KITA SIAP BANTU — Runtime Environment Contract & Least-Privilege IAM

**Status:** `SPECIFICATION READY — SECRET VALUES & CLOUD PROVISIONING BLOCKED`

---

## 1. Kontrak Variabel Lingkungan (Environment Variables)

| Variable | Wajib di Produksi | Sumber Disarankan (Phase 4) | Fungsi & Validasi Kode Aktual |
|---|---|---|---|
| `NODE_ENV` | Ya (`production`) | Cloud Run Env | Mengaktifkan mode static `dist/`, CSP ketat, masking error 500, dan fail-fast startup (`server.ts`). |
| `PORT` | Ya (`3000` atau `8080`) | Cloud Run Port | Port HTTP Express (`server.ts:93`). |
| `KSB_TRUST_PROXY` | Ya (`1`) | Cloud Run Env | Memastikan `req.ip` dan `x-forwarded-proto` dibaca aman dari 1 hop reverse proxy (`server/security/startupConfig.ts`). |
| `KSB_SESSION_SECRET` | **Wajib (>= 32 byte acak)** | Secret Manager | Kunci penandatangan HMAC cookie sesi admin (`validateAdminProductionStartup`). Missing -> proses crash saat startup. |
| `KSB_BACKUP_ENCRYPTION_KEY` | **Wajib (>= 16–32 char)** | Secret Manager | Mengaktifkan enkripsi AES-256-GCM `.json.enc` (`server/db/backup.ts`). |
| `KSB_ADMIN_BOOTSTRAP_TOKEN` | Opsional (saat setup awal) | Secret Manager | Melindungi `/api/admin/auth/setup` di produksi hingga admin pertama terdaftar. |
| `KSB_WEBHOOK_SECRET` | Ya (jika webhook aktif) | Secret Manager | Verifikasi constant-time header `x-ksb-webhook-secret`. |
| `KSB_SHEETS_SPREADSHEET_ID` | Opsional | Cloud Run Env / Secret | ID Google Spreadsheet tujuan mirror satu arah. |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Opsional | Secret Manager | Kredensial service account hanya untuk Google Sheets API scope minimal. |
| `KSB_GCS_MEDIA_BUCKET` | Wajib (Phase 4) | Cloud Run Env | Nama bucket privat untuk `GoogleCloudStorageProvider`. |
| `KSB_OFFSITE_BACKUP_BUCKET` | Wajib (Phase 4) | Cloud Run Env | Nama bucket privat untuk backup off-site (`GAP-06`). |
| `KSB_BACKUP_KMS_KEY` | Wajib (Phase 4) | Cloud Run Env | Resource ID Cloud KMS untuk enkripsi amplop backup off-site. |
| `DATABASE_URL` | Wajib (Phase 4 PostgreSQL) | Secret Manager | DSN Cloud SQL PostgreSQL via private IP atau Unix socket `/cloudsql/...`. |

---

## 2. IAM Service Account Least-Privilege (Cloud Run Runtime)

Service account runtime aplikasi **TIDAK BOLEH** memakai role `roles/editor` atau `roles/owner`. Role minimum yang diizinkan:
1. `roles/cloudsql.client` — hanya terhubung ke instance Cloud SQL target.
2. `roles/secretmanager.secretAccessor` — terbatas per-secret yang dipakai runtime (`--member` scoped per secret resource).
3. `roles/storage.objectAdmin` — terbatas hanya pada prefix/bucket `KSB_GCS_MEDIA_BUCKET`, dan `roles/storage.objectCreator` (tanpa delete langsung) pada bucket backup immutable `KSB_OFFSITE_BACKUP_BUCKET`.
4. `roles/logging.logWriter` & `roles/monitoring.metricWriter` — menulis log JSON & metrik kesehatan.

---

## 3. Catatan Rate Limiting & Cloud Run Scaling

- Selama backend masih menjalankan instance tunggal (`Cloud Run max-instances = 1`), `AuthLockoutLimiter` dan `SlidingWindowRateLimiter` in-memory berfungsi konsisten.
- Jika bisnis bertumbuh sehingga membutuhkan `max-instances > 1`, rate limiter & lockout **wajib** dipindahkan ke backend Redis (Memorystore) sebelum autoscaling horizontal diaktifkan, agar penyerang tidak bisa membagi percobaan brute-force ke beberapa instance.
