# PRODUCTION BUILD ARCHITECTURE
## KITA SIAP BANTU — `SYS-03` Server Build & Production Runtime

**File Implementasi:**
- `/scripts/build-server.mjs` (kompilasi `server.ts` -> `dist-server/server.mjs` menggunakan `esbuild`)
- `/package.json` (`build`, `build:server`, `start:prod`, `clean`)
- `/tsconfig.json` (`exclude: ["dist", "dist-server"]`)

**Status:** `VERIFIED` (terkompilasi menjadi JS murni dan diuji runtime langsung via `node dist-server/server.mjs` tanpa `tsx`).

---

## 1. Masalah Sebelumnya

Pada baseline Phase 2B:
- `"build": "vite build"` hanya mengompilasi bundle frontend (`dist/`), sementara server backend belum memiliki artefak JavaScript hasil kompilasi.
- `"start": "node server.ts"` mengandalkan type-stripping eksperimental Node atau membutuhkan `tsx` pada development (`"dev": "tsx server.ts"`).
- Environment container produksi (Cloud Run) membutuhkan artefak backend JavaScript deterministik (`dist-server/server.mjs`) dengan dependency eksternal terisolasi, tidak memuat devDependencies seperti `vite` saat runtime (`NODE_ENV=production`), dan gagal cepat (`fail-fast`) bila secret env wajib hilang.

---

## 2. Alur Kompilasi Produksi (`npm run build`)

1. **Frontend Build (`vite build`):**
   - Menghasilkan 3 entry HTML terisolasi: `dist/index.html` (Publik), `dist/admin.html` (Admin), dan `dist/tech.html` (Teknisi).
   - Aset statis disalin ke `dist/`.
2. **Backend Build (`npm run build:server` -> `node scripts/build-server.mjs`):**
   - Menggunakan `esbuild` dengan `entryPoints: ['server.ts']`, `platform: 'node'`, `target: 'node22'`, `format: 'esm'`, `bundle: true`, `packages: 'external'`, `sourcemap: true`.
   - Menghasilkan `/dist-server/server.mjs` (~258.6 KB) dan `/dist-server/server.mjs.map`.
3. **Isolasi Kode Dev vs Produksi:**
   - Pada `server.ts` baris 1622–1670: `await import('vite')` berada di dalam cabang `if (!IS_PROD)`. Ketika dijalankan via `NODE_ENV=production node dist-server/server.mjs`, Vite tidak pernah di-load; Express menyajikan aset statis dari `path.resolve(process.cwd(), 'dist')` serta memblokir akses langsung ke `/*.html` (`SYS-05`).
4. **Kompatibilitas Script `package.json`:**
   - `"dev": "tsx server.ts"` — mode development lokal dengan Vite middleware.
   - `"start:prod": "node dist-server/server.mjs"` — entrypoint produksi terkompilasi tanpa `tsx`.
   - `"start": "node server.ts"` — dipertahankan untuk kompatibilitas runtime container preview AI Studio.

---

## 3. Verifikasi Environment Fail-Fast & Health Probes

Saat `NODE_ENV=production node dist-server/server.mjs` dijalankan:
1. `validateAdminProductionStartup(true)` (`server/auth.ts`) langsung memeriksa keberadaan & kekuatan `KSB_SESSION_SECRET` (wajib terkonfigurasi dan bukan dev fallback). Jika hilang -> server menolak start (`exit code 1`) sebelum membuka port HTTP.
2. Probe Liveness (`GET /api/health`) mengembalikan `200 { ok: true }`.
3. Probe Readiness (`GET /api/ready`) memverifikasi koneksi database dan izin tulis direktori data sebelum container ditandai sehat.
4. Sinyal `SIGTERM`/`SIGINT` menghentikan scheduler backup, worker Google Sheets, koneksi idle HTTP, dan menutup database dengan bersih (`exit code 0`).
