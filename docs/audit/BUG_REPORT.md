# BUG REPORT & FUNCTIONAL AUDIT — KITA SIAP BANTU

**Tanggal Audit:** 2026-12-04  
**Scope Audit:** Bagian D (Business Logic), E (Integrations / Google Sheets), F (Frontend UI/UX & State), dan G (ADIS & Reporting)  
**Repository:** `https://github.com/zeynnn1925-sys/KITA-SIAP-BANTU`

---

## 1. Ringkasan Eksekutif Temuan Fungsional

Dari audit alur bisnis, integrasi Google Sheets, antarmuka frontend, dan modul pelaporan, sistem sudah memiliki kalkulator tarif yang solid di server, fitur penugasan teknisi, serta pelacakan order publik. Namun ditemukan **12 bug dan ketidakkonsistenan penting** yang secara langsung memengaruhi integritas operasional dan akurasi laporan:
- Mutasi UI optimistik tanpa rollback disertai notifikasi toast sukses palsu.
- Ketiadaan state machine status order dan inkonsistensi status pembayaran saat pembatalan.
- Double booking di slot publik karena kapasitas tidak dicek dalam transaksi dan `ORDER UJI` ikut memblokir slot serta bocor ke counter/Google Sheets.
- Skema Google Sheets server vs browser saling bertentangan dan **impor/baca sheet terpotong pada kolom `R` (`A1:R500`)** sehingga merusak 4 kolom terakhir hasil ekspor aplikasi ini sendiri!

---

## 2. Daftar Temuan Bug (Business Logic, Integrations, Frontend, Reporting)

### `BUG-01`: Update Optimistik Tanpa Rollback dan Toast Sukses Palsu saat API Gagal
- **ID temuan:** `BUG-01`
- **Lokasi file:** `src/store/useOpsStore.ts:751-886,910-991,1053-1065,1164-1180`, `src/components/AdminDashboard.tsx:335-338,424-427,450-453,466-477,639-642`
- **Deskripsi masalah:** Aksi krusial di `useOpsStore.ts` (`updateOrderStatus`, `updateOrderPayment`, `deleteOrder`, `toggleTechnicianActive`, `deleteTechnician`, `updateCategoryTariff`, `resetTariffsToDefault`, `resetSampleData`) langsung mengubah state React di awal, tidak memeriksa `if (!res.ok)`, menelan exception di blok `catch { // ignore offline }`, dan **tidak pernah melakukan rollback**. Di saat yang sama, `AdminDashboard.tsx` langsung memanggil `pushToast('...', 'success')` tanpa menunggu hasil API.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Saat sesi habis (401), validasi gagal (400), atau jaringan terputus, admin melihat notifikasi hijau seolah order berhasil dilunasi/dihapus/diubah, padahal database server tidak pernah berubah — data hilang begitu halaman di-refresh.
- **Rekomendasi perbaikan:** Ubah seluruh action mutasi menjadi `async`, periksa `res.ok`, lempar error terstruktur pada kegagalan, lakukan rollback state (atau tunggu konfirmasi server sebelum mengubah state), dan tampilkan toast error spesifik saat API gagal.
- **Test case yang diperlukan:**
  1. Matikan server atau simulasikan HTTP 401/500 saat admin mengubah status order menjadi `Selesai` — pastikan UI melakukan rollback ke status semula dan menampilkan toast error merah (bukan hijau).

---

