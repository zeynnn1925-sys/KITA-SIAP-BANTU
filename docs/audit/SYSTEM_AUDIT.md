# SYSTEM AUDIT REPORT — KITA SIAP BANTU

**Tanggal Audit:** 2026-12-04  
**Scope Audit:** Bagian A — Arsitektur Sistem, Struktur Folder, Entry Points, Dependensi, Routing, State Management, API, Error Handling, Environment Variables, dan Build Configuration  
**Repository:** `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`  
**Status Fase:** Phase 1 — Full System Audit (Read-Only, Tanpa Perubahan Kode/Database)

---

## 1. Ringkasan Eksekutif Arsitektur

Aplikasi **KITA SIAP BANTU** dibangun dengan arsitektur **monolitik full-stack single-node** berbasis **React 19 + TypeScript + Vite** di frontend dan **Express 4 + `node:sqlite`** di backend (`server.ts`), dengan isolasi multi-entry HTML (`index.html`, `admin.html`, `tech.html`). Fondasi operasionalnya cukup matang untuk tahap prototipe/staging awal karena sudah memisahkan bundle publik/teknisi/admin, menerapkan transaksi SQLite `BEGIN IMMEDIATE`, menyertakan audit internal (ADIS), dan memiliki worker sinkronisasi Google Sheets serta backup harian.

Namun, audit menemukan beberapa risiko arsitektural sebelum layak menjadi sistem perusahaan multi-layanan produksi: dependensi dan metadata yang tidak sinkron dengan implementasi aktual (paket unused dengan vulnerability, build tooling di `dependencies`), ketiadaan transpilasi server build (`"build": "vite build"` hanya membangun frontend), dualisme state client `localStorage` vs SQLite, absennya React `ErrorBoundary` dan centralized Express error middleware, serta keterbatasan pola sinkron/single-process pada rate limiter, SSE, dan scheduler.

---

## 2. Inventaris Stack, Dependensi, dan Entry Points

### 2.1 Struktur Direktori Utama
- `/` — Konfigurasi root (`package.json`, `tsconfig.json`, `vite.config.ts`, `.env.example`, `metadata.json`), 3 HTML entry (`index.html`, `admin.html`, `tech.html`), entrypoint backend `server.ts`, plus artefak non-aplikasi/runtime (`3000/`, `ADIS/`, `Logo KITA SIAP BANTU.png`, `firebase-applet-config.json`).
- `/server/` — Modul backend:
  - `server/auth.ts` (autentikasi admin, sesi cookie, kriptografi token teknisi AES-256-GCM)
  - `server/db/database.ts` (koneksi SQLite, migrasi `001`–`007`, seeding)
  - `server/db/repository.ts` (2.895 baris: seluruh query & mutasi transaksional)
  - `server/db/adisValidator.ts` (audit integritas data & laporan ADIS)
  - `server/db/backup.ts` (snapshot JSON harian otomatis di disk)
  - `server/integrations/googleSheetsMirror.ts` (worker 1-way sync ke Google Sheets)
- `/src/` — Frontend React 19:
  - `src/entries/public.tsx`, `src/entries/admin.tsx`, `src/entries/tech.tsx`
  - `src/App.tsx`, `src/store/useOpsStore.ts`, `src/types.ts`
  - `src/components/*` (23 komponen utama + `charts/` + `icons/`)
  - `src/lib/googleAuth.ts`, `src/lib/googleSheetsApi.ts`
  - `src/utils/crm.ts`, `src/utils/format.ts`, `src/utils/defaultCatalog.ts`

### 2.2 Entry Points Frontend & Backend

| Kanal | HTML Entry | JS/TS Entry | Route Express (`server.ts`) | Catatan Isolasi |
| :--- | :--- | :--- | :--- | :--- |
| Admin CRM | `admin.html` | `src/entries/admin.tsx` → `src/App.tsx` | `/`, `/admin`, `/admin/*` | Terisolasi dari bundle publik & teknisi |
| Portal Publik | `index.html` | `src/entries/public.tsx` → `PublicPortalView` | `/layanan`, `/bio`, `/pesan`, `/lacak` | Routing manual `history.pushState` |
| Portal Teknisi | `tech.html` | `src/entries/tech.tsx` → `TechnicianPortalView` | `/t/:token` | Single-segment token path |
| Backend Server | — | `server.ts` | Port `3000` (default) | Menjalankan `vite.middlewares` saat dev, `dist/` saat prod |

