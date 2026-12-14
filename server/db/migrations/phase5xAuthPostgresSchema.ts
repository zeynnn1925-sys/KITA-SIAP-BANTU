/**
 * Additive PostgreSQL 16 Companion Schema DDL for Phase 5X Hybrid Authentication.
 *
 * Kept separate from core postgresTargetSchema.ts so base business/ledger tables
 * and append-only triggers remain untouched until Jalur A PostgreSQL cutover is approved.
 *
 * Key referential & constraint parity with SQLite migrations 015 + 016:
 * - Declarative FOREIGN KEY constraints on ba_session, ba_account, ba_two_factor, ba_passkey, ba_session_assurance
 * - Declarative FOREIGN KEY fk_operator_users_auth_user on operator_users(auth_user_id) -> ba_user(id)
 *   with ON DELETE SET NULL ON UPDATE CASCADE (non-destructive ALTER TABLE ADD COLUMN / ADD CONSTRAINT)
 * - Partial UNIQUE indexes on lower(email) and auth_user_id matching SQLite 015
 */

export const POSTGRES_PHASE5X_ADDITIVE_DDL = `
BEGIN;

CREATE TABLE IF NOT EXISTS "ba_user" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "emailVerified" BOOLEAN NOT NULL DEFAULT FALSE,
  "image" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS "ba_session" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "token" TEXT NOT NULL UNIQUE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "userId" TEXT NOT NULL REFERENCES "ba_user"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "ba_account" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "accountId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL REFERENCES "ba_user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "accessToken" TEXT,
  "refreshToken" TEXT,
  "idToken" TEXT,
  "accessTokenExpiresAt" TIMESTAMPTZ,
  "refreshTokenExpiresAt" TIMESTAMPTZ,
  "scope" TEXT,
  "password" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "ba_verification" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "identifier" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "ba_two_factor" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "secret" TEXT NOT NULL,
  "backupCodes" TEXT NOT NULL,
  "userId" TEXT NOT NULL REFERENCES "ba_user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "verified" BOOLEAN DEFAULT FALSE,
  "failedVerificationCount" INTEGER NOT NULL DEFAULT 0 CHECK ("failedVerificationCount" >= 0),
  "lockedUntil" TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS "ba_passkey" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT,
  "publicKey" TEXT NOT NULL,
  "userId" TEXT NOT NULL REFERENCES "ba_user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "credentialID" TEXT NOT NULL UNIQUE,
  "counter" INTEGER NOT NULL DEFAULT 0 CHECK ("counter" >= 0),
  "deviceType" TEXT NOT NULL,
  "backedUp" BOOLEAN NOT NULL DEFAULT FALSE,
  "transports" TEXT,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "aaguid" TEXT
);

CREATE TABLE IF NOT EXISTS "ba_rate_limit" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "key" TEXT NOT NULL UNIQUE,
  "count" INTEGER NOT NULL CHECK ("count" >= 0),
  "lastRequest" BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS "ba_session_assurance" (
  "sessionId" TEXT NOT NULL PRIMARY KEY REFERENCES "ba_session"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "ba_user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "authMethod" TEXT NOT NULL CHECK (
    "authMethod" IN (
      'password',
      'password_totp',
      'password_backup_code',
      'passkey',
      'passkey_totp',
      'passkey_backup_code'
    )
  ),
  "mfaVerified" BOOLEAN NOT NULL DEFAULT FALSE,
  "mfaVerifiedAt" TIMESTAMPTZ,
  "reauthenticatedAt" TIMESTAMPTZ NOT NULL,
  "requiresMfaStepUp" BOOLEAN NOT NULL DEFAULT TRUE,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "ba_session_userId_idx" ON "ba_session"("userId");
CREATE INDEX IF NOT EXISTS "ba_session_expiresAt_idx" ON "ba_session"("expiresAt");
CREATE INDEX IF NOT EXISTS "ba_account_userId_idx" ON "ba_account"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "ba_account_provider_account_idx"
  ON "ba_account"("providerId", "accountId");
CREATE INDEX IF NOT EXISTS "ba_verification_identifier_idx"
  ON "ba_verification"("identifier");
CREATE INDEX IF NOT EXISTS "ba_verification_expiresAt_idx"
  ON "ba_verification"("expiresAt");
CREATE INDEX IF NOT EXISTS "ba_two_factor_secret_idx" ON "ba_two_factor"("secret");
CREATE INDEX IF NOT EXISTS "ba_two_factor_userId_idx" ON "ba_two_factor"("userId");
CREATE INDEX IF NOT EXISTS "ba_passkey_userId_idx" ON "ba_passkey"("userId");
CREATE INDEX IF NOT EXISTS "ba_passkey_credentialID_idx" ON "ba_passkey"("credentialID");
CREATE INDEX IF NOT EXISTS "ba_session_assurance_userId_idx" ON "ba_session_assurance"("userId");

ALTER TABLE operator_users ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE operator_users ADD COLUMN IF NOT EXISTS auth_user_id TEXT;
ALTER TABLE operator_users ADD COLUMN IF NOT EXISTS must_reset_password BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE operator_users ADD COLUMN IF NOT EXISTS mfa_required BOOLEAN NOT NULL DEFAULT TRUE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_operator_users_auth_user'
  ) THEN
    ALTER TABLE operator_users
      ADD CONSTRAINT fk_operator_users_auth_user
      FOREIGN KEY (auth_user_id) REFERENCES "ba_user"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "idx_operator_users_email"
  ON operator_users(lower(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "idx_operator_users_auth_user"
  ON operator_users(auth_user_id) WHERE auth_user_id IS NOT NULL;

COMMIT;
`;

export const POSTGRES_PHASE5X_ROLLBACK_DDL = `
BEGIN;

DROP INDEX IF EXISTS "idx_operator_users_auth_user";
DROP INDEX IF EXISTS "idx_operator_users_email";
ALTER TABLE operator_users DROP CONSTRAINT IF EXISTS fk_operator_users_auth_user;

-- Note: Additive operator_users columns (email, auth_user_id, must_reset_password, mfa_required)
-- are intentionally retained during automated rollback to avoid destructive data loss.

DROP TABLE IF EXISTS "ba_session_assurance";
DROP TABLE IF EXISTS "ba_rate_limit";
DROP TABLE IF EXISTS "ba_passkey";
DROP TABLE IF EXISTS "ba_two_factor";
DROP TABLE IF EXISTS "ba_verification";
DROP TABLE IF EXISTS "ba_account";
DROP TABLE IF EXISTS "ba_session";
DROP TABLE IF EXISTS "ba_user";

COMMIT;
`;
