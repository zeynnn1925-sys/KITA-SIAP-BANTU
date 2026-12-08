# PHASE 2A IMPLEMENTATION REPORT — KITA SIAP BANTU

**Tanggal:** 2026-12-04  
**Fase:** Phase 2A — Critical Security & Data Protection (`GAP-02`, `SEC-01`, `SEC-02`, `SEC-03`, `DB-01`, serta `DB-02` terkait token teknisi)  
**Repository:** `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`  
**Status Git Lokal:** Lingkungan sandbox Google AI Studio (`/app/applet`) tidak memiliki direktori `.git` (`git status` -> `fatal: not a git repository`), sehingga pembuatan branch `phase-2A-critical-hardening` perlu dilakukan saat sinkronisasi ke repository GitHub.

---

## 1. Ringkasan Eksekutif

Phase 2A melaksanakan remediasi terkendali tanpa rewrite arsitektur maupun perubahan framework terhadap fondasi **React 19 + TypeScript + Express 4 + `node:sqlite`**. Seluruh perubahan memprioritaskan 5 isu kritis/tinggi pada fase pra-produksi:
1. Fondasi pengujian otomatis dan workflow CI (`GAP-02`).
2. Penutupan celah bypass rate-limiter via pemalsuan header `X-Forwarded-For` serta pembatasan memori bucket in-memory (`SEC-01`).
3. Penutupan celah pengambilalihan akun admin saat *first-boot* di produksi dan standarisasi verifikasi passcode berbasis `scrypt` (`SEC-02`, `GAP-03`).
4. Penghentian auto-minting token teknisi pada request `GET`, pemisahan kunci enkripsi `KSB_SESSION_SECRET` dari SQLite, penghapusan token dari backup/export JSON, dan penolakan API `?token=` via URL query (`SEC-03`, `DB-02`).
5. Pemisahan total antara **Full Backup Restore** dan **Google Sheets Merge Import**, disertai snapshot biner SQLite pra-restore (`VACUUM INTO`), validasi skema sebelum penghapusan, rollback atomik, preservasi `tracking_code` dan `idempotency_key`, serta ID berbasis `crypto.randomUUID()` (`DB-01`).

---

## 2. Verifikasi Temuan Audit Sebelum Implementasi

Seluruh laporan di `docs/audit/` diverifikasi terhadap kode sumber aktual:
- `SEC-01` (**Terkonfirmasi**): `getClientIp()` sebelumnya membaca langsung `req.headers['x-forwarded-for']`, dan 6 `Map` bucket tidak memiliki batas kapasitas maupun TTL eviction.
- `SEC-02` (**Terkonfirmasi**): `POST /api/admin/auth/setup` sebelumnya mengizinkan pengunjung pertama menetapkan passcode admin tanpa token otorisasi saat env passcode kosong; `verifyEnvPasscode()` memakai single-round `SHA-256`; startup produksi tidak memvalidasi secret wajib.
- `SEC-03` & `DB-02` (**Terkonfirmasi**): `getAllOrders()` sebelumnya memanggil `ensureTechTokenForOrder()` untuk setiap baris berteknisi sehingga `GET /api/admin/bootstrap` (termasuk setelah SSE revoke) langsung menerbitkan ulang token aktif; `getTechCipherKey()` menyimpan kunci AES di `app_settings`; `extractTechToken()` menerima `?token=`; ekspor backup menyertakan `techPortalToken`.
- `DB-01` (**Terkonfirmasi**): Tombol impor tab Google Sheets di UI sebelumnya terhubung ke endpoint full-wipe `POST /api/admin/backup/import`, `importBackupTx()` mengeksekusi `DELETE` tanpa snapshot pra-restore, menjatuhkan `idempotency_key`, dan membuat `customerId` dengan `Math.random()`.

---

## 3. Rincian Implementasi per Area

