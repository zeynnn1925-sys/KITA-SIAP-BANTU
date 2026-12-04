import { useEffect, useMemo, useState } from 'react';
import {
  Columns3,
  Download,
  Filter,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  CANONICAL_LEAD_SOURCES,
  CANONICAL_ORDER_STATUSES,
  DatePeriodFilter,
  LeadSource,
  OrderStatus,
  ServiceCategoryId,
  ServiceOrder,
  ServiceTariffCategory,
} from '../types';
import {
  addDaysISO,
  exportOrdersToCSV,
  formatDateID,
  formatPhoneDisplay,
  formatRupiah,
} from '../utils/format';
import { EmptyStateScene, ServiceCategoryIcon } from './icons/KsbIcons';
import { LeadSourceBadge, PaymentStatusBadge } from './StatusBadge';

interface OrdersTableProps {
  orders: ServiceOrder[];
  tariffs: ServiceTariffCategory[];
  todayISO: string;
  initialCategoryFilter?: ServiceCategoryId | 'all';
  onClearInitialCategoryFilter?: () => void;
  onEditOrder: (order: ServiceOrder) => void;
  onOpenInvoice: (order: ServiceOrder) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
  onClearTestOrders?: () => Promise<void> | void;
  onNewOrder: () => void;
}

const ORDER_STATUSES: OrderStatus[] = [...CANONICAL_ORDER_STATUSES];
const LEAD_SOURCES: LeadSource[] = [...CANONICAL_LEAD_SOURCES];

const INLINE_STATUS_CLASSES: Record<OrderStatus, string> = {
  'Baru Masuk':
    'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
  Dijadwalkan:
    'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
  Dikerjakan:
    'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)] border-[var(--memphis-plum)]',
  Selesai:
    'bg-[var(--memphis-mint)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
  Dibatalkan:
    'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]/75 border-[var(--memphis-pink)]',
};

const COLUMNS_STORAGE_KEY = 'ksb_orders_columns_v1';

interface OrderColumnVisibility {
  area: boolean;
  technician: boolean;
  lead: boolean;
  payment: boolean;
}

const DEFAULT_COLUMNS: OrderColumnVisibility = {
  area: true,
  technician: true,
  lead: true,
  payment: true,
};

