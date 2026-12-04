import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  MessageCircle,
  Repeat,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import {
  CustomerRecord,
  ServiceCategoryId,
  ServiceOrder,
} from '../types';
import {
  buildWhatsAppFollowUpUrl,
  formatCompactRupiah,
  formatDateID,
  formatRupiah,
} from '../utils/format';
import { CategoryPerformanceItem, LeadSourceBreakdownItem } from '../utils/crm';
import {
  CategoryDonutOverview,
  LeadSourceDonutChart,
  RevenueAreaChart,
} from './charts/AnalyticsCharts';
import { ServiceCategoryIcon } from './icons/KsbIcons';
import {
  DashboardMemphisHero,
  MemphisDotCluster,
  MemphisSquiggle,
  MemphisZigzag,
} from './MemphisShowcase';
import { FollowUpStatusBadge, OrderStatusBadge } from './StatusBadge';

interface DashboardAnalyticsProps {
  analytics: {
    totalRevenue: number;
    pipelineRevenue: number;
    collectedRevenue: number;
    outstandingReceivable: number;
    completedOperationalCost: number;
    completedTechnicianFee: number;
    totalOperationalCost: number;
    totalTechnicianFee: number;
    completedNetProfit: number;
    pipelineNetProfit: number;
    unpaidCount: number;
    totalOrdersCount: number;
    validOrdersCount: number;
    completedOrdersCount: number;
    repeatOrderRate: number;
    repeatCustomersCount: number;
    totalCustomersCount: number;
    followUpDueCount: number;
    overdueCount: number;
    categoryStats: CategoryPerformanceItem[];
    leadBreakdown: LeadSourceBreakdownItem[];
    dailyTrend: { label: string; dateISO: string; revenue: number; count: number }[];
    monthlyTrend: { label: string; monthKey: string; revenue: number; count: number }[];
  };
  orders: ServiceOrder[];
  customers: CustomerRecord[];
  todayISO: string;
  activeServicesCount: number;
  onSelectCustomer: (customer: CustomerRecord) => void;
  onEditOrder: (order: ServiceOrder) => void;
  onFilterOrdersByCategory: (categoryId: ServiceCategoryId) => void;
  onNavigateToCRM: () => void;
  onNavigateToSchedule: () => void;
  onOpenNewOrder: () => void;
}

const PROGRESS_BAR_COLORS = [
  'bg-[var(--memphis-pink)]',
  'bg-[var(--memphis-mint)]',
  'bg-[var(--memphis-plum)]',
  'bg-[var(--memphis-yellow)]',
];

