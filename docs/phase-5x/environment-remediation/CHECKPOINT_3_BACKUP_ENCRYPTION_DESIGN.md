# Checkpoint 3 Design — Production Backup Encryption, Key Derivation, Compatibility & Recovery

**Project:** KITA SIAP BANTU (KSB)  
**Phase / Gate:** Checkpoint 3 — Design-Only Specification (NO code or DB modifications performed)  
**Scope:** Covers items 1–5 of the Checkpoint 3 Design Scope:
1. Production backup encryption architecture
2. AES-256-GCM implementation review (`server/db/backup.ts`)
3. Backup key derivation and entropy requirements
4. Existing backup compatibility analysis
5. Backup recovery and rollback design

---

## 1. Current Baseline Audit (Verified Against Source & Disk)

### 1.1 Source Modules & Endpoints Audited
- `server/db/backup.ts` (`lines 1-781`):
  - Encryption format `BACKUP_ENVELOPE_FORMAT = 'ksb-backup-enc-v1'` (`line 11`), fixed `BACKUP_AAD = Buffer.from('ksb-backup-v1', 'utf8')` (`line 12`), static hardcoded salt `BACKUP_KEY_SALT = 'ksb-backup-aes-gcm-v1'` (`line 13`).
  - `resolveBackupEncryptionKey()` (`lines 86-102`): checks `raw.length >= 16` chars, runs `crypto.scryptSync(raw, BACKUP_KEY_SALT, 32)` with Node default parameters (`N=16384, r=8, p=1`), caches raw secret string -> derived `Buffer` in process-local `Map` (`max 8` entries).
  - `runDailyBackupIfNeeded()` (`lines 278-344`): if `resolveBackupEncryptionKey()` returns `null`, writes **plaintext** `ksb-auto-backup-YYYY-MM-DD.json` (`0o600`), even when `NODE_ENV === 'production'`.
  - `createPreRestoreSnapshot()` (`lines 224-276`): uses `VACUUM INTO` to write unencrypted `ksb-pre-restore-<timestamp>-<hex>.sqlite` (`0o600`) inside `<dataDir>/backups/` (`line 776` acknowledges it contains structured SQLite binary data with no encryption layer).
  - `uploadDailyBackupOffSite()` / `getOffSiteBackupConfigStatus()` (`lines 459-502, 717-746`): returns `BLOCKED` (`UnconfiguredOffSiteBackupError`) awaiting Cloud Storage + Cloud KMS (`KSB_OFFSITE_BACKUP_BUCKET`, `KSB_BACKUP_KMS_KEY`) integration.
- `server/security/startupConfig.ts` (`lines 125-130`):
  - `assertProductionSecurityConfig()` only validates `backupKey.length >= 16` **when non-empty**. Omitting `KSB_BACKUP_ENCRYPTION_KEY` in production is allowed at startup!
- `server.ts` (`lines 765-779`, `3260-3392`):
  - Startup logs `'backup_encryption_unconfigured'` on `{ channel: 'critical' }` if `IS_PROD && !isEncryptedBackupConfigured()`, then proceeds to run `startDailyBackupScheduler()` and write plaintext daily JSON backups.
  - `GET /api/admin/backup/export`: defaults to plaintext JSON unless `?encrypted=1|true` is passed (`line 3271`).
  - `POST /api/admin/backup/import`: supports both plaintext JSON and `ksb-backup-enc-v1` envelope (`lines 3372-3375`).
- `server/db/repository.ts` (`lines 3207-3505`):
  - `importBackupTx()` creates an unencrypted pre-restore SQLite snapshot (`line 3226`), rejects overwrite if `payment_ledger` has rows (`lines 3231-3243`), and restores `service_categories`, `tariff_specs`, `tariff_conditions`, `technicians`, `customers`, `service_orders`, and opening ledger rows. It does **not** back up or restore `operator_users`, `audit_events`, `order_media`, or `ba_*` tables.
