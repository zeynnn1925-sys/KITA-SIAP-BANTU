import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  MessageCircle,
  Printer,
  Search,
  Wallet,
} from 'lucide-react';
import { PaymentMethod, PaymentStatus, ServiceOrder } from '../types';
import {
  buildWhatsAppInvoiceUrl,
  buildWhatsAppTrackingUrl,
  formatDateID,
  formatPhoneDisplay,
  formatRupiah,
} from '../utils/format';
import { KsbBrandMark, ServiceCategoryIcon } from './icons/KsbIcons';
import { ResponsiveDrawer } from './ResponsiveDrawer';
import { OrderStatusBadge, PaymentStatusBadge } from './StatusBadge';

interface InvoicePreviewDrawerProps {
  order: ServiceOrder | null;
  publicBaseUrl?: string;
  onClose: () => void;
  onUpdatePayment: (
    orderId: string,
    paymentStatus: PaymentStatus,
    paymentMethod: PaymentMethod,
    paidAmount?: number
  ) => Promise<void> | void;
  onEditOrder: (order: ServiceOrder) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Transfer Bank', 'QRIS', 'Tunai'];

export function InvoicePreviewDrawer({
  order,
  publicBaseUrl = '',
  onClose,
  onUpdatePayment,
  onEditOrder,
}: InvoicePreviewDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [dpMode, setDpMode] = useState(false);
  const [dpInput, setDpInput] = useState(0);
  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethod>('Transfer Bank');
  const [updatingPayment, setUpdatingPayment] = useState(false);

  useEffect(() => {
    if (!order) return;
    setCopied(false);
    setDpMode(false);
    setUpdatingPayment(false);
    setSelectedMethod(order.paymentMethod ?? 'Transfer Bank');
    setDpInput(
      order.paidAmount > 0
        ? order.paidAmount
        : Math.round(order.totalPrice * 0.5)
    );
  }, [order]);

  if (!order) {
    return (
      <ResponsiveDrawer open={false} onClose={onClose} title="">
        <div />
      </ResponsiveDrawer>
    );
  }

  const remaining = Math.max(0, order.totalPrice - order.paidAmount);
  const waInvoice = buildWhatsAppInvoiceUrl(order);
  const waTrack = buildWhatsAppTrackingUrl(order, publicBaseUrl);
  const serviceTitle =
    order.categoryId === 'jasa_custom' && order.customServiceName
      ? `${order.customServiceName} (Custom)`
      : order.categoryName;

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(waInvoice.message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <ResponsiveDrawer
      open={Boolean(order)}
      onClose={onClose}
      contentId="ksb-invoice-printable"
      maxWidthClass="md:max-w-lg"
      headerBadge={
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums">
            {order.invoiceNumber}
          </span>
          {order.trackingCode && (
            <span className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--memphis-plum)]">
              Lacak: {order.trackingCode}
            </span>
          )}
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
      }
      title="Rincian Keuangan & Invoice"
      subtitle={`Tanggal layanan ${formatDateID(order.date)} · ${order.time || '--:--'}`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onEditOrder(order)}
            className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
          >
            <Edit3 className="h-4 w-4" />
            <span>Edit Order</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Salin</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak</span>
            </button>

            <a
              href={waTrack.url}
              target="_blank"
              rel="noopener noreferrer"
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
            >
              <Search className="h-4 w-4" />
              <span>Kirim Lacak WA</span>
            </a>

