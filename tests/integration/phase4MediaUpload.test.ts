import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { getDb } from '../../server/db/database.ts';
import { bootstrapPhase4Schema } from '../../server/db/migrations/phase4SqliteMigrations.ts';
import { createPublicOrderTx, upsertOrderTx, upsertTechnicianTx } from '../../server/db/repository.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const VALID_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

describe('Phase 4 Batch 4: Real Multipart Binary Upload, MIME Spoofing Prevention & Tech Order Scoping', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'AdminMediaPass#2026';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
    bootstrapPhase4Schema(getDb());
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('handles multipart binary upload, prevents Base64 in service_orders, blocks spoofing & cross-order tech reads, serves binary with nosniff, and supports delete + orphan cleanup', async () => {
    const app = createApp({ isProd: true, trustProxy: false });
    const targetDate = addDaysToDateISO(getJakartaTodayISO(), 2);

    const tech = upsertTechnicianTx({
      name: 'Teknisi Media HTTP',
      phone: '081288889999',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    const orderA = createPublicOrderTx(
      {
        customerName: 'Customer Media A',
        customerPhone: '081211112222',
        address: 'Jl. Foto No. 1',
        area: 'Jakarta Selatan',
        date: targetDate,
        time: '09:00',
        categoryId: 'cuci_toren',
      },
      'public_portal'
    );

    const orderB = upsertOrderTx({
      date: targetDate,
      time: '13:00',
      customerName: 'Customer Media B',
      customerPhone: '081233334444',
      address: 'Jl. Foto No. 2',
      area: 'Jakarta Selatan',
      leadSource: 'WhatsApp',
      categoryId: 'cuci_toren',
      specId: 'cuci_toren_spec_1',
      specLabel: 'Toren <= 1000L',
      conditionId: 'cuci_toren_cond_1',
      conditionLabel: 'Normal',
      status: 'Dijadwalkan',
      basePrice: 150000,
      conditionCost: 0,
      discount: 0,
      notes: '',
      technicianId: tech.id,
    });

    const admin = request.agent(app);
    expect(
      (await admin.post('/api/admin/auth/login').send({ passcode: 'AdminMediaPass#2026' })).status
    ).toBe(200);

    // 1. Admin uploads real JPEG via multipart/form-data to orderA
    const adminUpload = await admin
      .post(`/api/admin/orders/${orderA.id}/media`)
      .set('X-Requested-With', 'KSB-CRM')
      .field('bucket', 'before')
      .attach('files', VALID_JPEG, { filename: 'sebelum.jpg', contentType: 'image/jpeg' });
    expect(adminUpload.status).toBe(201);
    expect(adminUpload.body.uploaded).toHaveLength(1);
    const mediaA = adminUpload.body.uploaded[0];
    expect(mediaA.storageProvider).toBe('local');
    expect(mediaA.mimeType).toBe('image/jpeg');

    const diskPathA = path.join(envHandle.tempDir, 'media', mediaA.storageKey);
    expect(fs.existsSync(diskPathA)).toBe(true);

    // Confirm Base64 is NOT written to legacy service_orders photo JSON columns
    const rawOrderRow = getDb()
      .prepare('SELECT before_photos_json, after_photos_json FROM service_orders WHERE id = ?')
      .get(orderA.id) as { before_photos_json: string; after_photos_json: string };
    expect(rawOrderRow.before_photos_json).toBe('[]');
    expect(rawOrderRow.after_photos_json).toBe('[]');

    // 2. Spoofed SVG disguised as image/jpeg is rejected (400)
    const svgSpoof = await admin
      .post(`/api/admin/orders/${orderA.id}/media`)
      .set('X-Requested-With', 'KSB-CRM')
      .field('bucket', 'before')
      .attach('files', Buffer.from('<svg onload="alert(1)"></svg>'), {
        filename: 'xss.jpg',
        contentType: 'image/jpeg',
      });
    expect(svgSpoof.status).toBe(400);
    expect(svgSpoof.body.error).toMatch(/Magic bytes/i);

    // 3. PNG bytes declared as image/jpeg rejected (400)
    const mimeSpoof = await admin
      .post(`/api/admin/orders/${orderA.id}/media`)
      .set('X-Requested-With', 'KSB-CRM')
      .field('bucket', 'before')
      .attach('files', VALID_PNG, {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      });
    expect(mimeSpoof.status).toBe(400);

    // 4. Fetch tech token for orderB via admin orders list, then test tech multipart upload + cross-order isolation
    const adminOrders = await admin.get('/api/admin/orders');
    const fetchedB = adminOrders.body.orders.find((o: { id: string }) => o.id === orderB.id);
    const techTokenB = fetchedB.techPortalToken as string;
    expect(techTokenB).toBeTruthy();

    // Tech B uploading to orderB succeeds (201)
    const techUploadB = await request(app)
      .post(`/api/tech/orders/${orderB.id}/media`)
      .set('Authorization', `Bearer ${techTokenB}`)
      .field('bucket', 'after')
      .attach('files', VALID_PNG, { filename: 'hasil_kerja.png', contentType: 'image/png' });
    expect(techUploadB.status).toBe(201);
    const mediaB = techUploadB.body.uploaded[0];

    // Tech B cannot upload to 'document' bucket (400)
    const techDocAttempt = await request(app)
      .post(`/api/tech/orders/${orderB.id}/media`)
      .set('Authorization', `Bearer ${techTokenB}`)
      .field('bucket', 'document')
      .attach('files', VALID_PNG, { filename: 'doc.png', contentType: 'image/png' });
    expect(techDocAttempt.status).toBe(400);

    // Cross-order isolation: Tech B cannot upload, list, or read binary for orderA (403)
    const crossUpload = await request(app)
      .post(`/api/tech/orders/${orderA.id}/media`)
      .set('Authorization', `Bearer ${techTokenB}`)
      .field('bucket', 'before')
      .attach('files', VALID_JPEG, { filename: 'cross.jpg', contentType: 'image/jpeg' });
    expect(crossUpload.status).toBe(403);

    const crossList = await request(app)
      .get(`/api/tech/orders/${orderA.id}/media`)
      .set('Authorization', `Bearer ${techTokenB}`);
    expect(crossList.status).toBe(403);

    const crossReadMedia = await request(app)
      .get(`/api/tech/media/${mediaA.id}`)
      .set('Authorization', `Bearer ${techTokenB}`);
    expect(crossReadMedia.status).toBe(403);

    // Authorized tech read returns exact binary bytes + nosniff
    const ownReadMedia = await request(app)
      .get(`/api/tech/media/${mediaB.id}`)
      .set('Authorization', `Bearer ${techTokenB}`);
    expect(ownReadMedia.status).toBe(200);
    expect(ownReadMedia.headers['x-content-type-options']).toBe('nosniff');
    expect(ownReadMedia.headers['content-type']).toMatch(/^image\/png/);
    expect(Buffer.compare(ownReadMedia.body, VALID_PNG)).toBe(0);

    // 5. Admin reads binary mediaA, then deletes mediaA -> subsequent GET returns 404
    const adminRead = await admin.get(`/api/admin/media/${mediaA.id}`);
    expect(adminRead.status).toBe(200);
    expect(adminRead.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.compare(adminRead.body, VALID_JPEG)).toBe(0);

    const adminDelete = await admin
      .delete(`/api/admin/media/${mediaA.id}`)
      .set('X-Requested-With', 'KSB-CRM');
    expect(adminDelete.status).toBe(200);
    expect(fs.existsSync(diskPathA)).toBe(false);

    const afterDeleteGet = await admin.get(`/api/admin/media/${mediaA.id}`);
    expect(afterDeleteGet.status).toBe(404);

    // 6. Orphan cleanup removes untracked disk binary while retaining active mediaB
    const orphanFilePath = path.join(
      envHandle.tempDir,
      'media',
      `orders/${orderB.id}/before/00000000-0000-4000-8000-000000000123.jpg`
    );
    fs.mkdirSync(path.dirname(orphanFilePath), { recursive: true });
    fs.writeFileSync(orphanFilePath, VALID_JPEG);

    const cleanupRes = await admin
      .post('/api/admin/media/cleanup-orphans')
      .set('X-Requested-With', 'KSB-CRM')
      .send({});
    expect(cleanupRes.status).toBe(200);
    expect(cleanupRes.body.deletedKeys).toHaveLength(1);
    expect(fs.existsSync(orphanFilePath)).toBe(false);
    expect(
      fs.existsSync(path.join(envHandle.tempDir, 'media', mediaB.storageKey))
    ).toBe(true);
  });
});
