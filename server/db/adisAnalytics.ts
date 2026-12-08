import type {
  AdisBiLeadConversionItem,
  AdisBiPeriodKey,
  AdisBiPeriodMetrics,
  AdisBiReconciliationCheck,
  AdisBiReport,
  AdisBiServicePerformanceItem,
  AdisBiTechnicianPerformanceItem,
  AdisBiTopCustomerItem,
} from '../../src/types.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../utils/time.ts';
import { getDb } from './database.ts';
import { hasTable, runPhase3Reconciliation } from './phase3LedgerAndInvoice.ts';

interface OrderBiRow {
  id: string;
  date: string;
  status: string;
  customer_id: string;
  category_id: string;
  category_name_snapshot: string;
  technician_id: string | null;
  lead_source: string;
  total_price: number;
  paid_amount: number;
  operational_cost: number;
  technician_fee: number;
  field_report_notes: string;
}

interface LedgerOrderAgg {
  order_id: string;
  gross_inflow: number;
  total_refunds: number;
  net_cash: number;
}

function roundPct(num: number, den: number): number {
  if (!den || den <= 0) return 0;
  return Math.round((num / den) * 1000) / 10;
}

function maskPhone(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length <= 4) return '****';
  return `****${digits.slice(-4)}`;
}

export function computeAdisBusinessIntelligence(options?: {
  referenceDateISO?: string;
}): AdisBiReport {
  const db = getDb();
  const refDate =
    options?.referenceDateISO && /^\d{4}-\d{2}-\d{2}$/.test(options.referenceDateISO)
      ? options.referenceDateISO
      : getJakartaTodayISO();

  const weekStart = addDaysToDateISO(refDate, -6);
  const monthStart = `${refDate.slice(0, 7)}-01`;
  const monthPrefix = refDate.slice(0, 7);
  const yearStart = `${refDate.slice(0, 4)}-01-01`;
  const yearEnd = `${refDate.slice(0, 4)}-12-31`;

  const ledgerActive = hasTable(db, 'payment_ledger');

  const orders = db
    .prepare(
      `SELECT id, date, status, customer_id, category_id, category_name_snapshot,
              technician_id, lead_source, total_price, paid_amount,
              operational_cost, technician_fee, field_report_notes
       FROM service_orders
       WHERE is_test = 0`
    )
    .all() as unknown as OrderBiRow[];

  const ledgerByOrder = new Map<string, LedgerOrderAgg>();
  if (ledgerActive) {
    const ledgerRows = db
      .prepare(
        `SELECT pl.order_id,
                COALESCE(SUM(CASE WHEN pl.transaction_type IN ('PAYMENT','DOWN_PAYMENT','ADDITIONAL_PAYMENT','ADJUSTMENT_PLUS') THEN pl.amount ELSE 0 END), 0) AS gross_inflow,
                COALESCE(SUM(CASE WHEN pl.transaction_type IN ('REFUND','REVERSAL','ADJUSTMENT_MINUS') THEN pl.amount ELSE 0 END), 0) AS total_refunds
         FROM payment_ledger pl
         INNER JOIN service_orders so ON so.id = pl.order_id
         WHERE so.is_test = 0
         GROUP BY pl.order_id`
      )
      .all() as { order_id: string; gross_inflow: number; total_refunds: number }[];
    for (const r of ledgerRows) {
      const gross = Number(r.gross_inflow ?? 0);
      const refunds = Number(r.total_refunds ?? 0);
      ledgerByOrder.set(r.order_id, {
        order_id: r.order_id,
        gross_inflow: gross,
        total_refunds: refunds,
        net_cash: gross - refunds,
      });
    }
  }

  const getOrderCashMetrics = (o: OrderBiRow) => {
    const l = ledgerByOrder.get(o.id);
    if (ledgerActive && l) {
      return {
        grossInflow: l.gross_inflow,
        refunds: l.total_refunds,
        netCash: l.net_cash,
      };
    }
    const paid = Number(o.paid_amount ?? 0);
    return {
      grossInflow: paid,
      refunds: 0,
      netCash: paid,
    };
  };

  const buildPeriod = (
    period: AdisBiPeriodKey,
    label: string,
    startDate: string,
    endDate: string
  ): AdisBiPeriodMetrics => {
    const slice = orders.filter((o) => o.date >= startDate && o.date <= endDate);
    let completedOrdersCount = 0;
    let cancelledOrdersCount = 0;
    let pipelineRevenueIdr = 0;
    let completedRevenueIdr = 0;
    let cashReceivedGrossIdr = 0;
    let refundsIdr = 0;
    let netCashCollectedIdr = 0;
    let outstandingReceivableIdr = 0;
    let expensesOperationalIdr = 0;
    let expensesTechnicianFeeIdr = 0;
    let completedOpCost = 0;
    let completedTechFee = 0;

    for (const o of slice) {
      const cash = getOrderCashMetrics(o);
      cashReceivedGrossIdr += cash.grossInflow;
      refundsIdr += cash.refunds;
      netCashCollectedIdr += cash.netCash;

      if (o.status === 'Dibatalkan') {
        cancelledOrdersCount += 1;
        continue;
      }

      pipelineRevenueIdr += o.total_price;
      outstandingReceivableIdr += Math.max(0, o.total_price - o.paid_amount);
      expensesOperationalIdr += o.operational_cost;
      expensesTechnicianFeeIdr += o.technician_fee;

      if (o.status === 'Selesai') {
        completedOrdersCount += 1;
        completedRevenueIdr += o.total_price;
        completedOpCost += o.operational_cost;
        completedTechFee += o.technician_fee;
      }
    }

    return {
      period,
      label,
      startDate,
      endDate,
      ordersCount: slice.length,
      completedOrdersCount,
      cancelledOrdersCount,
      pipelineRevenueIdr,
      completedRevenueIdr,
      cashReceivedGrossIdr,
      refundsIdr,
      netCashCollectedIdr,
      outstandingReceivableIdr,
      expensesOperationalIdr,
      expensesTechnicianFeeIdr,
      totalExpensesIdr: expensesOperationalIdr + expensesTechnicianFeeIdr,
      grossProfitCompletedIdr: completedRevenueIdr - completedOpCost,
      netProfitCompletedIdr: completedRevenueIdr - completedOpCost - completedTechFee,
    };
  };

  const periods: AdisBiPeriodMetrics[] = [
    buildPeriod('daily', `Harian (${refDate})`, refDate, refDate),
    buildPeriod('weekly', `Mingguan (7 Hari: ${weekStart} s/d ${refDate})`, weekStart, refDate),
    buildPeriod('monthly', `Bulanan (${monthPrefix})`, monthStart, refDate > monthStart ? refDate : monthStart),
    buildPeriod('annual', `Tahunan (${refDate.slice(0, 4)})`, yearStart, yearEnd),
  ];

  // Global Financial Summary
  let validOrdersCount = 0;
  let completedOrdersCount = 0;
  let cancelledOrdersCount = 0;
  let pipelineRevenueIdr = 0;
  let completedRevenueIdr = 0;
  let cancelledValueIdr = 0;
  let cashReceivedGrossIdr = 0;
  let refundsIdr = 0;
  let netCashCollectedIdr = 0;
  let outstandingReceivableIdr = 0;
  let expensesOperationalIdr = 0;
  let expensesTechnicianFeeIdr = 0;
  let completedOperationalCostIdr = 0;
  let completedTechnicianFeeIdr = 0;

  let pendingUnassignedCount = 0;
  let activeInProgressCount = 0;
  let overdueScheduledCount = 0;
  let completedWithReportCount = 0;

  const catMap = new Map<
    string,
    {
      categoryName: string;
      ordersCount: number;
      completedCount: number;
      pipelineRevenueIdr: number;
      completedRevenueIdr: number;
      expensesIdr: number;
      completedExpensesIdr: number;
    }
  >();

  const categories = db
    .prepare('SELECT id, name FROM service_categories')
    .all() as { id: string; name: string }[];
  for (const c of categories) {
    catMap.set(c.id, {
      categoryName: c.name,
      ordersCount: 0,
      completedCount: 0,
      pipelineRevenueIdr: 0,
      completedRevenueIdr: 0,
      expensesIdr: 0,
      completedExpensesIdr: 0,
    });
  }

  const leadMap = new Map<
    string,
    { totalLeads: number; completedCount: number; cancelledCount: number; pipelineRevenueIdr: number }
  >();

  const techAggMap = new Map<
    string,
    { assignedCount: number; completedCount: number; totalRevenueHandledIdr: number; totalFeeEarnedIdr: number }
  >();

  for (const o of orders) {
    const cash = getOrderCashMetrics(o);
    cashReceivedGrossIdr += cash.grossInflow;
    refundsIdr += cash.refunds;
    netCashCollectedIdr += cash.netCash;

    const leadEntry = leadMap.get(o.lead_source) ?? {
      totalLeads: 0,
      completedCount: 0,
      cancelledCount: 0,
      pipelineRevenueIdr: 0,
    };
    leadEntry.totalLeads += 1;
    if (o.status === 'Selesai') leadEntry.completedCount += 1;
    if (o.status === 'Dibatalkan') leadEntry.cancelledCount += 1;
    if (o.status !== 'Dibatalkan') leadEntry.pipelineRevenueIdr += o.total_price;
    leadMap.set(o.lead_source, leadEntry);

    if (o.status === 'Dibatalkan') {
      cancelledOrdersCount += 1;
      cancelledValueIdr += o.total_price;
      continue;
    }

    validOrdersCount += 1;
    pipelineRevenueIdr += o.total_price;
    outstandingReceivableIdr += Math.max(0, o.total_price - o.paid_amount);
    expensesOperationalIdr += o.operational_cost;
    expensesTechnicianFeeIdr += o.technician_fee;

    if (!o.technician_id && (o.status === 'Baru Masuk' || o.status === 'Dijadwalkan')) {
      pendingUnassignedCount += 1;
    }
    if (o.status === 'Dijadwalkan' || o.status === 'Dikerjakan') {
      activeInProgressCount += 1;
      if (o.date < refDate) {
        overdueScheduledCount += 1;
      }
    }

    if (o.status === 'Selesai') {
      completedOrdersCount += 1;
      completedRevenueIdr += o.total_price;
      completedOperationalCostIdr += o.operational_cost;
      completedTechnicianFeeIdr += o.technician_fee;
      if (String(o.field_report_notes ?? '').trim() !== '') {
        completedWithReportCount += 1;
      }
    }

    const catEntry = catMap.get(o.category_id) ?? {
      categoryName: o.category_name_snapshot || o.category_id,
      ordersCount: 0,
      completedCount: 0,
      pipelineRevenueIdr: 0,
      completedRevenueIdr: 0,
      expensesIdr: 0,
      completedExpensesIdr: 0,
    };
    catEntry.ordersCount += 1;
    catEntry.pipelineRevenueIdr += o.total_price;
    catEntry.expensesIdr += o.operational_cost + o.technician_fee;
    if (o.status === 'Selesai') {
      catEntry.completedCount += 1;
      catEntry.completedRevenueIdr += o.total_price;
      catEntry.completedExpensesIdr += o.operational_cost + o.technician_fee;
    }
    catMap.set(o.category_id, catEntry);

    if (o.technician_id) {
      const tAgg = techAggMap.get(o.technician_id) ?? {
        assignedCount: 0,
        completedCount: 0,
        totalRevenueHandledIdr: 0,
        totalFeeEarnedIdr: 0,
      };
      tAgg.assignedCount += 1;
      tAgg.totalRevenueHandledIdr += o.total_price;
      tAgg.totalFeeEarnedIdr += o.technician_fee;
      if (o.status === 'Selesai') tAgg.completedCount += 1;
      techAggMap.set(o.technician_id, tAgg);
    }
  }

  const servicePerformance: AdisBiServicePerformanceItem[] = Array.from(catMap.entries())
    .map(([categoryId, stats]) => {
      const netProfitIdr = stats.completedRevenueIdr - stats.completedExpensesIdr;
      return {
        categoryId,
        categoryName: stats.categoryName,
        ordersCount: stats.ordersCount,
        completedCount: stats.completedCount,
        pipelineRevenueIdr: stats.pipelineRevenueIdr,
        completedRevenueIdr: stats.completedRevenueIdr,
        expensesIdr: stats.expensesIdr,
        netProfitIdr,
        netMarginPct: roundPct(netProfitIdr, stats.completedRevenueIdr),
        shareOfPipelinePct: roundPct(stats.pipelineRevenueIdr, pipelineRevenueIdr),
      };
    })
    .filter((item) => item.ordersCount > 0)
    .sort((a, b) => b.pipelineRevenueIdr - a.pipelineRevenueIdr);

  const techs = db
    .prepare('SELECT id, name, is_active FROM technicians ORDER BY name ASC')
    .all() as { id: string; name: string; is_active: number }[];
  const technicianPerformance: AdisBiTechnicianPerformanceItem[] = techs.map((t) => {
    const stats = techAggMap.get(t.id) ?? {
      assignedCount: 0,
      completedCount: 0,
      totalRevenueHandledIdr: 0,
      totalFeeEarnedIdr: 0,
    };
    return {
      technicianId: t.id,
      technicianName: t.name,
      isActive: t.is_active === 1,
      assignedCount: stats.assignedCount,
      completedCount: stats.completedCount,
      completionRatePct: roundPct(stats.completedCount, stats.assignedCount),
      totalRevenueHandledIdr: stats.totalRevenueHandledIdr,
      totalFeeEarnedIdr: stats.totalFeeEarnedIdr,
    };
  });

  // Customer Analytics (computed strictly from non-cancelled non-test orders)
  const customerRows = db
    .prepare('SELECT id, name, phone FROM customers')
    .all() as { id: string; name: string; phone: string }[];
  const custInfoMap = new Map(customerRows.map((c) => [c.id, c]));
  const custAgg = new Map<
    string,
    { ordersCount: number; completedOrdersCount: number; ltvIdr: number; firstDate: string }
  >();
  for (const o of orders) {
    if (o.status === 'Dibatalkan') continue;
    const prev = custAgg.get(o.customer_id) ?? {
      ordersCount: 0,
      completedOrdersCount: 0,
      ltvIdr: 0,
      firstDate: o.date,
    };
    prev.ordersCount += 1;
    prev.ltvIdr += o.total_price;
    if (o.status === 'Selesai') prev.completedOrdersCount += 1;
    if (o.date < prev.firstDate) prev.firstDate = o.date;
    custAgg.set(o.customer_id, prev);
  }

  let repeatCustomers = 0;
  let newCustomersInMonth = 0;
  const topCustomersList: AdisBiTopCustomerItem[] = [];

  for (const [custId, stats] of custAgg.entries()) {
    if (stats.ordersCount >= 2) repeatCustomers += 1;
    if (stats.firstDate.startsWith(monthPrefix)) newCustomersInMonth += 1;
    const info = custInfoMap.get(custId);
    topCustomersList.push({
      customerId: custId,
      name: info?.name ?? 'Pelanggan',
      maskedPhone: maskPhone(info?.phone ?? ''),
      ordersCount: stats.ordersCount,
      completedOrdersCount: stats.completedOrdersCount,
      ltvIdr: stats.ltvIdr,
    });
  }
  topCustomersList.sort((a, b) => b.ltvIdr - a.ltvIdr);

  const byLeadSource: AdisBiLeadConversionItem[] = Array.from(leadMap.entries())
    .map(([leadSource, s]) => ({
      leadSource,
      totalLeads: s.totalLeads,
      completedCount: s.completedCount,
      cancelledCount: s.cancelledCount,
      conversionRatePct: roundPct(s.completedCount, s.totalLeads),
      pipelineRevenueIdr: s.pipelineRevenueIdr,
    }))
    .sort((a, b) => b.pipelineRevenueIdr - a.pipelineRevenueIdr);

  // Explicit Financial Reconciliation Checks
  const phase3Recon = runPhase3Reconciliation(db);
  const categorySumRevenue = servicePerformance.reduce(
    (sum, c) => sum + c.pipelineRevenueIdr,
    0
  );
  const categorySumDiffIdr = pipelineRevenueIdr - categorySumRevenue;

  // For non-cancelled orders: pipelineRevenue == paid + receivable
  const validOrdersPaidSum = orders
    .filter((o) => o.status !== 'Dibatalkan')
    .reduce((sum, o) => sum + Number(o.paid_amount ?? 0), 0);
  const cashPlusReceivableDiffIdr =
    pipelineRevenueIdr - (validOrdersPaidSum + outstandingReceivableIdr);

  const ordersNetPaidAll = orders.reduce(
    (sum, o) => sum + Number(o.paid_amount ?? 0),
    0
  );
  const ledgerVsOrdersDiff = ledgerActive
    ? phase3Recon.netCollectedIdr - ordersNetPaidAll
    : 0;

  const reconChecks: AdisBiReconciliationCheck[] = [
    {
      name: 'Rekonsiliasi Pipeline vs Agregasi Per Kategori Jasa',
      passed: categorySumDiffIdr === 0,
      diffIdr: categorySumDiffIdr,
      detail: `Pipeline Rp ${pipelineRevenueIdr.toLocaleString('id-ID')} vs Sum Kategori Rp ${categorySumRevenue.toLocaleString('id-ID')}`,
    },
    {
      name: 'Persamaan Akuntansi Piutang (Total Tagihan == Kas Terbayar + Sisa Piutang)',
      passed: cashPlusReceivableDiffIdr === 0,
      diffIdr: cashPlusReceivableDiffIdr,
      detail: `Tagihan Non-Batal Rp ${pipelineRevenueIdr.toLocaleString('id-ID')} = Terbayar Rp ${validOrdersPaidSum.toLocaleString('id-ID')} + Piutang Rp ${outstandingReceivableIdr.toLocaleString('id-ID')}`,
    },
    {
      name: 'Sinkronisasi Ledger Append-Only vs Snapshot Order',
      passed:
        phase3Recon.orderLedgerMismatches === 0 && ledgerVsOrdersDiff === 0,
      diffIdr: ledgerVsOrdersDiff,
      detail: ledgerActive
        ? `Ledger Net Cash Rp ${phase3Recon.netCollectedIdr.toLocaleString('id-ID')} · ${phase3Recon.orderLedgerMismatches} selisih baris`
        : 'Tabel payment_ledger belum dimigrasi (fallback kolom paid_amount).',
    },
  ];

  const reconciled = reconChecks.every((c) => c.passed);

  return {
    generatedAtUtc: new Date().toISOString(),
    referenceDateISO: refDate,
    ledgerActive,
    financialSummary: {
      ordersCount: orders.length,
      validOrdersCount,
      completedOrdersCount,
      cancelledOrdersCount,
      pipelineRevenueIdr,
      completedRevenueIdr,
      cancelledValueIdr,
      cashReceivedGrossIdr,
      refundsIdr,
      netCashCollectedIdr,
      outstandingReceivableIdr,
      expensesOperationalIdr,
      expensesTechnicianFeeIdr,
      totalExpensesIdr: expensesOperationalIdr + expensesTechnicianFeeIdr,
      completedOperationalCostIdr,
      completedTechnicianFeeIdr,
      grossProfitCompletedIdr: completedRevenueIdr - completedOperationalCostIdr,
      netProfitCompletedIdr:
        completedRevenueIdr - completedOperationalCostIdr - completedTechnicianFeeIdr,
    },
    periods,
    servicePerformance,
    technicianPerformance,
    customerAnalytics: {
      totalCustomers: custAgg.size,
      repeatCustomers,
      newCustomersInMonth,
      repeatRatePct: roundPct(repeatCustomers, custAgg.size),
      topCustomersByLtv: topCustomersList.slice(0, 5),
    },
    bookingConversion: {
      totalOrders: orders.length,
      completedOrders: completedOrdersCount,
      cancelledOrders: cancelledOrdersCount,
      completionRatePct: roundPct(completedOrdersCount, orders.length),
      cancellationRatePct: roundPct(cancelledOrdersCount, orders.length),
      byLeadSource,
    },
    operationalPerformance: {
      pendingUnassignedCount,
      activeInProgressCount,
      overdueScheduledCount,
      fieldReportCompliancePct: roundPct(
        completedWithReportCount,
        completedOrdersCount
      ),
    },
    reconciliation: {
      reconciled,
      orderLedgerMismatches: phase3Recon.orderLedgerMismatches,
      cashPlusReceivableDiffIdr,
      categorySumDiffIdr,
      ledgerNetCashIdr: ledgerActive ? phase3Recon.netCollectedIdr : ordersNetPaidAll,
      ordersNetPaidIdr: ordersNetPaidAll,
      checks: reconChecks,
    },
  };
}
