# Phase D Pre-Implementation Readiness Report (Checkpoint 3 Gate)

**Project:** KITA SIAP BANTU (KSB)  
**Gate:** Checkpoint 3 -> Phase D Controlled Implementation Authorization  
**Execution Mode:** Read-Only & Design-Only Audit Completed (**Zero** edits to source code, environment files, secrets, backups, migrations, or preview DB).

---

## 1. Executive Decision

### **RECOMMENDATION: GO (CONDITIONAL ON PHASE D SCOPE CONTROLS)**

All design ambiguities identified across Phase C persistence boundaries (`PHASE_C_FINAL_GAP_ASSESSMENT.md`), production backup encryption (`CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN_REVISION.md`), and Better Auth secret rotation & MFA governance (`CHECKPOINT_3_BETTER_AUTH_DESIGN_REVISION.md`) have been resolved against the actual codebase and installed `better-auth@1.7.30` / `@better-auth/passkey@1.7.30` internals.

Phase D controlled implementation is **safe to authorize** provided it executes strictly in the sequence below, preserves fail-closed production invariants (no `VITEST` bypasses), keeps existing admin authentication and Google Sheets integration intact, and leaves `/app/applet/3000/ksb_ops.sqlite` and `/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json` completely untouched.

---

## 2. Consolidated Resolved Findings (Checkpoint 3 Design Corrections)

### 2.1 Task 1 — Phase C Sentinel Persistence & Direct Console Logging Gaps
- **Resolved (`PC-GAP-01`)**: `appendSentinelAuditTrail()` (`sentinelStore.ts:245-295`) now has an explicit canonical `eventType` allowlist design covering all 15 static and bounded dynamic values (`SECURITY_ALERT_<CATEGORY>`, `NOTIFICATION_<CHANNEL>_<STATUS>`) with pre-SQL sanitization/rejection before permanent `BEFORE UPDATE/DELETE` append-only writes.
- **Resolved (`PC-GAP-02`)**: `insertRemediationAction` & `updateRemediationAction` (`sentinelStore.ts:593-700`, `remediationExecutor.ts:315-336`) design enforces sanitization/validation of `actionKey`, `requestedBy`, and `approvedBy` even on policy-rejected `UNKNOWN_ACTION` / `FORBIDDEN_OPERATION` writes.
- **Resolved (`PC-GAP-03` & `PC-GAP-07`)**: All remaining direct `console.error(..., err)` / `console.warn(...)` sinks (`server/db/backup.ts:375,384`, `server/integrations/googleSheetsMirror.ts:389`, `server/security/startupConfig.ts:45`, `server/auth/betterAuth.ts:400`) are mapped to `logEvent(...)` so 100% of error telemetry flows through `redaction.ts`.
- **Resolved (`PC-GAP-04`, `PC-GAP-05`, `PC-GAP-06`)**: Defined store-layer allowlists and sanitizers for `setSentinelPolicyValue`, `enqueueRetryJob`/`requeueDeadLetterJob` (`jobType`), `runIsolatedRecoverySimulation` error details (`reliability.ts:429`), `insertIncident`, `updateIncidentFields`, and `insertSecurityAlert`.

### 2.2 Task 2 — Production Backup Encryption Architecture
- **Resolved (Plaintext Temp Exposure & `unlink` Caveats)**: Staging uses `/dev/shm` volatile RAM first (`statfsSync` capacity guard), falls back to isolated `0o700` `os.tmpdir()` (never `<dataDir>/backups/`), executes best-effort zero-overwrite + `fsync` before `unlink` with explicit documentation of COW/SSD FTL caveats, and requires host/PD encryption at rest in production.
- **Resolved (Bounded vs. Chunked Streaming AEAD)**: Logical CRM JSON keeps bounded single-shot `ksb-backup-enc-v2` (hard cap `32 MiB`); physical SQLite snapshots use constant-memory (`~2–4 MiB` heap) `ksb-sqlite-enc-v2` chunked `256 KiB` AES-256-GCM framing with per-chunk nonce (`baseNonce XOR chunkIdx`) and AAD (`headerSha256 || chunkIdx || isFinal`) to prevent reordering and truncation under Cloud Run's `512Mi` RAM ceiling.
- **Resolved (Strict Keyring Grammar)**: Formal ABNF for `KSB_BACKUP_ENCRYPTION_KEYS` supporting `hex:<64>`, canonical `base64:<44>`, and entropy-checked `>= 32`-char raw secrets, rejecting unknown prefixes, duplicate `kid`/key material, and cross-secret reuse.
- **Resolved (KMS-Unavailable DR & Scope Boundaries)**: Local/offline `KSB_BACKUP_ENCRYPTION_KEYS` recovery remains independent of Cloud KMS; off-site tier specifies 30-day KMS destruction delay + optional dual-wrap offline recovery public key + split-custody escrow; logical vs. physical recovery tables and 6-stage same-mount atomic `.sqlite.enc` replacement with pre-swap `PRAGMA integrity_check` + `foreign_key_check` are fully specified.
- **Resolved (v1 & Plaintext Compatibility)**: Historical `ksb-backup-enc-v1` (using v1 `scryptSync(rawEntry, 'ksb-backup-aes-gcm-v1', 32)`) and `/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json` remain intact and readable, while `isProd === true` fails closed on missing backup keys and rejects plaintext imports unless an explicit audited override is supplied.

