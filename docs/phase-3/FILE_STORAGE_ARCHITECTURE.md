# FILE STORAGE ARCHITECTURE
## KITA SIAP BANTU — `SEC-11` / `GAP-09` Object Storage Evolution

**Implementasi:** `/server/storage/storageProvider.ts`, tabel metadata `order_media` (Migration `010` di `/server/db/migrations/phase3SqliteMigrations.ts` dan target DDL di `/server/db/migrations/postgresTargetSchema.ts`).  
**Status:**
- `LocalStorageProvider` + `validateMediaUpload()` + `order_media` metadata + orphan cleanup: **`VERIFIED`** (teruji otomatis di Vitest tanpa menyentuh `/app/applet/3000/`).
- `GoogleCloudStorageProvider` (koneksi bucket GCS nyata): **`BLOCKED`** (bucket & kredensial GCS belum tersedia di workspace).
- Migrasi runtime UI teknisi/admin agar beralih penuh dari `before_photos_json` Base64 ke endpoint upload biner: **`DEFERRED`** (dirancang untuk Phase 4 setelah bucket GCS siap).

---

## 1. Audit Kondisi Saat Ini (Base64 di SQLite)

Pada sistem aktif saat ini (`server/db/repository.ts` baris 115–200 dan `src/components/TechnicianPortalView.tsx` baris 123–175):
1. Portal teknisi mengompresi foto lalu mengirim data URL Base64 melalui `PATCH /api/tech/orders/:orderId` (batas JSON Express `3mb`).
2. `sanitizeIncomingPhotos()` memeriksa regex `^data:image/(jpeg|png|webp);base64,...`, membatasi 4 foto per bucket (`before`/`after`), maks `350KB` biner per foto, dan memeriksa magic bytes JPEG/PNG/WebP.
3. Namun, Base64 tetap disimpan langsung di kolom `service_orders.before_photos_json` dan `service_orders.after_photos_json`.
4. **Dampak jangka panjang:** Ukuran database membengkak ~33% lebih besar dari biner asli, setiap `SELECT * FROM service_orders` dan backup `.json`/`.json.enc` membawa seluruh blob foto, dan tidak cocok untuk arsitektur Cloud Run stateless + Cloud SQL.

---

## 2. Desain Abstraksi `StorageProvider`

`server/storage/storageProvider.ts` memisahkan metadata relasional dari biner file:

| Komponen | Peran |
|---|---|
| `StorageProvider` | Kontrak tunggal (`putObject`, `getObject`, `deleteObject`, `exists`, `listKeys`) sehingga aplikasi tidak terikat langsung pada filesystem lokal atau SDK cloud tertentu. |
| `LocalStorageProvider` | Menyimpan objek ke `<dataDir>/media/orders/{orderId}/{bucket}/{uuid}.{ext}` secara atomik (`tmp` + `chmod 0o600` + `rename`) dengan validasi path confinement ketat. |
| `GoogleCloudStorageProvider` | Adapter untuk produksi Cloud Run (Phase 4). Saat `KSB_GCS_MEDIA_BUCKET` atau kredensial belum ada, **gagal aman** dengan `CloudStorageUnconfiguredError` (`BLOCKED`) tanpa upload palsu. |
| `order_media` (DB) | Menyimpan `id`, `order_id` (`FK CASCADE`), `bucket`, `storage_provider`, `storage_key`, `mime_type`, `byte_size`, `sha256`, `original_filename`, `created_by`, `created_at`, `deleted_at`. |

---

## 3. Strategi Akses & Transisi Dari Base64

1. **Private-by-Default Access:** Objek di local media maupun bucket GCS produksi **tidak pernah** dibuka sebagai bucket publik (`allUsers`).
   - Portal Admin (`GET /api/admin/media/:id`) dan Portal Pelacakan/Teknisi hanya boleh mengakses media melalui endpoint terotorisasi (atau Signed URL GCS berumur pendek <= 15 menit pada Phase 4).
2. **Compensating Rollback & Orphan Cleanup:**
   - `storeValidatedOrderMedia()` otomatis menghapus file fisik jika `INSERT INTO order_media` gagal.
   - `cleanupOrphanedMediaFiles()` memindai key pada provider terhadap baris `order_media WHERE deleted_at IS NULL` dan membersihkan file yatim secara aman.
3. **Kebijakan Retensi Media (`OWNER DECISION REQUIRED`):** Berapa lama foto sebelum/sesudah pekerjaan disimpan setelah order selesai/dibatalkan harus diputuskan pemilik bisnis di `OWNER_DECISIONS_REQUIRED.md`.