### `BUG-02`: Flood Request `PUT` pada Setiap Ketukan Keyboard di Editor Master Tarif
- **ID temuan:** `BUG-02`
- **Lokasi file:** `src/components/MasterTariffSheet.tsx:107-150`, `src/components/AdminDashboard.tsx:512`
- **Deskripsi masalah:** Setiap event `onChange` pada input angka/teks di `MasterTariffSheet` langsung memicu `onUpdateCategory`, yang mengirimkan request `PUT /api/admin/tariffs/:id` secara seketika tanpa debounce dan tanpa antrean serialisasi. Di backend, tiap request menjalankan `DELETE` + `INSERT` ulang semua `tariff_specs` & `tariff_conditions` serta menulis `audit_events`.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Mengetik `"150000"` memicu 6 request penulisan DB paralel; jika respons request ke-4 tiba lebih lambat dari ke-6 (out-of-order response), tarif di layar dan database bisa tertimpa harga salah (`1500` alih-alih `150000`) serta membanjiri tabel `audit_events`.
- **Rekomendasi perbaikan:** Terapkan state draft lokal pada `MasterTariffSheet` dengan tombol **Simpan Perubahan** eksplisit (atau debounce `>= 600ms` dengan `AbortController`/versioning), dan pisahkan aksi edit yang belum tersimpan (dirty state indicator).
- **Test case yang diperlukan:**
  1. Ketik nilai harga baru `"250000"` secara cepat pada Master Tarif — verifikasi hanya 1 request `PUT` yang dikirim ke server setelah selesai/disimpan dan nilai akhir sesuai `"250000"`.

---

### `BUG-03`: Tidak Ada State Machine Transisi Status Order & Status Pembayaran Tidak Konsisten saat Pembatalan
- **ID temuan:** `BUG-03`
- **Lokasi file:** `server/db/repository.ts:1536-1578,1580-1650,2789-2840`
- **Deskripsi masalah:**
  1. `updateOrderStatusTx` mengizinkan perpindahan status bebas tanpa aturan transisi (misalnya dari `Dibatalkan` langsung ke `Selesai` tanpa melalui pengerjaan, atau dari `Selesai` kembali ke `Baru Masuk`).
  2. `updateTechnicianTaskTx` juga mengizinkan teknisi mengembalikan order yang sudah `Selesai` mundur ke `Dijadwalkan`.
  3. Membatalkan order (`status = 'Dibatalkan'`) tidak menangani status pembayaran (`payment_status = 'Lunas'` atau `DP` dan `paid_amount > 0` dibiarkan tetap aktif sebagai pendapatan lunas).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Manipulasi atau kesalahan klik dapat mengubah riwayat order selesai/batal secara diam-diam, serta menyebabkan laporan pendapatan tetap menghitung uang dari order yang sudah dibatalkan tanpa pencatatan refund.
- **Rekomendasi perbaikan:** Definisikan state machine transisi yang sah pada backend (misal `Selesai` dan `Dibatalkan` bersifat terminal atau hanya bisa dibuka kembali oleh admin dengan alasan tercatat di audit), serta tambahkan kebijakan pembayaran untuk order `Dibatalkan` (misal flag refund/void atau validasi sebelum pembatalan).
- **Test case yang diperlukan:**
  1. Uji transisi tidak valid dari `Dibatalkan` → `Dikerjakan` atau oleh teknisi dari `Selesai` → `Dijadwalkan` — pastikan API menolak dengan HTTP 400/409.
  2. Uji pembatalan order berstatus `Lunas` — pastikan status keuangan/refund tercatat jelas dan tidak dihitung sebagai omzet bersih.

---

### `BUG-04`: Kapasitas Slot Booking Tidak Divalidasi Saat Submit Order Publik & `ORDER UJI` Memblokir Jadwal
- **ID temuan:** `BUG-04`
- **Lokasi file:** `server/db/repository.ts:775-787,2572-2625`
- **Deskripsi masalah:**
  1. `createOrder` (`repository.ts:775-787`) menerima tanggal masa lalu (misal `2020-01-01`) dan jam di luar operasional, serta **tidak mengecek sisa kuota teknisi** di dalam transaksi `BEGIN IMMEDIATE` saat menyimpan booking publik.
  2. `getPublicAvailabilityForDate` (`repository.ts:2581-2595`) menghitung kapasitas menggunakan `Math.max(1, activeTechCount)`, sehingga meskipun jumlah teknisi aktif = **0**, slot publik tetap tampil `'tersedia'`. Selain itu query count slot tidak menyertakan `AND is_test = 0`, sehingga `ORDER UJI` ikut memakan kuota jadwal pelanggan asli.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Pelanggan dapat memesan di tanggal yang sudah lewat atau memesan ganda (*overbooking*) pada jam penuh secara bersamaan, sedangkan data uji coba admin menghalangi pelanggan asli untuk memesan.
