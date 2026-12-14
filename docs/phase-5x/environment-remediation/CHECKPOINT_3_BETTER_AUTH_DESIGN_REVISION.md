# Checkpoint 3 Design Revision — `BETTER_AUTH_SECRETS` Rotation, Ciphertext Migration, Passkey/MFA Assurance & Recovery Governance

**Project:** KITA SIAP BANTU (KSB)  
**Document Status:** Revision to `CHECKPOINT_3_BETTER_AUTH_ROTATION_AND_MFA_DESIGN.md` (Checkpoint 3 Design Correction)  
**Verified Against:** Installed `better-auth@1.7.30` and `@better-auth/passkey@1.7.30` source modules, `server/auth/betterAuth.ts`, `server/auth/sessionAssurance.ts`, `server/db/migrations/phase5xAuthSqliteMigrations.ts`, `server/db/migrations/phase5xAuthPostgresSchema.ts`, and `server.ts`.  
**Execution Mode:** Design-Only — **Zero** source code, environment, secret, backup, or database modifications performed.

---

## 1. Explicit KSB Validation & Parsing of `BETTER_AUTH_SECRETS`

### 1.1 Current Gap (`server/auth/betterAuth.ts:331-365, 494-582` & `server.ts:231-238`)
`createBetterAuthConfig()` only resolves `BETTER_AUTH_SECRET` and omits `options.secrets`. However, installed `better-auth@1.7.30` (`node_modules/better-auth/dist/context/create-context.mjs:70`) executes:
```js
const secretsArray = options.secrets ?? parseSecretsEnv(env.BETTER_AUTH_SECRETS);
```
If `BETTER_AUTH_SECRETS` is set in the environment today, Better Auth parses it **directly from `process.env.BETTER_AUTH_SECRETS`** without KSB's `>= 32` char length enforcement, entropy threshold, or cross-secret separation check against `KSB_SESSION_SECRET` and `KSB_BACKUP_ENCRYPTION_KEY(S)`—and `secret-utils.mjs:40-41` only emits a `logger.warn` rather than failing closed!

### 1.2 Explicit KSB `BETTER_AUTH_SECRETS` Parser & Validation Specification
Implement deterministic parser `parseAndValidateBetterAuthSecrets()` in `server/auth/betterAuth.ts`:

1. **Formal Grammar**:
   ```abnf
   secrets-ring = entry *( "," entry )
   entry        = version ":" secret
   version      = "0" / ( %x31-39 *DIGIT )     ; canonical base-10 non-negative int, no leading zero, no '+' or '-'
   secret       = 1*VCHAR                     ; trimmed non-empty string
   ```
   - Reject empty strings between commas, trailing/leading commas, whitespace-only values, non-canonical versions (`"01"`, `"+1"`, `"-1"`, `"1.5"`), and Better Auth's fallback sentinel `"better-auth-secret-12345678901234567890"`.
2. **Entry & Ring Invariants (Fail-Closed)**:
   - Reject duplicate version numbers across entries.
   - Reject duplicate secret values reused under multiple version IDs (compare via SHA-256 digests).
   - **Length & Entropy**:
     - When `isProd === true`: EVERY entry's secret MUST satisfy `value.length >= 32`, `new Set(value).size >= 10`, and `value.length * Math.log2(new Set(value).size) >= 120` bits.
     - When `isProd === false` and `BETTER_AUTH_SECRETS` is explicitly provided: EVERY entry MUST satisfy `value.length >= 16`.
   - **Strict Key Separation (Production Fail-Closed)**:
     - Reject if ANY entry in `BETTER_AUTH_SECRETS` or `BETTER_AUTH_SECRET` matches `KSB_SESSION_SECRET`, `KSB_BACKUP_ENCRYPTION_KEY`, any entry in `KSB_BACKUP_ENCRYPTION_KEYS`, `KSB_WEBHOOK_SECRET`, or `KSB_ADMIN_BOOTSTRAP_TOKEN`.
   - Reject if `process.env.AUTH_SECRET` is set independently while conflicting with KSB's validated configuration (`create-context.mjs:71` falls back to `env.AUTH_SECRET` if `options.secret` is empty).
