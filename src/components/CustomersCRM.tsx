import { useMemo, useState } from 'react';
import { Columns3, MessageCircle, Search } from 'lucide-react';
import { CustomerRecord, FollowUpStatus } from '../types';
import {
  buildWhatsAppFollowUpUrl,
  formatDateID,
  formatPhoneDisplay,
  formatRupiah,
} from '../utils/format';
import { EmptyStateScene, ServiceCategoryIcon } from './icons/KsbIcons';
import { FollowUpStatusBadge, LeadSourceBadge } from './StatusBadge';

interface CustomersCRMProps {
  customers: CustomerRecord[];
  onSelectCustomer: (customer: CustomerRecord) => void;
}

const FOLLOW_UP_FILTERS: (FollowUpStatus | 'all')[] = [
  'all',
  'Jatuh Tempo',
  'Perlu Follow-Up',
  'Terjadwal',
  'Aman',
];

const CRM_COLUMNS_STORAGE_KEY = 'ksb_customers_columns_v1';

interface CustomerColumnVisibility {
  lastService: boolean;
  gap: boolean;
  nextDate: boolean;
  leadSource: boolean;
}

const DEFAULT_CRM_COLUMNS: CustomerColumnVisibility = {
  lastService: true,
  gap: true,
  nextDate: true,
  leadSource: false,
};

