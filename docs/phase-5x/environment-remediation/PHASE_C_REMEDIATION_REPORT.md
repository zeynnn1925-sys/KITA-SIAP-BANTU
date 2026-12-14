# Phase C Remediation Report — Logger Security, Sentinel Redaction & Critical Security Telemetry

Project: **KITA SIAP BANTU (KSB)**  
Phase: **5X — Environment Security Remediation (Checkpoint 2 / Phase C)**  
Scope Boundary: **Phase C ONLY** (Better Auth flow, MFA assurance, Phase B validation, database migrations, `server/db/backup.ts`, Cloud Run deployment, Google OAuth & Google Sheets remain untouched; `/app/applet/3000/ksb_ops.sqlite` unchanged).

---

## 1. Files Modified & Created

### Created
- `server/security/redaction.ts` — Shared, leaf-level, non-mutating redaction engine (`SECRET_VALUE_PATTERNS`, `collectRuntimeSecrets`, `detectSecretsInString`, `redactSecretsInString`, `isSensitiveKeyName`, `redactSensitiveValue`).
- `tests/unit/phaseCLoggingAndSentinelRedaction.test.ts` — Dedicated Phase C test suite (6 test groups using synthetic secrets only, verifying zero leakage in stdout/stderr, DB persistence, external webhooks, and mocked Gemini AI payloads).
- `docs/phase-5x/environment-remediation/PHASE_C_REMEDIATION_REPORT.md` — This completion report.

### Modified
- `server/security/logger.ts` — Delegated `redactSensitive` to `redactSensitiveValue`; added `LogTelemetryChannel` (`'request' | 'lifecycle' | 'security' | 'critical'`) and `CRITICAL_SECURITY_EVENTS`; decoupled `'security'` and `'critical'` telemetry from `KSB_REQUEST_LOG_LEVEL=silent` and `VITEST` suppression while preserving Phase B invalid-enum validation; tagged `http_request` as `'request'`.
- `server/sentinel/sanitizer.ts` — Replaced duplicated pattern arrays and 5-var env list with `../security/redaction.ts`; layered PII masking (`08****`, email masking) and prompt-injection neutralization; fixed `sanitizeEvidenceObject` for `Error` and `Array` inputs without mutating originals.
- `server/sentinel/sentinelStore.ts` — Enforced persistence-boundary sanitization inside `appendSentinelAuditTrail`, `insertIncident`, `updateIncidentFields`, `insertSecurityAlert`, `insertRemediationAction`, `updateRemediationAction`, and `insertNotification`.
- `server/sentinel/securityDetector.ts` — Tagged `sentinel_security_alert` emission with `{ channel: 'security' }` and included sanitized summary metadata.
- `server/sentinel/sentinelCoordinator.ts` — Pre-sanitized `errorMessage` and `stackSummary` before passing to `diagnoseIncidentWithSentinel`, routed initial incident insert through `insertIncident`, and sanitized `closeIncidentByAdmin` notes.
- `server/sentinel/aiDiagnosisEngine.ts` — Added final defense-in-depth `detectSecretsInString` + `redactSecretsInString` check on `promptPayload` immediately before `ai.models.generateContent`.
- `server/sentinel/notificationService.ts` — Sanitized `affectedModule`, Telegram alert text (preserving line breaks), webhook/email POST bodies via `sanitizeEvidenceObject`, caught external fetch error messages (`err.message` containing Telegram bot URLs), and audit summaries.
- `server/sentinel/remediationExecutor.ts` — Sanitized `afterState`, `verification.detail`, `rollbackMsg`, `errMsg`, and admin rejection `reason` prior to persistence and audit logging.
- `server/sentinel/reliability.ts` — Sanitized `circuitBreakers.recordFailure` / `forceOpen` messages, `enqueueRetryJob` payloads, and `processRetryQueueTick` errors before writing `sentinel_retry_queue`, `sentinel_dead_letter_queue`, and `sentinel_audit_trail`.
- `server/auth.ts` — Hardened `recordRbacSecurityAuditEvent` to sanitize `actorUsername`, `targetId`, `summary`, and `metadata` before inserting into `audit_events` and emit `security_audit_event` on `{ channel: 'security' }`.
- `server.ts` — Updated centralized Express error handler to scan BOTH `err.message` and `err.stack` with `detectSecretExposure`, pass `error: err` and `stackSummary` through sanitization/redaction on `{ channel: 'critical' }`, and marked `backup_encryption_unconfigured` and `server_startup_failed` on `{ channel: 'critical' }`.

