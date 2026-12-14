# Checkpoint 3 Design Revision — Production Backup Encryption, Streaming AEAD, Keyring Grammar & Recovery

**Project:** KITA SIAP BANTU (KSB)  
**Document Status:** Revision to `CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN.md` (Checkpoint 3 Design Correction)  
**Execution Mode:** Design-Only — **Zero** source code, environment, secret, backup, or database modifications performed.

---

## 1. Purpose of Revision

This revision resolves seven technical design gaps identified during Checkpoint 3 review of `CHECKPOINT_3_BACKUP_ENCRYPTION_DESIGN.md` against KSB's actual runtime (`node:sqlite` on Node 22, `server/db/backup.ts`, `server/db/database.ts`, `server/db/repository.ts`, `server/security/startupConfig.ts`, `server/security/redaction.ts`, and `deploy/cloudrun.service.yaml`'s `512Mi` RAM ceiling).

---

## 2. Plaintext Temporary Snapshot Exposure & Filesystem Deletion Limitations

### 2.1 Current Limitation (`server/db/backup.ts:224-276`)
`createPreRestoreSnapshot()` calls `db.exec("VACUUM INTO '<backupDir>/.ksb-pre-restore-...sqlite.tmp'")`, verifies `PRAGMA integrity_check`, and renames it to an unencrypted `ksb-pre-restore-*.sqlite` file (`0o600`). Even if immediately encrypted and followed by `fs.unlinkSync(tmpPath)`:
- **POSIX `unlink()` is not cryptographic erasure**: `unlink()` removes only the directory entry. Data blocks remain readable at the block layer on SSD wear-leveling / FTL, Copy-on-Write filesystems (btrfs, ZFS, APFS), container `overlay2` layers, and ext4/xfs journals.
- **Process crash / OOM window**: A `SIGKILL` or OOM between `VACUUM INTO` completion and `unlinkSync` leaves an unencrypted full-database snapshot (`ba_user`, `ba_two_factor`, `operator_users`, `customers`, `payment_ledger`) on persistent `<dataDir>/backups/`.
- **Why `VACUUM INTO` cannot be bypassed directly in `node:sqlite`**: Node 22's built-in `DatabaseSync` exposes no `db.serialize()` in-memory buffer API, and `ksb_ops.sqlite` runs in `WAL` mode (`server/db/database.ts:805`), making `VACUUM INTO` the only transactional snapshot primitive that merges live WAL pages into a self-contained SQLite image.

### 2.2 Revised Plaintext Containment Controls
1. **Volatile RAM Staging Priority (`/dev/shm`)**:
   - Inspect `/dev/shm` availability (`statfsSync('/dev/shm')` on Linux) and estimated DB footprint (`page_count * page_size` via `PRAGMA`).
   - When `/dev/shm` is writable and free capacity exceeds `max(64 MiB, 2.5 * dbSizeBytes)`, create an ephemeral `0o700` staging directory inside `/dev/shm/ksb-snap-XXXXXX` so plaintext snapshot bytes never touch persistent disk blocks.
   - Fallback when `/dev/shm` is absent or undersized: create ephemeral staging directory under `os.tmpdir()` (`0o700`)—**never** inside persistent `<dataDir>/backups/`—with file mode `0o600`.
2. **Best-Effort Overwrite-Before-Unlink (Defense-in-Depth Only)**:
   - On `finally` cleanup of temporary `.sqlite.tmp` files (especially when not on `/dev/shm`), open `O_RDWR`, overwrite blocks with zeros (`Buffer.alloc(65536)`), call `fs.fsyncSync(fd)`, close, and `unlinkSync` + `fs.rmSync(tmpDir, { recursive: true, force: true })`.
   - **Explicit Caveat**: Document in ops runbooks that zero-overwrite is *best-effort defense-in-depth* and does **not** erase COW/SSD FTL copies; therefore, **host/cloud disk encryption (GCP Persistent Disk CMEK / container ephemeral disk encryption) MUST be enabled** in production so physical media never holds plaintext blocks.
