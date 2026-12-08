# RBAC ARCHITECTURE (MULTI-OPERATOR ACCESS CONTROL)
## KITA SIAP BANTU — `GAP-10` Phase 3 Architecture

**Implementasi Modul Policy:** `/server/security/rbacPolicy.ts` (`RBAC_ENFORCEMENT_MODE = 'CANDIDATE_OWNER_APPROVAL_REQUIRED'`).  
**Status Saat Ini:** `DESIGN & UNIT-VERIFIED POLICY MODULE — NOT YET WIRED TO ACTIVE ROUTES (OWNER DECISION REQUIRED)`.  
**Aturan Kepatuhan:** Sesuai arahan Phase 3, sistem aktif (`/server.ts`, `/server/auth.ts`) tetap mempertahankan login admin tunggal sampai pemilik usaha menyetujui struktur role & matriks izin di `/docs/phase-3/RBAC_PERMISSION_MATRIX.md`.

---

## 1. Masalah Model Single-Passcode Saat Ini

Pada kondisi Phase 2B (`server/auth.ts`), seluruh akses `/api/admin/*` menggunakan 1 `admin_auth` passcode bersama:
- Tidak ada pemisahan akun per operator (akuntabilitas `actor` di `audit_events` hanya mencatat `'admin'` umum).
- Staf CS atau dispatcher yang hanya butuh menjadwalkan order otomatis memiliki akses penuh menghapus order, memodifikasi tarif, mengekspor backup, mengubah webhook, dan melakukan reset data uji.
- Jika satu staf keluar, seluruh admin harus mengganti passcode bersama.

---

## 2. Desain Model Pengguna, Role & Pencabutan Sesi

### A. Skema Target Tabel Operator (`operator_users` — Phase 4 / Pasca-Persetujuan)
- `id` (TEXT/UUID PK)
- `username` (TEXT UNIQUE)
- `display_name` (TEXT)
- `password_hash` (TEXT `scrypt` per-user salt)
- `role` (`owner` | `administrator` | `finance` | `customer_service` | `operations` | `technician`)
- `is_active` (BOOLEAN) — menonaktifkan akun seketika menolak seluruh request baru (`ACCOUNT_DISABLED`)
- `session_version` (INTEGER) — menaikkan `session_version` atau mengganti password otomatis mencabut semua cookie sesi aktif (`SESSION_REVOKED`)
- `created_at`, `updated_at`

### B. Prinsip Keamanan Otorisasi (`server/security/rbacPolicy.ts`)
1. **Default-Deny / Fail-Closed:** Peran tak dikenal, akun nonaktif (`!isActive`), atau token dengan `tokenSessionVersion !== currentSessionVersion` selalu ditolak (`401`/`403`).
2. **Backend Enforcement First:** Menyembunyikan tombol di UI React tidak pernah cukup. Setiap endpoint Express wajib memeriksa `assertAuthorized(actor, permission)`.
3. **Pencegahan Privilege Escalation (`assertRoleAssignmentAllowed`):**
   - Operator dilarang mengubah/menaikkan role dirinya sendiri.
   - Non-Owner (`administrator`) **dilarang keras** mengangkat siapa pun menjadi `owner` atau mengubah akun `owner`.
4. **Technician Scope Lock:** Role `technician` hanya diizinkan melakukan `tech.task_update` untuk `assignedOrderId` yang sesuai dengan token tugasnya dan tidak boleh membaca data keuangan order.
5. **Audit Trail Wajib:** Perubahan role, penonaktifan akun, pencabutan sesi, dan penolakan akses (`403`) menghasilkan event audit via `buildRbacAuditEvent()`.
