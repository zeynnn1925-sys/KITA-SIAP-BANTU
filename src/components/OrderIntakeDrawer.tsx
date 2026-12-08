import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  MessageCircle,
  MessageSquareText,
  Sparkles,
  Trash2,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { UpsertOrderInput } from '../store/useOpsStore';
import {
  CANONICAL_LEAD_SOURCES,
  CANONICAL_ORDER_STATUSES,
  CustomerRecord,
  LeadSource,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ServiceCategoryId,
  ServiceOrder,
  ServiceTariffCategory,
  Technician,
} from '../types';
import {
  buildWhatsAppTrackingUrl,
  formatDateID,
  formatRupiah,
  normalizePhone,
  parseWhatsAppOrderText,
  toLocalDateISO,
} from '../utils/format';
import { ServiceCategoryIcon } from './icons/KsbIcons';
import { ResponsiveDrawer } from './ResponsiveDrawer';

export interface OrderPrefill {
  date?: string;
  technicianId?: string;
  customerName?: string;
  customerPhone?: string;
  address?: string;
  area?: string;
  leadSource?: LeadSource;
  categoryId?: ServiceCategoryId;
}

interface OrderIntakeDrawerProps {
  open: boolean;
  editingOrder: ServiceOrder | null;
  prefill: OrderPrefill | null;
  tariffs: ServiceTariffCategory[];
  customers: CustomerRecord[];
  technicians: Technician[];
  orders: ServiceOrder[];
  publicBaseUrl?: string;
  onClose: () => void;
  onSave: (input: UpsertOrderInput) => Promise<void> | void;
  onDelete?: (orderId: string) => Promise<void> | void;
}

const LEAD_SOURCES: LeadSource[] = [...CANONICAL_LEAD_SOURCES];
const ORDER_STATUSES: OrderStatus[] = [...CANONICAL_ORDER_STATUSES];

const PAYMENT_STATUSES: PaymentStatus[] = ['Belum Bayar', 'DP', 'Lunas'];
const PAYMENT_METHODS: PaymentMethod[] = ['Transfer Bank', 'QRIS', 'Tunai'];

