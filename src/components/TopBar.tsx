import { Lock, Plus, Search } from 'lucide-react';
import { ActiveTab } from '../types';
import { KsbBrandMark } from './icons/KsbIcons';

interface TopBarProps {
  activeTab: ActiveTab;
  onOpenCommandMenu: () => void;
  onOpenNewOrder: () => void;
  onLockAdmin?: () => void;
}

const TAB_TITLES: Record<ActiveTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard Operasional',
    subtitle: 'Performa omzet kategori jasa, arus kas, dan prioritas follow-up',
  },
  orders: {
    title: 'Daftar Order Layanan',
    subtitle: 'Kelola pesanan masuk, status pengerjaan, teknisi, dan invoice',
  },
  schedule: {
    title: 'Jadwal Harian Teknisi & Dispatch',
    subtitle: 'Alokasi mitra lapangan, deteksi bentrok jam, dan kirim tugas via WhatsApp',
  },
  customers: {
    title: 'Pelanggan & Prediksi Repeat Order',
    subtitle: 'Pemantauan jeda layanan (+X hari), jatuh tempo siklus, dan pengingat WhatsApp',
  },
  tariffs: {
    title: 'Master Jasa & Tarif Layanan',
    subtitle: 'Tambah jasa baru, edit nama & ikon, atur tarif dasar, dan arsipkan layanan',
  },
  channels: {
    title: 'Kanal & Integrasi Omnichannel',
    subtitle: 'Bio Link (/layanan), Form Order (/pesan), Lacak (/lacak), Embed Website, UTM & Webhook API',
  },
  sheets: {
    title: 'Sinkronisasi Google Sheets & Drive',
    subtitle: 'Mirror otomatis satu arah di server & sinkronisasi interaktif Google Drive',
  },
  audit: {
    title: 'Audit Database & Data Contract (ADIS)',
    subtitle: 'Validasi skema SQLite OLTP, rekonsiliasi aritmetika, katalog rumus, dan log audit',
  },
  sentinel: {
    title: 'KSB Sentinel · Security & Self-Healing',
    subtitle: 'Deteksi insiden, peringatan keamanan, persetujuan remediasi, & simulasi pemulihan',
  },
  settings: {
    title: 'Pengaturan & Cadangan Database',
    subtitle: 'PUBLIC_BASE_URL, domain embed, ekspor CSV/JSON, & keamanan admin',
  },
};

export function TopBar({
  activeTab,
  onOpenCommandMenu,
  onOpenNewOrder,
  onLockAdmin,
}: TopBarProps) {
  const meta = TAB_TITLES[activeTab];

  return (
    <header className="no-print sticky top-0 z-20 flex min-h-[58px] shrink-0 items-center justify-between gap-3 border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 py-2 sm:px-6 lg:min-h-[68px]">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className="flex h-11 w-[62px] shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-1 lg:hidden"
          style={{ boxShadow: '2px 2px 0 0 var(--memphis-plum)' }}
        >
          <KsbBrandMark className="h-full w-full" />
        </span>
        <div className="min-w-0">
          <h1
            className="truncate text-sm font-bold tracking-tight text-[var(--memphis-plum)] sm:text-[20px]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            {meta.title}
          </h1>
          <p className="hidden truncate text-xs font-medium text-[var(--memphis-plum)]/75 sm:block">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenCommandMenu}
          aria-label="Cari cepat (Ctrl+K)"
          className="memphis-interactive memphis-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)] sm:px-3.5"
          style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--memphis-plum)]" />
          <span className="hidden whitespace-nowrap sm:inline">Cari pelanggan, invoice...</span>
          <kbd
            className="hidden rounded border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--memphis-plum)] md:inline"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenNewOrder}
          className="memphis-interactive memphis-focus inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] sm:px-4"
          style={{
            fontFamily: 'var(--memphis-font-display)',
            boxShadow: '3px 3px 0 0 var(--memphis-plum)',
          }}
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="sm:hidden">Order</span>
          <span className="hidden sm:inline">Tambah Order</span>
          <kbd className="ml-1 hidden rounded border-[1.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--memphis-plum)] sm:inline">
            N
          </kbd>
        </button>

        {onLockAdmin && (
          <button
            type="button"
            onClick={onLockAdmin}
            aria-label="Kunci sesi admin"
            title="Kunci sesi admin"
            className="memphis-interactive memphis-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
            style={{
              fontFamily: 'var(--memphis-font-display)',
              boxShadow: '3px 3px 0 0 var(--memphis-plum)',
            }}
          >
            <Lock className="h-4 w-4 shrink-0" />
            <span className="hidden md:inline">Kunci</span>
          </button>
        )}
      </div>
    </header>
  );
}