### 2.3 Task 3 — `BETTER_AUTH_SECRETS` Rotation, Ciphertext Migration & MFA Governance
- **Resolved (Explicit Keyring Parsing)**: Defined fail-closed `BETTER_AUTH_SECRETS` ABNF parser (`<ver>:<secret>,...`), entropy & key-separation enforcement, and explicit `secrets` + `secret` injection into `betterAuth(...)` so Better Auth (`create-context.mjs:70`) never consumes unvalidated env vars.
- **Resolved (`legacySecret` & `secretConfig` Semantics)**: Documented exact `better-auth@1.7.30` split between `ctx.context.secret` (`secrets[0].value` for cookies & `trust_device` HMACs) and `secretConfig` (`keys` map + `legacySecret` for XChaCha20-Poly1305 `$ba$<v>$<hex>` and bare-hex decryption).
- **Resolved (Ciphertext Migration)**: Designed dry-run-validated, CAS-guarded `migrateBetterAuthEncryptedRows()` across `ba_two_factor.{secret,backupCodes}` and `ba_account.{accessToken,refreshToken,idToken}` with roundtrip verification.
- **Resolved (Atomic MFA Reset & `ba_verification` Token Shapes)**: Specified single-transaction `revokeAllMfaAndSessionsTx()` covering `ba_two_factor`, `ba_user`, `ba_session_assurance`, `ba_session`, and `ba_verification` (`trust-device-%`, `2fa-%`, and matched `2fa-attempts-2fa-%`).
- **Resolved (Post-Passkey `isSignIn` Lockout Bug Found in `better-auth@1.7.30`)**: Verified in `totp/index.mjs:149-167`, `backup-codes/index.mjs:205-220`, and `verify-two-factor.mjs:104-118` that Passkey sessions skip Better Auth's `assertTwoFactorNotLocked` / `recordTwoFactorFailure`. Designed KSB pre/post wrapper enforcement around `/two-factor/verify-totp` and `/two-factor/verify-backup-code` to enforce persistent `ba_two_factor.lockedUntil` lockout equally for Passkey step-up!

---

## 3. Remaining Risks & Explicitly Deferred Scope

| Item | Classification | Target Phase | Rationale |
|---|---|---|---|
| **Universal Better Auth enforcement across `/api/admin/*` (`requireAdminAuth` cutover)** | Deferred Architectural Scope | **Stage C** | Currently `/api/admin/*` (`server.ts:1259-1314`) uses legacy `ksb_admin_session`; Stage B/Phase D intentionally keeps Better Auth isolated while hardening auth foundation. |
| **One-way hashed backup-code storage (`customBackupCodesFn`)** | Residual Defense-in-Depth | **Stage C** | Better Auth defaults to `storeBackupCodes: 'encrypted'`; Phase D mitigates this via separated backup keys (`KSB_BACKUP_ENCRYPTION_KEYS !== BETTER_AUTH_SECRETS`) and atomic compromise resets. |
| **Non-unique `ba_two_factor.userId` index in `015`** | Minor Schema Polish | **Stage C** | Better Auth queries via `findOne`; additive `CREATE UNIQUE INDEX` can be safely added after verifying zero duplicate `userId` rows. |
| **GCP Cloud KMS / GCS / Secret Manager / Cloud Run deployment provisioning & `cloudrun.service.yaml` update** | Deferred Infrastructure | **Phase E / Phase F** | Blocked on owner GCP billing/IAM provisioning; deployment configs (`deploy/*`, `.env.example`) remain untouched in Phase D. |
| **Distributed Redis rate limiter & SSE fan-out (`maxScale > 1`)** | Deferred Infrastructure | **Phase F+** | Cloud Run template safely caps `maxScale: "1"` until Memorystore Redis is provisioned. |