*(Preserved untouched: `docs/phase-5x/environment-remediation/PHASE_B_REMEDIATION_REPORT.md`, `docs/phase-5x/environment-remediation/PHASE_B_SOURCE_CHANGE_INVENTORY.md`, `server/auth/betterAuth.ts`, `server/db/backup.ts`, migrations, deploy files.)*

---

## 2. Findings Addressed

1. **Logger key and string coverage gaps**: `backupCodes`, `recoveryCode`, `totp`, `otp`, `otpauth://` URIs, `Cookie`/`Set-Cookie` headers, `ksb_ba.*`/`better-auth.*` session tokens, OAuth `ya29.`/`1//` tokens, query-string credentials, database connection URIs, PEM private keys, and service account JSON fields can appear in string values, error stacks, or headers even under non-sensitive property names.
2. **`Error` non-enumerable properties**: `Object.entries(err)` skipped `Error.message`, `Error.stack`, `Error.cause`, and custom non-enumerable properties attached to errors.
3. **Truncation-before-redaction & mutation risks**: Truncating raw strings before redaction risked leaving partial secrets or mis-scrubbing long payloads; naive recursive cloning risked crashing on circular references (`TypeError: Converting circular structure to JSON`).
4. **Sentinel runtime env coverage gaps**: `sanitizer.ts` previously scrubbed only 5 runtime env vars, missing `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS`, `KSB_ADMIN_BOOTSTRAP_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `KSB_GCS_CREDENTIALS_JSON`, `DATABASE_URL`, `KSB_SENTINEL_TELEGRAM_BOT_TOKEN`, `KSB_SENTINEL_WEBHOOK_URL`, `KSB_SENTINEL_EMAIL_RELAY_URL`, and dynamically discovered `*_SECRET` / `*_TOKEN` / `*_PASSWORD` / `*_API_KEY` / etc. environment variables.
5. **Sentinel pre-persistence / pre-external bypasses**: Caught Telegram `fetch()` errors (containing `https://api.telegram.org/bot<encoded_token>/...`), remediation errors/states, retry/DLQ payloads/errors, admin close/reject notes, `sentinelCoordinator` diagnosis inputs, `recordRbacSecurityAuditEvent`, and webhook POST payloads bypassed central sanitization.
6. **Blindness under `KSB_REQUEST_LOG_LEVEL=silent`**: Setting `KSB_REQUEST_LOG_LEVEL=silent` suppressed `sentinel_security_alert`, `better_auth_session_blocked`, `better_auth_api_error`, `unhandled_express_error`, `server_startup_failed`, and `security_audit_event`.

---

## 3. Root Causes

- **Split, shallow sanitization**: `logger.ts` only checked 10 key substrings via `Object.entries()` and ignored string patterns, while `sentinel/sanitizer.ts` duplicated a partial list of regexes and 5 env keys and converted `Error` objects into empty `{}` via `redactSensitive`.
- **Single log-level gate for all telemetry**: `logEvent()` applied `KSB_REQUEST_LOG_LEVEL` globally to both noisy HTTP access logs (`http_request`) and critical security/failure events.
- **Caller-dependent Sentinel sanitization**: Persistence helpers in `sentinelStore.ts` trusted callers (`notificationService.ts`, `remediationExecutor.ts`, `reliability.ts`, `sentinelCoordinator.ts`) to sanitize strings and payloads beforehand.

---

## 4. Redaction Architecture