function loadCrmColumns(): CustomerColumnVisibility {
  try {
    const raw = localStorage.getItem(CRM_COLUMNS_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_CRM_COLUMNS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_CRM_COLUMNS;
}

export function CustomersCRM({
  customers,
  onSelectCustomer,
}: CustomersCRMProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FollowUpStatus | 'all'>('all');
  const [columns, setColumns] = useState<CustomerColumnVisibility>(() =>
    loadCrmColumns()
  );
  const [colMenuOpen, setColMenuOpen] = useState(false);

  const toggleColumn = (key: keyof CustomerColumnVisibility) => {
    setColumns((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(CRM_COLUMNS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const countsByStatus = useMemo(() => {
    const map: Record<FollowUpStatus | 'all', number> = {
      all: customers.length,
      'Jatuh Tempo': 0,
      'Perlu Follow-Up': 0,
      Terjadwal: 0,
      Aman: 0,
    };
    for (const c of customers) {
      map[c.followUpStatus] += 1;
    }
    return map;
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'all' && c.followUpStatus !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = [
          c.name,
          c.phone,
          c.latestArea,
          c.latestAddress,
          c.lastCategoryName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [customers, searchQuery, statusFilter]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div
        className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4"
        style={{ boxShadow: 'var(--memphis-shadow-md)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--memphis-plum)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama pelanggan, no WA, area, atau layanan terakhir..."
              className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] pl-9 pr-3 text-xs font-medium text-[var(--memphis-plum)] placeholder:text-[var(--memphis-plum)]/55"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-1">
              {FOLLOW_UP_FILTERS.map((st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`memphis-focus min-h-[44px] rounded-lg border-2 px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-all duration-300 ease-[var(--memphis-ease)] ${
                      active
                        ? 'border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                        : 'border-transparent text-[var(--memphis-plum)]/80 hover:border-[var(--memphis-plum)]/40 hover:text-[var(--memphis-plum)]'
                    }`}
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {st === 'all' ? 'Semua' : st}{' '}
                    <span className="ml-1 rounded border border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--memphis-plum)] tabular-nums">
                      {countsByStatus[st]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Column Selector */}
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
                    Kolom Tabel CRM
                  </div>
                  {(
                    [
                      { key: 'lastService', label: 'Layanan Terakhir' },
                      { key: 'gap', label: 'Jeda Order (+Hari)' },
                      { key: 'nextDate', label: 'Rekomendasi Servis' },
                      { key: 'leadSource', label: 'Sumber Akuisisi' },
                    ] as { key: keyof CustomerColumnVisibility; label: string }[]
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
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredCustomers.length === 0 ? (
        <div
          className="memphis-pattern-dots flex flex-col items-center justify-center rounded-[20px] border-[3px] border-[var(--memphis-plum)] px-6 py-14 text-center"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-6">
            <EmptyStateScene variant="customers" className="mx-auto mb-3 h-16 w-20" />
            <p
              className="text-base font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Tidak ada pelanggan yang sesuai
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--memphis-plum)]/80">
              Coba ubah filter status follow-up atau kata kunci pencarian.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Non-Uniform Card List (< md) */}
          <div className="space-y-3.5 md:hidden">
            {filteredCustomers.map((cust, idx) => {
              const wa = buildWhatsAppFollowUpUrl({
                phone: cust.phone,
                customerName: cust.name,
                lastCategoryName: cust.lastCategoryName,
                lastOrderDate: cust.lastOrderDate,
                daysSinceLast: cust.daysSinceLastOrder,
                recommendedNextDate: cust.recommendedNextDate,
              });
              const tone =
                idx % 3 === 1
                  ? 'bg-[var(--memphis-yellow)]/25'
                  : idx % 3 === 2
                    ? 'bg-[var(--memphis-mint)]/20'
                    : 'bg-[var(--memphis-cream)]';

              return (
                <div
                  key={cust.key}
                  onClick={() => onSelectCustomer(cust)}
                  className={`rounded-[18px] border-[3px] border-[var(--memphis-plum)] p-4 transition-transform duration-300 ease-[var(--memphis-ease)] active:translate-y-0.5 ${tone}`}
                  style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]">
                        <ServiceCategoryIcon
                          categoryId={cust.lastCategoryId}
                          className="h-5 w-5"
                        />
                      </div>
                      <div className="min-w-0">
                        <div
                          className="truncate text-sm font-bold text-[var(--memphis-plum)]"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {cust.name}
                        </div>
                        <div className="text-xs font-semibold text-[var(--memphis-plum)]/75 tabular-nums">
                          {formatPhoneDisplay(cust.phone)}
                          {cust.latestArea ? ` · ${cust.latestArea}` : ''}
                        </div>
                      </div>
                    </div>
                    <FollowUpStatusBadge status={cust.followUpStatus} />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3 text-xs">
                    <div>
                      <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/75">
                        Total Belanja ({cust.totalOrders}x)
                      </div>
                      <div
                        className="font-bold text-[var(--memphis-plum)] tabular-nums"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {formatRupiah(cust.totalSpend)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/75">
                        Jeda Terakhir
                      </div>
                      <div
                        className="font-bold text-[var(--memphis-plum)] tabular-nums"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        +{cust.daysSinceLastOrder} hari lalu
                      </div>
                    </div>
                  </div>

                  <div
                    className="mt-3 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="min-w-0 text-xs text-[var(--memphis-plum)]/80">
                      <div
                        className="truncate font-bold text-[var(--memphis-plum)]"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {cust.lastCategoryName}
                      </div>
                      <div className="font-semibold tabular-nums">
                        Rekomendasi: {formatDateID(cust.recommendedNextDate)}
                      </div>
                    </div>

                    <a
                      href={wa.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="memphis-interactive memphis-focus inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
                      style={{
                        fontFamily: 'var(--memphis-font-display)',
                        boxShadow: '2px 2px 0 0 var(--memphis-plum)',
                      }}
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Follow-Up</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop CRM Table (md+) */}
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
                    <th className="px-4 py-3 font-bold">Pelanggan & Kontak</th>
                    {columns.leadSource && (
                      <th className="px-4 py-3 font-bold">Akuisisi</th>
                    )}
                    {columns.lastService && (
                      <th className="px-4 py-3 font-bold">Layanan Terakhir</th>
                    )}
                    <th className="px-4 py-3 text-right font-bold">Order & LTV</th>
                    {columns.gap && (
                      <th className="px-4 py-3 text-right font-bold">Jeda Order</th>
                    )}
                    {columns.nextDate && (
                      <th className="px-4 py-3 font-bold">Rekomendasi Servis</th>
                    )}
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 text-right font-bold">Follow-Up WA</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-[var(--memphis-plum)]/20">
                  {filteredCustomers.map((cust) => {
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
                        className="cursor-pointer transition-colors hover:bg-[var(--memphis-yellow)]/20"
                      >
                        <td className="px-4 py-3 align-top">
                          <div
                            className="font-bold text-[var(--memphis-plum)]"
                            style={{ fontFamily: 'var(--memphis-font-display)' }}
                          >
                            {cust.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--memphis-plum)]/75">
                            <span className="tabular-nums">
                              {formatPhoneDisplay(cust.phone)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="max-w-[140px] truncate">
                              {cust.latestArea || '-'}
                            </span>
                          </div>
                        </td>

                        {columns.leadSource && (
                          <td className="px-4 py-3 align-top">
                            <LeadSourceBadge source={cust.firstLeadSource} />
                          </td>
                        )}

                        {columns.lastService && (
                          <td className="px-4 py-3 align-top">
                            <div className="flex items-start gap-2">
                              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]">
                                <ServiceCategoryIcon
                                  categoryId={cust.lastCategoryId}
                                  className="h-4 w-4"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="max-w-[210px] truncate font-bold text-[var(--memphis-plum)]">
                                  {cust.lastCategoryName}
                                </div>
                                <div className="mt-0.5 text-[11px] font-medium text-[var(--memphis-plum)]/75 tabular-nums">
                                  {formatDateID(cust.lastOrderDate)}
                                </div>
                              </div>
                            </div>
                          </td>
                        )}

                        <td
                          className="px-4 py-3 text-right align-top tabular-nums"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          <div className="font-bold text-[var(--memphis-plum)]">
                            {formatRupiah(cust.totalSpend)}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-[var(--memphis-plum)]/75">
                            {cust.totalOrders}x order
                          </div>
                        </td>

                        {columns.gap && (
                          <td
                            className="px-4 py-3 text-right align-top tabular-nums"
                            style={{ fontFamily: 'var(--memphis-font-display)' }}
                          >
                            <div className="font-bold text-[var(--memphis-plum)]">
                              +{cust.daysSinceLastOrder} hari lalu
                            </div>
                            <div className="mt-0.5 text-[11px] font-medium text-[var(--memphis-plum)]/75">
                              {cust.averageGapDays !== null
                                ? `rata-rata +${cust.averageGapDays} hr`
                                : `siklus ${cust.repeatCycleDays} hr`}
                            </div>
                          </td>
                        )}

                        {columns.nextDate && (
                          <td
                            className="px-4 py-3 align-top tabular-nums"
                            style={{ fontFamily: 'var(--memphis-font-display)' }}
                          >
                            <div className="font-bold text-[var(--memphis-plum)]">
                              {formatDateID(cust.recommendedNextDate)}
                            </div>
                            <div
                              className={`mt-0.5 text-[11px] font-bold ${
                                cust.daysUntilDue <= 0
                                  ? 'inline-block rounded border border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-1.5 py-0.5 text-[var(--memphis-yellow)]'
                                  : 'text-[var(--memphis-plum)]/75'
                              }`}
                            >
                              {cust.daysUntilDue < 0
                                ? `Lewat ${Math.abs(cust.daysUntilDue)} hari`
                                : cust.daysUntilDue === 0
                                  ? 'Jatuh tempo hari ini'
                                  : `${cust.daysUntilDue} hari lagi`}
                            </div>
                          </td>
                        )}

                        <td className="px-4 py-3 align-top">
                          <FollowUpStatusBadge status={cust.followUpStatus} />
                        </td>

                        <td
                          className="px-4 py-3 text-right align-top"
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
                            <span>WhatsApp</span>
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
