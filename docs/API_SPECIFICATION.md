# API SPECIFICATION — KITA SIAP BANTU

**Base URL:** Same-origin Express 4 server (`PORT`, default `3000`)  
**Format Body:** `application/json` (limit `3mb`; JSON invalid mengembalikan `400` dengan `requestId`)  
**Header Korelasi:** Semua respons menyertakan `X-Request-Id`.

---

## 1. Health & Readiness Endpoints

| Method | Path | Auth | Deskripsi & Respons |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | Publik | Liveness probe ringan (`200 { ok: true, engine: 'sqlite-adis', timestamp }`). |
| `GET` | `/api/ready` | Publik | Readiness probe (`200` bila `SELECT 1` SQLite sukses dan `dataDir` writable; `503` jika gagal). |

---

## 2. Public Portal Namespace (`/api/public/*`)

| Method | Path | Rate Limit | Deskripsi |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/public/services` | — | Mengembalikan daftar layanan aktif dengan `showOnPublic = true` beserta paket & biaya kondisi. |
| `GET` | `/api/public/availability?date=YYYY-MM-DD` | — | Mengembalikan ketersediaan slot `STANDARD_BOOKING_SLOTS` per jam berdasarkan jumlah teknisi aktif dan order non-uji/non-batal (`activeTechniciansCount`, `slots[]`). |
| `POST` | `/api/public/orders` | 10 req/menit | Membuat pesanan publik. Field di-whitelist ketat (`isTest` selalu `false`, harga & status dihitung server). Validasi tanggal WIB (`0..180` hari), slot jam resmi, dan kapasitas teknisi atomik (`409` bila penuh/tanpa teknisi). Mendukung `idempotencyKey` (scoped `public_portal:<key>`). |
| `POST` | `/api/public/track` | 5 req/menit | Melacak status order menggunakan `trackingCode` + `phoneLast4`. Mengembalikan nama termasking & progres foto tanpa membocorkan apakah kode ada jika gagal (`404` generik). |

---

## 3. External Webhook Namespace (`/api/webhooks/*`)

| Method | Path | Auth & Rate Limit | Deskripsi |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/webhooks/leads` | Header `x-ksb-webhook-secret` (`timingSafeEqual`), 30 req/menit | Menerima lead dari otomasi WA/n8n/website. Selalu memaksa `isTest = false`. Mendukung `idempotencyKey` (scoped `webhook:<key>`): payload identik -> `200 { duplicate: true }`, payload berbeda pada key sama -> `409`. |

---

## 4. Technician Portal Namespace (`/api/tech/*`)

Seluruh endpoint wajib menyertakan `Authorization: Bearer <token>` atau `X-Tech-Token` (parameter URL `?token=` ditolak dengan `400`). Payload respons **tidak pernah** memuat data finansial.

| Method | Path | Rate Limit | Deskripsi |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/tech/task` | — | Membaca detail tugas order yang terikat pada token. |
| `POST` | `/api/tech/task` | 40 req/menit | Memperbarui `status` (`Dijadwalkan`, `Dikerjakan`, `Selesai`), `fieldReportNotes`, `beforePhotos`, dan `afterPhotos` (magic-byte verified). Mengantrekan sinkronisasi Google Sheets mirror hanya bila `is_test === 0`. |
| `GET` | `/api/tech/orders/:orderId` | — | Membaca tugas dengan verifikasi tambahan `orderId === verified.orderId` (`403` jika tidak cocok). |
| `PATCH` / `POST` | `/api/tech/orders/:orderId` | 40 req/menit | Alias pembaruan tugas dengan validasi `orderId` & state machine yang sama. |

---

## 5. Admin Namespace (`/api/admin/*`)

Endpoint publik pra-sesi:
- `GET /api/admin/auth/status` -> `{ authenticated, needsSetup, requiresBootstrapToken }`
- `POST /api/admin/auth/setup` -> Inisialisasi passcode pertama kali (min. 8 karakter; wajib header `x-ksb-bootstrap-token` di produksi; lockout 5 gagal/15m).
- `POST /api/admin/auth/login` -> Login passcode & terbit cookie sesi `HttpOnly` (lockout 5 gagal/15m).

Seluruh rute di bawah ini wajib memiliki cookie `ksb_admin_session` valid **dan** lolos validasi CSRF same-origin (`X-Requested-With: KSB-CRM` + cek `Origin`/`Referer`):

| Kategori | Endpoints |
| :--- | :--- |
| **Autentikasi & Pengaturan** | `POST /auth/logout`, `POST /auth/change-password` (min. 8 karakter, anti-reuse, lockout 5 gagal/15m), `GET /settings`, `PUT /settings`, `GET /events` (SSE), `GET /bootstrap` |
| **Order & Token Teknisi** | `GET /orders`, `POST /orders`, `PATCH /orders/:id/status`, `PATCH /orders/:id/payment`, `DELETE /orders/:id`, `DELETE /orders/test-orders`, `POST /orders/:id/rotate-tech-token`, `POST /orders/:id/revoke-tech-token` |
| **Teknisi & Master Tarif** | `POST /technicians`, `PATCH /technicians/:id/active`, `DELETE /technicians/:id`, `POST /tariffs`, `PUT /tariffs/:categoryId`, `PATCH /tariffs/:categoryId/archive`, `POST /tariffs/reset` |
| **Integrasi & Google Sheets** | `GET /integrations/status`, `POST /integrations/test-webhook` (menandai `isTest: true`), `GET /sheets-mirror/status`, `POST /sheets-mirror/resync`, `POST /sheets-mirror/retry-failed`, `POST /sheets/import-orders` (non-destructive merge) |
| **Backup, Reset & ADIS** | `GET /backups` (memuat `encryptionEnabled`), `GET /backup/export` (`?encrypted=1` untuk `.json.enc`; tanpa `techPortalToken`), `POST /backup/run`, `POST /backup/import` (JSON / `.json.enc` + pre-restore SQLite snapshot), `POST /reset-sample`, `GET /adis/report` |