### 2.3 Peta Permukaan API (`server.ts`)

| Namespace | Auth Guard | Rate Limit | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Publik | — | Health check statis (`{ ok: true }`) |
| `/api/public/*` | Publik (tanpa login) | `/orders` (10/mnt), `/track` (5/mnt) | Tarif, ketersediaan slot, buat order, tracking invoice+4 digit WA |
| `POST /api/webhooks/leads` | Optional `x-ksb-webhook-secret` | 30/mnt | Ingest lead eksternal (n8n/Zapier/WA bot) |
| `/api/tech/*` | Token AES-GCM (`ksb.t1.*`) | 40/mnt | Ambil detail tugas & update status/foto/laporan teknisi |
| `/api/admin/auth/*` | Publik untuk `status`/`setup`/`login`; Session untuk `logout`/`change-password` | Lockout 5x gagal / 15 mnt (kecuali `change-password`) | Bootstrap auth, login passcode, rotasi password |
| `/api/admin/*` | `requireAdminAuth` (cookie `ksb_admin_session`) + `requireSameOriginMutation` | — | CRUD order, tarif, teknisi, settings, SSE `/events`, ADIS, backup JSON, Sheets mirror |

---

## 3. Daftar Temuan Audit Sistem & Arsitektur

### `SYS-01`: Dependensi & Kapabilitas AI/Firebase Tidak Terpakai namun Terpasang di Produksi
- **ID temuan:** `SYS-01`
- **Lokasi file:** `package.json:15,20`, `.env.example:4`, `metadata.json:5`, `firebase-applet-config.json`
- **Deskripsi masalah:** `package.json` mencantumkan `@google/genai` (`^2.4.0`) dan `firebase` (`^13.4.0`) dalam runtime `dependencies`, `.env.example` mendeklarasikan `GEMINI_API_KEY`, dan `metadata.json` mencantumkan `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`, padahal seluruh codebase `src/` dan `server/` tidak memanggil Gemini API maupun Firebase SDK.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Memperbesar ukuran `node_modules` dan surface area keamanan rantai pasok (terbukti `bun audit` melaporkan 5 kerentanan CVE pada dependensi transitif `firebase` yaitu `@grpc/grpc-js` dan `websocket-driver`), serta membingungkan tim engineering/DevOps saat provisioning environment produksi.
- **Rekomendasi perbaikan:** Hapus `@google/genai`, `firebase`, serta konfigurasi `GEMINI_API_KEY` dan `firebase-applet-config.json` jika memang tidak digunakan dalam roadmap operasional, atau dokumentasikan secara eksplisit bila sengaja dicadangkan untuk fitur mendatang.
- **Test case yang diperlukan:**
  1. Verifikasi `npm run build`, `npm run lint`, dan seluruh endpoint backend tetap lulus setelah penghapusan dependensi unused.
  2. Verifikasi `npm audit` / `bun audit` tidak lagi melaporkan advisories dari dependensi transitif unused.

---

### `SYS-02`: Penempatan Build Tooling di `dependencies`, Versi TypeScript Tidak Standar, dan Absennya `engines`
- **ID temuan:** `SYS-02`
- **Lokasi file:** `package.json:8,16-17,25,28-36`
- **Deskripsi masalah:** Paket build-time (`@tailwindcss/vite`, `@vitejs/plugin-react`, `vite`) berada di `dependencies` alih-alih `devDependencies`. `devDependencies` mencantumkan `typescript: "^7.0.2"` sementara `start` menjalankan `"node server.ts"` secara langsung (mengandalkan fitur Node type-stripping bawaan Node `>=22.14` dan `node:sqlite`), namun tidak ada field `"engines"` pada `package.json`.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Container produksi menginstal paket build tidak perlu (`npm prune --omit=dev` gagal memisahkan runtime), risiko build/runtime mismatch di mesin CI atau Cloud Run bila runtime Node `<22.14`, dan potensi inkonsistensi kompilasi TypeScript lintas lingkungan developer.
- **Rekomendasi perbaikan:** Pindahkan `@tailwindcss/vite`, `@vitejs/plugin-react`, dan `vite` ke `devDependencies`; selaraskan versi `typescript` ke rilis stabil yang teruji oleh tim; tambahkan `"engines": { "node": ">=22.14.0" }` di `package.json`.
- **Test case yang diperlukan:**
  1. Uji instalasi bersih `npm ci --omit=dev` dilanjutkan dengan menjalankan artifact produksi di Node 22 LTS.
  2. Uji `tsc --noEmit` berjalan konsisten di local dan CI environment.

