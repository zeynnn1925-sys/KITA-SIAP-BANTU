# SECURITY AUDIT REPORT — KITA SIAP BANTU

**Tanggal Audit:** 2026-12-04  
**Scope Audit:** Bagian C — Autentikasi Admin, Manajemen Sesi, Password Hashing, Konfigurasi Cookie, CSRF, XSS, SQL Injection, Rate Limiting, Validasi Input, Otorisasi, Token Teknisi, Public Tracking, Upload File, Header HTTP, dan Secret Management  
**Repository:** `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`  
**Catatan Kepatuhan:** Seluruh isi secrets, kredensial, password, token, dan kunci kriptografi tidak dicantumkan dalam laporan ini.

---

## 1. Ringkasan Eksekutif Keamanan

Aplikasi sudah mengimplementasikan beberapa lapisan kontrol positif: hashing passcode admin dengan `crypto.scryptSync` + `timingSafeEqual`, cookie sesi `HttpOnly`, query SQL berparameter (`?`), verifikasi magic-bytes untuk upload gambar JPEG/PNG/WebP, enkripsi AES-256-GCM pada token teknisi, serta header `frame-ancestors 'none'` pada rute admin.

Namun, sesuai prinsip audit keamanan (*satu mekanisme pengaman tidak berarti seluruh fitur aman*), ditemukan **kelemahan kritis** yang secara efektif melumpuhkan proteksi tersebut: pemalsuan header `X-Forwarded-For` menembus seluruh rate limiter dan lockout brute-force; setup awal admin terbuka untuk diambil alih secara anonim bila env passcode kosong; pencabutan token teknisi otomatis ter-bypass oleh endpoint `GET` yang langsung menerbitkan token baru; serta kerentanan formula injection, cookie downgrade, dan tidak adanya proteksi brute-force pada ganti passcode.

---

## 2. Matriks Permukaan Serangan (Attack Surface)

| Permukaan | Mekanisme Proteksi Saat Ini | Celah Utama yang Ditemukan |
| :--- | :--- | :--- |
| Login & Setup Admin (`/api/admin/auth/*`) | `scryptSync`, lockout 5x/15 mnt | `X-Forwarded-For` spoof bypass (`SEC-01`); first-boot takeover (`SEC-02`); `change-password` tanpa rate limit (`SEC-06`) |
| Sesi & Cookie (`ksb_admin_session`) | `HttpOnly`, SHA-256 token di DB | Downgrade `SameSite=None` via header `x-ksb-embedded`/`sec-fetch-site` (`SEC-04`) |
| Portal Teknisi (`/t/:token`, `/api/tech/*`) | Token AES-256-GCM + expiry | Revoke langsung ter-mint ulang saat `GET` (`SEC-03`); kunci AES di DB yang sama (`SEC-03`); token di query `?token=` |
| Portal Publik (`/api/public/*`) | Rate limit IP & 4 digit WA suffix | Bypass rate limit via XFF (`SEC-01`); injeksi `isTest`/`idempotencyKey` (`SEC-05`) |
| Ekspor & Integrasi Sheets | `escapeCsvCell` / Sheets API | CSV/Sheets Formula Injection (`SEC-07`); scope Google Drive berlebih & query escape lemah (`SEC-08`) |

---

## 3. Daftar Temuan Audit Keamanan

