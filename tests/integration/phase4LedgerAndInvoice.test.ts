import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { buildBackupPayload } from '../../server/db/backup.ts';
import { getDb } from '../../server/db/database.ts';
import { runCheckedMigrations } from '../../server/db/migrationEngine.ts';
import { buildPhase3SqliteMigrations } from '../../server/db/migrations/phase3SqliteMigrations.ts';
import {
  createPublicOrderTx,
  importBackupTx,
  upsertOrderTx,
  upsertTechnicianTx,
} from '../../server/db/repository.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 4 Batch 1: Payment Ledger HTTP Integration, Reconciliation & Atomic Invoice Sequence', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'AdminPasscode#2026';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
    runCheckedMigrations(getDb(), buildPhase3SqliteMigrations());
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('wires append-only payment_ledger into admin order creation, payment updates, explicit refunds, idempotency, delete/restore protection, and reconciliation', async () => {
    const futureDate = addDaysToDateISO(getJakartaTodayISO(), 2);
    const app = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(app);

    const loginRes = await admin
      .post('/api/admin/auth/login')
      .send({ passcode: 'AdminPasscode#2026' });
    expect(loginRes.status).toBe(200);

    // 1. Create order with opening DP via admin API -> auto-creates DOWN_PAYMENT in payment_ledger
    const createRes = await admin
      .post('/api/admin/orders')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        date: futureDate,
        time: '09:00',
        customerName: 'Budi Ledger HTTP',
        customerPhone: '081233334444',
        address: 'Jl. Keuangan No. 1',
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
        paymentStatus: 'DP',
        paymentMethod: 'QRIS',
        paidAmount: 50000,
      });
    expect(createRes.status).toBe(200);
    const orderId = createRes.body.order.id as string;

    // 2. Inspect ledger via GET /api/admin/orders/:id/ledger
    const ledgerGet1 = await admin.get(`/api/admin/orders/${orderId}/ledger`);
    expect(ledgerGet1.status).toBe(200);
    expect(ledgerGet1.body.ledgerEnabled).toBe(true);
    expect(ledgerGet1.body.transactions).toHaveLength(1);
    expect(ledgerGet1.body.transactions[0].transactionType).toBe('DOWN_PAYMENT');
    expect(ledgerGet1.body.transactions[0].amount).toBe(50000);
    expect(ledgerGet1.body.summary.netPaid).toBe(50000);
    expect(ledgerGet1.body.summary.reconciled).toBe(true);

    const openingTxId = ledgerGet1.body.transactions[0].id as string;

    // 3. Attempting silent decrease of paidAmount via PATCH /payment must be blocked (409)
    const silentReduceRes = await admin
      .patch(`/api/admin/orders/${orderId}/payment`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        paymentStatus: 'Belum Bayar',
        paymentMethod: 'Transfer Bank',
        paidAmount: 0,
      });
    expect(silentReduceRes.status).toBe(409);

    // 4. Add remaining payment via POST /api/admin/orders/:id/ledger with Idempotency-Key
    const addPayRes = await admin
      .post(`/api/admin/orders/${orderId}/ledger`)
      .set('X-Requested-With', 'KSB-CRM')
      .set('Idempotency-Key', 'lunas-key-1')
      .send({
        transactionType: 'ADDITIONAL_PAYMENT',
        amount: 100000,
        paymentMethod: 'Transfer Bank',
        notes: 'Pelunasan via transfer BCA',
      });
    expect(addPayRes.status).toBe(201);
    expect(addPayRes.body.duplicate).toBe(false);
    expect(addPayRes.body.summary.netPaid).toBe(150000);
    expect(addPayRes.body.summary.computedPaymentStatus).toBe('Lunas');
    expect(addPayRes.body.summary.reconciled).toBe(true);

    // Replay same Idempotency-Key -> 200 duplicate:true
    const replayRes = await admin
      .post(`/api/admin/orders/${orderId}/ledger`)
      .set('X-Requested-With', 'KSB-CRM')
      .set('Idempotency-Key', 'lunas-key-1')
      .send({
        transactionType: 'ADDITIONAL_PAYMENT',
        amount: 100000,
        paymentMethod: 'Transfer Bank',
        notes: 'Pelunasan via transfer BCA',
      });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.duplicate).toBe(true);
    expect(replayRes.body.transactions).toHaveLength(2);

    // Conflicting Idempotency-Key -> 409
    const conflictRes = await admin
      .post(`/api/admin/orders/${orderId}/ledger`)
      .set('X-Requested-With', 'KSB-CRM')
      .set('Idempotency-Key', 'lunas-key-1')
      .send({
        transactionType: 'ADDITIONAL_PAYMENT',
        amount: 90000,
        paymentMethod: 'Transfer Bank',
        notes: 'Nominal diubah',
      });
    expect(conflictRes.status).toBe(409);

    // Overpayment -> 409
    const overpayRes = await admin
      .post(`/api/admin/orders/${orderId}/ledger`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        transactionType: 'PAYMENT',
        amount: 1000,
        paymentMethod: 'Tunai',
        notes: 'Kelebihan bayar',
      });
    expect(overpayRes.status).toBe(409);

    // 5. Issue partial REFUND referencing opening DP transaction -> 201
    const refundRes = await admin
      .post(`/api/admin/orders/${orderId}/ledger`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        transactionType: 'REFUND',
        amount: 20000,
        paymentMethod: 'Transfer Bank',
        referenceTransactionId: openingTxId,
        notes: 'Diskon koreksi jadwal mundur',
      });
    expect(refundRes.status).toBe(201);
    expect(refundRes.body.summary.grossPaidInflow).toBe(150000);
    expect(refundRes.body.summary.totalRefundedOrReversed).toBe(20000);
    expect(refundRes.body.summary.netPaid).toBe(130000);
    expect(refundRes.body.summary.outstandingReceivable).toBe(20000);
    expect(refundRes.body.summary.computedPaymentStatus).toBe('DP');

    // Exceeding refund on same reference -> 409
    const excessRefundRes = await admin
      .post(`/api/admin/orders/${orderId}/ledger`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        transactionType: 'REFUND',
        amount: 35000,
        paymentMethod: 'Transfer Bank',
        referenceTransactionId: openingTxId,
        notes: 'Melebihi sisa transaksi referensi',
      });
    expect(excessRefundRes.status).toBe(409);

    // 6. Deleting an order with active ledger rows is blocked (409)
    const delOrderRes = await admin
      .delete(`/api/admin/orders/${orderId}`)
      .set('X-Requested-With', 'KSB-CRM');
    expect(delOrderRes.status).toBe(409);

    // 7. Destructive JSON backup overwrite is blocked when payment_ledger has active rows
    const backup = buildBackupPayload();
    expect(() => importBackupTx(backup)).toThrow(/payment_ledger append-only/);

    // 8. Global reconciliation endpoint reports 0 mismatches and accurate totals
    const reconRes = await admin.get('/api/admin/reconciliation');
    expect(reconRes.status).toBe(200);
    expect(reconRes.body.ok).toBe(true);
    expect(reconRes.body.report.ok).toBe(true);
    expect(reconRes.body.report.orderLedgerMismatches).toBe(0);
    expect(reconRes.body.report.grossPaidInflowIdr).toBe(150000);
    expect(reconRes.body.report.totalRefundsIdr).toBe(20000);
    expect(reconRes.body.report.netCollectedIdr).toBe(130000);
    expect(reconRes.body.report.totalReceivableIdr).toBe(20000);
  });

  it('allocates atomic sequential invoice numbers via invoice_sequences when creating public and admin orders', () => {
    const db = getDb();
    const targetDate = addDaysToDateISO(getJakartaTodayISO(), 5);
    upsertTechnicianTx({
      name: 'Teknisi Sequence',
      phone: '081200001111',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });
    upsertTechnicianTx({
      name: 'Teknisi Sequence 2',
      phone: '081200002222',
      specialtyCategoryIds: ['cuci_toren'],
      isActive: true,
    });

    const pub1 = createPublicOrderTx(
      {
        customerName: 'Seq Publik 1',
        customerPhone: '081244441111',
        address: 'Jl. Seq A',
        area: 'Jakarta',
        date: targetDate,
        time: '09:00',
        categoryId: 'cuci_toren',
      },
      'public_portal'
    );
    const adm2 = upsertOrderTx({
      date: targetDate,
      time: '13:00',
      customerName: 'Seq Admin 2',
      customerPhone: '081244442222',
      address: 'Jl. Seq B',
      area: 'Jakarta',
      leadSource: 'Website',
      categoryId: 'cuci_toren',
      specId: 'cuci_toren_spec_1',
      specLabel: 'Toren <= 1000L',
      conditionId: 'cuci_toren_cond_1',
      conditionLabel: 'Normal',
      status: 'Baru Masuk',
      basePrice: 150000,
      conditionCost: 0,
      discount: 0,
      notes: '',
    });

    const dateKey = targetDate.replace(/-/g, '').slice(2);
    expect(pub1.invoiceNumber).toBe(`KSB-${dateKey}-001`);
    expect(adm2.invoiceNumber).toBe(`KSB-${dateKey}-002`);

    const seqRow = db
      .prepare('SELECT last_seq FROM invoice_sequences WHERE date_key = ?')
      .get(dateKey) as { last_seq: number } | undefined;
    expect(seqRow?.last_seq).toBe(2);
  });
});
