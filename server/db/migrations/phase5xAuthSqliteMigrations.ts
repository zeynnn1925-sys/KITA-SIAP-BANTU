import type { DatabaseSync } from 'node:sqlite';
import {
  type MigrationExecutionReport,
  type MigrationStep,
  runCheckedMigrations,
} from '../migrationEngine.ts';
import { buildPhase4SqliteMigrations } from './phase4SqliteMigrations.ts';

export const BETTER_AUTH_TABLES = [
  'ba_user',
  'ba_session',
  'ba_account',
  'ba_verification',
  'ba_two_factor',
  'ba_passkey',
  'ba_rate_limit',
] as const;

export const BETTER_AUTH_ASSURANCE_TABLES = ['ba_session_assurance'] as const;

const MIG_015_UP = `
  CREATE TABLE IF NOT EXISTS "ba_user" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL UNIQUE,
    "emailVerified" INTEGER NOT NULL DEFAULT 0 CHECK ("emailVerified" IN (0, 1)),
    "image" TEXT,
    "createdAt" DATE NOT NULL,
    "updatedAt" DATE NOT NULL,
    "twoFactorEnabled" INTEGER NOT NULL DEFAULT 0 CHECK ("twoFactorEnabled" IN (0, 1))
  );

  CREATE TABLE IF NOT EXISTS "ba_session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "expiresAt" DATE NOT NULL,
    "token" TEXT NOT NULL UNIQUE,
    "createdAt" DATE NOT NULL,
    "updatedAt" DATE NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL REFERENCES "ba_user"("id") ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS "ba_account" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "ba_user"("id") ON DELETE CASCADE,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" DATE,
    "refreshTokenExpiresAt" DATE,
    "scope" TEXT,
    "password" TEXT,
    "createdAt" DATE NOT NULL,
    "updatedAt" DATE NOT NULL
  );

  CREATE TABLE IF NOT EXISTS "ba_verification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" DATE NOT NULL,
    "createdAt" DATE NOT NULL,
    "updatedAt" DATE NOT NULL
  );

  CREATE TABLE IF NOT EXISTS "ba_two_factor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "secret" TEXT NOT NULL,
    "backupCodes" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "ba_user"("id") ON DELETE CASCADE,
    "verified" INTEGER DEFAULT 0 CHECK ("verified" IS NULL OR "verified" IN (0, 1)),
    "failedVerificationCount" INTEGER DEFAULT 0,
    "lockedUntil" DATE
  );

  CREATE TABLE IF NOT EXISTS "ba_passkey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT,
    "publicKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "ba_user"("id") ON DELETE CASCADE,
    "credentialID" TEXT NOT NULL UNIQUE,
    "counter" INTEGER NOT NULL DEFAULT 0 CHECK ("counter" >= 0),
    "deviceType" TEXT NOT NULL,
    "backedUp" INTEGER NOT NULL DEFAULT 0 CHECK ("backedUp" IN (0, 1)),
    "transports" TEXT,
    "createdAt" DATE,
    "aaguid" TEXT
  );

  CREATE TABLE IF NOT EXISTS "ba_rate_limit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL UNIQUE,
    "count" INTEGER NOT NULL CHECK ("count" >= 0),
    "lastRequest" BIGINT NOT NULL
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
`;

const MIG_015_DOWN = `
  DROP INDEX IF EXISTS "idx_operator_users_auth_user";
  DROP INDEX IF EXISTS "idx_operator_users_email";
  DROP INDEX IF EXISTS "ba_passkey_credentialID_idx";
  DROP INDEX IF EXISTS "ba_passkey_userId_idx";
  DROP INDEX IF EXISTS "ba_two_factor_userId_idx";
  DROP INDEX IF EXISTS "ba_two_factor_secret_idx";
  DROP INDEX IF EXISTS "ba_verification_expiresAt_idx";
  DROP INDEX IF EXISTS "ba_verification_identifier_idx";
  DROP INDEX IF EXISTS "ba_account_provider_account_idx";
  DROP INDEX IF EXISTS "ba_account_userId_idx";
  DROP INDEX IF EXISTS "ba_session_expiresAt_idx";
  DROP INDEX IF EXISTS "ba_session_userId_idx";
  DROP TABLE IF EXISTS "ba_rate_limit";
  DROP TABLE IF EXISTS "ba_passkey";
  DROP TABLE IF EXISTS "ba_two_factor";
  DROP TABLE IF EXISTS "ba_verification";
  DROP TABLE IF EXISTS "ba_account";
  DROP TABLE IF EXISTS "ba_session";
  DROP TABLE IF EXISTS "ba_user";
`;

