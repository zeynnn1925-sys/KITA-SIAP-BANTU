import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  Tag,
  Wrench,
} from 'lucide-react';
import {
  LeadSource,
  normalizeLeadSource,
  OrderStatus,
  PublicPortalMode,
  PublicServiceCatalogItem,
  PublicTrackOrderResult,
  SlotAvailabilityItem,
} from '../types';
import {
  buildPublicBookingWhatsAppUrl,
  formatDateID,
  formatPhoneDisplay,
  formatRupiah,
  PublicBookingWhatsAppSummary,
  toLocalDateISO,
} from '../utils/format';
import { KsbBrandMark, ServiceCategoryIcon } from './icons/KsbIcons';
import {
  MEMPHIS_DURATION,
  MEMPHIS_EASE,
  MemphisDotCluster,
  MemphisSquiggle,
  MemphisTriangleCluster,
  MemphisZigzag,
} from './MemphisShowcase';
import { OrderStatusBadge, PaymentStatusBadge } from './StatusBadge';

function addDaysToLocalISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  if (!y || !m || !d) return baseISO;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

interface PublicPortalViewProps {
  initialMode: PublicPortalMode;
  isEmbed?: boolean;
  onModeChange?: (mode: PublicPortalMode) => void;
}

export function PublicPortalView({
  initialMode,
  isEmbed = false,
  onModeChange,
}: PublicPortalViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [mode, setMode] = useState<PublicPortalMode>(initialMode);
  const [services, setServices] = useState<PublicServiceCatalogItem[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);

  const switchMode = (nextMode: PublicPortalMode) => {
    setMode(nextMode);
    onModeChange?.(nextMode);
  };

  // Capture initial URL UTM / query context
  const initialQuery = useMemo(() => {
    if (typeof window === 'undefined') {
      return {
        source: 'Website' as LeadSource,
        campaignTag: '',
        serviceId: '',
        code: '',
      };
    }
    const params = new URLSearchParams(window.location.search);
    return {
      source: normalizeLeadSource(
        params.get('utm_source') ?? params.get('source'),
        'Website'
      ),
      campaignTag: (params.get('utm_campaign') ?? params.get('campaign') ?? '').trim(),
      serviceId: (params.get('svc') ?? params.get('service') ?? '').trim(),
      code: (params.get('code') ?? '').trim().toUpperCase(),
    };
  }, []);

  const [leadSource] = useState<LeadSource>(initialQuery.source);
  const [campaignTag] = useState<string>(initialQuery.campaignTag);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [specId, setSpecId] = useState<string>('');
  const [conditionId, setConditionId] = useState<string>('');
  const [customServiceName, setCustomServiceName] = useState('');

  const [date, setDate] = useState(() => toLocalDateISO());
  const [time, setTime] = useState('09:00');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [slots, setSlots] = useState<SlotAvailabilityItem[]>([]);
  const [activeTechsCount, setActiveTechsCount] = useState<number>(0);
  const [isClosedDay, setIsClosedDay] = useState<boolean>(false);
  const [closedReason, setClosedReason] = useState<string | null>(null);
  const [bookingMaxDaysAhead, setBookingMaxDaysAhead] = useState<number>(90);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [trackCode, setTrackCode] = useState(initialQuery.code);
  const [trackPhoneLast4, setTrackPhoneLast4] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackResult, setTrackResult] = useState<PublicTrackOrderResult | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState<PublicBookingWhatsAppSummary | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (mode !== 'booking' || !date) return;
    let active = true;
    setSlotsLoading(true);
    const params = new URLSearchParams({ date });
    if (selectedCategoryId) {
      params.set('categoryId', selectedCategoryId);
    }
    fetch(`/api/public/availability?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.slots)) setSlots(data.slots);
        if (typeof data.activeTechniciansCount === 'number') {
          setActiveTechsCount(data.activeTechniciansCount);
        }
        setIsClosedDay(Boolean(data.isClosedDay));
        setClosedReason(typeof data.closedReason === 'string' ? data.closedReason : null);
        if (typeof data.bookingMaxDaysAhead === 'number' && data.bookingMaxDaysAhead > 0) {
          setBookingMaxDaysAhead(data.bookingMaxDaysAhead);
        }
      })
      .catch(() => {
        // ignore if offline
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, date, selectedCategoryId]);

  useEffect(() => {
    let mounted = true;
    setServicesLoading(true);
    fetch('/api/public/services')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted || !data || !Array.isArray(data.services)) return;
        setServices(data.services as PublicServiceCatalogItem[]);
      })
      .catch(() => {
        // Ignore network error
      })
      .finally(() => {
        if (mounted) setServicesLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Ensure a valid selected service/spec/condition whenever services load
  useEffect(() => {
    if (services.length === 0) return;
    const targetId =
      selectedCategoryId && services.some((s) => s.id === selectedCategoryId)
        ? selectedCategoryId
        : initialQuery.serviceId && services.some((s) => s.id === initialQuery.serviceId)
          ? initialQuery.serviceId
          : services[0].id;

    const cat = services.find((s) => s.id === targetId) ?? services[0];
    if (cat.id !== selectedCategoryId) {
      setSelectedCategoryId(cat.id);
      setSpecId(cat.specs[0]?.id ?? '');
      setConditionId(cat.conditions[0]?.id ?? '');
    } else {
      if (!cat.specs.some((sp) => sp.id === specId)) {
        setSpecId(cat.specs[0]?.id ?? '');
      }
      if (!cat.conditions.some((cd) => cd.id === conditionId)) {
        setConditionId(cat.conditions[0]?.id ?? '');
      }
    }
  }, [services, selectedCategoryId, specId, conditionId, initialQuery.serviceId]);

  const currentService = useMemo(
    () => services.find((s) => s.id === selectedCategoryId) ?? services[0],
    [services, selectedCategoryId]
  );

  const selectedSpec = useMemo(
    () =>
      currentService?.specs.find((sp) => sp.id === specId) ??
      currentService?.specs[0],
    [currentService, specId]
  );

  const selectedCondition = useMemo(
    () =>
      currentService?.conditions.find((cd) => cd.id === conditionId) ??
      currentService?.conditions[0],
    [currentService, conditionId]
  );

  const estimatedTotal =
    (selectedSpec?.basePrice ?? 0) + (selectedCondition?.extraCost ?? 0);

  const handleSelectServiceAndBook = (serviceId: string) => {
    const cat = services.find((s) => s.id === serviceId);
    if (cat) {
      setSelectedCategoryId(cat.id);
      setSpecId(cat.specs[0]?.id ?? '');
      setConditionId(cat.conditions[0]?.id ?? '');
    }
    setSubmittedOrder(null);
    setErrorMsg('');
    switchMode('booking');
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentService) return;

    if (customerName.trim().length < 2) {
      setErrorMsg('Mohon masukkan nama lengkap Anda.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 8) {
      setErrorMsg('Mohon masukkan nomor WhatsApp yang aktif.');
      return;
    }
    if (!address.trim()) {
      setErrorMsg('Mohon isi alamat lokasi pengerjaan.');
      return;
    }
    if (currentService.isCustom && !customServiceName.trim()) {
      setErrorMsg('Mohon tuliskan nama layanan yang dibutuhkan.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          address: address.trim(),
          area: area.trim(),
          date,
          time,
          leadSource,
          campaignTag,
          categoryId: currentService.id,
          specId: selectedSpec?.id,
          conditionId: selectedCondition?.id,
          customServiceName: currentService.isCustom
            ? customServiceName.trim()
            : undefined,
          notes: notes.trim(),
          website: honeypot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal mengirim pesanan.');
      }
      const created = data.order as {
        trackingCode: string;
        date: string;
        time: string;
        categoryName: string;
        specLabel: string;
        conditionLabel: string;
        totalPrice: number;
      };
      setSubmittedOrder({
        trackingCode: String(data.trackingCode ?? created.trackingCode),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        address: address.trim(),
        area: area.trim(),
        date: created.date,
        time: created.time,
        leadSource,
        categoryName: created.categoryName,
        customServiceName: currentService.isCustom ? customServiceName.trim() : undefined,
        specLabel: created.specLabel,
        conditionLabel: created.conditionLabel,
        totalPrice: Number(created.totalPrice ?? 0),
        notes: notes.trim(),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Terjadi gangguan koneksi. Silakan coba lagi atau hubungi WhatsApp kami.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForAnotherOrder = () => {
    setSubmittedOrder(null);
    setNotes('');
    setCustomServiceName('');
    setErrorMsg('');
  };

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackResult(null);
    const cleanDigits = trackPhoneLast4.replace(/\D/g, '');
    if (!trackCode.trim() || cleanDigits.length !== 4) {
      setTrackError('Masukkan kode lacak pesanan dan tepat 4 digit terakhir nomor WhatsApp.');
      return;
    }
    setTrackLoading(true);
    try {
      const res = await fetch('/api/public/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackingCode: trackCode.trim(),
          phoneLast4: cleanDigits,
          website: honeypot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data?.error || 'Data pesanan tidak ditemukan atau kode verifikasi tidak sesuai.'
        );
      }
      setTrackResult(data.order as PublicTrackOrderResult);
    } catch (err) {
      setTrackError(
        err instanceof Error ? err.message : 'Gagal melacak status order.'
      );
    } finally {
      setTrackLoading(false);
    }
  };

  const waDirectGeneralUrl = useMemo(() => {
    const refParts = [leadSource !== 'Website' ? leadSource : ''];
    if (campaignTag) refParts.push(campaignTag);
    const refSuffix = refParts.filter(Boolean).join(' / ');
    const text = refSuffix
      ? `Halo Admin KITA SIAP BANTU, saya ingin konsultasi & cek jadwal layanan. [Ref: ${refSuffix}]`
      : 'Halo Admin KITA SIAP BANTU, saya ingin konsultasi & cek jadwal layanan.';
    return 'https://wa.me/6289643573243?text=' + encodeURIComponent(text);
  }, [leadSource, campaignTag]);

  return (
    <div
      className="memphis-scope memphis-pattern-dots min-h-screen overflow-x-hidden text-[var(--memphis-plum)]"
      style={{
        backgroundColor: 'var(--memphis-cream)',
        fontFamily: 'var(--memphis-font-body)',
      }}
    >
      {/* Brand Header */}
      {isEmbed && mode === 'booking' ? (
        <header className="border-b-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-1">
                <KsbBrandMark className="h-full w-full" />
              </span>
              <div>
                <div className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                  Form Pemesanan KITA SIAP BANTU
                </div>
                <div className="text-[11px] font-medium text-[var(--memphis-plum)]/80">
                  Pilih layanan, jadwal & estimasi harga transparan
                </div>
              </div>
            </div>
            <a
              href={waDirectGeneralUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="memphis-interactive memphis-focus inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
            >
              <Phone className="h-3.5 w-3.5" />
              <span className="tabular-nums">0896 4357 3243</span>
            </a>
          </div>
        </header>
      ) : (
        <header className="border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span
                className="flex h-14 w-[84px] shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-1.5 py-1"
                style={{
                  boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                  transform: 'rotate(-2deg)',
                }}
              >
                <KsbBrandMark className="h-full w-full" />
              </span>
              <div>
                <div
                  className="memphis-display font-bold text-[var(--memphis-plum)]"
                  style={{ fontSize: 'var(--memphis-text-20)' }}
                >
                  KITA SIAP BANTU
                </div>
                <div
                  className="text-[var(--memphis-plum)]"
                  style={{ fontSize: 'var(--memphis-text-14)' }}
                >
                  Jasa Kebersihan, Caregiver, Tukang & Lapangan
                </div>
              </div>
            </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-1">
              <button
                type="button"
                onClick={() => switchMode('bio')}
                className={`memphis-focus min-h-[44px] rounded-lg px-3 text-xs font-bold ${
                  mode === 'bio'
                    ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                    : 'text-[var(--memphis-plum)]'
                }`}
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Layanan
              </button>
              <button
                type="button"
                onClick={() => switchMode('booking')}
                className={`memphis-focus min-h-[44px] rounded-lg px-3 text-xs font-bold ${
                  mode === 'booking'
                    ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                    : 'text-[var(--memphis-plum)]'
                }`}
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Pesan
              </button>
              <button
                type="button"
                onClick={() => switchMode('track')}
                className={`memphis-focus min-h-[44px] rounded-lg px-3 text-xs font-bold ${
                  mode === 'track'
                    ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                    : 'text-[var(--memphis-plum)]'
                }`}
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Lacak Order
              </button>
            </div>

            <a
              href={waDirectGeneralUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-4 font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                fontSize: 'var(--memphis-text-14)',
                boxShadow: 'var(--memphis-shadow-sm)',
              }}
            >
              <Phone className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">0896 4357 3243</span>
            </a>
          </div>
        </div>
      </header>
      )}

      {/* BIO / LINKTREE PORTAL MODE */}
      {mode === 'bio' && (
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
          {/* Asymmetric Memphis Hero */}
          <motion.section
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: MEMPHIS_DURATION, ease: MEMPHIS_EASE }}
            className="relative overflow-hidden rounded-[22px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 sm:p-8"
            style={{ boxShadow: 'var(--memphis-shadow-lg)' }}
          >
            <MemphisTriangleCluster className="pointer-events-none absolute -right-2 -top-2 h-16 w-16 sm:right-6 sm:top-5" />
            <MemphisDotCluster className="pointer-events-none absolute bottom-4 right-5 hidden h-12 w-12 sm:block" />

            <div className="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <span
                    className="memphis-sticker-float inline-block border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 py-1 font-bold text-[var(--memphis-plum)]"
                    style={{
                      fontFamily: 'var(--memphis-font-display)',
                      fontSize: 'var(--memphis-text-14)',
                      boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                      ['--memphis-tilt' as string]: '-2deg',
                      transform: 'rotate(-2deg)',
                    }}
                  >
                    Cepat · Transparan · Teknisi Terverifikasi
                  </span>

                  {(campaignTag || leadSource !== 'Website') && (
                    <span
                      className="inline-flex items-center gap-1.5 border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3 py-1 font-bold text-[var(--memphis-plum)]"
                      style={{
                        fontFamily: 'var(--memphis-font-display)',
                        fontSize: 'var(--memphis-text-14)',
                        transform: 'rotate(1.5deg)',
                      }}
                    >
                      <Tag className="h-3.5 w-3.5" />
                      <span>
                        Dari {leadSource}
                        {campaignTag ? ` · ${campaignTag}` : ''}
                      </span>
                    </span>
                  )}
                </div>

                <h1
                  className="memphis-display font-bold text-[var(--memphis-plum)] text-[40px] lg:text-[64px]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  Butuh Bantuan Rumah Hari Ini?
                </h1>

                <p
                  className="memphis-body-measure mt-3 text-[var(--memphis-plum)]"
                  style={{ fontSize: 'var(--memphis-text-16)' }}
                >
                  Pilih layanan kebersihan, cuci toren, tukang, hingga caregiver dalam satu ketukan. Cek estimasi biaya langsung sebelum teknisi berangkat ke lokasi Anda.
                </p>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedOrder(null);
                      switchMode('booking');
                    }}
                    className="memphis-interactive memphis-focus inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-6 py-3 font-bold text-[var(--memphis-plum)]"
                    style={{
                      fontFamily: 'var(--memphis-font-display)',
                      fontSize: 'var(--memphis-text-16)',
                      boxShadow: 'var(--memphis-shadow-sm)',
                    }}
                  >
                    <Calendar className="h-5 w-5 shrink-0" />
                    <span>Pesan Layanan Online</span>
                  </button>

                  <a
                    href={waDirectGeneralUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="memphis-interactive memphis-focus inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-6 py-3 font-bold text-[var(--memphis-plum)]"
                    style={{
                      fontFamily: 'var(--memphis-font-display)',
                      fontSize: 'var(--memphis-text-16)',
                      boxShadow: 'var(--memphis-shadow-sm)',
                    }}
                  >
                    <MessageCircle className="h-5 w-5 shrink-0" />
                    <span>Chat WhatsApp Business</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => switchMode('track')}
                    className="memphis-interactive memphis-focus inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-5 py-3 font-bold text-[var(--memphis-plum)]"
                    style={{
                      fontFamily: 'var(--memphis-font-display)',
                      fontSize: 'var(--memphis-text-16)',
                      boxShadow: 'var(--memphis-shadow-sm)',
                    }}
                  >
                    <Search className="h-5 w-5 shrink-0" />
                    <span>Lacak Status Order</span>
                  </button>
                </div>
              </div>

              {/* Tilted Memphis Highlight Block (Non-uniform side block) */}
              <div className="lg:col-span-4">
                <div
                  className="memphis-pattern-stripes rounded-[18px] border-[3px] border-[var(--memphis-plum)] p-5"
                  style={{
                    boxShadow: 'var(--memphis-shadow-md)',
                    transform: 'rotate(1.5deg)',
                  }}
                >
                  <div className="rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-block border-2 border-[var(--memphis-plum)] bg-[var(--memphis-pink)] px-2.5 py-0.5 font-bold text-[var(--memphis-cream)]"
                        style={{
                          fontFamily: 'var(--memphis-font-display)',
                          fontSize: 'var(--memphis-text-20)',
                        }}
                      >
                        {services.length} Jasa
                      </span>
                      <MemphisSquiggle className="h-4 w-16" />
                    </div>
                    <div
                      className="memphis-display mt-3 font-bold text-[var(--memphis-plum)]"
                      style={{ fontSize: 'var(--memphis-text-28)' }}
                    >
                      1 Menit Pesan
                    </div>
                    <p
                      className="mt-1 text-[var(--memphis-plum)]"
                      style={{ fontSize: 'var(--memphis-text-14)' }}
                    >
                      Admin cek ketersediaan teknisi dulu—tanpa biaya tersembunyi.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Public Service Links Directory (Non-uniform Alternating Memphis Cards) */}
          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2
                  className="memphis-display font-bold text-[var(--memphis-plum)]"
                  style={{ fontSize: 'var(--memphis-text-28)' }}
                >
                  Pilih Layanan Siap Jalan
                </h2>
                <MemphisZigzag className="hidden h-5 w-16 sm:block" />
              </div>
              <span
                className="font-semibold text-[var(--memphis-plum)]"
                style={{ fontSize: 'var(--memphis-text-14)' }}
              >
                Ketuk kartu layanan untuk booking cepat
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {servicesLoading && services.length === 0 && (
                <div className="col-span-full rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-6 text-center text-sm font-bold text-[var(--memphis-plum)]">
                  Memuat katalog layanan terbaru...
                </div>
              )}
              {services.map((srv, index) => {
                const minPrice = Math.min(...srv.specs.map((s) => s.basePrice));
                const variant = index % 3;
                const cardBg =
                  variant === 0
                    ? 'var(--memphis-cream)'
                    : variant === 1
                      ? 'var(--memphis-yellow)'
                      : 'var(--memphis-mint)';
                const iconBg =
                  variant === 0
                    ? 'var(--memphis-yellow)'
                    : variant === 1
                      ? 'var(--memphis-cream)'
                      : 'var(--memphis-cream)';
                const tiltDeg =
                  variant === 0 ? '0deg' : variant === 1 ? '-0.8deg' : '0.8deg';
                const spanClass =
                  index === 0 && services.length % 3 === 1
                    ? 'md:col-span-2 lg:col-span-2'
                    : '';

                return (
                  <motion.button
                    key={srv.id}
                    type="button"
                    onClick={() => handleSelectServiceAndBook(srv.id)}
                    whileHover={
                      shouldReduceMotion ? undefined : { y: -4, rotate: 0 }
                    }
                    whileTap={
                      shouldReduceMotion ? undefined : { y: 2, scale: 0.98 }
                    }
                    transition={{
                      duration: MEMPHIS_DURATION,
                      ease: MEMPHIS_EASE,
                    }}
                    className={`memphis-focus group relative flex min-h-[128px] w-full flex-col justify-between gap-3 rounded-[16px] border-[3px] border-[var(--memphis-plum)] p-5 text-left ${spanClass}`}
                    style={{
                      backgroundColor: cardBg,
                      boxShadow: 'var(--memphis-shadow-md)',
                      transform: `rotate(${tiltDeg})`,
                    }}
                  >
                    <div className="flex w-full items-start justify-between gap-3">
                      <span
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[var(--memphis-plum)] text-[var(--memphis-plum)]"
                        style={{
                          backgroundColor: iconBg,
                          boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                        }}
                      >
                        <ServiceCategoryIcon
                          categoryId={srv.id}
                          iconKey={srv.iconKey}
                          className="h-6 w-6"
                        />
                      </span>

                      <span
                        className="inline-flex min-h-[32px] items-center rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 py-0.5 font-bold tabular-nums text-[var(--memphis-plum)]"
                        style={{
                          fontFamily: 'var(--memphis-font-display)',
                          fontSize: 'var(--memphis-text-14)',
                        }}
                      >
                        {srv.isCustom
                          ? 'Tarif Fleksibel'
                          : srv.priceRangeMax && srv.priceRangeMax > (srv.priceRangeMin ?? minPrice)
                            ? `${formatRupiah(srv.priceRangeMin ?? minPrice)} – ${formatRupiah(srv.priceRangeMax)}`
                            : `Mulai ${formatRupiah(srv.priceRangeMin ?? minPrice)}`}
                      </span>
                    </div>

                    <div className="flex w-full items-end justify-between gap-3 pt-1">
                      <div className="min-w-0">
                        <div
                          className="memphis-display font-bold text-[var(--memphis-plum)]"
                          style={{ fontSize: 'var(--memphis-text-20)' }}
                        >
                          {srv.name}
                        </div>
                        <p
                          className="memphis-body-measure mt-1 line-clamp-2 text-[var(--memphis-plum)]"
                          style={{ fontSize: 'var(--memphis-text-14)' }}
                        >
                          {srv.description}
                        </p>
                      </div>

                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)] transition-transform duration-300 group-hover:translate-x-1"
                        style={{ boxShadow: '2px 2px 0 0 var(--memphis-plum)' }}
                      >
                        <ChevronRight className="h-5 w-5" />
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </section>
        </main>
      )}

      {/* BOOKING PORTAL MODE */}
      {mode === 'booking' && (
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            {!isEmbed && (
              <button
                type="button"
                onClick={() => switchMode('bio')}
                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 font-bold text-[var(--memphis-plum)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  fontSize: 'var(--memphis-text-14)',
                  boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                }}
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span>Lihat Semua Layanan</span>
              </button>
            )}

            {(campaignTag || leadSource !== 'Website') && (
              <span
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 font-bold text-[var(--memphis-plum)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  fontSize: 'var(--memphis-text-14)',
                  transform: 'rotate(-1deg)',
                }}
              >
                <Tag className="h-4 w-4" />
                <span>
                  Sumber: {leadSource}
                  {campaignTag ? ` (${campaignTag})` : ''}
                </span>
              </span>
            )}
          </div>

          {submittedOrder ? (
            /* Confirmation View */
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={shouldReduceMotion ? undefined : { opacity: 1, scale: 1 }}
              transition={{ duration: MEMPHIS_DURATION, ease: MEMPHIS_EASE }}
              className="mx-auto max-w-xl rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-6 sm:p-8"
              style={{ boxShadow: 'var(--memphis-shadow-lg)' }}
            >
              <div className="flex items-start gap-4">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]"
                  style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
                >
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <div
                    className="inline-block border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2.5 py-0.5 font-bold tabular-nums text-[var(--memphis-plum)]"
                    style={{
                      fontFamily: 'var(--memphis-font-display)',
                      fontSize: 'var(--memphis-text-14)',
                    }}
                  >
                    Kode Lacak: {submittedOrder.trackingCode}
                  </div>
                  <h1
                    className="memphis-display mt-2 font-bold text-[var(--memphis-plum)]"
                    style={{ fontSize: 'var(--memphis-text-28)' }}
                  >
                    Pesanan Berhasil Dikirim!
                  </h1>
                  <p
                    className="memphis-body-measure mt-1 text-[var(--memphis-plum)]"
                    style={{ fontSize: 'var(--memphis-text-14)' }}
                  >
                    Simpan kode lacak Anda. Order masuk antrean <strong>Baru Masuk</strong> untuk diverifikasi admin dan penjadwalan teknisi.
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-2.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/35 p-4">
                <div
                  className="flex justify-between gap-2"
                  style={{ fontSize: 'var(--memphis-text-14)' }}
                >
                  <span>Pelanggan</span>
                  <span className="font-semibold">
                    {submittedOrder.customerName} ({formatPhoneDisplay(submittedOrder.customerPhone)})
                  </span>
                </div>
                <div
                  className="flex justify-between gap-2"
                  style={{ fontSize: 'var(--memphis-text-14)' }}
                >
                  <span>Layanan</span>
                  <span className="text-right font-semibold">
                    {submittedOrder.customServiceName || submittedOrder.categoryName}
                  </span>
                </div>
                <div
                  className="flex justify-between gap-2"
                  style={{ fontSize: 'var(--memphis-text-14)' }}
                >
                  <span>Paket & Kondisi</span>
                  <span className="text-right">
                    {submittedOrder.specLabel} · {submittedOrder.conditionLabel}
                  </span>
                </div>
                <div
                  className="flex justify-between gap-2"
                  style={{ fontSize: 'var(--memphis-text-14)' }}
                >
                  <span>Jadwal Diminta</span>
                  <span className="font-semibold tabular-nums">
                    {formatDateID(submittedOrder.date)} · {submittedOrder.time}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t-2 border-[var(--memphis-plum)] pt-3">
                  <span
                    className="font-bold"
                    style={{ fontSize: 'var(--memphis-text-16)' }}
                  >
                    Estimasi Total
                  </span>
                  <span
                    className="memphis-display font-bold tabular-nums text-[var(--memphis-plum)]"
                    style={{ fontSize: 'var(--memphis-text-20)' }}
                  >
                    {formatRupiah(submittedOrder.totalPrice)}
                  </span>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <a
                  href={buildPublicBookingWhatsAppUrl(submittedOrder, campaignTag).url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="memphis-interactive memphis-focus flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-4 font-bold text-[var(--memphis-plum)]"
                  style={{
                    fontFamily: 'var(--memphis-font-display)',
                    fontSize: 'var(--memphis-text-16)',
                    boxShadow: 'var(--memphis-shadow-sm)',
                  }}
                >
                  <MessageCircle className="h-5 w-5 shrink-0" />
                  <span>Konfirmasi via WhatsApp Business</span>
                  <ExternalLink className="h-4 w-4 shrink-0" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setTrackCode(submittedOrder.trackingCode);
                    setTrackPhoneLast4(submittedOrder.customerPhone.replace(/\D/g, '').slice(-4));
                    switchMode('track');
                  }}
                  className="memphis-interactive memphis-focus flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 font-bold text-[var(--memphis-plum)]"
                  style={{
                    fontFamily: 'var(--memphis-font-display)',
                    fontSize: 'var(--memphis-text-14)',
                    boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                  }}
                >
                  <Search className="h-4 w-4" />
                  <span>Lacak Status Order Ini</span>
                </button>

                <button
                  type="button"
                  onClick={resetForAnotherOrder}
                  className="memphis-interactive memphis-focus flex min-h-[44px] w-full items-center justify-center rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 font-bold text-[var(--memphis-plum)]"
                  style={{
                    fontFamily: 'var(--memphis-font-display)',
                    fontSize: 'var(--memphis-text-14)',
                    boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                  }}
                >
                  Buat Pesanan Baru Lainnya
                </button>
              </div>
            </motion.div>
          ) : (
            /* Booking Form Grid */
            <form
              onSubmit={handleSubmitOrder}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="sr-only"
              />
              <div className="space-y-6 lg:col-span-8">
                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-pink)] px-4 py-3 font-bold text-[var(--memphis-cream)]"
                    style={{
                      fontFamily: 'var(--memphis-font-display)',
                      fontSize: 'var(--memphis-text-20)',
                      boxShadow: 'var(--memphis-shadow-sm)',
                    }}
                  >
                    {errorMsg}
                  </div>
                )}

                {/* Step 1: Choose Service */}
                <section
                  className="rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-6"
                  style={{ boxShadow: 'var(--memphis-shadow-md)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2
                      className="memphis-display font-bold text-[var(--memphis-plum)]"
                      style={{ fontSize: 'var(--memphis-text-20)' }}
                    >
                      1. Pilih Layanan yang Dibutuhkan
                    </h2>
                    <MemphisSquiggle className="h-4 w-16" />
                  </div>
                  <p
                    className="memphis-body-measure mt-1 text-[var(--memphis-plum)]"
                    style={{ fontSize: 'var(--memphis-text-14)' }}
                  >
                    Ketuk kategori jasa untuk melihat rincian paket dan estimasi biaya.
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {services.map((srv) => {
                      const active = srv.id === currentService?.id;
                      const minP = Math.min(...srv.specs.map((s) => s.basePrice));
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => {
                            setSelectedCategoryId(srv.id);
                            setSpecId(srv.specs[0]?.id ?? '');
                            setConditionId(srv.conditions[0]?.id ?? '');
                          }}
                          className={`memphis-interactive memphis-focus flex min-h-[60px] items-center gap-3 rounded-xl border-[2.5px] border-[var(--memphis-plum)] p-3 text-left ${
                            active
                              ? 'bg-[var(--memphis-yellow)]'
                              : 'bg-[var(--memphis-cream)] hover:bg-[var(--memphis-mint)]/35'
                          }`}
                          style={{
                            boxShadow: active
                              ? '4px 4px 0 0 var(--memphis-plum)'
                              : '2px 2px 0 0 var(--memphis-plum)',
                          }}
                        >
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]">
                            <ServiceCategoryIcon
                              categoryId={srv.id}
                              iconKey={srv.iconKey}
                              className="h-5 w-5"
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className="truncate font-bold text-[var(--memphis-plum)]"
                              style={{
                                fontFamily: 'var(--memphis-font-display)',
                                fontSize: 'var(--memphis-text-14)',
                              }}
                            >
                              {srv.shortName}
                            </div>
                            <div
                              className="tabular-nums text-[var(--memphis-plum)]"
                              style={{ fontSize: 'var(--memphis-text-14)' }}
                            >
                              {srv.isCustom ? 'Tarif custom' : `Mulai ${formatRupiah(minP)}`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Step 2: Specs & Condition */}
                {currentService && (
                  <section
                    className="rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 p-4 sm:p-6"
                    style={{ boxShadow: 'var(--memphis-shadow-md)' }}
                  >
                    <h2
                      className="memphis-display font-bold text-[var(--memphis-plum)]"
                      style={{ fontSize: 'var(--memphis-text-20)' }}
                    >
                      2. Detail Paket & Kondisi di Lokasi
                    </h2>
                    <p
                      className="memphis-body-measure mt-1 text-[var(--memphis-plum)]"
                      style={{ fontSize: 'var(--memphis-text-14)' }}
                    >
                      {currentService.description}
                    </p>

                    {currentService.isCustom && (
                      <div className="mt-4">
                        <label
                          className="mb-1.5 block font-semibold text-[var(--memphis-plum)]"
                          style={{ fontSize: 'var(--memphis-text-14)' }}
                        >
                          Layanan Apa yang Anda Butuhkan?
                        </label>
                        <input
                          type="text"
                          required
                          value={customServiceName}
                          onChange={(e) => setCustomServiceName(e.target.value)}
                          placeholder="Contoh: Bantu angkut barang & pasang tirai kantor"
                          className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-[var(--memphis-plum)]"
                          style={{ fontSize: 'var(--memphis-text-14)' }}
                        />
                      </div>
                    )}

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          className="mb-2 block font-bold text-[var(--memphis-plum)]"
                          style={{ fontSize: 'var(--memphis-text-14)' }}
                        >
                          {currentService.specLabel}
                        </label>
                        <div className="space-y-2.5">
                          {currentService.specs.map((sp) => {
                            const selected = sp.id === selectedSpec?.id;
                            return (
                              <button
                                key={sp.id}
                                type="button"
                                onClick={() => setSpecId(sp.id)}
                                className={`memphis-interactive memphis-focus flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] px-3.5 py-2.5 text-left ${
                                  selected
                                    ? 'bg-[var(--memphis-yellow)] font-bold'
                                    : 'bg-[var(--memphis-cream)] hover:bg-[var(--memphis-mint)]/35'
                                }`}
                                style={{
                                  fontSize: 'var(--memphis-text-14)',
                                  boxShadow: selected
                                    ? '3px 3px 0 0 var(--memphis-plum)'
                                    : 'none',
                                }}
                              >
                                <span>{sp.label}</span>
                                <span
                                  className="shrink-0 font-bold tabular-nums"
                                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                                >
                                  {formatRupiah(sp.basePrice)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label
                          className="mb-2 block font-bold text-[var(--memphis-plum)]"
                          style={{ fontSize: 'var(--memphis-text-14)' }}
                        >
                          {currentService.conditionLabel}
                        </label>
                        <div className="space-y-2.5">
                          {currentService.conditions.map((cd) => {
                            const selected = cd.id === selectedCondition?.id;
                            return (
                              <button
                                key={cd.id}
                                type="button"
                                onClick={() => setConditionId(cd.id)}
                                className={`memphis-interactive memphis-focus flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] px-3.5 py-2.5 text-left ${
                                  selected
                                    ? 'bg-[var(--memphis-mint)] font-bold'
                                    : 'bg-[var(--memphis-cream)] hover:bg-[var(--memphis-yellow)]/35'
                                }`}
                                style={{
                                  fontSize: 'var(--memphis-text-14)',
                                  boxShadow: selected
                                    ? '3px 3px 0 0 var(--memphis-plum)'
                                    : 'none',
                                }}
                              >
                                <span>{cd.label}</span>
                                <span
                                  className="shrink-0 font-bold tabular-nums"
                                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                                >
                                  {cd.extraCost > 0
                                    ? `+${formatRupiah(cd.extraCost)}`
                                    : 'Gratis'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {/* Step 3: Schedule & Customer Contact */}
                <section
                  className="rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-6"
                  style={{ boxShadow: 'var(--memphis-shadow-md)' }}
                >
                  <h2
                    className="memphis-display font-bold text-[var(--memphis-plum)]"
                    style={{ fontSize: 'var(--memphis-text-20)' }}
                  >
                    3. Jadwal Kunjungan & Data Kontak
                  </h2>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        className="mb-1.5 flex items-center gap-1.5 font-semibold text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      >
                        <Calendar className="h-4 w-4 shrink-0" />
                        <span>Tanggal Kunjungan</span>
                      </label>
                      <input
                        type="date"
                        required
                        min={toLocalDateISO()}
                        max={addDaysToLocalISO(toLocalDateISO(), bookingMaxDaysAhead)}
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 tabular-nums text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      />
                    </div>

                    <div>
                      <label
                        className="mb-1.5 flex items-center gap-1.5 font-semibold text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      >
                        <Clock className="h-4 w-4 shrink-0" />
                        <span>Jam Kedatangan</span>
                      </label>
                      <input
                        type="time"
                        required
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 tabular-nums text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      />
                    </div>

                    {/* Live Slot Availability Picker */}
                    <div className="sm:col-span-2 rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/20 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="text-xs font-bold text-[var(--memphis-plum)]"
                          style={{ fontFamily: 'var(--memphis-font-display)' }}
                        >
                          Ketersediaan Slot Teknisi ({formatDateID(date)})
                        </span>
                        <span className="text-[11px] font-semibold text-[var(--memphis-plum)]/80">
                          {slotsLoading
                            ? 'Mengecek jadwal...'
                            : isClosedDay
                              ? 'Tanggal tidak tersedia'
                              : activeTechsCount > 0
                                ? `${activeTechsCount} mitra teknisi aktif sesuai layanan`
                                : 'Belum ada teknisi tersedia untuk layanan ini'}
                        </span>
                      </div>

                      {isClosedDay && (
                        <div className="mt-2.5 rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3 py-2 text-xs font-bold text-[var(--memphis-yellow)]">
                          {closedReason || 'Tanggal yang dipilih merupakan hari tutup operasional atau melebihi batas booking.'}
                        </div>
                      )}

                      {slots.length > 0 && (
                        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {slots.map((slot) => {
                            const selected = time === slot.time;
                            const isFull = slot.status === 'penuh';
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={isFull}
                                onClick={() => setTime(slot.time)}
                                className={`memphis-interactive memphis-focus flex min-h-[48px] flex-col items-start justify-center rounded-xl border-2 px-3 py-1.5 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                                  selected
                                    ? 'border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                                    : isFull
                                      ? 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-cream)]'
                                      : 'border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)] hover:bg-[var(--memphis-mint)]/35'
                                }`}
                              >
                                <span
                                  className="text-xs font-bold tabular-nums"
                                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                                >
                                  {slot.time}
                                </span>
                                <span className="text-[11px] font-semibold">
                                  {slot.status === 'penuh'
                                    ? 'Penuh'
                                    : slot.status === 'terbatas'
                                      ? `Sisa ${slot.availableCount} slot`
                                      : `Tersedia (${slot.availableCount})`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div>
                      <label
                        className="mb-1.5 block font-semibold text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      >
                        Nama Lengkap
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Nama pemesan"
                        className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      />
                    </div>

                    <div>
                      <label
                        className="mb-1.5 block font-semibold text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      >
                        Nomor WhatsApp Aktif
                      </label>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="08xxxxxxxxxx"
                        className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 tabular-nums text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        className="mb-1.5 flex items-center gap-1.5 font-semibold text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      >
                        <MapPin className="h-4 w-4 shrink-0" />
                        <span>Alamat Lengkap Lokasi</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Nama jalan, nomor rumah, blok/lantai, patokan"
                        className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      />
                    </div>

                    <div>
                      <label
                        className="mb-1.5 block font-semibold text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      >
                        Area / Kota
                      </label>
                      <input
                        type="text"
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        placeholder="Contoh: Jakarta Selatan / Bintaro"
                        className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      />
                    </div>

                    <div>
                      <label
                        className="mb-1.5 block font-semibold text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      >
                        Catatan Tambahan (Opsional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Misal: rumah pagar hitam / butuh tangga"
                        className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-[var(--memphis-plum)]"
                        style={{ fontSize: 'var(--memphis-text-14)' }}
                      />
                    </div>
                  </div>
                </section>
              </div>

              {/* Sticky Order Summary Card (Plum + Yellow Pop Contrast) */}
              <aside className="lg:col-span-4">
                <div
                  className="sticky top-6 rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] p-5 text-[var(--memphis-cream)]"
                  style={{ boxShadow: 'var(--memphis-shadow-pop)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-block border-2 border-[var(--memphis-cream)] bg-[var(--memphis-pink)] px-2.5 py-0.5 font-bold text-[var(--memphis-cream)]"
                      style={{
                        fontFamily: 'var(--memphis-font-display)',
                        fontSize: 'var(--memphis-text-20)',
                        transform: 'rotate(-1.5deg)',
                      }}
                    >
                      Ringkasan Order
                    </span>
                    <MemphisZigzag className="h-4 w-14 shrink-0" stroke="var(--memphis-yellow)" />
                  </div>

                  {currentService && (
                    <div
                      className="mt-4 space-y-2.5 border-b-2 border-[var(--memphis-yellow)] pb-4"
                      style={{ fontSize: 'var(--memphis-text-14)' }}
                    >
                      <div
                        className="font-bold text-[var(--memphis-yellow)]"
                        style={{
                          fontFamily: 'var(--memphis-font-display)',
                          fontSize: 'var(--memphis-text-16)',
                        }}
                      >
                        {currentService.isCustom && customServiceName.trim()
                          ? customServiceName.trim()
                          : currentService.name}
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>{selectedSpec?.label}</span>
                        <span className="font-bold tabular-nums">
                          {formatRupiah(selectedSpec?.basePrice ?? 0)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>{selectedCondition?.label}</span>
                        <span className="font-bold tabular-nums">
                          +{formatRupiah(selectedCondition?.extraCost ?? 0)}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between">
                    <span
                      className="font-semibold"
                      style={{ fontSize: 'var(--memphis-text-16)' }}
                    >
                      Estimasi Total
                    </span>
                    <span
                      className="memphis-display font-bold tabular-nums text-[var(--memphis-yellow)]"
                      style={{ fontSize: 'var(--memphis-text-28)' }}
                    >
                      {formatRupiah(estimatedTotal)}
                    </span>
                  </div>

                  <p
                    className="memphis-body-measure mt-3 flex items-start gap-2 text-[var(--memphis-cream)]"
                    style={{ fontSize: 'var(--memphis-text-14)' }}
                  >
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--memphis-mint)]" />
                    <span>
                      Pesanan dicek admin dulu sebelum penjadwalan teknisi. Tanpa biaya tersembunyi.
                    </span>
                  </p>

                  <button
                    type="submit"
                    disabled={submitting || !currentService}
                    className="memphis-interactive memphis-focus-on-dark mt-5 flex min-h-[48px] w-full items-center justify-center rounded-xl border-[2.5px] border-[var(--memphis-cream)] bg-[var(--memphis-yellow)] px-4 font-bold text-[var(--memphis-plum)] disabled:opacity-50"
                    style={{
                      fontFamily: 'var(--memphis-font-display)',
                      fontSize: 'var(--memphis-text-16)',
                      boxShadow: '4px 4px 0 0 var(--memphis-mint)',
                    }}
                  >
                    {submitting ? 'Mengirim Pesanan...' : 'Kirim Pesanan Sekarang'}
                  </button>
                </div>
              </aside>
            </form>
          )}
        </main>
      )}

      {/* CUSTOMER ORDER TRACKING MODE */}
      {mode === 'track' && (
        <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => switchMode('bio')}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '3px 3px 0 0 var(--memphis-plum)',
              }}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>Kembali ke Layanan</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode('booking')}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '3px 3px 0 0 var(--memphis-plum)',
              }}
            >
              <Calendar className="h-4 w-4 shrink-0" />
              <span>Pesan Layanan Baru</span>
            </button>
          </div>

          <section
            className="rounded-[22px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 sm:p-7"
            style={{ boxShadow: 'var(--memphis-shadow-lg)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1
                className="memphis-display font-bold text-[var(--memphis-plum)]"
                style={{ fontSize: 'var(--memphis-text-28)' }}
              >
                Lacak Status Order Anda
              </h1>
              <MemphisSquiggle className="h-4 w-16" />
            </div>
            <p className="mt-1 text-xs font-medium text-[var(--memphis-plum)]/85 sm:text-sm">
              Masukkan kode lacak pesanan dan 4 digit terakhir nomor WhatsApp pemesan untuk melihat progres teknisi dan bukti foto hasil pengerjaan.
            </p>

            <form
              onSubmit={handleTrackOrder}
              className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-12"
            >
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="sr-only"
              />
              <div className="sm:col-span-6">
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Kode Lacak
                </label>
                <input
                  type="text"
                  required
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: TRK-7K9P2M4X"
                  className="memphis-focus h-11 w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 font-mono text-xs font-bold text-[var(--memphis-plum)] uppercase"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  4 Digit Akhir WA
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={trackPhoneLast4}
                  onChange={(e) =>
                    setTrackPhoneLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="3243"
                  className="memphis-focus h-11 w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>
              <div className="flex items-end sm:col-span-3">
                <button
                  type="submit"
                  disabled={trackLoading}
                  className="memphis-interactive memphis-focus-on-dark flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-xs font-bold text-[var(--memphis-yellow)] disabled:opacity-50"
                  style={{
                    fontFamily: 'var(--memphis-font-display)',
                    boxShadow: '3px 3px 0 0 var(--memphis-pink)',
                  }}
                >
                  <Search className="h-4 w-4 shrink-0" />
                  <span>{trackLoading ? 'Mencari...' : 'Lacak'}</span>
                </button>
              </div>
            </form>

            {trackError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-4 py-3 text-xs font-bold text-[var(--memphis-yellow)]"
              >
                {trackError}
              </div>
            )}

            {trackResult && (
              <div className="mt-6 space-y-5 border-t-[2.5px] border-[var(--memphis-plum)] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums">
                      {trackResult.trackingCode}
                    </span>
                    <OrderStatusBadge status={trackResult.status} />
                    <PaymentStatusBadge status={trackResult.paymentStatus} />
                  </div>
                  <span className="font-mono text-xs font-bold text-[var(--memphis-plum)]/75">
                    Pemesan: {trackResult.maskedCustomerName}
                  </span>
                </div>

                {/* Vertical Progress Timeline */}
                {trackResult.status !== 'Dibatalkan' && (
                  <div className="rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/20 p-4">
                    <div
                      className="mb-3 text-xs font-bold uppercase tracking-wide text-[var(--memphis-plum)]"
                      style={{ fontFamily: 'var(--memphis-font-display)' }}
                    >
                      Progres Pengerjaan Layanan
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {(['Baru Masuk', 'Dijadwalkan', 'Dikerjakan', 'Selesai'] as OrderStatus[]).map(
                        (step, idx) => {
                          const stepsOrder: OrderStatus[] = [
                            'Baru Masuk',
                            'Dijadwalkan',
                            'Dikerjakan',
                            'Selesai',
                          ];
                          const currentIdx = stepsOrder.indexOf(trackResult.status);
                          const reached = currentIdx >= idx;
                          const isCurrent = currentIdx === idx;
                          return (
                            <div
                              key={step}
                              className={`rounded-xl border-2 border-[var(--memphis-plum)] p-2.5 text-xs ${
                                isCurrent
                                  ? 'bg-[var(--memphis-yellow)] font-bold shadow-[3px_3px_0_0_var(--memphis-plum)]'
                                  : reached
                                    ? 'bg-[var(--memphis-mint)] font-bold'
                                    : 'bg-[var(--memphis-cream)] opacity-60'
                              }`}
                            >
                              <div className="font-mono text-[11px] font-bold">
                                Tahap {idx + 1}
                              </div>
                              <div
                                className="mt-0.5 text-xs"
                                style={{ fontFamily: 'var(--memphis-font-display)' }}
                              >
                                {step}
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>
                )}

                {/* Order Details */}
                <div className="grid grid-cols-1 gap-3 rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/20 p-4 text-xs sm:grid-cols-2">
                  <div>
                    <div className="font-bold uppercase text-[11px] text-[var(--memphis-plum)]/75">
                      Layanan & Paket
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-[var(--memphis-plum)]">
                      {trackResult.serviceName}
                    </div>
                    <div className="mt-0.5 font-medium text-[var(--memphis-plum)]/85">
                      {trackResult.specLabel} · {trackResult.conditionLabel}
                    </div>
                  </div>
                  <div>
                    <div className="font-bold uppercase text-[11px] text-[var(--memphis-plum)]/75">
                      Jadwal & Teknisi
                    </div>
                    <div className="mt-1 font-mono font-bold text-[var(--memphis-plum)] tabular-nums">
                      {formatDateID(trackResult.date)} · {trackResult.time}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 font-semibold text-[var(--memphis-plum)]">
                      <Wrench className="h-3.5 w-3.5" />
                      <span>
                        {trackResult.technicianName || 'Sedang dijadwalkan admin'}
                      </span>
                    </div>
                  </div>
                  <div className="border-t-2 border-[var(--memphis-plum)]/20 pt-2.5 sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Area:{' '}
                      <strong className="font-bold">
                        {trackResult.area || '-'}
                      </strong>
                    </span>
                    <span className="font-mono font-bold tabular-nums">
                      Total: {formatRupiah(trackResult.totalPrice)} (Dibayar:{' '}
                      {formatRupiah(trackResult.paidAmount)})
                    </span>
                  </div>
                </div>

                {/* Before / After Photos & Field Notes */}
                {(trackResult.beforePhotos.length > 0 ||
                  trackResult.afterPhotos.length > 0 ||
                  Boolean(trackResult.fieldReportNotes)) && (
                  <div className="space-y-3 rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4">
                    <div className="flex items-center gap-2 font-mono text-xs font-bold text-[var(--memphis-plum)]">
                      <Camera className="h-4 w-4 text-[var(--memphis-pink)]" />
                      <span>Dokumentasi & Laporan Teknisi</span>
                    </div>
                    {trackResult.fieldReportNotes && (
                      <div className="rounded-xl border-2 border-[var(--memphis-plum)]/30 bg-[var(--memphis-mint)]/20 px-3 py-2 text-xs font-medium text-[var(--memphis-plum)]">
                        {trackResult.fieldReportNotes}
                      </div>
                    )}
                    {trackResult.beforePhotos.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-[11px] font-bold uppercase text-[var(--memphis-plum)]/80">
                          Foto Kondisi Sebelum ({trackResult.beforePhotos.length})
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {trackResult.beforePhotos.map((src, i) => (
                            <img
                              key={`track-b-${i}`}
                              src={src}
                              alt={`Kondisi sebelum ${i + 1}`}
                              className="h-24 w-full rounded-xl border-2 border-[var(--memphis-plum)] object-cover"
                            />
                          ))}
                        </div>
                      </div>
                    )}
                    {trackResult.afterPhotos.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-[11px] font-bold uppercase text-[var(--memphis-plum)]/80">
                          Foto Hasil Sesudah ({trackResult.afterPhotos.length})
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {trackResult.afterPhotos.map((src, i) => (
                            <img
                              key={`track-a-${i}`}
                              src={src}
                              alt={`Hasil sesudah ${i + 1}`}
                              className="h-24 w-full rounded-xl border-2 border-[var(--memphis-plum)] object-cover"
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  );
}