3. **Verification Without Sidecars**:
   - `VACUUM INTO` emits a standalone `journal_mode=DELETE` SQLite file. Opening it strictly with `new DatabaseSync(tmpPath, { readOnly: true })` and executing `PRAGMA temp_store = MEMORY; PRAGMA integrity_check;` ensures SQLite creates zero `-wal` / `-shm` / `-journal` sidecars in staging.
4. **Orphan Temp Sweeper**:
   - Startup and backup scheduler ticks sweep stale `ksb-snap-*` and `.ksb-pre-restore-*.sqlite.tmp` staging artifacts older than `15` minutes while strictly preserving valid `.sqlite`, `.sqlite.enc`, `.json`, and `.json.enc` backup artifacts.

---

## 3. Bounded-Buffer vs. Chunked AEAD Encryption Strategy

### 3.1 Memory Budget Constraint (`deploy/cloudrun.service.yaml:31`)
Production Cloud Run container limit is **`512Mi`**. Base64 JSON encoding expands ciphertext by `+33%` plus UTF-8 string overhead in V8, so loading large database snapshots as monolithic base64 JSON strings creates severe OOM risk.

### 3.2 Split Artifact Strategy

| Artifact Class | Format & Extension | Encryption Mode | Size & Memory Ceiling |
|---|---|---|---|
| **Logical CRM Bundle** (`orders`, `tariffs`, `technicians`) | `ksb-backup-enc-v2` JSON (`*.json.enc`) | Bounded single-shot AES-256-GCM + per-file HKDF/scrypt salt & full metadata AAD | Hard ceiling **`32 MiB`** plaintext (`MAX_LOGICAL_BACKUP_BYTES`). Fail-closed above limit with directive to use physical snapshot. |
| **Physical SQLite Pre-Restore Snapshot** (`ksb-pre-restore-*.sqlite.enc`) | `ksb-sqlite-enc-v2` Binary Framed (`*.sqlite.enc`) | **Chunked Streaming AES-256-GCM** (`256 KiB` chunks) using `fs.createReadStream` / FD read loop | Constant **`~2–4 MiB`** heap footprint for any DB size (`100 MiB+` safe under `512Mi` Cloud Run). |

### 3.3 `ksb-sqlite-enc-v2` Chunked Streaming AEAD Binary Specification
```
[ 8B Magic: "KSBENC2\0" ]
[ 4B Header Length (uint32 BE, max 16 KiB) ]
[ Header JSON (UTF-8): {
    "format": "ksb-sqlite-enc-v2",
    "alg": "aes-256-gcm",
    "kid": "<activeKid>",
    "kdf": "hkdf-sha256" | "scrypt-v1",
    "kdfParams": { "N": 32768, "r": 8, "p": 1 }?,
    "salt": "<base64 16B>",
    "baseNonce": "<base64 12B>",
    "chunkSize": 262144,
    "createdAt": "<ISO-8601>",
    "artifactType": "sqlite-snapshot",
    "plaintextBytes": <integer>
  } ]
Followed by 1..N encrypted chunk frames (even when plaintextBytes == 0 -> 1 final empty chunk):
  [ 4B Plaintext Chunk Length (uint32 BE, 0..262144) ]
  [ Ciphertext (exact same byte length as Plaintext Chunk Length) ]
  [ 16B GCM Auth Tag ]
```

**Per-Chunk Nonce & AAD Binding (Anti-Reorder & Anti-Truncation Guarantee):**
- Let `headerHash = SHA-256(rawHeaderBytes)` (`32` bytes).
- For chunk index `i` (`0, 1, ..., N-1`), let `isFinal = (offsetAfterChunk === plaintextBytes) ? 1 : 0`:
  - **Chunk Nonce (`12` bytes)**: `baseNonce XOR [0x00000000, uint64be(i)]` (deterministic unique nonce per chunk under a single per-file DEK; never repeats across `2^64` chunks).
  - **Chunk AAD (`41` bytes)**: `headerHash (32B) || uint64be(i) (8B) || uint8(isFinal) (1B)`.
