import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { buildBackupPayload } from '../../server/db/backup.ts';
import { getDb } from '../../server/db/database.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('SEC-03 & DB-02 Integration: Technician Token Revocation, No GET Auto-Minting & Backup Scrubbing', () => {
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

  it('keeps revoked technician tokens unusable across concurrent admin sessions and GET endpoints', async () => {
    const app = createApp({ isProd: true, trustProxy: false });

    // Open two independent admin sessions
    const adminA = request.agent(app);
    const adminB = request.agent(app);

    expect(
      (await adminA.post('/api/admin/auth/login').send({ passcode: 'AdminPasscode#2026' }))
        .status
    ).toBe(200);
    expect(
      (await adminB.post('/api/admin/auth/login').send({ passcode: 'AdminPasscode#2026' }))
        .status
    ).toBe(200);

    // Create technician and assigned order via Admin A
    const techRes = await adminA
      .post('/api/admin/technicians')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        name: 'Andi Teknisi',
        phone: '081234567801',
        specialtyCategoryIds: ['cuci_toren'],
        isActive: true,
      });
    expect(techRes.status).toBe(200);
    const techId = techRes.body.technician.id as string;

    const orderRes = await adminA
      .post('/api/admin/orders')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        date: addDaysToDateISO(getJakartaTodayISO(), 2),
        time: '10:00',
        customerName: 'Siti Pelanggan',
        customerPhone: '081299998888',
        address: 'Jl. Melati No. 5',
        area: 'Jakarta Selatan',
        leadSource: 'WhatsApp',
        status: 'Dijadwalkan',
        categoryId: 'cuci_toren',
        specId: 'cuci_toren_spec_1',
        specLabel: 'Toren <= 1000L',
        conditionId: 'cuci_toren_cond_1',
        conditionLabel: 'Normal',
        technicianId: techId,
        basePrice: 150000,
        conditionCost: 0,
        discount: 0,
        notes: 'Mohon tepat waktu',
      });
    expect(orderRes.status).toBe(200);
    const orderId = orderRes.body.order.id as string;
    const initialToken = orderRes.body.order.techPortalToken as string;
    expect(initialToken).toBeTruthy();

    // Token works via Authorization Bearer header
    const techTaskOk = await request(app)
      .get('/api/tech/task')
      .set('Authorization', `Bearer ${initialToken}`);
    expect(techTaskOk.status).toBe(200);
    expect(techTaskOk.body.task.orderId).toBe(orderId);
    expect(techTaskOk.body.task).not.toHaveProperty('totalPrice');

    // Insecure ?token=... query parameter MUST be rejected (400)
    const queryTokenRejected = await request(app).get(
      `/api/tech/task?token=${encodeURIComponent(initialToken)}`
    );
    expect(queryTokenRejected.status).toBe(400);

    // Backup export must NEVER contain plaintext technician tokens even while active
    const exportRes = await adminA.get('/api/admin/backup/export');
    expect(exportRes.status).toBe(200);
    const exportedJson = JSON.parse(exportRes.text);
    const exportedOrder = exportedJson.orders.find((o: { id: string }) => o.id === orderId);
    expect(exportedOrder).toBeDefined();
    expect(exportedOrder.techPortalToken).toBeUndefined();
    expect(JSON.stringify(buildBackupPayload())).not.toContain(initialToken);

    // Admin A revokes the technician token
    const revokeRes = await adminA
      .post(`/api/admin/orders/${orderId}/revoke-tech-token`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({});
    expect(revokeRes.status).toBe(200);

    // Admin B calls GET /api/admin/bootstrap and GET /api/admin/orders
    const bootstrapB = await adminB.get('/api/admin/bootstrap');
    expect(bootstrapB.status).toBe(200);
    const ordersResB = await adminB.get('/api/admin/orders');
    expect(ordersResB.status).toBe(200);

    const orderFromBootstrap = bootstrapB.body.orders.find(
      (o: { id: string }) => o.id === orderId
    );
    const orderFromList = ordersResB.body.orders.find(
      (o: { id: string }) => o.id === orderId
    );
    expect(orderFromBootstrap.techPortalToken).toBeUndefined();
    expect(orderFromList.techPortalToken).toBeUndefined();

    // Verify directly in SQLite that ZERO active tokens exist for this order
    const activeTokenCount = (
      getDb()
        .prepare(
          'SELECT COUNT(*) AS cnt FROM technician_tokens WHERE order_id = ? AND revoked_at IS NULL'
        )
        .get(orderId) as { cnt: number }
    ).cnt;
    expect(activeTokenCount).toBe(0);

    // Editing order details without changing technician must also NOT silently un-revoke token
    const editOrderRes = await adminB
      .post('/api/admin/orders')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        ...orderFromList,
        notes: 'Catatan diupdate tanpa ganti teknisi',
      });
    expect(editOrderRes.status).toBe(200);
    expect(editOrderRes.body.order.techPortalToken).toBeUndefined();

    // Revoked token remains completely unusable
    const revokedRead = await request(app)
      .get('/api/tech/task')
      .set('Authorization', `Bearer ${initialToken}`);
    expect(revokedRead.status).toBe(401);

    const revokedWrite = await request(app)
      .post('/api/tech/task')
      .set('Authorization', `Bearer ${initialToken}`)
      .send({ status: 'Dikerjakan', fieldReportNotes: 'Harus gagal' });
    expect(revokedWrite.status).toBe(401);

    // Explicit authorized rotation issues a brand-new working token (while old remains dead)
    const rotateRes = await adminA
      .post(`/api/admin/orders/${orderId}/rotate-tech-token`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({});
    expect(rotateRes.status).toBe(200);
    const rotatedToken = rotateRes.body.techPortalToken as string;
    expect(rotatedToken).toBeTruthy();
    expect(rotatedToken).not.toBe(initialToken);

    const rotatedWorks = await request(app)
      .get('/api/tech/task')
      .set('Authorization', `Bearer ${rotatedToken}`);
    expect(rotatedWorks.status).toBe(200);

    const oldStillDead = await request(app)
      .get('/api/tech/task')
      .set('Authorization', `Bearer ${initialToken}`);
    expect(oldStillDead.status).toBe(401);
  });
});
