# KLASIFIKASI KEPUTUSAN TEKNIS VS KEPUTUSAN BISNIS PEMILIK (PHASE 4)
## KITA SIAP BANTU — Operational Governance & Sign-Off Matrix

Dokumen ini memisahkan secara tegas antara **keputusan teknis yang telah diselesaikan di Phase 4** dan **keputusan bisnis/operasional (`OWNER DECISION REQUIRED`)** yang tidak boleh dipaksakan oleh sistem tanpa persetujuan pemilik usaha.

---

## BAGIAN A — KEPUTUSAN TEKNIS YANG SUDAH DIEKSEKUSI (PHASE 4)

| Domain | Implementasi Final | Bukti Verifikasi |
|---|---|---|
| Integritas Keuangan & Payment Ledger | Seluruh jalur mutasi order/bayar/hapus/restore kini tersinkron ke `payment_ledger` append-only; pengurangan saldo diam-diam & hapus order ber-ledger ditolak `409`; endpoint `/api/admin/orders/:id/ledger`, `/api/admin/reconciliation` aktif. | `tests/integration/phase4LedgerAndInvoice.test.ts` |
| Nomor Invoice Atomik (`invoice_sequences`) | `generateNextInvoiceTx` mendelegasikan alokasi ke `allocateNextInvoiceSequenceTx` berbasis `INSERT ... ON CONFLICT DO UPDATE RETURNING` saat tabel `invoice_sequences` tersedia. | `tests/db/phase4ConstraintsAndMigrations.test.ts` |
| RBAC Multi-Operator & Proteksi Eskalasi | Tabel `operator_users` + per-session `session_version`, 6 role, 15 permission, pemisahan cost/fee bagi non-finance, pencabutan sesi instan `401`, log audit `RBAC_*`, serta kompatibilitas penuh login passcode tunggal Owner. | `tests/integration/phase4RbacAuth.test.ts` |
| Upload Media Biner Multipart | Parser RFC-7578 zero-dependency + magic-byte validation + storage provider terisolasi (`/api/admin/orders/:id/media`, `/api/tech/orders/:orderId/media`), bebas Base64 di `service_orders`. | `tests/integration/phase4MediaUpload.test.ts` |
| Backup Verification & Kesiapan DR | Endpoint `/api/admin/backup/verify`, `/api/admin/backup/readiness`, pembersihan snapshot pra-restore tua (`cleanupStalePreRestoreSnapshots`), & fail-closed off-site guard. | `tests/integration/phase4BackupEndpoints.test.ts` |
| Hardening Runtime & Observabilitas | Correlation ID `X-Request-Id`, JSON error masking produksi, fail-fast secret checks (`KSB_SESSION_SECRET`, `KSB_BACKUP_ENCRYPTION_KEY`, `KSB_WEBHOOK_SECRET`), Dockerfile Node 22 & manifest Cloud Run. | `tests/integration/productionBuildSmoke.test.ts` |
| ADIS Business Intelligence & Rekonsiliasi | Engine analitik `computeAdisBusinessIntelligence()` + endpoint `/api/admin/adis/bi-report` + UI terintegrasi di `AdisAuditView.tsx` untuk laporan harian/mingguan/bulanan/tahunan, profit, retensi, konversi, & bukti rekonsiliasi. | `tests/db/adisBusinessIntelligence.test.ts` |

---

## BAGIAN B — KEPUTUSAN BISNIS PEMILIK (`12 ITEM` — DIIMPLEMENTASIKAN & DAPAT DIKONFIGURASI)

*(Seluruh 12 item kini disimpan di tabel `app_settings`, ditegakkan oleh backend & DB constraint, dapat diubah sewaktu-waktu oleh Owner melalui menu Pengaturan CRM (`SettingsView.tsx`), dan diuji di `tests/integration/operationalPolicies.test.ts`. Hanya eksekusi GCS Lifecycle / Cloud KMS yang menunggu provisioning infrastruktur Phase 5 GCP.)*

### 1. Batas Hari Booking Publik ke Depan
- **Implementasi Sekarang:** Configurable di `app_settings` (`booking_max_days_ahead`, rentang `1–365` hari) dengan default **`90` hari**.
- **Penegakan:** `createPublicOrderTx` (`repository.ts`), `/api/public/availability`, dan batas `max` kalender pada `PublicPortalView.tsx`.

### 2. Jam Operasional & Hari Kerja Resmi
- **Implementasi Sekarang:** Slot resmi `['08:00','09:00','10:00','11:00','13:00','14:00','15:00','16:00']` WIB (istirahat `12:00`), ditambah konfigurasi **hari tutup rutin** (`closed_weekdays`) dan **tanggal libur khusus** (`holiday_dates_iso`).
- **Penegakan:** `getPublicAvailabilityForDate()` menandai `isClosedDay: true` & slot `penuh`; `createPublicOrderTx` menolak order di hari tutup/libur (`400`).

