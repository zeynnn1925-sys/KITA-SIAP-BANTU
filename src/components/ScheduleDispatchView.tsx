import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  Eye,
  Link2,
  MessageCircle,
  Plus,
  Receipt,
  RefreshCw,
  ShieldOff,
  Smartphone,
  Trash2,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { UpsertTechnicianInput } from '../store/useOpsStore';
import {
  OrderStatus,
  ServiceCategoryId,
  ServiceOrder,
  ServiceTariffCategory,
  Technician,
} from '../types';
import {
  addDaysISO,
  buildTechnicianDispatchUrl,
  formatDateID,
  formatPhoneDisplay,
  formatRupiah,
  normalizeBaseUrl,
} from '../utils/format';
import { EmptyStateScene, ServiceCategoryIcon } from './icons/KsbIcons';
import { ResponsiveDrawer } from './ResponsiveDrawer';
import { OrderStatusBadge, PaymentStatusBadge } from './StatusBadge';

interface ScheduleDispatchViewProps {
  orders: ServiceOrder[];
  technicians: Technician[];
  tariffs: ServiceTariffCategory[];
  todayISO: string;
  publicBaseUrl?: string;
  onEditOrder: (order: ServiceOrder) => void;
  onOpenInvoice: (order: ServiceOrder) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void> | void;
  onNewOrderForDate: (dateISO: string, technicianId?: string) => void;
  onUpsertTechnician: (input: UpsertTechnicianInput) => Promise<Technician>;
  onToggleTechnicianActive: (techId: string, isActive: boolean) => Promise<void> | void;
  onDeleteTechnician: (techId: string) => Promise<void> | void;
  onRotateTechToken?: (
    orderId: string
  ) => Promise<{ ok: boolean; techPortalToken?: string; error?: string }>;
  onRevokeTechToken?: (orderId: string) => Promise<{ ok: boolean; error?: string }>;
}

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function getShortDayName(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return DAY_NAMES[dt.getDay()] ?? '';
}

