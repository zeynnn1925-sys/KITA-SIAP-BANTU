# CLOUD INFRASTRUCTURE ARCHITECTURE
## KITA SIAP BANTU — Target Deployment Google Cloud Platform (Phase 4)

**Status:** `ARCHITECTURE SPECIFICATION — CLOUD PROVISIONING BLOCKED`  
**Prinsip:** Tidak ada project ID, nama bucket, instance SQL, atau kredensial GCP fiktif yang dikarang pada fase ini. Dokumen ini mendefinisikan arsitektur target untuk eksekusi Phase 4 setelah akun GCP & persetujuan pemilik tersedia.

---

## 1. Topologi Layanan Target

```
[ Browser Publik / Admin / Teknisi ]
              │ HTTPS (TLS 1.3 + Cloud Armor / Custom Domain)
              ▼
   [ Google Cloud Run (Stateless Node 22 Container) ]
     ├── dist/ (Frontend Vite static bundles)
     ├── dist-server/server.mjs (Express 4 backend)
     ├── /api/health (liveness) & /api/ready (readiness)
     ├────▶ [ Secret Manager ] (KSB_SESSION_SECRET, KSB_BACKUP_ENCRYPTION_KEY,
     │                          KSB_WEBHOOK_SECRET, KSB_ADMIN_BOOTSTRAP_TOKEN,
     │                          GOOGLE_SERVICE_ACCOUNT_JSON, DB DSN)
     ├────▶ [ Cloud SQL for PostgreSQL 16 ] (via Cloud SQL Auth Proxy / Private VPC)
     ├────▶ [ Google Cloud Storage ] (Private Media Bucket + Encrypted Off-Site Backup Bucket)
     ├────▶ [ Cloud Memorystore (Redis) ] (Wajib bila Cloud Run max-instances > 1 untuk rate limit & lockout)
     └────▶ [ Google Sheets API ] (Async mirror one-way via sheets_sync_queue worker)
```

---

## 2. Mengapa SQLite & Local Filesystem Tidak Aman di Cloud Run

1. **Container Disk Ephemeral:** Cloud Run menghapus seluruh filesystem container (`/tmp` atau direktori lokal) saat instance restart, redeploy, atau scale-down ke nol. Menaruh SQLite di disk container menyebabkan kehilangan data permanen.
2. **Larangan Keras SQLite di Atas GCS FUSE:** Cloud Storage FUSE tidak mendukung POSIX byte-range locking (`fcntl`) atau semantik `fsync`/WAL yang dibutuhkan SQLite. Menjalankan SQLite di atas GCS FUSE berisiko merusak file database secara diam-diam (`SQLITE_CORRUPT`).
3. **Konsekuensi Skala Horizontal:** Rate limiter & lockout autentikasi in-memory (`AuthLockoutLimiter`, `SlidingWindowRateLimiter`) dan antrean worker Google Sheets berjalan terpisah per container. Jika `max-instances > 1`, Cloud Run wajib menggunakan store terdistribusi (Redis/Memorystore) untuk rate limiting dan distributed lock/Cloud Tasks untuk worker sinkronisasi.

---

## 3. Keputusan Desain Komponen Cloud

| Komponen | Spesifikasi Target Phase 4 | Catatan Keamanan |
|---|---|---|
| **Compute** | Cloud Run (Node 22 Alpine/Slim, non-root user) | `min-instances = 1` jika ingin menghindari cold start admin; atau `0` untuk efisiensi biaya awal dengan konsekuensi latensi cold start. |
| **Database** | Cloud SQL PostgreSQL 16 (`db-f1-micro` / `db-custom` sesuai beban) | Automated daily backup + Point-in-Time Recovery (PITR) + koneksi terenkripsi SSL/Cloud SQL Auth Proxy + pool koneksi (`max <= 10` per instance). |
| **Media & Backup** | Cloud Storage (2 bucket terpisah: Media & Backup) | **Uniform Bucket-Level Access**, Public Access Prevention **ENFORCED**, Signed URL berumur pendek (<= 15 menit) untuk media, Cloud KMS untuk backup. |
| **Secrets** | Google Secret Manager | Di-inject sebagai env/volume read-only oleh IAM Service Account khusus runtime; dilarang menaruh secret di `.env` dalam image Docker. |
| **Observability** | Cloud Logging (JSON terstruktur dari `server/security/logger.ts`) + Cloud Monitoring | Alert untuk `5xx` rate, failed admin logins, dead-letter `sheets_sync_queue`, dan kegagalan backup. |
| **CORS & Proxy** | `KSB_TRUST_PROXY=1` di balik Cloud Load Balancer / Cloud Run ingress | Hanya mengizinkan `Origin` domain resmi produksi & origin embed terotorisasi di `/pesan`; admin portal selalu `frame-ancestors 'none'`. |
