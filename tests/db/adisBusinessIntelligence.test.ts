import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { createOperatorUserTx } from '../../server/auth.ts';
import { computeAdisBusinessIntelligence } from '../../server/db/adisAnalytics.ts';
import { getDb } from '../../server/db/database.ts';
import { bootstrapPhase4Schema } from '../../server/db/migrations/phase4SqliteMigrations.ts';
import {
  getOrderLedgerSummaryTx,
  recordOrderLedgerMutationTx,
  upsertOrderTx,
  upsertTechnicianTx,
} from '../../server/db/repository.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 4 Batch 7: ADIS Business Intelligence, Period Analytics & Financial Reconciliation', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'OwnerBiPass#2026';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
    bootstrapPhase4Schema(getDb());
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('computes accurate daily/weekly/monthly/annual revenue, ledger cash/refunds, expenses, profit, customer repeat rate, conversion, reconciliation proof, and enforces HTTP RBAC', async () => {
    const refDate = '2026-06-15';
    const threeDaysAgo = '2026-06-12';
    const prevMonthSameYear = '2026-05-20';

    const tech = upsertTechnicianTx({
      name: 'Teknisi BI Andalan',
      phone: '081266667777',
      specialtyCategoryIds: ['cuci_toren', 'home_cleaning'],
      isActive: true,
    });

    // Order 1: Today, Selesai, 200k paid, later partial refund 25k -> netCash 175k, receivable 25k
    const ord1 = upsertOrderTx({
      date: refDate,
      time: '09:00',
      customerName: 'Ibu Repeat BI',
      customerPhone: '081211112222',
      address: 'Jl. BI No. 1',
      area: 'Jakarta Selatan',
      leadSource: 'WhatsApp',
      categoryId: 'cuci_toren',
      specId: 'cuci_toren_spec_1',
      specLabel: 'Toren <= 1000L',
      conditionId: 'cuci_toren_cond_1',
      conditionLabel: 'Normal',
      status: 'Selesai',
      technicianId: tech.id,
      basePrice: 200000,
      conditionCost: 0,
      discount: 0,
      operationalCost: 20000,
      technicianFee: 60000,
      paymentStatus: 'Lunas',
      paymentMethod: 'QRIS',
      paidAmount: 200000,
      notes: '',
    });

    getDb()
      .prepare('UPDATE service_orders SET field_report_notes = ? WHERE id = ?')
      .run('Pekerjaan beres & foto lengkap.', ord1.id);

    // Record 25k REFUND on ord1 referencing its opening payment_ledger row
    const openingTxId = getOrderLedgerSummaryTx(ord1.id).transactions[0].id;
    const ord1Ledger = recordOrderLedgerMutationTx({
      orderId: ord1.id,
      transactionType: 'REFUND',
      amount: 25000,
      paymentMethod: 'Transfer Bank',
      referenceTransactionId: openingTxId,
      notes: 'Koreksi garansi parsial',
      createdBy: 'owner',
    });
    expect(ord1Ledger.summary.netPaid).toBe(175000);

    // Order 2: 3 days ago, same repeat customer, Dijadwalkan, 300k with 100k DP
    upsertOrderTx({
      date: threeDaysAgo,
      time: '13:00',
      customerName: 'Ibu Repeat BI',
      customerPhone: '081211112222',
      address: 'Jl. BI No. 1',
      area: 'Jakarta Selatan',
      leadSource: 'Instagram',
      categoryId: 'home_cleaning',
      specId: 'home_cleaning_spec_1',
      specLabel: 'Apartemen Studio',
      conditionId: 'home_cleaning_cond_1',
      conditionLabel: 'Normal',
      status: 'Dijadwalkan',
      technicianId: tech.id,
      basePrice: 300000,
      conditionCost: 0,
      discount: 0,
      operationalCost: 30000,
      technicianFee: 90000,
      paymentStatus: 'DP',
      paymentMethod: 'Transfer Bank',
      paidAmount: 100000,
      notes: '',
    });

    // Order 3: Prev month same year, Dibatalkan -> excluded from pipeline, counted in cancellations
    upsertOrderTx({
      date: prevMonthSameYear,
      time: '15:00',
      customerName: 'Bapak Batal BI',
      customerPhone: '081233334444',
      address: 'Jl. Batal 9',
      area: 'Bekasi',
      leadSource: 'TikTok',
      categoryId: 'cuci_toren',
      specId: 'cuci_toren_spec_1',
      specLabel: 'Toren <= 1000L',
      conditionId: 'cuci_toren_cond_1',
      conditionLabel: 'Normal',
      status: 'Dibatalkan',
      basePrice: 150000,
      conditionCost: 0,
      discount: 0,
      operationalCost: 0,
      technicianFee: 0,
      paymentStatus: 'Belum Bayar',
      paymentMethod: 'Tunai',
      paidAmount: 0,
      notes: '',
    });

    // Order 4: Test order -> MUST be completely excluded from BI
    upsertOrderTx({
      date: refDate,
      time: '16:00',
      customerName: 'Simulasi Test Order BI',
      customerPhone: '081299998888',
      address: 'Jl. Test',
      area: 'Jakarta',
      leadSource: 'TikTok',
      categoryId: 'cuci_toren',
      specId: 'cuci_toren_spec_1',
      specLabel: 'Toren <= 1000L',
      conditionId: 'cuci_toren_cond_1',
      conditionLabel: 'Normal',
      status: 'Selesai',
      basePrice: 999000,
      conditionCost: 0,
      discount: 0,
      operationalCost: 100000,
      technicianFee: 200000,
      paymentStatus: 'Lunas',
      paymentMethod: 'QRIS',
      paidAmount: 999000,
      isTest: true,
      notes: '',
    });

    const report = computeAdisBusinessIntelligence({ referenceDateISO: refDate });
    expect(report.ledgerActive).toBe(true);
    expect(report.referenceDateISO).toBe(refDate);

    // Financial summary excludes Order 4 (is_test=1) & separates Order 3 (Dibatalkan)
    expect(report.financialSummary.ordersCount).toBe(3);
    expect(report.financialSummary.validOrdersCount).toBe(2);
    expect(report.financialSummary.completedOrdersCount).toBe(1);
    expect(report.financialSummary.cancelledOrdersCount).toBe(1);
    expect(report.financialSummary.pipelineRevenueIdr).toBe(500000);
    expect(report.financialSummary.completedRevenueIdr).toBe(200000);
    expect(report.financialSummary.cashReceivedGrossIdr).toBe(300000);
    expect(report.financialSummary.refundsIdr).toBe(25000);
    expect(report.financialSummary.netCashCollectedIdr).toBe(275000);
    expect(report.financialSummary.outstandingReceivableIdr).toBe(225000);
    expect(report.financialSummary.expensesOperationalIdr).toBe(50000);
    expect(report.financialSummary.expensesTechnicianFeeIdr).toBe(150000);
    expect(report.financialSummary.totalExpensesIdr).toBe(200000);
    expect(report.financialSummary.grossProfitCompletedIdr).toBe(180000); // 200k - 20k
    expect(report.financialSummary.netProfitCompletedIdr).toBe(120000); // 200k - 20k - 60k

    // Period checks: Daily (ord1 only), Weekly (ord1+ord2), Monthly (ord1+ord2), Annual (all 3 non-test)
    const daily = report.periods.find((p) => p.period === 'daily')!;
    expect(daily.ordersCount).toBe(1);
    expect(daily.completedRevenueIdr).toBe(200000);
    expect(daily.netCashCollectedIdr).toBe(175000);
    expect(daily.netProfitCompletedIdr).toBe(120000);

    const weekly = report.periods.find((p) => p.period === 'weekly')!;
    expect(weekly.ordersCount).toBe(2);
    expect(weekly.pipelineRevenueIdr).toBe(500000);
    expect(weekly.netCashCollectedIdr).toBe(275000);

    const annual = report.periods.find((p) => p.period === 'annual')!;
    expect(annual.ordersCount).toBe(3);
    expect(annual.cancelledOrdersCount).toBe(1);
    expect(annual.pipelineRevenueIdr).toBe(500000);

    // Customer analytics (repeat customer Ibu Repeat BI across 2 non-cancelled orders)
    expect(report.customerAnalytics.totalCustomers).toBe(1); // Ibu Repeat BI (Bapak Batal has only Dibatalkan)
    expect(report.customerAnalytics.repeatCustomers).toBe(1);
    expect(report.customerAnalytics.repeatRatePct).toBe(100);
    expect(report.customerAnalytics.topCustomersByLtv[0].ltvIdr).toBe(500000);
    expect(report.customerAnalytics.topCustomersByLtv[0].maskedPhone).toBe('****2222');

    // Operational & conversion metrics
    expect(report.bookingConversion.totalOrders).toBe(3);
    expect(report.bookingConversion.completedOrders).toBe(1);
    expect(report.bookingConversion.cancelledOrders).toBe(1);
    expect(report.operationalPerformance.overdueScheduledCount).toBe(1); // threeDaysAgo < refDate
    expect(report.operationalPerformance.fieldReportCompliancePct).toBe(100);

    // Reconciliation proof must report 0 differences
    expect(report.reconciliation.reconciled).toBe(true);
    expect(report.reconciliation.orderLedgerMismatches).toBe(0);
    expect(report.reconciliation.cashPlusReceivableDiffIdr).toBe(0);
    expect(report.reconciliation.categorySumDiffIdr).toBe(0);
    expect(report.reconciliation.checks.every((c) => c.passed)).toBe(true);

    // HTTP endpoint + RBAC check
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
        username: 'cs_bi',
        displayName: 'CS BI',
        role: 'customer_service',
        password: 'CsPassword#2026',
      }
    );

    const app = createApp({ isProd: true, trustProxy: false });
    const ownerAgent = request.agent(app);
    expect(
      (await ownerAgent.post('/api/admin/auth/login').send({ passcode: 'OwnerBiPass#2026' })).status
    ).toBe(200);

    const biRes = await ownerAgent.get(`/api/admin/adis/bi-report?referenceDate=${refDate}`);
    expect(biRes.status).toBe(200);
    expect(biRes.body.report.reconciliation.reconciled).toBe(true);
    expect(biRes.body.report.financialSummary.netProfitCompletedIdr).toBe(120000);

    const badParamRes = await ownerAgent.get('/api/admin/adis/bi-report?referenceDate=invalid');
    expect(badParamRes.status).toBe(400);

    // CS role without orders.view_financials -> 403
    const csAgent = request.agent(app);
    expect(
      (
        await csAgent
          .post('/api/admin/auth/login')
          .send({ username: 'cs_bi', password: 'CsPassword#2026' })
      ).status
    ).toBe(200);
    expect((await csAgent.get('/api/admin/adis/bi-report')).status).toBe(403);
  });
});