---

### `SYS-03`: Build Pipeline Tidak Mengompilasi Backend dan Mengimpor File `.ts` dari `src/` Secara Langsung
- **ID temuan:** `SYS-03`
- **Lokasi file:** `package.json:8-9`, `tsconfig.json:24-25`, `server.ts:60-66`, `server/db/repository.ts:1-22`, `vite.config.ts:16-28`
- **Deskripsi masalah:** Skrip `"build": "vite build"` hanya memproduksi bundle frontend di `dist/` (`index.html`, `admin.html`, `tech.html`). Kode server (`server.ts`, `server/**/*.ts`) tidak pernah di-compile menjadi JavaScript produksi dan justru mengeksekusi `.ts` secara langsung via `node server.ts` sambil mengimpor modul shared di `src/` (`src/types.ts`, `src/utils/defaultCatalog.ts`, `src/utils/format.ts`) dengan ekstensi `.ts`. Selain itu, `tsconfig.json` menetapkan `"noEmit": true` dan `"types": ["vite/client"]` secara global sehingga server tidak memiliki `tsconfig.server.json` terpisah.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Kegagalan startup tersembunyi di produksi jika kode di `src/` atau `server/` memakai sintaks TypeScript yang tidak didukung native type-stripping Node (misalnya `enum`, parameter properties, atau path alias `@/*`), serta membuat image container produksi bergantung pada source TypeScript mentah.
- **Rekomendasi perbaikan:** Pisahkan kode kontrak/utilitas bersama ke direktori `shared/` (tanpa ketergantungan DOM/Vite), buat konfigurasi kompilasi server (misalnya `esbuild` atau `tsc` ke `dist-server/`) agar `npm run start` menjalankan JS hasil kompilasi, dan bersihkan file statis berukuran besar yang tidak terpakai di root (`Logo KITA SIAP BANTU.png`, folder `ADIS/`).
- **Test case yang diperlukan:**
  1. Jalankan `npm run build` yang memproduksi baik `dist/` maupun `dist-server/`.
  2. Verifikasi `NODE_ENV=production node dist-server/server.js` berjalan tanpa `tsx` maupun source TypeScript runtime.

---

### `SYS-04`: Ketergantungan Sisa pada `localStorage` dan Mode Fallback Lokal di `useOpsStore`
- **ID temuan:** `SYS-04`
- **Lokasi file:** `src/store/useOpsStore.ts:166-172,197-204,299,326`, `src/components/SettingsView.tsx:263-266`
- **Deskripsi masalah:** Store admin masih mempertahankan `TARIFFS_STORAGE_KEY` di `localStorage` dan flag `storageMode: 'sqlite' | 'local'`. Jika `/api/admin/bootstrap` gagal atau jaringan terputus sementara, state bisa jatuh ke mode `'local'` atau membaca tarif lama dari browser alih-alih menampilkan status error sinkronisasi yang tegas (fail-closed).
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Admin dapat keliru mengira perubahan tarif atau data operasional tersimpan ke server padahal hanya tersimpan secara lokal di browser atau menampilkan tarif kedaluwarsa, menyebabkan perbedaan harga antara kalkulator admin dengan booking publik.
- **Rekomendasi perbaikan:** Hapus fallback state mutasi `'local'` untuk operasi CRM/tarif produksi, pertahankan SQLite backend sebagai single source of truth, dan tampilkan banner error eksplisit beserta tombol retry saat bootstrap atau mutasi API gagal.
- **Test case yang diperlukan:**
  1. Simulasikan backend mengembalikan HTTP 500/503 saat `bootstrap()` — pastikan UI menampilkan state error yang jelas tanpa berpindah ke mode penyimpanan lokal palsu.
  2. Verifikasi perubahan tarif di satu tab langsung tercermin ke tab lain dan ke endpoint `/api/public/tariffs`.

---

