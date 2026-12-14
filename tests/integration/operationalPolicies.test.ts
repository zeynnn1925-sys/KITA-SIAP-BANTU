import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { getDb } from '../../server/db/database.ts';
import {
  getJakartaWeekday,
  updateOrderPaymentTx,
  upsertOrderTx,
  upsertTechnicianTx,
} from '../../server/db/repository.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Operational Governance & Owner Policies Integration (12 Owner Decisions)', () => {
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

  it('rejects unauthenticated access to /api/admin/settings and exposes safe operational defaults when authenticated', async () => {
    const app = createApp({ isProd: true, trustProxy: false });

    const unauthGet = await request(app).get('/api/admin/settings');
    expect(unauthGet.status).toBe(401);

    const unauthPut = await request(app)
      .put('/api/admin/settings')
      .set('X-Requested-With', 'KSB-CRM')
      .send({ bookingMaxDaysAhead: 60 });
    expect(unauthPut.status).toBe(401);

    const admin = request.agent(app);
    await admin
      .post('/api/admin/auth/login')
      .send({ passcode: 'AdminPasscode#2026' });

    const getRes = await admin.get('/api/admin/settings');
    expect(getRes.status).toBe(200);
    expect(getRes.body.settings).toMatchObject({
      bookingMaxDaysAhead: 90,
      closedWeekdays: [],
      holidayDatesISO: [],
      maxOrdersPerTechPerDay: 4,
      enforceTechSpecialtyFilter: true,
      dpCancellationPolicy: 'refund_or_forfeit',
      lunasSurveyDeductionIdr: 0,
      requireRefundReference: true,
      invoiceFormat: 'KSB-YYMMDD-XXX',
      auditRetentionDays: 730,
      backupRetentionDays: 30,
      preRestoreRetentionDays: 7,
      mediaRetentionDays: 365,
    });

    const readinessRes = await admin.get('/api/admin/backup/readiness');
    expect(readinessRes.status).toBe(200);
    expect(readinessRes.body.readiness.retentionDays).toBe(30);
    expect(readinessRes.body.readiness.preRestoreRetentionDays).toBe(7);
  });

  it('enforces configurable booking horizon, closed weekdays, and holiday dates on availability and order creation', async () => {
    const app = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(app);
    await admin
      .post('/api/admin/auth/login')
      .send({ passcode: 'AdminPasscode#2026' });

    upsertTechnicianTx({
      name: 'Teknisi Horizon',
      phone: '081211110001',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    const todayWib = getJakartaTodayISO();
    const dayPlus95 = addDaysToDateISO(todayWib, 95);
    const dayPlus20 = addDaysToDateISO(todayWib, 20);
    const closedTargetDate = addDaysToDateISO(todayWib, 5);
    const holidayTargetDate = addDaysToDateISO(todayWib, 6);
    const openTargetDate = addDaysToDateISO(todayWib, 4);
    const closedWeekday = getJakartaWeekday(closedTargetDate);

    // Default 90-day horizon blocks +95 days
    const res95 = await request(app).post('/api/public/orders').send({
      customerName: 'Pelanggan Jauh',
      customerPhone: '081299990001',
      categoryId: 'cuci_toren',
      date: dayPlus95,
      time: '09:00',
    });
    expect(res95.status).toBe(400);

    // Admin tightens horizon to 14 days and configures closed weekday + holiday
    const updateRes = await admin
      .put('/api/admin/settings')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        bookingMaxDaysAhead: 14,
        closedWeekdays: [closedWeekday],
        holidayDatesISO: [holidayTargetDate],
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.settings.bookingMaxDaysAhead).toBe(14);
    expect(updateRes.body.settings.closedWeekdays).toEqual([closedWeekday]);
    expect(updateRes.body.settings.holidayDatesISO).toEqual([holidayTargetDate]);

    // +20 days is now blocked by 14-day horizon
    const res20 = await request(app).post('/api/public/orders').send({
      customerName: 'Pelanggan 20 Hari',
      customerPhone: '081299990002',
      categoryId: 'cuci_toren',
      date: dayPlus20,
      time: '09:00',
    });
    expect(res20.status).toBe(400);

    // Availability reports closed weekday
    const availClosed = await request(app).get(
      `/api/public/availability?date=${closedTargetDate}&categoryId=cuci_toren`
    );
    expect(availClosed.status).toBe(200);
    expect(availClosed.body.isClosedDay).toBe(true);
    expect(availClosed.body.slots.every((s: { status: string }) => s.status === 'penuh')).toBe(true);

    // Booking on closed weekday or holiday rejected (400)
    const bookClosed = await request(app).post('/api/public/orders').send({
      customerName: 'Pelanggan Tutup',
      customerPhone: '081299990003',
      categoryId: 'cuci_toren',
      date: closedTargetDate,
      time: '09:00',
    });
    expect(bookClosed.status).toBe(400);

    const bookHoliday = await request(app).post('/api/public/orders').send({
      customerName: 'Pelanggan Libur',
      customerPhone: '081299990004',
      categoryId: 'cuci_toren',
      date: holidayTargetDate,
      time: '10:00',
    });
    expect(bookHoliday.status).toBe(400);

    // Open weekday within horizon succeeds (if different weekday than closedTargetDate)
    if (getJakartaWeekday(openTargetDate) !== closedWeekday) {
      const bookOpen = await request(app).post('/api/public/orders').send({
        customerName: 'Pelanggan Buka',
        customerPhone: '081299990005',
        categoryId: 'cuci_toren',
        date: openTargetDate,
        time: '11:00',
      });
      expect(bookOpen.status).toBe(201);
    }
  });

  it('enforces technician specialty filter and daily per-technician order cap', async () => {
    const app = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(app);
    await admin
      .post('/api/admin/auth/login')
      .send({ passcode: 'AdminPasscode#2026' });

    const targetDate = addDaysToDateISO(getJakartaTodayISO(), 3);

    upsertTechnicianTx({
      name: 'Teknisi Khusus Toren',
      phone: '081211110002',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    await admin
      .put('/api/admin/settings')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        maxOrdersPerTechPerDay: 2,
        enforceTechSpecialtyFilter: true,
      });

    // Home cleaning has 0 eligible specialists -> availability shows 0 techs, order returns 409
    const availWrongSpec = await request(app).get(
      `/api/public/availability?date=${targetDate}&categoryId=home_cleaning`
    );
    expect(availWrongSpec.status).toBe(200);
    expect(availWrongSpec.body.activeTechniciansCount).toBe(0);
    expect(availWrongSpec.body.slots.every((s: { status: string }) => s.status === 'penuh')).toBe(true);

    const bookWrongSpec = await request(app).post('/api/public/orders').send({
      customerName: 'Salah Spesialisasi',
      customerPhone: '081288880001',
      categoryId: 'home_cleaning',
      date: targetDate,
      time: '08:00',
    });
    expect(bookWrongSpec.status).toBe(409);

    // Two cuci_toren orders on different hours succeed (cap = 2/day)
    const ord1 = await request(app).post('/api/public/orders').send({
      customerName: 'Order Satu',
      customerPhone: '081288880002',
      categoryId: 'cuci_toren',
      date: targetDate,
      time: '08:00',
    });
    expect(ord1.status).toBe(201);

    const ord2 = await request(app).post('/api/public/orders').send({
      customerName: 'Order Dua',
      customerPhone: '081288880003',
      categoryId: 'cuci_toren',
      date: targetDate,
      time: '09:00',
    });
    expect(ord2.status).toBe(201);

    // Remaining slots at 10:00 are now full because daily cap (2) is reached
    const availFullDay = await request(app).get(
      `/api/public/availability?date=${targetDate}&categoryId=cuci_toren`
    );
    expect(availFullDay.status).toBe(200);
    expect(availFullDay.body.slots.every((s: { status: string }) => s.status === 'penuh')).toBe(true);

    const ord3 = await request(app).post('/api/public/orders').send({
      customerName: 'Order Ketiga Over Cap',
      customerPhone: '081288880004',
      categoryId: 'cuci_toren',
      date: targetDate,
      time: '10:00',
    });
    expect(ord3.status).toBe(409);

    // Turning off specialty filter lets global pool accept home_cleaning once cap is raised
    await admin
      .put('/api/admin/settings')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        maxOrdersPerTechPerDay: 5,
        enforceTechSpecialtyFilter: false,
      });

    const bookGlobalFallback = await request(app).post('/api/public/orders').send({
      customerName: 'Global Fallback',
      customerPhone: '081288880005',
      categoryId: 'home_cleaning',
      date: targetDate,
      time: '11:00',
    });
    expect(bookGlobalFallback.status).toBe(201);
  });

  it('supports configurable invoice format, backup retention readiness, and DP/Lunas cancellation policy guidance', async () => {
    const app = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(app);
    await admin
      .post('/api/admin/auth/login')
      .send({ passcode: 'AdminPasscode#2026' });

    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 2);

    const settingsRes = await admin
      .put('/api/admin/settings')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        invoiceFormat: 'KSB-YYYYMMDD-XXXX',
        backupRetentionDays: 45,
        preRestoreRetentionDays: 10,
        dpCancellationPolicy: 'require_refund',
        lunasSurveyDeductionIdr: 50000,
      });
    expect(settingsRes.status).toBe(200);

    const readinessRes = await admin.get('/api/admin/backup/readiness');
    expect(readinessRes.status).toBe(200);
    expect(readinessRes.body.readiness.retentionDays).toBe(45);
    expect(readinessRes.body.readiness.preRestoreRetentionDays).toBe(10);

    const order = upsertOrderTx({
      date: futureDate,
      time: '09:00',
      customerName: 'Pelanggan Invoice 4 Digit',
      customerPhone: '081255551111',
      address: 'Jl. Kebijakan No. 12',
      area: 'Jakarta Selatan',
      leadSource: 'WhatsApp',
      status: 'Dijadwalkan',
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

    const compactYearDate = futureDate.replace(/-/g, '');
    expect(order.invoiceNumber).toBe(`KSB-${compactYearDate}-0001`);

    updateOrderPaymentTx(order.id, 'Lunas', 'Transfer Bank', 150000);
    const cancelRes = await admin
      .patch(`/api/admin/orders/${order.id}/status`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({ status: 'Dibatalkan' });
    expect(cancelRes.status).toBe(409);
    expect(cancelRes.body.error).toContain('50.000');
    expect(getDb().prepare('SELECT status FROM service_orders WHERE id = ?').get(order.id)).toEqual({
      status: 'Dijadwalkan',
    });
  });
});
