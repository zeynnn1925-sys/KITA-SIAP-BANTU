import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Database,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Globe,
  HardDrive,
  KeyRound,
  Lock,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  ActiveTab,
  DailyBackupInfo,
  DpCancellationPolicy,
  InvoiceNumberFormat,
  SystemSettings,
} from '../types';
import { normalizeBaseUrl } from '../utils/format';
import { KsbBrandMark } from './icons/KsbIcons';

interface SettingsViewProps {
  storageMode: 'sqlite' | 'local';
  settings?: SystemSettings;
  onUpdateSettings?: (
    next: SystemSettings
  ) => Promise<{ ok: boolean; settings?: SystemSettings; error?: string }>;
  ordersCount: number;
  customersCount: number;
  activeTariffsCount: number;
  totalTariffsCount: number;
  activeTechsCount: number;
  totalTechsCount: number;
  auditEventsCount: number;
  onExportCSV: () => void;
  onBackupJSON: () => void;
  onImportJSON: (raw: string) => void;
  onResetSampleData: () => void;
  onFetchServerBackups?: () => Promise<{
    dataDir: string;
    backups: DailyBackupInfo[];
  } | null>;
  onRunServerBackup?: () => Promise<{
    ok: boolean;
    backups?: DailyBackupInfo[];
    error?: string;
  }>;
  onDownloadServerBackup?: () => Promise<{ ok: boolean; error?: string }>;
  onChangePasscode: (
    currentPasscode: string,
    newPasscode: string
  ) => Promise<{ ok: boolean; error?: string; message?: string }>;
  onLockAdmin: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onToast?: (text: string, tone?: 'ok' | 'err') => void;
}

