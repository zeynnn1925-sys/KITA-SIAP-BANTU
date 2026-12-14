# Phase B Source-Level Change Inventory

**Project**: KITA SIAP BANTU (KSB)  
**Checkpoint**: Checkpoint 1 (Phase B — Secret Management & Startup Validation)  
**Status**: Provisionally Approved (preserved intact prior to Phase C modifications)

---

## 1. Runtime & Backend Source Modifications

| File | Symbols Modified / Added | Source-Level Behavioral Change |
|---|---|---|
| `server/security/startupConfig.ts` | `ALLOWED_REQUEST_LOG_LEVELS`, `ALLOWED_STORAGE_PROVIDERS`, `resetStartupConfigWarningsForTest`, `resolveRequestLogLevelConfig`, `resolveStorageProviderMode`, `validateStartupEnumConfig`, `assertProductionSecurityConfig` | Added strict allowlist validation for `KSB_REQUEST_LOG_LEVEL` (`info`, `warn`, `error`, `silent`) and `KSB_STORAGE_PROVIDER` (`local`, `gcs`) with fail-fast throws in production and one-time `console.warn` fallbacks in non-production. Tightened `KSB_ADMIN_BOOTSTRAP_TOKEN` so any non-empty token `< 16` chars fails in production regardless of passcode/hash state. |
| `server/auth/betterAuth.ts` | `PUBLIC_SUFFIX_DISALLOWLIST`, `isPrivateOrLocalHostname`, `parseStrictOriginUrl`, `isPublicSuffixHostname`, `isOriginHostCompatibleWithRpId`, `validatePasskeyRpIdCandidate`, `resolveBetterAuthSecret`, `resolveBetterAuthBaseUrl`, `resolveBetterAuthTrustedOrigins`, `resolveBetterAuthExactOrigins`, `resolvePasskeyRpId`, `validateBetterAuthSecurityConfig`, `createBetterAuthConfig` | Removed `KSB_SESSION_SECRET` HMAC derivation fallback; enforced independent `BETTER_AUTH_SECRET >= 32` chars and distinctness from `KSB_SESSION_SECRET` in production. Removed silent `PUBLIC_APP_URL` fallback; required origin-only HTTPS `BETTER_AUTH_URL` in production rejecting local/private/loopback/IP/userinfo/path/query/fragment URLs. Removed `\|\| process.env.VITEST === 'true'` trusted-origin bypass and added strict comma-token parsing without wildcards. Added RFC 1123 hostname, PSL/Cloud Run suffix, and origin-compatibility validation for `BETTER_AUTH_RP_ID`. |
| `server/security/logger.ts` | `logEvent` | Replaced silent `.toLowerCase()` fallback on `KSB_REQUEST_LOG_LEVEL` with `resolveRequestLogLevelConfig(...)`. |
| `server/storage/storageProvider.ts` | `resolveActiveStorageProvider` | Replaced silent `.toLowerCase()` fallback on `KSB_STORAGE_PROVIDER` with `resolveStorageProviderMode(...)`. |
| `server.ts` | `createApp` | Wired `validateStartupEnumConfig(IS_PROD)` and passed `trustedOriginsRaw` and `rpId` into `validateBetterAuthSecurityConfig(...)`. |

---

## 2. Test Suite Additions & Fixture Updates

| File | Scope of Change |
|---|---|
| `tests/unit/phaseBEnvValidation.test.ts` *(new)* | 12 unit & `createApp` tests verifying secret separation, secret non-exposure in error messages, canonical `BETTER_AUTH_URL`, trusted origins & `VITEST` non-bypass, `BETTER_AUTH_RP_ID` PSL/Cloud Run/origin checks, and `KSB_REQUEST_LOG_LEVEL`/`KSB_STORAGE_PROVIDER` enum validation. |
| `tests/helpers/testEnv.ts` | Added `PORT`, `PUBLIC_APP_URL`, `KSB_REQUEST_LOG_LEVEL`, `KSB_STORAGE_PROVIDER`, and `BETTER_AUTH_*` env key isolation and reset of `resetBetterAuthDevSecretForTest()` & `resetStartupConfigWarningsForTest()`. |
| `tests/integration/adminBootstrap.test.ts` | Retained negative fail-fast tests (expanded for `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`) and added valid synthetic Better Auth env vars to positive production test. |
| `tests/integration/productionBuildSmoke.test.ts` | Cleared `BETTER_AUTH_*` in negative spawn test and provided synthetic `BETTER_AUTH_SECRET` & `BETTER_AUTH_URL` for compiled `dist-server/server.mjs` smoke test. |
| `tests/integration/gracefulShutdown.test.ts` | Provided synthetic `BETTER_AUTH_SECRET` & `BETTER_AUTH_URL` for child-process production shutdown tests. |
| `tests/integration/phase5xStageBAuthFoundation.test.ts` | Updated `isProd: true` tests (11, 12–13, 15–17) with independent `BETTER_AUTH_SECRET` and HTTPS `BETTER_AUTH_URL`, and added empty/missing `BETTER_AUTH_SECRET` negative test. |
| `tests/integration/phase4BackupEndpoints.test.ts`, `tests/integration/phase4LedgerAndInvoice.test.ts`, `tests/integration/phase4RbacAuth.test.ts`, `tests/integration/phase4MediaUpload.test.ts`, `tests/integration/bookingValidationAndState.test.ts`, `tests/integration/operationalPolicies.test.ts`, `tests/integration/securityHardening2B.test.ts`, `tests/integration/techTokens.test.ts`, `tests/integration/rateLimitBypass.test.ts`, `tests/db/adisBusinessIntelligence.test.ts`, `tests/db/backupAndSheetsImport.test.ts`, `tests/db/immutabilityAndBackupSecurity.test.ts`, `tests/sentinel/ksbSentinel.test.ts` | Added synthetic independent `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` to `beforeEach` fixtures for `createApp({ isProd: true })` tests. |
