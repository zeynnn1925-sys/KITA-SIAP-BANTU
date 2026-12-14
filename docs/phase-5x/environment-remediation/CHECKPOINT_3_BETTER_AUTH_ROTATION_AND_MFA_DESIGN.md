# Checkpoint 3 Design — `BETTER_AUTH_SECRET` Rotation, TOTP Compatibility & MFA Recovery Threat Model

**Project:** KITA SIAP BANTU (KSB)  
**Phase / Gate:** Checkpoint 3 — Design-Only Specification (NO code, secret, or DB modifications performed)  
**Scope:** Covers items 6–10 of the Checkpoint 3 Design Scope:
6. `BETTER_AUTH_SECRET` rotation architecture
7. TOTP encrypted-secret compatibility analysis
8. Key versioning and recovery strategy
9. MFA recovery threat model
10. Test and acceptance strategy

---

## 1. Ground-Truth Baseline (`better-auth@1.7.30` + KSB Source Audit)

### 1.1 Exact Crypto & Key-Resolution Internals Verified in `better-auth@1.7.30`
Direct inspection of installed `node_modules/better-auth/dist/` established the following exact mechanics:

1. **Key Ring Parsing (`node_modules/better-auth/dist/context/create-context.mjs:70-82` & `secret-utils.mjs:13-51`)**:
   - Better Auth natively reads `options.secrets ?? parseSecretsEnv(env.BETTER_AUTH_SECRETS)` with format `"<version>:<secret>,<version>:<secret>"` (non-negative unique integer versions).
   - `secretsArray[0]` is designated `currentVersion` for encryption and **also assigned directly to `ctx.context.secret` (`create-context.mjs:76`)**.
   - `legacySecret` (`options.secret || env.BETTER_AUTH_SECRET || env.AUTH_SECRET`) is stored on `secretConfig.legacySecret` (`secret-utils.mjs:49`) solely for decrypting un-versioned legacy payloads.
2. **Envelope Symmetric Encryption (`node_modules/better-auth/dist/crypto/index.mjs:14-59`)**:
   - Cipher: **XChaCha20-Poly1305** (`@noble/ciphers/chacha.js` `managedNonce(xchacha20poly1305)`), key = `SHA-256(secret)` (32 bytes).
   - Versioned output format when `secretConfig` is a keyring: `$ba$<currentVersion>$<hexCiphertext>`.
   - Unversioned output format when `secretConfig` is a single string: `<hexCiphertext>` (bare hex, no `$ba$` prefix).
   - Decryption (`symmetricDecrypt`):
     - Parses `$ba$<version>$<hex>` -> looks up `key.keys.get(version)`. Fails with `"Secret version X not found in keys (key may have been retired)"` if missing.
     - Falls back to `key.legacySecret` for bare-hex legacy ciphertexts (throws `"Cannot decrypt legacy bare-hex payload: no legacy secret available"` if `legacySecret` is absent).
3. **Symmetric Encryption Consumers in KSB (`better-auth` plugins)**:
   - **TOTP Secret Seed (`ba_two_factor.secret`)**: Encrypted/decrypted with `ctx.context.secretConfig` (`plugins/two-factor/index.mjs:189`, `totp/index.mjs:103,154`).
   - **Backup / Recovery Codes (`ba_two_factor.backupCodes`)**: In `plugins/two-factor/index.mjs:60-63`, `storeBackupCodes` defaults to `"encrypted"`, encrypting/decrypting JSON array `string[]` with `ctx.context.secretConfig` (`backup-codes/index.mjs:20,47,212,222,303,342`). *(Note: Better Auth encrypts rather than hashes `ba_two_factor.backupCodes` by default so `verifyBackupCode` can remove used codes and `viewBackupCodes` can function—meaning compromise of BOTH database AND `BETTER_AUTH_SECRET` would expose unused backup codes unless custom hashing is added!)*
   - **OAuth Account Tokens (`ba_account.accessToken`, `refreshToken`, `idToken`)**: Enabled via `account.encryptOAuthTokens: true` (`server/auth/betterAuth.ts:607`) using `ctx.context.secretConfig` (`oauth2/utils.mjs:15,23`).