### A. Automated Testing Foundation (`GAP-02`)
- **Paket uji (`package.json`):** Menambahkan `vitest`, `supertest`, dan `@types/supertest` di `devDependencies`, serta skrip `"test": "vitest run"` dan `"test:watch": "vitest"`.
- **Konfigurasi (`vitest.config.ts`):** Lingkungan `node`, mencocokkan `tests/**/*.test.ts` dengan isolasi worker per file.
- **Isolasi Database Uji (`server/db/database.ts`, `tests/helpers/testEnv.ts`):** Menambahkan `closeDb()` dan `setDbDataDirOverride(dir)` sehingga seluruh pengujian menggunakan direktori sementara di `os.tmpdir()` dan tidak pernah menyentuh database live/preview.
- **Refaktor Entry Point (`server.ts`):** Memisahkan `createApp(options?)` dari `startServer()` agar Express app dapat diuji langsung oleh Supertest tanpa mengikat port jaringan saat `VITEST === 'true'`.
- **CI Pipeline (`.github/workflows/ci.yml`):** Workflow GitHub Actions di Node 22 menjalankan `npm ci`, `npm run lint`, `npm test`, dan `npm run build`.

### B. Proteksi Rate Limit & Bounded Memory (`SEC-01`)
- **`server/security/rateLimiter.ts`:**
  - `SlidingWindowRateLimiter`: mekanisme jendela geser dengan `prune()` berbasis TTL dan batas kapasitas `maxEntries` (default `10_000`) menggunakan eviksi LRU.
  - `AuthLockoutLimiter`: mencatat kegagalan auth dan waktu lockout dengan `prune()`, batas `maxEntries`, serta prioritas mempertahankan entri yang masih terkunci saat eviksi terjadi.
- **`server/security/startupConfig.ts` & `server.ts`:**
  - `resolveTrustProxyConfig()` membaca `KSB_TRUST_PROXY` (`false` default pada `test`, `1` default di luar test untuk topologi 1 hop reverse proxy seperti Cloud Run GFE).
  - `getClientIp(req)` diganti sepenuhnya menjadi `req.ip || req.socket?.remoteAddress || 'unknown'`, menghilangkan pembacaan manual `req.headers['x-forwarded-for']`.
  - Seluruh endpoint sensitif (`/api/admin/auth/login`, `/api/admin/auth/setup`, `/api/public/track`, `/api/public/orders`, `/api/tech/*`, `/api/webhooks/leads`) terhubung ke limiter yang baru.

### C. Pengamanan First-Boot Admin Setup (`SEC-02`)
- **`server/security/startupConfig.ts` & `server/auth.ts`:**
  - `assertProductionSecurityConfig()` / `validateAdminProductionStartup(IS_PROD)` melakukan *fail-fast* pada saat `createApp({ isProd: true })` jika `KSB_SESSION_SECRET` kurang dari 32 karakter, atau jika admin belum diinisialisasi sementara `KSB_ADMIN_PASSCODE` maupun `KSB_ADMIN_BOOTSTRAP_TOKEN` (min. 16 karakter) belum disetel.
  - `claimInitialAdminPasscode()` mewajibkan `bootstrapToken` yang cocok secara constant-time di mode produksi (atau ketika `KSB_REQUIRE_BOOTSTRAP_TOKEN=true` / token disetel), dan menulis `admin_passcode_hash` + penanda `admin_bootstrap_used_at` secara atomik dalam transaksi `BEGIN IMMEDIATE` agar setup hanya dapat berhasil **satu kali**.
  - `verifyEnvPasscode()` ditingkatkan dari raw `SHA-256` menjadi `crypto.scryptSync` + salt acak per sesi boot + `crypto.timingSafeEqual`.
- **Frontend (`src/components/AdminAuthScreen.tsx`, `src/store/useOpsStore.ts`, `src/App.tsx`):**
  - Menampilkan input *Token Bootstrap Server* saat `requiresBootstrapToken === true` dan meneruskannya ke `POST /api/admin/auth/setup`.

### D. Pengamanan Lifecycle Token Teknisi (`SEC-03`, `DB-02`)
- **`server/auth.ts`:**
  - `getTechCipherKey()` mewajibkan `KSB_SESSION_SECRET` (min. 32 karakter) di produksi dan memakai kunci memori proses sementara di mode dev — **tidak lagi membaca atau menulis `tech_token_cipher_key` di tabel SQLite `app_settings`**.
  - Menambahkan `getActiveTechTokensMap()` sebagai query baca murni (0 operasi tulis SQL).
  - Mengganti ID baris token menjadi `ttok-${crypto.randomUUID()}`.
