import { useState } from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  Wrench,
} from 'lucide-react';
import { CustomerRecord, ServiceOrder } from '../types';
import {
  buildWhatsAppFollowUpUrl,
  formatDateID,
  formatPhoneDisplay,
  formatRupiah,
} from '../utils/format';
import { ServiceCategoryIcon } from './icons/KsbIcons';
import { ResponsiveDrawer } from './ResponsiveDrawer';
import {
  FollowUpStatusBadge,
  LeadSourceBadge,
  OrderStatusBadge,
  PaymentStatusBadge,
} from './StatusBadge';

interface CustomerDetailDrawerProps {
  customer: CustomerRecord | null;
  onClose: () => void;
  onCreateRepeatOrder: (customer: CustomerRecord) => void;
  onEditOrder: (order: ServiceOrder) => void;
  onOpenInvoice: (order: ServiceOrder) => void;
}

export function CustomerDetailDrawer({
  customer,
  onClose,
  onCreateRepeatOrder,
  onEditOrder,
  onOpenInvoice,
}: CustomerDetailDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!customer) {
    return (
      <ResponsiveDrawer open={false} onClose={onClose} title="">
        <div />
      </ResponsiveDrawer>
    );
  }

  const wa = buildWhatsAppFollowUpUrl({
    phone: customer.phone,
    customerName: customer.name,
    lastCategoryName: customer.lastCategoryName,
    lastOrderDate: customer.lastOrderDate,
    daysSinceLast: customer.daysSinceLastOrder,
    recommendedNextDate: customer.recommendedNextDate,
  });

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(wa.message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <ResponsiveDrawer
      open={Boolean(customer)}
      onClose={onClose}
      headerBadge={<FollowUpStatusBadge status={customer.followUpStatus} />}
      title={customer.name}
      subtitle={
        <div className="mt-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[var(--memphis-plum)]/80">
            <span
              className="inline-flex items-center gap-1 font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              <Phone className="h-3.5 w-3.5 text-[var(--memphis-pink)]" />
              {formatPhoneDisplay(customer.phone)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[var(--memphis-plum)]" />
              {customer.latestArea || 'Area belum diisi'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Akuisisi: {customer.firstLeadSource}</span>
          </div>
          {customer.latestAddress && (
            <div className="text-xs font-medium text-[var(--memphis-plum)]/75">
              {customer.latestAddress}
            </div>
          )}
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCopyMessage}
            className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>Salin Template WA</span>
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={wa.url}
              target="_blank"
              rel="noopener noreferrer"
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '2px 2px 0 0 var(--memphis-plum)',
              }}
            >
              <MessageCircle className="h-4 w-4" />
              <span>Follow-Up WA</span>
            </a>

            <button
              type="button"
              onClick={() => onCreateRepeatOrder(customer)}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '3px 3px 0 0 var(--memphis-plum)',
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Repeat Order</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Key Metrics Strip */}
        <div
          className="grid grid-cols-2 divide-x-2 divide-y-2 divide-[var(--memphis-plum)] overflow-hidden rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] sm:grid-cols-4 sm:divide-y-0"
          style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
        >
          <div className="bg-[var(--memphis-cream)] px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/75">
              Total Belanja (LTV)
            </div>
            <div
              className="mt-1 text-sm font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {formatRupiah(customer.totalSpend)}
            </div>
          </div>

          <div className="bg-[var(--memphis-yellow)]/35 px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/80">
              Total Order
            </div>
            <div
              className="mt-1 text-sm font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {customer.totalOrders}x{' '}
              <span className="text-xs font-medium text-[var(--memphis-plum)]/75">
                ({customer.completedOrders} selesai)
              </span>
            </div>
          </div>

          <div className="bg-[var(--memphis-mint)]/30 px-3.5 py-3">
            <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/80">
              Rata-Rata Jeda
            </div>
            <div
              className="mt-1 text-sm font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {customer.averageGapDays !== null
                ? `+${customer.averageGapDays} hari`
                : 'Order ke-1'}
            </div>
          </div>

          <div className="bg-[var(--memphis-plum)] px-3.5 py-3 text-[var(--memphis-cream)]">
            <div className="text-[11px] font-semibold text-[var(--memphis-cream)]/85">
              Rekomendasi Servis
            </div>
            <div
              className="mt-1 text-sm font-bold text-[var(--memphis-yellow)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {formatDateID(customer.recommendedNextDate)}
            </div>
          </div>
        </div>

        {/* Chronological Service Timeline */}
        <div>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3
              className="text-sm font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Riwayat Layanan & Catatan Lapangan
            </h3>
            <span
              className="inline-flex items-center gap-1 rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/50 px-2 py-0.5 text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Siklus: {customer.repeatCycleDays} hr
            </span>
          </div>

          <div className="relative space-y-4 before:absolute before:bottom-3 before:left-[11px] before:top-3 before:w-[2px] before:bg-[var(--memphis-plum)]">
            {customer.timeline.map((item) => {
              const ord = item.order;
              return (
                <div key={ord.id} className="relative pl-8">
                  <span
                    className={`absolute left-[5px] top-4 h-3.5 w-3.5 rotate-45 border-2 border-[var(--memphis-plum)] ${
                      ord.status === 'Selesai'
                        ? 'bg-[var(--memphis-mint)]'
                        : ord.status === 'Dibatalkan'
                          ? 'bg-[var(--memphis-pink)]'
                          : 'bg-[var(--memphis-yellow)]'
                    }`}
                  />

                  <div
                    onClick={() => onEditOrder(ord)}
                    className="memphis-interactive cursor-pointer rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4"
                    style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {ord.invoiceNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className="text-xs font-semibold text-[var(--memphis-plum)]/75 tabular-nums"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {formatDateID(ord.date)} {ord.time}
                        </span>
                        {item.daysSincePrevious !== null && (
                          <span
                            className="rounded border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--memphis-plum)] tabular-nums"
                            style={{ fontFamily: 'var(--memphis-font-display)' }}
                          >
                            +{item.daysSincePrevious} hari
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <PaymentStatusBadge status={ord.paymentStatus} />
                        <OrderStatusBadge status={ord.status} />
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]">
                          <ServiceCategoryIcon
                            categoryId={ord.categoryId}
                            className="h-5 w-5"
                          />
                        </div>
                        <div>
                          <div
                            className="text-sm font-bold text-[var(--memphis-plum)]"
                            style={{ fontFamily: 'var(--memphis-font-display)' }}
                          >
                            {ord.categoryId === 'jasa_custom' &&
                            ord.customServiceName
                              ? `${ord.customServiceName} (Custom)`
                              : ord.categoryName}
                          </div>
                          <div className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/80">
                            {ord.specLabel} · {ord.conditionLabel}
                          </div>
                          {ord.technicianName && (
                            <div className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[var(--memphis-plum)]">
                              <Wrench className="h-3.5 w-3.5 text-[var(--memphis-pink)]" />
                              <span>{ord.technicianName}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div
                        className="text-right tabular-nums"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        <div className="text-sm font-bold text-[var(--memphis-plum)]">
                          {formatRupiah(ord.totalPrice)}
                        </div>
                        <div className="mt-1.5 flex items-center justify-end gap-2">
                          <LeadSourceBadge source={ord.leadSource} />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenInvoice(ord);
                            }}
                            className="memphis-focus inline-flex min-h-[44px] items-center gap-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            <span>Struk</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {ord.notes && (
                      <div className="mt-3 border-t-2 border-[var(--memphis-plum)]/20 pt-2.5 text-xs font-medium leading-relaxed text-[var(--memphis-plum)]/85">
                        {ord.notes}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </ResponsiveDrawer>
  );
}
