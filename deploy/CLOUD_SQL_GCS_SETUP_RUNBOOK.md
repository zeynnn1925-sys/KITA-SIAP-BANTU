# CLOUD SQL, GCS & SECRET MANAGER SETUP RUNBOOK
## KITA SIAP BANTU — Infrastructure Provisioning Blueprint (Asia Southeast 2 / Jakarta)

**Status:** `BLOCKED (Membutuhkan GCP Billing, Project ID & IAM Admin Access dari Pemilik)`

---

## 1. Komponen Infrastruktur Target

1. **Cloud SQL PostgreSQL 16**
   - Region: `asia-southeast2` (Jakarta) — dekati pengguna Indonesia & minimalkan latensi.
   - Edisi: Enterprise / Enterprise Plus (atau Developer saat awal), Automated Daily Backups + Point-in-Time Recovery (PITR) minimal 7 hari.
   - Skema Target: `/server/db/migrations/postgresTargetSchema.ts` (semua uang `NUMERIC(14,0)`, trigger append-only `audit_events` & `payment_ledger`).
   - Wajib: Private IP (VPC Connector / Serverless VPC) atau Cloud SQL Auth Proxy via `run.googleapis.com/cloudsql-instances`.
   - Larangan Keras: Jangan gunakan SQLite di container ephemeral Cloud Run atau GCS FUSE sebagai database utama.

2. **Cloud Storage Private Buckets**
   - Bucket Media (`KSB_GCS_MEDIA_BUCKET`, mis. `ksb-prod-order-media`): Uniform Bucket-Level Access (`public_access_prevention = enforced`), CORS dibatasi ke domain resmi produksi.
   - Bucket Off-Site Backup (`KSB_OFFSITE_BACKUP_BUCKET`, mis. `ksb-prod-backups-enc`): Object Versioning aktif + Retention Policy + Cloud KMS CMEK (`KSB_BACKUP_KMS_KEY`).

3. **Google Secret Manager (Zero Secrets in Git / Container)**
   - `ksb-session-secret` (`>= 32` karakter acak kriptografis)
   - `ksb-backup-encryption-key` (`>= 32` karakter acak, rotasi terkelola)
   - `ksb-admin-bootstrap-token` (token bootstrap satu kali saat first-boot)
   - `ksb-webhook-secret` (`>= 16` karakter untuk validasi `/api/webhooks/leads`)
   - `ksb-google-service-account-json` (Service Account Google Sheets Mirror eksisting — **JANGAN mengubah `KSB_SHEETS_SPREADSHEET_ID` atau OAuth Client yang sudah terverifikasi**)
   - `ksb-cloudsql-database-url` (Kredensial koneksi PostgreSQL produksi)

4. **Cloud Logging, Monitoring & Alerting**
   - Log JSON terstruktur dari `server/security/logger.ts` otomatis terindeks di Cloud Logging (`requestId`, `level`, `event`, `status`, `durationMs` dengan redaksi token/password).
   - Alert Policy wajib:
     - Error Rate `5xx > 1%` selama 5 menit.
     - Kesiapan `/api/ready` gagal berturut-turut (`503`).
     - Lonjakan event `RBAC_ACCESS_DENIED` atau lockout login (`429`).
     - Kegagalan sinkronisasi antrean Google Sheets Mirror (`failedCount > 0`).

5. **Arsitektur Scaling Instance (`INFRA-01`)**
   - Saat ini `AuthLockoutLimiter`, `SlidingWindowRateLimiter`, dan broadcast SSE `/api/admin/events` berjalan di memori proses tunggal (`server.ts`).
   - Template `/deploy/cloudrun.service.yaml` secara aman mengunci `maxScale: "1"` agar rate limit & SSE tetap konsisten.
   - **Syarat Horizontal Scaling (`maxScale > 1`):** Provisioning Memorystore for Redis untuk shared rate-limiter store dan Redis Pub/Sub untuk fan-out SSE antar-instance.