- **`server/db/repository.ts`:**
  - `getAllOrders()` kini menggunakan `getActiveTechTokensMap()`, sehingga endpoint `GET` tidak pernah mencetak atau merotasi token teknisi.
  - `upsertOrderTx()` hanya memanggil `ensureTechTokenForOrder()` saat `prevTechId !== technicianId`; jika admin menyunting detail order tanpa mengganti teknisi, token yang sudah dicabut tetap tidak aktif.
- **`server.ts` & `src/utils/format.ts` & `server/db/backup.ts`:**
  - `requireTechAuth()` menolak query parameter `?token=...` pada `/api/tech/*` dengan HTTP `400` dan hanya menerima header `Authorization: Bearer` atau `X-Tech-Token`.
  - `buildBackupPayload()` dan `exportBackupJSON()` menghapus field `techPortalToken` dari seluruh payload ekspor/backup.

### E. Pemisahan Backup Restore vs Google Sheets Merge (`DB-01`)
- **`server/db/backup.ts`:**
  - Menambahkan `createPreRestoreSnapshot()` yang mengeksekusi `VACUUM INTO` ke file `.tmp` lalu mengatur izin `0o600` dan melakukan `renameSync` secara atomik sebelum mutasi restore destruktif.
  - Memperbarui `runDailyBackupIfNeeded()` memakai pola tulis-temp + `0o600` + `renameSync`.
- **`server/db/repository.ts` & `server.ts`:**
  - `importBackupTx()` memvalidasi tipe struktur, `version` (`1`–`4`), duplikasi ID/invoice/`trackingCode`/`idempotencyKey`, keabsahan `categoryId`, dan nilai numerik non-negatif **sebelum** membuat snapshot atau mengeksekusi `DELETE`. Proses restore mempertahankan `tracking_code` dan `idempotency_key`, memakai `crypto.randomUUID()` (menggantikan seluruh `Math.random()` ID order/teknisi/customer), serta tetap atomik dalam `BEGIN IMMEDIATE ... COMMIT / ROLLBACK`.
  - Menambahkan `importOrdersFromSheetsMergeTx()` + endpoint `POST /api/admin/sheets/import-orders` untuk impor Google Sheets secara *non-destructive merge/upsert*: order lama di luar daftar tab tetap utuh, sedangkan order yang cocok memperbarui field operasional dari sheet tanpa menghapus `tracking_code`, `idempotency_key`, foto sebelum/sesudah, catatan lapangan, biaya operasional/komisi, maupun `technician_tokens`.
- **Frontend (`src/components/AdminDashboard.tsx`, `src/components/GoogleSheetsView.tsx`, `src/store/useOpsStore.ts`):**
  - Menghubungkan aksi impor tab Google Sheets ke `onImportSheetsOrders` (`POST /api/admin/sheets/import-orders`), bukan ke `importBackupData` (`POST /api/admin/backup/import`).

---

## 4. Daftar File yang Dibuat / Diubah

- **Dibuat:**
  - `vitest.config.ts`
  - `.github/workflows/ci.yml`
  - `server/security/rateLimiter.ts`
  - `server/security/startupConfig.ts`
  - `tests/helpers/testEnv.ts`
  - `tests/unit/rateLimiter.test.ts`
  - `tests/unit/authSecurity.test.ts`
  - `tests/integration/rateLimitBypass.test.ts`
  - `tests/integration/adminBootstrap.test.ts`
  - `tests/integration/techTokens.test.ts`
  - `tests/db/backupAndSheetsImport.test.ts`
  - `docs/phase-2/PHASE_2A_IMPLEMENTATION.md`
  - `docs/phase-2/PHASE_2A_TEST_REPORT.md`
  - `docs/phase-2/PHASE_2A_SECURITY_CHANGES.md`
- **Diubah:**
  - `package.json`, `.env.example`
  - `server.ts`, `server/auth.ts`, `server/db/database.ts`, `server/db/backup.ts`, `server/db/repository.ts`
  - `src/App.tsx`, `src/store/useOpsStore.ts`, `src/utils/format.ts`, `src/components/AdminAuthScreen.tsx`, `src/components/AdminDashboard.tsx`, `src/components/GoogleSheetsView.tsx`, `src/components/ScheduleDispatchView.tsx`, `src/components/SettingsView.tsx`, `src/components/TechnicianPortalView.tsx`, `src/entries/tech.tsx`