### `SEC-01`: Pemalsuan `X-Forwarded-For` Menembus Seluruh Rate Limiter dan Lockout Brute-Force + Potensi OOM DoS
- **ID temuan:** `SEC-01`
- **Lokasi file:** `server.ts:79,104-109,142-148,510-516,787-835`
- **Deskripsi masalah:** Meskipun Express dikonfigurasi dengan `app.set('trust proxy', 1)` (`server.ts:79`), fungsi `getClientIp(req)` (`server.ts:142-148`) membaca langsung `req.headers['x-forwarded-for']` elemen pertama alih-alih `req.ip` yang divalidasi oleh Express proxy chain. Penyerang dapat mengirim header `X-Forwarded-For: <random-ip>` pada setiap request untuk menembus seluruh pembatasan: lockout 5x login/setup admin, batas 5/menit `/api/public/track` (memungkinkan brute-force 4 digit terakhir nomor WhatsApp), `/api/public/orders`, `/api/tech/*`, dan `/api/webhooks/leads`. Selain itu, 6 struktur `Map` in-memory (`server.ts:104-109`) tidak pernah membersihkan key IP usang secara global sehingga rentan membengkak hingga Out-Of-Memory (OOM) jika diserang rotasi IP.
- **Tingkat risiko:** `Critical`
- **Dampak bisnis:** Penyerang dapat melakukan brute-force tanpa batas terhadap passcode admin maupun 4 digit terakhir telepon pelanggan pada fitur lacak order (membocorkan data order & alamat pelanggan), serta melumpuhkan server melalui memory exhaustion.
- **Rekomendasi perbaikan:** Gunakan `req.ip` (dengan `trust proxy` disetel akurat sesuai topologi load balancer/Cloud Run) dan jangan membaca header `X-Forwarded-For` mentah secara manual. Tambahkan mekanisme TTL eviction/max-entries pada bucket rate limiter atau pindahkan ke store terpusat (Redis/Cloud Armor) untuk deployment multi-instance.
- **Test case yang diperlukan:**
  1. Kirim 10 request login gagal beruntun dengan variasi header `X-Forwarded-For` palsu dari koneksi langsung yang sama — pastikan lockout HTTP 429 tetap aktif pada percobaan ke-6.
  2. Uji simulasi 100.000 IP unik terhadap rate limiter — pastikan konsumsi memori tetap terikat oleh batas maksimum entri/TTL.

---

### `SEC-02`: Pengambilan Alih Akun Admin Saat First-Boot (`setup`) dan Kelemahan Penanganan Passcode Env
- **ID temuan:** `SEC-02`
- **Lokasi file:** `server.ts:786-811`, `server/auth.ts:96-109,166-217,234-242`
- **Deskripsi masalah:** Jika sistem dijalankan tanpa `KSB_ADMIN_PASSCODE` di environment dan database belum memiliki hash passcode admin, endpoint publik `POST /api/admin/auth/setup` mengizinkan siapapun pengunjung internet pertama yang membuka `/admin` untuk mengklaim dan menetapkan passcode admin permanen. Sebaliknya, bila `KSB_ADMIN_PASSCODE` disetel di env, verifikasi dilakukan dengan single-round `SHA-256` (`server/auth.ts:96-100`) tanpa salt/key-stretching (`scrypt`) dan bersifat satu akun bersama (`actor = 'admin'`).
- **Tingkat risiko:** `Critical`
- **Dampak bisnis:** Pada deployment baru atau reset volume yang lupa mengisi env var, pihak luar dapat mengambil alih kontrol penuh CRM, data pelanggan, tarif, dan seluruh order sebelum pemilik bisnis sempat login.
- **Rekomendasi perbaikan:** Di `NODE_ENV=production`, tolak booting server (fail-fast) atau nonaktifkan endpoint `/auth/setup` publik kecuali disertai one-time bootstrap token yang dibuat via CLI/env server-side. Terapkan hash `scrypt` untuk seluruh mekanisme kredensial dan rancang dukungan multi-operator (RBAC) dengan akun individual.
- **Test case yang diperlukan:**
  1. Boot aplikasi dengan `NODE_ENV=production` tanpa `KSB_ADMIN_PASSCODE` maupun bootstrap token — pastikan `POST /api/admin/auth/setup` mengembalikan 403/disabled atau proses startup gagal dengan pesan konfigurasi jelas.
  2. Uji timing & hashing `KSB_ADMIN_PASSCODE` menggunakan `scryptSync` + `timingSafeEqual`.

---