4. **Single-Secret (`ctx.context.secret`) Consumers — CRITICAL ROTATION FINDING**:
   - Direct grep across `node_modules/better-auth/dist/` proved that signed cookies and HMAC tokens use **`ctx.context.secret` (ONLY `secretsArray[0].value`)**, NOT `secretConfig`:
     - Session cookie `ksb_ba.session_token`: `api/routes/session.mjs:42,110` (`getSignedCookie` / `setSignedCookie`).
     - Pending 2FA challenge cookie (`two_factor`, 10-min TTL): `plugins/two-factor/index.mjs:351`, `verify-two-factor.mjs:19`.
     - Trusted-device cookie & HMAC (`trust_device`, 14-day TTL): `plugins/two-factor/index.mjs:36,46,309`, `verify-two-factor.mjs:52,58`.
     - `dont_remember` cookie & sign-out cookie clearing: `session.mjs:53`, `sign-out.mjs:42`.

### 1.2 Current KSB Gaps Verified in `server/auth/betterAuth.ts` & Database State
- `server/auth/betterAuth.ts` (`lines 331-365, 494-515, 562-582`):
  - Only reads `process.env.BETTER_AUTH_SECRET` and passes a single `secret` string into `betterAuth(config)`. It does **not** parse, validate, or pass `BETTER_AUTH_SECRETS`!
  - Even if `BETTER_AUTH_SECRETS` were set in the environment today, Better Auth (`create-context.mjs:70`) would read `env.BETTER_AUTH_SECRETS` **unvalidated**—bypassing KSB's `>= 32` char length check, entropy check, and cross-secret check against `KSB_SESSION_SECRET`!
- **Read-Only Database State Verified**:
  - Active preview DB `/app/applet/3000/ksb_ops.sqlite` contains `13` core tables (`001`–`008`), **zero `ba_*` tables**, **zero `operator_users` rows**, and **zero encrypted TOTP secrets or backup codes** today.

---

## 2. `BETTER_AUTH_SECRET` Rotation Architecture

### 2.1 Configuration Contract (`BETTER_AUTH_SECRETS` + `BETTER_AUTH_SECRET`)
To achieve deterministic, auditable secret rotation without breaking `better-auth@1.7.30` validation:

1. **Primary Keyring (`BETTER_AUTH_SECRETS`) + Legacy Anchor (`BETTER_AUTH_SECRET`)**:
   - Format: `BETTER_AUTH_SECRETS="<currentVer>:<secret>,<prevVer>:<prevSecret>,..."` (e.g., `"2:<secret_v2>,1:<secret_v1>"`).
   - Passing explicit `secrets: Array<{ version: number; value: string }>` + `secret: legacyOrCurrentSecret` in `createBetterAuthConfig()` ensures KSB's validator controls what reaches `betterAuth(...)` instead of letting Better Auth inspect unvalidated env strings implicitly.
2. **Startup Validation Rules (`validateBetterAuthSecurityConfig`)**:
   - In production (`isProd === true`):
     - Require at least one valid secret via `BETTER_AUTH_SECRETS` or `BETTER_AUTH_SECRET`.
     - **Every** secret in `BETTER_AUTH_SECRETS` (and `BETTER_AUTH_SECRET` if present) MUST be `>= 32` chars, pass entropy floor (`>= 120` bits estimated or unique-char density threshold), and MUST NOT equal `KSB_SESSION_SECRET` or `KSB_BACKUP_ENCRYPTION_KEY`.
     - Reject duplicate version numbers, negative versions, non-integer versions, empty segments, or duplicate secret values reused across different version IDs.
   - In non-production (`isProd === false`):
     - Allow omission (ephemeral process-local random secret), or validate `>= 16` chars per entry if provided.