const MIG_016_UP = `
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
    "mfaVerified" INTEGER NOT NULL DEFAULT 0 CHECK ("mfaVerified" IN (0, 1)),
    "mfaVerifiedAt" TEXT,
    "reauthenticatedAt" TEXT NOT NULL,
    "requiresMfaStepUp" INTEGER NOT NULL DEFAULT 1 CHECK ("requiresMfaStepUp" IN (0, 1)),
    "updatedAt" TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS "ba_session_assurance_userId_idx"
    ON "ba_session_assurance"("userId");

  -- Non-destructive SQLite referential integrity triggers enforcing
  -- operator_users.auth_user_id -> ba_user(id) ON DELETE SET NULL ON UPDATE CASCADE
  -- without dropping or rebuilding operator_users.
  CREATE TRIGGER IF NOT EXISTS "trg_operator_users_auth_user_fk_ins"
  BEFORE INSERT ON operator_users
  FOR EACH ROW
  WHEN NEW.auth_user_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM "ba_user" WHERE "id" = NEW.auth_user_id)
  BEGIN
    SELECT RAISE(ABORT, 'FOREIGN KEY constraint failed: operator_users.auth_user_id -> ba_user.id');
  END;

  CREATE TRIGGER IF NOT EXISTS "trg_operator_users_auth_user_fk_upd"
  BEFORE UPDATE OF auth_user_id ON operator_users
  FOR EACH ROW
  WHEN NEW.auth_user_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM "ba_user" WHERE "id" = NEW.auth_user_id)
  BEGIN
    SELECT RAISE(ABORT, 'FOREIGN KEY constraint failed: operator_users.auth_user_id -> ba_user.id');
  END;

  CREATE TRIGGER IF NOT EXISTS "trg_ba_user_delete_nullify_operator"
  AFTER DELETE ON "ba_user"
  FOR EACH ROW
  BEGIN
    UPDATE operator_users
    SET auth_user_id = NULL,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE auth_user_id = OLD."id";
  END;

  CREATE TRIGGER IF NOT EXISTS "trg_ba_user_update_cascade_operator"
  AFTER UPDATE OF "id" ON "ba_user"
  FOR EACH ROW
  WHEN NEW."id" <> OLD."id"
  BEGIN
    UPDATE operator_users
    SET auth_user_id = NEW."id",
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE auth_user_id = OLD."id";
  END;
`;

const MIG_016_DOWN = `
  DROP TRIGGER IF EXISTS "trg_ba_user_update_cascade_operator";
  DROP TRIGGER IF EXISTS "trg_ba_user_delete_nullify_operator";
  DROP TRIGGER IF EXISTS "trg_operator_users_auth_user_fk_upd";
  DROP TRIGGER IF EXISTS "trg_operator_users_auth_user_fk_ins";
  DROP INDEX IF EXISTS "ba_session_assurance_userId_idx";
  DROP TABLE IF EXISTS "ba_session_assurance";
`;

export function isBetterAuthSchemaAvailable(db: DatabaseSync): boolean {
  const rows = db
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name IN (
         'ba_user', 'ba_session', 'ba_account', 'ba_verification',
         'ba_two_factor', 'ba_passkey', 'ba_rate_limit'
       )`
    )
    .all() as { name: string }[];
  return rows.length === BETTER_AUTH_TABLES.length;
}

export function isBetterAuthAssuranceSchemaAvailable(db: DatabaseSync): boolean {
  const tbl = db
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name = 'ba_session_assurance'`
    )
    .get() as { name?: string } | undefined;
  return Boolean(tbl?.name);
}