3. **Explicit Pass-Through Into `betterAuth(config)`**:
   - `createBetterAuthConfig()` MUST return explicit `secrets` (`Array<{ version: number; value: string }>`) whenever `BETTER_AUTH_SECRETS` is configured, and pass `secret` explicitly—guaranteeing Better Auth never parses unvalidated `env.BETTER_AUTH_SECRETS` or falls back to `env.AUTH_SECRET`.

---

## 2. Exact `legacySecret` & `secretConfig` Behavior (`better-auth@1.7.30`)

Direct audit of `create-context.mjs:70-86`, `secret-utils.mjs:43-51`, `crypto/index.mjs:14-59`, `api/routes/session.mjs:42-110`, `plugins/two-factor/index.mjs:36,46`, `plugins/two-factor/verify-two-factor.mjs:19,25,52,58`, and `@better-auth/passkey/dist/index.mjs:289,429,552` establishes exact runtime semantics:

| Mechanism | When Only `options.secret` Is Set (`BETTER_AUTH_SECRETS` absent) | When `options.secrets` (`[S_curr, S_prev, ...]`) Is Set |
|---|---|---|
| `ctx.context.secret` | `legacySecret` (`create-context.mjs:79`) | **`secretsArray[0].value`** (`create-context.mjs:76`) — overrides any `options.secret` on line 85! |
| `ctx.context.secretConfig` | Bare string (`secret`) | `{ keys: Map<number, string>, currentVersion: secretsArray[0].version, legacySecret }` (`secret-utils.mjs:43-50`) |
| `secretConfig.legacySecret` | N/A | `options.secret \|\| env.BETTER_AUTH_SECRET \|\| env.AUTH_SECRET`, stripped to `undefined` if `=== "better-auth-secret-12345678901234567890"` (`secret-utils.mjs:49`) |
| `symmetricEncrypt()` output | **Bare hex** XChaCha20-Poly1305 (`crypto/index.mjs:43`) | **`$ba$<currentVersion>$<hex>`** (`crypto/index.mjs:47`) |
| `symmetricDecrypt()` lookup | `rawDecrypt(keyString, data)` | If `$ba$<ver>$<hex>` -> `keys.get(ver)` (throws if retired). Else -> `rawDecrypt(legacySecret, data)` (throws if `legacySecret` undefined!) |
| Signed cookies & HMACs (`ksb_ba.session_token`, `two_factor`, `trust_device` cookie & `HMAC-SHA256`, `dont_remember`, `better-auth-passkey`) | Signed & verified with `ctx.context.secret` | Signed & verified **ONLY with `secretsArray[0].value`** (`ctx.context.secret`), NEVER `secretsArray[1..]` or `legacySecret`! |

### Critical Configuration Subtlety for `options.secret`
Because `create-context.mjs:71` reads `options.secret || env.BETTER_AUTH_SECRET || env.AUTH_SECRET || ""`:
- If an environment has **bare-hex legacy rows** encrypted under `BETTER_AUTH_SECRET = S1` and rotates to `BETTER_AUTH_SECRETS = "2:S2,1:S1"`, `options.secret` MUST be explicitly passed as `S1` (so `secretConfig.legacySecret = S1` while `ctx.context.secret = S2`).
- Conversely, once all bare-hex rows are migrated (or on a fresh installation with zero bare-hex rows) and `BETTER_AUTH_SECRET` is retired, pass `options.secret = undefined` AND confirm `process.env.BETTER_AUTH_SECRET` / `AUTH_SECRET` are unset so `legacySecret` cleanly becomes `undefined`.

---

## 3. Safe Migration From Bare-Hex Ciphertext to Versioned Ciphertext (`$ba$<v>$...`)