3. **Logging & Redaction Alignment**:
   - `server/security/redaction.ts` already parses `BETTER_AUTH_SECRETS` comma-separated `<ver>:<secret>` entries (`lines 160-166`) and masks all versioned secret values in stdout, stderr, errors, and Sentinel DB tables.

### 2.2 Operational Impact During Rotation (`v1 -> v2`)
Because `better-auth@1.7.30` verifies cookies against `ctx.context.secret` (`secrets[0]`) and decrypts DB secrets against `ctx.context.secretConfig`:

| Artifact / Flow | Behavior When Deploying `BETTER_AUTH_SECRETS="2:<new>,1:<old>"` | Design Consequence |
|---|---|---|
| **TOTP verification (`ba_two_factor.secret`)** | **Zero downtime.** Existing `$ba$1$...` (or bare-hex with `BETTER_AUTH_SECRET=<old>`) decrypts seamlessly via `secretConfig`. | Safe across rotation. |
| **Backup codes (`ba_two_factor.backupCodes`)** | **Zero downtime.** Existing `$ba$1$...` decrypts seamlessly; verifying a code re-saves the remaining codes encrypted under `currentVersion = 2` (`$ba$2$...`) automatically (`backup-codes/index.mjs:222`). | Auto-upgrades on use; bulk re-encrypt cleans up unused rows. |
| **OAuth tokens (`ba_account.*`)** | **Zero downtime.** Decrypts with `v1` via `secretConfig`. | Safe across rotation. |
| **Active `ksb_ba.session_token` cookies** | **Immediate invalidation on cookie signature mismatch.** `getSignedCookie(..., ctx.context.secret)` uses `v2` only; `v1`-signed cookies fail HMAC check and prompt clean re-login. | Expected security property—or schedule rotation in maintenance window / low-traffic hours. |
| **In-flight 2FA cookie (`two_factor`, 10m TTL)** | Invalidated on cutover; user simply restarts sign-in flow. | Negligible impact during low-traffic cutover. |
| **`trust_device` cookie (14d TTL)** | `v1`-signed `trust_device` cookies stop matching HMAC -> fail **safe** (forces fresh TOTP step-up!). | Fail-closed (desirable). |

---

## 3. TOTP Encrypted-Secret Compatibility Analysis

### 3.1 Encryption Envelope Matrix Across Code & Environments
1. **Stage B Initial Single-Secret State (`BETTER_AUTH_SECRET` only)**:
   - Better Auth passes string `secret` as `secretConfig` -> writes **bare-hex** XChaCha20-Poly1305 ciphertext (`no $ba$ prefix`) into `ba_two_factor.secret` and `ba_two_factor.backupCodes`.
2. **Versioned Keyring State (`BETTER_AUTH_SECRETS` configured)**:
   - Better Auth passes `{ keys: Map<ver, secret>, currentVersion, legacySecret }` -> writes **`$ba$<ver>$<hex>`** into `ba_two_factor.secret` and `ba_two_factor.backupCodes`.
   - Reads `$ba$<ver>$<hex>` via `keys.get(ver)` and bare-hex via `legacySecret`.

### 3.2 Compatibility & Migration Risks Identified
- **Risk R1 — Premature Removal of `BETTER_AUTH_SECRET` When Adopting `BETTER_AUTH_SECRETS`**:
  If an environment starts using bare-hex `ba_two_factor` rows under `BETTER_AUTH_SECRET=S1`, then switches strictly to `BETTER_AUTH_SECRETS="2:S2"` *while deleting `BETTER_AUTH_SECRET`*, `key.legacySecret` becomes `undefined` and **every existing admin's TOTP and backup codes immediately fail decryption** (`symmetricDecrypt` throws `"Cannot decrypt legacy bare-hex payload"`), locking out admins!
  - **Mitigation**: Keep `BETTER_AUTH_SECRET=S1` alongside `BETTER_AUTH_SECRETS="2:S2,1:S1"` until all bare-hex rows in `ba_two_factor` and `ba_account` are re-encrypted into `$ba$2$...` format (verified via SQL check `WHERE secret NOT LIKE '$ba$%'`), and enforce a pre-retirement check script before retiring `BETTER_AUTH_SECRET` or any old version `v1`.
