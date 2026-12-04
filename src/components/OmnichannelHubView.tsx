import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Link2,
  MessageCircle,
  Play,
  Search,
  Settings,
  ShieldCheck,
  Webhook,
} from 'lucide-react';
import {
  CANONICAL_LEAD_SOURCES,
  LeadSource,
  ServiceOrder,
  ServiceTariffCategory,
} from '../types';
import { formatRupiah, normalizeBaseUrl } from '../utils/format';
import {
  MemphisDotCluster,
  MemphisSquiggle,
  MemphisTriangleCluster,
} from './MemphisShowcase';

interface OmnichannelHubViewProps {
  tariffs: ServiceTariffCategory[];
  publicBaseUrl?: string;
  embedAllowedOrigins?: string;
  onNavigateSettings?: () => void;
  onFetchIntegrationsStatus: () => Promise<{ webhookSecretConfigured: boolean } | null>;
  onSimulateWebhook: (payload: {
    customerName: string;
    customerPhone: string;
    leadSource: LeadSource;
    categoryId: string;
    campaignTag?: string;
  }) => Promise<{ ok: boolean; order?: ServiceOrder; error?: string }>;
  onOrderSimulated?: (order: ServiceOrder) => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}

const CHANNEL_OPTIONS: { value: string; label: string; lead: LeadSource }[] = [
  { value: 'tiktok', label: 'TikTok Bio / Konten', lead: 'TikTok' },
  { value: 'instagram', label: 'Instagram Bio / Story', lead: 'Instagram' },
  { value: 'facebook', label: 'Facebook Ads / Fanpage', lead: 'Facebook' },
  { value: 'whatsapp', label: 'WhatsApp Business Auto-Reply', lead: 'WhatsApp' },
  { value: 'website', label: 'Website Usaha', lead: 'Website' },
  { value: 'langganan', label: 'Langganan / Repeat Order', lead: 'Langganan/Repeat' },
  { value: 'lainnya', label: 'Lainnya', lead: 'Lainnya' },
];