            <a
              href={waInvoice.url}
              target="_blank"
              rel="noopener noreferrer"
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[4px_4px_0_0_var(--memphis-plum)]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Kirim Invoice WA</span>
            </a>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Branded Receipt Document Surface */}
        <div className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 shadow-[6px_6px_0_0_var(--memphis-plum)]">
          <div className="flex items-start justify-between gap-4 border-b-2 border-[var(--memphis-plum)] pb-4">
            <div className="flex items-center gap-2.5">
              <KsbBrandMark className="h-12 w-[72px] shrink-0" />
              <div>
                <div className="font-mono text-sm font-bold tracking-tight text-[var(--memphis-plum)]">
                  KITA SIAP BANTU
                </div>
                <div className="font-mono text-xs font-semibold text-[var(--memphis-plum)]/80 tabular-nums">
                  Reservasi: 0896 4357 3243
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="inline-block rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--memphis-plum)]">
                INVOICE RESMI
              </div>
              <div className="mt-1 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums">
                {order.invoiceNumber}
              </div>
              {order.trackingCode && (
                <div className="mt-0.5 font-mono text-[11px] font-bold text-[var(--memphis-plum)]/80">
                  Lacak: {order.trackingCode}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-b-2 border-[var(--memphis-plum)] py-4 text-xs sm:grid-cols-2">
            <div>
              <div className="font-mono text-[11px] font-bold uppercase tracking-wide text-[var(--memphis-plum)]/75">
                Ditagihkan Kepada
              </div>
              <div className="mt-1 font-mono text-sm font-bold text-[var(--memphis-plum)]">
                {order.customerName}
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-[var(--memphis-plum)] tabular-nums">
                {formatPhoneDisplay(order.customerPhone)}
              </div>
              <div className="mt-1 text-xs text-[var(--memphis-plum)]/85">
                {order.address || '-'}
                {order.area ? ` (${order.area})` : ''}
              </div>
            </div>

            <div className="sm:text-right">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wide text-[var(--memphis-plum)]/75">
                Jadwal & Penugasan
              </div>
              <div className="mt-1 font-mono font-bold text-[var(--memphis-plum)] tabular-nums">
                {formatDateID(order.date)} · {order.time || '--:--'}
              </div>
              <div className="mt-0.5 text-xs text-[var(--memphis-plum)]/85">
                Teknisi:{' '}
                <span className="font-bold text-[var(--memphis-plum)]">
                  {order.technicianName || 'Belum ditugaskan'}
                </span>
              </div>
              <div className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/80">
                Lead: {order.leadSource}
              </div>
            </div>
          </div>

          {/* Service Description & Itemized Charges */}
          <div className="py-4">
            <div className="flex items-start gap-3 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 p-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]">
                <ServiceCategoryIcon
                  categoryId={order.categoryId}
                  className="h-5 w-5"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
                  {serviceTitle}
                </div>
                <div className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/85">
                  {order.specLabel} · {order.conditionLabel}
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[var(--memphis-plum)]/85">
                <span>Harga Dasar ({order.specLabel})</span>
                <span className="font-mono font-bold text-[var(--memphis-plum)] tabular-nums">
                  {formatRupiah(order.basePrice)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[var(--memphis-plum)]/85">
                <span>Biaya Kondisi ({order.conditionLabel})</span>
                <span className="font-mono font-bold text-[var(--memphis-plum)] tabular-nums">
                  {formatRupiah(order.conditionCost)}
                </span>
              </div>
              {order.discount > 0 && (
                <div className="flex items-center justify-between font-bold text-[var(--memphis-plum)]">
                  <span>Diskon / Penyesuaian</span>
                  <span className="font-mono tabular-nums">
                    -{formatRupiah(order.discount)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between border-t-2 border-[var(--memphis-plum)] pt-2.5">
                <span className="font-mono font-bold text-[var(--memphis-plum)]">
                  Total Tagihan
                </span>
                <span className="font-mono text-lg font-bold text-[var(--memphis-plum)] tabular-nums">
                  {formatRupiah(order.totalPrice)}
                </span>
              </div>

              <div className="flex items-center justify-between text-[var(--memphis-plum)]">
                <span className="font-medium">
                  Sudah Dibayar ({order.paymentMethod})
                </span>
                <span className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-2 py-0.5 font-mono font-bold text-[var(--memphis-plum)] tabular-nums">
                  {formatRupiah(order.paidAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between border-t-2 border-dashed border-[var(--memphis-plum)]/45 pt-2.5">
                <span className="font-mono font-bold text-[var(--memphis-plum)]">
                  Sisa Tagihan
                </span>
                <span
                  className={`rounded-md border-2 px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums ${
                    remaining > 0
                      ? 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                      : 'border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                  }`}
                >
                  {formatRupiah(remaining)}
                </span>
              </div>
            </div>

            {order.notes && (
              <div className="mt-4 border-t-2 border-[var(--memphis-plum)]/30 pt-3 text-xs leading-relaxed text-[var(--memphis-plum)]/85">
                Catatan lapangan: {order.notes}
              </div>
            )}
          </div>
        </div>

        {/* Internal Margin Summary (hidden when printing customer receipt) */}
        <div className="no-print rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 p-4 shadow-[4px_4px_0_0_var(--memphis-plum)]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
              Ringkasan Margin Internal (Tidak Dicetak)
            </span>
            <span className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--memphis-plum)] tabular-nums">
              {order.totalPrice > 0
                ? `${Math.round(
                    ((order.totalPrice -
                      (order.operationalCost ?? 0) -
                      (order.technicianFee ?? 0)) /
                      order.totalPrice) *
                      100
                  )}% margin`
                : '0% margin'}
            </span>
          </div>
          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-[var(--memphis-plum)]/85">
              <span>Total Tagihan Pelanggan</span>
              <span className="font-mono font-bold tabular-nums text-[var(--memphis-plum)]">
                {formatRupiah(order.totalPrice)}
              </span>
            </div>
            <div className="flex justify-between text-[var(--memphis-plum)]/85">
              <span>Biaya Modal / Operasional</span>
              <span className="font-mono font-bold tabular-nums text-[var(--memphis-plum)]">
                -{formatRupiah(order.operationalCost ?? 0)}
              </span>
            </div>
            <div className="flex justify-between text-[var(--memphis-plum)]/85">
              <span>Komisi / Fee Teknisi</span>
              <span className="font-mono font-bold tabular-nums text-[var(--memphis-plum)]">
                -{formatRupiah(order.technicianFee ?? 0)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t-2 border-[var(--memphis-plum)] pt-2">
              <span className="font-mono font-bold text-[var(--memphis-plum)]">
                Laba Bersih Order
              </span>
              <span className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2.5 py-0.5 font-mono text-sm font-bold text-[var(--memphis-plum)] tabular-nums">
                {formatRupiah(
                  order.totalPrice -
                    (order.operationalCost ?? 0) -
                    (order.technicianFee ?? 0)
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Payment Controls (hidden when printing) */}
        <div className="no-print rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/25 p-4 shadow-[5px_5px_0_0_var(--memphis-plum)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs font-bold text-[var(--memphis-plum)]">
              <Wallet className="h-4 w-4" />
              <span>Status & Metode Pembayaran Cepat</span>
            </div>
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                disabled={updatingPayment}
                onClick={async () => {
                  if (updatingPayment) return;
                  const prevMethod = selectedMethod;
                  setSelectedMethod(method);
                  setUpdatingPayment(true);
                  try {
                    await onUpdatePayment(
                      order.id,
                      order.paymentStatus,
                      method,
                      order.paidAmount
                    );
                  } catch {
                    setSelectedMethod(prevMethod);
                  } finally {
                    setUpdatingPayment(false);
                  }
                }}
                className={`memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] px-3.5 text-xs font-bold disabled:opacity-60 ${
                  selectedMethod === method
                    ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-pink)]'
                    : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] hover:bg-[var(--memphis-mint)]/30'
                }`}
              >
                {method}
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={updatingPayment}
              onClick={async () => {
                if (updatingPayment) return;
                setUpdatingPayment(true);
                try {
                  await onUpdatePayment(order.id, 'Belum Bayar', selectedMethod, 0);
                  setDpMode(false);
                } catch {
                  // handled by caller toast
                } finally {
                  setUpdatingPayment(false);
                }
              }}
              className={`memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 px-2 text-xs font-bold disabled:opacity-60 ${
                order.paymentStatus === 'Belum Bayar'
                  ? 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)]'
                  : 'border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
              }`}
            >
              Belum Bayar
            </button>

            <button
              type="button"
              disabled={updatingPayment}
              onClick={() => setDpMode((prev) => !prev)}
              className={`memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] px-2 text-xs font-bold disabled:opacity-60 ${
                order.paymentStatus === 'DP' || dpMode
                  ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                  : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
              }`}
            >
              Catat DP
            </button>

            <button
              type="button"
              disabled={updatingPayment}
              onClick={async () => {
                if (updatingPayment) return;
                setUpdatingPayment(true);
                try {
                  await onUpdatePayment(
                    order.id,
                    'Lunas',
                    selectedMethod,
                    order.totalPrice
                  );
                  setDpMode(false);
                } catch {
                  // handled by caller toast
                } finally {
                  setUpdatingPayment(false);
                }
              }}
              className={`memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] px-2 text-xs font-bold disabled:opacity-60 ${
                order.paymentStatus === 'Lunas'
                  ? 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                  : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] hover:bg-[var(--memphis-mint)]/35'
              }`}
            >
              Tandai Lunas
            </button>
          </div>

          {dpMode && (
            <div className="mt-3 flex flex-wrap items-end gap-2 border-t-2 border-[var(--memphis-plum)]/30 pt-3">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Nominal DP Masuk (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  max={order.totalPrice}
                  step={5000}
                  value={dpInput}
                  onChange={(e) =>
                    setDpInput(
                      Math.max(0, parseInt(e.target.value || '0', 10) || 0)
                    )
                  }
                  className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>
              <button
                type="button"
                disabled={updatingPayment}
                onClick={async () => {
                  if (updatingPayment) return;
                  setUpdatingPayment(true);
                  try {
                    await onUpdatePayment(order.id, 'DP', selectedMethod, dpInput);
                    setDpMode(false);
                  } catch {
                    // keep DP mode open so user can adjust
                  } finally {
                    setUpdatingPayment(false);
                  }
                }}
                className="memphis-interactive memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)] disabled:opacity-60"
              >
                {updatingPayment ? 'Menyimpan...' : 'Simpan DP'}
              </button>
            </div>
          )}
        </div>
      </div>
    </ResponsiveDrawer>
  );
}