- **Disk Artifact Observed (Read-Only)**:
  - `/app/applet/3000/backups/ksb-auto-backup-2026-12-09.json` (`18,941` bytes) currently exists on preview disk as a plaintext logical backup (`orders`, `tariffs`, `technicians`, `version: 4`, without `techPortalToken`).

---

## 2. AES-256-GCM Implementation Review (`server/db/backup.ts`)

| Dimension | Current Implementation (`backup.ts`) | Cryptographic Assessment | Risk / Defect Classification |
|---|---|---|---|
| **Cipher & Mode** | `aes-256-gcm` (`lines 133, 181`), Node OpenSSL EVP | Sound AEAD primitive (256-bit key, authenticated encryption). | Acceptable primitive |
| **IV / Nonce** | 12 bytes via `crypto.randomBytes(12)` (`line 132`) | Standard 96-bit NIST SP 800-38D IV; safe per-key up to ~2^32 random encryptions with negligible collision risk if key/salt is rotated cleanly. | Acceptable (improved further when paired with per-envelope salt/HKDF subkey) |
| **Auth Tag** | Default 16 bytes (128-bit) (`tag.length !== 16` check at `line 176`) | Full 128-bit GCM tag verified via `decipher.setAuthTag(tag)` + `decipher.final()`. | Sound |
| **Key Derivation (KDF)** | `crypto.scryptSync(raw, 'ksb-backup-aes-gcm-v1', 32)` (`line 96`) | **Hardcoded global salt** enables precomputation/rainbow-table attacks across deployments/files using the same passphrase and reuses the exact same 256-bit AES key across every backup file forever (no domain separation, no per-file DEK or salt). Uses implicit default `N=16384`. | **HIGH — Static Salt & No Per-Artifact Key Separation** |
| **Secret Entropy & Length** | `raw.length >= 16` (`lines 89, 105`; `startupConfig.ts:126`) | Accepts low-entropy 16-char strings (e.g., `"1111111111111111"` or `"password12345678"` -> < 64 bits entropy for 256-bit AES-256-GCM). | **HIGH — Weak Key Acceptance** |
| **Associated Authenticated Data (AAD)** | Fixed `Buffer.from('ksb-backup-v1', 'utf8')` (`lines 12, 134, 182`) | Envelope metadata (`format`, `alg`, `kid`/keyVersion, `createdAt`, `kdf`, `salt`) is **not bound** into GCM AAD. An attacker could tamper with `createdAt` or metadata headers without invalidating the tag. | **MEDIUM — Unauthenticated Envelope Metadata** |
| **Key Rotation (`kid`)** | None (`EncryptedBackupEnvelope` has no `kid` or `keyVersion`) | Changing `KSB_BACKUP_ENCRYPTION_KEY` makes every historical `.json.enc` backup undecryptable unless an admin manually stores and passes old secrets to `secretOverride`. | **HIGH — No Multi-Key Rotation Support** |
| **Production Fail-Closed** | Optional at startup; plaintext `.json` written when unset (`lines 291-318`) | Production instances missing `KSB_BACKUP_ENCRYPTION_KEY` silently write plaintext customer PII (`customers`, `orders`, phone numbers, addresses) to disk. | **CRITICAL — Silent Plaintext Fallback in Production** |
| **Pre-Restore Snapshot Security** | `ksb-pre-restore-*.sqlite` written unencrypted (`line 239`) | Contains **full** SQLite DB including `operator_users`, `admin_sessions`, `ba_user`, `ba_account`, `ba_two_factor`, and `audit_events` in unencrypted binary form on disk. | **HIGH — Unencrypted Full-DB Snapshot Exposure** |
| **Key Caching Hygiene** | `derivedBackupKeyCache` caches `raw` secret string as JS `Map` key (`line 94`) | Retains raw key strings in V8 heap unnecessarily; no zeroization / bounded secret digest keying. | **LOW — Heap Key Hygiene** |

---

## 3. Target Production Backup Encryption Architecture

