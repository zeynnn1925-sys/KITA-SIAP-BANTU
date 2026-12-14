import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { ensureTechTokenForOrder } from '../../server/auth.ts';
import { getDb } from '../../server/db/database.ts';
import {
  updateOrderPaymentTx,
  updateOrderStatusTx,
  upsertOrderTx,
  upsertTechnicianTx,
} from '../../server/db/repository.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 2B Integration: Booking Validation, Atomic Capacity, Idempotency & State Machine (SEC-05, BUG-03, BUG-04, BUG-06)', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'AdminPasscode#2026';
    process.env.KSB_WEBHOOK_SECRET = 'webhook-secret-testing-12345';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('strips isTest from public/webhook channels, honors isTest for admin, and enforces channel-scoped idempotency conflict (409 vs 200 duplicate)', async () => {
    const app = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(app);
    await admin
      .post('/api/admin/auth/login')
      .send({ passcode: 'AdminPasscode#2026' });

    const todayWib = getJakartaTodayISO();
    const futureDate = addDaysToDateISO(todayWib, 3);

    upsertTechnicianTx({
      name: 'Teknisi Idem',
      phone: '081277770001',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    // Public order cannot inject isTest=true, pricing, or status='Selesai'
    const pubRes = await request(app)
      .post('/api/public/orders')
      .send({
        customerName: 'Budi Publik',
        customerPhone: '081288881111',
        categoryId: 'cuci_toren',
        date: futureDate,
        time: '09:00',
        idempotencyKey: 'shared-key-001',
        isTest: true,
        status: 'Selesai',
        totalPrice: 1,
      });
    expect(pubRes.status).toBe(201);
    expect(pubRes.body.order.status).toBe('Baru Masuk');
    expect(pubRes.body.order.totalPrice).toBeGreaterThan(10000);

    const dbPubOrder = getDb()
      .prepare('SELECT is_test, idempotency_key FROM service_orders WHERE tracking_code = ?')
      .get(pubRes.body.trackingCode) as { is_test: number; idempotency_key: string };
    expect(dbPubOrder.is_test).toBe(0);
    expect(dbPubOrder.idempotency_key).toBe('public_portal:shared-key-001');

    // Same key on webhook channel uses webhook namespace (no cross-channel collision)
    const hook1 = await request(app)
      .post('/api/webhooks/leads')
      .set('x-ksb-webhook-secret', 'webhook-secret-testing-12345')
      .send({
        nama: 'Budi Webhook',
        wa: '081288882222',
        jasa: 'cuci_toren',
        tanggal: futureDate,
        jam: '10:00',
        idempotencyKey: 'shared-key-001',
        isTest: true,
      });
    expect(hook1.status).toBe(201);
    expect(hook1.body.duplicate).toBe(false);

    // Replay same webhook payload -> 200 duplicate: true with identical trackingCode
    const hookReplay = await request(app)
      .post('/api/webhooks/leads')
      .set('x-ksb-webhook-secret', 'webhook-secret-testing-12345')
      .send({
        nama: 'Budi Webhook',
        wa: '081288882222',
        jasa: 'cuci_toren',
        tanggal: futureDate,
        jam: '10:00',
        idempotencyKey: 'shared-key-001',
      });
    expect(hookReplay.status).toBe(200);
    expect(hookReplay.body.duplicate).toBe(true);
    expect(hookReplay.body.trackingCode).toBe(hook1.body.trackingCode);

    // Same idempotencyKey + DIFFERENT phone -> 409 conflict
    const hookConflict = await request(app)
      .post('/api/webhooks/leads')
      .set('x-ksb-webhook-secret', 'webhook-secret-testing-12345')
      .send({
        nama: 'Orang Lain',
        wa: '081288889999',
        jasa: 'cuci_toren',
        tanggal: futureDate,
        jam: '10:00',
        idempotencyKey: 'shared-key-001',
      });
    expect(hookConflict.status).toBe(409);

    // Admin simulated test webhook DOES mark isTest=true
    const adminSim = await admin
      .post('/api/admin/integrations/test-webhook')
      .set('X-Requested-With', 'KSB-CRM')
      .send({ customerName: 'Simulasi Admin' });
    expect(adminSim.status).toBe(201);
    expect(adminSim.body.order.isTest).toBe(true);
  });

  it('rejects past dates, invalid dates/slots, zero-tech schedules, and prevents concurrent public booking over-allocation (BUG-04)', async () => {
    const app = createApp({ isProd: true, trustProxy: false });
    const todayWib = getJakartaTodayISO();
    const pastDate = addDaysToDateISO(todayWib, -1);
    const farFutureDate = addDaysToDateISO(todayWib, 190);
    const validFutureDate = addDaysToDateISO(todayWib, 4);

    // 0 active technicians initially -> public availability reports 'penuh' with 0 available
    const availNoTech = await request(app).get(`/api/public/availability?date=${validFutureDate}`);
    expect(availNoTech.status).toBe(200);
    expect(availNoTech.body.activeTechniciansCount).toBe(0);
    expect(availNoTech.body.slots.every((s: { status: string }) => s.status === 'penuh')).toBe(true);

    // Booking with 0 active technicians -> 409
    const bookNoTech = await request(app).post('/api/public/orders').send({
      customerName: 'Tanpa Teknisi',
      customerPhone: '081277771111',
      categoryId: 'cuci_toren',
      date: validFutureDate,
      time: '09:00',
    });
    expect(bookNoTech.status).toBe(409);

    // Seed 1 active technician
    upsertTechnicianTx({
      name: 'Teknisi Tunggal',
      phone: '081277772222',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    // Past date rejected (400)
    const pastRes = await request(app).post('/api/public/orders').send({
      customerName: 'Telat',
      customerPhone: '081277773333',
      categoryId: 'cuci_toren',
      date: pastDate,
      time: '09:00',
    });
    expect(pastRes.status).toBe(400);

    // Beyond 180-day horizon rejected (400)
    const farRes = await request(app).post('/api/public/orders').send({
      customerName: 'Terlalu Jauh',
      customerPhone: '081277774444',
      categoryId: 'cuci_toren',
      date: farFutureDate,
      time: '09:00',
    });
    expect(farRes.status).toBe(400);

    // Invalid calendar date (Feb 31) rejected (400)
    const invalidCal = await request(app).post('/api/public/orders').send({
      customerName: 'Tanggal Aneh',
      customerPhone: '081277775555',
      categoryId: 'cuci_toren',
      date: '2027-02-31',
      time: '09:00',
    });
    expect(invalidCal.status).toBe(400);

    // Non-standard slot hour (e.g., 23:00) rejected on public portal (400)
    const badSlot = await request(app).post('/api/public/orders').send({
      customerName: 'Jam Tengah Malam',
      customerPhone: '081277776666',
      categoryId: 'cuci_toren',
      date: validFutureDate,
      time: '23:00',
    });
    expect(badSlot.status).toBe(400);

    // Simulate 3 concurrent requests competing for 1 slot (1 active technician)
    const concurrent = await Promise.all([
      request(app).post('/api/public/orders').send({
        customerName: 'Saingan Satu',
        customerPhone: '081200001001',
        categoryId: 'cuci_toren',
        date: validFutureDate,
        time: '10:00',
      }),
      request(app).post('/api/public/orders').send({
        customerName: 'Saingan Dua',
        customerPhone: '081200001002',
        categoryId: 'cuci_toren',
        date: validFutureDate,
        time: '10:00',
      }),
      request(app).post('/api/public/orders').send({
        customerName: 'Saingan Tiga',
        customerPhone: '081200001003',
        categoryId: 'cuci_toren',
        date: validFutureDate,
        time: '10:00',
      }),
    ]);

    const statuses = concurrent.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409]);
  });

  it('enforces order status state machine, payment consistency rules, tech portal transition locks, and sheets mirror test guard (BUG-03, BUG-06)', async () => {
    const app = createApp({ isProd: true, trustProxy: false });
    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 2);

    const tech = upsertTechnicianTx({
      name: 'Teknisi State',
      phone: '081266661111',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    const order = upsertOrderTx({
      date: futureDate,
      time: '08:00',
      customerName: 'Pelanggan State',
      customerPhone: '081266662222',
      address: 'Jl. Merdeka 1',
      area: 'Jakarta Pusat',
      leadSource: 'WhatsApp',
      status: 'Baru Masuk',
      categoryId: 'cuci_toren',
      specId: 'cuci_toren_spec_1',
      specLabel: 'Toren <= 1000L',
      conditionId: 'cuci_toren_cond_1',
      conditionLabel: 'Normal',
      technicianId: tech.id,
      basePrice: 150000,
      conditionCost: 0,
      discount: 0,
      paymentStatus: 'Belum Bayar',
      paymentMethod: 'Transfer Bank',
      paidAmount: 0,
      notes: 'Tes state machine',
    });

    // Baru Masuk -> Selesai directly is disallowed (409)
    expect(() => updateOrderStatusTx(order.id, 'Selesai')).toThrow(/Transisi status/);

    // Baru Masuk -> Dijadwalkan -> Dikerjakan allowed
    updateOrderStatusTx(order.id, 'Dijadwalkan');
    const token = ensureTechTokenForOrder(order.id, tech.id);

    const techWorkRes = await request(app)
      .post('/api/tech/task')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Dikerjakan', fieldReportNotes: 'Mulai kerja' });
    expect(techWorkRes.status).toBe(200);

    // Tech update on non-test order MUST enqueue into sheets_sync_queue (BUG-06)
    const techQueueItems = getDb()
      .prepare("SELECT COUNT(*) AS cnt FROM sheets_sync_queue WHERE order_id = ?")
      .get(order.id) as { cnt: number };
    expect(techQueueItems.cnt).toBeGreaterThanOrEqual(1);

    // Tech portal cannot regress Dikerjakan -> Dijadwalkan (409)
    const techRegress = await request(app)
      .post('/api/tech/task')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Dijadwalkan', fieldReportNotes: 'Mundur' });
    expect(techRegress.status).toBe(409);

    // Admin sets payment DP then tries cancelling via status endpoint -> rejected while paidAmount > 0
    updateOrderPaymentTx(order.id, 'DP', 'QRIS', 50000);
    expect(() => updateOrderStatusTx(order.id, 'Dibatalkan')).toThrow(/pembayaran/);

    // Clear payment back to Belum Bayar, then cancel via status
    updateOrderPaymentTx(order.id, 'Belum Bayar', 'Transfer Bank', 0);
    updateOrderStatusTx(order.id, 'Dibatalkan');

    // Dibatalkan is terminal (cannot transition to Selesai or accept payment)
    expect(() => updateOrderStatusTx(order.id, 'Selesai')).toThrow(/Transisi status/);
    expect(() => updateOrderPaymentTx(order.id, 'Lunas', 'QRIS', 150000)).toThrow(
      /dibatalkan/i
    );

    // Tech cannot update cancelled order (409)
    const techCancelled = await request(app)
      .post('/api/tech/task')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Selesai', fieldReportNotes: 'Coba tutup' });
    expect(techCancelled.status).toBe(409);

    // Test order update by technician must NOT enqueue Sheets mirror sync (BUG-06)
    const testOrder = upsertOrderTx({
      date: futureDate,
      time: '11:00',
      customerName: 'Order Simulasi',
      customerPhone: '081266669999',
      address: 'Jl. Uji 2',
      area: 'Jakarta Barat',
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
      notes: 'Simulasi',
      isTest: true,
    });
    const testToken = ensureTechTokenForOrder(testOrder.id, tech.id);
    const techTestRes = await request(app)
      .post('/api/tech/task')
      .set('Authorization', `Bearer ${testToken}`)
      .send({ status: 'Dikerjakan', fieldReportNotes: 'Uji' });
    expect(techTestRes.status).toBe(200);

    const testQueueCount = (
      getDb()
        .prepare('SELECT COUNT(*) AS cnt FROM sheets_sync_queue WHERE order_id = ?')
        .get(testOrder.id) as { cnt: number }
    ).cnt;
    expect(testQueueCount).toBe(0);
  });
});