### 3. Slot & Kapasitas Booking Harian
- **Implementasi Sekarang:** Kapasitas atomik per jam (`eligibleTechCount - slotBookedCount`) PLUS batas maksimal pekerjaan harian per teknisi (`max_orders_per_tech_per_day`, default **`4`**, `0 = tanpa batas`).
- **Penegakan:** `getPublicAvailabilityForDate()` & `createPublicOrderTx()` (`409` saat kapasitas harian teknisi tercapai).

### 4. Kapasitas Global vs Spesialisasi Teknisi
- **Implementasi Sekarang:** Configurable toggle `enforce_tech_specialty_filter` (default **`true` / AKTIF**). Teknisi generalis (`specialtyCategoryIds = []`) maupun kategori `jasa_custom` tetap dapat melayani lintas layanan.
- **Penegakan:** `/api/public/availability?date=...&categoryId=...`, `createPublicOrderTx()`, dan `PublicPortalView.tsx`.

### 5. Kebijakan Pembatalan Order berstatus `DP`
- **Implementasi Sekarang:** Configurable `dp_cancellation_policy` (`'refund_or_forfeit'` sebagai default atau `'require_refund'`). Trigger `DB-04` memastikan order `Dibatalkan` harus bersaldo `paid_amount = 0`.
- **Penegakan:** `updateOrderStatusTx()` (`409` dengan instruksi sesuai kebijakan `DP` yang aktif) + mutasi `REFUND` / `ADJUSTMENT_MINUS` (DP hangus) melalui `payment_ledger`.

### 6. Kebijakan Pembatalan Order berstatus `Lunas`
- **Implementasi Sekarang:** Configurable potongan biaya kunjungan/survei (`lunas_survey_deduction_idr`, default `0`) dengan kewajiban penyelesaian saldo via `payment_ledger` sebelum status `Dibatalkan`.
- **Penegakan:** `updateOrderStatusTx()` (`409` menyertakan nilai potongan survei yang berlaku) + `executeLedgerMutationInOpenTx()`.

### 7. Otorisasi, Batas Nominal & Bukti Refund
- **Implementasi Sekarang:** Permission `orders.refund_approve` terkunci hanya di `owner` dan `finance`, disertai toggle `require_refund_reference` (default **`true`**), kewajiban `referenceTransactionId`, dan catatan alasan >= 3 karakter.
- **Penegakan:** `CANDIDATE_ROLE_PERMISSIONS` (`rbacPolicy.ts`), `executeLedgerMutationInOpenTx()`, dan log audit `payment_ledger`.

### 8. Format Nomor Invoice Jangka Panjang
- **Implementasi Sekarang:** Configurable `invoice_format` (`'KSB-YYMMDD-XXX'` default, atau `'KSB-YYYYMMDD-XXXX'`), dialokasikan secara atomik melalui `invoice_sequences`.
- **Penegakan:** `allocateNextInvoiceSequenceTx()` & `generateNextInvoiceTx()`.

### 9. Struktur Role & Matriks Permission RBAC Staf
- **Implementasi Sekarang:** Enam role aktif (`owner`, `administrator`, `finance`, `customer_service`, `operations`, `technician`) dengan 15 permission terverifikasi & kompatibel penuh dengan single passcode Owner.
- **Status:** Terkunci least-privilege dan ditampilkan pada header kebijakan di `SettingsView.tsx`.

### 10. Kebijakan Retensi Audit Log (`audit_events`)
- **Implementasi Sekarang:** Database lokal mempertahankan `audit_events` secara `append-only` penuh (dilindungi trigger `DB-03`), dengan parameter tata kelola retensi aktif `audit_retention_days` (default **`730` hari / 2 tahun**) yang dapat dikonfigurasi di `SettingsView.tsx`.
- **Catatan Phase 5 GCP:** Ekspor arsip tahunan terenkripsi ke GCS menunggu provisioning Cloud Storage & scheduler Cloud Run.

### 11. Kebijakan Retensi Backup Harian & Pre-Restore Snapshot
- **Implementasi Sekarang:** Retensi backup harian (`backup_retention_days`, default **`30` hari**) dan retensi snapshot pra-restore (`pre_restore_retention_days`, default **`7` hari**) dibaca dinamis dari `app_settings` oleh `server/db/backup.ts` (`runDailyBackupIfNeeded`, `cleanupStalePreRestoreSnapshots`, `/api/admin/backup/readiness`).
- **Catatan Phase 5 GCP:** Sinkronisasi off-site & lifecycle GCS/Cloud KMS menunggu konfigurasi `KSB_OFFSITE_BACKUP_BUCKET` & `KSB_BACKUP_KMS_KEY`.

### 12. Kebijakan Retensi Foto Lapangan & Dokumen (`order_media`)
- **Implementasi Sekarang:** Parameter masa simpan media `media_retention_days` (default **`365` hari**) tersedia dan dapat dikonfigurasi di `SettingsView.tsx` (`app_settings`), sambil mempertahankan perlindungan penuh media order aktif di penyimpanan lokal.
- **Catatan Phase 5 GCP:** Lifecycle rule GCS Nearline/Coldline pada `KSB_GCS_MEDIA_BUCKET` menunggu provisioning Cloud Storage.