export function DashboardAnalytics({
  analytics,
  orders,
  customers,
  todayISO,
  activeServicesCount,
  onSelectCustomer,
  onEditOrder,
  onFilterOrdersByCategory,
  onNavigateToCRM,
  onNavigateToSchedule,
  onOpenNewOrder,
}: DashboardAnalyticsProps) {
  const [catMetric, setCatMetric] = useState<'revenue' | 'count'>('revenue');
  const [trendMode, setTrendMode] = useState<'daily' | 'monthly'>('daily');
  const [showAllCatsMobile, setShowAllCatsMobile] = useState(false);

  const sortedCategoryStats = useMemo(() => {
    return [...analytics.categoryStats].sort((a, b) =>
      catMetric === 'revenue'
        ? b.revenue - a.revenue
        : b.orderCount - a.orderCount
    );
  }, [analytics.categoryStats, catMetric]);

  const maxCatValue = useMemo(() => {
    const vals = sortedCategoryStats.map((c) =>
      catMetric === 'revenue' ? c.revenue : c.orderCount
    );
    return Math.max(1, ...vals);
  }, [sortedCategoryStats, catMetric]);

  const trendData = trendMode === 'daily' ? analytics.dailyTrend : analytics.monthlyTrend;

  const todayOrders = useMemo(
    () =>
      orders
        .filter((o) => o.date === todayISO && o.status !== 'Dibatalkan')
        .sort((a, b) => (a.time || '09:00').localeCompare(b.time || '09:00')),
    [orders, todayISO]
  );

  const urgentFollowUps = useMemo(
    () =>
      customers
        .filter(
          (c) =>
            c.followUpStatus === 'Jatuh Tempo' ||
            c.followUpStatus === 'Perlu Follow-Up'
        )
        .slice(0, 6),
    [customers]
  );

  return (
    <div className="space-y-6">
      {/* Memphis Operational Hero & Quick-Portal Spotlight */}
      <DashboardMemphisHero
        todayISO={todayISO}
        todayScheduleCount={todayOrders.length}
        activeServicesCount={activeServicesCount}
        collectedRevenue={analytics.collectedRevenue}
        followUpDueCount={analytics.followUpDueCount}
        onOpenNewOrder={onOpenNewOrder}
        onNavigateToSchedule={onNavigateToSchedule}
        onNavigateToCRM={onNavigateToCRM}
      />

      {/* 4 Non-Uniform Asymmetric Memphis KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Cream + Squiggle */}
        <div
          className="relative overflow-hidden rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-5"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-xs font-bold uppercase tracking-wide text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Kas Masuk & Piutang
            </span>
            <TrendingUp className="h-5 w-5 text-[var(--memphis-pink)]" />
          </div>
          <div
            className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-[var(--memphis-plum)] tabular-nums"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            {formatRupiah(analytics.collectedRevenue)}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--memphis-plum)]">
            <span className="tabular-nums">
              Piutang{' '}
              <strong style={{ fontFamily: 'var(--memphis-font-display)' }}>
                {formatCompactRupiah(analytics.outstandingReceivable)}
              </strong>{' '}
              · {analytics.unpaidCount} belum lunas
            </span>
            <MemphisSquiggle className="h-3.5 w-14 shrink-0" stroke="var(--memphis-mint)" strokeWidth={4} />
          </div>
        </div>

        {/* Card 2: Mint + Slight Counter-Tilt */}
        <div
          className="relative overflow-hidden rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] p-4 sm:p-5 lg:-rotate-[0.8deg]"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-xs font-bold uppercase tracking-wide text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Omzet & Laba Bersih
            </span>
            <CheckCircle2 className="h-5 w-5 text-[var(--memphis-plum)]" />
          </div>
          <div
            className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-[var(--memphis-plum)] tabular-nums"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            {formatRupiah(analytics.totalRevenue)}
          </div>
          <div className="mt-2 space-y-0.5 text-xs font-semibold text-[var(--memphis-plum)]">
            <div>
              Laba Bersih:{' '}
              <span className="tabular-nums font-bold" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                {formatCompactRupiah(analytics.completedNetProfit)}
              </span>{' '}
              · Modal & Fee{' '}
              <span className="tabular-nums font-bold" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                {formatCompactRupiah(
                  analytics.completedOperationalCost + analytics.completedTechnicianFee
                )}
              </span>
            </div>
            <div>
              <span className="tabular-nums" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                {analytics.completedOrdersCount}/{analytics.totalOrdersCount}
              </span>{' '}
              selesai · pipeline{' '}
              <span className="tabular-nums font-bold" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                {formatCompactRupiah(analytics.pipelineRevenue)}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Yellow + Dot Accent + Slight Tilt */}
        <div
          className="relative overflow-hidden rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] p-4 sm:p-5 lg:rotate-[0.8deg]"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <MemphisDotCluster className="pointer-events-none absolute -bottom-2 -right-2 h-11 w-11 opacity-35" />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span
              className="text-xs font-bold uppercase tracking-wide text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Tingkat Repeat Order
            </span>
            <Repeat className="h-5 w-5 text-[var(--memphis-plum)]" />
          </div>
          <div
            className="relative z-10 mt-2 text-[28px] font-bold leading-tight tracking-tight text-[var(--memphis-plum)] tabular-nums"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            {analytics.repeatOrderRate}%
          </div>
          <div className="relative z-10 mt-2 text-xs font-semibold text-[var(--memphis-plum)]">
            <span className="tabular-nums font-bold" style={{ fontFamily: 'var(--memphis-font-display)' }}>
              {analytics.repeatCustomersCount}
            </span>{' '}
            dari{' '}
            <span className="tabular-nums font-bold" style={{ fontFamily: 'var(--memphis-font-display)' }}>
              {analytics.totalCustomersCount}
            </span>{' '}
            pelanggan repeat
          </div>
        </div>

        {/* Card 4: Plum High-Contrast + Pink Shadow + Yellow CTA */}
        <div
          className="relative flex flex-col justify-between overflow-hidden rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] p-4 text-[var(--memphis-cream)] sm:p-5"
          style={{ boxShadow: 'var(--memphis-shadow-pop)' }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-bold uppercase tracking-wide text-[var(--memphis-cream)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Perlu Follow-Up
              </span>
              <BellRing className="h-5 w-5 text-[var(--memphis-yellow)]" />
            </div>
            <div
              className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-[var(--memphis-yellow)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {analytics.followUpDueCount}{' '}
              <span className="text-sm font-semibold text-[var(--memphis-cream)]">
                pelanggan
              </span>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--memphis-cream)]">
              {analytics.overdueCount} jatuh tempo
            </span>
            <button
              type="button"
              onClick={onNavigateToCRM}
              className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-cream)] bg-[var(--memphis-yellow)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              <span>Buka CRM</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Today's Dispatch Snapshot & Workflow Strip */}
      <section
        className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-5"
        style={{ boxShadow: 'var(--memphis-shadow-md)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[2.5px] border-[var(--memphis-plum)] pb-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]">
              <CalendarClock className="h-4 w-4" />
            </span>
            <h2
              className="text-[20px] font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Jadwal Lapangan Hari Ini ({formatDateID(todayISO)})
            </h2>
            <span
              className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-2.5 py-0.5 text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {todayOrders.length} tugas
            </span>
          </div>

          <button
            type="button"
            onClick={onNavigateToSchedule}
            className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
            style={{
              fontFamily: 'var(--memphis-font-display)',
              boxShadow: '3px 3px 0 0 var(--memphis-plum)',
            }}
          >
            <span>Papan Jadwal & Teknisi</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {todayOrders.length === 0 ? (
          <div className="py-6 text-center text-sm font-medium text-[var(--memphis-plum)]/80">
            Belum ada order terjadwal untuk hari ini. Klik &ldquo;Tambah Order&rdquo; untuk menjadwalkan teknisi.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {todayOrders.slice(0, 6).map((ord, idx) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => onEditOrder(ord)}
                className={`memphis-interactive memphis-focus flex min-h-[44px] items-start gap-3 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] p-3.5 text-left ${
                  idx % 3 === 1 ? 'bg-[var(--memphis-yellow)]/35' : 'bg-[var(--memphis-cream)]'
                }`}
                style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]">
                  <ServiceCategoryIcon
                    categoryId={ord.categoryId}
                    className="h-5 w-5"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                      style={{ fontFamily: 'var(--memphis-font-display)' }}
                    >
                      {ord.time || '--:--'} · {ord.invoiceNumber}
                    </span>
                    <OrderStatusBadge status={ord.status} />
                  </div>
                  <div
                    className="mt-1 truncate text-sm font-bold text-[var(--memphis-plum)]"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {ord.customerName}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs font-medium text-[var(--memphis-plum)]/80">
                    <Wrench className="h-3.5 w-3.5 shrink-0 text-[var(--memphis-plum)]" />
                    <span className="truncate">
                      {ord.technicianName || 'Belum assign teknisi'}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Main Analytics Grid: Category Donut + Lead Sources Donut & Trend Area */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Category Performance */}
        <div
          className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-6 xl:col-span-7"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-[2.5px] border-[var(--memphis-plum)] pb-4">
            <div>
              <h2
                className="text-[20px] font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Performa Kategori Jasa ({analytics.categoryStats.length} Layanan)
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/75">
                Proporsi diagram lingkaran & detail tiap kategori layanan
              </p>
            </div>
            <div className="inline-flex rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-1">
              <button
                type="button"
                onClick={() => setCatMetric('revenue')}
                className={`memphis-focus min-h-[44px] rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-all duration-300 ease-[var(--memphis-ease)] ${
                  catMetric === 'revenue'
                    ? 'border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                    : 'text-[var(--memphis-plum)]/75 hover:text-[var(--memphis-plum)]'
                }`}
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Omzet (Rp)
              </button>
              <button
                type="button"
                onClick={() => setCatMetric('count')}
                className={`memphis-focus min-h-[44px] rounded-lg px-3.5 text-xs font-bold whitespace-nowrap transition-all duration-300 ease-[var(--memphis-ease)] ${
                  catMetric === 'count'
                    ? 'border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                    : 'text-[var(--memphis-plum)]/75 hover:text-[var(--memphis-plum)]'
                }`}
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Jumlah Order
              </button>
            </div>
          </div>

          <CategoryDonutOverview
            categoryStats={analytics.categoryStats}
            metric={catMetric}
            onSelectCategory={onFilterOrdersByCategory}
          />

          <div className="mt-5 space-y-2">
            {sortedCategoryStats.map((cat, idx) => {
              const val = catMetric === 'revenue' ? cat.revenue : cat.orderCount;
              const pct = Math.round((val / maxCatValue) * 100);
              const hiddenOnMobile = !showAllCatsMobile && idx >= 6;
              const barColor = PROGRESS_BAR_COLORS[idx % PROGRESS_BAR_COLORS.length];

              return (
                <button
                  key={cat.categoryId}
                  type="button"
                  onClick={() => onFilterOrdersByCategory(cat.categoryId)}
                  className={`memphis-focus group min-h-[44px] w-full rounded-xl border-2 border-transparent px-2.5 py-2 text-left transition-all duration-300 ease-[var(--memphis-ease)] hover:border-[var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]/25 ${
                    hiddenOnMobile ? 'hidden md:block' : 'block'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]">
                        <ServiceCategoryIcon
                          categoryId={cat.categoryId}
                          iconKey={cat.iconKey}
                          className="h-4 w-4"
                        />
                      </span>
                      <span
                        className="text-xs font-bold text-[var(--memphis-plum)]/65 tabular-nums"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {cat.code}
                      </span>
                      <span
                        className="truncate text-sm font-bold text-[var(--memphis-plum)]"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {cat.shortName}
                      </span>
                    </div>
                    <div
                      className="flex shrink-0 items-center gap-2.5 tabular-nums"
                      style={{ fontFamily: 'var(--memphis-font-display)' }}
                    >
                      <span className="hidden text-xs font-semibold text-[var(--memphis-plum)]/70 sm:inline">
                        {cat.orderCount} order
                      </span>
                      <span className="text-right text-sm font-bold text-[var(--memphis-plum)]">
                        {catMetric === 'revenue'
                          ? formatRupiah(cat.revenue)
                          : `${cat.orderCount}x`}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-sm border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)]">
                    <div
                      className={`h-full transition-all duration-300 ${
                        val > 0 ? barColor : 'bg-transparent'
                      }`}
                      style={{ width: `${val > 0 ? Math.max(pct, 4) : 0}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {sortedCategoryStats.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllCatsMobile((prev) => !prev)}
              className="memphis-interactive memphis-focus mt-3 flex min-h-[44px] w-full items-center justify-center rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-xs font-bold text-[var(--memphis-plum)] md:hidden"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '3px 3px 0 0 var(--memphis-plum)',
              }}
            >
              {showAllCatsMobile
                ? 'Ringkas daftar (Top 6)'
                : `Lihat semua ${sortedCategoryStats.length} kategori (${sortedCategoryStats.length - 6} lainnya)`}
            </button>
          )}
        </div>

        {/* Right Column: Lead Distribution Donut + Revenue Area Chart */}
        <div className="flex flex-col gap-6 xl:col-span-5">
          <div
            className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-5"
            style={{ boxShadow: 'var(--memphis-shadow-md)' }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2
                  className="text-[20px] font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  Distribusi Sumber Lead
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/75">
                  Efektivitas WhatsApp, Sosial Media, Website & Repeat Order
                </p>
              </div>
              <MemphisZigzag className="h-5 w-14 shrink-0" stroke="var(--memphis-pink)" />
            </div>

            <LeadSourceDonutChart
              leadBreakdown={analytics.leadBreakdown}
              totalValidOrders={analytics.validOrdersCount}
            />
          </div>

          <div
            className="flex-1 rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-5"
            style={{ boxShadow: 'var(--memphis-shadow-md)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  className="text-[20px] font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  Tren Pendapatan
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/75">
                  {trendMode === 'daily'
                    ? '14 hari terakhir (ketuk titik untuk detail)'
                    : '6 bulan terakhir (ketuk titik untuk detail)'}
                </p>
              </div>
              <div className="inline-flex rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-1">
                <button
                  type="button"
                  onClick={() => setTrendMode('daily')}
                  className={`memphis-focus min-h-[44px] rounded-lg px-3 text-xs font-bold transition-all duration-300 ease-[var(--memphis-ease)] ${
                    trendMode === 'daily'
                      ? 'border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                      : 'text-[var(--memphis-plum)]/75 hover:text-[var(--memphis-plum)]'
                  }`}
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  Harian
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMode('monthly')}
                  className={`memphis-focus min-h-[44px] rounded-lg px-3 text-xs font-bold transition-all duration-300 ease-[var(--memphis-ease)] ${
                    trendMode === 'monthly'
                      ? 'border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                      : 'text-[var(--memphis-plum)]/75 hover:text-[var(--memphis-plum)]'
                  }`}
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  Bulanan
                </button>
              </div>
            </div>

            <RevenueAreaChart data={trendData} mode={trendMode} />
          </div>
        </div>
      </section>

      {/* Priority Follow-Up Queue */}
      <section
        className="overflow-hidden rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]"
        style={{ boxShadow: 'var(--memphis-shadow-md)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-5 py-4">
          <div>
            <h2
              className="text-[20px] font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Antrean Prioritas Follow-Up WhatsApp
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/85">
              Pelanggan yang mendekati atau melewati siklus ideal layanan terakhirnya
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToCRM}
            className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
            style={{
              fontFamily: 'var(--memphis-font-display)',
              boxShadow: '2px 2px 0 0 var(--memphis-plum)',
            }}
          >
            <span>Lihat semua pelanggan</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {urgentFollowUps.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm font-medium text-[var(--memphis-plum)]/80">
            Semua pelanggan berada dalam siklus layanan yang aman atau sudah terjadwal.
          </div>
        ) : (
          <>
            {/* Mobile Follow-Up Cards (< md) */}
            <div className="divide-y-2 divide-[var(--memphis-plum)] md:hidden">
              {urgentFollowUps.map((cust) => {
                const wa = buildWhatsAppFollowUpUrl({
                  phone: cust.phone,
                  customerName: cust.name,
                  lastCategoryName: cust.lastCategoryName,
                  lastOrderDate: cust.lastOrderDate,
                  daysSinceLast: cust.daysSinceLastOrder,
                  recommendedNextDate: cust.recommendedNextDate,
                });
                return (
                  <div
                    key={cust.key}
                    onClick={() => onSelectCustomer(cust)}
                    className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-[var(--memphis-yellow)]/20"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]">
                        <ServiceCategoryIcon
                          categoryId={cust.lastCategoryId}
                          className="h-5 w-5"
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="truncate text-sm font-bold text-[var(--memphis-plum)]"
                            style={{ fontFamily: 'var(--memphis-font-display)' }}
                          >
                            {cust.name}
                          </span>
                          <FollowUpStatusBadge status={cust.followUpStatus} />
                        </div>
                        <div className="mt-1 truncate text-xs font-medium text-[var(--memphis-plum)]/80">
                          {cust.lastCategoryName} ·{' '}
                          <span
                            className="font-bold tabular-nums"
                            style={{ fontFamily: 'var(--memphis-font-display)' }}
                          >
                            +{cust.daysSinceLastOrder} hr
                          </span>
                        </div>
                      </div>
                    </div>
                    <a
                      href={wa.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="memphis-interactive memphis-focus inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
                      style={{
                        fontFamily: 'var(--memphis-font-display)',
                        boxShadow: '2px 2px 0 0 var(--memphis-plum)',
                      }}
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>WA</span>
                    </a>
                  </div>
                );
              })}
            </div>

            {/* Desktop Follow-Up Table (md+) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]">
                    <th className="px-5 py-3 font-bold">Pelanggan</th>
                    <th className="px-4 py-3 font-bold">Layanan Terakhir</th>
                    <th className="px-4 py-3 text-right font-bold">Jeda</th>
                    <th className="px-4 py-3 font-bold">Rekomendasi Servis</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-5 py-3 text-right font-bold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-[var(--memphis-plum)]/25">
                  {urgentFollowUps.map((cust) => {
                    const wa = buildWhatsAppFollowUpUrl({
                      phone: cust.phone,
                      customerName: cust.name,
                      lastCategoryName: cust.lastCategoryName,
                      lastOrderDate: cust.lastOrderDate,
                      daysSinceLast: cust.daysSinceLastOrder,
                      recommendedNextDate: cust.recommendedNextDate,
                    });
                    return (
                      <tr
                        key={cust.key}
                        onClick={() => onSelectCustomer(cust)}
                        className="cursor-pointer transition-colors hover:bg-[var(--memphis-yellow)]/25"
                      >
                        <td className="px-5 py-3">
                          <div
                            className="text-sm font-bold text-[var(--memphis-plum)]"
                            style={{ fontFamily: 'var(--memphis-font-display)' }}
                          >
                            {cust.name}
                          </div>
                          <div className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/75 tabular-nums">
                            {cust.phone}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]">
                              <ServiceCategoryIcon
                                categoryId={cust.lastCategoryId}
                                className="h-4 w-4"
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="max-w-[200px] truncate font-bold text-[var(--memphis-plum)]">
                                {cust.lastCategoryName}
                              </div>
                              <div className="mt-0.5 text-[11px] font-medium text-[var(--memphis-plum)]/75 tabular-nums">
                                {formatDateID(cust.lastOrderDate)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td
                          className="px-4 py-3 text-right tabular-nums"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          <span className="text-sm font-bold text-[var(--memphis-plum)]">
                            +{cust.daysSinceLastOrder} hr
                          </span>
                          <div className="text-[11px] font-medium text-[var(--memphis-plum)]/75">
                            siklus {cust.repeatCycleDays} hr
                          </div>
                        </td>
                        <td
                          className="px-4 py-3 font-bold text-[var(--memphis-plum)] tabular-nums"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {formatDateID(cust.recommendedNextDate)}
                        </td>
                        <td className="px-4 py-3">
                          <FollowUpStatusBadge status={cust.followUpStatus} />
                        </td>
                        <td
                          className="px-5 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <a
                            href={wa.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] whitespace-nowrap"
                            style={{
                              fontFamily: 'var(--memphis-font-display)',
                              boxShadow: '2px 2px 0 0 var(--memphis-plum)',
                            }}
                          >
                            <MessageCircle className="h-4 w-4" />
                            <span>Follow-Up WA</span>
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