### `SYS-05`: Routing Halaman Publik dan Teknisi Rentan 404 pada Sub-Path dan Static HTML Bypass
- **ID temuan:** `SYS-05`
- **Lokasi file:** `src/entries/public.tsx:30-37`, `server.ts:1435-1457`
- **Deskripsi masalah:** Express hanya mendaftarkan path persis `['/layanan', '/bio', '/pesan', '/lacak']` untuk `index.html` dan `/t/:token` (single segment) untuk `tech.html`. Navigasi klien memakai `window.history.pushState` manual. Selain itu, `express.static(distDir, { index: false })` pada `server.ts:1443` memungkinkan akses langsung ke `/admin.html`, `/index.html`, `/tech.html` yang melewati pencocokan route eksplisit.
- **Tingkat risiko:** `Low`
- **Dampak bisnis:** Tautan eksternal dengan trailing slash atau sub-path seperti `/pesan/ac` atau `/layanan/` dapat menghasilkan HTTP 404 di produksi, mengganggu konversi link bio/iklan.
- **Rekomendasi perbaikan:** Normalisasi trailing slash di Express, tangani fallback sub-path publik/admin secara konsisten, dan cegah `express.static` melayani mentah `.html` entrypoints di luar route handler yang sudah dilengkapi header keamanan.
- **Test case yang diperlukan:**
  1. Request `GET /pesan/`, `GET /layanan/`, `GET /admin.html` dan pastikan perilaku routing serta header respons konsisten sesuai kebijakan.

---

### `SYS-06`: Ketiadaan React `ErrorBoundary` dan Pelanggaran Aturan Ketat TypeScript (`any`)
- **ID temuan:** `SYS-06`
- **Lokasi file:** `src/entries/admin.tsx:1-6`, `src/entries/public.tsx:1-53`, `src/entries/tech.tsx:1-24`, `src/lib/googleSheetsApi.ts:107,175`
- **Deskripsi masalah:** Ketiga entrypoint React tidak membungkus root tree dengan komponen `ErrorBoundary`. Di sisi tipe data, `src/lib/googleSheetsApi.ts` menggunakan tipe `any` secara eksplisit (`row: any` / parsing response Sheets) yang melanggar aturan standar TypeScript ketat proyek.
- **Tingkat risiko:** `Low`
- **Dampak bisnis:** Satu runtime error render pada grafik, invoice, atau parsing Google Sheets akan membuat seluruh layar putih (blank screen) tanpa pesan pemulihan bagi admin maupun pelanggan.
- **Rekomendasi perbaikan:** Tambahkan komponen `AppErrorBoundary` pada seluruh entrypoint (`admin`, `public`, `tech`) dengan opsi reload/kembali aman, dan gantikan seluruh tipe `any` di `googleSheetsApi.ts` dengan interface/type guard Google Sheets REST API yang eksplisit.
- **Test case yang diperlukan:**
  1. Simulasikan thrown error di komponen child `AdminDashboard` dan `PublicPortalView` — pastikan fallback UI ErrorBoundary muncul, bukan blank screen.
  2. Aktifkan rule ESLint `@typescript-eslint/no-explicit-any` dan pastikan zero error.

---

### `SYS-07`: Absennya Centralized Express Error Handler dan Catching pada Handler Sinkron/Asinkron
- **ID temuan:** `SYS-07`
- **Lokasi file:** `server.ts:80,411-1462`
- **Deskripsi masalah:** `server.ts` membungkus tiap endpoint dengan `try/catch` ad-hoc tanpa middleware error global Express `(err, req, res, next)`. Jika `express.json()` gagal mem-parse body JSON tidak valid (`SyntaxError`) atau terjadi exception di luar `try/catch` route asinkron (Express 4 tidak otomatis menangkap rejected Promise), respons default Express dapat mengembalikan HTML stack trace atau berpotensi menyebabkan unhandled rejection.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Klien API/webhook menerima HTML alih-alih JSON terstruktur pada payload malformed, dan error server tidak tercatat secara seragam untuk investigasi insiden produksi.
- **Rekomendasi perbaikan:** Tambahkan centralized JSON error-handling middleware di akhir pipeline Express (sebelum/sesudah API router) untuk menangani `SyntaxError` payload JSON (HTTP 400 JSON) dan error internal (HTTP 500 JSON tanpa stack trace di produksi), serta bungkus handler async dengan helper wrapper aman.
- **Test case yang diperlukan:**
  1. Kirim `POST /api/public/orders` dengan body JSON rusak (`{invalid`) → verifikasi respons HTTP 400 berformat `{ error: ... }` tanpa stack trace HTML.
  2. Simulasikan exception pada route async admin → verifikasi respons HTTP 500 JSON terformat rapi dan tercatat di log terstruktur.