- **Leaf Module (`server/security/redaction.ts`)**: Imports no logger, Sentinel, or DB modules, eliminating circular dependency risks so both `logger.ts` and `sentinel/sanitizer.ts` consume one canonical implementation.
- **Two-pass String Scrubbing (`redactSecretsInString`)**:
  1. **Runtime Secret Extraction (`collectRuntimeSecrets`)**: Dynamically collects values (and inner parsed credentials: `BETTER_AUTH_SECRETS` rotated segments, `GOOGLE_SERVICE_ACCOUNT_JSON` / `KSB_GCS_CREDENTIALS_JSON` `private_key` both unescaped & `\n`-escaped + `private_key_id` + `client_secret`, `DATABASE_URL` password + `?password=`, URL-encoded Telegram bot tokens, and non-`VITE_*` env vars matching sensitive suffixes), sorted longest-first, and scrubs before any truncation.
  2. **Pattern Matching (`SECRET_VALUE_PATTERNS`)**: Scrubs Google API keys, OAuth `ya29.` / `1//` tokens, Stripe/OpenAI prefixed keys, GitHub tokens, `otpauth://` URIs, Telegram bot URLs/tokens, Slack/Discord/Google Chat webhooks, DB/HTTP `user:pass@` URIs, multiline & escaped PEM private keys, service account JSON fields, `Bearer`/`Basic` auth headers, `Cookie:`/`Set-Cookie:` headers, query-string credentials, session cookies (`ksb_admin_session`, `ksb_ba.*`, `better-auth.*`), backup/recovery code arrays, and quoted/unquoted KV assignments (`totp`, `otp`, `backupCodes`, `recoveryCode`, `cookie`, `authorization`, etc.).
- **Structural Traversal (`redactSensitiveValue`)**:
  - Uses a `WeakSet<object>` cycle guard (`[CIRCULAR]`) and depth cap (`> 6 -> '[TRUNCATED]'`), constructing new plain return values with zero mutation of input objects.
  - Explicitly extracts `Error` `name`, `message`, `stack`, `cause`, and iterates `Object.getOwnPropertyNames(value)` so non-enumerable properties on errors and objects are safely redacted.
  - Safely handles `Array`, `Set`, `Map`, `Buffer`/TypedArrays (`[Binary len=...]`), `Date`, `RegExp`, and `URL`.

---

## 5. Sentinel & Telemetry Behavior

- **Channel Decoupling (`logger.ts`)**:
  - `'request'` (`http_request`, `malformed_json_payload`) and `'lifecycle'` (`server_listening`, `server_shutdown_*`) follow `KSB_REQUEST_LOG_LEVEL` (`silent`, `error`, `warn`, `info`) and Vitest info suppression.
  - `'security'` (`sentinel_security_alert`, `security_audit_event`, `better_auth_session_blocked`, `better_auth_api_error`, `better_auth_log` warn/error, `secret_exposure_blocked`) and `'critical'` (`unhandled_express_error`, `server_startup_failed`, `backup_encryption_unconfigured`) are always emitted and always redacted—even under `KSB_REQUEST_LOG_LEVEL=silent`.
  - Invalid `KSB_REQUEST_LOG_LEVEL` values in production still fail closed before channel filtering (Phase B requirement preserved).
- **Pre-Persistence Guarantee**: `sentinelStore.ts` sanitizes strings and objects at the SQLite write boundary (`sentinel_incidents`, `sentinel_security_alerts`, `sentinel_remediation_actions`, `sentinel_notifications`, `sentinel_audit_trail`, `audit_events`), supplemented by `reliability.ts` (`sentinel_retry_queue`, `sentinel_dead_letter_queue`) and `server/auth.ts` (`recordRbacSecurityAuditEvent`).
- **Pre-External Guarantee**:
  - `aiDiagnosisEngine.ts` sanitizes inputs on entry AND runs a final `detectSecretsInString` / `redactSecretsInString` guard on `promptPayload` prior to calling `GoogleGenAI.models.generateContent`.
  - `notificationService.ts` scrubs Telegram text (preserving newlines), webhook/email JSON payloads (`sanitizeEvidenceObject`), and caught HTTP client error messages before persistence or external transmission.

---

## 6. Test Coverage Summary

### Verified in Source Implementation
- All modules listed in Section 1 were inspected after edits; `server/auth/betterAuth.ts`, `server/db/backup.ts`, and migration files were not modified.

