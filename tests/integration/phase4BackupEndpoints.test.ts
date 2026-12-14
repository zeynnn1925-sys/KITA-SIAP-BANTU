import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import {
  cleanupStalePreRestoreSnapshots,
  createPreRestoreSnapshot,
  verifyBackupBundle,
} from '../../server/db/backup.ts';
import { getDb } from '../../server/db/database.ts';
import { bootstrapPhase4Schema } from '../../server/db/migrations/phase4SqliteMigrations.ts';
import { createOperatorUserTx } from '../../server/auth.ts';
import { upsertOrderTx, upsertTechnicianTx } from '../../server/db/repository.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 4 Batch 5: Backup Verification, Leak Prevention, 409 Ledger Guard & DR Readiness', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'OwnerBackupPass#2026';
    process.env.KSB_BACKUP_ENCRYPTION_KEY = 'backup-master-key-0123456789abcdef';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
    bootstrapPhase4Schema(getDb());
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('verifies encrypted backups, rejects tampered ciphertext or secret leaks or math corruption, enforces 409 ledger guard on import, and reports DR readiness', async () => {
    const app = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(app);
    const targetDate = addDaysToDateISO(getJakartaTodayISO(), 2);

    expect(
      (await admin.post('/api/admin/auth/login').send({ passcode: 'OwnerBackupPass#2026' })).status
    ).toBe(200);

    // Create an operator account + technician + order with DP so secret scrubbing and ledger guard are both exercised
    createOperatorUserTx(
      {
        userId: 'legacy-owner',
        username: 'owner',
        role: 'owner',
        isActive: true,
        tokenSessionVersion: 1,
        currentSessionVersion: 1,
      },
      {
        username: 'dr_finance',
        displayName: 'Finance DR',
        role: 'finance',
        password: 'FinanceUser#2026',
      }
    );

    const tech = upsertTechnicianTx({
      name: 'Teknisi DR Test',
      phone: '081255556666',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    const ord = upsertOrderTx({
      date: targetDate,
      time: '10:00',
      customerName: 'Pelanggan Backup Test',
      customerPhone: '081299990000',
      address: 'Jl. Pemulihan No. 9',
      area: 'Depok',
      leadSource: 'Website',
      categoryId: 'cuci_toren',
      specId: 'cuci_toren_spec_1',
      specLabel: 'Toren <= 1000L',
      conditionId: 'cuci_toren_cond_1',
      conditionLabel: 'Normal',
      status: 'Dijadwalkan',
      basePrice: 200000,
      conditionCost: 0,
      discount: 0,
      paymentStatus: 'DP',
      paymentMethod: 'QRIS',
      paidAmount: 50000,
      notes: '',
      technicianId: tech.id,
    });

    // 1. Run daily backup & fetch encrypted export
    const runRes = await admin
      .post('/api/admin/backup/run')
      .set('X-Requested-With', 'KSB-CRM')
      .send({});
    expect(runRes.status).toBe(200);
    expect(runRes.body.encryptionEnabled).toBe(true);

    const exportEncRes = await admin.get('/api/admin/backup/export?encrypted=1');
    expect(exportEncRes.status).toBe(200);
    const encEnvelope = JSON.parse(exportEncRes.text);
    expect(encEnvelope.format).toBe('ksb-backup-enc-v1');

    // Verify encrypted export via POST /api/admin/backup/verify
    const verifyRes = await admin
      .post('/api/admin/backup/verify')
      .set('X-Requested-With', 'KSB-CRM')
      .send(encEnvelope);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.ok).toBe(true);
    expect(verifyRes.body.verification.valid).toBe(true);
    expect(verifyRes.body.verification.encrypted).toBe(true);
    expect(verifyRes.body.verification.secretLeakDetected).toBe(false);

    // 2. Tamper ciphertext -> 400
    const tampered = {
      ...encEnvelope,
      ciphertext: encEnvelope.ciphertext.slice(0, -2) + (encEnvelope.ciphertext.endsWith('AA') ? 'BB' : 'AA'),
    };
    const tamperVerifyRes = await admin
      .post('/api/admin/backup/verify')
      .set('X-Requested-With', 'KSB-CRM')
      .send(tampered);
    expect(tamperVerifyRes.status).toBe(400);

    // 3. Verify plaintext backup payload check blocks token leak & math inconsistency
    const exportPlainRes = await admin.get('/api/admin/backup/export');
    expect(exportPlainRes.status).toBe(200);
    const plainPayload = JSON.parse(exportPlainRes.text);
    expect(JSON.stringify(plainPayload)).not.toContain('FinanceUser#2026');
    expect(plainPayload.orders.find((o: { id: string }) => o.id === ord.id)?.techPortalToken).toBeUndefined();

    const leakedPayload = structuredClone(plainPayload);
    leakedPayload.orders[0].techPortalToken = 'leaked-token-123';
    const leakCheck = verifyBackupBundle(leakedPayload);
    expect(leakCheck.valid).toBe(false);
    expect(leakCheck.secretLeakDetected).toBe(true);

    const mathBrokenPayload = structuredClone(plainPayload);
    mathBrokenPayload.orders[0].paidAmount = mathBrokenPayload.orders[0].totalPrice + 50000;
    const mathVerifyRes = await admin
      .post('/api/admin/backup/verify')
      .set('X-Requested-With', 'KSB-CRM')
      .send(mathBrokenPayload);
    expect(mathVerifyRes.status).toBe(400);
    expect(mathVerifyRes.body.verification.valid).toBe(false);

    // 4. POST /api/admin/backup/import rejected with 409 when active payment_ledger rows exist
    const importBlockedRes = await admin
      .post('/api/admin/backup/import')
      .set('X-Requested-With', 'KSB-CRM')
      .send(encEnvelope);
    expect(importBlockedRes.status).toBe(409);

    // 5. Readiness endpoint checks SQLite integrity, local daily backups, and fails closed on off-site
    const readinessRes = await admin.get('/api/admin/backup/readiness');
    expect(readinessRes.status).toBe(200);
    expect(readinessRes.body.readiness.sqliteIntegrityOk).toBe(true);
    expect(readinessRes.body.readiness.encryptionEnabled).toBe(true);
    expect(readinessRes.body.readiness.localDailyBackupsCount).toBeGreaterThanOrEqual(1);
    expect(readinessRes.body.readiness.offSite.status).toBe('BLOCKED');

    // 6. Pre-restore snapshot pruning cleans aged files while preserving fresh snapshots
    const snapRecent = createPreRestoreSnapshot();
    const snapOld = createPreRestoreSnapshot();
    const oldTime = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    fs.utimesSync(snapOld.filePath, oldTime, oldTime);

    const pruneRes = cleanupStalePreRestoreSnapshots(7);
    expect(pruneRes.deletedFiles).toContain(snapOld.fileName);
    expect(fs.existsSync(snapOld.filePath)).toBe(false);
    expect(fs.existsSync(snapRecent.filePath)).toBe(true);

    // Clean DR import on a fresh un-ledgered database verifies full restore flow
    envHandle.cleanup();
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'OwnerBackupPass#2026';
    process.env.KSB_BACKUP_ENCRYPTION_KEY = 'backup-master-key-0123456789abcdef';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
    bootstrapPhase4Schema(getDb());

    const freshApp = createApp({ isProd: true, trustProxy: false });
    const freshAdmin = request.agent(freshApp);
    expect(
      (await freshAdmin.post('/api/admin/auth/login').send({ passcode: 'OwnerBackupPass#2026' })).status
    ).toBe(200);

    const cleanImportRes = await freshAdmin
      .post('/api/admin/backup/import')
      .set('X-Requested-With', 'KSB-CRM')
      .send(encEnvelope);
    expect(cleanImportRes.status).toBe(200);
    expect(cleanImportRes.body.orders.some((o: { id: string }) => o.id === ord.id)).toBe(true);

    const reconAfterRestore = await freshAdmin.get('/api/admin/reconciliation');
    expect(reconAfterRestore.status).toBe(200);
    expect(reconAfterRestore.body.report.ok).toBe(true);
    expect(reconAfterRestore.body.report.orderLedgerMismatches).toBe(0);
    expect(reconAfterRestore.body.report.netCollectedIdr).toBe(50000);
  });
});
