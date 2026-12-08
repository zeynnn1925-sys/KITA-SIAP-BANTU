import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, getDb } from '../../server/db/database.ts';
import {
  isProtectedLivePreviewPath,
  listAppliedMigrations,
  rollbackMigrationStep,
} from '../../server/db/migrationEngine.ts';
import {
  bootstrapPhase4Schema,
  buildPhase4SqliteMigrations,
} from '../../server/db/migrations/phase4SqliteMigrations.ts';
import { POSTGRES_TARGET_DDL } from '../../server/db/migrations/postgresTargetSchema.ts';
import { createPublicOrderTx, upsertOrderTx, upsertTechnicianTx } from '../../server/db/repository.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 4 Batch 2: Migrations 009-014, Constraints, Foreign Keys, Indexes & Live Preview Guard', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('applies migrations 009-014 deterministically, supports rollback of 014 & 013, and enforces constraints & indexes', () => {
    const db = getDb();
    const report = bootstrapPhase4Schema(db);
    expect(report.appliedVersions).toEqual([
      '009_migration_checksum_and_queue_retention_meta',
      '010_service_orders_table_checks_and_order_media',
      '011_payment_ledger_append_only',
      '012_invoice_sequences',
      '013_rbac_operator_users',
      '014_reporting_and_audit_indexes',
    ]);

    const applied = listAppliedMigrations(db);
    expect(applied).toHaveLength(14);
    expect(applied.every((m) => m.status === 'applied')).toBe(true);

    // Verify new indexes exist in sqlite_master
    const indexNames = (
      db
        .prepare("SELECT name FROM sqlite_master WHERE type='index'")
        .all() as { name: string }[]
    ).map((r) => r.name);
    expect(indexNames).toContain('idx_operator_users_role');
    expect(indexNames).toContain('idx_admin_sessions_operator');
    expect(indexNames).toContain('idx_orders_test_status_date');
    expect(indexNames).toContain('idx_orders_payment_status');
    expect(indexNames).toContain('idx_orders_category_date');
    expect(indexNames).toContain('idx_payment_ledger_type_created');
    expect(indexNames).toContain('idx_audit_events_entity_date');

    // Verify CHECK constraint on operator_users role
    expect(() =>
      db
        .prepare(
          `INSERT INTO operator_users (id, username, display_name, role, password_hash, created_at, updated_at)
           VALUES ('op-bad', 'bad', 'Bad User', 'super_god_mode', 'hash', '2026-01-01', '2026-01-01')`
        )
        .run()
    ).toThrow(/CHECK/);

    // Verify FK enforcement & RESTRICT delete when customer has orders
    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 3);
    upsertTechnicianTx({
      name: 'Teknisi Constraint',
      phone: '081277770001',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });
    const order = createPublicOrderTx(
      {
        customerName: 'Pelanggan FK',
        customerPhone: '081277770002',
        address: 'Jl. Constraint 1',
        area: 'Jakarta',
        date: futureDate,
        time: '09:00',
        categoryId: 'cuci_toren',
      },
      'public_portal'
    );
    const custRow = db
      .prepare('SELECT customer_id FROM service_orders WHERE id = ?')
      .get(order.id) as { customer_id: string };
    expect(() =>
      db.prepare('DELETE FROM customers WHERE id = ?').run(custRow.customer_id)
    ).toThrow(/FOREIGN KEY constraint failed/);

    // Verify rollback of 014 and 013 in reverse order, then re-apply cleanly
    const migrations = buildPhase4SqliteMigrations();
    rollbackMigrationStep(db, migrations[migrations.length - 1]);
    rollbackMigrationStep(db, migrations[migrations.length - 2]);
    const opTbl = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='operator_users'")
      .get();
    expect(opTbl).toBeUndefined();

    const rerun = bootstrapPhase4Schema(db);
    expect(rerun.appliedVersions).toEqual([
      '013_rbac_operator_users',
      '014_reporting_and_audit_indexes',
    ]);
  });

  it('auto-applies Phase 4 migrations via KSB_ENABLE_PHASE4_MIGRATIONS=1 while protecting active 3000/ path', () => {
    expect(
      isProtectedLivePreviewPath(path.resolve(process.cwd(), '3000', 'ksb_ops.sqlite'))
    ).toBe(true);
    expect(
      isProtectedLivePreviewPath(envHandle.tempDir + path.sep + 'ksb_ops.sqlite')
    ).toBe(false);

    closeDb();
    process.env.KSB_ENABLE_PHASE4_MIGRATIONS = '1';
    try {
      const db = getDb();
      const applied = listAppliedMigrations(db);
      expect(applied).toHaveLength(14);

      const futureDate = addDaysToDateISO(getJakartaTodayISO(), 4);
      const ord = upsertOrderTx({
        date: futureDate,
        time: '11:00',
        customerName: 'Auto Migrate User',
        customerPhone: '081288881111',
        address: 'Jl. Auto',
        area: 'Depok',
        leadSource: 'Website',
        status: 'Baru Masuk',
        categoryId: 'cuci_toren',
        specId: 'cuci_toren_spec_1',
        specLabel: 'Toren <= 1000L',
        conditionId: 'cuci_toren_cond_1',
        conditionLabel: 'Normal',
        basePrice: 150000,
        conditionCost: 0,
        discount: 0,
        notes: '',
      });
      expect(ord.invoiceNumber).toMatch(/^KSB-\d{6}-001$/);
    } finally {
      delete process.env.KSB_ENABLE_PHASE4_MIGRATIONS;
    }
  });

  it('keeps PostgreSQL target DDL aligned with Phase 4 tables and reporting indexes', () => {
    expect(POSTGRES_TARGET_DDL).toContain('CREATE TABLE IF NOT EXISTS operator_users');
    expect(POSTGRES_TARGET_DDL).toContain('idx_orders_test_status_date');
    expect(POSTGRES_TARGET_DDL).toContain('idx_payment_ledger_type_created');
    expect(POSTGRES_TARGET_DDL).toContain('idx_audit_events_entity_date');
  });
});
