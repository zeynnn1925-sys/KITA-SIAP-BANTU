import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rotateTechTokenForOrder, revokeTechTokensForOrder } from '../../server/auth.ts';
import { runAdisAudit } from '../../server/db/adisValidator.ts';
import {
  checkSqliteIntegrity,
  createPreRestoreSnapshot,
  runDailyBackupIfNeeded,
} from '../../server/db/backup.ts';
import { getDb } from '../../server/db/database.ts';
import { upsertOrderTx, upsertTechnicianTx } from '../../server/db/repository.ts';
import {
  enqueueSheetsSync,
  mirrorOrdersToGoogleSheets,
  retryFailedSheetsQueue,
} from '../../server/integrations/googleSheetsMirror.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 2B DB & Reliability: ADIS Test Exclusion, Audit Redaction, WIB Backup Integrity & Dead-Letter Retry (DB-05, DB-07, BUG-09)', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'AdminPasscode#2026';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    envHandle.cleanup();
  });

  it('excludes is_test=1 rows completely from ADIS integrity counts, arithmetic/payment mismatch checks, and completeness metrics (DB-05)', () => {
    const db = getDb();
    const todayWib = getJakartaTodayISO();
    const futureDate = addDaysToDateISO(todayWib, 2);

    const realOrder = upsertOrderTx({
      date: futureDate,
      time: '09:00',
      customerName: 'Pelanggan Nyata',
      customerPhone: '081255550001',
      address: 'Jl. Nyata 1',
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
      notes: 'Order produksi',
      isTest: false,
    });

    const testOrder = upsertOrderTx({
      date: futureDate,
      time: '10:00',
      customerName: 'Simulasi Rusak',
      customerPhone: '081255550002',
      address: '',
      area: '',
      leadSource: 'TikTok',
      status: 'Selesai',
      categoryId: 'cuci_toren',
      specId: 'cuci_toren_spec_1',
      specLabel: 'Toren <= 1000L',
      conditionId: 'cuci_toren_cond_1',
      conditionLabel: 'Normal',
      basePrice: 150000,
      conditionCost: 0,
      discount: 0,
      paymentStatus: 'Lunas',
      paymentMethod: 'QRIS',
      paidAmount: 150000,
      notes: 'Order uji',
      isTest: true,
    });

    // Inject intentional data corruption ONLY on the is_test=1 row (mismatch + empty customer name)
    db.prepare(
      `UPDATE service_orders
       SET total_price = 999999, paid_amount = 1, customer_name_snapshot = ''
       WHERE id = ?`
    ).run(testOrder.id);

    const report = runAdisAudit();
    expect(report.tableCounts.serviceOrders).toBe(1);
    expect(report.reconciliation.ordersCount).toBe(1);
    expect(report.reconciliation.pipelineRevenueIdr).toBe(150000);
    expect(report.reconciliation.completedRevenueIdr).toBe(0);
    expect(report.reconciliation.duplicateInvoiceCount).toBe(0);
    expect(report.reconciliation.completenessPct).toBe(100);
    expect(report.checks.every((c) => c.status === 'PASS')).toBe(true);
  });

  it('logs sanitized ROTATE_TECH_TOKEN and REVOKE_TECH_TOKEN events without leaking raw tokens', () => {
    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 2);
    const tech = upsertTechnicianTx({
      name: 'Teknisi Audit',
      phone: '081255553333',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });
    const order = upsertOrderTx({
      date: futureDate,
      time: '09:00',
      customerName: 'Pelanggan Token',
      customerPhone: '081255554444',
      address: 'Jl. Audit 5',
      area: 'Depok',
      leadSource: 'WhatsApp',
      status: 'Dijadwalkan',
      categoryId: 'cuci_toren',
      specId: 'cuci_toren_spec_1',
      specLabel: 'Toren <= 1000L',
      conditionId: 'cuci_toren_cond_1',
      conditionLabel: 'Normal',
      technicianId: tech.id,
      basePrice: 150000,
      conditionCost: 0,
      discount: 0,
      notes: 'Tes audit token',
    });

    const rotated = rotateTechTokenForOrder(order.id);
    revokeTechTokensForOrder(order.id);

    const events = getDb()
      .prepare(
        `SELECT action, summary, payload_json FROM audit_events
         WHERE entity_id = ? AND action IN ('ROTATE_TECH_TOKEN', 'REVOKE_TECH_TOKEN')
         ORDER BY id ASC`
      )
      .all(order.id) as { action: string; summary: string; payload_json: string }[];

    expect(events.map((e) => e.action)).toEqual([
      'ROTATE_TECH_TOKEN',
      'REVOKE_TECH_TOKEN',
    ]);
    for (const ev of events) {
      expect(ev.summary).not.toContain(rotated);
      expect(ev.payload_json).not.toContain(rotated);
    }
  });

  it('verifies SQLite PRAGMA integrity_check, Jakarta WIB daily backup naming, and dead-letter Google Sheets queue retry (DB-07, BUG-09)', async () => {
    expect(checkSqliteIntegrity()).toEqual({ ok: true, result: 'ok' });

    const snap = createPreRestoreSnapshot();
    expect(fs.existsSync(snap.filePath)).toBe(true);
    expect(snap.sizeBytes).toBeGreaterThan(0);

    const daily = runDailyBackupIfNeeded(true);
    expect(daily).not.toBeNull();
    expect(daily!.dateISO).toBe(getJakartaTodayISO());
    expect(daily!.fileName).toBe(`ksb-auto-backup-${getJakartaTodayISO()}.json`);

    // Dead-letter queue retry (BUG-09)
    const db = getDb();
    const nowISO = new Date().toISOString();
    enqueueSheetsSync('sync_order', 'ord-dead-1', { action: 'upsert' });
    db.prepare(
      `UPDATE sheets_sync_queue SET status = 'failed', attempts = 6, last_error = '503' WHERE order_id = 'ord-dead-1'`
    ).run();

    const requeued = retryFailedSheetsQueue();
    expect(requeued).toBe(1);
    const row = db
      .prepare("SELECT status, attempts, last_error FROM sheets_sync_queue WHERE order_id = 'ord-dead-1'")
      .get() as { status: string; attempts: number; last_error: string | null };
    expect(row.status).toBe('pending');
    expect(row.attempts).toBe(0);
    expect(row.last_error).toBeNull();
    void nowISO;
    void path;

    // Server-side mirror helper excludes test orders and uses write-first RAW
    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 2);
    upsertOrderTx({
      date: futureDate,
      time: '08:00',
      customerName: 'Real Mirror Row',
      customerPhone: '081244441111',
      address: 'Jl. Mirror',
      area: 'Bekasi',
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
      notes: '=malicious_formula',
      isTest: false,
    });
    upsertOrderTx({
      date: futureDate,
      time: '09:00',
      customerName: 'Test Row Excluded',
      customerPhone: '081244442222',
      address: 'Jl. Test',
      area: 'Bekasi',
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
      notes: 'Should not mirror',
      isTest: true,
    });

    const { generateKeyPairSync } = await import('node:crypto');
    const { privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });

    let writtenValues: unknown[][] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'sa-tok', expires_in: 3600 }), {
          status: 200,
        });
      }
      if (url.includes('?fields=sheets.properties.title')) {
        return new Response(
          JSON.stringify({ sheets: [{ properties: { title: 'Orders' } }] }),
          { status: 200 }
        );
      }
      if (url.includes('/values/') && url.includes('majorDimension=ROWS')) {
        return new Response(JSON.stringify({ values: [['H'], ['1'], ['2'], ['3']] }), {
          status: 200,
        });
      }
      if (url.includes('valueInputOption=RAW')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { values: unknown[][] };
        writtenValues = body.values;
        return new Response(JSON.stringify({ updatedRows: body.values.length }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    await mirrorOrdersToGoogleSheets(
      { clientEmail: 'bot@ksb.iam.gserviceaccount.com', privateKey },
      'sheet-srv-1',
      'Orders'
    );

    // Header + 1 real order only (test order excluded), formula neutralized
    expect(writtenValues).toHaveLength(2);
    expect(writtenValues[1][8]).toBe('Real Mirror Row');
    expect(writtenValues[1][15]).toBe("'=malicious_formula");
  });
});
