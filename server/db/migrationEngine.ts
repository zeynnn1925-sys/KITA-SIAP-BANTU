import crypto from 'node:crypto';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

export interface MigrationStep {
  version: string;
  description: string;
  requiresFkOff?: boolean;
  upSql?: string;
  upRun?: (db: DatabaseSync) => void;
  checksumSource: string;
  precondition?: (db: DatabaseSync) => void;
  postcondition?: (db: DatabaseSync) => void;
  rollbackSql: string;
  rollbackRun?: (db: DatabaseSync) => void;
}

export interface AppliedMigrationRecord {
  version: string;
  description: string;
  appliedAt: string;
  checksum: string | null;
  executionMs: number | null;
  status: string;
}

export interface MigrationExecutionReport {
  appliedVersions: string[];
  skippedVersions: string[];
  records: AppliedMigrationRecord[];
}

export function computeMigrationChecksum(source: string): string {
  return crypto.createHash('sha256').update(source.trim(), 'utf8').digest('hex');
}

export function isProtectedLivePreviewPath(filePath: string): boolean {
  if (!filePath || filePath === ':memory:') return false;
  const protectedDir = path.resolve(process.cwd(), '3000') + path.sep;
  const resolved = path.resolve(filePath);
  return resolved.startsWith(protectedDir);
}

function assertNotActiveLivePreviewDb(db: DatabaseSync): void {
  const dbList = db.prepare('PRAGMA database_list;').all() as {
    name?: string;
    file?: string;
  }[];
  for (const entry of dbList) {
    if (!entry.file) continue;
    const resolved = path.resolve(entry.file);
    if (isProtectedLivePreviewPath(resolved)) {
      throw new Error(
        `MIGRATION BLOCKED: Dilarang menjalankan migrasi Phase 3/4 pada database aktif (${resolved}).`
      );
    }
  }
}

