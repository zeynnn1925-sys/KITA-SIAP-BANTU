# GOOGLE SHEETS & CSV INTEGRATION — KITA SIAP BANTU

**Versi Dokumen:** Phase 2B (2026-12-05)

---

## 1. Dua Jalur Sinkronisasi

1. **Server-Side Background Mirror (`server/integrations/googleSheetsMirror.ts`)**
   - Menggunakan Service Account JWT (`GOOGLE_SERVICE_ACCOUNT_JSON` & `KSB_SHEETS_SPREADSHEET_ID`).
   - Memproses tabel antrean `sheets_sync_queue` secara asinkron dengan exponential backoff hingga `MAX_RETRY_ATTEMPTS = 6` sebelum berstatus `'failed'` (dead-letter).
   - Hanya menulis order non-uji (`WHERE so.is_test = 0`) ke tab target (default `Orders`).
   - Pembaruan dari Portal Teknisi maupun Admin mengantrekan sync selama `is_test === 0` (`BUG-06`).
   - Admin dapat memicu ulang item `'failed'` lewat tombol **Coba Lagi Gagal** (`POST /api/admin/sheets-mirror/retry-failed`) (`BUG-09`).

2. **Client-Side Google Sheets Sync & Merge (`src/lib/googleAuth.ts`, `src/lib/googleSheetsApi.ts`)**
   - Login Google Workspace klien memakai **Google Identity Services (`oauth2.initTokenClient`)** tanpa dependency SDK eksternal (`@google/genai` dan `firebase` dihapus).
   - OAuth scopes dibatasi minimal (`SEC-08`): `openid`, `email`, `profile`, `https://www.googleapis.com/auth/drive.metadata.readonly` (hanya untuk `files.list` pencarian metadata `id,name,modifiedTime,webViewLink` tanpa izin baca isi file Drive lain), dan `https://www.googleapis.com/auth/spreadsheets`.
   - Pencarian daftar file di Google Drive (`listDriveSpreadsheets`) melakukan escaping aman atas backslash (`\`) dan tanda kutip tunggal (`'`).
   - Pembacaan tab memakai range penuh **`'Tab'!A1:Z`** (`readSheetValues`), sehingga baris di atas 500 maupun kolom pembayaran (`R:V`) tetap terbaca utuh (`BUG-12`).
   - Penggabungan balik ke SQLite memakai `POST /api/admin/sheets/import-orders` secara non-destructive merge (`DB-01`).

---

## 2. Pola Write-First Anti-Data Loss (`BUG-05`)

Baik pada mirror backend maupun client sync 3-tab (`Orders`, `Pelanggan_CRM`, `Master_Tarif`):
1. Hitung jumlah baris yang sudah ada di sheet (`A1:A`).
2. Tulis seluruh baris baru terlebih dahulu via `PUT` / `values:batchUpdate` dengan `valueInputOption=RAW`.
3. **Hanya jika penulisan berhasil**, hapus baris sisa di bawah baris terakhir data baru (`A{written+1}:P{prev}` atau `A{written+1}:Z{prev}`).
4. Jika langkah 2 gagal (error jaringan, izin, atau kuota Google API), data lama di spreadsheet **tidak pernah terhapus**.

---

## 3. Pertahanan Formula Injection (`SEC-07`)

- Seluruh nilai string yang dikirim ke Google Sheets maupun diekspor ke CSV (`escapeCsvCell`) melewati `sanitizeSpreadsheetCell()`.
- Teks yang diawali karakter berbahaya (`=`, `+`, `-`, `@`, `\t`, `\r`, atau spasi di depan karakter pemicu formula) diawali tanda petik tunggal `'` dan ditulis dalam mode `RAW`, sehingga tidak pernah dieksekusi sebagai rumus saat dibuka di Google Sheets maupun Excel.
- Kolom nilai rupiah bulat tetap dikirim sebagai angka murni agar tetap mendukung agregasi laporan.
