# STAGE B IMPLEMENTATION REPORT — Better Auth Backend Foundation

**Status Stage B:** `VERIFIED IN DEVELOPMENT` (Isolated Foundation Complete; Legacy Admin Auth Untouched; Stage C Belum Dimulai)  
**Target Stack:** `better-auth@1.7.30` + `@better-auth/passkey@1.7.30` + `twoFactor` (`better-auth/plugins`)  
**Runtime Terverifikasi:** Node `v22.23.5`, npm `10.9.9`, `node:sqlite` (`DatabaseSync`), Express `4.21.2`

---

## 1. Ringkasan Eksekutif

Stage B berhasil mengimplementasikan fondasi backend **Better Auth Hybrid Authentication** secara **terisolasi total** tanpa menggantikan sistem login admin aktif (`ksb_admin_session`), tanpa mengubah matriks RBAC 6-role/15-permission, tanpa menyentuh integrasi Google OAuth/Sheets (`src/lib/googleAuth.ts` & `server/integrations/googleSheetsMirror.ts`), serta tanpa memodifikasi database preview aktif `/app/applet/3000/ksb_ops.sqlite`.

Seluruh perubahan dilakukan secara aditif, dapat di-rollback per komponen, dan telah diverifikasi melalui `npx tsc --noEmit`, `npm run build`, serta `npm test` (**27 file uji, 99 tes lulus 100%**).

---

## 2. Validasi Pra-Implementasi & Keputusan Adapter Database

### A. Hasil Audit Runtime & Kompatibilitas
- **Node.js & npm:** `v22.23.5` dan `npm 10.9.9`.
- **Adapter Database (`node:sqlite` `DatabaseSync`):**
  - Diverifikasi langsung terhadap `better-auth@1.7.30` (Kysely built-in SQLite dialect).
  - Terbukti mendukung siklus koneksi `DatabaseSync`, transaksi `BEGIN IMMEDIATE ... COMMIT/ROLLBACK`, query terparameterisasi, request konkuren paralel, serta **nol DDL/write** saat diinisialisasi di atas SQLite `{ readOnly: true }`.
  - Tidak ada database produksi kedua yang ditambahkan.
- **Keterbatasan Sandbox Container:**
  - Binary `docker` CLI tidak tersedia di lingkungan sandbox (`docker_cli_unavailable`).
  - Sebagai pengganti langsung verifikasi perintah instalasi Dockerfile/CI, `npm ci --no-audit --no-fund`, `npm ci --omit=dev --no-audit --no-fund`, dan `npm run build` diverifikasi penuh pada direktori bersih terisolasi (`/tmp/ksb-ci-verify`, kemudian dibersihkan) dengan exit code `0`.

### B. Manajemen Dependensi & Lockfile (`package-lock.json`)
- Paket terpasang dengan versi exact/pinned:
  - `better-auth@1.7.30`
  - `@better-auth/passkey@1.7.30`
- Perbaikan minimal lockfile: saat generate `package-lock.json`, `vite@8.3.8` mensyaratkan `peerOptional esbuild: "^0.27.0 || ^0.28.0"` sementara `package.json` mencantumkan `"esbuild": "^0.25.0"`. Hanya `devDependencies.esbuild` yang diperbarui minimal ke `^0.27.3` tanpa melakukan upgrade dependensi luas.
- `package-lock.json` berhasil dibuat dan lolos `npm ci` maupun `npm ci --omit=dev` tanpa flag bypass.

---

## 3. Komponen Backend yang Dibangun / Dimodifikasi