- **Rekomendasi perbaikan:** Validasi tanggal booking (`>= todayWIB`) dan validasi ketersediaan kapasitas slot (`bookedCount < activeTechCount`, dengan `AND is_test = 0`) secara atomik di dalam transaksi `BEGIN IMMEDIATE` pada `createOrder` untuk sumber `public_portal`.
- **Test case yang diperlukan:**
  1. Kirim 2 request booking publik secara konkuren untuk tanggal/jam terakhir yang tersisa 1 slot — pastikan tepat 1 berhasil (201) dan 1 ditolak dengan pesan slot penuh (409).
  2. Kirim booking untuk tanggal kemarin — pastikan ditolak HTTP 400.
  3. Buat `ORDER UJI` pada jam 09:00 dan pastikan `/api/public/availability` tidak mengurangi kuota slot publik.

---

### `BUG-05`: Dua Skema Google Sheets Berbeda (16 vs 22 Kolom) dan Pola Hapus-Sebelum-Tulis yang Berbahaya
- **ID temuan:** `BUG-05`
- **Lokasi file:** `server/integrations/googleSheetsMirror.ts:5-22,301-338`, `src/lib/googleSheetsApi.ts:216-265,340-372`
- **Deskripsi masalah:**
  1. Worker backend (`googleSheetsMirror.ts`) menulis tab `Orders` berisi **16 kolom (`A:P`)** dengan nomor HP polos `08...`, `RAW` input, dan mengecualikan `is_test = 1`. Sebaliknya, integrasi Google OAuth frontend (`googleSheetsApi.ts`) menulis ke tab `Orders` yang sama dengan **22 kolom (`A:V`)**, nomor HP ber-strip `08xx-...`, `USER_ENTERED`, dan mengikutsertakan order test (`googleSheetsApi.ts:241`).
  2. Baik backend maupun frontend menghapus seluruh isi tab (`:clear` / `:batchClear`) **sebelum** menulis baris baru. Jika langkah tulis gagal akibat limit API 429, timeout, atau token kadaluarsa, spreadsheet akan berakhir kosong total.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Jika admin mengaktifkan kedua mekanisme sinkronisasi atau menjalankan manual sync dari UI, struktur kolom tab `Orders` rusak saling menimpa, dan gangguan jaringan sesaat akan menghapus seluruh isi Google Sheet perusahaan.
- **Rekomendasi perbaikan:** Satukan satu skema kanonis (atau pisahkan nama tab), hilangkan sinkronisasi duplikat/konflik, gunakan pola *write to staging range / overwrite padding* atau *upsert per Order ID* alih-alih `:clear` sebelum tulis, serta selalu filter `isTest === false`.
- **Test case yang diperlukan:**
  1. Simulasikan error 500/429 pada request write setelah phase clear/prepare — pastikan data lama di Google Sheet tidak hilang kosong.
  2. Bandingkan header dan jumlah kolom hasil sinkronisasi server vs manual — pastikan identik dan konsisten.

---

