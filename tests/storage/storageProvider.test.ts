import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '../../server/db/database.ts';
import { runCheckedMigrations } from '../../server/db/migrationEngine.ts';
import { buildPhase3SqliteMigrations } from '../../server/db/migrations/phase3SqliteMigrations.ts';
import { createPublicOrderTx, upsertTechnicianTx } from '../../server/db/repository.ts';
import {
  assertSafeStorageKey,
  cleanupOrphanedMediaFiles,
  CloudStorageUnconfiguredError,
  DEFAULT_MAX_UPLOAD_BYTES,
  GoogleCloudStorageProvider,
  LocalStorageProvider,
  storeValidatedOrderMedia,
  UploadValidationError,
  validateMediaUpload,
} from '../../server/storage/storageProvider.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const VALID_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const VALID_WEBP = Buffer.from('RIFF\x24\x00\x00\x00WEBP\x56\x50\x38\x20', 'latin1');

describe('Phase 3 Object Storage & Upload Security (SEC-11 / GAP-09)', () => {
  let envHandle: IsolatedTestEnv;
  let mediaRoot: string;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    mediaRoot = path.join(envHandle.tempDir, 'media');
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('accepts valid JPEG/PNG/WebP uploads, strips original filenames into UUID keys, and writes atomically with 0o600 permissions', async () => {
    const db = getDb();
    runCheckedMigrations(db, buildPhase3SqliteMigrations());
    upsertTechnicianTx({
      name: 'Teknisi Media 1',
      phone: '081244440001',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    const order = createPublicOrderTx(
      {
        customerName: 'Media Tester',
        customerPhone: '081244445555',
        address: 'Jl. Media No. 1',
        area: 'Bekasi',
        date: addDaysToDateISO(getJakartaTodayISO(), 2),
        time: '09:00',
        categoryId: 'cuci_toren',
      },
      'public_portal'
    );

    const provider = new LocalStorageProvider(mediaRoot);
    const adminActor = { actorType: 'admin' as const, actorId: 'admin_main' };

    const jpgMeta = await storeValidatedOrderMedia({
      db,
      provider,
      upload: {
        orderId: order.id,
        bucket: 'before',
        mimeType: 'image/jpeg',
        originalFilename: '../../etc/passwd/foto<script>.jpg',
        buffer: VALID_JPEG,
        actor: adminActor,
      },
    });
    expect(jpgMeta.storageKey).toMatch(
      new RegExp(`^orders/${order.id}/before/[a-f0-9-]{36}\\.jpg$`)
    );
    expect(jpgMeta.originalFilename).not.toContain('..');

    const diskPath = path.join(mediaRoot, jpgMeta.storageKey);
    expect(fs.existsSync(diskPath)).toBe(true);
    expect(fs.statSync(diskPath).mode & 0o777).toBe(0o600);

    const pngMeta = await storeValidatedOrderMedia({
      db,
      provider,
      upload: {
        orderId: order.id,
        bucket: 'after',
        mimeType: 'image/png',
        originalFilename: 'hasil.png',
        buffer: VALID_PNG,
        actor: {
          actorType: 'technician',
          actorId: 'tech-1',
          assignedOrderId: order.id,
        },
      },
    });
    expect(await provider.exists(pngMeta.storageKey)).toBe(true);

    const webpValidated = validateMediaUpload({
      orderId: order.id,
      bucket: 'document',
      mimeType: 'image/webp',
      originalFilename: 'lampiran.webp',
      buffer: VALID_WEBP,
      actor: adminActor,
    });
    expect(webpValidated.canonicalExt).toBe('webp');
  });

  it('rejects unauthenticated or cross-order technician uploads, oversized buffers, MIME spoofing, SVG/HTML payloads, and path traversal', async () => {
    const provider = new LocalStorageProvider(mediaRoot);
    const validActor = { actorType: 'admin' as const, actorId: 'admin_main' };

    // 1. Unauthenticated upload rejected (401)
    expect(() =>
      validateMediaUpload({
        orderId: 'ord-1234',
        bucket: 'before',
        mimeType: 'image/jpeg',
        originalFilename: 'a.jpg',
        buffer: VALID_JPEG,
        actor: null,
      })
    ).toThrow(UploadValidationError);

    // 2. Technician assigned to another order rejected (403)
    expect(() =>
      validateMediaUpload({
        orderId: 'ord-1234',
        bucket: 'before',
        mimeType: 'image/jpeg',
        originalFilename: 'a.jpg',
        buffer: VALID_JPEG,
        actor: {
          actorType: 'technician',
          actorId: 'tech-1',
          assignedOrderId: 'ord-9999',
        },
      })
    ).toThrow(/hanya diizinkan/);

    // 3. SVG / HTML spoofed as JPEG rejected
    expect(() =>
      validateMediaUpload({
        orderId: 'ord-1234',
        bucket: 'before',
        mimeType: 'image/jpeg',
        originalFilename: 'xss.jpg',
        buffer: Buffer.from('<svg onload="alert(1)"></svg>', 'utf8'),
        actor: validActor,
      })
    ).toThrow(/Magic bytes/);

    // 4. PNG bytes falsely declared as image/jpeg rejected
    expect(() =>
      validateMediaUpload({
        orderId: 'ord-1234',
        bucket: 'before',
        mimeType: 'image/jpeg',
        originalFilename: 'spoof.jpg',
        buffer: VALID_PNG,
        actor: validActor,
      })
    ).toThrow(/Magic bytes/);

    // 5. Disallowed MIME type rejected
    expect(() =>
      validateMediaUpload({
        orderId: 'ord-1234',
        bucket: 'before',
        mimeType: 'image/svg+xml',
        originalFilename: 'icon.svg',
        buffer: Buffer.from('<svg></svg>'),
        actor: validActor,
      })
    ).toThrow(/ditolak/);

    // 6. Extension mismatch rejected
    expect(() =>
      validateMediaUpload({
        orderId: 'ord-1234',
        bucket: 'before',
        mimeType: 'image/png',
        originalFilename: 'script.html',
        buffer: VALID_PNG,
        actor: validActor,
      })
    ).toThrow(/Ekstensi file/);

    // 7. Oversized upload rejected
    const oversized = Buffer.concat([VALID_JPEG, Buffer.alloc(DEFAULT_MAX_UPLOAD_BYTES)]);
    expect(() =>
      validateMediaUpload({
        orderId: 'ord-1234',
        bucket: 'before',
        mimeType: 'image/jpeg',
        originalFilename: 'huge.jpg',
        buffer: oversized,
        actor: validActor,
      })
    ).toThrow(/melebihi batas maksimal/);

    // 8. Path traversal in storage keys rejected on direct provider calls
    expect(() => assertSafeStorageKey('../../secret.jpg')).toThrow(UploadValidationError);
    await expect(provider.getObject('orders/../secret.jpg')).rejects.toThrow(
      UploadValidationError
    );
  });

  it('cleans up orphaned binary files not referenced by active order_media rows and fails closed when GCS is unconfigured', async () => {
    const db = getDb();
    runCheckedMigrations(db, buildPhase3SqliteMigrations());
    upsertTechnicianTx({
      name: 'Teknisi Media 2',
      phone: '081244440002',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    const order = createPublicOrderTx(
      {
        customerName: 'Orphan Check',
        customerPhone: '081277778888',
        address: 'Jl. Orphan 1',
        area: 'Tangerang',
        date: addDaysToDateISO(getJakartaTodayISO(), 2),
        time: '11:00',
        categoryId: 'cuci_toren',
      },
      'public_portal'
    );

    const provider = new LocalStorageProvider(mediaRoot);
    const active = await storeValidatedOrderMedia({
      db,
      provider,
      upload: {
        orderId: order.id,
        bucket: 'before',
        mimeType: 'image/jpeg',
        originalFilename: 'keep.jpg',
        buffer: VALID_JPEG,
        actor: { actorType: 'admin', actorId: 'admin_main' },
      },
    });

    // Write an orphaned file that has no matching active order_media row
    const orphanKey = `orders/${order.id}/before/00000000-0000-4000-8000-000000000099.jpg`;
    await provider.putObject({
      storageKey: orphanKey,
      buffer: VALID_JPEG,
      mimeType: 'image/jpeg',
    });

    const cleanupRes = await cleanupOrphanedMediaFiles({ db, provider });
    expect(cleanupRes.deletedKeys).toEqual([orphanKey]);
    expect(await provider.exists(orphanKey)).toBe(false);
    expect(await provider.exists(active.storageKey)).toBe(true);

    // GCS provider without real credentials/bucket fails closed cleanly (BLOCKED)
    const gcs = new GoogleCloudStorageProvider({ bucketName: '', credentialsJson: '' });
    await expect(
      gcs.putObject({
        storageKey: active.storageKey,
        buffer: VALID_JPEG,
        mimeType: 'image/jpeg',
      })
    ).rejects.toThrow(CloudStorageUnconfiguredError);

    // Sanity check temp directory path didn't leak outside os.tmpdir()
    expect(mediaRoot.startsWith(os.tmpdir())).toBe(true);
  });
});
