# PHASE 2A SECURITY CHANGES & REMAINING RISKS — KITA SIAP BANTU

**Tanggal:** 2026-12-04  
**Scope:** Kontrol Keamanan Kritis Phase 2A (`SEC-01`, `SEC-02`, `SEC-03`, `DB-01`, `DB-02`, `GAP-02`, `GAP-03`)  
**Catatan Kepatuhan:** Laporan ini tidak mencantumkan isi secrets, password, token, atau kunci kriptografi.

---

## 1. Perubahan Kontrol Keamanan pada Phase 2A

| ID Temuan | Sebelum Remediasi | Sesudah Remediasi Phase 2A | Status |
| :--- | :--- | :--- | :---: |
| **`GAP-02`** | 0 automated test, tidak ada test script maupun CI workflow | Test suite Vitest + Supertest (`18` tes unit/integrasi/DB terisolasi) dan `.github/workflows/ci.yml` | **Selesai (Dasar Kritis)** |
| **`SEC-01`** | `getClientIp()` membaca header mentah `X-Forwarded-For`; 6 `Map` bucket unbounded | `req.ip` berbasis `trust proxy` (`KSB_TRUST_PROXY`); `SlidingWindowRateLimiter` & `AuthLockoutLimiter` dengan TTL `prune()` + `maxEntries` LRU cap | **Terselesaikan** |
| **`SEC-02` & `GAP-03`** | `/api/admin/auth/setup` terbuka anonim; env passcode pakai SHA-256 polos; tidak ada fail-fast check di produksi | Fail-fast startup di `NODE_ENV=production` jika `KSB_SESSION_SECRET` / auth bootstrap tidak aman; `KSB_ADMIN_BOOTSTRAP_TOKEN` wajib 1x pakai di prod; env passcode pakai `scryptSync` + `timingSafeEqual` | **Terselesaikan** |
| **`SEC-03` & `DB-02`** | `getAllOrders()` melakukan auto-mint token saat `GET`; master key AES bisa tersimpan di SQLite `app_settings`; API `?token=` diterima di query string; ekspor memuat `techPortalToken` | Query baca `getActiveTechTokensMap()` tanpa write; `tech_token_cipher_key` tidak lagi dibaca/disimpan di SQLite; `?token=` ditolak (`400`) di `/api/tech/*`; `techPortalToken` dihapus dari payload backup/export | **Terselesaikan** |
| **`DB-01`** | Impor Google Sheets memanggil full-wipe `importBackupTx`; tidak ada snapshot pra-restore; `idempotency_key` hilang; ID pakai `Math.random()` | Endpoint terpisah `/api/admin/sheets/import-orders` (non-destructive merge); validasi skema sebelum delete; snapshot `VACUUM INTO` (`0o600`) sebelum restore penuh; preservasi `tracking_code` & `idempotency_key`; ID pakai `crypto.randomUUID()` | **Terselesaikan** |

---

## 2. Catatan Penting Konfigurasi Produksi

Sebelum menjalankan server dengan `NODE_ENV=production`:
1. **`KSB_SESSION_SECRET`** (wajib minimal 32 karakter acak) harus disetel melalui secret manager/environment server.
2. Jika database produksi belum memiliki passcode admin:
   - Setel **`KSB_ADMIN_PASSCODE`** (dikelola di env server), **atau**
   - Setel **`KSB_ADMIN_BOOTSTRAP_TOKEN`** (minimal 16 karakter) untuk mengotorisasi aktivasi passcode pertama kali via halaman admin satu kali saja.
3. **`KSB_TRUST_PROXY`** harus disesuaikan dengan topologi proxy produksi (`"1"` di belakang Cloud Run / 1 reverse proxy; `"false"` bila koneksi langsung tanpa proxy).
4. Karena mekanisme pembuka awal UI Portal Teknisi (`/t/:token`) mengirimkan token melalui header `Authorization: Bearer` setelah membaca segmen path URL `/t/:token`, dokumentasi deployment tetap perlu memastikan akses log proxy/CDN melakukan masking atau tidak menyimpan path `/t/:token` secara berkepanjangan (selaras kebijakan portal link teknisi).

---

## 3. Sisa Risiko & Temuan yang Sengaja Dijadwalkan ke Phase 2B+

Temuan berikut **belum** diubah pada Phase 2A karena berada di luar cakupan kontrol kritikal Phase 2A dan dijadwalkan untuk fase berikutnya:

### Keamanan & Kepatuhan (Menunggu Phase 2B)
- **`SEC-04`**: Hardening cookie `SameSite` agar tidak dapat di-downgrade oleh header `x-ksb-embedded`/`sec-fetch-site` di produksi, penambahan header HTTP keamanan global (`nosniff`, `Referrer-Policy`, `HSTS`), serta penutupan akses statis mentah `*.html`.
- **`SEC-05`**: Validasi skema ketat/whitelist di `/api/public/orders` dan `/api/webhooks/leads` (memaksa `isTest = false` untuk jalur publik/webhook serta scoping `idempotencyKey`).
- **`SEC-06`**: Rate limiting & lockout pada `/api/admin/auth/change-password` serta peningkatan panjang/kompleksitas minimum passcode produksi.
- **`SEC-07`**: Mitigasi Formula Injection (CWE-1236) pada `escapeCsvCell` dan pengubahan `valueInputOption` menjadi `'RAW'` pada Google Sheets client sync (`src/lib/googleSheetsApi.ts`).
- **`SEC-08`**: Pemangkasan scope OAuth Google Drive berlebih dan escaping backslash pada query pencarian Drive API.
- **`SEC-09`**: Penghapusan dependensi `firebase` tidak terpakai guna menghilangkan 5 kerentanan transitif (`4 high`, `1 low` pada `bun audit`).
- **`SEC-10`**: Enkripsi file backup harian di disk dan off-site backup.
- **`SEC-11` / `GAP-09`**: Batas payload 3 MB JSON untuk 8 foto base64 inline (migrasi upload multipart & object storage).

### Database, Integritas Bisnis & UI/UX (Menunggu Phase 2B)
- **`DB-03` s/d `DB-09`**: Trigger immutability `audit_events`, constraint aritmetika `service_orders`, konsistensi filter `is_test = 0` di query integritas ADIS (`DB-05`), pembersihan `sheets_sync_queue` saat reset, penyeragaman timezone `Asia/Jakarta` pada backup harian (`DB-07`), `.gitignore` folder `3000/` (`DB-08`), dan sequence invoice atomik (`DB-09`).
- **`BUG-01` s/d `BUG-12`**: Rollback mutasi UI optimistik & toast akurat (`BUG-01`), debounce/save Master Tarif (`BUG-02`), state machine status order & refund pembatalan (`BUG-03`), validasi kapasitas slot atomik dalam transaksi (`BUG-04`), penyatuan skema Google Sheets 16 vs 22 kolom tanpa clear-before-write (`BUG-05`), isolasi `ORDER UJI` dari badge/Sheets (`BUG-06`), serta perbaikan range pembacaan Sheets `A1:R500` yang memotong kolom `S:V` (`BUG-12`).
- **`GAP-01`, `GAP-04` s/d `GAP-10`, `SYS-01` s/d `SYS-07`**: Readiness probe `/api/ready`, structured JSON logging, graceful shutdown `SIGTERM`/`SIGINT`, kompilasi server JS (`dist-server/`), penghapusan mode `'local'` fallback pada `useOpsStore`, React `ErrorBoundary`, dan dukungan multi-operator RBAC.