- **Decryption Rules (Fail-Closed)**:
  1. Verify magic bytes, parse header JSON cleanly, derive file DEK from `kid`, and check `chunkSize` bounds (`4096..1048576`).
  2. Stream chunks sequentially from `i = 0`; each chunk tag MUST verify against `chunkAAD(headerHash, i, isFinal)`.
  3. **Truncation Protection**: If EOF is encountered before a verified chunk with `isFinal === 1`, or if any trailing bytes exist after the verified `isFinal === 1` chunk, or if decoded total bytes `!== header.plaintextBytes`, abort immediately, zeroize DEK, and delete the incomplete staging target!

---

## 4. Strict Keyring Parser Grammar & Malformed-Input Handling

### 4.1 Formal ABNF Grammar (`KSB_BACKUP_ENCRYPTION_KEYS`)
```abnf
keyring      = entry *( "," entry )
entry        = kid ":" keyspec
kid          = ALPHA_NUM *( ALPHA_NUM / "_" / "-" )  ; 1..32 chars, /^[a-z0-9][a-z0-9_-]{0,31}$/
ALPHA_NUM    = %x30-39 / %x61-7A                     ; lowercase a-z and 0-9 only
keyspec      = hex-key / b64-key / raw-secret
hex-key      = "hex:" 64HEXDIG                       ; exact 32 bytes (256 bits)
b64-key      = "base64:" 43B64CHAR "="               ; strict canonical 44-char base64 decoding to 32 bytes
raw-secret   = 32*VCHAR                              ; >=32 chars in prod (>=16 in non-prod), no leading/trailing space
```
*(No whitespace around `,` or `:` should be silently ignored in malformed entries; outer env trim is permitted, inner spaces fail unless explicit valid token; empty segments like `"k1:..., "` or `",k1:..."` MUST throw!)*

### 4.2 Parser & Validation Rules (Fail-Closed)
1. **Split on First Colon Only**: Allow `:` only between `kid` and `keyspec` (plus at most the single format prefix `hex:` or `base64:`). Reject unknown prefixes (`kms:`, `file:`, `raw:`, `arn:`) so typos never silently get hashed as weak passphrases!
2. **Strict `kid` Check**: `/^[a-z0-9][a-z0-9_-]{0,31}$/` — blocks `|`, whitespace, `/` or control characters because `kid` is serialized into filename metadata and AAD strings.
3. **Cryptographic Sanity & Entropy Floor**:
   - `hex:` MUST match `/^hex:[0-9a-fA-F]{64}$/` -> exact 32-byte buffer; reject degenerate keys (`new Set(bytes).size < 8`, e.g., all zeros).
   - `base64:` MUST match strict canonical 44-char base64 encoding (`Buffer.from(payload, 'base64').toString('base64') === payload` and `buf.length === 32` and `new Set(buf).size >= 8`).
   - Unprefixed raw secrets MUST satisfy `isProd ? len >= 32 : len >= 16`, plus in production: `uniqueChars >= 10` and `len * Math.log2(uniqueChars) >= 120` (rejecting `"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"` or low-entropy repetitive phrases).
4. **Uniqueness & Key Separation**:
   - Reject duplicate `kid` identifiers within `KSB_BACKUP_ENCRYPTION_KEYS`.
   - Reject duplicate key material (identical SHA-256 fingerprint across two `kid`s).
   - Reject any key equal to `KSB_SESSION_SECRET`, `BETTER_AUTH_SECRET`, any entry in `BETTER_AUTH_SECRETS`, `KSB_WEBHOOK_SECRET`, or `KSB_ADMIN_BOOTSTRAP_TOKEN`.
5. **Malformed-Input Behavior**:
   - Any syntax error when `KSB_BACKUP_ENCRYPTION_KEYS` is non-empty MUST **throw immediately at startup (`assertProductionSecurityConfig`) and on any encrypt/decrypt call**, even in non-production environments when the env var is explicitly set.
   - Error messages MUST cite **only** the 1-based entry index or `kid` name and structural rule violated—**never** any portion of the secret value (`redaction.ts` will also scrub `KSB_BACKUP_ENCRYPTION_KEYS` segments).

---