export function OrderIntakeDrawer({
  open,
  editingOrder,
  prefill,
  tariffs,
  customers,
  technicians,
  orders,
  publicBaseUrl = '',
  onClose,
  onSave,
  onDelete,
}: OrderIntakeDrawerProps) {
  const defaultCat = tariffs[0];

  const [date, setDate] = useState(() => toLocalDateISO());
  const [time, setTime] = useState('09:00');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('');
  const [leadSource, setLeadSource] = useState<LeadSource>('WhatsApp');
  const [campaignTag, setCampaignTag] = useState('');
  const [status, setStatus] = useState<OrderStatus>('Baru Masuk');
  const [technicianId, setTechnicianId] = useState<string>('');

  const [waParserOpen, setWaParserOpen] = useState(false);
  const [waRawText, setWaRawText] = useState('');
  const [waParsedFeedback, setWaParsedFeedback] = useState('');

  const [categoryId, setCategoryId] = useState<ServiceCategoryId>(defaultCat?.id ?? '');
  const [specId, setSpecId] = useState(defaultCat?.specs?.[0]?.id ?? '');
  const [specLabel, setSpecLabel] = useState(defaultCat?.specs?.[0]?.label ?? '');
  const [conditionId, setConditionId] = useState(defaultCat?.conditions?.[0]?.id ?? '');
  const [conditionLabel, setConditionLabel] = useState(
    defaultCat?.conditions?.[0]?.label ?? ''
  );
  const [customServiceName, setCustomServiceName] = useState('');

  const [basePrice, setBasePrice] = useState<number>(
    defaultCat?.specs?.[0]?.basePrice ?? 0
  );
  const [conditionCost, setConditionCost] = useState<number>(
    defaultCat?.conditions?.[0]?.extraCost ?? 0
  );
  const [discount, setDiscount] = useState<number>(0);
  const [operationalCost, setOperationalCost] = useState<number>(0);
  const [technicianFee, setTechnicianFee] = useState<number>(0);

  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Belum Bayar');
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('Transfer Bank');
  const [paidAmount, setPaidAmount] = useState<number>(0);

  const [notes, setNotes] = useState('');
  const [saveToMasterTariff, setSaveToMasterTariff] = useState(false);

  const [dismissedRepeatPrompt, setDismissedRepeatPrompt] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setSaving(false);
    setConfirmDelete(false);
    setSaveToMasterTariff(false);
    setDismissedRepeatPrompt(false);
    setWaParserOpen(false);
    setWaRawText('');
    setWaParsedFeedback('');

    if (editingOrder) {
      setDate(editingOrder.date);
      setTime(editingOrder.time || '09:00');
      setCustomerName(editingOrder.customerName);
      setCustomerPhone(editingOrder.customerPhone);
      setAddress(editingOrder.address);
      setArea(editingOrder.area);
      setLeadSource(editingOrder.leadSource);
      setCampaignTag(editingOrder.campaignTag ?? '');
      setStatus(editingOrder.status);
      setTechnicianId(editingOrder.technicianId ?? '');
      setCategoryId(editingOrder.categoryId);
      setSpecId(editingOrder.specId);
      setSpecLabel(editingOrder.specLabel);
      setConditionId(editingOrder.conditionId);
      setConditionLabel(editingOrder.conditionLabel);
      setCustomServiceName(editingOrder.customServiceName ?? '');
      setBasePrice(editingOrder.basePrice);
      setConditionCost(editingOrder.conditionCost);
      setDiscount(editingOrder.discount);
      setOperationalCost(editingOrder.operationalCost ?? 0);
      setTechnicianFee(editingOrder.technicianFee ?? 0);
      setPaymentStatus(editingOrder.paymentStatus ?? 'Belum Bayar');
      setPaymentMethod(editingOrder.paymentMethod ?? 'Transfer Bank');
      setPaidAmount(editingOrder.paidAmount ?? 0);
      setNotes(editingOrder.notes);
    } else {
      const catId = prefill?.categoryId ?? tariffs[0]?.id ?? '';
      const cat = tariffs.find((t) => t.id === catId) ?? tariffs[0];
      const firstSpec = cat?.specs?.[0];
      const firstCond = cat?.conditions?.[0];

      setDate(prefill?.date ?? toLocalDateISO());
      setTime('09:00');
      setCustomerName(prefill?.customerName ?? '');
      setCustomerPhone(prefill?.customerPhone ?? '');
      setAddress(prefill?.address ?? '');
      setArea(prefill?.area ?? '');
      setLeadSource(prefill?.leadSource ?? 'WhatsApp');
      setCampaignTag('');
      setStatus(prefill?.technicianId ? 'Dijadwalkan' : 'Baru Masuk');
      setTechnicianId(prefill?.technicianId ?? '');
      setCategoryId(cat?.id ?? '');
      setSpecId(firstSpec?.id ?? '');
      setSpecLabel(cat?.isCustom ? '' : firstSpec?.label ?? '');
      setConditionId(firstCond?.id ?? '');
      setConditionLabel(cat?.isCustom ? '' : firstCond?.label ?? '');
      setCustomServiceName('');
      setBasePrice(firstSpec?.basePrice ?? 0);
      setConditionCost(firstCond?.extraCost ?? 0);
      setDiscount(0);
      setOperationalCost(0);
      setTechnicianFee(0);
      setPaymentStatus('Belum Bayar');
      setPaymentMethod('Transfer Bank');
      setPaidAmount(0);
      setNotes('');
    }
  }, [open, editingOrder, prefill, tariffs]);

  const selectableTariffs = useMemo(
    () => tariffs.filter((t) => t.isActive !== false || t.id === categoryId),
    [tariffs, categoryId]
  );

  const currentCategory = useMemo(
    () => tariffs.find((t) => t.id === categoryId) ?? tariffs[0] ?? null,
    [tariffs, categoryId]
  );

  const matchedCustomer = useMemo(() => {
    if (editingOrder) return null;
    const normInputPhone = normalizePhone(customerPhone);
    const trimmedName = customerName.trim().toLowerCase();

    if (normInputPhone.length >= 6) {
      const byPhone = customers.find(
        (c) =>
          c.normalizedPhone === normInputPhone ||
          (normInputPhone.length >= 7 &&
            c.normalizedPhone.endsWith(normInputPhone.slice(-7)))
      );
      if (byPhone) return byPhone;
    }

    if (trimmedName.length >= 3) {
      const byName = customers.find((c) =>
        c.name.toLowerCase().includes(trimmedName)
      );
      if (byName) return byName;
    }
    return null;
  }, [editingOrder, customerPhone, customerName, customers]);

  const sortedTechnicians = useMemo(() => {
    return [...technicians]
      .filter((t) => t.isActive || t.id === technicianId)
      .sort((a, b) => {
        const aMatch = a.specialtyCategoryIds.includes(categoryId) ? 0 : 1;
        const bMatch = b.specialtyCategoryIds.includes(categoryId) ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        return a.name.localeCompare(b.name);
      });
  }, [technicians, categoryId, technicianId]);

  const techConflictOrder = useMemo(() => {
    if (!technicianId || status === 'Dibatalkan') return null;
    return (
      orders.find(
        (o) =>
          o.id !== editingOrder?.id &&
          o.status !== 'Dibatalkan' &&
          o.technicianId === technicianId &&
          o.date === date &&
          o.time === time
      ) ?? null
    );
  }, [technicianId, date, time, status, orders, editingOrder]);

  const handleCategoryChange = (newCatId: ServiceCategoryId) => {
    const cat = tariffs.find((t) => t.id === newCatId) ?? tariffs[0];
    if (!cat) return;
    const firstSpec = cat.specs?.[0];
    const firstCond = cat.conditions?.[0];

    setCategoryId(cat.id);
    setSpecId(firstSpec?.id ?? '');
    setSpecLabel(cat.isCustom ? '' : firstSpec?.label ?? '');
    setConditionId(firstCond?.id ?? '');
    setConditionLabel(cat.isCustom ? '' : firstCond?.label ?? '');
    setBasePrice(firstSpec?.basePrice ?? 0);
    setConditionCost(firstCond?.extraCost ?? 0);
  };

  const handleSpecSelect = (newSpecId: string) => {
    const spec = currentCategory?.specs?.find((s) => s.id === newSpecId);
    if (!spec) return;
    setSpecId(spec.id);
    setSpecLabel(spec.label);
    setBasePrice(spec.basePrice);
  };

  const handleConditionSelect = (newCondId: string) => {
    const cond = currentCategory?.conditions?.find((c) => c.id === newCondId);
    if (!cond) return;
    setConditionId(cond.id);
    setConditionLabel(cond.label);
    setConditionCost(cond.extraCost);
  };

  const applyMatchedCustomer = () => {
    if (!matchedCustomer) return;
    setCustomerName(matchedCustomer.name);
    setCustomerPhone(matchedCustomer.phone);
    setAddress(matchedCustomer.latestAddress);
    setArea(matchedCustomer.latestArea);
    setLeadSource('Langganan/Repeat');
    setDismissedRepeatPrompt(true);
  };

  const handleParseWhatsAppChat = () => {
    const parsed = parseWhatsAppOrderText(waRawText, tariffs);
    let filledCount = 0;

    if (parsed.customerName) {
      setCustomerName(parsed.customerName);
      filledCount += 1;
    }
    if (parsed.customerPhone) {
      setCustomerPhone(parsed.customerPhone);
      filledCount += 1;
    }
    if (parsed.address) {
      setAddress(parsed.address);
      filledCount += 1;
    }
    if (parsed.area) {
      setArea(parsed.area);
      filledCount += 1;
    }
    if (parsed.date) {
      setDate(parsed.date);
      filledCount += 1;
    }
    if (parsed.time) {
      setTime(parsed.time);
      filledCount += 1;
    }
    if (parsed.leadSource) {
      setLeadSource(parsed.leadSource);
    }
    if (parsed.categoryId) {
      handleCategoryChange(parsed.categoryId);
      filledCount += 1;
    }
    if (parsed.notes) {
      setNotes(parsed.notes);
    }

    setWaParsedFeedback(
      filledCount > 0
        ? `Berhasil mengisi ${filledCount} bagian data otomatis dari chat.`
        : 'Teks terlalu singkat. Isi manual atau gunakan format "Nama: ... / WA: ...".'
    );
  };

  const totalPrice = Math.max(
    0,
    Math.round(basePrice + conditionCost - discount)
  );
  const netProfit = totalPrice - operationalCost - technicianFee;

  const effectivePaidAmount =
    paymentStatus === 'Lunas'
      ? totalPrice
      : paymentStatus === 'Belum Bayar'
        ? 0
        : Math.min(totalPrice, Math.max(0, Math.round(paidAmount)));

  const masterTariffChanged = useMemo(() => {
    if (!currentCategory || currentCategory.isCustom) return false;
    const spec = currentCategory.specs.find((s) => s.id === specId);
    const cond = currentCategory.conditions.find((c) => c.id === conditionId);
    return (
      (spec && spec.basePrice !== basePrice) ||
      (cond && cond.extraCost !== conditionCost)
    );
  }, [currentCategory, specId, conditionId, basePrice, conditionCost]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!currentCategory) {
      setErrorMsg(
        'Tambahkan minimal 1 kategori layanan di Master Jasa terlebih dahulu.'
      );
      return;
    }
    if (!customerName.trim()) {
      setErrorMsg('Nama pelanggan wajib diisi.');
      return;
    }
    if (!customerPhone.trim()) {
      setErrorMsg('Nomor WhatsApp pelanggan wajib diisi.');
      return;
    }
    if (currentCategory.isCustom && !customServiceName.trim()) {
      setErrorMsg('Nama layanan custom wajib diisi.');
      return;
    }

    setErrorMsg('');
    setSaving(true);
    try {
      await onSave({
        id: editingOrder?.id,
        date,
        time,
        customerName,
        customerPhone,
        address,
        area,
        leadSource,
        campaignTag: campaignTag.trim() || undefined,
        externalRef: editingOrder?.externalRef,
        status,
        categoryId,
        specId,
        specLabel: specLabel.trim() || 'Standar',
        conditionId,
        conditionLabel: conditionLabel.trim() || 'Normal',
        customServiceName: currentCategory.isCustom ? customServiceName : undefined,
        technicianId: technicianId || null,
        basePrice,
        conditionCost,
        discount,
        operationalCost,
        technicianFee,
        paymentStatus,
        paymentMethod,
        paidAmount: effectivePaidAmount,
        notes,
        saveToMasterTariff,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan order ke server.'
      );
    } finally {
      setSaving(false);
    }
  };

  const formId = 'ksb-order-intake-form';

  return (
    <ResponsiveDrawer
      open={open}
      onClose={onClose}
      title={
        editingOrder
          ? `Edit Order ${editingOrder.invoiceNumber}`
          : 'Input Order Baru'
      }
      subtitle={
        editingOrder?.trackingCode
          ? `Kode Lacak Pelanggan: ${editingOrder.trackingCode}`
          : 'Catat pesanan masuk dari WhatsApp, TikTok, atau repeat order pelanggan'
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold text-[var(--memphis-plum)]">
            {matchedCustomer ? (
              <span>
                Riwayat:{' '}
                <strong className="font-mono text-[var(--memphis-plum)] tabular-nums">
                  {matchedCustomer.totalOrders}x
                </strong>{' '}
                order
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums">
                Total: {formatRupiah(totalPrice)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form={formId}
              disabled={saving}
              className="memphis-interactive memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-5 text-xs font-bold text-[var(--memphis-yellow)] shadow-[4px_4px_0_0_var(--memphis-pink)] disabled:opacity-50"
            >
              {saving
                ? 'Menyimpan...'
                : editingOrder
                  ? 'Simpan Perubahan'
                  : 'Simpan Order'}
            </button>
          </div>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-5">
        {errorMsg && (
          <div className="rounded-xl border-[2.5px] border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3.5 py-2.5 text-xs font-bold text-[var(--memphis-yellow)]">
            {errorMsg}
          </div>
        )}

        {/* Tracking Code & WA Share Bar (Edit Mode) */}
        {editingOrder && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/35 p-3.5 shadow-[4px_4px_0_0_var(--memphis-plum)]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
                  Kode Lacak Pelanggan:
                </span>
                <span className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--memphis-plum)]">
                  {editingOrder.trackingCode || '-'}
                </span>
                {editingOrder.isTest && (
                  <span className="rounded-md border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--memphis-yellow)]">
                    ORDER UJI
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[var(--memphis-plum)]/80">
                Pelanggan verifikasi di /lacak memakai kode ini + 4 digit akhir nomor WA.
              </div>
            </div>
            <a
              href={buildWhatsAppTrackingUrl(editingOrder, publicBaseUrl).url}
              target="_blank"
              rel="noopener noreferrer"
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Kirim Kode & Link Lacak via WA</span>
            </a>
          </div>
        )}

        {/* WhatsApp Business Chat Parser (Create Mode) */}
        {!editingOrder && (
          <div className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/35 p-3.5 shadow-[4px_4px_0_0_var(--memphis-plum)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs font-bold text-[var(--memphis-plum)]">
                <MessageSquareText className="h-4 w-4 text-[var(--memphis-plum)]" />
                <span>Tempel Chat WhatsApp Pelanggan</span>
              </div>
              <button
                type="button"
                onClick={() => setWaParserOpen((prev) => !prev)}
                className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]"
              >
                {waParserOpen ? 'Tutup Parser' : 'Isi Otomatis dari Chat'}
              </button>
            </div>

            {waParserOpen && (
              <div className="mt-3 space-y-2.5">
                <textarea
                  rows={3}
                  value={waRawText}
                  onChange={(e) => setWaRawText(e.target.value)}
                  placeholder="Contoh: Nama: Ibu Sinta | WA: 081299887766 | Alamat: Jl. Kemang Raya No 8 Jaksel | Mau cuci toren besok jam 10.00 (dari TikTok)"
                  className="w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 py-2.5 text-xs font-medium text-[var(--memphis-plum)] placeholder:text-[var(--memphis-plum)]/55"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--memphis-plum)]">
                    {waParsedFeedback ||
                      'Ekstrak nama, nomor WA, alamat, area, jam & jasa otomatis.'}
                  </span>
                  <button
                    type="button"
                    onClick={handleParseWhatsAppChat}
                    disabled={!waRawText.trim()}
                    className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] disabled:opacity-45"
                  >
                    Ekstrak Data Chat
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Schedule & Status */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
              Tanggal Pengerjaan
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
              Jam / Waktu
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
              Status Order
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
            >
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Technician Assignment */}
        <div className="rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/25 p-3.5 shadow-[4px_4px_0_0_var(--memphis-plum)]">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 font-mono text-xs font-bold text-[var(--memphis-plum)]">
              <Wrench className="h-4 w-4" />
              <span>Penugasan Teknisi / Mitra Lapangan</span>
            </label>
            <span className="text-[11px] font-bold text-[var(--memphis-plum)]/75">
              Opsional
            </span>
          </div>

          <select
            value={technicianId}
            onChange={(e) => {
              const nextId = e.target.value;
              setTechnicianId(nextId);
              if (nextId && status === 'Baru Masuk') {
                setStatus('Dijadwalkan');
              }
            }}
            className="mt-2 h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
          >
            <option value="">Belum ditugaskan (antrean dispatch)</option>
            {sortedTechnicians.map((tech) => {
              const isSpecialist = tech.specialtyCategoryIds.includes(categoryId);
              return (
                <option key={tech.id} value={tech.id}>
                  {tech.name}
                  {isSpecialist ? ' ★ Rekomendasi Kategori' : ''}
                  {!tech.isActive ? ' (Nonaktif)' : ''}
                </option>
              );
            })}
          </select>

          {techConflictOrder && (
            <div className="mt-2.5 flex items-start gap-2 rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3 py-2 text-xs font-semibold text-[var(--memphis-yellow)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--memphis-yellow)]" />
              <span>
                Perhatian: Teknisi ini sudah memiliki jadwal{' '}
                <strong className="font-mono font-bold">
                  {techConflictOrder.invoiceNumber}
                </strong>{' '}
                ({techConflictOrder.customerName}) pada tanggal & jam yang sama.
              </span>
            </div>
          )}
        </div>

        {/* Customer Info */}
        <div className="space-y-3.5 border-t-[2.5px] border-[var(--memphis-plum)] pt-4">
          <div className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
            Data Pelanggan & Sumber Lead
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Nama Pelanggan
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  setDismissedRepeatPrompt(false);
                }}
                placeholder="Contoh: Budi Santoso"
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Nomor WhatsApp
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => {
                  setCustomerPhone(e.target.value);
                  setDismissedRepeatPrompt(false);
                }}
                placeholder="0812xxxxxxxx"
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)]"
              />
            </div>
          </div>

          {matchedCustomer && !dismissedRepeatPrompt && (
            <div className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/45 p-3.5 shadow-[4px_4px_0_0_var(--memphis-plum)]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]">
                    <UserCheck className="h-4 w-4 text-[var(--memphis-plum)]" />
                  </span>
                  <div className="text-xs">
                    <div className="font-mono font-bold text-[var(--memphis-plum)]">
                      Pelanggan Lama Terdeteksi: {matchedCustomer.name}
                    </div>
                    <div className="mt-0.5 text-[var(--memphis-plum)]/90">
                      Terakhir order{' '}
                      <span className="font-bold">
                        {matchedCustomer.lastCategoryName}
                      </span>{' '}
                      pada{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {formatDateID(matchedCustomer.lastOrderDate)}
                      </span>{' '}
                      ({matchedCustomer.totalOrders}x order · LTV{' '}
                      <span className="font-mono font-bold tabular-nums">
                        {formatRupiah(matchedCustomer.totalSpend)}
                      </span>
                      ).
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={applyMatchedCustomer}
                        className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-3 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Isi Alamat & Tandai Repeat Order</span>
                      </button>
                      {leadSource !== 'Langganan/Repeat' && (
                        <button
                          type="button"
                          onClick={() => {
                            setLeadSource('Langganan/Repeat');
                            setDismissedRepeatPrompt(true);
                          }}
                          className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)]"
                        >
                          Set Langganan/Repeat Saja
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedRepeatPrompt(true)}
                  className="memphis-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]"
                  aria-label="Abaikan deteksi"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Alamat Lengkap Lokasi
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Nama jalan, nomor rumah, atau apartemen/kost"
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Area / Kota
              </label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Jakarta Selatan"
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[var(--memphis-plum)]">
                Sumber Lead
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {LEAD_SOURCES.map((src) => {
                  const active = leadSource === src;
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setLeadSource(src)}
                      className={`memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] px-2.5 text-xs font-bold whitespace-nowrap ${
                        active
                          ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-pink)]'
                          : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] hover:bg-[var(--memphis-mint)]/30'
                      }`}
                    >
                      {src}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Tag Kampanye / UTM (Opsional)
              </label>
              <input
                type="text"
                value={campaignTag}
                onChange={(e) => setCampaignTag(e.target.value)}
                placeholder="Contoh: promo_toren_nov atau bio_tiktok"
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-semibold text-[var(--memphis-plum)]"
              />
            </div>
          </div>
        </div>

        {/* Service Category & Dynamic Parameters */}
        {currentCategory ? (
          <div className="space-y-3.5 border-t-[2.5px] border-[var(--memphis-plum)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-mono text-sm font-bold text-[var(--memphis-plum)]">
                <ServiceCategoryIcon
                  categoryId={categoryId}
                  iconKey={currentCategory.iconKey}
                  className="h-5 w-5"
                />
                <span>Kategori Jasa & Parameter Lapangan</span>
              </span>
              <span className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums">
                Siklus {currentCategory.repeatCycleDays} hr
              </span>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="block text-xs font-bold text-[var(--memphis-plum)]">
                  Pilih Kategori Jasa ({selectableTariffs.length} tersedia)
                </label>
                <span className="truncate rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--memphis-plum)]">
                  {currentCategory.code}. {currentCategory.shortName}
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Pilih Kategori Jasa"
                className="grid grid-cols-2 gap-2 sm:grid-cols-3"
              >
                {selectableTariffs.map((t) => {
                  const selected = t.id === categoryId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleCategoryChange(t.id)}
                      className={`memphis-interactive memphis-focus group flex min-h-[52px] items-center gap-2 rounded-xl border-2 border-[var(--memphis-plum)] px-2.5 py-2 text-left ${
                        selected
                          ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[4px_4px_0_0_var(--memphis-pink)]'
                          : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] hover:bg-[var(--memphis-mint)]/25'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--memphis-plum)] ${
                          selected
                            ? 'bg-[var(--memphis-cream)]'
                            : 'bg-[var(--memphis-mint)]/35'
                        }`}
                      >
                        <ServiceCategoryIcon
                          categoryId={t.id}
                          iconKey={t.iconKey}
                          className="h-5 w-5"
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-[11px] font-bold leading-none text-[var(--memphis-plum)]/75 tabular-nums">
                          {t.code}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-xs font-bold leading-tight text-[var(--memphis-plum)]">
                          {t.shortName}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {currentCategory.isCustom ? (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                    Nama Layanan Custom
                  </label>
                  <input
                    type="text"
                    required
                    value={customServiceName}
                    onChange={(e) => setCustomServiceName(e.target.value)}
                    placeholder="Contoh: Bantu Bongkar Pasang Tenda Acara"
                    className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                      {currentCategory.specLabel}
                    </label>
                    <input
                      type="text"
                      value={specLabel}
                      onChange={(e) => setSpecLabel(e.target.value)}
                      placeholder="Ukuran / durasi / jumlah personel"
                      className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                      {currentCategory.conditionLabel}
                    </label>
                    <input
                      type="text"
                      value={conditionLabel}
                      onChange={(e) => setConditionLabel(e.target.value)}
                      placeholder="Kondisi atau detail pengerjaan"
                      className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                    {currentCategory.specLabel}
                  </label>
                  <select
                    value={specId}
                    onChange={(e) => handleSpecSelect(e.target.value)}
                    className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                  >
                    {currentCategory.specs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} ({formatRupiah(s.basePrice)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                    {currentCategory.conditionLabel}
                  </label>
                  <select
                    value={conditionId}
                    onChange={(e) => handleConditionSelect(e.target.value)}
                    className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                  >
                    {currentCategory.conditions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label} (+{formatRupiah(c.extraCost)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] p-3.5 text-xs font-bold text-[var(--memphis-yellow)]">
            Belum ada kategori layanan aktif. Buka menu Master Jasa untuk menambahkan kategori layanan terlebih dahulu.
          </div>
        )}

        {/* Flexible Price Calculator + Payment Tracking */}
        <div className="space-y-4 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 shadow-[5px_5px_0_0_var(--memphis-plum)]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
              Kalkulator Harga & Pembayaran
            </span>
            {masterTariffChanged && (
              <span className="inline-flex items-center gap-1 rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--memphis-plum)]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Harga manual</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Harga Dasar (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={5000}
                value={basePrice}
                onChange={(e) =>
                  setBasePrice(
                    Math.max(0, parseInt(e.target.value || '0', 10) || 0)
                  )
                }
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Biaya Kondisi (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={5000}
                value={conditionCost}
                onChange={(e) =>
                  setConditionCost(
                    Math.max(0, parseInt(e.target.value || '0', 10) || 0)
                  )
                }
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Diskon (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={5000}
                value={discount}
                onChange={(e) =>
                  setDiscount(
                    Math.max(0, parseInt(e.target.value || '0', 10) || 0)
                  )
                }
                className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 py-2.5">
            <span className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
              Total Tagihan Pelanggan
            </span>
            <span className="font-mono text-xl font-bold text-[var(--memphis-plum)] tabular-nums">
              {formatRupiah(totalPrice)}
            </span>
          </div>

          {/* Internal Cost, Technician Fee & Net Profit */}
          <div className="space-y-3 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/20 p-3">
            <div className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
              Biaya Operasional & Margin Laba (Internal)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Biaya Modal / Bahan / Transport (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={operationalCost}
                  onChange={(e) =>
                    setOperationalCost(
                      Math.max(0, parseInt(e.target.value || '0', 10) || 0)
                    )
                  }
                  className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Komisi / Fee Teknisi (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={technicianFee}
                  onChange={(e) =>
                    setTechnicianFee(
                      Math.max(0, parseInt(e.target.value || '0', 10) || 0)
                    )
                  }
                  className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 py-2 text-xs">
              <span className="font-mono font-bold text-[var(--memphis-plum)]">
                Estimasi Laba Bersih
              </span>
              <span
                className={`rounded-md border-2 px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums ${
                  netProfit >= 0
                    ? 'border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                    : 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                }`}
              >
                {formatRupiah(netProfit)}
              </span>
            </div>
          </div>

          {/* Payment Status & Method */}
          <div className="space-y-3 border-t-2 border-[var(--memphis-plum)]/30 pt-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Status Pembayaran
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {PAYMENT_STATUSES.map((pst) => {
                    const active = paymentStatus === pst;
                    return (
                      <button
                        key={pst}
                        type="button"
                        onClick={() => {
                          setPaymentStatus(pst);
                          if (pst === 'Lunas') setPaidAmount(totalPrice);
                          else if (pst === 'Belum Bayar') setPaidAmount(0);
                          else if (paidAmount === 0 || paidAmount >= totalPrice) {
                            setPaidAmount(Math.round(totalPrice * 0.5));
                          }
                        }}
                        className={`memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] px-2 text-xs font-bold ${
                          active
                            ? pst === 'Lunas'
                              ? 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                              : pst === 'DP'
                                ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                                : 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)]'
                            : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]/35'
                        }`}
                      >
                        {pst}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Metode Pembayaran
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {paymentStatus === 'DP' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="text-xs font-bold text-[var(--memphis-plum)]">
                  Nominal DP Masuk (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  max={totalPrice}
                  step={5000}
                  value={paidAmount}
                  onChange={(e) =>
                    setPaidAmount(
                      Math.max(0, parseInt(e.target.value || '0', 10) || 0)
                    )
                  }
                  className="h-11 w-44 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-right font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>
            )}
          </div>

          {currentCategory && !currentCategory.isCustom && (
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 border-t-2 border-[var(--memphis-plum)]/30 pt-2.5 text-xs font-bold text-[var(--memphis-plum)]">
              <input
                type="checkbox"
                checked={saveToMasterTariff}
                onChange={(e) => setSaveToMasterTariff(e.target.checked)}
                className="h-4 w-4 accent-[var(--memphis-plum)]"
              />
              <span>Simpan perubahan harga ini ke Master Tarif</span>
            </label>
          )}
        </div>

        {/* Field Notes */}
        <div>
          <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
            Catatan Lapangan / Teknisi
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Toren di lantai 3 perlu tangga 4m, akses parkiran motor aman..."
            className="w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 py-2.5 text-xs font-medium text-[var(--memphis-plum)] placeholder:text-[var(--memphis-plum)]/55"
          />
        </div>

        {/* Field Evidence Preview from Technician Portal */}
        {editingOrder &&
          ((editingOrder.beforePhotos?.length ?? 0) > 0 ||
            (editingOrder.afterPhotos?.length ?? 0) > 0 ||
            Boolean(editingOrder.fieldReportNotes)) && (
            <div className="space-y-3 rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/20 p-4">
              <div className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
                Bukti Foto & Laporan Teknisi Lapangan
              </div>
              {editingOrder.fieldReportNotes && (
                <div className="rounded-xl border-2 border-[var(--memphis-plum)]/30 bg-[var(--memphis-cream)] px-3 py-2 text-xs font-medium text-[var(--memphis-plum)]">
                  {editingOrder.fieldReportNotes}
                </div>
              )}
              {(editingOrder.beforePhotos?.length ?? 0) > 0 && (
                <div>
                  <div className="mb-1.5 text-[11px] font-bold uppercase text-[var(--memphis-plum)]/80">
                    Foto Sebelum ({editingOrder.beforePhotos?.length})
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {editingOrder.beforePhotos?.map((src, i) => (
                      <img
                        key={`b-${i}`}
                        src={src}
                        alt={`Sebelum ${i + 1}`}
                        className="h-20 w-full rounded-lg border-2 border-[var(--memphis-plum)] object-cover"
                      />
                    ))}
                  </div>
                </div>
              )}
              {(editingOrder.afterPhotos?.length ?? 0) > 0 && (
                <div>
                  <div className="mb-1.5 text-[11px] font-bold uppercase text-[var(--memphis-plum)]/80">
                    Foto Sesudah ({editingOrder.afterPhotos?.length})
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {editingOrder.afterPhotos?.map((src, i) => (
                      <img
                        key={`a-${i}`}
                        src={src}
                        alt={`Sesudah ${i + 1}`}
                        className="h-20 w-full rounded-lg border-2 border-[var(--memphis-plum)] object-cover"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        {/* Delete Confirmation */}
        {editingOrder && onDelete && (
          <div className="border-t-[2.5px] border-[var(--memphis-plum)] pt-3">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-[2.5px] border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3.5 py-2.5 text-xs shadow-[4px_4px_0_0_var(--memphis-pink)]">
                <span className="font-bold text-[var(--memphis-yellow)]">
                  Hapus permanen order {editingOrder.invoiceNumber}?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      if (saving) return;
                      setSaving(true);
                      try {
                        await onDelete(editingOrder.id);
                        onClose();
                      } catch (err) {
                        setErrorMsg(
                          err instanceof Error
                            ? err.message
                            : 'Gagal menghapus order.'
                        );
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-yellow)] bg-[var(--memphis-yellow)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] disabled:opacity-50"
                  >
                    Hapus
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-cream)]"
                  >
                    Batal
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3.5 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)]"
              >
                <Trash2 className="h-4 w-4" />
                <span>Hapus order ini</span>
              </button>
            )}
          </div>
        )}
      </form>
    </ResponsiveDrawer>
  );
}