### 3.1 Core Architectural Principles
1. **Fail-Closed Encryption in Production (`NODE_ENV === 'production'`)**:
   - `KSB_BACKUP_ENCRYPTION_KEY` (or a configured keyring `KSB_BACKUP_ENCRYPTION_KEYS`) MUST be **mandatory** in production startup (`assertProductionSecurityConfig()`).
   - `runDailyBackupIfNeeded()` in production MUST refuse to write unencrypted `.json` backups (explicitly fail-closed rather than silently downgrading to plaintext).
   - `GET /api/admin/backup/export` in production MUST default to encrypted (`.json.enc`) or require explicit authenticated break-glass override only in non-production (`!IS_PROD`).
2. **Two-Tier Logical + Physical Backup Architecture**:
   - **Tier 1 — Logical CRM Bundle (`ksb-backup-enc-v2`)**: Exports orders (scrubbed of `techPortalToken`), tariffs, and technicians. Encrypted client-side/app-side using AES-256-GCM envelope v2 with per-backup random 16-byte salt/nonce and authenticated metadata AAD.
   - **Tier 2 — Pre-Restore Snapshots & Physical Disaster Recovery (`.sqlite.enc`)**: `createPreRestoreSnapshot()` writes `VACUUM INTO` into a restricted temp file (`0o600`), **immediately encrypts** it into `ksb-pre-restore-<stamp>-<hex>.sqlite.enc` using AES-256-GCM (streaming chunked AEAD or bounded buffer AEAD), verifies decryption/integrity header, and **securely deletes** the plaintext `.sqlite` temp file in `finally`. (Plaintext `.sqlite` snapshots are forbidden from persisting on disk when encryption is enabled / in production.)
   - **Tier 3 — Off-Site Cloud Backup (GCS + Cloud KMS Envelope Encryption)**:
     When `KSB_OFFSITE_BACKUP_BUCKET` and `KSB_BACKUP_KMS_KEY` are provisioned (Phase 4/F):
     1. Generate a fresh 256-bit random Data Encryption Key (`DEK = crypto.randomBytes(32)`).
     2. Encrypt the payload (logical `.json` or full DB snapshot `.sqlite`) locally with AES-256-GCM using `DEK` and canonical AAD.
     3. Wrap `DEK` via Google Cloud KMS `encrypt(name = KSB_BACKUP_KMS_KEY, plaintext = DEK, additionalAuthenticatedData = artifactAad)`.
     4. Store envelope (`ksb-backup-kms-v2`) containing `{ format, alg, kmsKeyVersion, wrappedDek, iv, tag, aadMeta, ciphertext, payloadSha256 }` in `KSB_OFFSITE_BACKUP_BUCKET` (with GCS Object Versioning + Bucket Lock / retention policy + Uniform Bucket-Level Access).
     5. Zeroize plaintext `DEK.fill(0)` immediately after encryption.
     6. *Local-only vs KMS independence*: Local `KSB_BACKUP_ENCRYPTION_KEY(S)` remains supported even during Cloud KMS outages or local disaster recovery without GCP KMS reachability, unless policy explicitly requires KMS-only mode.

### 3.2 Canonical Encrypted Envelope Schema (`ksb-backup-enc-v2`)

```json
{
  "format": "ksb-backup-enc-v2",
  "alg": "aes-256-gcm",
  "kid": "k2",
  "kdf": "hkdf-sha256",
  "salt": "<base64 16 bytes>",
  "iv": "<base64 12 bytes>",
  "tag": "<base64 16 bytes>",
  "createdAt": "2026-12-09T00:00:00.000Z",
  "artifactType": "logical-crm-v4",
  "ciphertext": "<base64>"
}
```
*(When key material is supplied as a passphrase instead of a 256-bit raw key, `"kdf": "scrypt-v1"` with explicit parameters `"kdfParams": { "N": 32768, "r": 8, "p": 1 }` may be used—see Section 4.)*

