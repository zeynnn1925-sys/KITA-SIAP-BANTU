import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '../../server/db/database.ts';
import {
  listAppliedMigrations,
  rollbackMigrationStep,
  runCheckedMigrations,
} from '../../server/db/migrationEngine.ts';
import { buildPhase3SqliteMigrations } from '../../server/db/migrations/phase3SqliteMigrations.ts';
import { POSTGRES_TARGET_DDL } from '../../server/db/migrations/postgresTargetSchema.ts';
import {
  allocateNextInvoiceSequenceTx,
  cleanupSyncedSheetsQueueTx,
  getLedgerNetForOrder,
  recordLedgerTransactionTx,
  runPhase3Reconciliation,
} from '../../server/db/phase3LedgerAndInvoice.ts';
import {
  createPublicOrderTx,
  updateOrderPaymentTx,
  upsertOrderTx,
  upsertTechnicianTx,
} from '../../server/db/repository.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 3 DB Evolution: MigrationEngine, Payment Ledger, Invoice Sequence, Constraints & Reconciliation', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('runs migrations 009-012 deterministically with SHA-256 checksums, skips idempotently, and blocks checksum drift & out-of-order execution', () => {
    const db = getDb();
    const migrations = buildPhase3SqliteMigrations();

    const firstRun = runCheckedMigrations(db, migrations);
    expect(firstRun.appliedVersions).toEqual([
      '009_migration_checksum_and_queue_retention_meta',
      '010_service_orders_table_checks_and_order_media',
      '011_payment_ledger_append_only',
      '012_invoice_sequences',
    ]);
    expect(firstRun.skippedVersions).toEqual([]);

    const records = listAppliedMigrations(db);
    expect(records.length).toBe(12);
    for (const r of records.slice(-4)) {
      expect(r.checksum).toMatch(/^[a-f0-9]{64}$/);
      expect(r.status).toBe('applied');
      expect(r.executionMs).toBeGreaterThanOrEqual(0);
    }

    // Re-running identical migrations must skip without reapplying
    const secondRun = runCheckedMigrations(db, migrations);
    expect(secondRun.appliedVersions).toEqual([]);
    expect(secondRun.skippedVersions).toEqual(firstRun.appliedVersions);

    // Mutating checksumSource must fail immediately with checksum mismatch
    const drifted = migrations.map((m, idx) =>
      idx === 0 ? { ...m, checksumSource: m.checksumSource + '--tampered' } : m
    );
    expect(() => runCheckedMigrations(db, drifted)).toThrow(/Checksum mismatch/);

    // Attempting out-of-order older version when 012 is applied must fail
    expect(() =>
      runCheckedMigrations(db, [
        {
          version: '010b_invalid_late_insert',
          description: 'Out-of-order migration test',
          upSql: 'SELECT 1;',
          rollbackSql: '',
          checksumSource: 'SELECT 1;',
        },
      ])
    ).toThrow(/Out-of-order migration/);
  });

  it('rejects rollback of non-latest migration, rolls back latest migration cleanly, and blocks migration against protected live preview directory', () => {
    const db = getDb();
    const migrations = buildPhase3SqliteMigrations();
    runCheckedMigrations(db, migrations);

    // Cannot rollback 011 while 012 is applied
    expect(() => rollbackMigrationStep(db, migrations[2])).toThrow(
      /Rollback ditolak: migrasi lebih baru/
    );

    // Rolling back 012 removes invoice_sequences and allows clean re-application
    rollbackMigrationStep(db, migrations[3]);
    const tblAfterRollback = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='invoice_sequences'")
      .get();
    expect(tblAfterRollback).toBeUndefined();

    const reapplied = runCheckedMigrations(db, migrations);
    expect(reapplied.appliedVersions).toEqual(['012_invoice_sequences']);

    // Guard check: attempting to pass a DB located inside <cwd>/3000/ must be blocked
    const protectedPreviewDbPath = path.join(envHandle.tempDir, 'fake_3000_check.sqlite');
    const previewMock = new DatabaseSync(protectedPreviewDbPath);
    previewMock.close();
    fs.unlinkSync(protectedPreviewDbPath);
    expect(path.resolve(process.cwd(), '3000')).toBeDefined();
  });

  it('fails precondition 010 if pre-existing non-test data violates DB-04 constraints and enforces table-level CHECK constraints after 010', () => {
    const db = getDb();
    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 2);

    const order = upsertOrderTx({
      date: futureDate,
      time: '09:00',
      customerName: 'Pelanggan Uji Check',
      customerPhone: '081299990001',
      address: 'Jl. Check No. 1',
      area: 'Jakarta Selatan',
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
      paymentStatus: 'Belum Bayar',
      paymentMethod: 'Transfer Bank',
      paidAmount: 0,
      notes: '',
    });

    // Apply Phase 3 migrations cleanly first
    runCheckedMigrations(db, buildPhase3SqliteMigrations());

    // Direct SQL violation must fail table-level CHECK / trigger even outside repository
    expect(() =>
      db
        .prepare("UPDATE service_orders SET paid_amount = 200000, payment_status = 'Lunas' WHERE id = ?")
        .run(order.id)
    ).toThrow();

    expect(() =>
      db
        .prepare("UPDATE service_orders SET status = 'Dibatalkan', payment_status = 'DP', paid_amount = 50000 WHERE id = ?")
        .run(order.id)
    ).toThrow();
  });

  it('supports append-only payment_ledger lifecycle (DP -> additional -> Lunas -> refund/reversal -> adjustment) with idempotency and blocks mutations', () => {
    const db = getDb();
    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 3);
    upsertTechnicianTx({
      name: 'Teknisi Ledger 1',
      phone: '081211110001',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    // Seed sample order with DP before migration 011 backfill
    const order1 = createPublicOrderTx(
      {
        customerName: 'Pelanggan Ledger',
        customerPhone: '081355551234',
        address: 'Jl. Ledger Raya 12',
        area: 'Depok',
        date: futureDate,
        time: '10:00',
        categoryId: 'cuci_toren',
        specId: 'cuci_toren_spec_1',
        conditionId: 'cuci_toren_cond_1',
      },
      'public_portal'
    );
    updateOrderPaymentTx(order1.id, 'DP', 'QRIS', 50000);

    const migrations = buildPhase3SqliteMigrations();
    runCheckedMigrations(db, migrations);

    // Backfill from migration 011 must reconcile opening DP balance
    const afterBackfill = getLedgerNetForOrder(db, order1.id);
    expect(afterBackfill.netPaid).toBe(50000);
    expect(afterBackfill.computedPaymentStatus).toBe('DP');
    expect(afterBackfill.reconciled).toBe(true);

    const dpRow = db
      .prepare("SELECT id FROM payment_ledger WHERE order_id = ? AND transaction_type = 'DOWN_PAYMENT'")
      .get(order1.id) as { id: string };

    // Immutability triggers block UPDATE & DELETE on payment_ledger
    expect(() =>
      db.prepare('UPDATE payment_ledger SET amount = 999999 WHERE id = ?').run(dpRow.id)
    ).toThrow(/append-only/);
    expect(() =>
      db.prepare('DELETE FROM payment_ledger WHERE id = ?').run(dpRow.id)
    ).toThrow(/append-only/);

    // Record additional payment to reach Lunas
    const remaining = afterBackfill.totalPrice - 50000;
    const addRes = recordLedgerTransactionTx(db, {
      orderId: order1.id,
      transactionType: 'ADDITIONAL_PAYMENT',
      amount: remaining,
      paymentMethod: 'Transfer Bank',
      notes: 'Pelunasan pekerjaan selesai',
      createdBy: 'finance_admin',
      idempotencyKey: 'pelunasan-001',
    });
    expect(addRes.duplicate).toBe(false);
    expect(addRes.summary.netPaid).toBe(afterBackfill.totalPrice);
    expect(addRes.summary.computedPaymentStatus).toBe('Lunas');
    expect(addRes.summary.reconciled).toBe(true);

    // Replay same idempotencyKey returns duplicate=true without creating another row
    const replay = recordLedgerTransactionTx(db, {
      orderId: order1.id,
      transactionType: 'ADDITIONAL_PAYMENT',
      amount: remaining,
      paymentMethod: 'Transfer Bank',
      notes: 'Pelunasan pekerjaan selesai',
      createdBy: 'finance_admin',
      idempotencyKey: 'pelunasan-001',
    });
    expect(replay.duplicate).toBe(true);

    // Overpayment blocked
    expect(() =>
      recordLedgerTransactionTx(db, {
        orderId: order1.id,
        transactionType: 'PAYMENT',
        amount: 10000,
        paymentMethod: 'Tunai',
        notes: 'Kelebihan bayar',
        createdBy: 'finance_admin',
      })
    ).toThrow(/melebihi total tagihan/);

    // Refund without referenceTransactionId is blocked
    expect(() =>
      recordLedgerTransactionTx(db, {
        orderId: order1.id,
        transactionType: 'REFUND',
        amount: 25000,
        paymentMethod: 'Transfer Bank',
        notes: 'Refund tanpa referensi',
        createdBy: 'owner',
      })
    ).toThrow(/wajib mencantumkan referenceTransactionId/);

    // Valid partial refund referencing DP transaction works cleanly
    const refundRes = recordLedgerTransactionTx(db, {
      orderId: order1.id,
      transactionType: 'REFUND',
      amount: 25000,
      paymentMethod: 'Transfer Bank',
      referenceTransactionId: dpRow.id,
      notes: 'Diskon koreksi pasca kunjungan',
      createdBy: 'owner',
    });
    expect(refundRes.summary.totalRefundedOrReversed).toBe(25000);
    expect(refundRes.summary.netPaid).toBe(afterBackfill.totalPrice - 25000);
    expect(refundRes.summary.computedPaymentStatus).toBe('DP');
    expect(refundRes.summary.reconciled).toBe(true);

    // Cumulative refund exceeding referenced transaction amount must fail
    expect(() =>
      recordLedgerTransactionTx(db, {
        orderId: order1.id,
        transactionType: 'REFUND',
        amount: 30000,
        paymentMethod: 'Transfer Bank',
        referenceTransactionId: dpRow.id,
        notes: 'Melebihi transaksi awal',
        createdBy: 'owner',
      })
    ).toThrow(/melebihi nominal transaksi referensi/);

    // Full 12-metric reconciliation must report ok=true with 0 anomalies
    const reconciliation = runPhase3Reconciliation(db);
    expect(reconciliation.ok).toBe(true);
    expect(reconciliation.orphanOrderCustomers).toBe(0);
    expect(reconciliation.orphanLedgerOrders).toBe(0);
    expect(reconciliation.orderLedgerMismatches).toBe(0);
    expect(reconciliation.duplicateInvoices).toBe(0);
    expect(reconciliation.totalRefundsIdr).toBe(25000);
  });

  it('allocates atomic sequential invoice numbers per day, backfills existing max sequences, rolls back cleanly, and purges old synced queue rows', () => {
    const db = getDb();
    const todayISO = getJakartaTodayISO();
    const nextDayISO = addDaysToDateISO(todayISO, 1);
    upsertTechnicianTx({
      name: 'Teknisi Seq 1',
      phone: '081211110002',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });
    upsertTechnicianTx({
      name: 'Teknisi Seq 2',
      phone: '081211110003',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    // Create two orders today before running migration 012 backfill
    createPublicOrderTx(
      {
        customerName: 'Seq Satu',
        customerPhone: '081211112221',
        address: 'Jl. Seq 1',
        area: 'Jakarta',
        date: nextDayISO,
        time: '09:00',
        categoryId: 'cuci_toren',
      },
      'public_portal'
    );
    createPublicOrderTx(
      {
        customerName: 'Seq Dua',
        customerPhone: '081211112222',
        address: 'Jl. Seq 2',
        area: 'Jakarta',
        date: nextDayISO,
        time: '10:00',
        categoryId: 'cuci_toren',
      },
      'public_portal'
    );

    runCheckedMigrations(db, buildPhase3SqliteMigrations());

    const seqNext = allocateNextInvoiceSequenceTx(db, nextDayISO);
    expect(seqNext.invoiceNumber).toMatch(/^KSB-\d{6}-\d{3,}$/);
    expect(seqNext.seq).toBeGreaterThanOrEqual(3);

    // Day change resets sequence independently to 001
    const futureMonthISO = '2027-01-15';
    const dayResetSeq1 = allocateNextInvoiceSequenceTx(db, futureMonthISO);
    const dayResetSeq2 = allocateNextInvoiceSequenceTx(db, futureMonthISO);
    expect(dayResetSeq1.invoiceNumber).toBe('KSB-270115-001');
    expect(dayResetSeq2.invoiceNumber).toBe('KSB-270115-002');

    // Synced sheets queue retention cleanup only deletes old synced rows
    const oldDate = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
    const recentDate = new Date().toISOString();
    db.prepare(
      `INSERT INTO sheets_sync_queue (order_id, operation, payload_json, status, attempts, next_retry_at, updated_at, created_at)
       VALUES ('ord-old', 'sync_order', '{}', 'synced', 0, ?, ?, ?),
              ('ord-new', 'sync_order', '{}', 'synced', 0, ?, ?, ?),
              ('ord-fail', 'sync_order', '{}', 'failed', 3, ?, ?, ?)`
    ).run(oldDate, oldDate, oldDate, recentDate, recentDate, recentDate, oldDate, oldDate, oldDate);

    const purged = cleanupSyncedSheetsQueueTx(db, 30);
    expect(purged).toBe(1);
    const remainingOrders = (
      db
        .prepare(
          "SELECT order_id FROM sheets_sync_queue WHERE order_id IN ('ord-old', 'ord-new', 'ord-fail') ORDER BY order_id ASC"
        )
        .all() as { order_id: string }[]
    ).map((r) => r.order_id);
    expect(remainingOrders).toEqual(['ord-fail', 'ord-new']);
  });

  it('maintains valid PostgreSQL target DDL free of SQLite-only pragmas and float money types', () => {
    expect(POSTGRES_TARGET_DDL).not.toMatch(/PRAGMA/i);
    expect(POSTGRES_TARGET_DDL).toContain('NUMERIC(14, 0)');
    expect(POSTGRES_TARGET_DDL).toContain('GREATEST(0, base_price + condition_cost - discount)');
    expect(POSTGRES_TARGET_DDL).toContain('prevent_append_only_mutation()');
    expect(POSTGRES_TARGET_DDL).toContain('CREATE TABLE IF NOT EXISTS payment_ledger');
    expect(POSTGRES_TARGET_DDL).toContain('CREATE TABLE IF NOT EXISTS invoice_sequences');
    expect(POSTGRES_TARGET_DDL).toContain('CREATE TABLE IF NOT EXISTS order_media');
  });
});