| Komponen | Lokasi | Peran & Jaminan Keamanan |
|---|---|---|
| Konfigurasi Better Auth Terisolasi | `server/auth/betterAuth.ts` | Mengonfigurasi `betterAuth` dengan `DatabaseSync`, pemetaan model `ba_*`, `emailAndPassword` (`disableSignUp: true`), plugin `twoFactor` (`issuer: 'KITA SIAP BANTU'`, `skipVerificationOnEnable: false`, `allowPasswordless: false`, `accountLockout: 5 attempts / 900s`), plugin `passkey` (`userVerification: 'required'`, `registration.requireSession: true`), `rateLimit` berbasis tabel DB `ba_rate_limit`, cookie aman `ksb_ba`, logger ter-redaksi, serta `databaseHooks.user.create.before` penolak `/sign-up*`. |
| Migrasi Aditif Phase 5.x | `server/db/migrations/phase5xAuthSqliteMigrations.ts` | Menambahkan langkah migrasi `015_better_auth_hybrid_schema` (7 tabel `ba_*` + 4 kolom aditif `operator_users`) melalui `runCheckedMigrations()` yang dilindungi `assertNotActiveLivePreviewDb` terhadap `/app/applet/3000/`. |
| Proteksi Backup Bundle | `server/db/backup.ts` | Memasukkan `ba_user`, `ba_session`, `ba_account`, `ba_verification`, `ba_two_factor`, dan `ba_passkey` ke `forbiddenTopKeys` dalam `verifyBackupBundle()` agar restore backup operasional tidak dapat menyuntikkan akun/sesi/kredensial autentikasi. |
| Integrasi Express 4 & Guards | `server.ts` | Memasang security headers global + `Cache-Control: no-store` untuk `/api/auth/*`, middleware pre-guard `/api/auth/*`, dan `toNodeHandler(...)` **sebelum** `express.json({ limit: '3mb' })`. |
| Contoh Variabel Lingkungan | `.env.example` | Mendokumentasikan `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, dan `BETTER_AUTH_RP_ID` (tanpa secret). |
| Suite Uji Terisolasi Stage B | `tests/integration/phase5xStageBAuthFoundation.test.ts` | Menguji seluruh 17 skenario Stage B pada SQLite temporer terisolasi. |

---

## 4. Urutan Middleware & Pengamanan `/api/auth/*` pada Express 4

Urutan pada `createApp()` di `server.ts`:
1. `app.disable('x-powered-by')` & `app.set('trust proxy', trustProxy)`
2. `requestCorrelationMiddleware` (`X-Request-Id`)
3. Global Security Headers + Route-Scoped CSP + `Cache-Control: no-store` (mencakup `/api/auth/*`, `/api/admin/*`, `/api/tech/*`)
4. Pre-guard `/api/auth/*`:
   - Rekam metrik HTTP Sentinel (`sentinelMetrics.recordHttpOutcome`)
   - Inspeksi SQL injection pada query/URL sebelum stream body dibaca (`detectSqlInjectionInRequest`)
   - Blokir eksplisit `POST /api/auth/sign-up` & `/api/auth/sign-up/*` dengan `403` + alert Sentinel `unauthorized_access`
   - Validasi CSRF (`Origin`, `Referer`, `Sec-Fetch-Site: cross-site`) dengan `403` + alert Sentinel `csrf_session_abuse`
   - Normalisasi header IP internal `x-ksb-client-ip` dari `getClientIp(req)` dan penghapusan `x-forwarded-*` saat `trustProxy` nonaktif agar rate limiter tidak dapat di-spoof
   - Fail-closed `503` bila tabel `ba_*` belum dimigrasikan pada DB target (melindungi `3000/ksb_ops.sqlite`)
5. `toNodeHandler` memanggil `betterAuthInstance.handler` (plus normalisasi error `400/401/403` pada `/api/auth/sign-in/email` menjadi `401` generik anti-enumeration, sambil meneruskan `429` dan `200` apa adanya)
6. `app.use(express.json({ limit: '3mb' }))` untuk route JSON CRM/Publik/Teknisi/Admin di hilir

---

## 5. Batasan Stage B (Tidak Dilakukan pada Tahap Ini)

- **Tidak ada** auto-provisioning akun admin (`zeynnn1925@gmail.com` atau akun lain) — menunggu Stage C.
- **Tidak ada** penggantian login aktif `/api/admin/auth/login` atau cookie `ksb_admin_session`.
- **Tidak ada** perubahan UI frontend, Google OAuth, Google Sheets mirror, atau database `/app/applet/3000/ksb_ops.sqlite`.
- **Tidak ada** eksekusi deployment produksi maupun cutover ke Stage C otomatis.
