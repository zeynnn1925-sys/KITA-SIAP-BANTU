# STAGE B REVIEW TEST REPORT — Phase 5X Acceptance Gate

Laporan ini merangkum seluruh pengujian aktual yang dieksekusi setelah perbaikan 4 temuan review Stage B.

---

## 1. Lingkungan Uji

- **Runtime Node.js**: `v22.23.5`
- **Database Uji**: `node:sqlite` (`DatabaseSync`, direktori sementara terisolasi via `setupIsolatedTestEnv`)
- **Database Preview Terproteksi (`/app/applet/3000/ksb_ops.sqlite`)**: Tetap tidak tersentuh (`4096 bytes`, `mtime: 2026-12-09T01:58:59.323Z`; `/api/auth/ok` mengembalikan `503`, `/api/ready` mengembalikan `200`).
- **Docker CLI Lokal**: Tidak tersedia di sandbox (`docker: not found`). Validasi image Docker didelegasikan ke `.github/workflows/docker-ci.yml`, sementara runtime produksi terkompilasi (`node dist-server/server.mjs`) diverifikasi langsung secara lokal.

---

## 2. Ringkasan Eksekusi Perintah Validasi

| Pemeriksaan | Perintah | Hasil | Catatan |
| :--- | :--- | :--- | :--- |
| TypeScript Typecheck | `npm run lint` (`tsc --noEmit`) | **LULUS (0 errors)** | Seluruh modul `server/`, `src/`, dan `tests/` tervalidasi |
| Build Produksi | `npm run build` | **LULUS** | Menghasilkan bundle `dist/` dan `dist-server/server.mjs` |
| Suite Tes Otomatis | `npm test` | **LULUS: 27 file, 101 tes** | Mencakup 12 test suite mendalam di `tests/integration/phase5xStageBAuthFoundation.test.ts` |
| Runtime Produksi Lokal | `node dist-server/server.mjs` (port `18082`, temp `KSB_DATA_DIR`) | **LULUS** | Fail-fast exit `1` tanpa secret; `/api/health=200`, `/api/ready=200`, `/api/auth/ok=503`, `/api/auth/sign-up/email=403`, `/admin.html=404`, header keamanan aktif |
| Docker Image Build | `docker build` | **TERBATAS DI LOKAL -> CI** | `docker` CLI tidak tersedia di sandbox; workflow CI terpisah ditambahkan di `.github/workflows/docker-ci.yml` |

---

## 3. Cakupan Tes Baru & Pembaruan pada `phase5xStageBAuthFoundation.test.ts`

1. **Test #3, #4, #5 & #6 (Skema & Rollback LIFO `016` -> `015`)**:
   - Memverifikasi seluruh tabel `ba_*` (`015`) dan `ba_session_assurance` (`016`), idempotensi migrasi berulang, proteksi `/app/applet/3000`, serta rollback LIFO `016` -> `015` yang mempertahankan data `service_orders` dan `operator_users`.
2. **Test #18 (Database Referential Integrity — Temuan 1)**:
   - Memverifikasi `PRAGMA foreign_key_list("ba_session_assurance")` ke `ba_session` dan `ba_user` (`ON DELETE CASCADE ON UPDATE CASCADE`).
   - Memverifikasi trigger SQLite pada `operator_users.auth_user_id`: `INSERT` / `UPDATE` nilai orphan ditolak (`FOREIGN KEY constraint failed`), `UPDATE ba_user.id` melakukan cascade (`ON UPDATE CASCADE`), dan `DELETE FROM ba_user` menegakkan `ON DELETE SET NULL` tanpa menghapus baris `operator_users`.
   - Memverifikasi precondition `016` menolak migrasi jika terdapat baris `auth_user_id` yatim, rollback `016` menjaga 4 kolom aditif tetap utuh, serta `POSTGRES_PHASE5X_ADDITIVE_DDL` memuat constraint FK dan rollback pendamping.
3. **Test #19, #20 & #21 (Passkey WebAuthn + MFA Assurance + Reautentikasi + Identity Gating — Temuan 4)**:
   - Memverifikasi registrasi Passkey ditolak (`403 MFA_ASSURANCE_REQUIRED`) sebelum TOTP diverifikasi.
   - Menjalankan aktivasi TOTP (`/two-factor/enable` + `/two-factor/verify-totp`), memverifikasi `two-factor/disable` diblokir (`403 MFA_POLICY_MANDATORY`), lalu mendaftarkan Passkey ES256 (WebAuthn `P-256` nyata via `node:crypto`).
   - Melakukan login via Passkey (`/passkey/verify-authentication` dengan flag `UV=1`) dan membuktikan response menandai `authMethod: 'passkey'`, `mfaVerified: false`, `mfaAssuranceRequired: true`, `mfaSatisfied: false`, `userVerificationSatisfiesMfa: false`.
   - Membuktikan sesi Passkey-only ditolak `403 MFA_ASSURANCE_REQUIRED` pada `list-user-passkeys`, `generate-register-options`, `update-passkey`, `delete-passkey`, `change-password`, `two-factor/get-totp-uri`, dan `two-factor/generate-backup-codes`.
   - Melakukan step-up TOTP pada sesi Passkey yang sama (`/two-factor/verify-totp`) hingga status berubah menjadi `passkey_totp`, `mfaVerified: true`, `mfaSatisfied: true`, dan `list-user-passkeys` mengembalikan `200 OK`.
   - Menguji kedaluwarsa jendela reautentikasi (> 10 menit), memverifikasi penolakan `403 REAUTHENTICATION_REQUIRED` pada `update-passkey` dan `delete-passkey`, penolakan `401` pada kredensial salah di `/api/auth/ksb/reauthenticate`, pemulihan jendela reautentikasi lewat password maupun TOTP (`200`), dan keberhasilan `update-passkey` & `delete-passkey`.
   - Memverifikasi penolakan `403 ACCOUNT_DISABLED` untuk operator nonaktif (baik pada sesi berjalan maupun saat login Passkey) serta `403 TECHNICIAN_ROLE_FORBIDDEN` untuk peran `technician`.
