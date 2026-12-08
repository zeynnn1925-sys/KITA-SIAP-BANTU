# SECURITY ARCHITECTURE — KITA SIAP BANTU

**Versi Dokumen:** Phase 2B (2026-12-05)  
**Stack:** React 19 + TypeScript + Express 4 + SQLite (`node:sqlite`, WAL mode)

---

## 1. Isolasi Tiga Portal & Bundle Terpisah

Aplikasi memisahkan antarmuka dan bundle Vite menjadi tiga entry point independen sehingga kode admin maupun token internal tidak pernah dimuat di halaman pelanggan atau teknisi:
- **Admin CRM (`admin.html`)** — rute `/`, `/admin`, `/admin/*`: dilindungi sesi admin berbasis cookie `HttpOnly` + CSP `frame-ancestors 'none'` dan `X-Frame-Options: DENY`.
- **Portal Publik (`index.html`)** — rute `/layanan`, `/bio`, `/pesan`, `/lacak`: hanya memanggil API `/api/public/*` yang tidak memerlukan autentikasi admin; rute `/pesan` mendukung `frame-ancestors` terkonfigurasi untuk embedding di website resmi perusahaan.
- **Portal Teknisi (`tech.html`)** — rute `/t/:token`: hanya membaca & memperbarui 1 tugas spesifik lewat `Authorization: Bearer` (atau `X-Tech-Token`), tanpa informasi finansial (`totalPrice`, `operationalCost`, `technicianFee`).

Di mode produksi (`NODE_ENV=production`), akses langsung ke `/admin.html`, `/index.html`, dan `/tech.html` diblokir (`404`) agar seluruh permintaan HTML wajib melewati middleware header keamanan & CSP per rute.

---

## 2. Autentikasi & Proteksi Sesi

### Admin Session
- **Hashing Passcode:** `scryptSync` + salt acak 16-byte + perbandingan `crypto.timingSafeEqual` (baik untuk passcode database maupun `KSB_ADMIN_PASSCODE` environment).
- **Bootstrap Pertama Kali (`SEC-02`):** Produksi menolak setup anonim dan mewajibkan `KSB_ADMIN_BOOTSTRAP_TOKEN` (min. 16 karakter) secara satu kali pakai (`BEGIN IMMEDIATE`) apabila admin belum terinisialisasi.
- **Kebijakan Passcode (`SEC-06`):** Panjang minimum **8 karakter**, melarang penggunaan ulang passcode aktif saat ganti password, dan mewajibkan login ulang/rotasi token sesi setelah perubahan.
- **Cookie Security (`SEC-04`):** `HttpOnly`, `Path=/`, dan di produksi HTTPS selalu **`Secure; SameSite=Strict`** (tidak dapat di-downgrade oleh header `Sec-Fetch-Site` maupun `X-KSB-Embedded` dari klien). Non-produksi HTTPS memakai `SameSite=None; Secure; Partitioned` agar preview iframe berfungsi.
- **Startup Fail-Fast:** Server produksi menolak boot bila `KSB_SESSION_SECRET` < 32 karakter atau belum ada mekanisme passcode/bootstrap yang aman.

### Technician Token (`SEC-03`, `DB-02`)
- **Enkripsi & Hashing:** Token acak 32-byte disimpan sebagai hash `SHA-256` di SQLite (`technician_tokens.token_hash`) dan ciphertext AES-256-GCM terenkripsi memakai kunci turunan `KSB_SESSION_SECRET` (tidak lagi disimpan di tabel `app_settings`).
- **Tanpa Auto-Mint pada GET:** Endpoint `GET /api/admin/bootstrap`, `GET /api/admin/orders`, dan ekspor backup tidak pernah menerbitkan atau memulihkan token yang sudah dicabut.
- **Transport:** Endpoint `/api/tech/*` menolak query string `?token=` (`400`) dan hanya menerima header `Authorization: Bearer` atau `X-Tech-Token`.

---

## 3. Proteksi CSRF, Rate Limiting & HTTP Security Headers

- **CSRF Defense-in-Depth:** Mutasi `/api/admin/*` wajib memiliki sesi cookie valid **dan** lolos `isSameOriginMutationAllowed()` (memeriksa kecocokan `Origin`/`Referer` terhadap `Host`/`X-Forwarded-Host` serta header khusus `X-Requested-With: KSB-CRM`).
- **Rate Limiting & Lockout (`SEC-01`):**
  - Menggunakan `req.ip` berbasis konfigurasi `KSB_TRUST_PROXY` (mengabaikan header `X-Forwarded-For` mentah di luar proxy tepercaya).
  - Bucket `SlidingWindowRateLimiter` & `AuthLockoutLimiter` memiliki TTL `prune()` dan batas kapasitas `maxEntries` (10.000) dengan eviksi LRU serta prioritas mempertahankan bucket lockout aktif.
  - Endpoint terlindungi: `login` (5/min, lockout 15m), `setup` (5/min, lockout 15m), `change-password` (5/min, lockout 15m), `public/track` (5/min), `public/orders` (10/min), `webhooks/leads` (30/min), `tech/task` (40/min).
- **HTTP Headers Global:** `X-Powered-By` dinonaktifkan; `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, `Strict-Transport-Security` (HTTPS produksi), serta `Cache-Control: no-store` untuk `/api/admin/*` dan `/api/tech/*`.

---

## 4. Keamanan Input, Integrasi, Basis Data & Backup

- **Strict Field Whitelisting (`SEC-05`):** Jalur publik & webhook mengabaikan `status`, harga, `technicianId`, serta memaksa `isTest = false`.
- **Formula Injection Defense (`SEC-07`):** Sel teks yang dimulai karakter berbahaya (`=`, `+`, `-`, `@`, `\t`, `\r`, atau spasi diikuti karakter tersebut) diawali `'` sebelum ditulis ke Google Sheets (`valueInputOption=RAW`) atau diekspor ke CSV.
- **Minimal OAuth Scopes (`SEC-08`):** Klien Google Sheets hanya meminta `openid`, `email`, `profile`, `drive.metadata.readonly` (daftar metadata spreadsheet via `files.list` tanpa baca isi file Drive lain), dan `spreadsheets`.
- **Immutability Audit Log (`DB-03`):** Migrasi `008` memasang trigger SQLite `trg_audit_events_prevent_update` (`BEFORE UPDATE`) dan `trg_audit_events_prevent_delete` (`BEFORE DELETE`) sehingga `audit_events` bersifat *append-only* di level database engine.
- **Konsistensi Aritmetika & Pembayaran (`DB-04`):** Migrasi `008` memasang trigger `BEFORE INSERT` dan `BEFORE UPDATE` (`WHEN NEW.is_test = 0`) yang memaksa `total_price = MAX(0, base_price + condition_cost - discount)`, kesesuaian `paid_amount` untuk `Lunas`/`Belum Bayar`/`DP`, serta larangan status `Dibatalkan` memiliki `paid_amount > 0` atau non-`Belum Bayar`.
- **Enkripsi Cadangan Lokal (`SEC-10`):** Saat `KSB_BACKUP_ENCRYPTION_KEY` (>= 16 karakter) terpasang, `runDailyBackupIfNeeded` menulis file `.json.enc` terenkripsi **AES-256-GCM** (`0o600`) di dalam folder `backups` (`0o700`).
- **Structured Logging & Redaction:** `server/security/logger.ts` melampirkan `X-Request-Id` dan meredaksi rekursif key sensitif (`passcode`, `password`, `token`, `secret`, `authorization`, `cookie`, `private_key`, `service_account`, `credential`), serta menyembunyikan stack/detail internal pada respons `500` di produksi.