## 5. Backup Key Recovery & Disaster Recovery When Secret Manager / Cloud KMS Is Unavailable

### 5.1 Failure Modes Addressed
If Google Secret Manager or Cloud KMS (`KSB_BACKUP_KMS_KEY`) is unreachable due to IAM revocation, GCP regional outage, billing lock, or key destruction:
1. **Local Tier 1 & Tier 2 Backups (`ksb-backup-enc-v2`, `.sqlite.enc`) remain 100% independent of Cloud KMS**: They derive DEKs locally from `KSB_BACKUP_ENCRYPTION_KEYS` without GCP network calls.
2. **Off-Site Tier 3 (`ksb-backup-kms-v2`) Dependency Hazard**: A pure KMS-wrapped envelope (`wrappedDek` sealed solely by `KSB_BACKUP_KMS_KEY`) becomes permanently unrecoverable if the KMS CryptoKeyVersion is destroyed!

### 5.2 Revised Multi-Path Disaster Recovery Architecture
1. **Mandatory GCP Key Protection Policy (`CLOUD_SQL_GCS_SETUP_RUNBOOK.md` Alignment)**:
   - Cloud KMS CryptoKey MUST configure `destroy_scheduled_duration = 30d` (minimum) and prevent automated version destruction (`IAM roles/cloudkms.admin` separated from runtime `ksb-cloudrun-runtime` SA which receives **only** `cryptoKeyEncrypter` in runtime and **not** `cryptoKeyDecrypter`!).
2. **Dual-Wrap Envelope Option for Off-Site Recovery (`ksb-backup-kms-v2`)**:
   - Wrap the random 32-byte `DEK` twice inside the off-site envelope:
     - `wrappedDekKms`: sealed via Cloud KMS `KSB_BACKUP_KMS_KEY` (primary cloud restore).
     - `wrappedDekEscrow` (optional/recommended): sealed via an **offline hardware-backed or asymmetric recovery public key** (`KSB_BACKUP_RECOVERY_PUBKEY`, e.g., RSA-4096-OAEP-SHA256) whose private key **never exists on Cloud Run or in Secret Manager**, allowing off-site GCS backup recovery even during a Cloud KMS outage.
3. **Split-Custody Offline Emergency Recovery Kit (Owner Governance)**:
   - Store an offline copy of `KSB_BACKUP_ENCRYPTION_KEYS` (and recovery private key) across two independent physical/offline custody factors (e.g., encrypted hardware-protected password manager / YubiKey GPG vault + sealed physical safe copy held by the business owner), **never** relying exclusively on GCP Secret Manager as single source of truth.
4. **Offline DR Drill Verification**:
   - Provide a standalone CLI verification workflow (`decrypt` + `PRAGMA integrity_check`) runnable completely offline without GCP network access to prove backups remain recoverable during Secret Manager / KMS downtime.

---

## 6. Logical Backup vs. Full Physical Snapshot Recovery Boundaries

Mixing partial logical restores into a running system with immutable financial ledgers or auth tables causes split-brain corruption. The boundary between Tier 1 and Tier 2/PITR is strictly defined:

| Database / Data Domain | Tier 1 Logical JSON (`*.json` / `ksb-backup-enc-v2`) | Tier 2 Physical Snapshot (`*.sqlite.enc`) / Cloud SQL PITR |
|---|---|---|
| `service_categories`, `tariff_specs`, `tariff_conditions` | **Included** (exported & restored) | **Included** |
| `technicians` | **Included** | **Included** |
| `service_orders` (excluding `techPortalToken`) | **Included** | **Included** |
| `customers` | **Re-synthesized** from `service_orders` during `importBackupTx` | **Included** (exact historical rows) |
| `payment_ledger` & `invoice_sequences` | **NOT exported**; `importBackupTx` writes initial opening balance ONLY when `payment_ledger` is empty (`repository.ts:3231-3243` returns `409` if ledger rows exist) | **Included** (complete append-only financial journal & counters) |
| `order_media` metadata & binary assets | **NOT included** | **Included** (metadata; binary files live in `<dataDir>/media` or `KSB_GCS_MEDIA_BUCKET`) |
| `audit_events` (`DB-03` append-only) | **NOT exported** (single `BACKUP_IMPORT` event appended) | **Included** (full immutable chain) |
| `operator_users`, `admin_sessions`, `technician_tokens` | **Explicitly FORBIDDEN** (`verifyBackupBundle` rejects with `secretLeakDetected: true`) | **Included** |
| `ba_user`, `ba_session`, `ba_account`, `ba_verification`, `ba_two_factor`, `ba_passkey`, `ba_rate_limit`, `ba_session_assurance` | **Explicitly FORBIDDEN** (`verifyBackupBundle` rejects) | **Included** (preserves all password hashes, TOTP secrets, backup codes, and passkeys) |
| `sentinel_*`, `sheets_sync_queue`, `app_settings` | **NOT included** | **Included** |

