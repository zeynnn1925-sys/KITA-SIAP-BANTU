import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { ensureTechTokenForOrder } from '../../server/auth.ts';
import { getDb } from '../../server/db/database.ts';
import { upsertOrderTx, upsertTechnicianTx } from '../../server/db/repository.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('SEC-01 Integration: X-Forwarded-For spoofing cannot bypass rate limits', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'test-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'PasscodeRahasia123!';
    process.env.KSB_WEBHOOK_SECRET = 'webhook-secret-testing-12345';
    process.env.BETTER_AUTH_SECRET = 'test-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('locks out /api/admin/auth/login after 5 failures even with rotating X-Forwarded-For when trustProxy=false', async () => {
    const app = createApp({ isProd: false, trustProxy: false });

    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post('/api/admin/auth/login')
        .set('X-Forwarded-For', `198.51.100.${i}`)
        .send({ passcode: `salah-${i}` });
      expect(res.status).toBe(401);
    }

    const blocked = await request(app)
      .post('/api/admin/auth/login')
      .set('X-Forwarded-For', '203.0.113.99')
      .send({ passcode: 'PasscodeRahasia123!' });
    expect(blocked.status).toBe(429);
  });

  it('locks out /api/admin/auth/login when behind a single trusted proxy (trustProxy=1) despite rotating leftmost spoofed XFF', async () => {
    const app = createApp({ isProd: false, trustProxy: 1 });

    // Reverse proxy appends real client IP on the right; attacker spoofs leftmost entries
    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post('/api/admin/auth/login')
        .set('X-Forwarded-For', `10.1.1.${i}, 192.0.2.${i}, 203.0.113.42`)
        .send({ passcode: `salah-${i}` });
      expect(res.status).toBe(401);
    }

    const blocked = await request(app)
      .post('/api/admin/auth/login')
      .set('X-Forwarded-For', '172.16.9.9, 203.0.113.42')
      .send({ passcode: 'PasscodeRahasia123!' });
    expect(blocked.status).toBe(429);

    // Different real client IP on the right is unaffected
    const otherClient = await request(app)
      .post('/api/admin/auth/login')
      .set('X-Forwarded-For', '172.16.9.9, 203.0.113.88')
      .send({ passcode: 'PasscodeRahasia123!' });
    expect(otherClient.status).toBe(200);
  });

  it('prevents XFF spoofing bypass on /api/admin/auth/setup, /api/public/track, /api/public/orders, /api/webhooks/leads, and /api/tech/task', async () => {
    delete process.env.KSB_ADMIN_PASSCODE;
    process.env.KSB_ADMIN_BOOTSTRAP_TOKEN = 'bootstrap-secret-token-999999';
    const app = createApp({ isProd: true, trustProxy: false });
    const todayWib = getJakartaTodayISO();
    const futureDate1 = addDaysToDateISO(todayWib, 2);
    const futureDate2 = addDaysToDateISO(todayWib, 3);
    const slotTimes = ['08:00', '09:00', '10:00', '11:00', '13:00'];

    // Seed 2 active technicians so BUG-04 atomic slot capacity accommodates public order rate-limit testing
    const tech = upsertTechnicianTx({
      name: 'Teknisi Satu',
      phone: '081211112222',
      specialtyCategoryIds: ['cuci_toren'],
    });
    upsertTechnicianTx({
      name: 'Teknisi Dua',
      phone: '081211113333',
      specialtyCategoryIds: ['cuci_toren'],
    });

    // 1. Setup endpoint lockout with rotating spoofed XFF
    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post('/api/admin/auth/setup')
        .set('X-Forwarded-For', `198.51.100.${i}`)
        .send({ passcode: 'AdminPass123!', bootstrapToken: `wrong-${i}` });
      expect(res.status).toBe(403);
    }
    const setupBlocked = await request(app)
      .post('/api/admin/auth/setup')
      .set('X-Forwarded-For', '198.51.100.250')
      .send({
        passcode: 'AdminPass123!',
        bootstrapToken: 'bootstrap-secret-token-999999',
      });
    expect(setupBlocked.status).toBe(429);

    // 2. Public track rate limit (5/min)
    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post('/api/public/track')
        .set('X-Forwarded-For', `192.0.2.${i}`)
        .send({ trackingCode: 'TRK-NOTFOUND', phoneLast4: '1234' });
      expect(res.status).toBe(404);
    }
    const trackBlocked = await request(app)
      .post('/api/public/track')
      .set('X-Forwarded-For', '192.0.2.200')
      .send({ trackingCode: 'TRK-NOTFOUND', phoneLast4: '1234' });
    expect(trackBlocked.status).toBe(429);

    // 3. Public orders rate limit (10/min) across valid non-conflicting slots
    for (let i = 1; i <= 10; i++) {
      const dateChoice = i <= 5 ? futureDate1 : futureDate2;
      const timeChoice = slotTimes[(i - 1) % slotTimes.length];
      const res = await request(app)
        .post('/api/public/orders')
        .set('X-Forwarded-For', `198.18.0.${i}`)
        .send({
          customerName: `Pelanggan ${i}`,
          customerPhone: `0812345600${String(i).padStart(2, '0')}`,
          categoryId: 'cuci_toren',
          date: dateChoice,
          time: timeChoice,
        });
      expect(res.status).toBe(201);
    }
    const orderBlocked = await request(app)
      .post('/api/public/orders')
      .set('X-Forwarded-For', '198.18.0.250')
      .send({
        customerName: 'Pelanggan 11',
        customerPhone: '081234560099',
        categoryId: 'cuci_toren',
        date: futureDate2,
        time: '14:00',
      });
    expect(orderBlocked.status).toBe(429);

    // 4. Webhook rate limit (30/min)
    for (let i = 1; i <= 30; i++) {
      const res = await request(app)
        .post('/api/webhooks/leads')
        .set('X-Forwarded-For', `203.0.114.${i}`)
        .set('x-ksb-webhook-secret', 'webhook-secret-testing-12345')
        .send({
          nama: `Lead ${i}`,
          wa: `0813999900${String(i).padStart(2, '0')}`,
          jasa: 'cuci_toren',
        });
      expect(res.status).toBe(201);
    }
    const webhookBlocked = await request(app)
      .post('/api/webhooks/leads')
      .set('X-Forwarded-For', '203.0.114.250')
      .set('x-ksb-webhook-secret', 'webhook-secret-testing-12345')
      .send({
        nama: 'Lead 31',
        wa: '081399990099',
        jasa: 'cuci_toren',
      });
    expect(webhookBlocked.status).toBe(429);

    // 5. Technician task mutation rate limit (40/min)
    const orderRow = getDb()
      .prepare('SELECT id FROM service_orders LIMIT 1')
      .get() as { id: string };
    upsertOrderTx({
      id: orderRow.id,
      date: futureDate1,
      time: '09:00',
      customerName: 'Pelanggan Tech',
      customerPhone: '081234560001',
      address: 'Jl. Mawar 1',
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
      notes: 'Tes',
    });
    const techToken = ensureTechTokenForOrder(orderRow.id, tech.id);

    for (let i = 1; i <= 40; i++) {
      const res = await request(app)
        .post('/api/tech/task')
        .set('X-Forwarded-For', `192.0.2.${i}`)
        .set('Authorization', `Bearer ${techToken}`)
        .send({ status: 'Dikerjakan', fieldReportNotes: `Note ${i}` });
      expect(res.status).toBe(200);
    }
    const techBlocked = await request(app)
      .post('/api/tech/task')
      .set('X-Forwarded-For', '192.0.2.250')
      .set('Authorization', `Bearer ${techToken}`)
      .send({ status: 'Dikerjakan', fieldReportNotes: 'Note 41' });
    expect(techBlocked.status).toBe(429);
  });
});