export function buildPhase5xAuthSqliteMigrations(): MigrationStep[] {
  const base = buildPhase4SqliteMigrations();

  const phase5xSteps: MigrationStep[] = [
    {
      version: '015_better_auth_hybrid_schema',
      description:
        'Add additive Better Auth tables (ba_user, ba_session, ba_account, ba_verification, ba_two_factor, ba_passkey, ba_rate_limit) and non-destructive operator_users link columns',
      upSql: MIG_015_UP,
      rollbackSql: MIG_015_DOWN,
      checksumSource: MIG_015_UP + '::operator_users_ba_link_v1',
      precondition: (db: DatabaseSync) => {
        const opTbl = db
          .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='operator_users'")
          .get() as { name?: string } | undefined;
        if (!opTbl?.name) {
          throw new Error(
            'Precondition 015 gagal: tabel operator_users (migrasi 013) belum tersedia.'
          );
        }
      },
      upRun: (db: DatabaseSync) => {
        const cols = db.prepare('PRAGMA table_info(operator_users);').all() as {
          name: string;
        }[];
        const colSet = new Set(cols.map((c) => c.name));
        if (!colSet.has('email')) {
          db.exec('ALTER TABLE operator_users ADD COLUMN email TEXT;');
        }
        if (!colSet.has('auth_user_id')) {
          db.exec('ALTER TABLE operator_users ADD COLUMN auth_user_id TEXT;');
        }
        if (!colSet.has('must_reset_password')) {
          db.exec(
            'ALTER TABLE operator_users ADD COLUMN must_reset_password INTEGER NOT NULL DEFAULT 0 CHECK (must_reset_password IN (0, 1));'
          );
        }
        if (!colSet.has('mfa_required')) {
          db.exec(
            'ALTER TABLE operator_users ADD COLUMN mfa_required INTEGER NOT NULL DEFAULT 1 CHECK (mfa_required IN (0, 1));'
          );
        }
        db.exec(
          `CREATE UNIQUE INDEX IF NOT EXISTS "idx_operator_users_email"
           ON operator_users(lower(email)) WHERE email IS NOT NULL;`
        );
        db.exec(
          `CREATE UNIQUE INDEX IF NOT EXISTS "idx_operator_users_auth_user"
           ON operator_users(auth_user_id) WHERE auth_user_id IS NOT NULL;`
        );
      },
      postcondition: (db: DatabaseSync) => {
        if (!isBetterAuthSchemaAvailable(db)) {
          throw new Error(
            'Postcondition 015 gagal: tidak semua tabel Better Auth (ba_*) terbentuk.'
          );
        }
        const cols = db.prepare('PRAGMA table_info(operator_users);').all() as {
          name: string;
        }[];
        const colSet = new Set(cols.map((c) => c.name));
        for (const requiredCol of [
          'email',
          'auth_user_id',
          'must_reset_password',
          'mfa_required',
        ]) {
          if (!colSet.has(requiredCol)) {
            throw new Error(
              `Postcondition 015 gagal: kolom ${requiredCol} pada operator_users tidak terbentuk.`
            );
          }
        }
      },
    },
    {
      version: '016_better_auth_referential_integrity_and_assurance',
      description:
        'Enforce non-destructive SQLite referential integrity on operator_users.auth_user_id -> ba_user(id) (ON DELETE SET NULL, ON UPDATE CASCADE) and add ba_session_assurance table',
      upSql: MIG_016_UP,
      rollbackSql: MIG_016_DOWN,
      checksumSource: MIG_016_UP,
      precondition: (db: DatabaseSync) => {
        if (!isBetterAuthSchemaAvailable(db)) {
          throw new Error(
            'Precondition 016 gagal: tabel Better Auth (migrasi 015) belum tersedia.'
          );
        }
        const cols = db.prepare('PRAGMA table_info(operator_users);').all() as {
          name: string;
        }[];
        if (!cols.some((c) => c.name === 'auth_user_id')) {
          throw new Error(
            'Precondition 016 gagal: kolom operator_users.auth_user_id belum tersedia.'
          );
        }
        const orphan = db
          .prepare(
            `SELECT COUNT(*) AS cnt FROM operator_users
             WHERE auth_user_id IS NOT NULL
               AND NOT EXISTS (SELECT 1 FROM "ba_user" WHERE "id" = operator_users.auth_user_id)`
          )
          .get() as { cnt: number };
        if (orphan.cnt > 0) {
          throw new Error(
            `Precondition 016 gagal: ditemukan ${orphan.cnt} baris operator_users.auth_user_id yatim (orphan) yang tidak merujuk ke ba_user.`
          );
        }
      },
      postcondition: (db: DatabaseSync) => {
        if (!isBetterAuthAssuranceSchemaAvailable(db)) {
          throw new Error(
            'Postcondition 016 gagal: tabel ba_session_assurance tidak terbentuk.'
          );
        }
        const fks = db
          .prepare('PRAGMA foreign_key_list("ba_session_assurance");')
          .all() as { table: string; on_delete: string; on_update: string }[];
        const hasSessionFk = fks.some(
          (fk) =>
            fk.table === 'ba_session' &&
            fk.on_delete.toUpperCase() === 'CASCADE' &&
            fk.on_update.toUpperCase() === 'CASCADE'
        );
        const hasUserFk = fks.some(
          (fk) =>
            fk.table === 'ba_user' &&
            fk.on_delete.toUpperCase() === 'CASCADE' &&
            fk.on_update.toUpperCase() === 'CASCADE'
        );
        if (!hasSessionFk || !hasUserFk) {
          throw new Error(
            'Postcondition 016 gagal: foreign key ba_session_assurance tidak lengkap.'
          );
        }
        const triggers = db
          .prepare(
            `SELECT name FROM sqlite_master
             WHERE type = 'trigger' AND name IN (
               'trg_operator_users_auth_user_fk_ins',
               'trg_operator_users_auth_user_fk_upd',
               'trg_ba_user_delete_nullify_operator',
               'trg_ba_user_update_cascade_operator'
             )`
          )
          .all() as { name: string }[];
        if (triggers.length !== 4) {
          throw new Error(
            'Postcondition 016 gagal: trigger integritas referensial operator_users.auth_user_id tidak lengkap.'
          );
        }
      },
    },
  ];

  return [...base, ...phase5xSteps];
}

export function bootstrapPhase5xAuthSchema(db: DatabaseSync): MigrationExecutionReport {
  return runCheckedMigrations(db, buildPhase5xAuthSqliteMigrations());
}
