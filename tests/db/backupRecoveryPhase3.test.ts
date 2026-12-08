import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildBackupPayload,
  decryptBackupText,
  encryptBackupText,
  runDailyBackupIfNeeded,
  UnconfiguredOffSiteBackupError,
  uploadDailyBackupOffSite,
  verifyEncryptedBackupArtifact,
} from '../../server/db/backup.ts';
import { getDataDir, getDb } from '../../server/db/database.ts';
import {
  importBackupTx,
  upsertOrderTx,
  upsertTechnicianTx,
} from '../../server/db/repository.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 3 Backup & Disaster Recovery Drills (SEC-10 / GAP-06)', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_BACKUP_ENCRYPTION_KEY = 'phase3-dr-test-encryption-key-2026';
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('produces AES-256-GCM encrypted daily backup without tech tokens, verifies integrity, and rejects wrong keys or tampered auth tags', () => {
    const tech = upsertTechnicianTx({
      name: 'Teknisi DR',
      phone: '081233334444',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });
    upsertOrderTx({
      date: addDaysToDateISO(getJakartaTodayISO(), 2),
      time: '09:00',
      customerName: 'DR Pelanggan',
      customerPhone: '081288887777',
      address: 'Jl. DR Uji 5',
      area: 'Jakarta',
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
      paymentStatus: 'DP',
      paymentMethod: 'QRIS',
      paidAmount: 50000,
      notes: '',
    });

    const daily = runDailyBackupIfNeeded(true);
    expect(daily).not.toBeNull();
    expect(daily!.encrypted).toBe(true);
    expect(daily!.fileName.endsWith('.json.enc')).toBe(true);

    const encPath = path.join(getDataDir(), 'backups', daily!.fileName);
    const encRaw = fs.readFileSync(encPath, 'utf8');
    expect(encRaw).not.toContain('DR Pelanggan');

    // Verify encrypted artifact decrypts and validates schema + absence of techPortalToken
    const summary = verifyEncryptedBackupArtifact(encRaw);
    expect(summary.encrypted).toBe(true);
    expect(summary.containsTechTokens).toBe(false);
    expect(summary.ordersCount).toBeGreaterThanOrEqual(1);

    // Wrong key rejected
    expect(() =>
      verifyEncryptedBackupArtifact(encRaw, 'completely-wrong-backup-key-9999')
    ).toThrow(/kunci salah atau integritas ciphertext/);

    // Tampered auth tag rejected
    const parsedEnv = JSON.parse(encRaw) as {
      format: string;
      alg: string;
      iv: string;
      tag: string;
      ciphertext: string;
      createdAt: string;
    };
    const tamperedTag = Buffer.from(parsedEnv.tag, 'base64');
    tamperedTag[0] ^= 0xff;
    const tamperedRaw = JSON.stringify({
      ...parsedEnv,
      tag: tamperedTag.toString('base64'),
    });
    expect(() => decryptBackupText(tamperedRaw)).toThrow(
      /kunci salah atau integritas ciphertext/
    );
  });

  it('creates valid pre-restore SQLite snapshot and preserves live DB atomically when restoring corrupted backup fails', () => {
    const db = getDb();
    upsertOrderTx({
      date: addDaysToDateISO(getJakartaTodayISO(), 2),
      time: '09:00',
      customerName: 'Order Sebelum Restore',
      customerPhone: '081200001111',
      address: 'Jl. Restore 1',
      area: 'Jakarta',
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
    const beforeCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM service_orders').get() as { cnt: number }
    ).cnt;
    expect(beforeCount).toBeGreaterThanOrEqual(1);

    // 1. Invalid schema version fails fast before touching disk or deleting rows
    const badVersionPayload = { ...buildBackupPayload(), version: 999 };
    expect(() => importBackupTx(badVersionPayload)).toThrow(/Versi backup/);

    // 2. Valid schema envelope that fails mid-transaction triggers
    //    a verified pre-restore SQLite snapshot and rolls back atomically
    const validPayload = buildBackupPayload();
    expect(() =>
      importBackupTx(validPayload, undefined, undefined, {
        beforeCommitHook: () => {
          throw new Error('Simulated mid-restore DB constraint failure');
        },
      })
    ).toThrow(/Simulated mid-restore/);

    const backupDir = path.join(getDataDir(), 'backups');
    const preRestoreSnapshots = fs
      .readdirSync(backupDir)
      .filter((f) => f.startsWith('ksb-pre-restore-') && f.endsWith('.sqlite'));
    expect(preRestoreSnapshots.length).toBeGreaterThanOrEqual(1);

    const snapPath = path.join(backupDir, preRestoreSnapshots[0]);
    expect(fs.statSync(snapPath).mode & 0o777).toBe(0o600);
    const snapDb = new DatabaseSync(snapPath, { readOnly: true });
    try {
      const check = snapDb.prepare('PRAGMA integrity_check;').get() as {
        integrity_check: string;
      };
      expect(check.integrity_check).toBe('ok');
    } finally {
      snapDb.close();
    }

    const afterCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM service_orders').get() as { cnt: number }
    ).cnt;
    expect(afterCount).toBe(beforeCount);
  });

  it('blocks unconfigured off-site cloud backup sync cleanly and rejects plaintext payloads before reaching sink', async () => {
    const plainJson = JSON.stringify(buildBackupPayload());
    const encPayload = encryptBackupText(plainJson);

    // Missing bucket/KMS fails cleanly with GAP-06 BLOCKED error
    await expect(
      uploadDailyBackupOffSite({
        fileName: 'ksb-auto-backup-test.json.enc',
        encryptedPayload: encPayload,
      })
    ).rejects.toThrow(UnconfiguredOffSiteBackupError);

    // Plaintext payload must be refused even when an off-site sink is injected
    await expect(
      uploadDailyBackupOffSite({
        fileName: 'plain.json',
        encryptedPayload: plainJson,
        sink: {
          async uploadEncryptedBackup() {
            return { remoteUri: 'gs://simulated/never-called' };
          },
        },
      })
    ).rejects.toThrow(/hanya cadangan terenkripsi/);

    // Simulated sink failure propagates cleanly without mutating active DB
    await expect(
      uploadDailyBackupOffSite({
        fileName: 'ksb-auto-backup-test.json.enc',
        encryptedPayload: encPayload,
        sink: {
          async uploadEncryptedBackup() {
            throw new Error('Simulated GCS network timeout (503)');
          },
        },
      })
    ).rejects.toThrow(/Simulated GCS network timeout/);
  });
});