export function ScheduleDispatchView({
  orders,
  technicians,
  tariffs,
  todayISO,
  publicBaseUrl = '',
  onEditOrder,
  onOpenInvoice,
  onUpdateOrderStatus,
  onNewOrderForDate,
  onUpsertTechnician,
  onToggleTechnicianActive,
  onDeleteTechnician,
  onRotateTechToken,
  onRevokeTechToken,
}: ScheduleDispatchViewProps) {
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [rosterOpen, setRosterOpen] = useState(false);

  const [editingTech, setEditingTech] = useState<Technician | null>(null);
  const [techName, setTechName] = useState('');
  const [techPhone, setTechPhone] = useState('');
  const [techSpecialties, setTechSpecialties] = useState<ServiceCategoryId[]>(() =>
    tariffs[0]?.id ? [tariffs[0].id] : []
  );
  const [techNotes, setTechNotes] = useState('');
  const [techFormError, setTechFormError] = useState('');
  const [confirmDeleteTechId, setConfirmDeleteTechId] = useState<string | null>(
    null
  );
  const [copiedTaskOrderId, setCopiedTaskOrderId] = useState<string | null>(null);
  const [previewOrderId, setPreviewOrderId] = useState<string | null>(null);
  const [previewReloadKey, setPreviewReloadKey] = useState(0);

  const activePreviewOrder = useMemo(
    () => (previewOrderId ? orders.find((o) => o.id === previewOrderId) ?? null : null),
    [orders, previewOrderId]
  );

  useEffect(() => {
    if (!previewOrderId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewOrderId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewOrderId]);

  const dateStrip = useMemo(() => {
    const items: { dateISO: string; dayName: string; dayNum: string; isToday: boolean }[] =
      [];
    for (let offset = -2; offset <= 7; offset++) {
      const iso = addDaysISO(todayISO, offset);
      items.push({
        dateISO: iso,
        dayName: getShortDayName(iso),
        dayNum: iso.slice(8, 10),
        isToday: iso === todayISO,
      });
    }
    return items;
  }, [todayISO]);

  const ordersForDay = useMemo(() => {
    return orders
      .filter((o) => o.date === selectedDate && o.status !== 'Dibatalkan')
      .sort((a, b) => (a.time || '09:00').localeCompare(b.time || '09:00'));
  }, [orders, selectedDate]);

  const unassignedOrders = useMemo(
    () => ordersForDay.filter((o) => !o.technicianId),
    [ordersForDay]
  );

  const countByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      if (o.status === 'Dibatalkan') continue;
      map.set(o.date, (map.get(o.date) ?? 0) + 1);
    }
    return map;
  }, [orders]);

  const conflictOrderIds = useMemo(() => {
    const bucket = new Map<string, string[]>();
    for (const o of ordersForDay) {
      if (!o.technicianId) continue;
      const key = `${o.technicianId}__${o.time || '09:00'}`;
      const list = bucket.get(key) ?? [];
      list.push(o.id);
      bucket.set(key, list);
    }
    const conflicts = new Set<string>();
    for (const ids of bucket.values()) {
      if (ids.length > 1) {
        ids.forEach((id) => conflicts.add(id));
      }
    }
    return conflicts;
  }, [ordersForDay]);

  const activeTechs = useMemo(
    () => technicians.filter((t) => t.isActive),
    [technicians]
  );

  const activeTariffs = useMemo(
    () => tariffs.filter((t) => t.isActive !== false),
    [tariffs]
  );

  const iconKeyMap = useMemo(() => {
    const map = new Map<string, ServiceTariffCategory['iconKey']>();
    for (const t of tariffs) map.set(t.id, t.iconKey);
    return map;
  }, [tariffs]);

  const startNewTechForm = () => {
    setEditingTech(null);
    setTechName('');
    setTechPhone('');
    setTechSpecialties(activeTariffs[0]?.id ? [activeTariffs[0].id] : []);
    setTechNotes('');
    setTechFormError('');
  };

  const startEditTech = (t: Technician) => {
    setEditingTech(t);
    setTechName(t.name);
    setTechPhone(t.phone);
    setTechSpecialties(t.specialtyCategoryIds);
    setTechNotes(t.notes);
    setTechFormError('');
  };

  const toggleSpecialty = (catId: ServiceCategoryId) => {
    setTechSpecialties((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const handleSaveTech = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!techName.trim() || !techPhone.trim()) {
      setTechFormError('Nama dan nomor WhatsApp teknisi wajib diisi.');
      return;
    }
    setTechFormError('');
    try {
      await onUpsertTechnician({
        id: editingTech?.id,
        name: techName.trim(),
        phone: techPhone.trim(),
        specialtyCategoryIds: techSpecialties,
        isActive: editingTech ? editingTech.isActive : true,
        notes: techNotes.trim(),
      });
      startNewTechForm();
    } catch (err) {
      setTechFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan data teknisi.'
      );
    }
  };

  const nextProgressionStatus = (
    status: OrderStatus
  ): { next: OrderStatus; label: string } | null => {
    if (status === 'Baru Masuk') return { next: 'Dijadwalkan', label: 'Jadwalkan' };
    if (status === 'Dijadwalkan') return { next: 'Dikerjakan', label: 'Mulai Kerja' };
    if (status === 'Dikerjakan') return { next: 'Selesai', label: 'Selesaikan' };
    return null;
  };

  return (
    <div className="space-y-5">
      {/* Header & Date Scroller */}
      <div
        className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-5"
        style={{ boxShadow: 'var(--memphis-shadow-md)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                className="text-[20px] font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Jadwal Harian Teknisi & Dispatch
              </h2>
              <span
                className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2.5 py-0.5 text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {formatDateID(selectedDate)}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-[var(--memphis-plum)]/80">
              Pantau pembagian tugas harian, cegah bentrok jam, dan kirim detail order ke WhatsApp mitra
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]">
              <Calendar className="h-4 w-4 text-[var(--memphis-plum)]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="bg-transparent text-xs font-bold text-[var(--memphis-plum)] focus:outline-none"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
                aria-label="Pilih tanggal jadwal"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                startNewTechForm();
                setRosterOpen(true);
              }}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '2px 2px 0 0 var(--memphis-plum)',
              }}
            >
              <UserCog className="h-4 w-4" />
              <span>Kelola Mitra ({technicians.length})</span>
            </button>

            <button
              type="button"
              onClick={() => onNewOrderForDate(selectedDate)}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '3px 3px 0 0 var(--memphis-plum)',
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Jadwalkan Order</span>
            </button>
          </div>
        </div>

        {/* Horizontal Date Strip */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1.5">
          {dateStrip.map((item) => {
            const active = selectedDate === item.dateISO;
            const jobCount = countByDate.get(item.dateISO) ?? 0;
            return (
              <button
                key={item.dateISO}
                type="button"
                onClick={() => setSelectedDate(item.dateISO)}
                className={`memphis-interactive memphis-focus flex min-h-[68px] min-w-[76px] shrink-0 flex-col items-center justify-center rounded-2xl border-[2.5px] border-[var(--memphis-plum)] px-3 py-2 ${
                  active
                    ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                    : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
                }`}
                style={{
                  boxShadow: active ? '3px 3px 0 0 var(--memphis-plum)' : 'none',
                }}
              >
                <span className="text-[11px] font-bold">
                  {item.isToday ? 'Hari Ini' : item.dayName}
                </span>
                <span
                  className="mt-0.5 text-[20px] font-bold leading-none tabular-nums"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  {item.dayNum}
                </span>
                <span
                  className={`mt-1 rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    jobCount > 0
                      ? 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                      : 'text-[var(--memphis-plum)]/65'
                  }`}
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  {jobCount} order
                </span>
              </button>
            );
          })}
        </div>

        {/* Day Operational Summary Strip */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t-2 border-[var(--memphis-plum)]/25 pt-3 text-xs font-medium text-[var(--memphis-plum)]">
          <span>
            Total tugas tanggal ini:{' '}
            <strong
              className="font-bold tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {ordersForDay.length}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Belum ada teknisi:{' '}
            <strong
              className="font-bold tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {unassignedOrders.length}
            </strong>
          </span>
          {conflictOrderIds.size > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 rounded-md border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-2 py-0.5 font-bold text-[var(--memphis-yellow)]">
                <AlertTriangle className="h-3.5 w-3.5 text-[var(--memphis-pink)]" />
                Terdeteksi bentrok jam teknisi ({conflictOrderIds.size} order)
              </span>
            </>
          )}
        </div>
      </div>

      {/* Unassigned Orders Alert Queue */}
      {unassignedOrders.length > 0 && (
        <div
          className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] p-4 sm:p-5"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3
                className="text-sm font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Order Menunggu Penugasan Teknisi ({unassignedOrders.length})
              </h3>
              <p className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/85">
                Klik order untuk memilih mitra teknisi yang tersedia pada tanggal ini
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {unassignedOrders.map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => onEditOrder(ord)}
                className="memphis-interactive memphis-focus flex min-h-[44px] items-start gap-2.5 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3 text-left"
                style={{ boxShadow: '2px 2px 0 0 var(--memphis-plum)' }}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]">
                  <ServiceCategoryIcon
                    categoryId={ord.categoryId}
                    iconKey={iconKeyMap.get(ord.categoryId)}
                    className="h-4 w-4"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                      style={{ fontFamily: 'var(--memphis-font-display)' }}
                    >
                      {ord.time || '--:--'} · {ord.invoiceNumber}
                    </span>
                    <OrderStatusBadge status={ord.status} />
                  </div>
                  <div
                    className="mt-1 truncate text-xs font-bold text-[var(--memphis-plum)]"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {ord.customerName}
                  </div>
                  <div className="truncate text-[11px] font-medium text-[var(--memphis-plum)]/80">
                    {ord.categoryName} · {ord.area || '-'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Per-Technician Dispatch Board (Alternating non-uniform headers) */}
      {activeTechs.length === 0 ? (
        <div
          className="memphis-pattern-dots flex flex-col items-center justify-center rounded-[20px] border-[3px] border-[var(--memphis-plum)] px-6 py-12 text-center"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-6">
            <EmptyStateScene variant="schedule" className="mx-auto mb-3 h-16 w-20" />
            <p
              className="text-base font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Belum ada mitra teknisi aktif
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs font-medium text-[var(--memphis-plum)]/80">
              Tambahkan data mitra atau teknisi lapangan agar order dapat dijadwalkan per slot jam dan langsung dikirim via WhatsApp.
            </p>
            <button
              type="button"
              onClick={() => setRosterOpen(true)}
              className="memphis-interactive memphis-focus mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '3px 3px 0 0 var(--memphis-plum)',
              }}
            >
              <UserPlus className="h-4 w-4" />
              <span>Tambah Mitra Teknisi</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {activeTechs.map((tech, techIdx) => {
            const techOrders = ordersForDay.filter((o) => o.technicianId === tech.id);
            const headerTone =
              techIdx % 2 === 0 ? 'bg-[var(--memphis-mint)]' : 'bg-[var(--memphis-yellow)]';

            return (
              <section
                key={tech.id}
                className="flex flex-col overflow-hidden rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]"
                style={{ boxShadow: 'var(--memphis-shadow-md)' }}
              >
                <div
                  className={`flex items-center justify-between gap-3 border-b-[3px] border-[var(--memphis-plum)] px-4 py-3.5 ${headerTone}`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="truncate text-base font-bold text-[var(--memphis-plum)]"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {tech.name}
                      </span>
                      <span
                        className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2 py-0.5 text-[11px] font-bold text-[var(--memphis-plum)] tabular-nums"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {techOrders.length} tugas
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--memphis-plum)]/85">
                      <span className="tabular-nums">
                        {formatPhoneDisplay(tech.phone)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">
                        {tech.specialtyCategoryIds
                          .map(
                            (cid) =>
                              tariffs.find((t) => t.id === cid)?.shortName ?? cid
                          )
                          .join(', ')}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNewOrderForDate(selectedDate, tech.id)}
                    className="memphis-interactive memphis-focus inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                    style={{
                      fontFamily: 'var(--memphis-font-display)',
                      boxShadow: '2px 2px 0 0 var(--memphis-plum)',
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tugas</span>
                  </button>
                </div>

                {techOrders.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center">
                    <Clock className="h-6 w-6 text-[var(--memphis-plum)]/55" />
                    <p className="mt-1.5 text-xs font-semibold text-[var(--memphis-plum)]/75">
                      Slot tersedia sepanjang hari pada {formatDateID(selectedDate)}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y-2 divide-[var(--memphis-plum)]/25">
                    {techOrders.map((ord) => {
                      const hasConflict = conflictOrderIds.has(ord.id);
                      const techBase =
                        normalizeBaseUrl(publicBaseUrl) ||
                        (typeof window !== 'undefined' ? window.location.origin : '');
                      const portalUrl =
                        ord.techPortalToken && techBase
                          ? `${techBase}/t/${encodeURIComponent(ord.techPortalToken)}`
                          : undefined;
                      const waDispatch = buildTechnicianDispatchUrl({
                        technicianPhone: tech.phone,
                        technicianName: tech.name,
                        order: ord,
                        portalUrl,
                      });
                      const prog = nextProgressionStatus(ord.status);

                      return (
                        <div
                          key={ord.id}
                          className="p-4 transition-colors hover:bg-[var(--memphis-yellow)]/15"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onEditOrder(ord)}
                              className="memphis-focus flex min-h-[44px] min-w-0 flex-1 items-start gap-2.5 rounded-xl text-left"
                            >
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]">
                                <ServiceCategoryIcon
                                  categoryId={ord.categoryId}
                                  iconKey={iconKeyMap.get(ord.categoryId)}
                                  className="h-5 w-5"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className="text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                                  >
                                    {ord.time || '--:--'}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className="text-xs font-bold text-[var(--memphis-plum)]/75 tabular-nums"
                                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                                  >
                                    {ord.invoiceNumber}
                                  </span>
                                  {ord.trackingCode && (
                                    <span className="rounded border border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/35 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--memphis-plum)]">
                                      {ord.trackingCode}
                                    </span>
                                  )}
                                  {hasConflict && (
                                    <span className="inline-flex items-center gap-1 rounded border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--memphis-yellow)]">
                                      <AlertTriangle className="h-3 w-3 text-[var(--memphis-pink)]" />
                                      Bentrok jam
                                    </span>
                                  )}
                                </div>
                                <div
                                  className="mt-0.5 truncate text-sm font-bold text-[var(--memphis-plum)]"
                                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                                >
                                  {ord.customerName} · {ord.area || '-'}
                                </div>
                                <div className="mt-0.5 truncate text-xs font-medium text-[var(--memphis-plum)]/75">
                                  {ord.categoryId === 'jasa_custom' &&
                                  ord.customServiceName
                                    ? ord.customServiceName
                                    : ord.categoryName}{' '}
                                  — {ord.specLabel}
                                </div>
                              </div>
                            </button>

                            <div className="flex flex-col items-end gap-1">
                              <OrderStatusBadge status={ord.status} />
                              <span
                                className="text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                                style={{ fontFamily: 'var(--memphis-font-display)' }}
                              >
                                {formatRupiah(ord.totalPrice)}
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                            <PaymentStatusBadge status={ord.paymentStatus} />

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenInvoice(ord)}
                                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                                style={{ fontFamily: 'var(--memphis-font-display)' }}
                              >
                                <Receipt className="h-3.5 w-3.5" />
                                <span>Invoice</span>
                              </button>

                              {portalUrl && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreviewReloadKey((k) => k + 1);
                                    setPreviewOrderId(ord.id);
                                  }}
                                  className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/75 px-3 text-xs font-bold text-[var(--memphis-plum)]"
                                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>Preview Teknisi</span>
                                </button>
                              )}

                              {portalUrl && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await navigator.clipboard.writeText(portalUrl);
                                      setCopiedTaskOrderId(ord.id);
                                      setTimeout(() => setCopiedTaskOrderId(null), 1800);
                                    } catch {
                                      // ignore clipboard failure
                                    }
                                  }}
                                  className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                                >
                                  {copiedTaskOrderId === ord.id ? (
                                    <Check className="h-3.5 w-3.5" />
                                  ) : (
                                    <Link2 className="h-3.5 w-3.5" />
                                  )}
                                  <span>
                                    {copiedTaskOrderId === ord.id ? 'Tersalin' : 'Link Tugas'}
                                  </span>
                                </button>
                              )}

                              {onRotateTechToken && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onRotateTechToken(ord.id);
                                  }}
                                  className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                                  title="Buat ulang token portal teknisi"
                                >
                                  <RefreshCw className="h-3.5 w-3.5" />
                                  <span>{portalUrl ? 'Reset Link' : 'Buat Link'}</span>
                                </button>
                              )}

                              {portalUrl && onRevokeTechToken && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onRevokeTechToken(ord.id);
                                  }}
                                  className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-pink)]"
                                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                                  title="Cabut akses token portal teknisi"
                                >
                                  <ShieldOff className="h-3.5 w-3.5" />
                                  <span>Cabut Akses</span>
                                </button>
                              )}

                              <a
                                href={waDispatch.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                                style={{ fontFamily: 'var(--memphis-font-display)' }}
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>WA Teknisi</span>
                              </a>

                              {prog && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateOrderStatus(ord.id, prog.next)}
                                  className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                                  style={{
                                    fontFamily: 'var(--memphis-font-display)',
                                    boxShadow: '2px 2px 0 0 var(--memphis-plum)',
                                  }}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  <span>{prog.label}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Technician Roster Management Drawer / Bottom Sheet */}
      <ResponsiveDrawer
        open={rosterOpen}
        onClose={() => setRosterOpen(false)}
        title="Kelola Mitra & Teknisi Lapangan"
        subtitle="Tambah mitra baru, atur keahlian kategori jasa, atau nonaktifkan sementara"
      >
        <div className="space-y-6">
          {/* Add / Edit Form */}
          <form
            onSubmit={handleSaveTech}
            className="space-y-3.5 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4"
            style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="flex items-center gap-2 text-sm font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                <UserPlus className="h-4 w-4 text-[var(--memphis-pink)]" />
                {editingTech
                  ? `Edit Mitra: ${editingTech.name}`
                  : 'Tambah Mitra Teknisi Baru'}
              </span>
              {editingTech && (
                <button
                  type="button"
                  onClick={startNewTechForm}
                  className="memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  + Mode Tambah Baru
                </button>
              )}
            </div>

            {techFormError && (
              <div className="rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3 py-2 text-xs font-bold text-[var(--memphis-yellow)]">
                {techFormError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Nama Teknisi / Tim
                </label>
                <input
                  type="text"
                  required
                  value={techName}
                  onChange={(e) => setTechName(e.target.value)}
                  placeholder="Contoh: Pak Ridwan"
                  className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Nomor WhatsApp
                </label>
                <input
                  type="tel"
                  required
                  value={techPhone}
                  onChange={(e) => setTechPhone(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[var(--memphis-plum)]">
                Keahlian Kategori Jasa (pilih satu atau lebih)
              </label>
              <div className="flex flex-wrap gap-2">
                {activeTariffs.map((t) => {
                  const selected = techSpecialties.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleSpecialty(t.id)}
                      className={`memphis-focus inline-flex min-h-[44px] items-center gap-1 rounded-xl border-2 border-[var(--memphis-plum)] px-3 py-1.5 text-xs font-bold transition-colors ${
                        selected
                          ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                          : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]/80 hover:bg-[var(--memphis-mint)]/35'
                      }`}
                      style={{ fontFamily: 'var(--memphis-font-display)' }}
                    >
                      <span>{t.shortName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Catatan Keahlian / Area
              </label>
              <input
                type="text"
                value={techNotes}
                onChange={(e) => setTechNotes(e.target.value)}
                placeholder="Contoh: Area Jakarta Selatan, bawa tangga lipat"
                className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="submit"
                className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                }}
              >
                {editingTech ? 'Update Data Mitra' : 'Simpan Mitra Baru'}
              </button>
            </div>
          </form>

          {/* Existing Roster List */}
          <div className="space-y-2.5">
            <div
              className="text-sm font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Daftar Mitra Terdaftar ({technicians.length})
            </div>

            <div className="space-y-2.5">
              {technicians.map((tech) => (
                <div
                  key={tech.id}
                  className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3.5 text-xs"
                  style={{ boxShadow: '2px 2px 0 0 var(--memphis-plum)' }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="text-sm font-bold text-[var(--memphis-plum)]"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {tech.name}
                        </span>
                        <span
                          className={`rounded border-2 border-[var(--memphis-plum)] px-2 py-0.5 text-[11px] font-bold ${
                            tech.isActive
                              ? 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                              : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]/70'
                          }`}
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          {tech.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-[var(--memphis-plum)]/80 tabular-nums">
                        {formatPhoneDisplay(tech.phone)}
                      </div>
                      {tech.notes && (
                        <div className="mt-1 text-xs font-medium text-[var(--memphis-plum)]/75">
                          {tech.notes}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditTech(tech)}
                        className="memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleTechnicianActive(tech.id, !tech.isActive)
                        }
                        className="memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] hover:bg-[var(--memphis-mint)]"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {tech.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                      {confirmDeleteTechId === tech.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteTechnician(tech.id);
                            setConfirmDeleteTechId(null);
                          }}
                          className="memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3 text-xs font-bold text-[var(--memphis-yellow)]"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          Ya, Hapus
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTechId(tech.id)}
                          className="memphis-focus flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-pink)] hover:bg-[var(--memphis-yellow)]"
                          aria-label={`Hapus ${tech.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </ResponsiveDrawer>

      {/* Inline Technician Portal Preview Modal (keeps Admin monitor untouched) */}
      {activePreviewOrder && activePreviewOrder.techPortalToken && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--memphis-plum)]/60 p-3 backdrop-blur-[2px] sm:p-5"
          onClick={() => setPreviewOrderId(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Preview Portal Teknisi"
        >
          <div
            className="flex max-h-[92vh] w-full max-w-[440px] flex-col overflow-hidden rounded-[22px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]"
            style={{ boxShadow: 'var(--memphis-shadow-lg)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-4 py-3">
              <div className="min-w-0">
                <div
                  className="flex items-center gap-1.5 text-sm font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span className="truncate">Preview Portal Teknisi</span>
                </div>
                <p className="truncate text-[11px] font-semibold text-[var(--memphis-plum)]/80">
                  {activePreviewOrder.invoiceNumber} · {activePreviewOrder.technicianName || 'Teknisi'}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewReloadKey((k) => k + 1)}
                  className="memphis-interactive memphis-focus flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]"
                  title="Muat ulang preview teknisi"
                  aria-label="Muat ulang preview teknisi"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOrderId(null)}
                  className="memphis-interactive memphis-focus flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]"
                  title="Tutup preview"
                  aria-label="Tutup preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="bg-[var(--memphis-plum)]/10 p-3">
              <div className="h-[72vh] max-h-[680px] w-full overflow-hidden rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]">
                <iframe
                  key={`${activePreviewOrder.id}-${activePreviewOrder.techPortalToken}-${previewReloadKey}`}
                  src={`/t/${encodeURIComponent(activePreviewOrder.techPortalToken)}`}
                  title={`Preview Portal Teknisi ${activePreviewOrder.invoiceNumber}`}
                  className="h-full w-full border-0 bg-[var(--memphis-cream)]"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
