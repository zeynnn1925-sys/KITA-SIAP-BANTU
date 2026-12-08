# UPLOAD SECURITY SPECIFICATION
## KITA SIAP BANTU — `SEC-11` Media & Attachment Hardening

**Implementasi Terverifikasi:** `/server/storage/storageProvider.ts` (`validateMediaUpload`, `assertUploadAuthorized`, `assertSafeStorageKey`, `hasMagicBytesForMime`, `hasSuspiciousTextHeader`).  
**Status:** `VERIFIED` (teruji melalui automated unit & integration tests di `tests/storage/storageProvider.test.ts`).

---

## 1. Kontrol Keamanan Upload Wajib

| Kontrol | Implementasi Aktual | Perilaku Saat Pelanggaran |
|---|---|---|
| **Autentikasi & Otorisasi Aktor** | `assertUploadAuthorized()` mewajibkan aktor terautentikasi (`admin` atau `technician` yang memiliki `assignedOrderId === orderId`). | Tolak dengan `401 Unauthorized` (tanpa aktor) atau `403 Forbidden` (teknisi mengunggah ke order lain). |
| **Bucket Allowlist** | Hanya `before`, `after`, dan `document` yang diterima. | Tolak `400`. |
| **Ukuran File Maksimal** | Buffer wajib `> 0 byte` dan `<= DEFAULT_MAX_UPLOAD_BYTES` (2 MB untuk object storage, atau batas lebih ketat bila dikonfigurasi per bucket). | Tolak `400`. |
| **MIME Type Allowlist** | Hanya `image/jpeg`, `image/png`, `image/webp`. SVG (`image/svg+xml`), HTML, JS, PDF tak terdaftar, dan executable ditolak. | Tolak `400`. |
| **Kesesuaian Ekstensi vs MIME** | `image/jpeg` -> `.jpg`/`.jpeg`, `image/png` -> `.png`, `image/webp` -> `.webp`. Ekstensi `.svg`, `.html`, `.php`, `.exe`, atau ekstensi silang ditolak. | Tolak `400`. |
| **Verifikasi Magic Bytes** | Memeriksa header biner: JPEG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`), WebP (`RIFF....WEBP`). | Tolak `400` jika tidak cocok (mencegah MIME spoofing). |
| **Deteksi Payload Skrip/XML** | `hasSuspiciousTextHeader()` memblokir `<svg`, `<html`, `<!doctype`, `<?xml`, `<?php`, `<script`, `#!`. | Tolak `400`. |
| **Penamaan Key Aman (No User Path)** | Nama file asli hanya dibersihkan untuk metadata `original_filename`; key fisik dibangkitkan oleh server via UUID v4: `orders/{orderId}/{bucket}/{uuid}.{ext}`. | Mencegah file overwrite dan nama berbahaya. |
| **Path Traversal Confinement** | `assertSafeStorageKey()` menolak `..`, `\`, NUL byte, dan prefix `/`; `LocalStorageProvider.resolveSafePath()` memastikan `path.resolve(baseDir, key)` tetap di dalam `baseDir + path.sep`. | Tolak `400`. |
| **Izin File Lokal Ketat** | Direktori `0o700`, file `0o600`, penulisan via temporary file + `renameSync`. | Mencegah pembacaan partial write maupun akses lintas user OS. |

---

## 2. Mengapa SVG Ditolak Secara Default

File `.svg` pada dasarnya adalah dokumen XML yang dapat mengeksekusi `<script>` atau event handler XSS apabila dibuka langsung pada origin aplikasi. Oleh sebab itu, foto dokumentasi lapangan dibatasi secara ketat hanya ke bitmap terkompresi (`JPEG`, `PNG`, `WebP`) yang terverifikasi magic bytes-nya.