### `SEC-03`: Pencabutan Token Teknisi Batal Otomatis oleh `GET` Auto-Minting & Kunci Enkripsi Satu DB dengan Ciphertext
- **ID temuan:** `SEC-03`
- **Lokasi file:** `server/auth.ts:33-48,335-386`, `server/db/repository.ts:688-691`, `server.ts:347-349,1035-1046`, `src/store/useOpsStore.ts:406`
- **Deskripsi masalah:**
  1. Saat admin memanggil `POST /api/admin/orders/:id/revoke-tech-token` (`server.ts:1035`), token di database ditandai `revoked_at`, lalu server mem-broadcast event SSE `'tech_token_revoked'`. Dashboard admin yang terbuka langsung merespons SSE dengan memanggil `GET /api/admin/bootstrap` (`useOpsStore.ts:406`), yang memanggil `getAllOrders()` → `ensureTechTokenForOrder()` (`repository.ts:690`). Karena seluruh token order tersebut berstatus revoked, fungsi tersebut **langsung menerbitkan token baru yang aktif secara diam-diam** (`auth.ts:358-385`)!
  2. Jika env `KSB_SESSION_SECRET` tidak diisi (variabel ini juga tidak tercantum di `.env.example`), `getTechCipherKey()` (`auth.ts:38-47`) membangkitkan dan menyimpan kunci enkripsi AES-256-GCM ke tabel `app_settings` pada **database SQLite yang sama** dengan ciphertext `technician_tokens.token_enc`.
  3. `extractTechToken` (`server.ts:347-349`) menerima token melalui query string `?token=...` yang berisiko tercatat pada access log proxy/CDN dan header `Referer`.
  4. Seluruh token aktif plaintext ikut dikirim dalam payload `GET /api/admin/bootstrap` dan ekspor backup JSON klien (`src/utils/format.ts:558`).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Admin gagal mencabut akses teknisi bermasalah atau perangkat yang hilang karena sistem langsung mencetak token aktif pengganti, serta kebocoran satu salinan file SQLite otomatis membongkar seluruh kunci dan token teknisi aktif.
- **Rekomendasi perbaikan:** Hentikan auto-minting token di dalam fungsi baca `getAllOrders()`; pencetakan token hanya boleh terjadi secara eksplisit saat penugasan teknisi atau endpoint rotate. Wajibkan `KSB_SESSION_SECRET` dari secret manager di produksi (jangan simpan master key di DB). Hapus dukungan query parameter `?token=` di endpoint API dan hapus `techPortalToken` dari ekspor JSON klien.
- **Test case yang diperlukan:**
  1. Buka dua tab admin; lakukan `POST /api/admin/orders/:id/revoke-tech-token`; verifikasi tidak ada baris aktif baru muncul di `technician_tokens` setelah SSE bootstrap terpicu dan link teknisi lama mengembalikan 401/403.
  2. Pastikan `GET /api/tech/task?token=...` ditolak dan hanya header/path token aman yang diterima.

---

### `SEC-04`: Downgrade Cookie `SameSite=None` via Header yang Bisa Dipalsukan & Celah Header Keamanan HTTP
- **ID temuan:** `SEC-04`
- **Lokasi file:** `server.ts:112-140,233-260,270-305,1443`
- **Deskripsi masalah:**
  1. `buildAdminCookieFlags` (`server.ts:235-241`) menurunkan proteksi cookie admin dari `SameSite=Lax` menjadi `SameSite=None; Secure; Partitioned` apabila klien mengirim header `x-ksb-embedded: 1` atau `sec-fetch-site: cross-site`, bahkan di `IS_PROD=true` meskipun `/admin` sendiri melarang framing (`frame-ancestors 'none'`).
  2. `isSameOriginMutationAllowed` (`server.ts:304`) mengizinkan mutasi ketika header `Origin` tidak ada selama `hasCustomHeader` terpenuhi, dan tidak menggunakan CSRF token kriptografis.
  3. Tidak ada header keamanan global standar (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy`), serta tidak ada direktif `script-src`, `object-src`, `base-uri` pada CSP.
  4. Di mode produksi, `app.use(express.static(distDir, { index: false }))` (`server.ts:1443`) melayani `/admin.html` secara langsung tanpa melewati matcher `pathOnly === '/admin'` pada middleware CSP (`server.ts:115`).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Memperlemah pertahanan terhadap CSRF lintas situs dan clickjacking pada rute admin HTML statis, serta meningkatkan dampak apabila terjadi kerentanan injeksi konten atau MIME sniffing.
- **Rekomendasi perbaikan:** Di produksi (`IS_PROD=true`), kunci cookie admin pada `HttpOnly; Secure; SameSite=Strict` (atau `Lax`) tanpa mengizinkan downgrade berbasis header request. Terapkan middleware security headers terpadu (termasuk `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `HSTS`, dan CSP ketat termasuk untuk file HTML langsung atau blokir akses langsung `*.html`).
- **Test case yang diperlukan:**
  1. Kirim request login dengan header `x-ksb-embedded: 1` di `NODE_ENV=production` — pastikan `Set-Cookie` tetap memakai `SameSite=Strict`/`Lax`, bukan `SameSite=None`.
  2. Verifikasi seluruh endpoint HTML dan API mengembalikan `X-Content-Type-Options: nosniff` dan `GET /admin.html` memiliki `frame-ancestors 'none'` atau mengembalikan 404.

