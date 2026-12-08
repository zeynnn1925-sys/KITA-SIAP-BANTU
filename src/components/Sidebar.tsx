import { Phone } from 'lucide-react';
import { ActiveTab } from '../types';
import { KsbBrandMark, NavModuleIcon } from './icons/KsbIcons';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  ordersCount: number;
  newOrdersCount: number;
  customersCount: number;
  followUpDueCount: number;
  todayScheduleCount: number;
  activeTariffsCount: number;
}

interface NavItem {
  id: ActiveTab;
  label: string;
  count?: number;
  countText?: string;
  highlightCount?: boolean;
  alertCount?: boolean;
}

interface NavGroup {
  title: string;
  markerClass: string;
  items: NavItem[];
}

export function Sidebar({
  activeTab,
  onSelectTab,
  ordersCount,
  newOrdersCount,
  customersCount,
  followUpDueCount,
  todayScheduleCount,
  activeTariffsCount,
}: SidebarProps) {
  const navGroups: NavGroup[] = [
    {
      title: 'Operasional Harian',
      markerClass: 'rotate-45 bg-[var(--memphis-mint)]',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
        },
        {
          id: 'orders',
          label: 'Daftar Order',
          count: newOrdersCount > 0 ? newOrdersCount : ordersCount,
          countText: newOrdersCount > 0 ? `${newOrdersCount} baru` : undefined,
          alertCount: newOrdersCount > 0,
        },
        {
          id: 'schedule',
          label: 'Jadwal & Teknisi',
          count: todayScheduleCount > 0 ? todayScheduleCount : undefined,
        },
        {
          id: 'customers',
          label: 'Pelanggan & CRM',
          count: followUpDueCount > 0 ? followUpDueCount : customersCount,
          highlightCount: followUpDueCount > 0,
        },
      ],
    },
    {
      title: 'Layanan & Kanal',
      markerClass: 'bg-[var(--memphis-yellow)]',
      items: [
        {
          id: 'tariffs',
          label: 'Master Jasa & Tarif',
          count: activeTariffsCount,
        },
        {
          id: 'channels',
          label: 'Kanal & Integrasi',
        },
        {
          id: 'sheets',
          label: 'Google Sheets Sync',
        },
      ],
    },
    {
      title: 'Sistem & Pengaturan',
      markerClass: 'rounded-full bg-[var(--memphis-pink)]',
      items: [
        {
          id: 'sentinel',
          label: 'KSB Sentinel',
        },
        {
          id: 'audit',
          label: 'Audit & Data Contract',
        },
        {
          id: 'settings',
          label: 'Pengaturan',
        },
      ],
    },
  ];

  return (
    <aside className="no-print hidden lg:block lg:shrink-0">
      <div className="sticky top-0 flex h-screen w-64 flex-col border-r-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]">
        {/* Brand Block */}
        <div className="memphis-pattern-dots border-b-[3px] border-[var(--memphis-plum)] px-4 py-4">
          <div
            className="flex flex-col items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 py-2.5"
            style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
          >
            <KsbBrandMark className="h-24 w-full" />
            <div className="flex w-full items-center justify-between gap-2 border-t-2 border-[var(--memphis-plum)]/25 pt-2 text-[11px] font-bold text-[var(--memphis-plum)]">
              <span className="truncate font-mono uppercase tracking-wide">
                CRM & Dispatch
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md border-[1.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-1.5 py-0.5 font-mono tabular-nums">
                <Phone className="h-3 w-3 shrink-0 text-[var(--memphis-plum)]" />
                <span>0896 4357 3243</span>
              </span>
            </div>
          </div>
        </div>

        {/* Grouped Navigation */}
        <nav
          className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
          aria-label="Menu utama"
        >
          {navGroups.map((group, groupIdx) => (
            <div
              key={group.title}
              className={
                groupIdx > 0
                  ? 'border-t-2 border-dashed border-[var(--memphis-plum)]/25 pt-4'
                  : ''
              }
            >
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span
                  className="text-xs font-bold tracking-wide text-[var(--memphis-plum)]/80"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  {group.title}
                </span>
                <span
                  className={`h-2.5 w-2.5 border-2 border-[var(--memphis-plum)] ${group.markerClass}`}
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-1">
                {group.items.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className={`memphis-focus group flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition-all duration-300 ease-[var(--memphis-ease)] ${
                        active
                          ? 'border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                          : 'border-[2.5px] border-transparent text-[var(--memphis-plum)] hover:border-[var(--memphis-plum)] hover:bg-[var(--memphis-mint)]/25'
                      }`}
                      style={{
                        fontFamily: active
                          ? 'var(--memphis-font-display)'
                          : 'var(--memphis-font-body)',
                      }}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <NavModuleIcon
                          tab={item.id}
                          active={active}
                          className="h-[20px] w-[20px] shrink-0 text-[var(--memphis-plum)]"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.count !== undefined && (
                        <span
                          className={`ml-2 shrink-0 rounded-md border-2 border-[var(--memphis-plum)] px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                            item.alertCount
                              ? 'bg-[var(--memphis-pink)] text-[var(--memphis-cream)]'
                              : item.highlightCount
                                ? 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                                : active
                                  ? 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
                                  : 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                          }`}
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {item.countText ?? (item.highlightCount ? `${item.count} due` : item.count)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Clean Brand Footer */}
        <div className="border-t-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/20 px-4 py-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--memphis-plum)]">
            <span className="font-mono uppercase tracking-wide">
              KITA SIAP BANTU
            </span>
            <span className="rounded-md border-[1.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-1.5 py-0.5 font-mono">
              CRM v2
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