**Operational Boundary Rule:**
- Use **Tier 1 Logical JSON** *only* for catalog/order portability onto a fresh/empty ledger DB (`repository.ts` `409 Conflict` guard remains mandatory).
- Use **Tier 2 Physical `.sqlite.enc` (or Cloud SQL PITR)** for full disaster recovery, schema rollback, MFA/auth recovery, financial ledger restoration, and media reconciliation. Note also that physical `.sqlite.enc` restoration must be paired with matching media bucket/directory state (`<dataDir>/media` or GCS object versioning).

---

## 7. Atomic Restore & Integrity Verification Before Database Replacement

### 7.1 Logical JSON Restore (`POST /api/admin/backup/import` -> `importBackupTx`)
1. Decrypt `ksb-backup-enc-v2` (or `v1` legacy) and verify AAD + GCM tag before JSON parsing.
2. Run `verifyBackupBundle()` + `validateAndNormalizeBackupPayload()` (`repository.ts:3040-3205`). Reject on any secret leakage, financial formula mismatch, or missing FK reference.
3. Enforce `payment_ledger` emptiness check (`409 Conflict` if active ledger rows exist).
4. Create verified encrypted `ksb-pre-restore-<stamp>-<hex>.sqlite.enc` snapshot **before** opening the restore write transaction.
5. Execute all deletes/inserts inside single `BEGIN IMMEDIATE ... COMMIT` transaction; any error triggers SQLite `ROLLBACK` leaving live DB untouched and `.sqlite.enc` snapshot preserved.

### 7.2 Physical `.sqlite.enc` Full Database Replacement (Offline CLI / Maintenance Restore Flow)
Because replacing `ksb_ops.sqlite` while Express holds an open WAL connection causes file-descriptor skew and WAL corruption, physical `.sqlite.enc` restoration MUST follow this strict 6-stage atomic protocol:
1. **Stage & Stream-Decrypt**: Decrypt `*.sqlite.enc` (checking magic, header hash, sequential chunk indexes, `isFinal === 1`, and exact `plaintextBytes`) into `<dataDir>/.restore-stage-<hex>/candidate.sqlite.tmp` (`0o600`) on the **same filesystem mount** as `<dataDir>/ksb_ops.sqlite` (guaranteeing atomic `rename()`).
2. **Pre-Replacement SQLite & ADIS Verification (Read-Only)**:
   - Open `candidate.sqlite.tmp` with `{ readOnly: true }`:
     - Verify `PRAGMA integrity_check === 'ok'`.
     - Verify `PRAGMA foreign_key_check` returns **0** rows.
     - Verify `schema_migrations` contains required schema baseline (`>= 008_audit_immutability_and_order_guards`, and `015`/`016` if Better Auth tables exist).
     - Verify order-ledger financial consistency (`non-test` order totals vs `payment_ledger` net sums).
   - Close read-only handle (`verifyDb.close()`). Any failure aborts cleanly, overwrites/deletes `<dataDir>/.restore-stage-*`, and **never** touches live `ksb_ops.sqlite`.