function loadColumns(): OrderColumnVisibility {
  try {
    const raw = localStorage.getItem(COLUMNS_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_COLUMNS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_COLUMNS;
}

type QuickSegment = 'all' | 'Baru Masuk' | 'Dijadwalkan' | 'Dikerjakan' | 'unpaid';

export function OrdersTable({
  orders,
  tariffs,
  todayISO,
  initialCategoryFilter = 'all',
  onClearInitialCategoryFilter,
  onEditOrder,
  onOpenInvoice,
  onUpdateStatus,
  onClearTestOrders,
  onNewOrder,
}: OrdersTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategoryId | 'all'>(
    initialCategoryFilter
  );
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [quickSegment, setQuickSegment] = useState<QuickSegment>('all');
  const [leadFilter, setLeadFilter] = useState<LeadSource | 'all'>('all');
  const [periodFilter, setPeriodFilter] = useState<DatePeriodFilter>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [columns, setColumns] = useState<OrderColumnVisibility>(() =>
    loadColumns()
  );
  const [colMenuOpen, setColMenuOpen] = useState(false);

  const iconKeyMap = useMemo(() => {
    const map = new Map<string, ServiceTariffCategory['iconKey']>();
    for (const t of tariffs) map.set(t.id, t.iconKey);
    return map;
  }, [tariffs]);

  useEffect(() => {
    if (initialCategoryFilter !== 'all') {
      setCategoryFilter(initialCategoryFilter);
      onClearInitialCategoryFilter?.();
    }
  }, [initialCategoryFilter, onClearInitialCategoryFilter]);

  const toggleColumn = (key: keyof OrderColumnVisibility) => {
    setColumns((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const testOrdersCount = useMemo(
    () => orders.filter((o) => o.isTest).length,
    [orders]
  );

  const segmentCounts = useMemo(() => {
    return {
      all: orders.length,
      'Baru Masuk': orders.filter((o) => o.status === 'Baru Masuk').length,
      Dijadwalkan: orders.filter((o) => o.status === 'Dijadwalkan').length,
      Dikerjakan: orders.filter((o) => o.status === 'Dikerjakan').length,
      unpaid: orders.filter(
        (o) => o.status !== 'Dibatalkan' && o.paymentStatus !== 'Lunas'
      ).length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const weekAgo = addDaysISO(todayISO, -7);
    const monthAgo = addDaysISO(todayISO, -30);
    const monthPrefix = todayISO.slice(0, 7);

    return [...orders]
      .filter((ord) => {
        if (quickSegment === 'unpaid') {
          if (ord.status === 'Dibatalkan' || ord.paymentStatus === 'Lunas') {
            return false;
          }
        } else if (quickSegment !== 'all' && ord.status !== quickSegment) {
          return false;
        }
        if (categoryFilter !== 'all' && ord.categoryId !== categoryFilter) {
          return false;
        }
        if (statusFilter !== 'all' && ord.status !== statusFilter) {
          return false;
        }
        if (leadFilter !== 'all' && ord.leadSource !== leadFilter) {
          return false;
        }
        if (periodFilter === 'today' && ord.date !== todayISO) {
          return false;
        }
        if (periodFilter === '7d' && ord.date < weekAgo) {
          return false;
        }
        if (periodFilter === '30d' && ord.date < monthAgo) {
          return false;
        }
        if (periodFilter === 'month' && !ord.date.startsWith(monthPrefix)) {
          return false;
        }
        if (periodFilter === 'custom') {
          if (customFrom && ord.date < customFrom) return false;
          if (customTo && ord.date > customTo) return false;
        }
        if (q) {
          const hay = [
            ord.invoiceNumber,
            ord.trackingCode ?? '',
            ord.customerName,
            ord.customerPhone,
            ord.area,
            ord.address,
            ord.categoryName,
            ord.customServiceName ?? '',
            ord.specLabel,
            ord.technicianName ?? '',
            ord.campaignTag ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const da = `${a.date}T${a.time || '00:00'}`;
        const db = `${b.date}T${b.time || '00:00'}`;
        return db.localeCompare(da);
      });
  }, [
    orders,
    quickSegment,
    searchQuery,
    categoryFilter,
    statusFilter,
    leadFilter,
    periodFilter,
    customFrom,
    customTo,
    todayISO,
  ]);

  const filteredRevenue = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.status !== 'Dibatalkan')
        .reduce((sum, o) => sum + o.totalPrice, 0),
    [filteredOrders]
  );

  const hasActiveFilter =
    quickSegment !== 'all' ||
    searchQuery !== '' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all' ||
    leadFilter !== 'all' ||
    periodFilter !== 'all';

  const resetFilters = () => {
    setQuickSegment('all');
    setSearchQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setLeadFilter('all');
    setPeriodFilter('all');
    setCustomFrom('');
    setCustomTo('');
  };

  return (
    <div className="space-y-4">
      {/* Quick Operational Segments */}
      <div className="flex gap-2 overflow-x-auto pb-1.5">
        {(
          [
            { id: 'all', label: 'Semua Order' },
            { id: 'Baru Masuk', label: 'Baru Masuk' },
            { id: 'Dijadwalkan', label: 'Dijadwalkan' },
            { id: 'Dikerjakan', label: 'Dikerjakan' },
            { id: 'unpaid', label: 'Belum Lunas' },
          ] as { id: QuickSegment; label: string }[]
        ).map((seg) => {
          const active = quickSegment === seg.id;
          return (
            <button
              key={seg.id}
              type="button"
              onClick={() => setQuickSegment(seg.id)}
              className={`memphis-interactive memphis-focus inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] px-3.5 text-xs font-bold ${
                active
                  ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                  : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] hover:bg-[var(--memphis-mint)]/35'
              }`}
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: active ? '3px 3px 0 0 var(--memphis-plum)' : 'none',
              }}
            >
              <span>{seg.label}</span>
              <span className="rounded border border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-1.5 py-0.5 text-[11px] font-bold tabular-nums">
                {segmentCounts[seg.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <div
        className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4"
        style={{ boxShadow: 'var(--memphis-shadow-md)' }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[210px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--memphis-plum)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, no WA, invoice KSB-..., kode lacak TRK-..., teknisi, area..."
              className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] pl-9 pr-3 text-xs font-medium text-[var(--memphis-plum)] placeholder:text-[var(--memphis-plum)]/55"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as ServiceCategoryId | 'all')
            }
            className="memphis-focus min-h-[44px] rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
            aria-label="Filter kategori jasa"
          >
            <option value="all">Semua Jasa</option>
            {tariffs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code}. {t.shortName}
                {t.isActive === false ? ' (Arsip)' : ''}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as OrderStatus | 'all')
            }
            className="memphis-focus min-h-[44px] rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
            aria-label="Filter status order"
          >
            <option value="all">Semua Status</option>
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={leadFilter}
            onChange={(e) =>
              setLeadFilter(e.target.value as LeadSource | 'all')
            }
            className="memphis-focus min-h-[44px] rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
            aria-label="Filter sumber lead"
          >
            <option value="all">Semua Lead</option>
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <select
            value={periodFilter}
            onChange={(e) =>
              setPeriodFilter(e.target.value as DatePeriodFilter)
            }
            className="memphis-focus min-h-[44px] rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
            aria-label="Filter periode tanggal"
          >
            <option value="all">Semua Periode</option>
            <option value="today">Hari Ini</option>
            <option value="7d">7 Hari Terakhir</option>
            <option value="30d">30 Hari Terakhir</option>
            <option value="month">Bulan Ini</option>
            <option value="custom">Rentang Custom</option>
          </select>

          {/* Column Visibility Toggle */}
          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setColMenuOpen((prev) => !prev)}
              className={`memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] px-3.5 text-xs font-bold ${
                colMenuOpen
                  ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                  : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
              }`}
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              <Columns3 className="h-4 w-4" />
              <span>Kolom</span>
            </button>

            {colMenuOpen && (
              <div
                className="absolute right-0 top-13 z-20 w-56 rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-2.5"
                style={{ boxShadow: 'var(--memphis-shadow-md)' }}
              >
                <div
                  className="px-2 py-1 text-xs font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  Tampilkan Kolom Tabel
                </div>
                {(
                  [
                    { key: 'area', label: 'Area Pelanggan' },
                    { key: 'technician', label: 'Teknisi / Mitra' },
                    { key: 'lead', label: 'Sumber Lead' },
                    { key: 'payment', label: 'Status Pembayaran' },
                  ] as { key: keyof OrderColumnVisibility; label: string }[]
                ).map((col) => (
                  <label
                    key={col.key}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]/35"
                  >
                    <input
                      type="checkbox"
                      checked={columns[col.key]}
                      onChange={() => toggleColumn(col.key)}
                      className="h-4 w-4 rounded border-2 border-[var(--memphis-plum)] accent-[var(--memphis-plum)]"
                    />
                    <span>{col.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => exportOrdersToCSV(filteredOrders, 'ksb-orders-filtered')}
            className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] whitespace-nowrap"
            style={{
              fontFamily: 'var(--memphis-font-display)',
              boxShadow: '2px 2px 0 0 var(--memphis-plum)',
            }}
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>

          {testOrdersCount > 0 && onClearTestOrders && (
            <button
              type="button"
              onClick={() => onClearTestOrders()}
              className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3.5 text-xs font-bold text-[var(--memphis-yellow)] whitespace-nowrap"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '2px 2px 0 0 var(--memphis-pink)',
              }}
            >
              <Trash2 className="h-4 w-4 text-[var(--memphis-pink)]" />
              <span>Bersihkan Data Uji ({testOrdersCount})</span>
            </button>
          )}
        </div>

        {periodFilter === 'custom' && (
          <div className="mt-3 flex flex-wrap items-center gap-2.5 border-t-2 border-[var(--memphis-plum)] pt-3 text-xs font-semibold">
            <Filter className="h-4 w-4 text-[var(--memphis-plum)]" />
            <span>Dari:</span>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 text-xs font-bold"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            />
            <span>Sampai:</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 text-xs font-bold"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            />
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--memphis-plum)]/25 pt-3 text-xs font-medium text-[var(--memphis-plum)]">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Menampilkan{' '}
              <strong
                className="font-bold tabular-nums"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {filteredOrders.length}
              </strong>{' '}
              dari{' '}
              <span
                className="font-bold tabular-nums"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {orders.length}
              </span>{' '}
              order
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Total Nilai:{' '}
              <strong
                className="font-bold tabular-nums"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {formatRupiah(filteredRevenue)}
              </strong>
            </span>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="memphis-focus inline-flex min-h-[44px] items-center gap-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              <X className="h-3.5 w-3.5" />
              <span>Reset filter</span>
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredOrders.length === 0 ? (
        <div
          className="memphis-pattern-dots flex flex-col items-center justify-center rounded-[20px] border-[3px] border-[var(--memphis-plum)] px-6 py-14 text-center"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-6">
            <EmptyStateScene variant="orders" className="mx-auto mb-3 h-16 w-20" />
            <p
              className="text-base font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Belum ada order yang cocok dengan filter
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs font-medium text-[var(--memphis-plum)]/80">
              Ubah kata kunci pencarian atau tambah order baru dari pesan WhatsApp dan TikTok yang masuk.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  Reset Filter
                </button>
              )}
              <button
                type="button"
                onClick={onNewOrder}
                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                }}
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Order</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Non-Uniform Card List (< md) */}
          <div className="space-y-3.5 md:hidden">
            {filteredOrders.map((ord, idx) => {
              const cardBg =
                idx % 3 === 1
                  ? 'bg-[var(--memphis-yellow)]/25'
                  : idx % 3 === 2
                    ? 'bg-[var(--memphis-mint)]/20'
                    : 'bg-[var(--memphis-cream)]';

              return (
                <div
                  key={ord.id}
                  onClick={() => onEditOrder(ord)}
                  className={`rounded-[18px] border-[3px] border-[var(--memphis-plum)] p-4 transition-transform duration-300 ease-[var(--memphis-ease)] active:translate-y-0.5 ${cardBg}`}
                  style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]">
                        <ServiceCategoryIcon
                          categoryId={ord.categoryId}
                          iconKey={iconKeyMap.get(ord.categoryId)}
                          className="h-5 w-5"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                            style={{ fontFamily: 'var(--memphis-font-display)' }}
                          >
                            {ord.invoiceNumber}
                          </span>
                          {ord.isTest && (
                            <span className="rounded border border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--memphis-yellow)]">
                              ORDER UJI
                            </span>
                          )}
                        </div>
                        {ord.trackingCode && (
                          <div className="mt-0.5 font-mono text-[10px] font-bold text-[var(--memphis-plum)]/80">
                            Lacak: {ord.trackingCode}
                          </div>
                        )}
                        <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/75 tabular-nums">
                          {formatDateID(ord.date)} · {ord.time || '--:--'}
                        </div>
                      </div>
                    </div>
                    <PaymentStatusBadge status={ord.paymentStatus} />
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="truncate text-sm font-bold text-[var(--memphis-plum)]"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {ord.customerName}
                      </span>
                      <LeadSourceBadge source={ord.leadSource} />
                    </div>
                    <div className="mt-0.5 truncate text-xs font-medium text-[var(--memphis-plum)]/80">
                      <span className="tabular-nums">
                        {formatPhoneDisplay(ord.customerPhone)}
                      </span>
                      {ord.area ? ` · ${ord.area}` : ''}
                    </div>
                    <div
                      className="mt-2 truncate text-xs font-bold text-[var(--memphis-plum)]"
                      style={{ fontFamily: 'var(--memphis-font-display)' }}
                    >
                      {ord.categoryId === 'jasa_custom' && ord.customServiceName
                        ? `${ord.customServiceName} (Custom)`
                        : ord.categoryName}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[var(--memphis-plum)]/75">
                      {ord.specLabel} · {ord.conditionLabel}
                    </div>
                  </div>

                  <div
                    className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--memphis-plum)]/25 pt-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div>
                      <div
                        className="text-sm font-bold text-[var(--memphis-plum)] tabular-nums"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {formatRupiah(ord.totalPrice)}
                      </div>
                      <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/75">
                        {ord.technicianName || 'Belum ada teknisi'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(ord)}
                        className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        <Receipt className="h-4 w-4" />
                        <span>Invoice</span>
                      </button>

                      <select
                        value={ord.status}
                        onChange={(e) =>
                          onUpdateStatus(ord.id, e.target.value as OrderStatus)
                        }
                        aria-label={`Status order ${ord.invoiceNumber}`}
                        className={`memphis-focus min-h-[44px] rounded-xl border-2 px-3 text-xs font-bold ${INLINE_STATUS_CLASSES[ord.status]}`}
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option
                            key={st}
                            value={st}
                            className="bg-[var(--memphis-cream)] text-[var(--memphis-plum)]"
                          >
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop High-Density Table (md+) */}
          <div
            className="hidden overflow-hidden rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] md:block"
            style={{ boxShadow: 'var(--memphis-shadow-md)' }}
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr
                    className="border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    <th className="px-4 py-3 font-bold">Invoice & Jadwal</th>
                    <th className="px-4 py-3 font-bold">Pelanggan</th>
                    <th className="px-4 py-3 font-bold">Layanan & Kondisi</th>
                    {columns.technician && (
                      <th className="px-4 py-3 font-bold">Teknisi</th>
                    )}
                    {columns.lead && (
                      <th className="px-4 py-3 font-bold">Lead</th>
                    )}
                    <th className="px-4 py-3 text-right font-bold">Tagihan</th>
                    {columns.payment && (
                      <th className="px-4 py-3 font-bold">Pembayaran</th>
                    )}
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 text-right font-bold">Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-[var(--memphis-plum)]/20">
                  {filteredOrders.map((ord) => (
                    <tr
                      key={ord.id}
                      onClick={() => onEditOrder(ord)}
                      className="cursor-pointer transition-colors hover:bg-[var(--memphis-yellow)]/20"
                    >
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="font-bold text-[var(--memphis-plum)] tabular-nums"
                            style={{ fontFamily: 'var(--memphis-font-display)' }}
                          >
                            {ord.invoiceNumber}
                          </span>
                          {ord.isTest && (
                            <span className="rounded border border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--memphis-yellow)]">
                              ORDER UJI
                            </span>
                          )}
                        </div>
                        {ord.trackingCode && (
                          <div className="mt-0.5 font-mono text-[10px] font-bold text-[var(--memphis-plum)]/80">
                            Lacak: {ord.trackingCode}
                          </div>
                        )}
                        <div className="mt-0.5 text-[11px] font-medium text-[var(--memphis-plum)]/75 tabular-nums">
                          {formatDateID(ord.date)} · {ord.time || '--:--'}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <div
                          className="font-bold text-[var(--memphis-plum)]"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {ord.customerName}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--memphis-plum)]/75">
                          <span className="tabular-nums">
                            {formatPhoneDisplay(ord.customerPhone)}
                          </span>
                          {columns.area && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="max-w-[120px] truncate">
                                {ord.area || '-'}
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <div className="flex items-start gap-2">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]">
                            <ServiceCategoryIcon
                              categoryId={ord.categoryId}
                              iconKey={iconKeyMap.get(ord.categoryId)}
                              className="h-4 w-4"
                            />
                          </div>
                          <div className="min-w-0">
                            <div
                              className="max-w-[220px] truncate font-bold text-[var(--memphis-plum)]"
                              style={{ fontFamily: 'var(--memphis-font-display)' }}
                            >
                              {ord.categoryId === 'jasa_custom' &&
                              ord.customServiceName
                                ? `${ord.customServiceName} (Custom)`
                                : ord.categoryName}
                            </div>
                            <div className="mt-0.5 max-w-[220px] truncate text-[11px] font-medium text-[var(--memphis-plum)]/75">
                              {ord.specLabel} · {ord.conditionLabel}
                            </div>
                          </div>
                        </div>
                      </td>

                      {columns.technician && (
                        <td className="px-4 py-3 align-top">
                          {ord.technicianName ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--memphis-plum)]">
                              <Wrench className="h-3.5 w-3.5 text-[var(--memphis-pink)]" />
                              <span className="max-w-[125px] truncate">
                                {ord.technicianName}
                              </span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-[var(--memphis-plum)]/60">
                              Belum assign
                            </span>
                          )}
                        </td>
                      )}

                      {columns.lead && (
                        <td className="px-4 py-3 align-top">
                          <LeadSourceBadge source={ord.leadSource} />
                          {ord.campaignTag && (
                            <div className="mt-1 max-w-[110px] truncate text-[10px] font-bold text-[var(--memphis-plum)]/70">
                              {ord.campaignTag}
                            </div>
                          )}
                        </td>
                      )}

                      <td
                        className="px-4 py-3 text-right align-top tabular-nums"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        <div className="font-bold text-[var(--memphis-plum)]">
                          {formatRupiah(ord.totalPrice)}
                        </div>
                        {ord.discount > 0 && (
                          <div className="mt-0.5 text-[10px] font-semibold text-[var(--memphis-plum)]/70">
                            Disc {formatRupiah(ord.discount)}
                          </div>
                        )}
                      </td>

                      {columns.payment && (
                        <td className="px-4 py-3 align-top">
                          <PaymentStatusBadge status={ord.paymentStatus} />
                          <div className="mt-1 text-[10px] font-semibold text-[var(--memphis-plum)]/75">
                            {ord.paymentMethod}
                          </div>
                        </td>
                      )}

                      <td
                        className="px-4 py-3 align-top"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={ord.status}
                          onChange={(e) =>
                            onUpdateStatus(ord.id, e.target.value as OrderStatus)
                          }
                          aria-label={`Status order ${ord.invoiceNumber}`}
                          className={`memphis-focus min-h-[44px] cursor-pointer rounded-xl border-2 px-2.5 py-1 text-xs font-bold ${INLINE_STATUS_CLASSES[ord.status]}`}
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option
                              key={st}
                              value={st}
                              className="bg-[var(--memphis-cream)] text-[var(--memphis-plum)]"
                            >
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td
                        className="px-4 py-3 text-right align-top"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenInvoice(ord)}
                          className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                          title="Lihat & Cetak Invoice"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          <span>Struk</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
