import { FollowUpStatus, LeadSource, OrderStatus, PaymentStatus } from '../types';

const ORDER_STATUS_STYLES: Record<OrderStatus, { bg: string; dot: string }> = {
  'Baru Masuk': {
    bg: 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
    dot: 'bg-[var(--memphis-pink)]',
  },
  Dijadwalkan: {
    bg: 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
    dot: 'bg-[var(--memphis-yellow)]',
  },
  Dikerjakan: {
    bg: 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)] border-[var(--memphis-plum)]',
    dot: 'bg-[var(--memphis-mint)]',
  },
  Selesai: {
    bg: 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
    dot: 'bg-[var(--memphis-plum)]',
  },
  Dibatalkan: {
    bg: 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]/75 border-[var(--memphis-plum)]/55',
    dot: 'bg-[var(--memphis-pink)]',
  },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const style = ORDER_STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border-2 px-2 py-0.5 text-xs font-bold ${style.bg}`}
      style={{ fontFamily: 'var(--memphis-font-display)' }}
    >
      <span
        className={`h-2 w-2 shrink-0 rotate-45 ${style.dot}`}
        aria-hidden="true"
      />
      <span>{status}</span>
    </span>
  );
}

const PAYMENT_STATUS_STYLES: Record<PaymentStatus, { bg: string; dot: string }> = {
  Lunas: {
    bg: 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
    dot: 'bg-[var(--memphis-plum)]',
  },
  DP: {
    bg: 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
    dot: 'bg-[var(--memphis-plum)]',
  },
  'Belum Bayar': {
    bg: 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)] border-[var(--memphis-pink)]',
    dot: 'bg-[var(--memphis-pink)]',
  },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const style = PAYMENT_STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border-2 px-2 py-0.5 text-xs font-bold ${style.bg}`}
      style={{ fontFamily: 'var(--memphis-font-display)' }}
    >
      <span className={`h-2 w-2 shrink-0 ${style.dot}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

const FOLLOWUP_STYLES: Record<FollowUpStatus, { bg: string; dot: string }> = {
  'Jatuh Tempo': {
    bg: 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)] border-[var(--memphis-pink)]',
    dot: 'bg-[var(--memphis-pink)]',
  },
  'Perlu Follow-Up': {
    bg: 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
    dot: 'bg-[var(--memphis-pink)]',
  },
  Terjadwal: {
    bg: 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
    dot: 'bg-[var(--memphis-mint)]',
  },
  Aman: {
    bg: 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
    dot: 'bg-[var(--memphis-plum)]',
  },
};

export function FollowUpStatusBadge({ status }: { status: FollowUpStatus }) {
  const style = FOLLOWUP_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border-2 px-2 py-0.5 text-xs font-bold ${style.bg}`}
      style={{ fontFamily: 'var(--memphis-font-display)' }}
    >
      <span className={`h-2 w-2 shrink-0 ${style.dot}`} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

const LEAD_STYLES: Record<LeadSource, string> = {
  WhatsApp: 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
  TikTok: 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)] border-[var(--memphis-plum)]',
  Instagram: 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] border-[var(--memphis-pink)]',
  Facebook: 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
  Website: 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
  'Langganan/Repeat': 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
  Lainnya: 'bg-[var(--memphis-mint)]/45 text-[var(--memphis-plum)] border-[var(--memphis-plum)]',
};

export function LeadSourceBadge({ source }: { source: LeadSource }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border-2 px-2 py-0.5 text-xs font-bold ${
        LEAD_STYLES[source] ??
        'border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
      }`}
      style={{ fontFamily: 'var(--memphis-font-display)' }}
    >
      {source}
    </span>
  );
}