export function OmnichannelHubView({
  tariffs,
  publicBaseUrl,
  embedAllowedOrigins,
  onNavigateSettings,
  onFetchIntegrationsStatus,
  onSimulateWebhook,
  onOrderSimulated,
  onToast,
}: OmnichannelHubViewProps) {
  const activePublicServices = useMemo(
    () => tariffs.filter((t) => t.isActive !== false && t.showOnPublic !== false),
    [tariffs]
  );

  // Strict single source of truth: ONLY from PUBLIC_BASE_URL setting (never window.location.origin)
  const baseOrigin = useMemo(
    () => normalizeBaseUrl(publicBaseUrl),
    [publicBaseUrl]
  );
  const isPreviewOrEmpty =
    !baseOrigin || /ais-dev-|localhost/i.test(baseOrigin);
  const displayBase = baseOrigin || '{PUBLIC_BASE_URL}';

  // UTM Builder state
  const [targetMode, setTargetMode] = useState<'booking' | 'bio'>('booking');
  const [utmSource, setUtmSource] = useState('tiktok');
  const [utmService, setUtmService] = useState<string>('all');
  const [utmCampaign, setUtmCampaign] = useState('promo_toren_nov');

  // Webhook status & simulator state
  const [webhookSecretConfigured, setWebhookSecretConfigured] = useState<boolean | null>(
    null
  );
  const [simName, setSimName] = useState('Rani Oktavia');
  const [simPhone, setSimPhone] = useState('081388776655');
  const [simSource, setSimSource] = useState<LeadSource>('TikTok');
  const [simCategoryId, setSimCategoryId] = useState<string>(
    activePublicServices[0]?.id ?? 'cuci_toren'
  );
  const [simulating, setSimulating] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    onFetchIntegrationsStatus().then((data) => {
      if (active && data && typeof data.webhookSecretConfigured === 'boolean') {
        setWebhookSecretConfigured(data.webhookSecretConfigured);
      }
    });
    return () => {
      active = false;
    };
  }, [onFetchIntegrationsStatus]);

  const bioUrl = `${displayBase}/layanan`;
  const bookingUrl = `${displayBase}/pesan`;
  const trackUrl = `${displayBase}/lacak`;

  const generatedUtmUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('utm_source', utmSource);
    if (utmCampaign.trim()) {
      params.set('utm_campaign', utmCampaign.trim().replace(/\s+/g, '_').toLowerCase());
    }
    if (targetMode === 'booking' && utmService !== 'all') {
      params.set('svc', utmService);
    }
    const routePath = targetMode === 'booking' ? '/pesan' : '/layanan';
    return `${displayBase}${routePath}?${params.toString()}`;
  }, [displayBase, targetMode, utmSource, utmCampaign, utmService]);

  const embedSnippet = useMemo(() => {
    const iframeSrc = `${displayBase}/pesan?embed=1`;
    return `<iframe src="${iframeSrc}" title="Form Pemesanan KITA SIAP BANTU" width="100%" height="860" style="border:3px solid #540d6e;border-radius:16px;background:#fff8e7;" loading="lazy"></iframe>`;
  }, [displayBase]);

  const waTemplates = useMemo(
    () => [
      {
        id: 'wa_greeting',
        title: 'Pesan Sambutan Otomatis WhatsApp Business (Greeting Message)',
        body: `Halo Kak! Terima kasih telah menghubungi *KITA SIAP BANTU* (0896-4357-3243).\n\nUntuk cek harga transparan & langsung booking jadwal teknisi dalam 1 menit, silakan klik link berikut:\n${displayBase}/pesan?utm_source=whatsapp\n\nAtau balas chat ini dengan format:\nNama:\nAlamat & Area:\nJasa yang dibutuhkan:\nTanggal & Jam:`,
      },
      {
        id: 'tiktok_bio',
        title: 'Teks Bio & Pin Komentar TikTok / Instagram / Facebook',
        body: `Butuh cuci toren, home cleaning, tukang, atau caregiver? Cek tarif & booking langsung di link ini: ${displayBase}/layanan?utm_source=tiktok (Hotline WA: 0896-4357-3243)`,
      },
    ],
    [displayBase]
  );

  const curlExample = useMemo(() => {
    const webhookUrl = `${displayBase.replace(/\/$/, '')}/api/webhooks/leads`;
    return `curl -X POST "${webhookUrl}" \\
  -H "Content-Type: application/json" \\
  -H "x-ksb-webhook-secret: <SECRET_WEBHOOK_SERVER>" \\
  -d '{
    "nama": "Dewi Sartika",
    "wa": "081234567890",
    "jasa": "cuci_toren",
    "detail": "Toren 500 - 1.000 Liter",
    "alamat": "Jl. Kemang Timur No. 12",
    "area": "Jakarta Selatan",
    "tanggal": "2026-12-05",
    "jam": "10:00",
    "sumber": "WhatsApp",
    "kampanye": "wa_bot_otomatis",
    "catatan": "Toren 1000L di dak lantai 2",
    "idempotency_key": "wa-msg-998123"
  }'`;
  }, [displayBase]);

  const copyText = async (key: string, text: string, label: string) => {
    if (!baseOrigin) {
      onToast(
        'Isi PUBLIC_BASE_URL di Pengaturan terlebih dahulu sebelum menyalin link pelanggan.',
        'err'
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (isPreviewOrEmpty) {
        onToast(`${label} disalin (Peringatan: masih URL preview developer!).`, 'err');
      } else {
        onToast(`${label} disalin ke clipboard.`);
      }
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onToast('Gagal menyalin otomatis. Silakan salin manual.', 'err');
    }
  };

  const handleSimulateWebhook = async () => {
    setSimulating(true);
    try {
      const res = await onSimulateWebhook({
        customerName: simName.trim() || 'Simulasi Lead Masuk',
        customerPhone: simPhone.trim() || '081234567890',
        leadSource: simSource,
        categoryId: simCategoryId,
        campaignTag: 'simulasi_omnichannel_hub',
      });
      if (!res.ok || !res.order) {
        throw new Error(res.error || 'Simulasi webhook gagal.');
      }
      onOrderSimulated?.(res.order);
      onToast(
        `Order uji ${res.order.invoiceNumber} (${res.order.leadSource} · ${formatRupiah(res.order.totalPrice)}) ditandai ORDER UJI dan masuk antrean Baru Masuk.`
      );
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Gagal menjalankan simulasi webhook.',
        'err'
      );
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Red Preview / Missing PUBLIC_BASE_URL Banner */}
      {isPreviewOrEmpty && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border-[3px] border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-5 py-4 text-[var(--memphis-yellow)]"
          style={{ boxShadow: '5px 5px 0 0 var(--memphis-pink)' }}
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--memphis-pink)]" />
            <div className="text-xs leading-relaxed">
              <div className="font-mono text-sm font-bold">
                Ini link preview developer, belum bisa dipakai pelanggan. Isi domain publik atau Shared App URL.
              </div>
              <div className="mt-0.5 text-[var(--memphis-cream)]/90">
                Nilai PUBLIC_BASE_URL saat ini:{' '}
                <code className="font-mono font-bold text-[var(--memphis-yellow)]">
                  {baseOrigin || '(kosong)'}
                </code>
              </div>
            </div>
          </div>
          {onNavigateSettings && (
            <button
              type="button"
              onClick={onNavigateSettings}
              className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-yellow)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              <Settings className="h-4 w-4" />
              <span>Isi di Pengaturan</span>
            </button>
          )}
        </div>
      )}

      {/* A. Portal Publik Bio Link & Form Order (Memphis Pop Showcase) */}
      <section className="memphis-scope grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div
          className="relative overflow-hidden rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 sm:p-6 lg:col-span-7"
          style={{ boxShadow: 'var(--memphis-shadow-lg)' }}
        >
          <MemphisDotCluster className="pointer-events-none absolute right-3 top-3 h-12 w-12 opacity-80" />

          <div className="relative z-10 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className="inline-block border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3 py-1 font-bold text-[var(--memphis-plum)]"
                  style={{
                    fontFamily: 'var(--memphis-font-display)',
                    fontSize: 'var(--memphis-text-14)',
                    boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                    transform: 'rotate(-2deg)',
                  }}
                >
                  Bio Link · TikTok · Instagram
                </span>
                <MemphisSquiggle className="h-5 w-20" />
              </div>

              <h2
                className="memphis-display mt-3 font-bold text-[var(--memphis-plum)]"
                style={{ fontSize: 'var(--memphis-text-28)' }}
              >
                Portal Katalog Layanan Publik
              </h2>
              <p
                className="memphis-body-measure mt-1.5 text-[var(--memphis-plum)]"
                style={{ fontSize: 'var(--memphis-text-14)' }}
              >
                Menampilkan {activePublicServices.length} layanan aktif dari Master Jasa yang diizinkan tampil publik, meneruskan parameter UTM ke form order dan WhatsApp.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/35 px-3 py-2.5">
              <Link2 className="h-4 w-4 shrink-0 text-[var(--memphis-plum)]" />
              <code
                className="min-w-0 flex-1 truncate font-semibold text-[var(--memphis-plum)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  fontSize: 'var(--memphis-text-14)',
                }}
              >
                {bioUrl}
              </code>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => copyText('bio_url', bioUrl, 'Link Halaman Bio')}
                className={`memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] px-4 font-bold ${
                  isPreviewOrEmpty
                    ? 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                    : 'border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
                }`}
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  fontSize: 'var(--memphis-text-14)',
                  boxShadow: 'var(--memphis-shadow-sm)',
                }}
              >
                {copiedKey === 'bio_url' ? (
                  <Check className="h-4 w-4 shrink-0" />
                ) : isPreviewOrEmpty ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--memphis-pink)]" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {isPreviewOrEmpty ? 'Salin Link Bio (Preview)' : 'Salin Link Bio'}
                </span>
              </button>

              <a
                href={baseOrigin ? bioUrl : '/layanan'}
                target="_blank"
                rel="noopener noreferrer"
                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 font-bold text-[var(--memphis-plum)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  fontSize: 'var(--memphis-text-14)',
                  boxShadow: 'var(--memphis-shadow-sm)',
                }}
              >
                <ExternalLink className="h-4 w-4 shrink-0" />
                <span>Buka Halaman Bio</span>
              </a>
            </div>
          </div>
        </div>

        <div
          className="relative overflow-hidden rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] p-5 sm:p-6 lg:col-span-5"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <MemphisTriangleCluster className="pointer-events-none -right-2 -top-2 absolute h-14 w-14 opacity-90" />

          <div className="relative z-10 flex h-full flex-col justify-between gap-4">
            <div>
              <span
                className="inline-block border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-pink)] px-3 py-1 font-bold text-[var(--memphis-cream)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  fontSize: 'var(--memphis-text-20)',
                  boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                  transform: 'rotate(1.5deg)',
                }}
              >
                Form Order Publik
              </span>

              <h2
                className="memphis-display mt-3 font-bold text-[var(--memphis-plum)]"
                style={{ fontSize: 'var(--memphis-text-28)' }}
              >
                Pemesanan Online (/pesan)
              </h2>
              <p
                className="memphis-body-measure mt-1.5 text-[var(--memphis-plum)]"
                style={{ fontSize: 'var(--memphis-text-14)' }}
              >
                Tarif otomatis dihitung ulang di server dari Master Jasa. Order selalu masuk sebagai <strong className="font-bold">Baru Masuk</strong>.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 py-2.5">
              <Link2 className="h-4 w-4 shrink-0 text-[var(--memphis-plum)]" />
              <code
                className="min-w-0 flex-1 truncate font-semibold text-[var(--memphis-plum)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  fontSize: 'var(--memphis-text-14)',
                }}
              >
                {bookingUrl}
              </code>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => copyText('booking_url', bookingUrl, 'Link Form Order')}
                className={`memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] px-4 font-bold ${
                  isPreviewOrEmpty
                    ? 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                    : 'border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
                }`}
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  fontSize: 'var(--memphis-text-14)',
                  boxShadow: 'var(--memphis-shadow-sm)',
                }}
              >
                {copiedKey === 'booking_url' ? (
                  <Check className="h-4 w-4 shrink-0" />
                ) : isPreviewOrEmpty ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--memphis-pink)]" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0" />
                )}
                <span>{isPreviewOrEmpty ? 'Salin (Preview)' : 'Salin Link'}</span>
              </button>

              <a
                href={baseOrigin ? bookingUrl : '/pesan'}
                target="_blank"
                rel="noopener noreferrer"
                className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 font-bold text-[var(--memphis-cream)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  fontSize: 'var(--memphis-text-14)',
                  boxShadow: 'var(--memphis-shadow-sm)',
                }}
              >
                <ExternalLink className="h-4 w-4 shrink-0 text-[var(--memphis-yellow)]" />
                <span>Buka Form Order</span>
              </a>
            </div>
          </div>
        </div>

        {/* Tracking Order Link Card */}
        <div
          className="rounded-[18px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] p-5 sm:p-6 lg:col-span-12"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Search className="h-5 w-5 text-[var(--memphis-plum)]" />
                <h2
                  className="memphis-display font-bold text-[var(--memphis-plum)]"
                  style={{ fontSize: 'var(--memphis-text-20)' }}
                >
                  Portal Lacak Order Pelanggan (Kode Lacak Acak + 4 Digit Akhir WA)
                </h2>
              </div>
              <p className="mt-1 text-xs font-medium text-[var(--memphis-plum)]/85">
                Pelanggan memasukkan <strong>Kode Lacak acak 8 karakter</strong> (tanpa huruf/angka mirip seperti 0/O, 1/I) ditambah 4 digit terakhir WhatsApp untuk melihat progres pengerjaan & foto sebelum–sesudah.
              </p>
              <code className="mt-2 inline-block rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 py-1 font-mono text-xs font-bold text-[var(--memphis-plum)]">
                {trackUrl}
              </code>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => copyText('track_url', trackUrl, 'Link Lacak Order')}
                className={`memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] px-4 text-xs font-bold ${
                  isPreviewOrEmpty
                    ? 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                    : 'border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
                }`}
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  boxShadow: 'var(--memphis-shadow-sm)',
                }}
              >
                {copiedKey === 'track_url' ? (
                  <Check className="h-4 w-4 shrink-0" />
                ) : isPreviewOrEmpty ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--memphis-pink)]" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0" />
                )}
                <span>{isPreviewOrEmpty ? 'Salin (Preview)' : 'Salin Link Lacak'}</span>
              </button>
              <a
                href={baseOrigin ? trackUrl : '/lacak'}
                target="_blank"
                rel="noopener noreferrer"
                className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-xs font-bold text-[var(--memphis-yellow)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  boxShadow: 'var(--memphis-shadow-sm)',
                }}
              >
                <ExternalLink className="h-4 w-4 shrink-0" />
                <span>Buka Lacak Order</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* B. Generator Link UTM & Embed Website (iframe) */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div
          className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 xl:col-span-7"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]">
              <Link2 className="h-4 w-4" />
            </span>
            <h2
              className="text-[20px] font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Generator Link Tracking UTM
            </h2>
          </div>
          <p className="mt-1.5 text-xs font-medium text-[var(--memphis-plum)]/80">
            Menghasilkan link dengan parameter <code className="font-mono font-bold">utm_source</code>, <code className="font-mono font-bold">utm_campaign</code>, dan <code className="font-mono font-bold">svc</code> yang otomatis tersimpan di server saat pelanggan memesan atau chat WA.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Tujuan Halaman
              </label>
              <select
                value={targetMode}
                onChange={(e) => setTargetMode(e.target.value as 'booking' | 'bio')}
                className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              >
                <option value="booking">Form Order Publik ({'/pesan'})</option>
                <option value="bio">Halaman Bio Link ({'/layanan'})</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Sumber Kanal (Daftar Resmi)
              </label>
              <select
                value={utmSource}
                onChange={(e) => setUtmSource(e.target.value)}
                className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              >
                {CHANNEL_OPTIONS.map((ch) => (
                  <option key={ch.value} value={ch.value}>
                    {ch.label} ({ch.lead})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Pre-select Jasa (svc — khusus /pesan)
              </label>
              <select
                value={utmService}
                disabled={targetMode === 'bio'}
                onChange={(e) => setUtmService(e.target.value)}
                className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)] disabled:opacity-55"
              >
                <option value="all">Semua Jasa (Biar pelanggan pilih)</option>
                {activePublicServices.map((srv) => (
                  <option key={srv.id} value={srv.id}>
                    {srv.code}. {srv.shortName} ({srv.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Nama Kampanye (utm_campaign)
              </label>
              <input
                type="text"
                value={utmCampaign}
                onChange={(e) => setUtmCampaign(e.target.value)}
                placeholder="Contoh: reels_cuci_toren"
                className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              />
            </div>
          </div>

          <div className="mt-4 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/35 p-3.5">
            <div
              className="mb-1.5 text-xs font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Link UTM Siap Tempel di Bio Sosial Media / Iklan
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <code
                className="min-w-0 flex-1 break-all text-xs font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {generatedUtmUrl}
              </code>
              <button
                type="button"
                onClick={() => copyText('utm_url', generatedUtmUrl, 'Link UTM')}
                className={`memphis-interactive memphis-focus inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border-2 px-3.5 text-xs font-bold ${
                  isPreviewOrEmpty
                    ? 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                    : 'border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                }`}
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  boxShadow: '2px 2px 0 0 var(--memphis-plum)',
                }}
              >
                {copiedKey === 'utm_url' ? (
                  <Check className="h-4 w-4" />
                ) : isPreviewOrEmpty ? (
                  <AlertTriangle className="h-4 w-4 text-[var(--memphis-pink)]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>{isPreviewOrEmpty ? 'Salin (Preview)' : 'Salin Link'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* HTML Embed Iframe Widget */}
        <div
          className="flex flex-col justify-between rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] p-5 xl:col-span-5"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]">
                <Code2 className="h-4 w-4" />
              </span>
              <h2
                className="text-[20px] font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Embed Website (Iframe /pesan?embed=1)
              </h2>
            </div>
            <p className="mt-1.5 text-xs font-medium text-[var(--memphis-plum)]/85">
              Tempel kode iframe ini di website utama Anda. Header <code className="font-mono font-bold">frame-ancestors</code> otomatis membatasi embed hanya untuk domain yang didaftarkan di Pengaturan (sementara <code className="font-mono font-bold">/admin/*</code> selalu menolak embed).
            </p>

            <div className="mt-2.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)]/90 px-3 py-2 text-[11px] font-semibold text-[var(--memphis-plum)]">
              Domain diizinkan saat ini:{' '}
              <span className="font-mono font-bold">
                {embedAllowedOrigins?.trim() || 'Hanya origin sendiri (atur domain di Pengaturan)'}
              </span>
            </div>

            <pre
              className="mt-3 overflow-x-auto rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3.5 text-[11px] font-semibold leading-relaxed text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {embedSnippet}
            </pre>
          </div>

          <button
            type="button"
            onClick={() => copyText('embed_html', embedSnippet, 'Kode Iframe Embed')}
            className={`memphis-interactive memphis-focus mt-4 inline-flex min-h-[44px] w-fit items-center gap-2 rounded-xl border-2 px-4 text-xs font-bold ${
              isPreviewOrEmpty
                ? 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                : 'border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
            }`}
            style={{
              fontFamily: 'var(--memphis-font-display)',
              boxShadow: '2px 2px 0 0 var(--memphis-plum)',
            }}
          >
            {copiedKey === 'embed_html' ? (
              <Check className="h-4 w-4" />
            ) : isPreviewOrEmpty ? (
              <AlertTriangle className="h-4 w-4 text-[var(--memphis-pink)]" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span>{isPreviewOrEmpty ? 'Salin Embed (Preview)' : 'Salin Kode Iframe'}</span>
          </button>
        </div>
      </section>

      {/* C. WhatsApp Business Templates */}
      <section
        className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5"
        style={{ boxShadow: 'var(--memphis-shadow-md)' }}
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]">
            <MessageCircle className="h-4 w-4" />
          </span>
          <h2
            className="text-[20px] font-bold text-[var(--memphis-plum)]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            Template Auto-Reply WhatsApp Business & Bio Sosial Media
          </h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {waTemplates.map((tpl, idx) => (
            <div
              key={tpl.id}
              className={`flex flex-col justify-between rounded-2xl border-[2.5px] border-[var(--memphis-plum)] p-4 ${
                idx === 1 ? 'bg-[var(--memphis-mint)]/25' : 'bg-[var(--memphis-yellow)]/25'
              }`}
              style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
            >
              <div>
                <div
                  className="text-sm font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  {tpl.title}
                </div>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-xs font-medium leading-relaxed text-[var(--memphis-plum)]">
                  {tpl.body}
                </pre>
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => copyText(tpl.id, tpl.body, 'Template')}
                  className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
                  style={{
                    fontFamily: 'var(--memphis-font-display)',
                    boxShadow: '2px 2px 0 0 var(--memphis-plum)',
                  }}
                >
                  {copiedKey === tpl.id ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{isPreviewOrEmpty ? 'Salin (Preview)' : 'Salin Teks'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* D. Webhook API & Simulasi Lead Masuk */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div
          className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 xl:col-span-7"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]">
                <Webhook className="h-4 w-4" />
              </span>
              <h2
                className="text-[20px] font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Webhook API Otomasi
              </h2>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-md border-2 px-2.5 py-1 text-xs font-bold ${
                webhookSecretConfigured
                  ? 'border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                  : 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
              }`}
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {webhookSecretConfigured
                ? 'Secret Webhook aktif di server'
                : 'Secret Webhook belum dikonfigurasi'}
            </span>
          </div>

          <p className="mt-2 text-xs font-medium text-[var(--memphis-plum)]/80">
            Hubungkan bot WhatsApp Business API, Make, atau n8n ke endpoint{' '}
            <code
              className="rounded border border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/40 px-1.5 py-0.5 font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              POST /api/webhooks/leads
            </code>
            . Mendukung <code className="font-mono font-bold">idempotency_key</code> (maks 30 req/menit/IP), tarif dihitung di server, dan status otomatis{' '}
            <strong className="font-bold">Baru Masuk</strong>.
          </p>

          <pre
            className="mt-3 overflow-x-auto rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] p-4 text-[11px] font-semibold leading-relaxed text-[var(--memphis-cream)]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            {curlExample}
          </pre>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => copyText('curl_webhook', curlExample, 'Contoh cURL Webhook')}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '2px 2px 0 0 var(--memphis-plum)',
              }}
            >
              {copiedKey === 'curl_webhook' ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>Salin Contoh cURL</span>
            </button>
          </div>
        </div>

        {/* Interactive Simulator */}
        <div
          className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/35 p-5 xl:col-span-5"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <h2
            className="text-[20px] font-bold text-[var(--memphis-plum)]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            Uji Simulasi Lead Masuk (Order Uji)
          </h2>
          <p className="mt-1 text-xs font-medium text-[var(--memphis-plum)]/80">
            Order uji ditandai <strong className="font-bold">ORDER UJI</strong>, tidak memengaruhi omzet & audit ADIS, dan bisa dibersihkan 1 klik dari Daftar Order.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Nama Pelanggan Uji
              </label>
              <input
                type="text"
                value={simName}
                onChange={(e) => setSimName(e.target.value)}
                className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  No. WhatsApp Uji
                </label>
                <input
                  type="text"
                  value={simPhone}
                  onChange={(e) => setSimPhone(e.target.value)}
                  className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Sumber Lead
                </label>
                <select
                  value={simSource}
                  onChange={(e) => setSimSource(e.target.value as LeadSource)}
                  className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 text-xs font-semibold text-[var(--memphis-plum)]"
                >
                  {CANONICAL_LEAD_SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                Kategori Jasa
              </label>
              <select
                value={simCategoryId}
                onChange={(e) => setSimCategoryId(e.target.value)}
                className="memphis-focus min-h-[44px] w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 text-xs font-semibold text-[var(--memphis-plum)]"
              >
                {activePublicServices.map((srv) => (
                  <option key={srv.id} value={srv.id}>
                    {srv.code}. {srv.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={simulating}
              onClick={handleSimulateWebhook}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)] disabled:opacity-50"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: 'var(--memphis-shadow-sm)',
              }}
            >
              <Play className="h-4 w-4" />
              <span>
                {simulating ? 'Mengirim Order Uji...' : 'Kirim Simulasi Order Uji'}
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
