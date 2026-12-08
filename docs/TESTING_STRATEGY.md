# TESTING STRATEGY — KITA SIAP BANTU

**Versi Dokumen:** Phase 2B (2026-12-05)

---

## 1. Tujuan & Prinsip Isolasi

1. **Zero Touch pada Database Preview/Operasional:** Seluruh tes SQLite & server mengarahkan penyimpanan ke direktori temporer `os.tmpdir()/ksb-p2a-test-*` lewat `setDbDataDirOverride()` dan membersihkan seluruh file sementara di `afterEach`.
2. **Isolasi Worker:** Vitest menjalankan setiap file tes pada worker terpisah agar cache modul auth/rate limiter dan koneksi SQLite tidak bocor antar suite.
3. **Verifikasi Perilaku Nyata:** Endpoint Express diuji langsung lewat `createApp()` + `supertest`; modul frontend React (`useOpsStore`, `MasterTariffSheet`) diuji pada `jsdom` dengan `@testing-library/react`.

---

## 2. Lapisan Suite Pengujian (`13` Files, `40` Tests)

| Lapisan | File Test | Fokus Uji |
| :--- | :--- | :--- |
| **Unit (`node`)** | `tests/unit/rateLimiter.test.ts` | Sliding window, TTL `prune()`, batas `maxEntries` LRU, proteksi lockout |
| **Unit (`node`)** | `tests/unit/authSecurity.test.ts` | Validasi startup produksi fail-fast, hashing `scryptSync`, isolasi cipher key teknisi |
| **Unit (`node`)** | `tests/unit/sheetsCsvSecurity.test.ts` | Netralisasi formula CSV & Sheets, `valueInputOption=RAW`, write-first sync, `A1:Z` range, escaping Drive query |
| **Integration (`node`)** | `tests/integration/rateLimitBypass.test.ts` | Anti-bypass `X-Forwarded-For` pada topologi langsung & reverse proxy lintas 7 endpoint sensitif |
| **Integration (`node`)** | `tests/integration/adminBootstrap.test.ts` | Bootstrap admin 1x pakai di produksi vs flow setup dev lokal |
| **Integration (`node`)** | `tests/integration/techTokens.test.ts` | Anti auto-mint pada GET, pencabutan & rotasi token lintas sesi admin, scrub backup |
| **Integration (`node`)** | `tests/integration/securityHardening2B.test.ts` | Cookie `SameSite=Strict` produksi, header keamanan & CSP per rute, blokir `*.html`, CSRF, min passcode 8 char & lockout ganti passcode, `/api/ready`, error masking & redaksi log |
| **Integration (`node`)** | `tests/integration/bookingValidationAndState.test.ts` | Whitelist `isTest`, idempotency scoped & `409` konflik, validasi tanggal WIB & kapasitas slot atomik paralel, state machine order/pembayaran, mirror guard portal teknisi |
| **Integration (`child`)** | `tests/integration/gracefulShutdown.test.ts` | Proses server terpisah (`SIGTERM` & `SIGINT`): stop scheduler, close HTTP idle sockets, checkpoint WAL SQLite, exit `0` & `PRAGMA integrity_check === 'ok'` |
| **Database (`node`)** | `tests/db/backupAndSheetsImport.test.ts` | Snapshot `VACUUM INTO`, rollback atomik restore penuh vs non-destructive Google Sheets merge |
| **Database (`node`)** | `tests/db/adisAndBackup2B.test.ts` | Eksklusi `is_test = 1` pada ADIS, audit log rotasi/pencabutan bebas token mentah, `PRAGMA integrity_check`, penamaan backup WIB, retry antrean dead-letter & mirror server |
| **Database (`node`)** | `tests/db/immutabilityAndBackupSecurity.test.ts` | Immutability `audit_events` (`DB-03`), trigger & guard pembayaran/pembatalan (`DB-04`), enkripsi AES-256-GCM `.json.enc` + `0o600` (`SEC-10`), & scope OAuth minimal (`SEC-08`) |
| **Frontend (`jsdom`)** | `tests/frontend/opsStoreAndTariff.test.tsx` | Rollback state optimistik `useOpsStore` tanpa fallback `'local'`, kunci klik ganda `inFlightKeysRef`, buffered edit Master Tarif (`Simpan Perubahan` / `Batal`) |

---

## 3. Perintah Validasi & CI Pipeline

- **Unit + Integration + DB + Frontend Tests:** `npm test` (`vitest run`)
- **Typecheck:** `npm run lint` (`tsc --noEmit`)
- **Multi-Entry Production Build:** `npm run build` (`vite build`)
- **Supply Chain Audit:** `bun audit`
- **CI Workflow:** `.github/workflows/ci.yml` mengeksekusi `npm run lint`, `npm test`, dan `npm run build` otomatis pada Node 22.
