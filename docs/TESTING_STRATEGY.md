# TESTING STRATEGY — KITA SIAP BANTU

**Versi Dokumen:** Post-Phase D1 Reconciliation (2026-12-14)

---

## 1. Tujuan & Prinsip Isolasi

1. **Zero Touch pada Database Preview/Operasional:** Seluruh tes SQLite & server mengarahkan penyimpanan ke direktori temporer `os.tmpdir()/ksb-*-test-*` lewat `setDbDataDirOverride()` (`tests/helpers/testEnv.ts`) dan membersihkan seluruh file sementara di `afterEach`. Guard `isProtectedLivePreviewPath()` memblokir mutasi/migrasi di `/app/applet/3000/`.
2. **Isolasi Worker:** Vitest menjalankan setiap file tes pada worker terpisah agar cache modul auth, rate limiter, startup warning, dan koneksi SQLite tidak bocor antar suite.
3. **Verifikasi Perilaku Nyata:** Endpoint Express diuji langsung lewat `createApp()` + `supertest`; modul frontend React (`useOpsStore`, `MasterTariffSheet`) diuji pada `jsdom` dengan `@testing-library/react`. Tanggal operasional pada suite auth menggunakan helper dinamis `addDaysToDateISO(getJakartaTodayISO(), ...)` agar tidak kadaluwarsa lintas hari WIB.

---

## 2. Lapisan Suite Pengujian (`30` Test Files, `126` Tests + `1` Test Helper)

| Lapisan | File Test | Fokus Uji |
| :--- | :--- | :--- |
| **Helper** | `tests/helpers/testEnv.ts` | Utilitas direktori DB uji terisolasi & environment sintetis per suite |
| **Unit (`node`)** | `tests/unit/rateLimiter.test.ts` | Sliding window, TTL `prune()`, batas `maxEntries` LRU, proteksi lockout |
| **Unit (`node`)** | `tests/unit/authSecurity.test.ts` | Validasi startup produksi fail-fast, hashing `scryptSync`, isolasi cipher key teknisi |
| **Unit (`node`)** | `tests/unit/sheetsCsvSecurity.test.ts` | Netralisasi formula CSV & Sheets, `valueInputOption=RAW`, write-first sync, `A1:Z` range, escaping Drive query |
| **Unit (`node`)** | `tests/unit/phaseBEnvValidation.test.ts` | Validasi independen `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, `BETTER_AUTH_RP_ID`, penolakan `PUBLIC_APP_URL`, & fail-closed enum startup |
| **Unit (`node`)** | `tests/unit/phaseCLoggingAndSentinelRedaction.test.ts` | Redaksi `Error.message`/`stack`, nested object/array non-mutatif, secret redaction Sentinel & logger |
| **Unit (`node`)** | `tests/unit/phaseDRedactionAndLogging.test.ts` | Redaksi `KSB_BACKUP_ENCRYPTION_KEYS` / `BETTER_AUTH_SECRETS` & kanal log kritikal/security saat `KSB_REQUEST_LOG_LEVEL=silent` |
| **Security & Storage** | `tests/security/rbacPolicy.test.ts` | Matriks RBAC Phase 4 lintas role operasional |
| **Security & Storage** | `tests/storage/storageProvider.test.ts` | `LocalStorageProvider` aktif vs `GoogleCloudStorageProvider` fail-closed `BLOCKED` |
| **Sentinel** | `tests/sentinel/ksbSentinel.test.ts` | Deteksi anomali Sentinel, sanitasi payload AI, pembatasan policy & persistence |
| **Integration (`node`)** | `tests/integration/rateLimitBypass.test.ts`, `adminBootstrap.test.ts`, `techTokens.test.ts`, `securityHardening2B.test.ts`, `bookingValidationAndState.test.ts`, `operationalPolicies.test.ts` | Anti-bypass `X-Forwarded-For`, bootstrap token admin, token portal teknisi, CSRF/CSP/cookie, booking atomik WIB, kebijakan operasional |
| **Integration (`node`)** | `tests/integration/phase4RbacAuth.test.ts`, `phase4MediaUpload.test.ts`, `phase4LedgerAndInvoice.test.ts`, `phase4BackupEndpoints.test.ts`, `phase5xStageBAuthFoundation.test.ts` | RBAC & auth Phase 4, upload media, payment ledger & invoice, endpoint backup admin, fondasi Better Auth + TOTP/Passkey Stage B |
| **Integration (`child` & `build`)** | `tests/integration/gracefulShutdown.test.ts`, `productionBuildSmoke.test.ts` | Shutdown `SIGTERM`/`SIGINT` (`PRAGMA integrity_check === 'ok'`) & verifikasi smoke artifact `dist/` + `dist-server/server.mjs` |
| **Database (`node`)** | `tests/db/backupAndSheetsImport.test.ts`, `adisAndBackup2B.test.ts`, `immutabilityAndBackupSecurity.test.ts`, `phase3MigrationAndLedger.test.ts`, `phase4ConstraintsAndMigrations.test.ts`, `backupRecoveryPhase3.test.ts`, `adisBusinessIntelligence.test.ts` | `VACUUM INTO`, restore atomik vs merge Sheets, enkripsi AES-256-GCM (`ksb-backup-enc-v1`), immutability `audit_events`, migrasi Phase 3–4, agregasi ADIS |
| **Frontend (`jsdom`)** | `tests/frontend/opsStoreAndTariff.test.tsx` | Rollback state optimistik `useOpsStore` tanpa fallback `'local'`, kunci klik ganda `inFlightKeysRef`, buffered edit Master Tarif |

---

## 3. Perintah Validasi & CI Pipeline

- **Unit + Integration + DB + Frontend Tests:** `npm test` (`vitest run`)
- **Typecheck:** `npm run lint` (`tsc --noEmit`)
- **Multi-Entry Frontend + Server Production Build:** `npm run build` (`vite build && npm run build:server` -> menghasilkan `dist/` dan `dist-server/server.mjs`)
- **Supply Chain Audit:** `npm audit`
- **CI Workflow:** `.github/workflows/ci.yml` dan `.github/workflows/docker-ci.yml` mengeksekusi validasi build & image runtime di Node 22.