- **Risk R2 — Pre-Rotation Check Before Production Cutover**:
  - Current preview DB has `0` TOTP rows, so Phase D/E adoption starts cleanly in versioned `$ba$1$...` mode from day one if `BETTER_AUTH_SECRETS="1:<secret>"` is configured from initial Stage C/D rollout!
- **Risk R3 — Non-Destructive Idempotent Re-Encryption Design (Future CLI/Admin Task)**:
  ```
  For each row in ba_two_factor (and encrypted columns in ba_account):
    1. Parse prefix: if startsWith("$ba$<currentVersion>$") -> skip (already current).
    2. Decrypt plaintext using symmetricDecrypt({ key: secretConfig, data: col })
       (fail-closed if decryption fails; abort row without mutation, log alert).
    3. Verify decrypted TOTP secret / backupCodes JSON integrity before re-encrypting.
    4. Re-encrypt with symmetricEncrypt({ key: secretConfig, data: plaintext }) -> "$ba$<currentVersion>$...".
    5. Execute inside SQLite/PG transaction UPDATE WHERE id = ? AND secret = <oldCiphertext> (CAS guard).
    6. Record summary counts (migrated, alreadyCurrent, failed) in audit_events without logging secrets.
  ```

---

## 4. Key Versioning and Recovery Strategy

### 4.1 Planned Rotation Lifecycle (Routine 90–180 Day Rotation)
1. **Step 1 (Pre-Flight)**: Query DB (`COUNT` of rows in `ba_two_factor` and `ba_account` still on bare-hex or older `$ba$<v>$` prefixes). Verify `ksb-pre-restore-*.sqlite.enc` / Cloud SQL snapshot exists.
2. **Step 2 (Add New Secret Version)**: Generate 256-bit secret `S_(N+1)` in GCP Secret Manager (`better-auth-secrets` new revision): set `BETTER_AUTH_SECRETS="<N+1>:<S_(N+1)>,<N>:<S_N>"` (keeping `<N>` in keyring; keeping `BETTER_AUTH_SECRET` only if un-prefixed rows remain).
3. **Step 3 (Deploy & Verify)**: Deploy Cloud Run revision. Confirm `/api/ready`, admin sign-in + TOTP verification (`$ba$N$...` decrypt works), and new MFA enrollment writes `$ba$(N+1)$...`.
4. **Step 4 (Re-Encrypt Stored Ciphertexts)**: Run idempotent transactional re-encryption job (`migrateBetterAuthEncryptedRows`) converting `$ba$N$...` and bare-hex rows to `$ba$(N+1)$...`. Verify zero legacy/N rows remain.
5. **Step 5 (Retire Version N)**: Update Secret Manager revision to `BETTER_AUTH_SECRETS="<N+1>:<S_(N+1)>"` (only after verifying zero rows reference `$ba$N$`).

### 4.2 Emergency Key Compromise Procedure
1. **Immediate Containment**: Deploy `BETTER_AUTH_SECRETS="<N+1>:<S_emergency>"` **WITHOUT** old `<N>` only AFTER (or atomically while) running offline re-encryption using `<N>` in a secure admin bastion/job OR resetting compromised credentials:
   - Deleting `<N>` immediately invalidates all sessions, `trust_device` tokens, and `two_factor` challenge cookies.
   - If the DB was **not** leaked, re-encrypt `ba_two_factor` + `ba_account` from `<N>` -> `<N+1>` offline/in-cutover first so admins keep their TOTP apps.
   - If **both** the DB and `BETTER_AUTH_SECRET` were compromised: treat **all** stored TOTP seeds, backup codes, and OAuth tokens as compromised! Revoke all `ba_session`, purge `ba_two_factor` rows (`twoFactorEnabled = 0`, invalidate OAuth tokens), force admin password resets + fresh TOTP re-enrollment via out-of-band `owner` bootstrap/recovery.