---

## 4. Required Phase D Implementation Sequence

Execute in strict dependency order (no skipping earlier security layers):

1. **Step 1 — Redaction & Logger Sink Expansion**:
   - Add `KSB_BACKUP_ENCRYPTION_KEYS` (with comma/`kid:` inner-segment parsing) to `server/security/redaction.ts`.
   - Replace direct `console.error` / `console.warn` calls in `server/db/backup.ts`, `server/integrations/googleSheetsMirror.ts:389`, `server/security/startupConfig.ts:45`, and `server/auth/betterAuth.ts:400` with `logEvent()`.
2. **Step 2 — Sentinel Store Validation & Allowlist Hardening (`PC-GAP-01..06`)**:
   - Add canonical allowlists (`SENTINEL_AUDIT_EVENT_TYPES`, `SENTINEL_ALLOWED_JOB_TYPES`, `SENTINEL_POLICY_KEY_PATTERN`) and store-boundary actor/action/detail sanitizers in `server/sentinel/sentinelTypes.ts`, `sentinelStore.ts`, `remediationExecutor.ts`, and `reliability.ts`.
3. **Step 3 — Backup Keyring Parser & Production Startup Gate**:
   - Implement strict ABNF keyring parser + entropy/cross-secret validation for `KSB_BACKUP_ENCRYPTION_KEYS` / `KSB_BACKUP_ENCRYPTION_KEY`.
   - Update `assertProductionSecurityConfig()` (`startupConfig.ts`) and `server.ts` so `isProd: true` fails closed if neither valid `KSB_BACKUP_ENCRYPTION_KEYS` nor valid `KSB_BACKUP_ENCRYPTION_KEY` is configured (`>= 32` chars or `hex:`/`base64:` 256-bit).
4. **Step 4 — `ksb-backup-enc-v2` (Logical), `ksb-sqlite-enc-v2` (Chunked Streaming), & Temp Containment**:
   - Implement `ksb-backup-enc-v2` (HKDF-SHA256 / scrypt-v1 + metadata AAD + `v1` legacy read compatibility).
   - Implement `/dev/shm`-prioritized `VACUUM INTO` staging + streaming chunked `ksb-sqlite-enc-v2` for `createPreRestoreSnapshot()` + best-effort overwrite cleanup + staged physical `.sqlite.enc` restore/verify helper (`PRAGMA integrity_check` & `foreign_key_check`).
   - Enforce fail-closed plaintext refusal in `runDailyBackupIfNeeded()` and `POST /api/admin/backup/import` when `isProd === true` (with explicit audited legacy override flag on import).
5. **Step 5 — `BETTER_AUTH_SECRETS` Validator, Post-Passkey Lockout Guard, Migration & Atomic MFA Reset**:
   - Implement `parseAndValidateBetterAuthSecrets()` in `server/auth/betterAuth.ts` (entropy + uniqueness + cross-secret separation against session & backup keys) and pass explicit `secrets` + `secret` to `betterAuth(...)`.
   - Add persistent `ba_two_factor.lockedUntil` / `failedVerificationCount` lockout enforcement in `server.ts` around `/api/auth/two-factor/verify-totp` & `/verify-backup-code` when `preSession` exists (closing the verified `isSignIn = false` Passkey bypass).
   - Implement `migrateBetterAuthEncryptedRows()` (CAS dry-run + commit + SQL pre-retirement verification helper) and `revokeAllMfaAndSessionsTx()` (atomic reset across `ba_two_factor`, `ba_user`, `ba_session`, `ba_session_assurance`, and `ba_verification` `trust-device-%` / `2fa-%` / `2fa-attempts-%`).