export function ensureExtendedMigrationTable(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      applied_at TEXT NOT NULL,
      rollback_sql TEXT NOT NULL
    );
  `);

  const cols = db.prepare('PRAGMA table_info(schema_migrations);').all() as {
    name: string;
  }[];
  const existing = new Set(cols.map((c) => c.name));

  if (!existing.has('checksum')) {
    db.exec('ALTER TABLE schema_migrations ADD COLUMN checksum TEXT;');
  }
  if (!existing.has('execution_ms')) {
    db.exec('ALTER TABLE schema_migrations ADD COLUMN execution_ms INTEGER;');
  }
  if (!existing.has('status')) {
    db.exec(
      "ALTER TABLE schema_migrations ADD COLUMN status TEXT NOT NULL DEFAULT 'applied';"
    );
  }
}

export function listAppliedMigrations(db: DatabaseSync): AppliedMigrationRecord[] {
  ensureExtendedMigrationTable(db);
  const rows = db
    .prepare(
      `SELECT version, description, applied_at, checksum, execution_ms, status
       FROM schema_migrations
       ORDER BY version ASC`
    )
    .all() as {
    version: string;
    description: string;
    applied_at: string;
    checksum: string | null;
    execution_ms: number | null;
    status: string;
  }[];

  return rows.map((r) => ({
    version: r.version,
    description: r.description,
    appliedAt: r.applied_at,
    checksum: r.checksum ?? null,
    executionMs: r.execution_ms ?? null,
    status: r.status ?? 'applied',
  }));
}

export function runCheckedMigrations(
  db: DatabaseSync,
  migrations: MigrationStep[]
): MigrationExecutionReport {
  assertNotActiveLivePreviewDb(db);
  ensureExtendedMigrationTable(db);

  // Verify strict lexicographical order of declared migrations
  for (let i = 1; i < migrations.length; i++) {
    if (migrations[i].version <= migrations[i - 1].version) {
      throw new Error(
        `Urutan migrasi tidak valid: "${migrations[i].version}" harus lebih besar dari "${migrations[i - 1].version}".`
      );
    }
  }

  const selectStmt = db.prepare(
    'SELECT version, checksum FROM schema_migrations WHERE version = ?'
  );
  const insertStmt = db.prepare(
    `INSERT INTO schema_migrations (
      version, description, applied_at, rollback_sql, checksum, execution_ms, status
    ) VALUES (?, ?, ?, ?, ?, ?, 'applied')`
  );
  const backfillChecksumStmt = db.prepare(
    "UPDATE schema_migrations SET checksum = ?, status = 'applied' WHERE version = ? AND checksum IS NULL"
  );

  const appliedVersions: string[] = [];
  const skippedVersions: string[] = [];

  for (const mig of migrations) {
    const checksum = computeMigrationChecksum(mig.checksumSource);
    const existing = selectStmt.get(mig.version) as
      | { version: string; checksum: string | null }
      | undefined;

    if (existing) {
      if (existing.checksum && existing.checksum !== checksum) {
        throw new Error(
          `Checksum mismatch untuk migrasi "${mig.version}": tercatat=${existing.checksum}, aktual=${checksum}. Eksekusi dihentikan.`
        );
      }
      if (!existing.checksum) {
        backfillChecksumStmt.run(checksum, mig.version);
      }
      skippedVersions.push(mig.version);
      continue;
    }

    // Refuse applying an older version than the newest already applied version
    const newerApplied = db
      .prepare('SELECT version FROM schema_migrations WHERE version > ? LIMIT 1')
      .get(mig.version) as { version?: string } | undefined;
    if (newerApplied?.version) {
      throw new Error(
        `Out-of-order migration "${mig.version}": versi lebih baru "${newerApplied.version}" sudah diterapkan.`
      );
    }

    const startedMs = Date.now();

    if (mig.precondition) {
      mig.precondition(db);
    }

    if (mig.requiresFkOff) {
      db.exec('PRAGMA foreign_keys = OFF;');
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      if (mig.upSql) {
        db.exec(mig.upSql);
      }
      if (mig.upRun) {
        mig.upRun(db);
      }

      if (mig.requiresFkOff) {
        const fkViolations = db.prepare('PRAGMA foreign_key_check;').all();
        if (fkViolations.length > 0) {
          throw new Error(
            `Foreign key integrity check gagal pada ${mig.version}: ${JSON.stringify(fkViolations)}`
          );
        }
      }

      if (mig.postcondition) {
        mig.postcondition(db);
      }

      const integrityRow = db.prepare('PRAGMA integrity_check;').get() as
        | { integrity_check?: string }
        | undefined;
      if (integrityRow?.integrity_check !== 'ok') {
        throw new Error(
          `SQLite PRAGMA integrity_check gagal setelah ${mig.version}: ${String(integrityRow?.integrity_check)}`
        );
      }

      const durationMs = Math.max(0, Date.now() - startedMs);
      insertStmt.run(
        mig.version,
        mig.description,
        new Date().toISOString(),
        mig.rollbackSql.trim(),
        checksum,
        durationMs
      );
      db.exec('COMMIT');
      appliedVersions.push(mig.version);
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback error if transaction not active
      }
      throw err;
    } finally {
      if (mig.requiresFkOff) {
        db.exec('PRAGMA foreign_keys = ON;');
      }
    }
  }

  return {
    appliedVersions,
    skippedVersions,
    records: listAppliedMigrations(db),
  };
}

export function rollbackMigrationStep(
  db: DatabaseSync,
  migration: MigrationStep
): void {
  assertNotActiveLivePreviewDb(db);
  ensureExtendedMigrationTable(db);

  const existing = db
    .prepare('SELECT version FROM schema_migrations WHERE version = ?')
    .get(migration.version) as { version?: string } | undefined;
  if (!existing) {
    throw new Error(`Migrasi "${migration.version}" belum diterapkan sehingga tidak bisa di-rollback.`);
  }

  const newer = db
    .prepare('SELECT version FROM schema_migrations WHERE version > ? LIMIT 1')
    .get(migration.version) as { version?: string } | undefined;
  if (newer?.version) {
    throw new Error(
      `Rollback ditolak: migrasi lebih baru "${newer.version}" harus di-rollback terlebih dahulu.`
    );
  }

  if (migration.requiresFkOff) {
    db.exec('PRAGMA foreign_keys = OFF;');
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    if (migration.rollbackSql.trim()) {
      db.exec(migration.rollbackSql);
    }
    if (migration.rollbackRun) {
      migration.rollbackRun(db);
    }
    db.prepare('DELETE FROM schema_migrations WHERE version = ?').run(
      migration.version
    );
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  } finally {
    if (migration.requiresFkOff) {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }
}