### `BUG-06`: `ORDER UJI` Bocor ke Badge Counter Admin, Dashboard Hari Ini, dan Antrean Google Sheets Teknisi
- **ID temuan:** `BUG-06`
- **Lokasi file:** `src/components/AdminDashboard.tsx:247-257`, `src/components/DashboardAnalytics.tsx:117-123`, `server/db/repository.ts:2878`, `server.ts:684,749`, `src/lib/googleSheetsApi.ts:241`
- **Deskripsi masalah:**
  1. Counter sidebar (`newOrdersCount`, `todayScheduleCount` di `AdminDashboard.tsx:247-257`) dan daftar jadwal hari ini di `DashboardAnalytics.tsx:117-123` tidak memfilter `!o.isTest`.
  2. `updateTechnicianTaskTx` (`repository.ts:2878`) memanggil `enqueueSheetsSync(...)` tanpa memeriksa `existing.is_test === 0`, sehingga aktivitas teknisi pada order uji coba langsung mendorong `ORDER UJI` ke Google Sheet produksi!
  3. Inkonsistensi trigger queue: `PATCH /api/tech/orders/:orderId` (`server.ts:749`) langsung memanggil `processSheetsQueueTick(false)`, sedangkan `POST /api/tech/task` (`server.ts:684`) tidak memanggilnya (harus menunggu polling interval).
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Data simulasi uji coba mencemari angka operasional harian admin dan masuk ke spreadsheet produksi perusahaan.
- **Rekomendasi perbaikan:** Filter `!o.isTest` secara konsisten pada seluruh kalkulasi badge, jadwal harian, dan ekspor produksi, tambahkan guard `if (existing.is_test === 0)` di `updateTechnicianTaskTx`, dan samakan pemanggilan `processSheetsQueueTick(false)` pada kedua endpoint teknisi.
- **Test case yang diperlukan:**
  1. Buat `ORDER UJI`, tugaskan teknisi, lalu update status lewat portal teknisi — pastikan tidak ada baris baru di `sheets_sync_queue`, badge admin tidak bertambah, dan jadwal dashboard produksi tetap bersih.

---

### `BUG-07`: Inkonsistensi Zona Waktu (WIB vs UTC Server Cloud) dan State `todayISO` Tidak Berganti di Tengah Malam
- **ID temuan:** `BUG-07`
- **Lokasi file:** `src/store/useOpsStore.ts:1182`, `server.ts:1317`, `server/db/backup.ts:19-25`, `server/db/adisValidator.ts:212`, `server/db/repository.ts:780`
- **Deskripsi masalah:** `useOpsStore.ts:1182` menghitung `todayISO` saat render tanpa mekanisme pembaruan otomatis saat pergantian tengah malam (tab yang dibiarkan terbuka semalaman akan tetap memakai tanggal kemarin). Di sisi backend, server Cloud Run berjalan dalam zona waktu UTC sehingga `toLocalDateISO()` di `repository.ts:780` dan `backup.ts` akan berbeda 7 jam dengan tanggal WIB pelanggan Indonesia, sementara `server.ts:1317` menggunakan UTC secara eksplisit.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Antara pukul 00:00–06:59 WIB, order yang dibuat di server UTC bisa mendapat tanggal/prefix hari kemarin, jadwal hari ini meleset, dan nama file backup tidak seragam.
- **Rekomendasi perbaikan:** Gunakan utilitas konversi tanggal eksplisit dengan zona waktu `Asia/Jakarta` (WIB) di seluruh backend (tidak bergantung pada timezone OS/UTC), serta perbarui `todayISO` di frontend secara periodik / saat pergantian hari.
- **Test case yang diperlukan:**
  1. Jalankan pengujian unit dengan `TZ=UTC` pada pukul `17:30 UTC` (`00:30 WIB` hari berikutnya) — pastikan tanggal default order, prefix invoice, laporan harian ADIS, dan nama file backup memakai tanggal WIB yang benar.

---

### `BUG-08`: Diskrepansi Perhitungan CRM & Statistik Keuangan antara Backend, ADIS, dan Frontend Analytics
- **ID temuan:** `BUG-08`
- **Lokasi file:** `src/utils/crm.ts:23-25,74-90,171-177,206,223-285`
- **Deskripsi masalah:**
  1. Frontend `buildCustomerRecords` mengelompokkan pelanggan berdasarkan `normPhone` alih-alih `customerId` dari SQLite, dan menghitung prediksi repeat order hanya berdasarkan kategori order *terakhir* (`crm.ts:74-75`) meskipun pelanggan pernah memesan 2 layanan berbeda dengan siklus berbeda (misal `cuci_toren` 180 hari vs `home_cleaning` 30 hari).
  2. KPI `Tingkat Repeat Order` (`crm.ts:206`) menganggap pelanggan ber-status repeat jika order pertamanya berasal dari `leadSource === 'Langganan/Repeat'` walaupun jumlah order aktualnya di DB baru 1.
  3. Grafik `categoryStats`, `leadBreakdown`, `dailyTrend`, dan `monthlyTrend` menjumlahkan seluruh `validOrders` (termasuk order `Baru Masuk` yang belum dikerjakan dan belum dibayar) sebagai `revenue`, sehingga berpotensi membingungkan pemilik bisnis antara **pipeline omzet** vs **pendapatan terealisasi**.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Prediksi pengingat repeat order CRM meleset untuk pelanggan multi-layanan dan angka "revenue" pada grafik bisa jauh lebih besar daripada uang masuk nyata (`Lunas`/`DP`) di laporan keuangan.
