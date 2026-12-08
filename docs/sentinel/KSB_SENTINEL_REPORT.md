# KSB SENTINEL — Security, Observability, AI Incident Response & Self-Healing Report
**Project:** KITA SIAP BANTU  
**Status:** Implemented & Verified Locally (External GitHub / GCP Cloud Provisioning `BLOCKED`)

---

## 1. Executive Summary

**KSB Sentinel** has been implemented and integrated into **KITA SIAP BANTU** without altering the live preview database (`/app/applet/3000/`), Google OAuth configuration, Google Sheets schema/tabs, or Phase 4 migration version numbers (`009`–`014`).

Sentinel provides unified telemetry across frontend portals (`admin`, `public`, `technician`), Express HTTP middleware, authentication/RBAC guards, payment ledger integrity hooks, Google Sheets sync queues, and backup verification, coupled with an evidence-grounded diagnosis engine, strict allowlist/policy boundaries, kill switch controls, verified rollback, append-only audit trails, circuit breakers, retry/dead-letter queues, and an Admin Incident Management UI (`?tab=sentinel`).

---

## 2. Architecture & Modules Implemented

### Backend Core (`server/sentinel/`)
- `server/sentinel/sentinelTypes.ts` — Strongly typed unions and interfaces for severities (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), lifecycle statuses (`OPEN`, `DIAGNOSING`, `AWAITING_APPROVAL`, `REMEDIATING`, `VERIFIED_RESOLVED`, `ROLLBACK_TRIGGERED`, `ESCALATED`, `CLOSED`), alerts, remediations, notifications, retry/DLQ jobs, and snapshots.
- `server/sentinel/sentinelStore.ts` — SQLite schema initialization (`ensureSentinelSchema`) creating 8 tables:
  - `sentinel_policy_state`
  - `sentinel_incidents`
  - `sentinel_security_alerts`
  - `sentinel_remediation_actions`
  - `sentinel_notifications`
  - `sentinel_retry_queue`
  - `sentinel_dead_letter_queue`
  - `sentinel_audit_trail` (protected by `BEFORE UPDATE` and `BEFORE DELETE` SQLite append-only triggers)
  - Guarded by `isProtectedLivePreviewPath()` so `/app/applet/3000/` is never written to.
- `server/sentinel/sanitizer.ts` — Secret pattern scanning (`detectSecretExposure` for Google API keys, `sk_/pk_/rk_` keys, GitHub tokens, PEM private keys, Bearer tokens, connection URIs with credentials, session cookies, and active runtime env secrets), PII masking (`08****1234`, `ab***@domain`), ASCII control-character stripping, recursive object redaction, and prompt-injection detection + neutralization (`inspectAndNeutralizePromptInjection`).
- `server/sentinel/securityDetector.ts` — Request SQL injection probe detection (`detectSqlInjectionInRequest`), IP masking for audit logs, and persisted `recordSecurityAlert()`.
- `server/sentinel/aiDiagnosisEngine.ts` — Deterministic forensic rules baseline + optional `@google/genai` (`gemini-4-hydrogen`, `User-Agent: aistudio-build`) enrichment gated by prompt-injection checks, kill switch state, `GEMINI_API_KEY` presence, hourly/daily budget limits (`KSB_SENTINEL_AI_MAX_CALLS_PER_HOUR`, `KSB_SENTINEL_AI_DAILY_CALL_BUDGET`), and `INSUFFICIENT_EVIDENCE` safeguards.
- `server/sentinel/policyEngine.ts` — Hard-coded `FORBIDDEN_AI_OPERATIONS` deny list (10 forbidden actions such as `drop_database`, `alter_financial_balance`, `modify_admin_role`, `delete_audit_log`, `deploy_production`), 11-entry `ALLOWLISTED_REMEDIATIONS` policy matrix, kill switch management (`isKillSwitchActive`, `setKillSwitchState`), and `evaluateRemediationPolicy()`.
- `server/sentinel/remediationExecutor.ts` — Bounded timeout execution pipeline capturing `beforeState`, running allowlisted actions, verifying post-remediation state, automatically invoking `rollback()` when execution or verification fails, and managing Admin Approval / Rejection workflows (`approvePendingRemediation`, `rejectPendingRemediation`).
- `server/sentinel/reliability.ts` — `CircuitBreakerRegistry` (`google_sheets_sync`, `gemini_diagnosis`, `database_primary`, `external_notifications`), in-memory HTTP metrics collector, bounded exponential-backoff retry queue, Dead-Letter Queue (DLQ) promotion/requeue, and non-destructive `runIsolatedRecoverySimulation()` using SQLite `VACUUM INTO` in `os.tmpdir()`.
- `server/sentinel/notificationService.ts` — Honest incident notification dispatcher enforcing all 8 structured fields (`title`, `severity`, `affectedModule`, `operationalImpact`, `aiActionSummary`, `resolutionStatus`, `incidentLink`, timestamp/channel), ensuring unresolved or rolled-back incidents are never reported as resolved, and gating external channels (`email`, `telegram`, `webhook`) behind `KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED=1`.
- `server/sentinel/sentinelCoordinator.ts` — `resolveSentinelDb()` (isolating to `:memory:` if `/app/applet/3000/` is mounted), 15-minute incident fingerprint deduplication, end-to-end orchestration (`reportAndHandleIncident`), `closeIncidentByAdmin`, and `getSentinelDashboardSnapshot`.