---

### `SEC-05`: Endpoint Booking Publik Tanpa Validasi Ketat Memungkinkan Injeksi `isTest` dan Manipulasi `idempotencyKey`
- **ID temuan:** `SEC-05`
- **Lokasi file:** `server.ts:468-493`, `server/db/repository.ts:753-812`
- **Deskripsi masalah:** `POST /api/public/orders` meneruskan `req.body` langsung ke `createPublicOrderTx` tanpa schema whitelist di layer route. Di dalam `createOrder` (`repository.ts:803-807`), meskipun cabang `!isAdmin` memaksa beberapa field sistem, `payload.isTest` tetap dibaca dari input pengguna (`const isTest = isAdmin ? Boolean(...) : Boolean(payload.isTest)`), dan `publicPayload.idempotencyKey` diterima tanpa di-scope per klien/prefix.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Pengguna anonim dapat membuat pesanan `is_test = 1` yang menyumbat kuota jadwal (karena query ketersediaan slot tidak memfilter `is_test`) atau menguji tebakan `idempotencyKey` untuk memicu respons order duplikat.
- **Rekomendasi perbaikan:** Terapkan validasi skema eksplisit (mis. Zod) di route handler `/api/public/orders` dengan `.strict()`/whitelist field publik saja; paksa `isTest = false` untuk seluruh endpoint publik dan webhook kecuali ada izin admin terautentikasi; hash/scope `idempotencyKey` terhadap konteks sumber dan payload hash agar collision tidak membocorkan data order lain.
- **Test case yang diperlukan:**
  1. Kirim `POST /api/public/orders` dengan `{ ..., isTest: true, status: 'Selesai', totalPrice: 1 }` — pastikan order tersimpan dengan `is_test = 0`, status `'Baru Masuk'`, dan harga dihitung 100% dari tarif server.
  2. Kirim dua payload berbeda memakai `idempotencyKey` yang sama — pastikan sistem menolak konflik dengan HTTP 409 alih-alih mengembalikan order pihak lain.

---

### `SEC-06`: Endpoint `/api/admin/auth/change-password` Tanpa Rate Limit dan Kebijakan Passcode Terlalu Lemah
- **ID temuan:** `SEC-06`
- **Lokasi file:** `server.ts:852-867`, `server/auth.ts:174,284-287`
- **Deskripsi masalah:** Route `POST /api/admin/auth/change-password` memeriksa `currentPasscode` tanpa pembatasan percobaan/lockout sama sekali, sehingga sesi yang sempat terbuka sementara (misal perangkat tertinggal tidak terkunci) memungkinkan brute-force passcode saat ini secara cepat. Selain itu, validasi panjang minimum passcode hanya 6 karakter tanpa kewajiban kompleksitas atau daftar kata terlarang.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Pengambilalihan akun admin permanen jika sesi browser tertinggal terbuka, atau passcode mudah ditebak melalui serangan kamus.
- **Rekomendasi perbaikan:** Terapkan rate limit + lockout pada `/api/admin/auth/change-password` (setara login, plus pencabutan seluruh sesi lain setelah berhasil), naikkan panjang minimum passcode/password produksi (mis. minimal 10–12 karakter dengan pemeriksaan kompleksitas dasar).
- **Test case yang diperlukan:**
  1. Kirim 6 percobaan `change-password` dengan `currentPasscode` salah pada sesi aktif — pastikan percobaan ke-6 diblokir HTTP 429.
  2. Uji penolakan passcode `<10` karakter pada setup/change-password.

---

