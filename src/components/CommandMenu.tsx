import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  ClipboardList,
  Download,
  FileJson,
  Plus,
  Search,
  Share2,
  Table2,
  Users,
} from 'lucide-react';
import {
  ActiveTab,
  CustomerRecord,
  ServiceCategoryId,
  ServiceOrder,
  ServiceTariffCategory,
} from '../types';
import { formatDateID, formatPhoneDisplay, formatRupiah } from '../utils/format';

interface CommandMenuProps {
  open: boolean;
  onClose: () => void;
  customers: CustomerRecord[];
  orders: ServiceOrder[];
  tariffs: ServiceTariffCategory[];
  onNavigateTab: (tab: ActiveTab) => void;
  onNewOrder: (categoryId?: ServiceCategoryId) => void;
  onSelectCustomer: (customer: CustomerRecord) => void;
  onSelectOrder: (order: ServiceOrder) => void;
  onExportCSV: () => void;
  onBackupJSON: () => void;
}

interface CommandItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  rightLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandMenu({
  open,
  onClose,
  customers,
  orders,
  tariffs,
  onNavigateTab,
  onNewOrder,
  onSelectCustomer,
  onSelectOrder,
  onExportCSV,
  onBackupJSON,
}: CommandMenuProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();

    const quickActions: CommandItem[] = [
      {
        id: 'act-new-order',
        group: 'Aksi Cepat',
        title: 'Tambah Order Baru',
        subtitle: 'Buka form input order & kalkulator tarif',
        rightLabel: 'Shortcut N',
        icon: Plus,
        onSelect: () => {
          onClose();
          onNewOrder();
        },
      },
      {
        id: 'act-export-csv',
        group: 'Aksi Cepat',
        title: 'Export CSV (Excel / Spreadsheets)',
        subtitle: 'Unduh seluruh transaksi order dalam format .csv',
        icon: Download,
        onSelect: () => {
          onClose();
          onExportCSV();
        },
      },
      {
        id: 'act-backup-json',
        group: 'Aksi Cepat',
        title: 'Backup JSON Lengkap',
        subtitle: 'Unduh cadangan orders & master tarif ke file .json',
        icon: FileJson,
        onSelect: () => {
          onClose();
          onBackupJSON();
        },
      },
      {
        id: 'nav-dashboard',
        group: 'Navigasi',
        title: 'Buka Dashboard Operasional',
        subtitle: 'Lihat performa omzet, diagram kategori, dan prioritas follow-up',
        icon: ClipboardList,
        onSelect: () => {
          onClose();
          onNavigateTab('dashboard');
        },
      },
      {
        id: 'nav-schedule',
        group: 'Navigasi',
        title: 'Buka Jadwal & Teknisi Harian',
        subtitle: 'Lihat timeline mitra lapangan, bentrok jam, dan dispatch WA',
        icon: CalendarClock,
        onSelect: () => {
          onClose();
          onNavigateTab('schedule');
        },
      },
      {
        id: 'nav-crm',
        group: 'Navigasi',
        title: 'Buka Pelanggan & Prediksi Repeat Order',
        subtitle: 'Lihat status jatuh tempo dan follow-up WhatsApp',
        icon: Users,
        onSelect: () => {
          onClose();
          onNavigateTab('customers');
        },
      },
      {
        id: 'nav-tariffs',
        group: 'Navigasi',
        title: 'Buka Master Jasa & Tarif Layanan',
        subtitle: 'Tambah jasa baru, edit harga dasar, dan kelola arsip',
        icon: Table2,
        onSelect: () => {
          onClose();
          onNavigateTab('tariffs');
        },
      },
      {
        id: 'nav-channels',
        group: 'Navigasi',
        title: 'Buka Kanal, Bio Link & Webhook API',
        subtitle: 'Bio Link (/layanan), Form Order (/pesan), Lacak (/lacak), Embed & UTM',
        icon: Share2,
        onSelect: () => {
          onClose();
          onNavigateTab('channels');
        },
      },
      {
        id: 'nav-sheets',
        group: 'Navigasi',
        title: 'Buka Sinkronisasi Google Sheets & Drive',
        subtitle: 'Hubungkan Google Sheets untuk sinkronisasi Orders, CRM & Tarif',
        icon: Table2,
        onSelect: () => {
          onClose();
          onNavigateTab('sheets');
        },
      },
      {
        id: 'nav-sentinel',
        group: 'Navigasi',
        title: 'Buka KSB Sentinel (Security & Self-Healing)',
        subtitle: 'Insiden, peringatan keamanan, kill switch, & persetujuan remediasi',
        icon: ClipboardList,
        onSelect: () => {
          onClose();
          onNavigateTab('sentinel');
        },
      },
      {
        id: 'nav-audit',
        group: 'Navigasi',
        title: 'Buka Audit Database & Data Contract (ADIS)',
        subtitle: 'Cek quality gates SQLite, rekonsiliasi, dan log audit',
        icon: ClipboardList,
        onSelect: () => {
          onClose();
          onNavigateTab('audit');
        },
      },
      {
        id: 'nav-settings',
        group: 'Navigasi',
        title: 'Buka Pengaturan & Cadangan Database',
        subtitle: 'Export CSV, Backup/Restore JSON, dan pengaturan operasional',
        icon: FileJson,
        onSelect: () => {
          onClose();
          onNavigateTab('settings');
        },
      },
    ];

    const customerItems: CommandItem[] = customers.map((c) => ({
      id: `cust-${c.key}`,
      group: 'Pelanggan',
      title: c.name,
      subtitle: `${formatPhoneDisplay(c.phone)} · ${c.lastCategoryName}`,
      rightLabel: `${c.totalOrders}x · ${c.followUpStatus}`,
      icon: Users,
      onSelect: () => {
        onClose();
        onSelectCustomer(c);
      },
    }));

    const orderItems: CommandItem[] = orders.map((o) => ({
      id: `ord-${o.id}`,
      group: 'Invoice & Order',
      title: `${o.invoiceNumber} — ${o.customerName}`,
      subtitle: `${o.categoryName} · ${formatDateID(o.date)}${o.technicianName ? ` · Teknisi: ${o.technicianName}` : ''}`,
      rightLabel: `${formatRupiah(o.totalPrice)} · ${o.paymentStatus}`,
      icon: ClipboardList,
      onSelect: () => {
        onClose();
        onSelectOrder(o);
      },
    }));

    const activeTariffs = tariffs.filter((t) => t.isActive !== false);
    const categoryItems: CommandItem[] = activeTariffs.map((t) => ({
      id: `cat-${t.id}`,
      group: 'Kategori Jasa (Buat Order)',
      title: `${t.code}. ${t.name}`,
      subtitle: `Siklus ideal ${t.repeatCycleDays} hari · ${t.specs.length} opsi ukuran`,
      rightLabel: 'Buat Order',
      icon: ArrowRight,
      onSelect: () => {
        onClose();
        onNewOrder(t.id);
      },
    }));

    const all = [
      ...quickActions,
      ...customerItems,
      ...orderItems,
      ...categoryItems,
    ];

    if (!q) {
      return [
        ...quickActions,
        ...customerItems.slice(0, 5),
        ...orderItems.slice(0, 4),
        ...categoryItems.slice(0, 4),
      ];
    }

    return all
      .filter((item) =>
        `${item.title} ${item.subtitle} ${item.rightLabel ?? ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 18);
  }, [
    query,
    customers,
    orders,
    tariffs,
    onClose,
    onNewOrder,
    onExportCSV,
    onBackupJSON,
    onNavigateTab,
    onSelectCustomer,
    onSelectOrder,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onSelect();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-16 sm:pt-24">
      <div
        className="fixed inset-0 bg-[var(--memphis-plum)]/45 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div
        onKeyDown={handleKeyDown}
        className="memphis-scope relative z-10 w-full max-w-xl overflow-hidden rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]"
        style={{ boxShadow: 'var(--memphis-shadow-lg)' }}
      >
        <div className="flex items-center border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4">
          <Search className="h-4 w-4 shrink-0 text-[var(--memphis-plum)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari pelanggan, nomor WA, invoice KSB-..., atau kategori jasa..."
            className="h-12 w-full bg-transparent px-3 text-sm font-medium text-[var(--memphis-plum)] placeholder:text-[var(--memphis-plum)]/55 focus:outline-none"
          />
          <kbd
            className="rounded border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2 py-0.5 text-[11px] font-bold text-[var(--memphis-plum)]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2.5">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm font-medium text-[var(--memphis-plum)]/75">
              Tidak ditemukan hasil untuk "{query}".
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              const prevGroup = idx > 0 ? items[idx - 1].group : null;
              const showGroup = item.group !== prevGroup;

              return (
                <div key={item.id}>
                  {showGroup && (
                    <div
                      className="px-2.5 pb-1 pt-2.5 text-xs font-bold tracking-wide text-[var(--memphis-plum)]/75"
                      style={{ fontFamily: 'var(--memphis-font-display)' }}
                    >
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.onSelect}
                    className={`memphis-focus flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border-2 px-3 py-2 text-left transition-all duration-300 ease-[var(--memphis-ease)] ${
                      isSelected
                        ? 'border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                        : 'border-transparent text-[var(--memphis-plum)] hover:border-[var(--memphis-plum)] hover:bg-[var(--memphis-mint)]/25'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-[var(--memphis-plum)]" />
                      <div className="min-w-0">
                        <div
                          className="truncate text-sm font-bold"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {item.title}
                        </div>
                        <div className="truncate text-xs text-[var(--memphis-plum)]/80">
                          {item.subtitle}
                        </div>
                      </div>
                    </div>
                    {item.rightLabel && (
                      <span
                        className="shrink-0 rounded border border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--memphis-plum)] tabular-nums"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {item.rightLabel}
                      </span>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
