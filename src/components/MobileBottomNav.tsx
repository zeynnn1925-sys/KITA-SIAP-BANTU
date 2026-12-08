import { useState } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { ChevronRight, Plus } from 'lucide-react';
import { ActiveTab } from '../types';
import { NavModuleIcon } from './icons/KsbIcons';
import { ResponsiveDrawer } from './ResponsiveDrawer';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  followUpDueCount: number;
  ordersCount: number;
  newOrdersCount: number;
  onOpenNewOrder: () => void;
}

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  followUpDueCount,
  ordersCount,
  newOrdersCount,
  onOpenNewOrder,
}: MobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const isMoreTab =
    activeTab === 'tariffs' ||
    activeTab === 'channels' ||
    activeTab === 'sheets' ||
    activeTab === 'sentinel' ||
    activeTab === 'audit' ||
    activeTab === 'settings';

  const tabs: {
    id: ActiveTab | 'more';
    label: string;
    badge?: number;
    isAlert?: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      onClick: () => {
        setMoreOpen(false);
        onSelectTab('dashboard');
      },
    },
    {
      id: 'orders',
      label: 'Order',
      badge: newOrdersCount > 0 ? newOrdersCount : ordersCount,
      isAlert: newOrdersCount > 0,
      onClick: () => {
        setMoreOpen(false);
        onSelectTab('orders');
      },
    },
    {
      id: 'schedule',
      label: 'Jadwal',
      onClick: () => {
        setMoreOpen(false);
        onSelectTab('schedule');
      },
    },
    {
      id: 'customers',
      label: 'CRM',
      badge: followUpDueCount > 0 ? followUpDueCount : undefined,
      onClick: () => {
        setMoreOpen(false);
        onSelectTab('customers');
      },
    },
    {
      id: 'more',
      label: 'Lainnya',
      onClick: () => setMoreOpen(true),
    },
  ];

  return (
    <>
      <nav
        aria-label="Navigasi bawah seluler"
        className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] lg:hidden"
      >
        <LayoutGroup id="ksb-mobile-bottom-nav">
          <div className="mx-auto grid h-16 max-w-lg grid-cols-5 gap-1 px-2">
            {tabs.map((item) => {
              const active =
                item.id === 'more'
                  ? moreOpen || isMoreTab
                  : !moreOpen && activeTab === item.id;

              return (
                <motion.button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="memphis-focus relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold"
                >
                  {active && (
                    <motion.span
                      layoutId="ksb-mobile-tab-pill"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0.05 }
                          : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
                      }
                      className="absolute inset-x-0.5 inset-y-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] shadow-[2px_2px_0_0_var(--memphis-plum)]"
                    >
                      <motion.span
                        layoutId="ksb-mobile-tab-topline"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0.05 }
                            : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
                        }
                        className="absolute inset-x-2.5 top-0 h-[3px] bg-[var(--memphis-pink)]"
                      />
                    </motion.span>
                  )}

                  <motion.span
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : {
                            scale: active ? 1.14 : 1,
                            y: active ? -1 : 0,
                          }
                    }
                    transition={{
                      duration: 0.3,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="relative z-10 flex items-center justify-center"
                  >
                    <NavModuleIcon
                      tab={item.id}
                      active={active}
                      className="h-[22px] w-[22px] text-[var(--memphis-plum)]"
                    />
                    {item.badge !== undefined && item.badge > 0 && (
                      <motion.span
                        animate={
                          shouldReduceMotion
                            ? undefined
                            : { scale: active ? 1.05 : 1 }
                        }
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className={`absolute -right-2.5 -top-1 min-w-[18px] rounded border-[1.5px] border-[var(--memphis-plum)] px-1 text-center text-[10px] font-bold leading-4 tabular-nums ${
                          item.isAlert
                            ? 'bg-[var(--memphis-pink)] text-[var(--memphis-cream)]'
                            : item.id === 'customers'
                              ? 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                              : 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                        }`}
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {item.badge > 99 ? '99+' : item.badge}
                      </motion.span>
                    )}
                  </motion.span>

                  <motion.span
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : { opacity: active ? 1 : 0.8, y: active ? 0 : 0.5 }
                    }
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-10 truncate font-bold text-[var(--memphis-plum)]"
                    style={{
                      fontFamily: active
                        ? 'var(--memphis-font-display)'
                        : 'var(--memphis-font-body)',
                    }}
                  >
                    {item.label}
                  </motion.span>
                </motion.button>
              );
            })}
          </div>
        </LayoutGroup>
      </nav>

      {/* Bottom Sheet for Secondary Modules & Settings */}
      <ResponsiveDrawer
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="Menu Layanan & Pengaturan"
        subtitle="KITA SIAP BANTU · 0896 4357 3243"
      >
        <div className="space-y-5">
          {/* Quick Action */}
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              onOpenNewOrder();
            }}
            className="memphis-interactive memphis-focus flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-sm font-bold text-[var(--memphis-plum)]"
            style={{
              fontFamily: 'var(--memphis-font-display)',
              boxShadow: 'var(--memphis-shadow-sm)',
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Input Order Baru Sekarang</span>
          </button>

          {/* Secondary Operational Modules */}
          <div className="space-y-2">
            <div
              className="px-1 text-xs font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Layanan, Kanal & Pengaturan Sistem
            </div>
            <div className="space-y-2.5">
              {[
                {
                  id: 'tariffs' as ActiveTab,
                  title: 'Master Jasa & Tarif Layanan',
                  desc: 'Tambah jasa baru, edit tarif dasar, ikon & arsip',
                  accent: 'bg-[var(--memphis-mint)]',
                },
                {
                  id: 'channels' as ActiveTab,
                  title: 'Kanal & Integrasi Omnichannel',
                  desc: 'Bio Link, Form Order (/pesan), Lacak (/lacak), UTM & Webhook',
                  accent: 'bg-[var(--memphis-yellow)]',
                },
                {
                  id: 'sheets' as ActiveTab,
                  title: 'Google Sheets & Drive Sync',
                  desc: 'Sinkronisasi dua arah dengan Google Sheets',
                  accent: 'bg-[var(--memphis-cream)]',
                },
                {
                  id: 'sentinel' as ActiveTab,
                  title: 'KSB Sentinel (Security & SRE)',
                  desc: 'Insiden, peringatan keamanan, persetujuan, & kill switch',
                  accent: 'bg-[var(--memphis-pink)]',
                },
                {
                  id: 'audit' as ActiveTab,
                  title: 'Audit Database & Data Contract (ADIS)',
                  desc: 'Validasi skema SQLite, rekonsiliasi & log audit',
                  accent: 'bg-[var(--memphis-mint)]',
                },
                {
                  id: 'settings' as ActiveTab,
                  title: 'Pengaturan & Cadangan Database',
                  desc: 'Ekspor CSV, Backup/Restore JSON, & reset database',
                  accent: 'bg-[var(--memphis-yellow)]',
                },
              ].map((mod) => {
                const active = activeTab === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(mod.id);
                      setMoreOpen(false);
                    }}
                    className={`memphis-interactive memphis-focus flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border-[2.5px] border-[var(--memphis-plum)] px-3.5 py-3 text-left ${
                      active ? 'bg-[var(--memphis-yellow)]' : 'bg-[var(--memphis-cream)]'
                    }`}
                    style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] ${
                          active ? 'bg-[var(--memphis-cream)]' : mod.accent
                        } text-[var(--memphis-plum)]`}
                      >
                        <NavModuleIcon
                          tab={mod.id}
                          active={active}
                          className="h-5 w-5"
                        />
                      </span>
                      <div className="min-w-0">
                        <div
                          className="text-sm font-bold text-[var(--memphis-plum)]"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {mod.title}
                        </div>
                        <div className="truncate text-xs text-[var(--memphis-plum)]/80">
                          {mod.desc}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--memphis-plum)]" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </ResponsiveDrawer>
    </>
  );
}