### 3.1 Complete Inventory of `secretConfig`-Encrypted Columns
Verified across `better-auth@1.7.30`:
1. `ba_two_factor."secret"` — TOTP shared secret (plain base string or `base32:<secret>`).
2. `ba_two_factor."backupCodes"` — JSON stringified `string[]` recovery codes (`backup-codes/index.mjs:47,212,222`).
3. `ba_account."accessToken"`, `ba_account."refreshToken"`, `ba_account."idToken"` — encrypted when non-null and non-empty because `betterAuth.ts:607` sets `account.encryptOAuthTokens: true` (`oauth2/utils.mjs:15,23`).

*(Note: `ba_account."password"` uses Better Auth's password KDF hash `scrypt`—NOT `secretConfig`. `ba_passkey."publicKey"` is base64 public key material—NOT encrypted.)*

### 3.2 Transactional Re-Encryption Protocol (`migrateBetterAuthEncryptedRows`)
1. **Pre-Flight Snapshot & Guard**:
   - Require a freshly created & verified encrypted DB snapshot (`ksb-pre-restore-*.sqlite.enc` / Cloud SQL snapshot) before any write.
   - Verify `secretConfig` is a versioned keyring (`$ba$<currentVersion>$...` target) and record row inventory (`bareHexCount`, `staleVersionCount`, `alreadyCurrentCount`).
2. **Dry-Run Decryption & Structural Validation Pass (Zero Writes)**:
   - Read every candidate column not already prefixed with `` `$ba$${currentVersion}$` ``:
     - Decrypt with `symmetricDecrypt({ key: secretConfig, data: col })`. Abort entire batch immediately if **any** row throws (e.g., missing `legacySecret` or retired key version).
     - Validate plaintext semantics before accepting:
       - `ba_two_factor.secret`: non-empty string (`>= 16` chars or valid `base32:` payload).
       - `ba_two_factor.backupCodes`: valid `JSON.parse(plain)` returning `string[]` (can be empty `[]` if all used, or `>= 1` `string` elements).
       - `ba_account.*Token`: non-empty UTF-8 string.
     - Re-encrypt in memory with `symmetricEncrypt({ key: secretConfig, data: plaintext })` (`$ba$<currentVersion>$...`) and assert roundtrip `symmetricDecrypt` returns exact plaintext.
3. **Compare-And-Swap Transactional Commit (`BEGIN IMMEDIATE ... COMMIT`)**:
   - Update each row inside SQLite `BEGIN IMMEDIATE` using optimistic CAS guard matching the exact pre-migration column ciphertexts (`WHERE id = ? AND "secret" = ? AND "backupCodes" = ?` for `ba_two_factor`; `WHERE id = ? AND COALESCE("accessToken", '') = ? ...` for `ba_account`).
   - Any concurrent modification (e.g., user consuming a backup code mid-job -> `changes === 0`) skips/re-reads safely instead of clobbering state.
   - Append a single `audit_events` row (`action = 'BETTER_AUTH_SECRET_REENCRYPT'`) containing **only counts** (`migratedCount`, `skippedCount`, `targetVersion`)—zero ciphertexts or plaintexts.
4. **Rollback**:
   - SQLite errors roll back automatically inside `BEGIN IMMEDIATE`. Post-commit rollback restores from the pre-migration `.sqlite.enc` snapshot or keeps the prior secret in `BETTER_AUTH_SECRETS` alongside `<currentVersion>`.

---

## 4. Atomic MFA Reset, Session Revocation & Trusted-Device Revocation

### 4.1 Gap in Better Auth's Built-In `/two-factor/disable` (`two-factor/index.mjs:275-281`)
Direct inspection of `two-factor/index.mjs:275-281` proves that Better Auth's `/two-factor/disable` only reads the *single current request's* `trust_device` cookie (`disableTrustValue`) and deletes that one row from `ba_verification`—**leaving all other trusted browsers (`trust-device-*`) and active sessions (`ba_session`) intact**! Furthermore, `/two-factor/disable` is intentionally blocked by KSB (`403 MFA_POLICY_MANDATORY`) whenever `mfa_required = 1` (`sessionAssurance.ts:449-455, 491-498`).

### 4.2 Exact `ba_verification` Token Shapes Verified in `better-auth@1.7.30`
- **Trusted Device Row** (`verify-two-factor.mjs:51-57`):
  - `identifier`: `` `trust-device-${32 random chars}` `` (`LIKE 'trust-device-%'`)
  - `value`: **`user.id`** (exact `ba_user.id`)
  - `expiresAt`: `Date(now + trustDeviceMaxAge * 1000)` (`14` days in `betterAuth.ts:777`)
- **Pending 2FA Login Challenge Row** (`two-factor/index.mjs:337-350`, `verify-two-factor.mjs:21-28`):
  - `identifier`: `` `2fa-${20 random chars}` `` (`LIKE '2fa-%'`, **not** `'2fa-attempts-%'`)
  - `value`: **`user.id`**
- **2FA Attempt Counter Row** (`verify-two-factor.mjs:74-96`):
  - `identifier`: `` `2fa-attempts-${challengeIdentifier}` `` (e.g., `2fa-attempts-2fa-...`)
  - `value`: numeric string `"0"`..`"5"` (does **not** contain `userId`, so it MUST be matched via the user's `2fa-%` identifiers!).

### 4.3 Atomic MFA Reset & Full Revocation Transaction (`revokeAllMfaAndSessionsTx`)
Must execute inside a single `BEGIN IMMEDIATE ... COMMIT` transaction (SQLite) / `BEGIN ... COMMIT` (PostgreSQL):
```sql
-- Step 1: Collect pending 2fa challenge identifiers for targetUserId so matching attempt counters are also purged
SELECT "identifier" FROM "ba_verification"
WHERE "value" = ? AND "identifier" LIKE '2fa-%' AND "identifier" NOT LIKE '2fa-attempts-%';

-- Step 2: Delete all TOTP secrets, backup codes, and lockout counters for user
DELETE FROM "ba_two_factor" WHERE "userId" = ?;

-- Step 3: Reset user twoFactorEnabled flag cleanly
UPDATE "ba_user" SET "twoFactorEnabled" = 0, "updatedAt" = ? WHERE "id" = ?;

-- Step 4: Revoke ALL active session assurance records and ALL Better Auth sessions
DELETE FROM "ba_session_assurance" WHERE "userId" = ?;
DELETE FROM "ba_session" WHERE "userId" = ?;

-- Step 5: Revoke ALL trusted-device tokens AND pending 2FA challenges + attempt counters
DELETE FROM "ba_verification"
WHERE ("value" = ? AND ("identifier" LIKE 'trust-device-%' OR "identifier" LIKE '2fa-%'))
   OR "identifier" IN (<'2fa-attempts-' + collected_2fa_identifiers>);

-- Step 6: If operator account is temporarily forced to re-enroll / rotate credentials
UPDATE operator_users SET must_reset_password = 1, updated_at = ? WHERE auth_user_id = ?;

-- Step 7: Append immutable core audit_events row + emit security channel log
INSERT INTO audit_events (...) VALUES (...);
```
*(After transaction commit, any operator calling `POST /api/auth/two-factor/enable` -> `verify-totp` starts cleanly with new secret, 10 new backup codes, zero inherited trusted devices, and zero surviving pre-reset sessions.)*

---

## 5. Exact Better Auth Database Schema & Token Lookup Conditions

Verified across `node_modules/@better-auth/core/dist/db/get-tables.mjs`, `plugins/two-factor/schema.mjs`, `@better-auth/passkey/dist/index.mjs:766-813`, `phase5xAuthSqliteMigrations.ts:21-160`, and `phase5xAuthPostgresSchema.ts:17-150`:

| Table | Primary Key & Unique Keys | Foreign Keys & Constraints | Key Columns & Runtime Lookup Condition |
|---|---|---|---|
| **`ba_user`** | `id` (`PK`), `email` (`UNIQUE`) | `emailVerified` (`0/1` / `BOOLEAN`), `twoFactorEnabled` (`0/1` / `BOOLEAN`) | `id, name, email, emailVerified, image, createdAt, updatedAt, twoFactorEnabled`. Lookup by `id` or `email` (`sign-in/email`). |
| **`ba_session`** | `id` (`PK`), `token` (`UNIQUE`) | `userId -> ba_user(id) ON DELETE CASCADE` (PG: `+ ON UPDATE CASCADE`). Indexes: `userId`, `expiresAt`. | `id, expiresAt, token, createdAt, updatedAt, ipAddress, userAgent, userId`. Lookup: verify HMAC of cookie `ksb_ba.session_token` (`ctx.context.secret`) -> extract raw `token` -> `WHERE "token" = ?` (`session.mjs:42,155`), then check `expiresAt > now`. |
| **`ba_account`** | `id` (`PK`), `UNIQUE(providerId, accountId)` | `userId -> ba_user(id) ON DELETE CASCADE`. Index: `userId`. | `id, accountId, providerId, userId, accessToken, refreshToken, idToken, accessTokenExpiresAt, refreshTokenExpiresAt, scope, password, createdAt, updatedAt`. Lookup: `WHERE "userId" = ? AND "providerId" = 'credential'` for password check (`password` = Better Auth scrypt hash). |
| **`ba_verification`** | `id` (`PK`) | Indexes: `identifier`, `expiresAt`. | `id, identifier, value, expiresAt, createdAt, updatedAt`. Lookup by `identifier`: `trust-device-<32>` (`value = userId`), `2fa-<20>` (`value = userId`), `2fa-attempts-2fa-<20>` (`value = "0".."5"`), or 32-char Passkey WebAuthn challenge (`value = JSON`). |
| **`ba_two_factor`** | `id` (`PK`) *(note: `userId` is indexed, not DB-`UNIQUE` in 015—add pre-check / optional additive unique index in future schema polish)* | `userId -> ba_user(id) ON DELETE CASCADE`. Indexes: `secret`, `userId`. | `id, secret, backupCodes, userId, verified (0/1), failedVerificationCount (>=0), lockedUntil`. Lookup: `WHERE "userId" = ?`. Lockout uses `lockedUntil` + `failedVerificationCount`. |
| **`ba_passkey`** | `id` (`PK`), `credentialID` (`UNIQUE`) | `userId -> ba_user(id) ON DELETE CASCADE`. Indexes: `userId`, `credentialID`. | `id, name, publicKey, userId, credentialID, counter (>=0), deviceType, backedUp (0/1), transports, createdAt, aaguid`. Lookup: `WHERE "credentialID" = ?` on auth (`passkey/dist/index.mjs:558-564`); `WHERE "userId" = ?` on list/exclude. |
| **`ba_rate_limit`** | `id` (`PK`), `key` (`UNIQUE`) | `count >= 0`, `lastRequest` (`BIGINT`). | `id, key, count, lastRequest`. Lookup: `WHERE "key" = ?` keyed by resolved client IP (`x-ksb-client-ip`) + endpoint path. |
| **`ba_session_assurance`** | `sessionId` (`PK`) | `sessionId -> ba_session(id) ON DELETE CASCADE ON UPDATE CASCADE`, `userId -> ba_user(id) ON DELETE CASCADE ON UPDATE CASCADE`. Index: `userId`. | `sessionId, userId, authMethod CHECK(...), mfaVerified, mfaVerifiedAt, reauthenticatedAt, requiresMfaStepUp, updatedAt`. Lookup: `WHERE "sessionId" = ? AND "userId" = ?` (`sessionAssurance.ts:364-370`). |
| **`operator_users`** *(linked columns)* | `idx_operator_users_email` (`lower(email)`), `idx_operator_users_auth_user` (`auth_user_id`) | SQLite 016 triggers / PG `fk_operator_users_auth_user` (`ON DELETE SET NULL ON UPDATE CASCADE`). | `email, auth_user_id, must_reset_password (0/1), mfa_required (0/1 default 1)`. Lookup: `WHERE auth_user_id = ?` then `lower(email) = lower(?)`. |

---

## 6. Passkey vs. MFA Assurance Enforcement (Including Verified `isSignIn` Lockout Gap)

### 6.1 Passkey Does Not Equal MFA in KSB
In `@better-auth/passkey@1.7.30` (`index.mjs:596-607`), `POST /passkey/verify-authentication` directly creates a `ba_session` and sets `ksb_ba.session_token`. KSB (`betterAuth.ts:714-723` and `server.ts:676-715`) correctly records:
- `authMethod = 'passkey'`, `mfaVerified = 0`, `requiresMfaStepUp = mfaRequired ? 1 : 0`, `userVerificationSatisfiesMfa = false`.
- Sensitive Better Auth endpoints (`/change-password`, `/passkey/verify-registration`, `/two-factor/generate-backup-codes`, `/list-sessions`, etc.) are blocked by `checkSensitiveEndpointPolicy` (`sessionAssurance.ts:499-507`) with `403 MFA_ASSURANCE_REQUIRED` until TOTP/backup-code step-up upgrades the session to `passkey_totp` or `passkey_backup_code`.

### 6.2 CRITICAL VERIFIED GAP — Post-Passkey MFA Step-Up Bypasses Better Auth's `accountLockout`!
Inspection of installed `better-auth@1.7.30` revealed an important bug/limitation in Better Auth's two-factor plugin when upgrading an existing session (such as a Passkey login requiring MFA step-up):
- `verify-two-factor.mjs:15-16, 104-118`: When an active `ba_session` is present (Passkey login), `verifyTwoFactor(ctx)` enters the session branch where `session.session` is non-null and `beginAttempt()` is a no-op!
- `totp/index.mjs:139, 149-150, 167, 170` AND `backup-codes/index.mjs:205-220`:
  ```js
  const isSignIn = !session.session; // FALSE for Passkey sessions!
  if (isSignIn) await assertTwoFactorNotLocked(ctx, twoFactorTable, twoFactor);
  ...
  if (isSignIn) await recordTwoFactorFailure(ctx, twoFactorTable, twoFactor);
  ```
- **Impact**: During post-Passkey step-up (`POST /api/auth/two-factor/verify-totp` or `/verify-backup-code`), Better Auth **completely skips `ba_two_factor.lockedUntil` / `failedVerificationCount` lockout**, leaving only the `5/60s` IP-based rate limiter (`betterAuth.ts:620`). An attacker with a stolen passkey/device could retry 5 TOTP guesses every 60 seconds indefinitely across distributed IPs without triggering the 15-minute `accountLockout`!

**Required Mitigation (Phase D / Pre-Cutover):**
In `server.ts` around `betterAuthNodeHandler` (`lines 576-605, 718-759`):
1. For ALL `POST /two-factor/verify-totp` and `POST /two-factor/verify-backup-code` requests that have `preSession`, enforce KSB persistent lockout **before** delegating to `betterAuthInstance.handler(webReq)`:
   - Check `ba_two_factor.lockedUntil` (reject `429` if `lockedUntil > now`) AND `reauthLockouts.getLockoutRemainingMs(`${preSession.user.id}:${clientIp}`)`.
2. On non-200 failure from `betterAuthInstance.handler(webReq)`, increment `ba_two_factor.failedVerificationCount` (setting `lockedUntil = now + 900_000` at threshold `5`) AND `reauthLockouts.recordFailure(...)` + emit `security` alert. On 200 success, reset `failedVerificationCount = 0, lockedUntil = NULL`.

### 6.3 Stage C `/api/admin/*` Cutover & IP Header Enforcement Invariants
1. **`/api/admin/*` Enforcement Boundary**: Currently `server.ts:1259-1314` (`requireAdminAuth`) reads `ksb_admin_session` (Stage B kept Better Auth isolated). When Stage C connects Better Auth to `/api/admin/*`, `requireAdminAuth` MUST reject any Better Auth session where `!evalResult.authenticated || !evalResult.mfaSatisfied` (`403 MFA_ASSURANCE_REQUIRED`), allowing `mfaVerified === false` ONLY on `/api/auth/ksb/session-assurance`, `/api/auth/ksb/reauthenticate`, `/api/auth/two-factor/*`, `/api/auth/sign-out`, and `/api/auth/get-session`.
2. **Client IP Anti-Spoofing (`server.ts:993-998`)**: Preserve unconditional overwrite `req.headers[BETTER_AUTH_CLIENT_IP_HEADER] = getClientIp(req)` so external callers can never forge `x-ksb-client-ip` to evade `/two-factor/*` or `/sign-in/email` database rate limits.

---

## 7. Backup-Code Compromise & Recovery Governance

### 7.1 Threat Analysis of `storeBackupCodes: 'encrypted'` (`two-factor/index.mjs:60-63`)
Better Auth defaults to symmetric encryption (`$ba$<ver>$<hex>`) of the JSON backup-code array (`backup-codes/index.mjs:20,47,212,222`), and protects `viewBackupCodes` as `createAuthEndpoint.serverOnly` (`backup-codes/index.mjs:330`).
- **Implication**: Backup codes can still be decrypted offline if an attacker compromises **both** the SQLite/Cloud SQL database **and** `BETTER_AUTH_SECRET(S)`.
- **Compensating Governance**:
  1. Never allow logical JSON backups (`backup.ts:584`) to include `ba_two_factor`; encrypt all physical `.sqlite.enc` backups under a strictly **separated** key (`KSB_BACKUP_ENCRYPTION_KEYS !== BETTER_AUTH_SECRETS`).
  2. Enforce `reauthFresh <= 10m` + `mfaSatisfied` + password check (`backup-codes/index.mjs:76`) on `POST /api/auth/two-factor/generate-backup-codes`.
  3. Evaluate Stage C upgrade to Better Auth `backupCodeOptions.customBackupCodesFn` / HMAC-SHA256-salted one-way hashes (preserving CAS single-use verification via `incrementOne` on `backupCodes`) if `viewBackupCodes` is never needed.

### 7.2 Role-Bounded Recovery Governance Policy

| Scenario | Authorized Initiator | Mandatory Preconditions | Execution Channel & Audit Outcome |
|---|---|---|---|
| **Subordinate Admin (`admin` / `staff`) Lost Authenticator + Backup Codes** | **`owner` role ONLY** | Owner holds active session with `mfaVerified = true`, `reauthFresh <= 10 min`, and passes fresh password/TOTP reauthentication immediately prior to reset. | Authenticated owner admin route calling `revokeAllMfaAndSessionsTx(targetUserId)` + `must_reset_password = 1` + `audit_events` (`MFA_ADMIN_RESET`) + Sentinel `HIGH` alert. Self-service HTTP MFA reset is **strictly prohibited**. |
| **`owner` Total Lockout (Lost Device + All 10 Backup Codes)** | **Business Owner + Infrastructure Custodian** | Out-of-band identity verification + direct host/Cloud Run Job / Cloud SQL Bastion shell + GCP Secret Manager access (never reachable over HTTP!). | Offline break-glass CLI executes `revokeAllMfaAndSessionsTx(ownerUserId)`, writes immutable `audit_events` (`MFA_BREAK_GLASS_RESET`), emits `critical` channel JSON log, and forces fresh TOTP enrollment upon next login. |
| **Backup Code Leakage or Compromise Suspected** | Owner or Automated Compromise Playbook | Any evidence of DB exfiltration alongside secret access, or suspected recovery-code disclosure. | Immediate regeneration (`generate-backup-codes`) if secret intact; if secret also exposed -> full secret rotation + `revokeAllMfaAndSessionsTx` for all affected accounts + password & OAuth token reset. |

---

## 8. Rotation Rollback & Key-Retirement Prerequisites

### 8.1 Mandatory SQL Verification Gates Before Retiring Any Key Version (`v_old`) or `BETTER_AUTH_SECRET`
An operator or automation script MUST NOT remove `<v_old>` from `BETTER_AUTH_SECRETS` or unset legacy `BETTER_AUTH_SECRET` until **ALL FOUR** zero-row checks pass:

```sql
-- Gate 1: Zero bare-hex TOTP or backup-code rows remaining (required before removing legacy BETTER_AUTH_SECRET)
SELECT COUNT(*) AS legacy_bare_hex_2fa
FROM "ba_two_factor"
WHERE "secret" NOT LIKE '$ba$%'
   OR "backupCodes" NOT LIKE '$ba$%';

-- Gate 2: Zero rows encrypted under v_old in ba_two_factor (required before removing v_old from BETTER_AUTH_SECRETS)
SELECT COUNT(*) AS old_ver_2fa
FROM "ba_two_factor"
WHERE "secret" LIKE '$ba$' || :v_old || '$%'
   OR "backupCodes" LIKE '$ba$' || :v_old || '$%';

-- Gate 3: Zero bare-hex or v_old OAuth tokens in ba_account
SELECT COUNT(*) AS legacy_or_old_oauth
FROM "ba_account"
WHERE ("accessToken" IS NOT NULL AND "accessToken" != '' AND ("accessToken" NOT LIKE '$ba$%' OR "accessToken" LIKE '$ba$' || :v_old || '$%'))
   OR ("refreshToken" IS NOT NULL AND "refreshToken" != '' AND ("refreshToken" NOT LIKE '$ba$%' OR "refreshToken" LIKE '$ba$' || :v_old || '$%'))
   OR ("idToken" IS NOT NULL AND "idToken" != '' AND ("idToken" NOT LIKE '$ba$%' OR "idToken" LIKE '$ba$' || :v_old || '$%'));
```
- **Additional Time-Based Gate**: Wait at least `max(sessionExpiresIn=12h, twoFactorCookieMaxAge=10m, trustDeviceMaxAge=14d)` OR accept deterministic cookie re-login after primary rotation (`secrets[0]` swap). Retain `<v_old>` in secondary position (`secrets[1+]`) until migration SQL gates return `0` across production and all staging replicas.

### 8.2 Rotation Rollback Rules
1. **Before `v_old` Retirement (Non-Destructive Reorder Rollback)**:
   - Reorder `BETTER_AUTH_SECRETS` from `"<N+1>:<S_{N+1}>,<N>:<S_N>"` back to `"<N>:<S_N>,<N+1>:<S_{N+1}>"`.
   - **Invariant**: NEVER remove `<N+1>` from `BETTER_AUTH_SECRETS` after any row has been written with `$ba$<N+1>$`, unless rolling back the entire database to the pre-rotation `.sqlite.enc` / Cloud SQL PITR snapshot! Keeping `<N+1>` secondary prevents admin lockout on any TOTP enrolled or backup code rotated during the cutover window.
2. **Post-Compromise Emergency Rotation Rollback Decision Tree**:
   - **Case 1 — Secret `S_N` leaked, DB NOT leaked**: Run `migrateBetterAuthEncryptedRows` (`N -> N+1`) in an isolated admin job with temporary keyring `"<N+1>:<S_{N+1}>,<N>:<S_N>"`, verify Gates 1–3 return `0`, then deploy `"<N+1>:<S_{N+1}>"` (purging `S_N`, immediately invalidating all `v_N` sessions and `trust_device` cookies while preserving admin TOTP seeds).
   - **Case 2 — BOTH DB AND Secret `S_N` leaked**: **Do NOT migrate compromised TOTP seeds.** Deploy `"<N+1>:<S_{N+1}>"` without `S_N`, execute `revokeAllMfaAndSessionsTx` for every user, clear OAuth tokens in `ba_account`, force password resets (`must_reset_password = 1`), and re-enroll TOTP + Passkeys cleanly via owner/offline break-glass governance.