6. **Step 6 — Verification Suite & Final Checks**:
   - Update existing test helpers (`tests/helpers/testEnv.ts` and any `createApp({ isProd: true })` tests) with valid synthetic `KSB_BACKUP_ENCRYPTION_KEYS` / `BETTER_AUTH_SECRETS` while adding negative fail-closed tests.
   - Run full `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, and verify preview DB `/app/applet/3000/ksb_ops.sqlite` remains untouched.

---

## 5. Files Expected to Change in Phase D

| Action | File Path | Scope Summary |
|---|---|---|
| Modify | `server/security/redaction.ts` | Add `KSB_BACKUP_ENCRYPTION_KEYS` outer & inner segment redaction |
| Modify | `server/security/startupConfig.ts` | Fail-closed prod backup key requirement (`>= 32` chars / `hex:` / `base64:`), entropy, key separation, migrate `console.warn` -> `logEvent` |
| Modify | `server/integrations/googleSheetsMirror.ts` | Line `389` only: replace raw `console.error` with redacted `logEvent` (no Sheets sync changes) |
| Modify | `server/sentinel/sentinelTypes.ts` | Define `SentinelAuditEventType` and `SentinelAllowedJobType` union constants |
| Modify | `server/sentinel/sentinelStore.ts` | Enforce `eventType` allowlist, actor/action/policy key validation & sanitization |
| Modify | `server/sentinel/reliability.ts` | Enforce `jobType` allowlist & `sanitizeTelemetryString` in recovery drill |
| Modify | `server/db/backup.ts` | Strict keyring parser, `ksb-backup-enc-v2`, chunked `ksb-sqlite-enc-v2`, `/dev/shm` staging, `v1` compat, physical restore verify, `logEvent` |
| Modify | `server/auth/betterAuth.ts` | Explicit `BETTER_AUTH_SECRETS` parser/validator, `secrets` pass-through, `logEvent` |
| Create/Modify | `server/auth/secretRotation.ts` *(or helper in `server/auth/`)* | `migrateBetterAuthEncryptedRows()`, SQL key-retirement verification gates, `revokeAllMfaAndSessionsTx()` |
| Modify | `server.ts` | Wire `BETTER_AUTH_SECRETS` + `KSB_BACKUP_ENCRYPTION_KEYS` startup validation, post-Passkey 2FA lockout parity wrapper, prod plaintext import/export guards |
| Modify | `tests/helpers/testEnv.ts` & affected `isProd` tests | Synthetic backup & Better Auth keyring fixtures (zero `VITEST` bypasses) |
| Create | `tests/unit/phaseDBackupEncryption.test.ts` | Backup `BKP-01..BKP-10` verification suite |
| Create | `tests/unit/phaseDBetterAuthRotationAndMfa.test.ts` | Better Auth `BA-ROT-01..BA-ROT-10` & `PC-GAP` verification suite |

---

## 6. Database Impact Assessment

- **Schema Migrations Required in Phase D**: **NONE (`0` new migrations)**. All Better Auth tables (`015`: `ba_user`, `ba_session`, `ba_account`, `ba_verification`, `ba_two_factor`, `ba_passkey`, `ba_rate_limit`) and assurance/referential integrity (`016`: `ba_session_assurance` + triggers) already exist cleanly in `phase5xAuthSqliteMigrations.ts` and `phase5xAuthPostgresSchema.ts`, including `ba_two_factor.failedVerificationCount` and `ba_two_factor.lockedUntil`.
- **Active Preview Database (`/app/applet/3000/ksb_ops.sqlite`)**: **Zero runtime mutations**. All tests operate strictly against isolated temporary SQLite databases via `setDbDataDirOverride`.
- **Historical Backup Preservation**: `/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json` remains completely unmodified.

---

## 7. Phase D Test Acceptance Criteria

All automated tests MUST pass using synthetic secrets only, with zero `VITEST` production validation bypasses:

1. **Sentinel & Logging Gap Tests (`PC-GAP`)**:
   - `appendSentinelAuditTrail()` rejects/flags invalid `eventType` outside allowlist and blocks secret-bearing strings from reaching `sentinel_audit_trail` or `audit_events`.
   - `insertRemediationAction` with `UNKNOWN_ACTION` / `FORBIDDEN_OPERATION` sanitizes `actionKey` and `requestedBy`.
   - `enqueueRetryJob` rejects unknown `jobType`; `setSentinelPolicyValue` rejects invalid keys/values.
   - Backup scheduler & Sheets enqueue error paths emit only redacted JSON via `logEvent` (no raw `Error` secrets to `console.error`).
2. **Backup Encryption Tests (`BKP-01`–`BKP-10`)**:
   - `createApp({ isProd: true })` fails closed if backup keys are absent, `< 32` chars, low-entropy, malformed (`KSB_BACKUP_ENCRYPTION_KEYS`), or equal to session/auth secrets.
   - `ksb-backup-enc-v2` produces unique `salt`/`iv`/`tag` per write, detects any tamper of `kid`/`salt`/`createdAt`/`artifactType`/`ciphertext` (AAD bound), and decrypts historical `ksb-backup-enc-v1` + rotated `kid`s cleanly.
   - `createPreRestoreSnapshot()` emits streaming chunked `ksb-sqlite-enc-v2` (`.sqlite.enc`), rejects truncated/reordered chunks, leaves zero residual `.sqlite.tmp` in staging/backups, and verifies `PRAGMA integrity_check = ok` + `foreign_key_check` before physical swap.
   - `runDailyBackupIfNeeded()` and `POST /api/admin/backup/import` enforce fail-closed encryption in `isProd: true` (unless explicit audited legacy override on import), and `redaction.ts` scrubs all `KSB_BACKUP_ENCRYPTION_KEYS` segments.
3. **Better Auth Rotation & MFA Tests (`BA-ROT-01`–`BA-ROT-10`)**:
   - `validateBetterAuthSecurityConfig({ isProd: true })` rejects malformed, duplicate-version, duplicate-secret, `< 32`-char, low-entropy, or cross-secret-reusing `BETTER_AUTH_SECRETS`.
   - TOTP & backup codes encrypted under `v1` (`$ba$1$...`) and bare-hex (`legacySecret`) verify cleanly after rotating `BETTER_AUTH_SECRETS="2:<S2>,1:<S1>"`; `migrateBetterAuthEncryptedRows()` converts bare-hex/`v1` -> `$ba$2$...` atomically via CAS and allows safe `legacySecret`/`v1` retirement once Gates 1–3 return `0`.
   - `v1` session cookies and `v1` `trust_device` cookies fail verification immediately on `v2` primary cutover (`ctx.context.secret = S2`), requiring clean re-auth / TOTP.
   - Passkey session (`mfaVerified: false`) stays blocked on sensitive endpoints AND enforces `ba_two_factor.lockedUntil` / `failedVerificationCount` lockout after 5 invalid TOTP or backup-code step-up attempts!
   - `revokeAllMfaAndSessionsTx()` atomically deletes `ba_two_factor`, clears `twoFactorEnabled`, deletes all `ba_session` + `ba_session_assurance`, deletes all `trust-device-%` / `2fa-%` / `2fa-attempts-%` rows in `ba_verification`, and appends immutable `audit_events`.

---

## 8. Rollback Procedures (If Phase D Regression Occurs)

1. **Application Code Rollback**: Revert Phase D commits cleanly; zero DB schema migrations were applied in Phase D, so Stage B binaries remain 100% schema-compatible.
2. **Backup Encryption Rollback**: Reorder `KSB_BACKUP_ENCRYPTION_KEYS` to `"<oldKid>:<oldKey>,<newKid>:<newKey>"` (keeping `<newKid>` so any post-cutover `.json.enc` or `.sqlite.enc` remains readable). If rolling back code to `v1` (`server/db/backup.ts`), restore pre-Phase-D `ksb-pre-restore-*` or keep `KSB_BACKUP_ENCRYPTION_KEY` populated for `v1` decryption.
3. **Better Auth Secret Rotation Rollback**: Reorder `BETTER_AUTH_SECRETS` to `"<oldVer>:<S_old>,<newVer>:<S_new>"` — **never** delete `<newVer>` once any `$ba$<newVer>$` row has been written, unless simultaneously restoring the entire database from pre-rotation `.sqlite.enc` or Cloud SQL PITR.
4. **Database Emergency Recovery**: If DB corruption occurs in non-preview storage, execute the 6-stage staged `.sqlite.enc` swap (`Section 7.2` of `CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN_REVISION.md`) after verifying `PRAGMA integrity_check === 'ok'` and `PRAGMA foreign_key_check` is empty.