### 4.3 Secret Rotation Rollback
- Because re-encryption uses CAS updates (`WHERE secret = oldCiphertext`) and pre-rotation encrypted DB backups exist:
  - Rolling back application secret config before Step 5 simply reverts `BETTER_AUTH_SECRETS` order to `"<N>:<S_N>,<N+1>:<S_(N+1)>"` (keeping `<N+1>` as secondary so any newly enrolled TOTP under `N+1` remains decryptable!).
  - **Never delete `<N+1>` from the keyring after any row has been written with `$ba$(N+1)$...`** unless rolling back the DB to the pre-rotation snapshot.

---

## 5. MFA Recovery Threat Model

Grounded directly in KSB's existing controls (`server/auth/betterAuth.ts`, `server/auth/sessionAssurance.ts`, `server/db/migrations/phase5xAuthSqliteMigrations.ts`, `server/auth.ts`):

| # | Threat / Attack Vector | Existing Control in KSB | Residual Gap / Hardening Requirement |
|---|---|---|---|
| **T1** | **Account Takeover via MFA Bypass using Passkey (`/passkey/verify-authentication`)** | `betterAuth.ts:714-723` records `authMethod: 'passkey'`, `mfaVerified: false`, `requiresMfaStepUp: mfaRequired`. `sessionAssurance.ts:471-518` requires `mfaSatisfied` on sensitive admin endpoints. | Stage C route middleware MUST enforce `evalResult.authenticated && evalResult.mfaSatisfied` universally on `/api/admin/*` (with only explicit allowlist for MFA step-up/enrollment routes when `mfaRequired === true`). Passkey alone MUST NOT grant full admin CRM access without TOTP/recovery step-up policy alignment (or explicit dual-factor assurance). |
| **T2** | **Backup Code Extraction via DB + Secret Compromise / Plaintext Backup Leak** | `storeBackupCodes: 'encrypted'` (`two-factor/index.mjs:61`) encrypts codes using `secretConfig`; `backup.ts:573-594` forbids `ba_two_factor` inside logical JSON backups; Phase D encrypts `.sqlite.enc` pre-restore snapshots. | Better Auth's built-in `storeBackupCodes: 'encrypted'` stores **recoverable plaintext** under `BETTER_AUTH_SECRET` (not one-way salted hashes). Consider evaluating custom `{ encrypt, decrypt }` or one-way HMAC/Argon2/scrypt verification in future Stage C/E, OR strictly treat `BETTER_AUTH_SECRET` compromise + DB dump as full backup-code compromise (see Section 4.2). |
| **T3** | **Backup Code Brute-Force or Replay** | 10 codes of 10 alphanumeric chars (`xxxxx-xxxxx`, ~59.5 bits each); `rateLimit` `/two-factor/*: 5/60s` (`betterAuth.ts:620`); Better Auth `accountLockout: 5 attempts -> 900s lock` (`betterAuth.ts:778-782`); verified code removed from array (`backup-codes/index.mjs:42`). | Enforce `ba_rate_limit` persistence + ensure `BETTER_AUTH_CLIENT_IP_HEADER` (`x-ksb-client-ip`) cannot be spoofed by untrusted clients (must overwrite unconditionally from Express `req.ip` on `/api/auth` proxy!). |
| **T4** | **Unauthorized Regeneration or Viewing of Recovery Codes / TOTP URI** | `sessionAssurance.ts:444,458-466` requires BOTH `mfaSatisfied` (if MFA enabled) AND `reauthFresh` (`<= 10 min`) for `/two-factor/generate-backup-codes` and `/two-factor/get-totp-uri`; Better Auth `generate-backup-codes` requires password (`backup-codes/index.mjs:76`). | Verify `betterAuth.ts` session `freshAge` (`10m`) matches `REAUTH_MAX_AGE_MS` (`10m`) and ensure `POST /api/auth/two-factor/view-backup-codes` (if exposed—currently `viewBackupCodes` is serverOnly or gated, verify in Stage C!) is blocked/requires fresh reauth + MFA + password. |
| **T5** | **Silent MFA Downgrade (`POST /two-factor/disable`)** | `sessionAssurance.ts:449-455, 491-498` sets `forbidDisableWhenMfaRequired: true` returning `403 MFA_POLICY_MANDATORY` when `mfaRequired === true`; `operator_users.mfa_required` defaults `1`. | Audit any `operator_users` admin update route so lowering `mfa_required` from `1 -> 0` requires `owner` role + fresh MFA + reauth + immutable `audit_events` log + Sentinel CRITICAL/HIGH security alert. |
| **T6** | **MFA Lockout Recovery Abuse (Social Engineering / Rogue Admin Reset)** | Currently Stage B has no self-service MFA reset endpoint (good—prevents weak email-link bypass). | **Required Recovery Governance Design for Stage C/D**: Only `owner` role (with active verified MFA + fresh reauth <= 10 min) may initiate MFA reset for a locked-out subordinate operator; owner self-recovery when all authenticators & backup codes are lost requires **offline break-glass CLI procedure** (console/Cloud Run job with Secret Manager / DB access + mandatory audit log + revocation of all `ba_session` and `ba_two_factor` rows + fresh enrollment on next login). Never expose unauthenticated MFA reset over HTTP. |
| **T7** | **Session Cookie / `trust_device` Forgery or Persistence After MFA Reset** | `ba_session` store validation (`session.cookieCache.enabled: false`), `sameSite: 'strict'`, `httpOnly: true`, `secure: true` in prod (`betterAuth.ts:601-635`). | Any MFA reset or backup-code exhaustion MUST atomically execute `DELETE FROM ba_session WHERE userId = ?` (and revoke `trust_device` verification tokens in `ba_verification` where `value = userId`) so previously trusted browsers or stolen sessions cannot survive recovery. |
| **T8** | **Logging / Telemetry Leakage During Enrollment or Recovery** | Phase C `redaction.ts` scrubs `otpauth://`, `totp`, `otp`, `backupCodes`, `recoveryCode`, `ksb_ba.*`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS` across `logger.ts` and Sentinel. | Maintain invariant that Better Auth `logger` / `onAPIError` / Express error handlers never log request/response bodies of `/two-factor/*` routes. |

---

## 6. Test and Acceptance Strategy (Pre-Phase D/E Implementation Gate)

All tests MUST use **synthetic secrets only** (`tests/helpers/testEnv.ts`), preserve fail-closed `isProd: true` enforcement with **zero `VITEST` bypasses**, and NEVER touch `/app/applet/3000/ksb_ops.sqlite`.

### 6.1 Backup Encryption & Recovery Test Matrix
| Test ID | Scenario | Expected Assertion |
|---|---|---|
| `BKP-01` | `createApp({ isProd: true })` without `KSB_BACKUP_ENCRYPTION_KEY` / `KEYS` | Throws fail-closed startup configuration error (no secret leaked in error). |
| `BKP-02` | `createApp({ isProd: true })` with weak key (`< 32` chars, low entropy `"aaaa..."`, or equal to `KSB_SESSION_SECRET` / `BETTER_AUTH_SECRET`) | Rejects configuration fail-closed. |
| `BKP-03` | Encrypt with `ksb-backup-enc-v2` (`hex:` 256-bit key via HKDF-SHA256 + per-file salt) and inspect two encryptions of identical JSON | Produces different `salt`, `iv`, `tag`, `ciphertext`; decrypts identically. |
| `BKP-04` | Tamper `ciphertext`, `tag`, `iv`, OR metadata (`createdAt`, `kid`, `salt`, `artifactType`) in v2 envelope | `decryptBackupText()` and `verifyBackupBundle()` reject with integrity error (AAD verified). |
| `BKP-05` | Multi-key rotation: encrypt `A` with `k1`, rotate `KSB_BACKUP_ENCRYPTION_KEYS="k2:...,k1:..."`, encrypt `B` with `k2` | Both `A` (`v2/k1`) and `B` (`v2/k2`) decrypt cleanly; `B` uses `kid: "k2"`; historical `ksb-backup-enc-v1` fixture also decrypts cleanly. |
| `BKP-06` | `createPreRestoreSnapshot()` when encryption enabled | Creates `ksb-pre-restore-*.sqlite.enc`; zero unencrypted `.sqlite` or `.tmp` remains in `backups/`; decrypted snapshot passes `PRAGMA integrity_check = ok`. |
| `BKP-07` | Production `POST /api/admin/backup/import` with plaintext JSON | Rejected in production unless explicit legacy override; `importBackupTx` rolls back DB atomically on injected mid-tx failure. |
| `BKP-08` | Phase C redaction check on `KSB_BACKUP_ENCRYPTION_KEYS` | All rotated backup key segments scrubbed from `logEvent` and Sentinel telemetry. |

### 6.2 `BETTER_AUTH_SECRET` Rotation & MFA Recovery Test Matrix
| Test ID | Scenario | Expected Assertion |
|---|---|---|
| `BA-ROT-01` | `validateBetterAuthSecurityConfig({ isProd: true })` with `BETTER_AUTH_SECRETS` containing short `<32` entry, low entropy, duplicate version, negative version, or reuse of `KSB_SESSION_SECRET` | Throws fail-closed validation error without printing secret values. |
| `BA-ROT-02` | Enroll TOTP + generate backup codes under `v1` (`$ba$1$...`), then rotate `BETTER_AUTH_SECRETS="2:<v2>,1:<v1>"` | TOTP verification and backup-code verification succeed against existing user; used backup code list re-encrypts under `$ba$2$...`. |
| `BA-ROT-03` | Legacy bare-hex `ba_two_factor` row encrypted under single `BETTER_AUTH_SECRET=S1`, then upgraded to `BETTER_AUTH_SECRETS="2:S2,1:S1"` + `BETTER_AUTH_SECRET=S1` | Decryption succeeds seamlessly via `legacySecret`; re-encryption utility converts bare-hex -> `$ba$2$...` inside transaction; subsequent removal of `BETTER_AUTH_SECRET` still decrypts TOTP & backup codes! |
| `BA-ROT-04` | Active `v1` session cookie & `v1` `trust_device` cookie presented after rotation to `2:<v2>,1:<v1>` | Rejected fail-closed (no forged session acceptance; `trust_device` falls back to requiring TOTP verification). |
| `BA-ROT-05` | Passkey authentication vs MFA policy (`operator_users.mfa_required = 1`) | Passkey login produces `mfaVerified: false, requiresMfaStepUp: true` and is blocked (`403 MFA_ASSURANCE_REQUIRED`) on sensitive admin/auth endpoints until TOTP/backup-code step-up completes. |
| `BA-ROT-06` | Backup code single-use & rate-limit/lockout | Used backup code cannot be replayed; 5 invalid TOTP/backup attempts trigger account lockout (`lockedUntil`) and `ba_rate_limit` enforcement. |
| `BA-ROT-07` | Fresh reauthentication & MFA disable guard | `/two-factor/generate-backup-codes` fails after `REAUTH_MAX_AGE_MS` expires; `/two-factor/disable` fails with `403 MFA_POLICY_MANDATORY`. |
| `BA-ROT-08` | MFA reset / revocation flow | Resetting MFA revokes all `ba_session` rows + `trust_device` entries in `ba_verification` and writes immutable `audit_events` record. |

---

## 7. Checkpoint 3 Design Deliverables Sign-Off

- **Zero runtime code, tests, configs, secrets, or database files modified during Checkpoint 3.**
- **Implementation Deferred:** Phase D (implementation of approved backup encryption & `BETTER_AUTH_SECRETS` validation/migration) and Phase E/F (deploy & `.env.example` hardening) await explicit review approval of this Checkpoint 3 design.