export function SettingsView({
  storageMode,
  settings,
  onUpdateSettings,
  ordersCount,
  customersCount,
  activeTariffsCount,
  totalTariffsCount,
  activeTechsCount,
  totalTechsCount,
  auditEventsCount,
  onExportCSV,
  onBackupJSON,
  onImportJSON,
  onResetSampleData,
  onFetchServerBackups,
  onRunServerBackup,
  onDownloadServerBackup,
  onChangePasscode,
  onLockAdmin,
  onNavigateTab,
  onToast,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [publicBaseUrlInput, setPublicBaseUrlInput] = useState(
    settings?.publicBaseUrl ?? ''
  );
  const [embedAllowedInput, setEmbedAllowedInput] = useState(
    settings?.embedAllowedOrigins ?? ''
  );
  const [savingDomainSettings, setSavingDomainSettings] = useState(false);
  const [domainFeedback, setDomainFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    setPublicBaseUrlInput(settings?.publicBaseUrl ?? '');
    setEmbedAllowedInput(settings?.embedAllowedOrigins ?? '');
  }, [settings?.publicBaseUrl, settings?.embedAllowedOrigins]);

  const [bookingMaxDaysInput, setBookingMaxDaysInput] = useState<number>(
    settings?.bookingMaxDaysAhead ?? 90
  );
  const [maxOrdersPerTechInput, setMaxOrdersPerTechInput] = useState<number>(
    settings?.maxOrdersPerTechPerDay ?? 4
  );
  const [enforceSpecialtyInput, setEnforceSpecialtyInput] = useState<boolean>(
    settings?.enforceTechSpecialtyFilter ?? true
  );
  const [closedWeekdaysInput, setClosedWeekdaysInput] = useState<number[]>(
    settings?.closedWeekdays ?? []
  );
  const [holidayDatesInput, setHolidayDatesInput] = useState<string>(
    (settings?.holidayDatesISO ?? []).join(', ')
  );
  const [dpPolicyInput, setDpPolicyInput] = useState<DpCancellationPolicy>(
    settings?.dpCancellationPolicy ?? 'refund_or_forfeit'
  );
  const [lunasSurveyDeductionInput, setLunasSurveyDeductionInput] = useState<number>(
    settings?.lunasSurveyDeductionIdr ?? 0
  );
  const [requireRefundRefInput, setRequireRefundRefInput] = useState<boolean>(
    settings?.requireRefundReference ?? true
  );
  const [invoiceFormatInput, setInvoiceFormatInput] = useState<InvoiceNumberFormat>(
    settings?.invoiceFormat ?? 'KSB-YYMMDD-XXX'
  );
  const [auditRetentionInput, setAuditRetentionInput] = useState<number>(
    settings?.auditRetentionDays ?? 730
  );
  const [backupRetentionInput, setBackupRetentionInput] = useState<number>(
    settings?.backupRetentionDays ?? 30
  );
  const [preRestoreRetentionInput, setPreRestoreRetentionInput] = useState<number>(
    settings?.preRestoreRetentionDays ?? 7
  );
  const [mediaRetentionInput, setMediaRetentionInput] = useState<number>(
    settings?.mediaRetentionDays ?? 365
  );
  const [savingOpsPolicy, setSavingOpsPolicy] = useState(false);
  const [opsPolicyFeedback, setOpsPolicyFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    setBookingMaxDaysInput(settings?.bookingMaxDaysAhead ?? 90);
    setMaxOrdersPerTechInput(settings?.maxOrdersPerTechPerDay ?? 4);
    setEnforceSpecialtyInput(settings?.enforceTechSpecialtyFilter ?? true);
    setClosedWeekdaysInput(settings?.closedWeekdays ?? []);
    setHolidayDatesInput((settings?.holidayDatesISO ?? []).join(', '));
    setDpPolicyInput(settings?.dpCancellationPolicy ?? 'refund_or_forfeit');
    setLunasSurveyDeductionInput(settings?.lunasSurveyDeductionIdr ?? 0);
    setRequireRefundRefInput(settings?.requireRefundReference ?? true);
    setInvoiceFormatInput(settings?.invoiceFormat ?? 'KSB-YYMMDD-XXX');
    setAuditRetentionInput(settings?.auditRetentionDays ?? 730);
    setBackupRetentionInput(settings?.backupRetentionDays ?? 30);
    setPreRestoreRetentionInput(settings?.preRestoreRetentionDays ?? 7);
    setMediaRetentionInput(settings?.mediaRetentionDays ?? 365);
  }, [settings]);

  const [serverDataDir, setServerDataDir] = useState<string>('');
  const [serverBackups, setServerBackups] = useState<DailyBackupInfo[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [runningBackup, setRunningBackup] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);

  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmNewPasscode, setConfirmNewPasscode] = useState('');
  const [showPasscodes, setShowPasscodes] = useState(false);
  const [passcodeFeedback, setPasscodeFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [updatingPasscode, setUpdatingPasscode] = useState(false);

  useEffect(() => {
    if (!onFetchServerBackups) return;
    let mounted = true;
    setLoadingBackups(true);
    onFetchServerBackups()
      .then((res) => {
        if (!mounted || !res) return;
        setServerDataDir(res.dataDir);
        setServerBackups(res.backups);
      })
      .finally(() => {
        if (mounted) setLoadingBackups(false);
      });
    return () => {
      mounted = false;
    };
  }, [onFetchServerBackups]);

  const handleRunServerBackup = async () => {
    if (!onRunServerBackup) return;
    setRunningBackup(true);
    const res = await onRunServerBackup();
    setRunningBackup(false);
    if (res.ok) {
      if (Array.isArray(res.backups)) {
        setServerBackups(res.backups);
      }
      onToast?.('Snapshot cadangan harian berhasil disimpan di server.', 'ok');
    } else {
      onToast?.(res.error || 'Gagal menjalankan cadangan server.', 'err');
    }
  };

  const handleDownloadServerBackup = async () => {
    if (!onDownloadServerBackup) return;
    setDownloadingBackup(true);
    const res = await onDownloadServerBackup();
    setDownloadingBackup(false);
    if (res.ok) {
      onToast?.('Cadangan database server berhasil diunduh.', 'ok');
    } else {
      onToast?.(res.error || 'Gagal mengunduh cadangan server.', 'err');
    }
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeFeedback(null);
    if (newPasscode.trim().length < 8) {
      setPasscodeFeedback({
        tone: 'err',
        text: 'Passcode baru minimal 8 karakter.',
      });
      return;
    }
    if (newPasscode.trim() !== confirmNewPasscode.trim()) {
      setPasscodeFeedback({
        tone: 'err',
        text: 'Konfirmasi passcode baru tidak sama.',
      });
      return;
    }
    setUpdatingPasscode(true);
    const res = await onChangePasscode(currentPasscode.trim(), newPasscode.trim());
    setUpdatingPasscode(false);
    if (res.ok) {
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmNewPasscode('');
      setPasscodeFeedback({
        tone: 'ok',
        text: res.message || 'Passcode admin berhasil diperbarui.',
      });
    } else {
      setPasscodeFeedback({
        tone: 'err',
        text: res.error || 'Gagal mengganti passcode.',
      });
    }
  };

  const normalizedPreviewUrl = normalizeBaseUrl(publicBaseUrlInput);
  const isPreviewBaseUrl =
    !normalizedPreviewUrl || /ais-dev-|localhost/i.test(normalizedPreviewUrl);

  const handleSaveDomainSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSettings) return;
    setDomainFeedback(null);
    setSavingDomainSettings(true);
    const res = await onUpdateSettings({
      publicBaseUrl: normalizedPreviewUrl,
      embedAllowedOrigins: embedAllowedInput.trim(),
    });
    setSavingDomainSettings(false);
    if (res.ok) {
      setDomainFeedback({
        tone: 'ok',
        text: 'PUBLIC_BASE_URL & Domain Embed berhasil disimpan ke database.',
      });
      onToast?.('Pengaturan domain publik & embed diperbarui.', 'ok');
    } else {
      setDomainFeedback({
        tone: 'err',
        text: res.error || 'Gagal menyimpan pengaturan domain.',
      });
      onToast?.(res.error || 'Gagal menyimpan pengaturan domain.', 'err');
    }
  };

  const toggleClosedWeekday = (dayIdx: number) => {
    setClosedWeekdaysInput((prev) =>
      prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const handleSaveOperationalPolicies = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSettings) return;
    setOpsPolicyFeedback(null);
    setSavingOpsPolicy(true);
    const parsedHolidays = holidayDatesInput
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await onUpdateSettings({
      publicBaseUrl: normalizedPreviewUrl,
      embedAllowedOrigins: embedAllowedInput.trim(),
      bookingMaxDaysAhead: Number(bookingMaxDaysInput),
      closedWeekdays: closedWeekdaysInput,
      holidayDatesISO: parsedHolidays,
      maxOrdersPerTechPerDay: Number(maxOrdersPerTechInput),
      enforceTechSpecialtyFilter: enforceSpecialtyInput,
      dpCancellationPolicy: dpPolicyInput,
      lunasSurveyDeductionIdr: Number(lunasSurveyDeductionInput),
      requireRefundReference: requireRefundRefInput,
      invoiceFormat: invoiceFormatInput,
      auditRetentionDays: Number(auditRetentionInput),
      backupRetentionDays: Number(backupRetentionInput),
      preRestoreRetentionDays: Number(preRestoreRetentionInput),
      mediaRetentionDays: Number(mediaRetentionInput),
    });
    setSavingOpsPolicy(false);
    if (res.ok) {
      setOpsPolicyFeedback({
        tone: 'ok',
        text: 'Seluruh 12 kebijakan operasional, jadwal booking, keuangan, dan retensi berhasil disimpan.',
      });
      onToast?.('Kebijakan operasional pemilik berhasil diperbarui.', 'ok');
    } else {
      setOpsPolicyFeedback({
        tone: 'err',
        text: res.error || 'Gagal menyimpan kebijakan operasional.',
      });
      onToast?.(res.error || 'Gagal menyimpan kebijakan operasional.', 'err');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJSON(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* System Profile & Storage Overview */}
      <section className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] p-5 shadow-[6px_6px_0_0_var(--memphis-plum)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex h-16 w-24 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-1.5 shadow-[3px_3px_0_0_var(--memphis-plum)]">
              <KsbBrandMark className="h-full w-full" />
            </span>
            <div>
              <h2 className="font-mono text-lg font-bold text-[var(--memphis-plum)]">
                Pengaturan Sistem CRM & Operasional
              </h2>
              <p className="memphis-body-measure mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/90">
                Kelola pencadangan database, ekspor laporan, pemulihan JSON, serta konfigurasi operasional KITA SIAP BANTU.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--memphis-plum)]">
                  <HardDrive className="h-3.5 w-3.5" />
                  <span>
                    {storageMode === 'sqlite'
                      ? 'Database SQLite Server (OLTP)'
                      : 'Penyimpanan Browser Lokal'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums">
                  <Phone className="h-3.5 w-3.5" />
                  <span>Hotline: 0896 4357 3243</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Live Data Summary Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3 shadow-[3px_3px_0_0_var(--memphis-plum)]">
            <div className="font-mono text-[11px] font-bold uppercase text-[var(--memphis-plum)]/75">
              Total Order
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[var(--memphis-plum)] tabular-nums">
              {ordersCount}
            </div>
          </div>

          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3 shadow-[3px_3px_0_0_var(--memphis-plum)]">
            <div className="font-mono text-[11px] font-bold uppercase text-[var(--memphis-plum)]/75">
              Pelanggan CRM
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[var(--memphis-plum)] tabular-nums">
              {customersCount}
            </div>
          </div>

          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3 shadow-[3px_3px_0_0_var(--memphis-plum)]">
            <div className="font-mono text-[11px] font-bold uppercase text-[var(--memphis-plum)]/75">
              Layanan Aktif
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[var(--memphis-plum)] tabular-nums">
              {activeTariffsCount}/{totalTariffsCount}
            </div>
          </div>

          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3 shadow-[3px_3px_0_0_var(--memphis-plum)]">
            <div className="font-mono text-[11px] font-bold uppercase text-[var(--memphis-plum)]/75">
              Teknisi · Log Audit
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[var(--memphis-plum)] tabular-nums">
              {activeTechsCount}/{totalTechsCount} · {auditEventsCount}
            </div>
          </div>
        </div>
      </section>

      {/* Domain Publik & Keamanan Embed (PUBLIC_BASE_URL) */}
      {onUpdateSettings && (
        <section className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 shadow-[6px_6px_0_0_var(--memphis-plum)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--memphis-plum)] pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]">
                <Globe className="h-5 w-5 text-[var(--memphis-plum)]" />
              </span>
              <div>
                <h3 className="font-mono text-base font-bold text-[var(--memphis-plum)]">
                  Domain Publik & Keamanan Embed Website
                </h3>
                <p className="text-xs text-[var(--memphis-plum)]/80">
                  Menjadi sumber utama semua link di Kanal & Integrasi, link lacak WA, serta izin iframe untuk form <code className="font-mono font-bold">/pesan</code>.
                </p>
              </div>
            </div>
          </div>

          {isPreviewBaseUrl && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border-[2.5px] border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-4 py-3 text-xs font-bold text-[var(--memphis-yellow)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--memphis-pink)]" />
              <span>
                Ini link preview developer, belum bisa dipakai pelanggan. Isi domain publik atau Shared App URL.
              </span>
            </div>
          )}

          <form onSubmit={handleSaveDomainSettings} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  PUBLIC_BASE_URL (Domain Publik / Shared App URL)
                </label>
                <input
                  type="url"
                  value={publicBaseUrlInput}
                  onChange={(e) => setPublicBaseUrlInput(e.target.value)}
                  placeholder="https://order.kitasiapbantu.id"
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)]"
                />
                <p className="mt-1 text-[11px] font-medium text-[var(--memphis-plum)]/75">
                  Tanpa garis miring di akhir. Contoh: <code className="font-mono">https://jasa.domainanda.com</code>
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Domain yang Boleh Embed Form (/pesan?embed=1)
                </label>
                <input
                  type="text"
                  value={embedAllowedInput}
                  onChange={(e) => setEmbedAllowedInput(e.target.value)}
                  placeholder="https://kitasiapbantu.id, https://www.kitasiapbantu.id"
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)]"
                />
                <p className="mt-1 text-[11px] font-medium text-[var(--memphis-plum)]/75">
                  Pisahkan dengan koma atau spasi. Halaman <code className="font-mono">/admin/*</code> selalu terkunci (<code className="font-mono">frame-ancestors &apos;none&apos;</code>).
                </p>
              </div>
            </div>

            {domainFeedback && (
              <div
                className={`rounded-xl border-2 px-3.5 py-2 text-xs font-bold ${
                  domainFeedback.tone === 'ok'
                    ? 'border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                    : 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                }`}
              >
                {domainFeedback.text}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingDomainSettings}
                className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] disabled:opacity-50"
              >
                {savingDomainSettings ? 'Menyimpan...' : 'Simpan Pengaturan Domain & Embed'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Ekspor & Cadangan Database (Moved cleanly from Sidebar into Settings) */}
      <section className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 shadow-[6px_6px_0_0_var(--memphis-plum)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--memphis-plum)] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]">
              <Database className="h-5 w-5 text-[var(--memphis-plum)]" />
            </span>
            <div>
              <h3 className="font-mono text-base font-bold text-[var(--memphis-plum)]">
                Ekspor & Cadangan Database
              </h3>
              <p className="text-xs text-[var(--memphis-plum)]/80">
                Unduh laporan spreadsheet, buat cadangan JSON lengkap, pulihkan data, atau bersihkan database.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Export CSV */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 p-4 shadow-[4px_4px_0_0_var(--memphis-plum)]">
            <div>
              <div className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                Export CSV (Excel / Spreadsheets)
              </div>
              <p className="memphis-body-measure mt-1 text-xs text-[var(--memphis-plum)]/85">
                Unduh seluruh daftar pesanan ({ordersCount} transaksi) beserta rincian tarif, status pembayaran, dan teknisi dalam format .csv siap buka di Excel.
              </p>
            </div>
            <button
              type="button"
              onClick={onExportCSV}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] hover:bg-[var(--memphis-yellow)] sm:w-auto sm:self-start"
            >
              <Download className="h-4 w-4" />
              <span>Unduh Export CSV</span>
            </button>
          </div>

          {/* Backup JSON */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/25 p-4 shadow-[4px_4px_0_0_var(--memphis-plum)]">
            <div>
              <div className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                Backup JSON Lengkap
              </div>
              <p className="memphis-body-measure mt-1 text-xs text-[var(--memphis-plum)]/85">
                Simpan salinan utuh database (Orders, Master Jasa & Tarif, serta daftar Teknisi) ke satu file .json untuk arsip keamanan berkala.
              </p>
            </div>
            <button
              type="button"
              onClick={onBackupJSON}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] sm:w-auto sm:self-start"
            >
              <FileJson className="h-4 w-4" />
              <span>Unduh Backup JSON</span>
            </button>
          </div>

          {/* Restore JSON */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 shadow-[4px_4px_0_0_var(--memphis-plum)]">
            <div>
              <div className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                Restore Database dari File JSON
              </div>
              <p className="memphis-body-measure mt-1 text-xs text-[var(--memphis-plum)]/85">
                Impor ulang file .json hasil backup sebelumnya untuk memulihkan data order, tarif jasa, dan daftar teknisi lapangan.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="memphis-interactive memphis-focus inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] sm:w-auto"
              >
                <Upload className="h-4 w-4" />
                <span>Pilih & Restore JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          {/* Reset Database */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border-[2.5px] border-[var(--memphis-pink)] bg-[var(--memphis-plum)] p-4 text-[var(--memphis-cream)] shadow-[4px_4px_0_0_var(--memphis-pink)]">
            <div>
              <div className="flex items-center gap-2 font-mono text-sm font-bold text-[var(--memphis-yellow)]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Reset Database ke Kondisi Awal</span>
              </div>
              <p className="memphis-body-measure mt-1 text-xs text-[var(--memphis-cream)]/90">
                Mengosongkan seluruh transaksi order dan daftar teknisi, serta mengembalikan Master Jasa & Tarif ke standar awal sistem.
              </p>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[var(--memphis-yellow)] bg-[var(--memphis-cream)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-pink)] sm:w-auto sm:self-start"
              >
                <RotateCcw className="h-4 w-4 text-[var(--memphis-pink)]" />
                <span>Reset ke Kosong</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetSampleData();
                    setConfirmReset(false);
                  }}
                  className="memphis-interactive memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-yellow)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
                >
                  Ya, Reset Sekarang
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-cream)] px-4 text-xs font-bold text-[var(--memphis-cream)] hover:bg-[var(--memphis-cream)]/15"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Cadangan Otomatis Harian Server */}
        {(onFetchServerBackups || onRunServerBackup || onDownloadServerBackup) && (
          <div className="mt-5 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/20 p-4 shadow-[4px_4px_0_0_var(--memphis-plum)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 font-mono text-sm font-bold text-[var(--memphis-plum)]">
                  <CalendarClock className="h-4 w-4" />
                  <span>Cadangan Otomatis Harian Server</span>
                </div>
                <p className="mt-1 text-xs text-[var(--memphis-plum)]/85">
                  Server membuat snapshot JSON harian otomatis di penyimpanan persisten
                  {serverDataDir ? ` (${serverDataDir})` : ''} dan menyimpan maksimal{' '}
                  {settings?.backupRetentionDays ?? 30} hari terakhir.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onRunServerBackup && (
                  <button
                    type="button"
                    onClick={handleRunServerBackup}
                    disabled={runningBackup}
                    className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-4 w-4 ${runningBackup ? 'animate-spin' : ''}`} />
                    <span>{runningBackup ? 'Menyimpan...' : 'Buat Snapshot Server'}</span>
                  </button>
                )}
                {onDownloadServerBackup && (
                  <button
                    type="button"
                    onClick={handleDownloadServerBackup}
                    disabled={downloadingBackup}
                    className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)] disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    <span>{downloadingBackup ? 'Mengunduh...' : 'Unduh Backup Server'}</span>
                  </button>
                )}
              </div>
            </div>

            {loadingBackups ? (
              <div className="mt-3 text-xs font-semibold text-[var(--memphis-plum)]/75">
                Memuat daftar snapshot server...
              </div>
            ) : serverBackups.length > 0 ? (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {serverBackups.slice(0, 6).map((b) => (
                  <div
                    key={b.fileName}
                    className="flex items-center justify-between gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono font-bold text-[var(--memphis-plum)]">
                        {b.fileName}
                      </div>
                      <div className="text-[11px] font-medium text-[var(--memphis-plum)]/75 tabular-nums">
                        {b.dateISO}
                      </div>
                    </div>
                    <span className="shrink-0 rounded border border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--memphis-plum)] tabular-nums">
                      {Math.max(1, Math.round(b.sizeBytes / 1024))} KB
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3 text-xs font-medium text-[var(--memphis-plum)]/75">
                Belum ada snapshot harian tersimpan di direktori server.
              </div>
            )}
          </div>
        )}
      </section>

      {/* Kebijakan Operasional, Booking & Retensi (12 Keputusan Pemilik) */}
      {onUpdateSettings && (
        <section className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 shadow-[6px_6px_0_0_var(--memphis-plum)]">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b-2 border-[var(--memphis-plum)] pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]">
                <CalendarClock className="h-5 w-5 text-[var(--memphis-plum)]" />
              </span>
              <div>
                <h3 className="font-mono text-base font-bold text-[var(--memphis-plum)]">
                  Kebijakan Operasional, Booking & Retensi (Keputusan Pemilik)
                </h3>
                <p className="text-xs text-[var(--memphis-plum)]/80">
                  Aturan jadwal booking publik, kapasitas teknisi, kebijakan batal/refund, format invoice, dan masa simpan data.
                </p>
              </div>
            </div>
            <span className="rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--memphis-plum)]">
              RBAC 6 Role · Refund Terkunci (Owner/Finance)
            </span>
          </div>

          <form onSubmit={handleSaveOperationalPolicies} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Batas Booking ke Depan (Hari)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={bookingMaxDaysInput}
                  onChange={(e) => setBookingMaxDaysInput(Number(e.target.value))}
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Maks Order / Teknisi / Hari (0 = Bebas)
                </label>
                <input
                  type="number"
                  min={0}
                  max={24}
                  value={maxOrdersPerTechInput}
                  onChange={(e) => setMaxOrdersPerTechInput(Number(e.target.value))}
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Format Nomor Invoice
                </label>
                <select
                  value={invoiceFormatInput}
                  onChange={(e) =>
                    setInvoiceFormatInput(e.target.value as InvoiceNumberFormat)
                  }
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)]"
                >
                  <option value="KSB-YYMMDD-XXX">KSB-YYMMDD-XXX (3 digit)</option>
                  <option value="KSB-YYYYMMDD-XXXX">KSB-YYYYMMDD-XXXX (4 digit)</option>
                </select>
              </div>

              <div className="flex items-end">
                <label className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 px-3 py-2 text-xs font-bold text-[var(--memphis-plum)]">
                  <input
                    type="checkbox"
                    checked={enforceSpecialtyInput}
                    onChange={(e) => setEnforceSpecialtyInput(e.target.checked)}
                    className="h-4 w-4 accent-[var(--memphis-plum)]"
                  />
                  <span>Filter Spesialisasi Teknisi Aktif</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/20 p-3">
                <div className="mb-2 text-xs font-bold text-[var(--memphis-plum)]">
                  Hari Tutup Operasional Rutin (WIB)
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { idx: 1, label: 'Senin' },
                    { idx: 2, label: 'Selasa' },
                    { idx: 3, label: 'Rabu' },
                    { idx: 4, label: 'Kamis' },
                    { idx: 5, label: 'Jumat' },
                    { idx: 6, label: 'Sabtu' },
                    { idx: 0, label: 'Minggu' },
                  ].map((d) => {
                    const checked = closedWeekdaysInput.includes(d.idx);
                    return (
                      <button
                        key={d.idx}
                        type="button"
                        onClick={() => toggleClosedWeekday(d.idx)}
                        className={`min-h-[36px] rounded-lg border-2 border-[var(--memphis-plum)] px-2.5 text-xs font-bold transition-colors ${
                          checked
                            ? 'bg-[var(--memphis-pink)] text-[var(--memphis-cream)]'
                            : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
                        }`}
                      >
                        {checked ? `Tutup: ${d.label}` : d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Tanggal Libur Khusus (YYYY-MM-DD, pisahkan koma)
                </label>
                <input
                  type="text"
                  value={holidayDatesInput}
                  onChange={(e) => setHolidayDatesInput(e.target.value)}
                  placeholder="Contoh: 2026-12-25, 2027-01-01"
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)]"
                />
                <p className="mt-1 text-[11px] text-[var(--memphis-plum)]/75">
                  Slot jam publik resmi tetap 08:00–16:00 WIB (istirahat 12:00).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Kebijakan Pembatalan Order DP
                </label>
                <select
                  value={dpPolicyInput}
                  onChange={(e) =>
                    setDpPolicyInput(e.target.value as DpCancellationPolicy)
                  }
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)]"
                >
                  <option value="refund_or_forfeit">Refund atau Catat DP Hangus (Forfeit)</option>
                  <option value="require_refund">Wajib Refund Penuh via Ledger</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Potongan Biaya Survei Refund Lunas (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  step={5000}
                  value={lunasSurveyDeductionInput}
                  onChange={(e) => setLunasSurveyDeductionInput(Number(e.target.value))}
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>

              <div className="flex items-end">
                <label className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 px-3 py-2 text-xs font-bold text-[var(--memphis-plum)]">
                  <input
                    type="checkbox"
                    checked={requireRefundRefInput}
                    onChange={(e) => setRequireRefundRefInput(e.target.checked)}
                    className="h-4 w-4 accent-[var(--memphis-plum)]"
                  />
                  <span>Wajib Bukti/Ref Transfer Refund</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Retensi Backup Harian (Hari)
                </label>
                <input
                  type="number"
                  min={7}
                  max={365}
                  value={backupRetentionInput}
                  onChange={(e) => setBackupRetentionInput(Number(e.target.value))}
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Retensi Pre-Restore Snapshot (Hari)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={preRestoreRetentionInput}
                  onChange={(e) => setPreRestoreRetentionInput(Number(e.target.value))}
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Retensi Aktif Audit Log (Hari)
                </label>
                <input
                  type="number"
                  min={90}
                  max={3650}
                  value={auditRetentionInput}
                  onChange={(e) => setAuditRetentionInput(Number(e.target.value))}
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
                  Retensi Foto & Dokumen (Hari)
                </label>
                <input
                  type="number"
                  min={30}
                  max={3650}
                  value={mediaRetentionInput}
                  onChange={(e) => setMediaRetentionInput(Number(e.target.value))}
                  className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] font-medium text-[var(--memphis-plum)]/75">
                Perubahan tersimpan permanen di tabel <code className="font-mono">app_settings</code> dan tercatat di jejak audit.
              </p>
              <button
                type="submit"
                disabled={savingOpsPolicy}
                className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] disabled:opacity-50"
              >
                {savingOpsPolicy ? 'Menyimpan...' : 'Simpan Kebijakan Operasional'}
              </button>
            </div>

            {opsPolicyFeedback && (
              <div
                className={`rounded-xl border-2 px-3.5 py-2 text-xs font-bold ${
                  opsPolicyFeedback.tone === 'ok'
                    ? 'border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                    : 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                }`}
              >
                {opsPolicyFeedback.text}
              </div>
            )}
          </form>
        </section>
      )}

      {/* Keamanan & Kunci Akses Admin */}
      <section className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 shadow-[6px_6px_0_0_var(--memphis-plum)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--memphis-plum)] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]">
              <KeyRound className="h-5 w-5 text-[var(--memphis-plum)]" />
            </span>
            <div>
              <h3 className="font-mono text-base font-bold text-[var(--memphis-plum)]">
                Keamanan & Kunci Akses Admin
              </h3>
              <p className="text-xs text-[var(--memphis-plum)]/80">
                Kelola passcode akses admin CRM serta kunci sesi perangkat saat selesai bertugas.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLockAdmin}
            className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)]"
          >
            <Lock className="h-4 w-4" />
            <span>Kunci / Keluar Sesi Admin</span>
          </button>
        </div>

        <p className="mb-3 text-xs font-medium text-[var(--memphis-plum)]/80">
          Hubungi pemilik sistem jika mengalami kendala atau passcode dikelola oleh konfigurasi server.
        </p>

        <form
          onSubmit={handlePasscodeSubmit}
          className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
              Passcode Saat Ini
            </label>
            <div className="relative flex items-center">
              <input
                type={showPasscodes ? 'text' : 'password'}
                required
                value={currentPasscode}
                onChange={(e) => setCurrentPasscode(e.target.value)}
                placeholder="Passcode lama"
                className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] pl-3 pr-11 font-mono text-xs font-bold text-[var(--memphis-plum)]"
              />
              <button
                type="button"
                onClick={() => setShowPasscodes((p) => !p)}
                className="memphis-focus absolute right-0.5 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--memphis-plum)]"
                aria-label={showPasscodes ? 'Sembunyikan passcode' : 'Lihat passcode'}
              >
                {showPasscodes ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
              Passcode Baru (min. 8 karakter)
            </label>
            <input
              type={showPasscodes ? 'text' : 'password'}
              required
              value={newPasscode}
              onChange={(e) => setNewPasscode(e.target.value)}
              placeholder="Passcode baru"
              className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]">
              Ulangi Passcode Baru
            </label>
            <input
              type={showPasscodes ? 'text' : 'password'}
              required
              value={confirmNewPasscode}
              onChange={(e) => setConfirmNewPasscode(e.target.value)}
              placeholder="Ketik ulang passcode baru"
              className="memphis-focus h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-bold text-[var(--memphis-plum)]"
            />
          </div>
          <button
            type="submit"
            disabled={updatingPasscode}
            className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] disabled:opacity-50"
          >
            {updatingPasscode ? 'Menyimpan...' : 'Perbarui Passcode'}
          </button>
          {passcodeFeedback && (
            <div
              className={`sm:col-span-2 lg:col-span-4 rounded-xl border-2 px-3.5 py-2 text-xs font-bold ${
                passcodeFeedback.tone === 'ok'
                  ? 'border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                  : 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
              }`}
            >
              {passcodeFeedback.text}
            </div>
          )}
        </form>
      </section>

      {/* System Governance Shortcuts */}
      <section className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 shadow-[6px_6px_0_0_var(--memphis-plum)]">
        <div className="mb-3 flex items-center gap-2 font-mono text-sm font-bold text-[var(--memphis-plum)]">
          <ShieldCheck className="h-5 w-5" />
          <span>Integrasi & Tata Kelola Sistem</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigateTab('channels')}
            className="memphis-interactive memphis-focus flex min-h-[56px] items-center justify-between gap-3 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 px-4 py-3 text-left shadow-[3px_3px_0_0_var(--memphis-plum)]"
          >
            <div>
              <div className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
                Kanal & Webhook API
              </div>
              <div className="text-[11px] text-[var(--memphis-plum)]/80">
                Bio Link (/layanan), Form Order (/pesan) & UTM
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--memphis-plum)]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('sheets')}
            className="memphis-interactive memphis-focus flex min-h-[56px] items-center justify-between gap-3 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/30 px-4 py-3 text-left shadow-[3px_3px_0_0_var(--memphis-plum)]"
          >
            <div>
              <div className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
                Google Sheets Sync
              </div>
              <div className="text-[11px] text-[var(--memphis-plum)]/80">
                Sinkronisasi dua arah Google Drive
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--memphis-plum)]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('audit')}
            className="memphis-interactive memphis-focus flex min-h-[56px] items-center justify-between gap-3 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 py-3 text-left shadow-[3px_3px_0_0_var(--memphis-plum)]"
          >
            <div>
              <div className="font-mono text-xs font-bold text-[var(--memphis-plum)]">
                Audit Database (ADIS)
              </div>
              <div className="text-[11px] text-[var(--memphis-plum)]/80">
                Quality gates & jejak audit sistem
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[var(--memphis-plum)]" />
          </button>
        </div>
      </section>
    </div>
  );
}