### `SEC-07`: Kerentanan Formula Injection (CWE-1236) pada Ekspor CSV dan Google Sheets Browser Sync
- **ID temuan:** `SEC-07`
- **Lokasi file:** `src/utils/format.ts:455-461`, `src/lib/googleSheetsApi.ts:364`
- **Deskripsi masalah:** Fungsi `escapeCsvCell` hanya membungkus kutip ganda tanpa menetralkan karakter awal berbahaya (`=`, `+`, `-`, `@`, `\t`, `\r`). Di sisi Google Sheets klien, `syncKsbDataToSpreadsheet` (`googleSheetsApi.ts:364`) menggunakan `valueInputOption: 'USER_ENTERED'`, berbeda dengan backend mirror (`googleSheetsMirror.ts:323`) yang memakai `'RAW'`. Data input pelanggan publik (seperti `customerName`, `address`, atau `notes` yang diawali `=HYPERLINK(...)` atau `=IMPORTXML(...)`) dapat dieksekusi sebagai formula spreadsheet.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Staf admin yang membuka file ekspor CSV di Excel/LibreOffice atau membuka Google Sheet berisiko mengalami kebocoran data internal sheet atau eksekusi payload berbahaya di perangkat kerja.
- **Rekomendasi perbaikan:** Sanitasi nilai sel CSV maupun Sheet terhadap awalan `=`, `+`, `-`, `@`, `\t`, `\r` (prefix `'`) pada seluruh generator ekspor dan ubah `valueInputOption` di `src/lib/googleSheetsApi.ts` menjadi `'RAW'` (disertai sanitasi defensif).
- **Test case yang diperlukan:**
  1. Buat order publik dengan `customerName = "=CMD|'/C calc'!A0"` dan `notes = "+1+1"`.
  2. Ekspor CSV dan sinkronkan ke Google Sheets — pastikan string tidak dimulai karakter formula aktif dan Sheet menampilkannya sebagai teks literal (`RAW`).

---

### `SEC-08`: Scope OAuth Google Terlalu Luas (`drive` Penuh) dan Escaping Query Pencarian Drive Tidak Lengkap
- **ID temuan:** `SEC-08`
- **Lokasi file:** `src/lib/googleAuth.ts:11-17`, `src/lib/googleSheetsApi.ts:72-79`
- **Deskripsi masalah:** `SCOPES` di `googleAuth.ts` meminta `https://www.googleapis.com/auth/drive` (akses penuh baca/tulis/hapus seluruh Google Drive pengguna) secara bersamaan dengan `drive.file`, `drive.readonly`, `spreadsheets`, dan `spreadsheets.readonly`. Di `listDriveSpreadsheets` (`googleSheetsApi.ts:74`), query filter `q` hanya meng-escape tanda kutip tunggal `'` tanpa meng-escape backslash `\`, memungkinkan breakout string query Drive API.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Pelanggaran prinsip *least privilege* yang menyulitkan verifikasi Google OAuth publik (restricted scope audit) dan berisiko terhadap seluruh file pribadi/perusahaan di Google Drive admin jika token browser disalahgunakan.
- **Rekomendasi perbaikan:** Pangkas OAuth scope ke kebutuhan minimal (`drive.file` dan `spreadsheets` sesuai alur picker/create sheet atau pisahkan baca/tulis), dan lakukan escaping backslash (`\\`) sebelum escaping `'` pada parameter pencarian Drive API.
- **Test case yang diperlukan:**
  1. Uji pencarian file Drive dengan input `test\' OR name != ''` — pastikan hasil pencarian tetap terkurung di literal nama file tanpa error sintaks maupun bypass filter.
  2. Uji alur login OAuth, buat spreadsheet baru, dan sync dengan scope minimal.

---

