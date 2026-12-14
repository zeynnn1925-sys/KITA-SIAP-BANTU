import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { buildBackupPayload } from '../../server/db/backup.ts';
import { getDataDir, getDb } from '../../server/db/database.ts';
import {
  getAllOrders,
  importBackupTx,
  importOrdersFromSheetsMergeTx,
  upsertTechnicianTx,
} from '../../server/db/repository.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

// Minimal valid 1x1 JPEG bytes wrapped in base64 data URL (passes magic byte validation)
const SAMPLE_JPEG_DATA_URL = `data:image/jpeg;base64,${Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xd9,
]).toString('base64')}`;

function seedOperationalState() {
  const db = getDb();
  const tech = upsertTechnicianTx({
    name: 'Bambang Mitra',
    phone: '081200001111',
    specialtyCategoryIds: ['cuci_toren', 'home_cleaning'],
  });

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO customers (id, name, phone, normalized_phone, latest_address, latest_area, first_lead_source, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'cust-seed-1',
    'Dewi Kartika',
    '081234567891',
    '081234567891',
    'Jl. Kemang 10',
    'Jakarta Selatan',
    'WhatsApp',
    now,
    now
  );
  db.prepare(
    `INSERT INTO customers (id, name, phone, normalized_phone, latest_address, latest_area, first_lead_source, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'cust-seed-2',
    'Rudi Hartono',
    '081234567892',
    '081234567892',
    'Jl. Tebet 20',
    'Jakarta Selatan',
    'Website',
    now,
    now
  );

  db.prepare(
    `INSERT INTO service_orders (
      id, invoice_number, tracking_code, customer_id, category_id, date, time,
      customer_name_snapshot, customer_phone_snapshot, address, area,
      lead_source, campaign_tag, external_ref, idempotency_key, is_test, status, status_changed_at,
      category_name_snapshot, spec_id, spec_label, condition_id, condition_label, custom_service_name,
      technician_id, technician_name_snapshot,
      base_price, condition_cost, discount, total_price, operational_cost, technician_fee,
      payment_status, payment_method, paid_amount, notes,
      before_photos_json, after_photos_json, field_report_notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'ord-existing-1',
    'KSB-261210-001',
    'TRK-KEEP1111',
    'cust-seed-1',
    'cuci_toren',
    '2026-12-10',
    '09:00',
    'Dewi Kartika',
    '081234567891',
    'Jl. Kemang 10',
    'Jakarta Selatan',
    'WhatsApp',
    '',
    null,
    'idem-keep-1',
    0,
    'Dijadwalkan',
    now,
    'Jasa Cuci Toren Air',
    'cuci_toren_spec_1',
    'Toren <= 1000L',
    'cuci_toren_cond_1',
    'Normal',
    null,
    tech.id,
    tech.name,
    150000,
    0,
    0,
    150000,
    45000,
    80000,
    'DP',
    'Transfer Bank',
    50000,
    'Catatan awal order 1',
    JSON.stringify([SAMPLE_JPEG_DATA_URL]),
    JSON.stringify([SAMPLE_JPEG_DATA_URL]),
    'Pemasangan kran beres',
    now,
    now
  );

  db.prepare(
    `INSERT INTO service_orders (
      id, invoice_number, tracking_code, customer_id, category_id, date, time,
      customer_name_snapshot, customer_phone_snapshot, address, area,
      lead_source, campaign_tag, external_ref, idempotency_key, is_test, status, status_changed_at,
      category_name_snapshot, spec_id, spec_label, condition_id, condition_label, custom_service_name,
      technician_id, technician_name_snapshot,
      base_price, condition_cost, discount, total_price, operational_cost, technician_fee,
      payment_status, payment_method, paid_amount, notes,
      before_photos_json, after_photos_json, field_report_notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'ord-existing-2',
    'KSB-261210-002',
    'TRK-KEEP2222',
    'cust-seed-2',
    'home_cleaning',
    '2026-12-10',
    '13:00',
    'Rudi Hartono',
    '081234567892',
    'Jl. Tebet 20',
    'Jakarta Selatan',
    'Website',
    '',
    null,
    'idem-keep-2',
    0,
    'Selesai',
    now,
    'Home Cleaning',
    'home_cleaning_spec_1',
    'Studio / 1BR',
    'home_cleaning_cond_1',
    'Normal',
    null,
    null,
    null,
    250000,
    0,
    0,
    250000,
    30000,
    100000,
    'Lunas',
    'QRIS',
    250000,
    'Order kedua tidak ada di sheet',
    '[]',
    '[]',
    '',
    now,
    now
  );

  db.prepare(
    `INSERT INTO technician_tokens (
      id, order_id, technician_id, token_hash, token_enc, expires_at, revoked_at, created_at
    ) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)`
  ).run('ttok-keep-1', 'ord-existing-1', tech.id, 'hash-keep-1', 'enc-keep-1', now);

  return { tech };
}

describe('DB-01 Database & API: Safe Backup Restore vs Non-Destructive Google Sheets Merge', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'AdminPasscode#2026';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('validates backup structure/version before deletion and preserves atomic rollback + pre-restore SQLite snapshot on failure', () => {
    seedOperationalState();

    // Reject missing or unsupported version without deleting existing rows
    expect(() =>
      importBackupTx({ orders: [] } as unknown as Record<string, unknown>)
    ).toThrow(/Versi backup/);
    expect(() =>
      importBackupTx({ version: 99, orders: [] })
    ).toThrow(/Versi backup/);

    // Reject invalid categoryId reference before touching existing rows
    expect(() =>
      importBackupTx({
        version: 4,
        orders: [
          {
            id: 'ord-bad',
            invoiceNumber: 'KSB-261211-001',
            date: '2026-12-11',
            time: '09:00',
            customerName: 'Test',
            customerPhone: '08123456789',
            address: '',
            area: '',
            leadSource: 'Website',
            status: 'Baru Masuk',
            categoryId: 'kategori_tidak_ada',
            categoryName: 'Invalid',
            specId: 'x',
            specLabel: 'x',
            conditionId: 'y',
            conditionLabel: 'y',
            technicianId: null,
            technicianName: null,
            basePrice: 100000,
            conditionCost: 0,
            discount: 0,
            totalPrice: 100000,
            notes: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      })
    ).toThrow(/categoryId/);

    expect(getAllOrders({ includeTechTokens: false })).toHaveLength(2);

    // Simulate mid-restore crash -> must roll back completely AND leave a valid SQLite snapshot on disk
    const validBackup = buildBackupPayload();
    expect(() =>
      importBackupTx(validBackup, undefined, undefined, {
        beforeCommitHook: () => {
          throw new Error('Simulated mid-restore disk/constraint failure');
        },
      })
    ).toThrow(/Simulated mid-restore/);

    // Existing orders, tracking codes, idempotency keys, photos, and tokens must remain 100% intact
    const ordersAfterRollback = getAllOrders({ includeTechTokens: false });
    expect(ordersAfterRollback).toHaveLength(2);
    const ord1 = ordersAfterRollback.find((o) => o.id === 'ord-existing-1')!;
    expect(ord1.trackingCode).toBe('TRK-KEEP1111');
    expect(ord1.idempotencyKey).toBe('idem-keep-1');
    expect(ord1.beforePhotos).toHaveLength(1);

    const tokenRow = getDb()
      .prepare('SELECT id FROM technician_tokens WHERE id = ?')
      .get('ttok-keep-1');
    expect(tokenRow).toBeDefined();

    // Verify pre-restore snapshot file exists and passes SQLite integrity_check
    const backupDir = path.join(getDataDir(), 'backups');
    const snapshots = fs
      .readdirSync(backupDir)
      .filter((f) => f.startsWith('ksb-pre-restore-') && f.endsWith('.sqlite'));
    expect(snapshots.length).toBe(1);

    const snapDb = new DatabaseSync(path.join(backupDir, snapshots[0]));
    const integrity = snapDb.prepare('PRAGMA integrity_check;').get() as {
      integrity_check: string;
    };
    const snapCount = snapDb
      .prepare('SELECT COUNT(*) AS cnt FROM service_orders')
      .get() as { cnt: number };
    snapDb.close();
    expect(integrity.integrity_check).toBe('ok');
    expect(snapCount.cnt).toBe(2);
  });

  it('restores full v4 backup atomically while preserving trackingCode, idempotencyKey, and generating UUID customer IDs', async () => {
    seedOperationalState();
    const app = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(app);
    await admin.post('/api/admin/auth/login').send({ passcode: 'AdminPasscode#2026' });

    const payload = buildBackupPayload();
    const res = await admin
      .post('/api/admin/backup/import')
      .set('X-Requested-With', 'KSB-CRM')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.importedOrders).toBe(2);
    expect(res.body.snapshotFileName).toMatch(/^ksb-pre-restore-.*\.sqlite$/);

    const restored = getAllOrders({ includeTechTokens: false });
    const ord1 = restored.find((o) => o.id === 'ord-existing-1')!;
    expect(ord1.trackingCode).toBe('TRK-KEEP1111');
    expect(ord1.idempotencyKey).toBe('idem-keep-1');

    const customers = getDb()
      .prepare('SELECT id FROM customers')
      .all() as { id: string }[];
    expect(customers).toHaveLength(2);
    for (const c of customers) {
      expect(c.id).toMatch(
        /^cust-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      );
    }
  });

  it('Google Sheets merge import never wipes existing orders, photos, field reports, financials, trackingCode, idempotencyKey, or tech tokens', async () => {
    seedOperationalState();
    const app = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(app);
    await admin.post('/api/admin/auth/login').send({ passcode: 'AdminPasscode#2026' });

    // Simulate parsed rows from Google Sheets (which omit operationalCost/technicianFee/photos/tokens and only cover a subset of orders)
    const sheetsRows = [
      {
        id: 'ord-gs-temp-1',
        invoiceNumber: 'KSB-261210-001',
        date: '2026-12-10',
        time: '09:00',
        customerName: 'Dewi Kartika',
        customerPhone: '081234567891',
        address: 'Jl. Kemang 10',
        area: 'Jakarta Selatan',
        leadSource: 'WhatsApp',
        status: 'Selesai',
        categoryId: 'cuci_toren',
        categoryName: 'Jasa Cuci Toren Air',
        specId: 'cuci_toren_spec_1',
        specLabel: 'Toren <= 1000L',
        conditionId: 'cuci_toren_cond_1',
        conditionLabel: 'Normal',
        technicianId: null,
        technicianName: null,
        basePrice: 150000,
        conditionCost: 0,
        discount: 0,
        totalPrice: 150000,
        operationalCost: 0,
        technicianFee: 0,
        paymentStatus: 'Lunas',
        paymentMethod: 'QRIS',
        paidAmount: 150000,
        notes: 'Diperbarui dari Google Sheets',
      },
      {
        id: 'ord-gs-temp-2',
        invoiceNumber: 'KSB-261212-001',
        date: '2026-12-12',
        time: '11:00',
        customerName: 'Pelanggan Baru Sheet',
        customerPhone: '081988887777',
        address: 'Jl. Antasari 3',
        area: 'Jakarta Selatan',
        leadSource: 'Instagram',
        status: 'Baru Masuk',
        categoryId: 'cuci_toren',
        categoryName: 'Jasa Cuci Toren Air',
        specId: 'cuci_toren_spec_1',
        specLabel: 'Toren <= 1000L',
        conditionId: 'cuci_toren_cond_1',
        conditionLabel: 'Normal',
        technicianId: null,
        technicianName: null,
        basePrice: 150000,
        conditionCost: 0,
        discount: 0,
        totalPrice: 150000,
        operationalCost: 0,
        technicianFee: 0,
        paymentStatus: 'Belum Bayar',
        paymentMethod: 'Transfer Bank',
        paidAmount: 0,
        notes: 'Masuk dari tab Sheet',
      },
    ];

    const res = await admin
      .post('/api/admin/sheets/import-orders')
      .set('X-Requested-With', 'KSB-CRM')
      .send({ orders: sheetsRows });

    expect(res.status).toBe(200);
    expect(res.body.updatedCount).toBe(1);
    expect(res.body.insertedCount).toBe(1);

    const allOrders = getAllOrders({ includeTechTokens: false });
    expect(allOrders).toHaveLength(3);

    // 1. Existing order NOT in Sheets remains untouched
    const ord2 = allOrders.find((o) => o.id === 'ord-existing-2');
    expect(ord2).toBeDefined();
    expect(ord2!.trackingCode).toBe('TRK-KEEP2222');

    // 2. Updated order preserves critical local columns & technician token
    const ord1 = allOrders.find((o) => o.id === 'ord-existing-1')!;
    expect(ord1.status).toBe('Selesai');
    expect(ord1.paymentStatus).toBe('Lunas');
    expect(ord1.trackingCode).toBe('TRK-KEEP1111');
    expect(ord1.idempotencyKey).toBe('idem-keep-1');
    expect(ord1.operationalCost).toBe(45000);
    expect(ord1.technicianFee).toBe(80000);
    expect(ord1.fieldReportNotes).toBe('Pemasangan kran beres');
    expect(ord1.beforePhotos).toHaveLength(1);
    expect(ord1.afterPhotos).toHaveLength(1);
    expect(ord1.technicianId).toBeTruthy();

    const tokenStillExists = getDb()
      .prepare('SELECT revoked_at FROM technician_tokens WHERE id = ?')
      .get('ttok-keep-1') as { revoked_at: string | null } | undefined;
    expect(tokenStillExists).toBeDefined();
    expect(tokenStillExists!.revoked_at).toBeNull();

    // 3. Newly inserted order receives UUID id & tracking code
    const ordNew = allOrders.find((o) => o.invoiceNumber === 'KSB-261212-001')!;
    expect(ordNew).toBeDefined();
    expect(ordNew.id).toMatch(/^ord-[0-9a-f-]{36}$/i);
    expect(ordNew.trackingCode).toMatch(/^TRK-[23456789A-Z]{8}$/);

    // Direct call with invalid input rejects cleanly
    expect(() => importOrdersFromSheetsMergeTx([])).toThrow(/Tidak ada baris order valid/);
  });
});