- **Rekomendasi perbaikan:** Kelompokkan entitas pelanggan memakai `customerId` kanonis, lacak siklus repeat per kombinasi `(customerId, categoryId)`, bedakan secara eksplisit label *Estimasi Nilai Order (Pipeline)* vs *Pendapatan Terealisasi (Kas Masuk)*, dan pisahkan metrik `repeatByHistory` vs `leadSource`.
- **Test case yang diperlukan:**
  1. Pelanggan membeli `cuci_toren` (180d) lalu `home_cleaning` (30d) — pastikan pengingat repeat order kedua layanan terpantau tanpa saling menimpa.
  2. Verifikasi angka total pendapatan di Dashboard Analytics cocok dengan `paid_amount` / `completedRevenue` di ADIS.

---

### `BUG-09`: Worker Antrean Sheets Menandai Semua Baris Berhasil Sekaligus & Tidak Ada Recovery untuk Dead-Letter (`failed`)
- **ID temuan:** `BUG-09`
- **Lokasi file:** `server/integrations/googleSheetsMirror.ts:449-456,463-481`, `src/components/GoogleSheetsView.tsx:440`
- **Deskripsi masalah:** Karena worker melakukan full overwrite, ia mengambil hingga 50 item `pending` dan menandai semuanya `synced` sekaligus tanpa memeriksa detail `operation` per `order_id`. Apabila terjadi kegagalan berulang melebihi 6 kali (`status = 'failed'`), item dead-letter tersebut tidak pernah di-retry otomatis dan baru dibersihkan jika admin menekan tombol sinkronisasi penuh manual (yang menandai semuanya `synced`). Selain itu, belum ada pagination jika antrean pending >50 atau monitoring alert bila worker mati terus-menerus.
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Perubahan status order bisa macet permanen di status `failed` tanpa notifikasi proaktif ke admin sehingga data Google Sheet tertinggal dari database operasional.
- **Rekomendasi perbaikan:** Tambahkan tombol dan endpoint retry khusus untuk item `failed`, tambahkan logging/alerting saat antrean gagal meningkat, dan lakukan batch loop sampai antrean `pending` benar-benar kosong (dibatasi backoff terkontrol).
- **Test case yang diperlukan:**
  1. Simulasikan 6 kali kegagalan network lalu pulihkan jaringan — pastikan admin bisa melihat rincian error dead-letter dan menjalankan retry item gagal secara aman.

---

### `BUG-10`: Kompresi Foto Portal Teknisi Tidak Konsisten dengan Batas Request Server dan Error Handling Minimal
- **ID temuan:** `BUG-10`
- **Lokasi file:** `src/components/TechnicianPortalView.tsx:24-66`, `server.ts:80`
- **Deskripsi masalah:** Kompresor foto di `TechnicianPortalView.tsx` mengonversi tiap gambar ke `image/jpeg` kualitas `0.72` lebar maks `800px` dan mengizinkan 4 before + 4 after. Bila ukuran total base64 + payload teks melebihi `3mb`, request gagal di middleware `express.json`. Selain itu tidak ada progres unggah per gambar atau feedback jelas jika browser gagal me-render canvas file tertentu (misal HEIC dari iPhone tanpa dukungan dekoder browser).
- **Tingkat risiko:** `Medium`
- **Dampak bisnis:** Teknisi pengguna iOS (HEIC) atau yang mengambil 8 foto resolusi tinggi akan mengalami kegagalan saat melaporkan penyelesaian tugas di lokasi pelanggan.
- **Rekomendasi perbaikan:** Tangani error konversi file non-didukung (seperti HEIC) dengan pesan yang mudah dipahami teknisi, terapkan validasi total ukuran payload sebelum kirim, dan migrasikan upload foto ke endpoint multipart/Object Storage (selaras dengan `SEC-11`).
- **Test case yang diperlukan:**
  1. Uji unggah gambar format tidak didukung/rusak pada `TechnicianPortalView` — pastikan pesan error tampil ramah tanpa crash komponen.

