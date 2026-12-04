import {
  CANONICAL_LEAD_SOURCES,
  CustomerOrderTimelineItem,
  CustomerRecord,
  FollowUpStatus,
  LeadSource,
  ServiceCategoryId,
  ServiceOrder,
  ServiceTariffCategory,
} from '../types';
import { addDaysISO, diffDaysISO, normalizePhone, toLocalDateISO } from './format';

export function buildCustomerRecords(
  orders: ServiceOrder[],
  tariffs: ServiceTariffCategory[],
  todayISO: string = toLocalDateISO()
): CustomerRecord[] {
  const tariffMap = new Map<ServiceCategoryId, ServiceTariffCategory>();
  for (const t of tariffs) tariffMap.set(t.id, t);

  const grouped = new Map<string, ServiceOrder[]>();
  for (const order of orders) {
    if (order.isTest) continue;
    const normPhone = normalizePhone(order.customerPhone);
    const key = normPhone || `name:${order.customerName.trim().toLowerCase()}`;
    const list = grouped.get(key) ?? [];
    list.push(order);
    grouped.set(key, list);
  }

  const customers: CustomerRecord[] = [];

  for (const [key, custOrders] of grouped.entries()) {
    // Sort chronologically ascending by date + time
    const sortedAsc = [...custOrders].sort((a, b) => {
      const da = `${a.date}T${a.time || '00:00'}`;
      const db = `${b.date}T${b.time || '00:00'}`;
      return da.localeCompare(db);
    });

    const timeline: CustomerOrderTimelineItem[] = [];
    const gaps: number[] = [];

    let prevValidOrder: ServiceOrder | null = null;
    for (const ord of sortedAsc) {
      let daysSincePrevious: number | null = null;
      if (ord.status !== 'Dibatalkan') {
        if (prevValidOrder) {
          const gap = Math.max(0, diffDaysISO(prevValidOrder.date, ord.date));
          daysSincePrevious = gap;
          gaps.push(gap);
        }
        prevValidOrder = ord;
      }
      timeline.push({ order: ord, daysSincePrevious });
    }

    const nonCancelled = sortedAsc.filter((o) => o.status !== 'Dibatalkan');
    const referenceList = nonCancelled.length > 0 ? nonCancelled : sortedAsc;
    const latestOrder = referenceList[referenceList.length - 1];
    const firstOrder = referenceList[0];

    const completedOrdersList = sortedAsc.filter((o) => o.status === 'Selesai');
    const activeOrdersCount = sortedAsc.filter(
      (o) =>
        o.status === 'Baru Masuk' ||
        o.status === 'Dijadwalkan' ||
        o.status === 'Dikerjakan'
    ).length;

    const totalSpend = nonCancelled.reduce((sum, o) => sum + o.totalPrice, 0);
    const completedSpend = completedOrdersList.reduce((sum, o) => sum + o.totalPrice, 0);

    const lastCatTariff = tariffMap.get(latestOrder.categoryId);
    const repeatCycleDays = lastCatTariff?.repeatCycleDays ?? 30;
    const daysSinceLastOrder = Math.max(0, diffDaysISO(latestOrder.date, todayISO));
    const recommendedNextDate = addDaysISO(latestOrder.date, repeatCycleDays);
    const daysUntilDue = diffDaysISO(todayISO, recommendedNextDate);

    let followUpStatus: FollowUpStatus = 'Aman';
    if (activeOrdersCount > 0) {
      followUpStatus = 'Terjadwal';
    } else if (nonCancelled.length === 0) {
      followUpStatus = 'Aman';
    } else if (daysSinceLastOrder >= repeatCycleDays) {
      followUpStatus = 'Jatuh Tempo';
    } else if (daysSinceLastOrder >= Math.floor(repeatCycleDays * 0.8)) {
      followUpStatus = 'Perlu Follow-Up';
    }

    const averageGapDays =
      gaps.length > 0
        ? Math.round(gaps.reduce((sum, g) => sum + g, 0) / gaps.length)
        : null;

    customers.push({
      key,
      name: latestOrder.customerName,
      phone: latestOrder.customerPhone,
      normalizedPhone: normalizePhone(latestOrder.customerPhone),
      latestAddress: latestOrder.address,
      latestArea: latestOrder.area,
      firstLeadSource: firstOrder.leadSource,
      totalOrders: sortedAsc.length,
      completedOrders: completedOrdersList.length,
      activeOrdersCount,
      totalSpend,
      completedSpend,
      firstOrderDate: firstOrder.date,
      lastOrderDate: latestOrder.date,
      lastCategoryId: latestOrder.categoryId,
      lastCategoryName:
        latestOrder.categoryId === 'jasa_custom' && latestOrder.customServiceName
          ? latestOrder.customServiceName
          : latestOrder.categoryName,
      lastSpecLabel: latestOrder.specLabel,
      repeatCycleDays,
      daysSinceLastOrder,
      averageGapDays,
      recommendedNextDate,
      daysUntilDue,
      followUpStatus,
      timeline: [...timeline].reverse(), // newest first for drawer display
    });
  }

  // Sort by urgency (Jatuh Tempo -> Perlu Follow-Up -> Terjadwal -> Aman), then most recent
  const priority: Record<FollowUpStatus, number> = {
    'Jatuh Tempo': 0,
    'Perlu Follow-Up': 1,
    Terjadwal: 2,
    Aman: 3,
  };

  return customers.sort((a, b) => {
    const pDiff = priority[a.followUpStatus] - priority[b.followUpStatus];
    if (pDiff !== 0) return pDiff;
    return a.daysUntilDue - b.daysUntilDue;
  });
}

