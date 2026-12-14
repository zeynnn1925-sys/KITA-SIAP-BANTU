import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { getDb } from '../../server/db/database.ts';
import { bootstrapPhase4Schema } from '../../server/db/migrations/phase4SqliteMigrations.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 4 Batch 3: Multi-Operator RBAC, Least-Privilege Enforcement & Immediate Session Revocation', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'OwnerMasterPass#2026';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
    bootstrapPhase4Schema(getDb());
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('enforces per-role endpoints, strips hidden financial costs for non-finance roles, blocks privilege escalation, invalidates sessions immediately, and records RBAC audit events', async () => {
    const app = createApp({ isProd: true, trustProxy: false });
    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 3);

    // 1. Legacy single-passcode login still works as owner
    const ownerAgent = request.agent(app);
    const ownerLogin = await ownerAgent
      .post('/api/admin/auth/login')
      .send({ passcode: 'OwnerMasterPass#2026' });
    expect(ownerLogin.status).toBe(200);

    const statusRes = await ownerAgent.get('/api/admin/auth/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.authenticated).toBe(true);
    expect(statusRes.body.rbacEnabled).toBe(true);
    expect(statusRes.body.currentOperator).toEqual({
      userId: 'legacy-owner',
      username: 'owner',
      role: 'owner',
    });

    // 2. Owner creates all 5 operational/staff roles
    const createdIds: Record<string, string> = {};
    const accounts = [
      { username: 'admin_ops', displayName: 'Admin Utama', role: 'administrator', password: 'PassUser#2026' },
      { username: 'fin_staff', displayName: 'Staf Finance', role: 'finance', password: 'PassUser#2026' },
      { username: 'cs_desk', displayName: 'Customer Service', role: 'customer_service', password: 'PassUser#2026' },
      { username: 'ops_disp', displayName: 'Dispatcher Ops', role: 'operations', password: 'PassUser#2026' },
      { username: 'tech_budi', displayName: 'Teknisi Budi', role: 'technician', password: 'PassUser#2026' },
    ];
    for (const acc of accounts) {
      const res = await ownerAgent
        .post('/api/admin/operators')
        .set('X-Requested-With', 'KSB-CRM')
        .send(acc);
      expect(res.status).toBe(201);
      createdIds[acc.username] = res.body.operator.id;
    }

    // Also create a real owner operator account for OWNER_PROTECTED test
    const ownerOpRes = await ownerAgent
      .post('/api/admin/operators')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        username: 'owner_b',
        displayName: 'Co-Owner',
        role: 'owner',
        password: 'PassUser#2026',
      });
    expect(ownerOpRes.status).toBe(201);
    createdIds.owner_b = ownerOpRes.body.operator.id;

    // 3. Technician role cannot log into Admin dashboard
    const techLoginRes = await request(app)
      .post('/api/admin/auth/login')
      .send({ username: 'tech_budi', password: 'PassUser#2026' });
    expect(techLoginRes.status).toBe(403);

    // 4. Customer Service: can create/read orders, sees stripped operationalCost/technicianFee, blocked from refunds/backups/tariffs/reconciliation
    const csAgent = request.agent(app);
    expect(
      (
        await csAgent
          .post('/api/admin/auth/login')
          .send({ username: 'cs_desk', password: 'PassUser#2026' })
      ).status
    ).toBe(200);

    const csCreateOrder = await csAgent
      .post('/api/admin/orders')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        date: futureDate,
        time: '10:00',
        customerName: 'Pelanggan RBAC',
        customerPhone: '081277778888',
        address: 'Jl. RBAC No. 10',
        area: 'Jakarta Selatan',
        leadSource: 'WhatsApp',
        status: 'Baru Masuk',
        categoryId: 'cuci_toren',
        specId: 'cuci_toren_spec_1',
        specLabel: 'Toren <= 1000L',
        conditionId: 'cuci_toren_cond_1',
        conditionLabel: 'Normal',
        basePrice: 200000,
        conditionCost: 0,
        discount: 0,
        operationalCost: 35000,
        technicianFee: 75000,
        paymentStatus: 'Belum Bayar',
        paymentMethod: 'Transfer Bank',
        paidAmount: 0,
      });
    expect(csCreateOrder.status).toBe(200);
    const orderId = csCreateOrder.body.order.id as string;

    const csListOrders = await csAgent.get('/api/admin/orders');
    expect(csListOrders.status).toBe(200);
    const csVisibleOrder = csListOrders.body.orders.find((o: { id: string }) => o.id === orderId);
    expect(csVisibleOrder.operationalCost).toBe(0);
    expect(csVisibleOrder.technicianFee).toBe(0);

    expect((await csAgent.get('/api/admin/backups')).status).toBe(403);
    expect((await csAgent.get('/api/admin/reconciliation')).status).toBe(403);
    expect(
      (
        await csAgent
          .post(`/api/admin/orders/${orderId}/ledger`)
          .set('X-Requested-With', 'KSB-CRM')
          .send({
            transactionType: 'REFUND',
            amount: 10000,
            paymentMethod: 'Transfer Bank',
            notes: 'Unauthorized CS refund',
          })
      ).status
    ).toBe(403);
    expect(
      (
        await csAgent
          .put('/api/admin/tariffs/cuci_toren')
          .set('X-Requested-With', 'KSB-CRM')
          .send({ id: 'cuci_toren', name: 'Hacked' })
      ).status
    ).toBe(403);

    // 5. Finance: reads reconciliation & real costs, records PAYMENT + REFUND, blocked from tariffs & technicians
    const finAgent = request.agent(app);
    expect(
      (
        await finAgent
          .post('/api/admin/auth/login')
          .send({ username: 'fin_staff', password: 'PassUser#2026' })
      ).status
    ).toBe(200);

    const finOrders = await finAgent.get('/api/admin/orders');
    expect(finOrders.status).toBe(200);
    const finVisibleOrder = finOrders.body.orders.find((o: { id: string }) => o.id === orderId);
    expect(finVisibleOrder.operationalCost).toBe(35000);
    expect(finVisibleOrder.technicianFee).toBe(75000);

    const finPay = await finAgent
      .post(`/api/admin/orders/${orderId}/ledger`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        transactionType: 'PAYMENT',
        amount: 200000,
        paymentMethod: 'QRIS',
        notes: 'Pelunasan via finance',
      });
    expect(finPay.status).toBe(201);
    const payTxId = finPay.body.transaction.id as string;

    const finRefund = await finAgent
      .post(`/api/admin/orders/${orderId}/ledger`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        transactionType: 'REFUND',
        amount: 25000,
        paymentMethod: 'Transfer Bank',
        referenceTransactionId: payTxId,
        notes: 'Koreksi invoice finance',
      });
    expect(finRefund.status).toBe(201);

    expect((await finAgent.get('/api/admin/reconciliation')).status).toBe(200);
    expect(
      (
        await finAgent
          .post('/api/admin/tariffs')
          .set('X-Requested-With', 'KSB-CRM')
          .send({ id: 'forbidden_cat', name: 'Forbidden' })
      ).status
    ).toBe(403);
    expect(
      (
        await finAgent
          .post('/api/admin/technicians')
          .set('X-Requested-With', 'KSB-CRM')
          .send({ name: 'X', phone: '0812', specialtyCategoryIds: [], isActive: true })
      ).status
    ).toBe(403);

    // 6. Operations: manages status & technicians, blocked from reconciliation & order deletion
    const opsAgent = request.agent(app);
    expect(
      (
        await opsAgent
          .post('/api/admin/auth/login')
          .send({ username: 'ops_disp', password: 'PassUser#2026' })
      ).status
    ).toBe(200);

    expect(
      (
        await opsAgent
          .patch(`/api/admin/orders/${orderId}/status`)
          .set('X-Requested-With', 'KSB-CRM')
          .send({ status: 'Dijadwalkan' })
      ).status
    ).toBe(200);

    const opsTech = await opsAgent
      .post('/api/admin/technicians')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        name: 'Mitra Ops Baru',
        phone: '081399990000',
        specialtyCategoryIds: ['cuci_toren'],
        isActive: true,
      });
    expect(opsTech.status).toBe(200);
    expect(
      (
        await opsAgent
          .patch(`/api/admin/technicians/${opsTech.body.technician.id}/toggle`)
          .set('X-Requested-With', 'KSB-CRM')
          .send({ isActive: false })
      ).status
    ).toBe(200);

    expect((await opsAgent.get('/api/admin/reconciliation')).status).toBe(403);
    expect(
      (
        await opsAgent
          .delete(`/api/admin/orders/${orderId}`)
          .set('X-Requested-With', 'KSB-CRM')
      ).status
    ).toBe(403);

    // 7. Administrator: allowed ops/non-owner users, blocked from REFUND, backups, and privilege escalation
    const adminAgent = request.agent(app);
    expect(
      (
        await adminAgent
          .post('/api/admin/auth/login')
          .send({ username: 'admin_ops', password: 'PassUser#2026' })
      ).status
    ).toBe(200);

    expect((await adminAgent.get('/api/admin/backups')).status).toBe(403);
    expect(
      (
        await adminAgent
          .post(`/api/admin/orders/${orderId}/ledger`)
          .set('X-Requested-With', 'KSB-CRM')
          .send({
            transactionType: 'REFUND',
            amount: 10000,
            paymentMethod: 'Tunai',
            notes: 'Admin cannot approve refund',
          })
      ).status
    ).toBe(403);

    // Privilege escalation checks
    const createOwnerByAdmin = await adminAgent
      .post('/api/admin/operators')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        username: 'rogue_owner',
        displayName: 'Rogue',
        role: 'owner',
        password: 'PassUser#2026',
      });
    expect(createOwnerByAdmin.status).toBe(403);
    expect(createOwnerByAdmin.body.code).toBe('PRIVILEGE_ESCALATION_BLOCKED');

    const selfPromoteRes = await adminAgent
      .patch(`/api/admin/operators/${createdIds.admin_ops}/role`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({ role: 'owner' });
    expect(selfPromoteRes.status).toBe(403);
    expect(selfPromoteRes.body.code).toBe('SELF_ROLE_MODIFICATION_FORBIDDEN');

    const modifyOwnerRes = await adminAgent
      .patch(`/api/admin/operators/${createdIds.owner_b}/role`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({ role: 'customer_service' });
    expect(modifyOwnerRes.status).toBe(403);
    expect(modifyOwnerRes.body.code).toBe('OWNER_PROTECTED');

    // 8. Immediate session invalidation on revoke-sessions, role change, and account deactivation
    const revokeRes = await ownerAgent
      .post(`/api/admin/operators/${createdIds.cs_desk}/revoke-sessions`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({});
    expect(revokeRes.status).toBe(200);
    expect((await csAgent.get('/api/admin/orders')).status).toBe(401);

    // Changing role of fin_staff invalidates existing finAgent session immediately
    const roleChangeRes = await ownerAgent
      .patch(`/api/admin/operators/${createdIds.fin_staff}/role`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({ role: 'operations' });
    expect(roleChangeRes.status).toBe(200);
    expect((await finAgent.get('/api/admin/reconciliation')).status).toBe(401);

    // Deactivating ops_disp invalidates existing opsAgent session AND prevents re-login
    const deactivateRes = await ownerAgent
      .patch(`/api/admin/operators/${createdIds.ops_disp}/active`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);
    expect((await opsAgent.get('/api/admin/orders')).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/admin/auth/login')
          .send({ username: 'ops_disp', password: 'PassUser#2026' })
      ).status
    ).toBe(401);

    // 9. Audit log contains RBAC security events
    const db = getDb();
    const rbacEvents = db
      .prepare(
        `SELECT action FROM audit_events
         WHERE entity_type = 'system' AND action LIKE 'RBAC_%'`
      )
      .all() as { action: string }[];
    const actionSet = new Set(rbacEvents.map((e) => e.action));
    expect(actionSet.has('RBAC_USER_CREATED')).toBe(true);
    expect(actionSet.has('RBAC_ROLE_CHANGED')).toBe(true);
    expect(actionSet.has('RBAC_ACCESS_DENIED')).toBe(true);
    expect(actionSet.has('RBAC_USER_REVOKED')).toBe(true);
    expect(actionSet.has('RBAC_USER_STATUS_CHANGED')).toBe(true);
    expect(actionSet.has('RBAC_OPERATOR_LOGIN')).toBe(true);
  });
});