### Server, Database & Integration Wiring
- `server.ts` — HTTP metrics & SQLi guard middleware, 401/403 CSRF & RBAC alert capture, login brute-force lockout alert + incident capture, payment conflict `409` tamper detection on both `/orders/:id/payment` and `/orders/:id/ledger`, `/backup/verify` integrity failure alerts, `POST /api/public/telemetry/client-error`, SSE `sentinel_incident` / `sentinel_notification` / `sentinel_kill_switch` broadcasts, centralized secret-exposure & 500 error capture, and admin Sentinel APIs (`/api/admin/sentinel/*`).
- `server/integrations/googleSheetsMirror.ts` — Non-invasive `registerSheetsFailureHook()` notifying Sentinel when background Sheets sync fails, without modifying OAuth or spreadsheet layout.
- `server/db/migrations/postgresTargetSchema.ts` — Additive PostgreSQL 16 DDL and append-only triggers for all 8 Sentinel tables.

### Frontend Telemetry & Admin Dashboard (`src/`)
- `src/lib/sentinelClient.ts` — Portal error telemetry (`installGlobalErrorTelemetry`, `reportFrontendClientError`) + typed Admin Sentinel API client.
- `src/components/AppErrorBoundary.tsx` & `src/entries/{admin,public,tech}.tsx` — Global `window.onerror`, `unhandledrejection`, and React `ErrorBoundary` telemetry reporting.
- `src/components/SentinelView.tsx` & `src/components/AdminDashboard.tsx`, `Sidebar.tsx`, `TopBar.tsx`, `MobileBottomNav.tsx`, `CommandMenu.tsx`, `KsbIcons.tsx`, `types.ts` — Dedicated **KSB Sentinel** admin tab (`?tab=sentinel&incident=...`) with kill switch toggle, isolated recovery simulation trigger, incident inspection, approve/reject/close controls, security alerts ack, notifications feed, and retry/DLQ management.

---

## 3. Verification Results (Observed)

| Check | Command / Tool | Result | Notes |
| --- | --- | --- | --- |
| Full Test Suite | `npm test` (`vitest run`) | **PASSED — 25/25 files, 85/85 tests** | Includes `tests/sentinel/ksbSentinel.test.ts` covering all 19 required scenarios + retry/DLQ + isolated recovery simulation |
| TypeScript Lint | `lint_applet` (`tsc --noEmit`) | **PASSED — 0 errors** | Verified after final code edits |
| Production Build | `compile_applet` (`vite build && npm run build:server`) | **PASSED** | Frontend bundles & `dist-server/server.mjs` compiled cleanly |
| Live Preview Guard | `ls -la 3000 3000/backups` | **UNTOUCHED** | Files in `3000/` remain untouched (`Dec 6 10:01` / `10:06`); `resolveSentinelDb()` isolates Sentinel to `:memory:` when `3000/` is active |

---

## 4. Phase 5, 6, 7 & Remaining Risks Status

- **Phase 5 (GitHub Synchronization & Cloud Provisioning): `BLOCKED`**
  - No `.git` repository remote/credentials or authenticated `gcloud` / GCP IAM / Cloud Run / Cloud SQL / GCS / Cloud KMS / Secret Manager credentials exist inside this sandboxed workspace.
  - Furthermore, KSB Sentinel Section 12 strictly prohibits automated deployment to production.
  - All local production-prep artifacts (Dockerfile, Cloud Run server bundle, PostgreSQL target DDL including Sentinel tables, and GCS storage abstraction) remain preserved and ready for operator execution outside the sandbox.
- **Phase 6 & Phase 7 Readiness**
  - Operational monitoring, incident response, RBAC enforcement, append-only audit trails, and self-healing guardrails are in place in code and verified locally.
  - **Known Limitations / Operational Conditions**:
    1. When running directly against the protected `/app/applet/3000/` live preview database, `resolveSentinelDb()` writes Sentinel tables to an isolated in-memory SQLite instance so `3000/ksb_ops.sqlite` is never mutated; persistent Sentinel storage takes effect whenever `KSB_DATA_DIR` points to an operational writable data directory (or PostgreSQL in Cloud SQL).
    2. External alert channels (`email`, `telegram`, `webhook`) intentionally stay `SKIPPED_UNAPPROVED` until an administrator explicitly sets `KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED=1` alongside channel credentials.
    3. Gemini enrichment (`gemini-4-hydrogen`) runs only when `GEMINI_API_KEY` is configured and within hourly/daily call budgets; otherwise Sentinel cleanly executes its forensic rules baseline and marks `aiStatus` transparently (`UNAVAILABLE_NO_KEY`, `RATE_LIMITED`, `BUDGET_EXCEEDED`, or `KILL_SWITCH_ACTIVE`).
