import type { DatabaseSync } from 'node:sqlite';
import {
  type MigrationExecutionReport,
  type MigrationStep,
  runCheckedMigrations,
} from '../migrationEngine.ts';
import { buildPhase3SqliteMigrations } from './phase3SqliteMigrations.ts';

const MIG_013_UP = `
  CREATE TABLE IF NOT EXISTS operator_users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (
      role IN ('owner', 'administrator', 'finance', 'customer_service', 'operations', 'technician')
    ),
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    session_version INTEGER NOT NULL DEFAULT 1 CHECK (session_version >= 1),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_operator_users_role ON operator_users(role, is_active);
`;

const MIG_013_DOWN = `
  DROP INDEX IF EXISTS idx_admin_sessions_operator;
  DROP INDEX IF EXISTS idx_operator_users_role;
  DROP TABLE IF EXISTS operator_users;
`;

const MIG_014_UP = `
  CREATE INDEX IF NOT EXISTS idx_orders_test_status_date
    ON service_orders(is_test, status, date DESC);
  CREATE INDEX IF NOT EXISTS idx_orders_payment_status
    ON service_orders(is_test, payment_status);
  CREATE INDEX IF NOT EXISTS idx_orders_category_date
    ON service_orders(is_test, category_id, date DESC);
  CREATE INDEX IF NOT EXISTS idx_payment_ledger_type_created
    ON payment_ledger(transaction_type, created_at ASC);
  CREATE INDEX IF NOT EXISTS idx_audit_events_entity_date
    ON audit_events(entity_type, event_at DESC);
`;

const MIG_014_DOWN = `
  DROP INDEX IF EXISTS idx_audit_events_entity_date;
  DROP INDEX IF EXISTS idx_payment_ledger_type_created;
  DROP INDEX IF EXISTS idx_orders_category_date;
  DROP INDEX IF EXISTS idx_orders_payment_status;
  DROP INDEX IF EXISTS idx_orders_test_status_date;
`;

export function buildPhase4SqliteMigrations(): MigrationStep[] {
  const baseMigrations = buildPhase3SqliteMigrations();

  const phase4Steps: MigrationStep[] = [
    {
      version: '013_rbac_operator_users',
      description:
        'Create operator_users RBAC table and extend admin_sessions with operator_user_id, role_snapshot, and session_version',
      upSql: MIG_013_UP,
      rollbackSql: MIG_013_DOWN,
      checksumSource: MIG_013_UP + '::admin_sessions_rbac_cols_v1',
      upRun: (db: DatabaseSync) => {
        const cols = db.prepare('PRAGMA table_info(admin_sessions);').all() as {
          name: string;
        }[];
        const colSet = new Set(cols.map((c) => c.name));
        if (!colSet.has('operator_user_id')) {
          db.exec('ALTER TABLE admin_sessions ADD COLUMN operator_user_id TEXT;');
        }
        if (!colSet.has('role_snapshot')) {
          db.exec('ALTER TABLE admin_sessions ADD COLUMN role_snapshot TEXT;');
        }
        if (!colSet.has('session_version')) {
          db.exec(
            'ALTER TABLE admin_sessions ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1;'
          );
        }
        db.exec(
          'CREATE INDEX IF NOT EXISTS idx_admin_sessions_operator ON admin_sessions(operator_user_id);'
        );
      },
      postcondition: (db: DatabaseSync) => {
        const tbl = db
          .prepare(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='operator_users'"
          )
          .get() as { name?: string } | undefined;
        if (!tbl?.name) {
          throw new Error('Postcondition 013 gagal: tabel operator_users tidak terbentuk.');
        }
        const cols = db.prepare('PRAGMA table_info(admin_sessions);').all() as {
          name: string;
        }[];
        const colSet = new Set(cols.map((c) => c.name));
        if (
          !colSet.has('operator_user_id') ||
          !colSet.has('role_snapshot') ||
          !colSet.has('session_version')
        ) {
          throw new Error(
            'Postcondition 013 gagal: kolom RBAC pada admin_sessions tidak lengkap.'
          );
        }
      },
    },
    {
      version: '014_reporting_and_audit_indexes',
      description:
        'Add composite SQLite indexes for ADIS BI analytical reporting, payment_ledger aggregations, and audit queries',
      upSql: MIG_014_UP,
      rollbackSql: MIG_014_DOWN,
      checksumSource: MIG_014_UP,
    },
  ];

  return [...baseMigrations, ...phase4Steps];
}

export function bootstrapPhase4Schema(db: DatabaseSync): MigrationExecutionReport {
  return runCheckedMigrations(db, buildPhase4SqliteMigrations());
}