export interface CategoryPerformanceItem {
  categoryId: ServiceCategoryId;
  code: string;
  name: string;
  shortName: string;
  iconKey?: ServiceTariffCategory['iconKey'];
  isActive?: boolean;
  orderCount: number;
  completedCount: number;
  revenue: number;
}

export interface LeadSourceBreakdownItem {
  source: LeadSource;
  count: number;
  revenue: number;
  percentage: number;
}

export function computeAnalytics(
  orders: ServiceOrder[],
  customers: CustomerRecord[],
  tariffs: ServiceTariffCategory[],
  todayISO: string = toLocalDateISO()
) {
  const productionOrders = orders.filter((o) => !o.isTest);
  const validOrders = productionOrders.filter((o) => o.status !== 'Dibatalkan');
  const completedOrders = productionOrders.filter((o) => o.status === 'Selesai');

  const totalRevenue = completedOrders.reduce((sum, o) => sum + o.totalPrice, 0);
  const pipelineRevenue = validOrders.reduce((sum, o) => sum + o.totalPrice, 0);
  const collectedRevenue = validOrders.reduce((sum, o) => sum + (o.paidAmount ?? 0), 0);
  const outstandingReceivable = validOrders.reduce(
    (sum, o) => sum + Math.max(0, o.totalPrice - (o.paidAmount ?? 0)),
    0
  );
  const completedOperationalCost = completedOrders.reduce(
    (sum, o) => sum + (o.operationalCost ?? 0),
    0
  );
  const completedTechnicianFee = completedOrders.reduce(
    (sum, o) => sum + (o.technicianFee ?? 0),
    0
  );
  const totalOperationalCost = validOrders.reduce(
    (sum, o) => sum + (o.operationalCost ?? 0),
    0
  );
  const totalTechnicianFee = validOrders.reduce(
    (sum, o) => sum + (o.technicianFee ?? 0),
    0
  );
  const completedNetProfit =
    totalRevenue - completedOperationalCost - completedTechnicianFee;
  const pipelineNetProfit =
    pipelineRevenue - totalOperationalCost - totalTechnicianFee;
  const unpaidCount = validOrders.filter((o) => o.paymentStatus !== 'Lunas').length;

  const customersWithValid = customers.filter((c) =>
    c.timeline.some((t) => t.order.status !== 'Dibatalkan')
  );
  const repeatCustomersCount = customersWithValid.filter(
    (c) =>
      c.timeline.filter((t) => t.order.status !== 'Dibatalkan').length >= 2 ||
      c.timeline.some((t) => t.order.leadSource === 'Langganan/Repeat')
  ).length;

  const repeatOrderRate =
    customersWithValid.length > 0
      ? Math.round((repeatCustomersCount / customersWithValid.length) * 100)
      : 0;

  const followUpDueCount = customers.filter(
    (c) => c.followUpStatus === 'Jatuh Tempo' || c.followUpStatus === 'Perlu Follow-Up'
  ).length;

  const overdueCount = customers.filter(
    (c) => c.followUpStatus === 'Jatuh Tempo'
  ).length;

  // Dynamic service categories (active + archived categories that have historical orders)
  const categoryStats: CategoryPerformanceItem[] = tariffs
    .filter((t) => t.isActive !== false || validOrders.some((o) => o.categoryId === t.id))
    .map((t) => {
      const catOrders = validOrders.filter((o) => o.categoryId === t.id);
      const catCompleted = catOrders.filter((o) => o.status === 'Selesai');
      return {
        categoryId: t.id,
        code: t.code,
        name: t.name,
        shortName: t.shortName,
        iconKey: t.iconKey,
        isActive: t.isActive !== false,
        orderCount: catOrders.length,
        completedCount: catCompleted.length,
        revenue: catOrders.reduce((sum, o) => sum + o.totalPrice, 0),
      };
    });

  // Omnichannel lead source breakdown
  const sources: LeadSource[] = [...CANONICAL_LEAD_SOURCES];
  const leadBreakdown: LeadSourceBreakdownItem[] = sources.map((src) => {
    const srcOrders = validOrders.filter((o) => o.leadSource === src);
    const count = srcOrders.length;
    const revenue = srcOrders.reduce((sum, o) => sum + o.totalPrice, 0);
    const percentage =
      validOrders.length > 0 ? Math.round((count / validOrders.length) * 100) : 0;
    return { source: src, count, revenue, percentage };
  });

  // Daily trend (last 14 days ending todayISO)
  const dailyTrend: { label: string; dateISO: string; revenue: number; count: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const dISO = addDaysISO(todayISO, -i);
    const dayOrders = validOrders.filter((o) => o.date === dISO);
    const [, m, d] = dISO.split('-');
    dailyTrend.push({
      label: `${d}/${m}`,
      dateISO: dISO,
      revenue: dayOrders.reduce((sum, o) => sum + o.totalPrice, 0),
      count: dayOrders.length,
    });
  }

  // Monthly trend (last 6 months ending current month)
  const [curYear, curMonth] = todayISO.split('-').map(Number);
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  const monthlyTrend: { label: string; monthKey: string; revenue: number; count: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(curYear, (curMonth || 1) - 1 - i, 1);
    const y = dt.getFullYear();
    const m = dt.getMonth() + 1;
    const key = `${y}-${String(m).padStart(2, '0')}`;
    const mOrders = validOrders.filter((o) => o.date.startsWith(key));
    monthlyTrend.push({
      label: `${monthNames[m - 1]} ${String(y).slice(2)}`,
      monthKey: key,
      revenue: mOrders.reduce((sum, o) => sum + o.totalPrice, 0),
      count: mOrders.length,
    });
  }

  return {
    totalRevenue,
    pipelineRevenue,
    collectedRevenue,
    outstandingReceivable,
    completedOperationalCost,
    completedTechnicianFee,
    totalOperationalCost,
    totalTechnicianFee,
    completedNetProfit,
    pipelineNetProfit,
    unpaidCount,
    totalOrdersCount: productionOrders.length,
    validOrdersCount: validOrders.length,
    completedOrdersCount: completedOrders.length,
    repeatOrderRate,
    repeatCustomersCount,
    totalCustomersCount: customersWithValid.length,
    followUpDueCount,
    overdueCount,
    categoryStats,
    leadBreakdown,
    dailyTrend,
    monthlyTrend,
  };
}
