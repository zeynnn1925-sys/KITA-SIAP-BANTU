# KITA SIAP BANTU (KSB) — Operations & Service CRM

Platform operasional layanan rumah tangga & teknisi multi-entry (**Order Publik**, **Admin Console**, dan **Technician Portal**) berbasis React, TypeScript, Express, `node:sqlite`, Better Auth, integrasi Google Sheets/OAuth client-side, dan Sentinel telemetry.

> **Status Saat Ini:** Lingkungan development dan fondasi keamanan/environment (Phase A–D1) aktif dan teruji. Deployment ke Cloud Run / Cloud SQL PostgreSQL (`DATABASE_URL`), GCS off-site storage (`KSB_STORAGE_PROVIDER="gcs"`), backup envelope v2, dan cutover produksi **belum diaktifkan** dan masih menunggu tahap infrastruktur berikutnya.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4 (`index.html`, `admin.html`, `tech.html`)
- **Backend API & Server:** Node.js 22 (`node:sqlite`), Express 4, Better Auth + `@better-auth/passkey`, `@google/genai`
- **Build & Test:** TypeScript (`tsc --noEmit`), Vite + esbuild (`scripts/build-server.mjs`), Vitest (`jsdom` + `node` + `supertest`)

---

## Perintah Utama

```bash
npm run dev        # Jalankan server dev Express + Vite pada port 3000
npm run lint       # TypeScript typecheck (tsc --noEmit)
npm test           # Jalankan seluruh 30 suite pengujian Vitest
npm run build      # Bangun frontend (dist/) dan server (dist-server/server.mjs)
npm run start:prod # Jalankan bundle produksi (memerlukan env produksi lengkap)
```

Salin `.env.example` sebagai acuan variabel konfigurasi lokal. Jangan pernah menyimpan kredensial asli ke repositori atau variabel `VITE_*`.

---

## Struktur Direktori

- `src/` — Kode frontend multi-entry (Order Publik, Admin Console, Technician Portal) & komponen UI
- `server/` — Modul backend: auth & Better Auth (`server/auth/`), keamanan & redaksi log (`server/security/`), database SQLite & backup (`server/db/`), integrasi Google Sheets (`server/integrations/`), storage media (`server/storage/`), dan Sentinel (`server/sentinel/`)
- `server.ts` — Titik masuk aplikasi Express dan Vite dev/static middleware
- `tests/` — 30 file pengujian (unit, integrasi, database, RBAC, Sentinel, frontend) + helper isolasi DB
- `scripts/` — Script build server produksi (`build-server.mjs`)
- `deploy/` — Artefak & runbook deployment target (Cloud Run / Cloud SQL / Rollback)
- `docs/` — Dokumentasi teknis aktif dan arsip riwayat fase rekayasa (`docs/ENGINEERING_HISTORY.md`)
- `ADIS/` — Starter kit Python **ADIS** terpisah (opsional; tidak diimpor oleh runtime web KSB)

---

## Dokumentasi Terkait

- **Arsitektur & Aturan Bisnis:** `docs/API_SPECIFICATION.md`, `docs/BUSINESS_RULES.md`, `docs/SECURITY_ARCHITECTURE.md`
- **Integrasi & Operasional:** `docs/GOOGLE_SHEETS_INTEGRATION.md`, `docs/BACKUP_AND_RECOVERY.md`, `docs/TESTING_STRATEGY.md`
- **Referensi Konfigurasi & Environment:** `docs/ENVIRONMENT_VARIABLE_REFERENCE.md`, `docs/ENVIRONMENT_CONFIGURATION_MATRIX.md`, `docs/ENVIRONMENT_SECURITY_AUDIT.md`
- **Riwayat Rekayasa & Audit Historis:** `docs/ENGINEERING_HISTORY.md` (konsolidasi lengkap 60 dokumen Phase 2–5X & Audit)
- **Laporan Pembersihan Repositori:** `docs/REPOSITORY_CLEANUP_REPORT.md`
