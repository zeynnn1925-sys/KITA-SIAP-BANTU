# DEPLOYMENT, CUTOVER & ROLLBACK RUNBOOK
## KITA SIAP BANTU — Zero-Downtime Production Release & Recovery Procedure

---

## 1. Pra-Syarat Rilis Produksi

1. Seluruh `OWNER DECISION REQUIRED` pada `/docs/phase-4/OWNER_DECISIONS_CLASSIFIED.md` sudah diputuskan pemilik usaha.
2. Pipeline CI (`npm run lint && npm run build && npm test`) lulus 100% tanpa error dan `bun audit` melaporkan `0` kerentanan tinggi/kritis.
3. Database preview `/app/applet/3000/` yang berisi data dummy **tidak disalin sebagai data pelanggan produksi**. Database produksi dimulai bersih (`0` order dummy) dengan katalog `service_categories` & tarif resmi yang disahkan.
4. Konfigurasi Google Sheets & Google OAuth (`KSB_SHEETS_SPREADSHEET_ID`, tab `Orders`, Service Account / OAuth Client ID) dipertahankan utuh tanpa mengubah struktur kolom sheet.

---

## 2. Build & Push Container Image

```bash
# 1. Build image produksi (Node 22 multi-stage, dist/ + dist-server/server.mjs)
docker build -t asia-southeast2-docker.pkg.dev/<GCP_PROJECT_ID>/ksb-repo/kita-siap-bantu:<RELEASE_TAG> .

# 2. Push ke Artifact Registry
docker push asia-southeast2-docker.pkg.dev/<GCP_PROJECT_ID>/ksb-repo/kita-siap-bantu:<RELEASE_TAG>
```

---

## 3. Verifikasi Skema, Migrasi & Cutover

1. Jalankan DDL target PostgreSQL (`/server/db/migrations/postgresTargetSchema.ts`) pada Cloud SQL staging terlebih dahulu.
2. Apabila ada data historis nyata dari SQLite (bukan data dummy):
   - Jalankan `GET /api/admin/backup/export?encrypted=1` lalu verifikasi via `POST /api/admin/backup/verify`.
   - Buat snapshot pra-cutover terenkripsi dan simpan ke bucket backup privat.
   - Jalankan ETL migrasi per tabel (`service_categories` -> `tariff_specs` -> `tariff_conditions` -> `technicians` -> `customers` -> `service_orders` -> `payment_ledger` -> `invoice_sequences` -> `audit_events` -> `order_media` -> `operator_users`).
   - Pastikan **12 metrik rekonsiliasi** (`runPhase3Reconciliation` & `computeAdisBusinessIntelligence().reconciliation`) bernilai `reconciled === true` dan `orderLedgerMismatches === 0`.
3. Deploy ke Cloud Run menggunakan template `/deploy/cloudrun.service.yaml` (traffic split `0%` dulu -> uji `/api/health` dan `/api/ready` -> pindahkan `100%` traffic).
4. Verifikasi pasca-deploy:
   - `GET https://<DOMAIN>/api/health` -> `200 OK`
   - `GET https://<DOMAIN>/api/ready` -> `200 OK`
   - `GET https://<DOMAIN>/admin.html` -> `404` (CSP route guard `SYS-05` aktif)
   - Login Owner -> buat operator RBAC staf -> uji upload media -> verifikasi `GET /api/admin/adis/bi-report` dan `GET /api/admin/backup/readiness`.

---

## 4. Prosedur Rollback Darurat (< 5 Menit)

Jika terdeteksi regresi `5xx`, kegagalan readiness probe, atau mismatch finansial pasca-deploy:
1. **Rollback Traffic Cloud Run ke Revisi Sehat Sebelumnya:**
   ```bash
   gcloud run services update-traffic kita-siap-bantu-ops \
     --region=asia-southeast2 \
     --to-revisions=<PREVIOUS_HEALTHY_REVISION>=100
   ```
2. **Jangan Jalankan Drop Table atau Delete Ledger:**
   - Karena `audit_events` dan `payment_ledger` bersifat append-only, koreksi finansial pasca-rollback tetap dilakukan lewat mutasi penyeimbang (`REVERSAL` / `REFUND`), atau untuk Cloud SQL lakukan **Point-in-Time Recovery (PITR)** ke timestamp tepat sebelum rilis bermasalah pada instance klon baru sebelum mengarahkan ulang `DATABASE_URL`.
3. **Verifikasi Ulang:** Jalankan `GET /api/admin/reconciliation` dan `GET /api/admin/adis/bi-report` untuk memastikan seluruh selisih bernilai `Rp 0`.