---

### `BUG-11`: Celah Aksesibilitas Interaktif pada Tabel Order, CRM, dan Dashboard
- **ID temuan:** `BUG-11`
- **Lokasi file:** `src/components/OrdersTable.tsx:590-594`, `src/components/CustomersCRM.tsx:252-256`, `src/components/DashboardAnalytics.tsx:656-660,732-736`
- **Deskripsi masalah:** Elemen tabel dan kartu interaktif menggunakan `<tr onClick={...}>` dan `<div onClick={...}>` secara langsung tanpa elemen `<button>`, `tabIndex={0}`, `role`, maupun handler keyboard (`onKeyDown` untuk Enter/Space).
- **Tingkat risiko:** `Low`
- **Dampak bisnis:** Staf operasional yang menavigasi dengan keyboard atau pembaca layar tidak dapat membuka detail order maupun kartu pelanggan dari tabel utama.
- **Rekomendasi perbaikan:** Gunakan kontrol semantik `<button>` di dalam sel/kartu atau tambahkan dukungan aksesibilitas keyboard (`tabIndex`, `role`, `onKeyDown`) sesuai standar WCAG.
- **Test case yang diperlukan:**
  1. Navigasikan tabel order dan kartu dashboard hanya dengan tombol `Tab` dan `Enter` — pastikan laci detail dapat dibuka dengan penuh.

---

### `BUG-12`: Pembacaan Google Sheets Terpotong di Kolom `R` (`A1:R500`), Memotong 4 Kolom Ekspor KSB Sendiri
- **ID temuan:** `BUG-12`
- **Lokasi file:** `src/lib/googleSheetsApi.ts:134,216-265`, `src/components/GoogleSheetsView.tsx:226,245`
- **Deskripsi masalah:** Fungsi `readSheetValues` (`googleSheetsApi.ts:134`) memakai default range `'A1:R500'`, dan pemanggilannya di `GoogleSheetsView.tsx:226,245` tidak memberikan parameter range custom. Padahal fitur ekspor `syncKsbDataToSpreadsheet` (`googleSheetsApi.ts:216-265`) menulis **22 kolom (`A` sampai `V`)**. Akibatnya, saat membaca/mengimpor tab `Orders` hasil ekspor KSB sendiri, **4 kolom terakhir (`S`: Metode Pembayaran, `T`: Nominal Dibayar, `U`: Status Order, `V`: Catatan Lapangan) serta baris di atas `500` terpotong hilang secara diam-diam!** Selain itu tabel frontend juga belum memiliki pagination/virtualization untuk dataset >500 baris.
- **Tingkat risiko:** `High`
- **Dampak bisnis:** Mengimpor ulang data dari Google Sheet ke sistem menyebabkan seluruh status order, metode pembayaran, nominal bayar, dan order ke-501+ hilang/ter-reset ke nilai default (`Baru Masuk` & `Belum Bayar`).
- **Rekomendasi perbaikan:** Perluas pembacaan range di `readSheetValues` mencakup seluruh kolom hingga `Z` (atau baca range dinamis tanpa pemotongan baris 500, misal `A:Z` atau paginated range), tambahkan peringatan bila jumlah baris melebihi batas, dan terapkan pagination pada tabel UI.
- **Test case yang diperlukan:**
  1. Ekspor 600 order ke Google Sheets (22 kolom `A:V`), lalu baca kembali melalui `readSheetValues` — pastikan seluruh 600 baris dan kolom `S`, `T`, `U`, `V` terbaca utuh 100%.
