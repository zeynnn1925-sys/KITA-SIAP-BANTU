# RBAC PERMISSION MATRIX (CANDIDATE)
## KITA SIAP BANTU — Memerlukan Persetujuan Pemilik Usaha (`GAP-10`)

**Referensi Implementasi:** `CANDIDATE_ROLE_PERMISSIONS` di `/server/security/rbacPolicy.ts`.  
**Status:** `OWNER DECISION REQUIRED` (belum diaktifkan ke rute `/api/admin/*` aktif).

---

## 1. Definisi Kandidat Role

| Role | Deskripsi Operasional |
|---|---|
| `owner` | Pemilik bisnis. Kontrol penuh termasuk persetujuan refund, pengelolaan backup terenkripsi, penetapan role `owner`, dan manajemen seluruh sistem. |
| `administrator` | Manajer operasional senior. Dapat mengelola order, tarif, teknisi, integrasi, dan menetapkan role staf operasional/CS/keuangan (bukan `owner`). |
| `finance` | Staf keuangan. Fokus pada pencatatan pembayaran, persetujuan refund/adjustment di ledger, melihat margin/fee, dan audit trail. Tidak mengubah jadwal/teknisi/tarif. |
| `customer_service` | Admin penerimaan order. Dapat membaca order, membuat order baru, mengedit data pelanggan/alamat, dan menjadwalkan teknisi awal. Tidak bisa refund, hapus/batal order, ubah tarif, atau akses backup. |
| `operations` | Dispatcher lapangan. Mengelola penugasan teknisi, jadwal, dan daftar mitra teknisi tanpa akses persetujuan refund atau ekspor backup penuh. |
| `technician` | Mitra teknisi lapangan. Hanya boleh melihat & memperbarui tugas yang ditugaskan kepadanya via token terisolasi (`/t/:token`), tanpa data harga/margin. |

---

## 2. Matriks Izin (15 Scope Permission)

| Permission Key | `owner` | `administrator` | `finance` | `customer_service` | `operations` | `technician` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| `orders.read` | ALLOW | ALLOW | ALLOW | ALLOW | ALLOW | DENY (scoped task only) |
| `orders.create` | ALLOW | ALLOW | DENY | ALLOW | DENY | DENY |
| `orders.edit` | ALLOW | ALLOW | DENY | ALLOW | ALLOW | DENY |
| `orders.cancel` | ALLOW | ALLOW | DENY | DENY | DENY | DENY |
| `orders.assign_technician` | ALLOW | ALLOW | DENY | ALLOW | ALLOW | DENY |
| `orders.view_financials` | ALLOW | ALLOW | ALLOW | DENY | DENY | DENY |
| `orders.payment_record` | ALLOW | ALLOW | ALLOW | DENY | DENY | DENY |
| `orders.refund_approve` | ALLOW | DENY | ALLOW | DENY | DENY | DENY |
| `tariffs.manage` | ALLOW | ALLOW | DENY | DENY | DENY | DENY |
| `technicians.manage` | ALLOW | ALLOW | DENY | DENY | ALLOW | DENY |
| `integrations.manage` | ALLOW | ALLOW | DENY | DENY | DENY | DENY |
| `backups.manage` | ALLOW | DENY | DENY | DENY | DENY | DENY |
| `audit.read` | ALLOW | ALLOW | ALLOW | DENY | DENY | DENY |
| `users.manage_roles` | ALLOW | ALLOW (non-owner) | DENY | DENY | DENY | DENY |
| `tech.task_update` | ALLOW | DENY | DENY | DENY | DENY | ALLOW (own order) |

---

## 3. Catatan Pemisahan Tugas (Separation of Duties)

- `customer_service` **tidak** merangkap `orders.refund_approve` atau `orders.cancel` untuk mencegah penghapusan/pembatalan order fiktif tanpa persetujuan atasan/keuangan.
- `backups.manage` dibatasi hanya untuk `owner` karena ekspor cadangan mengandung seluruh data PII pelanggan & riwayat transaksi bisnis.
- `administrator` boleh mengelola role operasional, namun secara teknis diblokir dari pengangkatan `owner` oleh `assertRoleAssignmentAllowed()`.