3. **Process Quiesce & Handle Closure**: Stop HTTP/worker writers (`stopDailyBackupScheduler()`, `stopSheetsMirrorWorker()`, `closeDb()` which executes `PRAGMA wal_checkpoint(TRUNCATE)` and closes `DatabaseSync`; in Cloud Run/systemd stop active service instance so zero external writers hold `ksb_ops.sqlite`).
4. **Pre-Swap Emergency Backup**: Capture/encrypt the outgoing `ksb_ops.sqlite` to `<backupDir>/ksb-pre-replace-<stamp>-<hex>.sqlite.enc` before overwriting it.
5. **WAL/SHM Removal & Atomic Same-Mount Swap**:
   - Delete stale `<dataDir>/ksb_ops.sqlite-wal`, `ksb_ops.sqlite-shm`, and `ksb_ops.sqlite-journal` if present.
   - `fs.chmodSync(candidate, 0o600)`.
   - `fs.renameSync(candidate, liveDbPath)` (single atomic POSIX directory entry replacement).
   - Remove empty staging directory and `fsync` `<dataDir>`.
6. **Post-Swap Smoke Verification**: Open swapped DB read-only (or start service into `/api/ready`), re-check `PRAGMA integrity_check === 'ok'`; if anything fails, immediately swap back `ksb-pre-replace-*.sqlite.enc` via the exact same staged flow.

---

## 8. Compatibility With Historical `v1` Encrypted and Plaintext Backups

### 8.1 Exact Compatibility Matrix

| Historical Artifact | Format / Location Verified | Phase D Read / Import Behavior | Write / Modification Policy |
|---|---|---|---|
| **Existing `ksb-backup-enc-v1` JSON** | `format: "ksb-backup-enc-v1"`, static AAD `"ksb-backup-v1"`, `scryptSync(rawSecretString, "ksb-backup-aes-gcm-v1", 32)` (`N=16384,r=8,p=1`) | **Full Read Compatibility**: `decryptBackupText()` parses `format === 'ksb-backup-enc-v1'`, first tries `KSB_BACKUP_ENCRYPTION_KEY` (exact trimmed string via `v1` scrypt), then iterates raw passphrase entries (or exact raw entry string if an operator previously passed a string directly) in `KSB_BACKUP_ENCRYPTION_KEYS`. | **Never mutated in place.** Opt-in re-encryption endpoint/CLI creates a new `ksb-backup-enc-v2` file atomically without overwriting the `v1` original unless explicitly requested. |
| **New `ksb-backup-enc-v2` JSON** | `format: "ksb-backup-enc-v2"`, per-file 16B `salt`, `kid`, HKDF-SHA256 (`hex:`/`base64:`) or `scrypt-v1` (`N=32768`), metadata-bound AAD | Encrypts always using `KSB_BACKUP_ENCRYPTION_KEYS[0]` (or `KSB_BACKUP_ENCRYPTION_KEY` as `kid: "v1"`). Decrypts using exact `kid` lookup from keyring (never brute-forcing wrong `kid`!). | Default format for all newly written daily `.json.enc` and `/api/admin/backup/export?encrypted=1` files. |
| **Existing Plaintext Daily Backup** | `/app/applet/3000/backups/ksb-auto-backup-2026-12-14.json` (`18,941` bytes observed on disk; previously `2026-12-09.json` in earlier container snapshot) | Readable by `verifyBackupBundle()`. In `isProd === true`, `POST /api/admin/backup/import` **rejects plaintext imports by default** (`400/403`) unless explicit emergency override (`allowPlaintextLegacyImport: true` + `backups.manage` permission + immutable `audit_events` + `security` channel log). | **Never altered, encrypted in place, moved, or deleted.** `runDailyBackupIfNeeded()` in `isProd` strictly refuses to create *new* plaintext `.json` files. |
| **Historical Unencrypted Pre-Restore Snapshots** | `ksb-pre-restore-*.sqlite` | Readable by SQLite tools and physical restore staging; `cleanupStalePreRestoreSnapshots()` and `getBackupReadinessSummary()` recognize both `*.sqlite` and `*.sqlite.enc` patterns. | Retained intact per retention policy; all newly created pre-restore snapshots under encryption use `*.sqlite.enc` (`ksb-sqlite-enc-v2`). |