**AAD Binding Specification (`aadBuffer`)**:
Instead of static `'ksb-backup-v1'`, v2 MUST bind canonical envelope metadata into GCM AAD:
```ts
const aadString = `${envelope.format}|${envelope.alg}|${envelope.kid}|${envelope.kdf}|${envelope.salt}|${envelope.createdAt}|${envelope.artifactType}`;
cipher.setAAD(Buffer.from(aadString, 'utf8'));
```
Any modification to `kid`, `kdf`, `salt`, `createdAt`, or `artifactType` fails GCM tag verification before plaintext ever exits `decipher.final()`.

---

## 4. Backup Key Derivation and Entropy Requirements

### 4.1 Key Input Modes & Validation Rules
Support two cleanly typed key formats inside `KSB_BACKUP_ENCRYPTION_KEY` (and keyring `KSB_BACKUP_ENCRYPTION_KEYS`), while rejecting weak inputs **fail-closed in production**:

1. **Recommended Production Format — 256-Bit High-Entropy Key (`hex:` or `base64:`)**:
   - `hex:<64 hex chars>` (exact 32 bytes / 256 bits) or `base64:<44 chars decoding to 32 bytes>`.
   - Recommended generation command: `openssl rand -hex 32` or `openssl rand -base64 32`.
   - **Key Derivation**: **HKDF-SHA256** (`crypto.hkdfSync('sha256', masterKeyBytes, perFileSalt16, Buffer.from('ksb-backup-dek-v2:' + artifactType), 32)`).
   - **Why HKDF-SHA256 for 256-bit keys?** Derives a unique cryptographic 256-bit subkey per backup file using a 16-byte random salt + domain info without unnecessary scrypt latency/memory spikes on Cloud Run (`512Mi` RAM limit in `deploy/cloudrun.service.yaml:31`), while limiting cryptoperiod/nonce accumulation per derived key to a single file (`1` message per derived key!).
2. **Legacy / Raw String Master Secret Format (Minimum 32 Chars, High Entropy)**:
   - Unprefixed string in `KSB_BACKUP_ENCRYPTION_KEY` (required `>= 32` chars in production, upgrading from current `>= 16`!).
   - Reject trivial/low-entropy values in production:
     - Minimum length `32` characters (`>= 128` bits estimated character-set entropy, e.g., unique char count & Shannon check blocking repeated patterns like `"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"` or sequential strings, and rejecting equality with `KSB_SESSION_SECRET` and `BETTER_AUTH_SECRET`!).
   - **Key Derivation**: `crypto.scryptSync(secretBuf, perFileSalt16, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })` (~32 MiB RAM, safely within Cloud Run `512Mi` container limit), followed by HKDF-SHA256 domain expansion if needed.
   - Cache key identifier must use `SHA-256(masterSecret + salt)` or not cache per-file salts at all (since HKDF-SHA256 takes microseconds and scrypt runs once per backup write/read, avoiding storing plaintext secrets in `Map` keys).