### `SEC-09`: Kerentanan Dependensi Transitif (`bun audit`: 4 High, 1 Low)
- **ID temuan:** `SEC-09`
- **Lokasi file:** `package.json:20`, `bun.lock`
- **Deskripsi masalah:** Hasil `bun audit` menunjukkan **5 kerentanan** pada dependensi transitif di bawah `firebase@13.4.0`:
  - `@grpc/grpc-js@1.9.16`: 1 `high` (`GHSA-m9gg-hp2v-232j`), 1 `low` (`GHSA-f596-whhp-79r4`)
  - `websocket-driver@0.8.0`: 3 `high` (`GHSA-7487-9gcw-9w8w`, `GHSA-v674-7268-hvqh`, `GHSA-j7r2-xppq-m353`)
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Meskipun tidak dipanggil langsung di runtime saat ini, keberadaan dependensi rentan memicu kegagalan compliance/security scanning CI dan berisiko aktif bila developer di masa depan mengimpor modul terkait.
- **Rekomendasi perbaikan:** Hapus paket `firebase` yang tidak terpakai (lihat `SYS-01`) atau perbarui versi paket ke rilis bebas kerentanan, serta pasang `npm audit` / dependency check di CI.
- **Test case yang diperlukan:**
  1. Jalankan `bun audit` / `npm audit --audit-level=high` dan pastikan 0 kerentanan tingkat High/Critical.

---

### `SEC-10`: Backup Otomatis di Disk dan Ekspor Klien Berisi PII & Token Tanpa Enkripsi
- **ID temuan:** `SEC-10`
- **Lokasi file:** `server/db/backup.ts:60-61`, `src/utils/format.ts:548-561`
- **Deskripsi masalah:** Backup harian server (`ksb-auto-backup-YYYY-MM-DD.json`) ditulis dalam JSON plaintext di filesystem (`fs.writeFileSync` dengan umask default) berisi nama lengkap pelanggan, nomor WhatsApp, alamat lengkap, dan foto base64. Sementara itu, `exportBackupJSON` di sisi klien juga menyertakan properti `techPortalToken` jika ada di state.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Kebocoran akses filesystem, container volume, atau file backup unduhan di laptop admin langsung mengekspos seluruh data pribadi pelanggan (risiko kepatuhan perlindungan data pribadi / UU PDP) beserta token akses portal teknisi.
- **Rekomendasi perbaikan:** Enkripsi arsip backup server sebelum disimpan/diunggah ke storage eksternal, setel permission file terbatas (`0o600`), dan hapus `techPortalToken` dari serializer ekspor backup di frontend maupun endpoint ekspor JSON standar bila tidak diperlukan untuk pemulihan.
- **Test case yang diperlukan:**
  1. Periksa output JSON ekspor klien dan server — pastikan tidak memuat `techPortalToken` aktif maupun kredensial sistem.
  2. Verifikasi mekanisme enkripsi/dekripsi backup sebelum deployment produksi.

---

### `SEC-11`: Limit Payload 3 MB Tidak Selaras dengan Kapasitas Upload Foto Base64 pada Order/Restore
- **ID temuan:** `SEC-11`
- **Lokasi file:** `server.ts:80`, `server/db/repository.ts:81-166`, `src/components/TechnicianPortalView.tsx:24-66`
- **Deskripsi masalah:** Meskipun backend memvalidasi magic bytes JPEG/PNG/WebP per foto (`repository.ts:94-122`), satu order mengizinkan 4 foto *before* + 4 foto *after* (total 8 foto hingga ~500 KB karakter base64 per foto = ~4 MB). Ketika teknisi mengunggah 8 foto sekaligus atau admin memulihkan backup berisi foto, request melampaui limit `express.json({ limit: '3mb' })` dan gagal dengan HTTP 413.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Teknisi di lapangan gagal mengunggah dokumentasi pekerjaan lengkap dan proses restore backup gagal total saat data sudah memiliki foto lapangan.
- **Rekomendasi perbaikan:** Migrasikan penyimpanan foto dari base64 inline di JSON/SQLite ke endpoint upload multipart (`multipart/form-data`) terpisah dengan penyimpanan Object Storage (GCS/S3) yang menyimpan URL/object-key aman di database dan membatasi ukuran file per unggahan secara deterministik.
- **Test case yang diperlukan:**
  1. Unggah 4 foto before + 4 foto after pada skenario maksimal ukuran yang diizinkan — pastikan sukses tersimpan tanpa HTTP 413.
  2. Unggah file palsu (mis. SVG/HTML ber-ekstensi `.jpg` atau payload non-gambar) — pastikan backend menolak berdasarkan validasi magic bytes.
