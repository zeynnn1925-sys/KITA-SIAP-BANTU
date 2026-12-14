import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import {
  buildBackupPayload,
  decryptBackupText,
  encryptBackupText,
  listDailyBackups,
  runDailyBackupIfNeeded,
} from '../../server/db/backup.ts';
import { getDataDir, getDb } from '../../server/db/database.ts';
import {
  importBackupTx,
  importOrdersFromSheetsMergeTx,
  resetSampleDataTx,
  upsertOrderTx,
  upsertTechnicianTx,
} from '../../server/db/repository.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { SCOPES } from '../../src/lib/googleAuth.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 2B Finalization: DB-03 Immutability, DB-04 Order Constraints, SEC-10 Backup Encryption & SEC-08 OAuth Scope', () => {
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

  it('enforces append-only immutability on audit_events against UPDATE and DELETE while keeping migrations & sample reset functional (DB-03)', () => {
    const db = getDb();
    const initialCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM audit_events').get() as { cnt: number }
    ).cnt;
    expect(initialCount).toBeGreaterThanOrEqual(1);

    const sampleRow = db
      .prepare('SELECT id, summary FROM audit_events ORDER BY id ASC LIMIT 1')
      .get() as { id: number; summary: string };

    // Attempting UPDATE must abort at SQLite engine level
    expect(() =>
      db
        .prepare('UPDATE audit_events SET summary = ? WHERE id = ?')
        .run('Tampered summary', sampleRow.id)
    ).toThrow(/DB-03: audit_events bersifat append-only/);

    // Attempting DELETE by ID or bulk DELETE must abort
    expect(() =>
      db.prepare('DELETE FROM audit_events WHERE id = ?').run(sampleRow.id)
    ).toThrow(/DB-03: audit_events bersifat append-only/);
    expect(() => db.prepare('DELETE FROM audit_events').run()).toThrow(
      /DB-03: audit_events bersifat append-only/
    );

    const afterAttempt = db
      .prepare('SELECT summary FROM audit_events WHERE id = ?')
      .get(sampleRow.id) as { summary: string };
    expect(afterAttempt.summary).toBe(sampleRow.summary);

    // resetSampleDataTx resets operational tables cleanly and appends RESET_SAMPLE_DATA event
    resetSampleDataTx();
    const afterResetCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM audit_events').get() as { cnt: number }
    ).cnt;
    expect(afterResetCount).toBeGreaterThan(initialCount);

    const latestReset = db
      .prepare("SELECT action FROM audit_events ORDER BY id DESC LIMIT 1")
      .get() as { action: string };
    expect(latestReset.action).toBe('RESET_SAMPLE_DATA');
  });

  it('enforces invoice, payment, and cancellation consistency via SQLite triggers (is_test=0) and repository guards (DB-04)', async () => {
    const db = getDb();
    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 3);

    const validOrder = upsertOrderTx({
      date: futureDate,
      time: '09:00',
      customerName: 'Pelanggan Konsisten',
      customerPhone: '081266661111',
      address: 'Jl. Konsisten 1',
      area: 'Jakarta Selatan',
      leadSource: 'Website',
      status: 'Dijadwalkan',
      categoryId: 'cuci_toren',
      specId: 'cuci_toren_spec_1',
      specLabel: 'Toren <= 1000L',
      conditionId: 'cuci_toren_cond_1',
      conditionLabel: 'Normal',
      basePrice: 150000,
      conditionCost: 25000,
      discount: 10000,
      paymentStatus: 'DP',
      paymentMethod: 'QRIS',
      paidAmount: 50000,
      notes: 'Tes DB-04',
      isTest: false,
    });
    expect(validOrder.totalPrice).toBe(165000);

    // 1. Mismatched total_price on is_test=0 must abort
    expect(() =>
      db
        .prepare('UPDATE service_orders SET total_price = 999999 WHERE id = ?')
        .run(validOrder.id)
    ).toThrow(/DB-04: total_price tidak konsisten/);

    // 2. Lunas with paid_amount < total_price must abort
    expect(() =>
      db
        .prepare("UPDATE service_orders SET payment_status = 'Lunas', paid_amount = 50000 WHERE id = ?")
        .run(validOrder.id)
    ).toThrow(/DB-04: status Lunas mewajibkan paid_amount/);

    // 3. Belum Bayar with nonzero paid_amount must abort
    expect(() =>
      db
        .prepare("UPDATE service_orders SET payment_status = 'Belum Bayar', paid_amount = 10000 WHERE id = ?")
        .run(validOrder.id)
    ).toThrow(/DB-04: status Belum Bayar mewajibkan paid_amount = 0/);

    // 4. DP with paid_amount > total_price must abort
    expect(() =>
      db
        .prepare("UPDATE service_orders SET payment_status = 'DP', paid_amount = 200000 WHERE id = ?")
        .run(validOrder.id)
    ).toThrow(/DB-04: paid_amount untuk DP harus di antara 0 dan total_price/);

    // 5. Dibatalkan with Lunas / paid_amount > 0 must abort at DB level AND in API createOrder
    expect(() =>
      db
        .prepare("UPDATE service_orders SET status = 'Dibatalkan', payment_status = 'Lunas', paid_amount = 165000 WHERE id = ?")
        .run(validOrder.id)
    ).toThrow(/DB-04: order Dibatalkan wajib berstatus Belum Bayar/);

    const app = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(app);
    await admin.post('/api/admin/auth/login').send({ passcode: 'AdminPasscode#2026' });

    const cancelledPaidRes = await admin
      .post('/api/admin/orders')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        date: futureDate,
        time: '10:00',
        customerName: 'Batal Lunas',
        customerPhone: '081266662222',
        categoryId: 'cuci_toren',
        status: 'Dibatalkan',
        paymentStatus: 'Lunas',
        paidAmount: 150000,
      });
    expect(cancelledPaidRes.status).toBe(409);

    // 6. Backup import & Google Sheets merge safely normalize cancelled rows to Belum Bayar (Rp 0)
    const sheetsCancelled = importOrdersFromSheetsMergeTx([
      {
        id: 'ord-sheet-cancel',
        invoiceNumber: 'KSB-261220-001',
        date: futureDate,
        time: '11:00',
        customerName: 'Batal Dari Sheet',
        customerPhone: '081266663333',
        categoryId: 'cuci_toren',
        status: 'Dibatalkan',
        basePrice: 150000,
        conditionCost: 0,
        discount: 0,
        totalPrice: 150000,
        paymentStatus: 'Lunas',
        paymentMethod: 'QRIS',
        paidAmount: 150000,
      },
    ]);
    expect(sheetsCancelled.insertedCount).toBe(1);

    const backupPayload = buildBackupPayload();
    const cancelledRow = backupPayload.orders.find(
      (o) => o.invoiceNumber === 'KSB-261220-001'
    )!;
    expect(cancelledRow.status).toBe('Dibatalkan');
    expect(cancelledRow.paymentStatus).toBe('Belum Bayar');
    expect(cancelledRow.paidAmount).toBe(0);

    // Force stale Lunas on Dibatalkan inside imported backup JSON -> importBackupTx normalizes safely
    const mutatedBackup = {
      ...backupPayload,
      orders: backupPayload.orders.map((o) =>
        o.invoiceNumber === 'KSB-261220-001'
          ? { ...o, paymentStatus: 'Lunas', paidAmount: o.totalPrice }
          : o
      ),
    };
    const restoreRes = importBackupTx(mutatedBackup);
    expect(restoreRes.importedOrders).toBe(2);
  });

  it('encrypts local daily backups with AES-256-GCM when KSB_BACKUP_ENCRYPTION_KEY is set, enforces 0o600 permissions, and supports encrypted export/import (SEC-10)', async () => {
    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 2);
    const tech = upsertTechnicianTx({
      name: 'Teknisi Backup',
      phone: '081277778888',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });
    const order = upsertOrderTx({
      date: futureDate,
      time: '09:00',
      customerName: 'Pelanggan Rahasia PII',
      customerPhone: '081299998888',
      address: 'Jl. Rahasia No. 99',
      area: 'Jakarta Selatan',
      leadSource: 'Website',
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
      notes: 'PII rahasia pelanggan',
    });
    const tokenRow = getDb()
      .prepare('SELECT id FROM technician_tokens WHERE order_id = ?')
      .get(order.id) as { id: string } | undefined;
    expect(tokenRow).toBeDefined();

    // Weak key (< 16 chars) must fail fast
    process.env.KSB_BACKUP_ENCRYPTION_KEY = 'short-key';
    expect(() => runDailyBackupIfNeeded(true)).toThrow(/minimal 16 karakter/);

    process.env.KSB_BACKUP_ENCRYPTION_KEY = 'ksb-backup-master-secret-key-2026';
    const daily = runDailyBackupIfNeeded(true)!;
    expect(daily.encrypted).toBe(true);
    expect(daily.fileName).toMatch(/\.json\.enc$/);

    const backupDir = path.join(getDataDir(), 'backups');
    const dirMode = fs.statSync(backupDir).mode & 0o777;
    expect(dirMode).toBe(0o700);

    const encPath = path.join(backupDir, daily.fileName);
    const fileMode = fs.statSync(encPath).mode & 0o777;
    expect(fileMode).toBe(0o600);

    // No plaintext daily .json file on disk and no plaintext PII / tokens inside .json.enc
    const plainJsonPath = encPath.replace(/\.enc$/, '');
    expect(fs.existsSync(plainJsonPath)).toBe(false);

    const rawCipherFile = fs.readFileSync(encPath, 'utf8');
    expect(rawCipherFile).toContain('ksb-backup-enc-v1');
    expect(rawCipherFile).not.toContain('Pelanggan Rahasia PII');
    expect(rawCipherFile).not.toContain('081299998888');
    expect(rawCipherFile).not.toContain('Jl. Rahasia No. 99');
    expect(rawCipherFile).not.toContain(order.techPortalToken ?? 'NO_TOKEN');

    // Round-trip decrypt succeeds & strips techPortalToken
    const decrypted = JSON.parse(decryptBackupText(rawCipherFile)) as {
      orders: Array<{ customerName: string; techPortalToken?: unknown }>;
    };
    expect(decrypted.orders).toHaveLength(1);
    expect(decrypted.orders[0].customerName).toBe('Pelanggan Rahasia PII');
    expect(decrypted.orders[0].techPortalToken).toBeUndefined();

    // Wrong key & tampered ciphertext both fail GCM authentication
    expect(() =>
      decryptBackupText(rawCipherFile, 'wrong-backup-master-secret-key-2026')
    ).toThrow(/Gagal mendekripsi/);

    const parsedEnvelope = JSON.parse(rawCipherFile) as Record<string, string>;
    const tampered = JSON.stringify({
      ...parsedEnvelope,
      ciphertext: encryptBackupText('{"tampered":true}').slice(0, 12) + parsedEnvelope.ciphertext,
    });
    expect(() => decryptBackupText(tampered)).toThrow();

    expect(listDailyBackups()[0].encrypted).toBe(true);

    // Verify encrypted export & restore endpoints via Supertest
    const app = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(app);
    await admin.post('/api/admin/auth/login').send({ passcode: 'AdminPasscode#2026' });

    const listRes = await admin.get('/api/admin/backups');
    expect(listRes.status).toBe(200);
    expect(listRes.body.encryptionEnabled).toBe(true);

    const exportEncRes = await admin.get('/api/admin/backup/export?encrypted=1');
    expect(exportEncRes.status).toBe(200);
    expect(exportEncRes.headers['content-disposition']).toContain('.json.enc');
    expect(exportEncRes.text).not.toContain('Pelanggan Rahasia PII');

    const envelopeBody = JSON.parse(exportEncRes.text);
    const importEncRes = await admin
      .post('/api/admin/backup/import')
      .set('X-Requested-With', 'KSB-CRM')
      .send(envelopeBody);
    expect(importEncRes.status).toBe(200);
    expect(importEncRes.body.importedOrders).toBe(1);
  });

  it('requests minimal Google OAuth scopes (drive.metadata.readonly + spreadsheets, never broad drive.readonly) (SEC-08)', () => {
    expect(SCOPES).toContain('https://www.googleapis.com/auth/drive.metadata.readonly');
    expect(SCOPES).toContain('https://www.googleapis.com/auth/spreadsheets');
    expect(SCOPES).not.toContain('https://www.googleapis.com/auth/drive.readonly');
    expect(SCOPES).not.toContain('https://www.googleapis.com/auth/drive');
  });
});