### 4.2 Key Separation Requirement
- `assertProductionSecurityConfig()` MUST enforce that `KSB_BACKUP_ENCRYPTION_KEY` (and every entry in `KSB_BACKUP_ENCRYPTION_KEYS`) is **distinct** from `KSB_SESSION_SECRET`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_SECRETS`, `KSB_WEBHOOK_SECRET`, and `KSB_ADMIN_BOOTSTRAP_TOKEN`.

---

## 5. Multi-Key Versioning & Rotation for Backups

Introduce additive keyring support:
- **Env Variable**: `KSB_BACKUP_ENCRYPTION_KEYS` (format: `"k2:base64:...,k1:hex:..."`, where the **first entry** is the active encryption `kid`, and subsequent entries remain decryption-capable for historical backups).
- **Backward Compatibility with `KSB_BACKUP_ENCRYPTION_KEY`**:
  - If only `KSB_BACKUP_ENCRYPTION_KEY` is set, treat it as `kid: "v1"` (for v1 envelopes or single-key v2 envelopes).
  - If both `KSB_BACKUP_ENCRYPTION_KEYS` and `KSB_BACKUP_ENCRYPTION_KEY` are set, active key encrypts with `KSB_BACKUP_ENCRYPTION_KEYS[0]`, while `KSB_BACKUP_ENCRYPTION_KEY` is registered as fallback `"legacy-v1"` for decrypting older v1 artifacts.
- **Redaction Requirement (Phase C Alignment)**:
  - `server/security/redaction.ts` already discovers `*_ENCRYPTION_KEY` and `*_KEYS`? Wait: `EXPLICIT_SENSITIVE_ENV_KEYS` lists `KSB_BACKUP_ENCRYPTION_KEY`, and `DISCOVERED_SENSITIVE_ENV_KEY_SUFFIX` checks `_ENCRYPTION_KEY` (`redaction.ts:24`)—NOT `_ENCRYPTION_KEYS` plural! Therefore, **Phase D implementation MUST add `'KSB_BACKUP_ENCRYPTION_KEYS'` (with comma/`kid:` inner-segment parsing just like `BETTER_AUTH_SECRETS`) to `server/security/redaction.ts`**.

---

## 6. Existing Backup Compatibility Analysis

### 6.1 Concrete Artifacts Identified
1. **Existing `ksb-backup-enc-v1` Encrypted Files**:
   - Format: `{ format: 'ksb-backup-enc-v1', alg: 'aes-256-gcm', iv, tag, ciphertext, createdAt }`.
   - Derived key: `scryptSync(raw, 'ksb-backup-aes-gcm-v1', 32)` with default `N=16384, r=8, p=1` and static AAD `'ksb-backup-v1'`.
   - **Compatibility Rule**: `decryptBackupText()` MUST continue supporting `ksb-backup-enc-v1` in read-only / decrypt mode by checking `parsed.format === 'ksb-backup-enc-v1'` and iterating the configured keyring (preferring `'legacy-v1'` / `KSB_BACKUP_ENCRYPTION_KEY`, or trying configured keys in order if no `kid` exists on v1).
   - **Do NOT modify existing v1 backups in place**; provide an explicit opt-in re-encryption utility/admin action (`POST /api/admin/backup/reencrypt`) that writes new atomic `.tmp -> rename` `v2` artifacts only after decryption & schema verification succeed.
2. **Existing Plaintext `.json` Backups (Confirmed Present on Disk)**:
   - `/app/applet/3000/backups/ksb-auto-backup-2026-12-09.json` (`18,941` bytes) exists in the preview directory without `ksb-backup-enc-*` envelope.
   - **Preservation Guarantee**: Nothing in Phase D may touch or alter `/app/applet/3000/backups/ksb-auto-backup-2026-12-09.json`.
   - **Production Policy for Plaintext Imports**:
     - `verifyBackupBundle()` / `POST /api/admin/backup/verify`: reports `encrypted: false` clearly.
     - `POST /api/admin/backup/import`: in `isProd === true`, reject plaintext JSON backup imports by default (`400/403`) **unless** an explicit emergency migration flag/header (`allowPlaintextLegacyImport: true` + `backups.manage` permission + audit event `BACKUP_PLAINTEXT_LEGACY_IMPORTED`) is supplied, preventing accidental unencrypted backup workflows while preserving emergency migration paths.
3. **Existing Unencrypted `ksb-pre-restore-*.sqlite` Snapshots**:
   - Historical unencrypted snapshots remain readable by `sqlite3` / `DatabaseSync` recovery tools; newly created pre-restore snapshots under Phase D use `.sqlite.enc` when encryption is active (mandatory in production).

---

## 7. Backup Recovery & Rollback Design

### 7.1 Restore Pre-Conditions & Verification Flow (`POST /api/admin/backup/import`)
1. **Strict Validation Before Any Write**:
   - Detect format (`ksb-backup-enc-v2`, `ksb-backup-enc-v1`, or plaintext in dev/explicit override).
   - Decrypt with keyring lookup by `kid` (v2) or legacy fallback (v1). Reject on any GCM auth-tag failure or AAD mismatch (`400`, record `backup_integrity_failure` alert via Sentinel).
   - Run `verifyBackupBundle()` checks: version `>= 4`, collection schemas, zero `techPortalToken` / `ba_*` / `operator_users` credential leaks, financial equation `totalPrice = max(0, basePrice + conditionCost - discount)`, `paidAmount <= totalPrice`.
   - Verify `payment_ledger` guard (`409 Conflict` if active append-only ledger rows exist—preserving ADIS financial immutability).
2. **Atomic Encrypted Pre-Restore Snapshot**:
   - Execute `VACUUM INTO <tmp.sqlite>` -> verify `PRAGMA integrity_check = ok` on `<tmp.sqlite>` -> encrypt `<tmp.sqlite>` into `ksb-pre-restore-<stamp>-<hex>.sqlite.enc` -> delete `<tmp.sqlite>` in `finally`.
3. **Transactional Restore (`BEGIN IMMEDIATE ... COMMIT`)**:
   - Any failure mid-transaction rolls back SQLite cleanly while leaving the `.sqlite.enc` pre-restore snapshot intact on disk.

### 7.2 Disaster Recovery & Rollback Playbook
- **Scenario A — Failed Logical Import**: SQLite transaction rolls back automatically. If post-commit operator intervention requires reverting, decrypt the corresponding `ksb-pre-restore-*.sqlite.enc` using offline CLI tool / admin recovery script (`decryptPreRestoreSnapshot(encPath, keyRing)` -> verify `PRAGMA integrity_check = ok` -> stop Node process -> atomically swap SQLite DB + remove stale `-wal`/`-shm` -> restart service).
- **Scenario B — `KSB_BACKUP_ENCRYPTION_KEY` Rotation Rollback**:
  - Because `KSB_BACKUP_ENCRYPTION_KEYS` keeps `<newKid>:<newKey>,<oldKid>:<oldKey>`, reverting primary encryption back to `<oldKid>` merely reorders the env list (`<oldKid>:<oldKey>,<newKid>:<newKey>`); both old and newly written `v2` backups remain decryptable without data loss.
- **Scenario C — Application Code Rollback (v2 -> v1)**:
  - Before retiring `v1` code compatibility or deleting pre-rotation secrets, keep dual-read support in place for at least 1 full retention cycle (`30` days default). Never rotate and immediately purge the previous key until new verified `v2` + pre-restore `.sqlite.enc` backups exist across local and off-site storage.

---

## 8. Phase D Acceptance Criteria (Backup Encryption)

1. Production startup (`createApp({ isProd: true })`) fails closed if neither `KSB_BACKUP_ENCRYPTION_KEY` nor `KSB_BACKUP_ENCRYPTION_KEYS` is configured with `>= 32` chars (or valid `hex:`/`base64:` 256-bit key), or if the key matches `KSB_SESSION_SECRET` / `BETTER_AUTH_SECRET`, or fails entropy checks.
2. `runDailyBackupIfNeeded()` in production refuses plaintext writes and always emits `ksb-auto-backup-YYYY-MM-DD.json.enc` (`ksb-backup-enc-v2`).
3. `createPreRestoreSnapshot()` produces `ksb-pre-restore-*.sqlite.enc` with zero residual plaintext `.sqlite` temp file on disk.
4. `decryptBackupText()` successfully decrypts both historical `ksb-backup-enc-v1` payloads and rotated `ksb-backup-enc-v2` payloads across multi-key versions (`kid`), while rejecting tampered `ciphertext`, `iv`, `tag`, `createdAt`, `kid`, or `salt` (AAD enforcement).
5. `redaction.ts` masks `KSB_BACKUP_ENCRYPTION_KEYS` (and inner rotated segments) in logs and Sentinel payloads.