### Executed Test Scenarios (`tests/unit/phaseCLoggingAndSentinelRedaction.test.ts` + Existing Suites)
- **Non-mutating deep redaction**: Nested objects, arrays, circular references, and input immutability verified.
- **`Error` non-enumerable scrubbing**: `Error.message`, `Error.stack`, `Error.cause`, and custom `Object.defineProperty(..., { enumerable: false })` verified scrubbed.
- **Pattern & runtime env coverage**: `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS`, `KSB_ADMIN_BOOTSTRAP_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `KSB_GCS_CREDENTIALS_JSON`, `DATABASE_URL`, `KSB_SENTINEL_TELEGRAM_BOT_TOKEN` (including `%3A`-encoded URL fetch error), `KSB_SENTINEL_WEBHOOK_URL`, `KSB_SENTINEL_EMAIL_RELAY_URL`, discovered `*_TOKEN`, multiline & escaped PEM keys, `Authorization: Bearer/Basic`, `Cookie`/`Set-Cookie`, `otpauth://`, `totp`, `otp`, `backupCodes`, `recoveryCode`, query credentials, and OAuth tokens.
- **Silent mode telemetry decoupling**: Verified under `KSB_REQUEST_LOG_LEVEL=silent` that `http_request` and `server_listening` are suppressed while `unhandled_express_error`, `sentinel_security_alert` (`LOW`), `security_audit_event`, `better_auth_session_blocked`, `better_auth_api_error`, and `server_startup_failed` still emit fully redacted JSON telemetry.
- **Pre-persistence & pre-external boundaries**: Verified zero secret presence in mocked `GoogleGenAI.models.generateContent` payloads, webhook/email fetch bodies, Telegram failure audit records, Sentinel tables, `audit_events`, and test `console.log`/`warn`/`error` captures.

---

## 7. Verification Results

All checks were executed after the final source edit:

- `npx tsc --noEmit` — **PASSED** (exit code 0)
- `npm run lint` (`tsc --noEmit`) — **PASSED** (exit code 0)
- `npm run build` (`vite build && node scripts/build-server.mjs`) — **PASSED** (`dist-server/server.mjs` rebuilt, 630,940 bytes)
- `npx vitest run` — **PASSED** (**29 test files passed**, **122/122 tests passed**)
- `compile_applet` — **PASSED**
- `lint_applet` — **PASSED**

---

## 8. Remaining Security Risks

1. **Direct `console.warn` / `console.error` calls outside `logger.ts`**: Excluded modules not modified in Phase C (`server/db/backup.ts`, `server/integrations/googleSheetsMirror.ts`, `server/security/startupConfig.ts`, and Better Auth bootstrap fallback warning in `server/auth/betterAuth.ts`) log directly via `console.error`/`console.warn`; if an upstream library throws a secret inside a backup or Sheets error before `logger.ts` handles it, `backup.ts` / `googleSheetsMirror.ts` could emit that error string directly.
2. **Opaque short arbitrary strings**: High-entropy/short literals (< 6–8 chars) that do not appear in a sensitive key, URL credential slot, known token prefix, or tracked env variable cannot be heuristically distinguished from ordinary operational text without risking false positives.
3. **Production log aggregation**: Console JSON streams (`stdout`/`stderr`) assume downstream Cloud Logging IAM and retention policies prevent unauthorized log access.

---

## 9. Rollback Instructions

To revert Phase C cleanly while preserving Phase B:
1. Delete `server/security/redaction.ts`, `tests/unit/phaseCLoggingAndSentinelRedaction.test.ts`, and `docs/phase-5x/environment-remediation/PHASE_C_REMEDIATION_REPORT.md`.
2. Restore the prior Phase B revisions of:
   - `server/security/logger.ts`
   - `server/sentinel/sanitizer.ts`
   - `server/sentinel/sentinelStore.ts`
   - `server/sentinel/securityDetector.ts`
   - `server/sentinel/sentinelCoordinator.ts`
   - `server/sentinel/aiDiagnosisEngine.ts`
   - `server/sentinel/notificationService.ts`
   - `server/sentinel/remediationExecutor.ts`
   - `server/sentinel/reliability.ts`
   - `server/auth.ts`
   - `server.ts`
3. Rebuild (`npm run build`) and re-run `npx vitest run`. No database migrations or schema rollbacks are required.

---

## 10. Preview Database Preservation Evidence

Read-only verification of `/app/applet/3000/ksb_ops.sqlite` after all Phase C edits and tests:

- Path: `/app/applet/3000/ksb_ops.sqlite`
- File size: `4096` bytes (`mtime`: `2026-12-09T01:58:59.323Z`, unchanged from pre-Phase C baseline)
- WAL file size: `531512` bytes (`mtime`: `2026-12-09T01:58:59.339Z`, unchanged)
- `PRAGMA integrity_check`: `ok`
- Tables: `13`
- `service_orders` rows: `0`
- `service_categories` rows: `13`
- Max migration version: `008_audit_immutability_and_order_guards`
