import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Database,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  acknowledgeSentinelAlert,
  approveSentinelIncident,
  closeSentinelIncident,
  fetchSentinelDashboard,
  markSentinelNotificationRead,
  processSentinelRetryQueue,
  rejectSentinelIncident,
  requeueSentinelDlqJob,
  runSentinelRecoverySimulation,
  SentinelDashboardSnapshotView,
  SentinelIncidentView,
  SentinelSeverity,
  toggleSentinelKillSwitch,
} from '../lib/sentinelClient';

interface SentinelViewProps {
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}

type SentinelSubTab = 'incidents' | 'alerts' | 'notifications' | 'reliability';

function formatTs(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function severityBadgeClass(sev: SentinelSeverity): string {
  switch (sev) {
    case 'CRITICAL':
      return 'bg-[var(--memphis-pink)] text-[var(--memphis-cream)]';
    case 'HIGH':
      return 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]';
    case 'MEDIUM':
      return 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]';
    case 'LOW':
    default:
      return 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)]';
  }
}

export function SentinelView({ onToast }: SentinelViewProps) {
  const [snapshot, setSnapshot] = useState<SentinelDashboardSnapshotView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<SentinelSubTab>('incidents');
  const [severityFilter, setSeverityFilter] = useState<SentinelSeverity | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIONABLE' | 'RESOLVED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('incident');
  });
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [drillBanner, setDrillBanner] = useState<{ ok: boolean; detail: string } | null>(null);

  const loadSnapshot = useCallback(async () => {
    setError(null);
    try {
      const res = await fetchSentinelDashboard();
      setSnapshot(res.snapshot);
      if (!selectedIncidentId && res.snapshot.incidents.length > 0) {
        setSelectedIncidentId(res.snapshot.incidents[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data KSB Sentinel.');
    } finally {
      setLoading(false);
    }
  }, [selectedIncidentId]);

  useEffect(() => {
    void loadSnapshot();
    const timer = window.setInterval(() => {
      void loadSnapshot();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [loadSnapshot]);

  const filteredIncidents = useMemo(() => {
    if (!snapshot) return [];
    const q = searchQuery.trim().toLowerCase();
    return snapshot.incidents.filter((inc) => {
      if (severityFilter !== 'ALL' && inc.severity !== severityFilter) return false;
      if (statusFilter === 'ACTIONABLE') {
        if (inc.status === 'CLOSED' || inc.status === 'VERIFIED_RESOLVED') return false;
      } else if (statusFilter === 'RESOLVED') {
        if (inc.status !== 'CLOSED' && inc.status !== 'VERIFIED_RESOLVED') return false;
      }
      if (!q) return true;
      return `${inc.id} ${inc.affectedModule} ${inc.errorDescription} ${inc.rootCause} ${inc.status}`
        .toLowerCase()
        .includes(q);
    });
  }, [snapshot, severityFilter, statusFilter, searchQuery]);

  const selectedIncident: SentinelIncidentView | null = useMemo(() => {
    if (!snapshot) return null;
    if (selectedIncidentId) {
      const exact = snapshot.incidents.find((i) => i.id === selectedIncidentId);
      if (exact) return exact;
    }
    return filteredIncidents[0] ?? snapshot.incidents[0] ?? null;
  }, [snapshot, selectedIncidentId, filteredIncidents]);

  const runBusy = async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    try {
      await fn();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Operasi Sentinel gagal.', 'err');
    } finally {
      setBusyAction(null);
    }
  };

  if (loading && !snapshot) {
    return (
      <div className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-6 text-sm font-semibold text-[var(--memphis-plum)]">
        Memuat telemetri & audit keamanan KSB Sentinel...
      </div>
    );
  }

  if (error && !snapshot) {
    return (
      <div
        className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-6 text-[var(--memphis-plum)]"
        style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--memphis-pink)]">
          <ShieldAlert className="h-5 w-5" />
          <span>Gagal Memuat KSB Sentinel</span>
        </div>
        <p className="mt-2 text-xs text-[var(--memphis-plum)]/85">{error}</p>
        <button
          type="button"
          onClick={() => void loadSnapshot()}
          className="memphis-interactive memphis-focus mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Coba Lagi</span>
        </button>
      </div>
    );
  }

  if (!snapshot) return null;

  const { metrics } = snapshot;

  return (
    <div className="space-y-5">
      {/* Control Banner */}
      <section
        className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-5"
        style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--memphis-plum)]">
                <ShieldCheck className="h-4 w-4" />
                <span>KSB SENTINEL CORE</span>
              </span>
              {snapshot.killSwitchActive && (
                <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-pink)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--memphis-cream)]">
                  KILL SWITCH AKTIF — AUTO-REMEDIATION DIHENTIKAN
                </span>
              )}
              {snapshot.strictLockdownActive && (
                <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--memphis-yellow)]">
                  STRICT LOCKDOWN
                </span>
              )}
              {snapshot.safeFallbackModeActive && (
                <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--memphis-plum)]">
                  SAFE FALLBACK MODE
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-[var(--memphis-plum)]/80">
              Pemantauan insiden real-time, deteksi ancaman keamanan, analisis akar masalah (AI budget{' '}
              <span className="font-mono font-bold tabular-nums">
                {snapshot.aiBudget.hourlyCalls}/{snapshot.aiBudget.hourlyLimit}
              </span>{' '}
              jam ini · Key AI:{' '}
              <span className="font-mono font-bold">
                {snapshot.aiBudget.geminiKeyConfigured ? 'Tersedia' : 'Mode Rule Forensik'}
              </span>
              ), dan kontrol rollback aman.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null || snapshot.killSwitchEnvForced}
              onClick={() =>
                void runBusy('kill_switch', async () => {
                  const res = await toggleSentinelKillSwitch(
                    !snapshot.killSwitchActive,
                    !snapshot.killSwitchActive
                      ? 'Admin mengaktifkan emergency stop auto-remediation'
                      : 'Admin mengaktifkan kembali auto-remediation aman'
                  );
                  setSnapshot(res.snapshot);
                  onToast(
                    res.killSwitchActive
                      ? 'Kill switch diaktifkan: seluruh auto-remediation dihentikan.'
                      : 'Kill switch dinonaktifkan: auto-remediation aman diizinkan kembali.'
                  );
                })
              }
              className={`memphis-interactive memphis-focus inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border-[2.5px] border-[var(--memphis-plum)] px-3.5 text-xs font-bold ${
                snapshot.killSwitchActive
                  ? 'bg-[var(--memphis-pink)] text-[var(--memphis-cream)]'
                  : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
              }`}
              style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {snapshot.killSwitchEnvForced
                  ? 'Kill Switch (Env Terkunci)'
                  : snapshot.killSwitchActive
                    ? 'Matikan Kill Switch'
                    : 'Aktifkan Kill Switch'}
              </span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                void runBusy('drill', async () => {
                  const res = await runSentinelRecoverySimulation();
                  setSnapshot(res.snapshot);
                  setDrillBanner({ ok: res.drill.ok, detail: res.drill.detail });
                  onToast(
                    res.drill.ok
                      ? `Simulasi restore sukses (${res.drill.durationMs}ms).`
                      : 'Simulasi restore mendeteksi kendala.',
                    res.drill.ok ? 'ok' : 'err'
                  );
                })
              }
              className="memphis-interactive memphis-focus inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
              style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
            >
              <Database className="h-4 w-4 shrink-0" />
              <span>Simulasi Recovery</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void loadSnapshot()}
              aria-label="Muat ulang data Sentinel"
              className="memphis-interactive memphis-focus inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
              style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
            >
              <RefreshCw className={`h-4 w-4 shrink-0 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {drillBanner && (
          <div
            className={`mt-3 rounded-xl border-2 border-[var(--memphis-plum)] px-3.5 py-2.5 text-xs font-semibold ${
              drillBanner.ok ? 'bg-[var(--memphis-mint)]/50' : 'bg-[var(--memphis-pink)]/20'
            }`}
          >
            <span className="font-bold">Hasil Simulasi Pemulihan Terisolasi: </span>
            {drillBanner.detail}
          </div>
        )}
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          {
            label: 'Insiden Aktif',
            val: metrics.openIncidentsCount,
            sub: `4xx: ${metrics.error4xxCount} · 5xx: ${metrics.error5xxCount}`,
            bg: 'bg-[var(--memphis-cream)]',
          },
          {
            label: 'Menunggu Persetujuan',
            val: metrics.pendingApprovalCount,
            sub: 'Wajib otorisasi admin',
            bg:
              metrics.pendingApprovalCount > 0
                ? 'bg-[var(--memphis-yellow)]'
                : 'bg-[var(--memphis-cream)]',
          },
          {
            label: 'Peringatan Keamanan',
            val: metrics.unacknowledgedAlertsCount,
            sub: `Total alert: ${metrics.securityAlertsCount}`,
            bg:
              metrics.unacknowledgedAlertsCount > 0
                ? 'bg-[var(--memphis-pink)]/20'
                : 'bg-[var(--memphis-cream)]',
          },
          {
            label: 'Gagal / Rollback',
            val: metrics.failedRemediationCount,
            sub: `Auth fail: ${metrics.authFailureCount}`,
            bg: 'bg-[var(--memphis-cream)]',
          },
          {
            label: 'Retry / DLQ',
            val: metrics.deadLetterCount,
            sub: `Pending retry: ${metrics.retryQueuePending}`,
            bg: 'bg-[var(--memphis-mint)]/35',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className={`rounded-2xl border-[2.5px] border-[var(--memphis-plum)] ${kpi.bg} p-3.5`}
            style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
          >
            <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--memphis-plum)]/75">
              {kpi.label}
            </div>
            <div
              className="mt-1 text-2xl font-bold tabular-nums text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {kpi.val}
            </div>
            <div className="mt-1 truncate text-[11px] font-medium tabular-nums text-[var(--memphis-plum)]/75">
              {kpi.sub}
            </div>
          </div>
        ))}
      </section>

      {/* Navigation Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'incidents', label: `Insiden (${snapshot.incidents.length})`, icon: Activity },
            { id: 'alerts', label: `Peringatan Keamanan (${snapshot.securityAlerts.length})`, icon: ShieldAlert },
            { id: 'notifications', label: `Notifikasi (${snapshot.notifications.length})`, icon: Bell },
            { id: 'reliability', label: 'Reliabilitas, Antrean & Audit', icon: Database },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`memphis-interactive memphis-focus inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl border-[2.5px] border-[var(--memphis-plum)] px-3.5 text-xs font-bold ${
                active
                  ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                  : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: INCIDENTS & APPROVAL WORKFLOW */}
      {subTab === 'incidents' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div
            className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 xl:col-span-5"
            style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
          >
            <div className="space-y-2.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari ID insiden, modul, akar masalah..."
                className="h-10 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-white px-3 text-xs font-medium text-[var(--memphis-plum)] focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={`rounded-lg border-2 border-[var(--memphis-plum)] px-2.5 py-1 text-[11px] font-bold ${
                      severityFilter === sev
                        ? 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                        : 'bg-white text-[var(--memphis-plum)]'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIONABLE' | 'RESOLVED')}
                  aria-label="Filter status insiden"
                  className="ml-auto rounded-lg border-2 border-[var(--memphis-plum)] bg-white px-2 py-1 text-[11px] font-bold text-[var(--memphis-plum)]"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="ACTIONABLE">Perlu Tinjauan / Aktif</option>
                  <option value="RESOLVED">Selesai / Ditutup</option>
                </select>
              </div>
            </div>

            <div className="mt-3 max-h-[520px] space-y-2 overflow-y-auto pr-1">
              {filteredIncidents.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-[var(--memphis-plum)]/35 p-6 text-center text-xs font-medium text-[var(--memphis-plum)]/70">
                  Tidak ada insiden yang sesuai filter saat ini.
                </div>
              ) : (
                filteredIncidents.map((inc) => {
                  const selected = selectedIncident?.id === inc.id;
                  return (
                    <button
                      key={inc.id}
                      type="button"
                      onClick={() => setSelectedIncidentId(inc.id)}
                      className={`w-full rounded-xl border-2 border-[var(--memphis-plum)] p-3 text-left transition ${
                        selected
                          ? 'bg-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                          : 'bg-white hover:bg-[var(--memphis-mint)]/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold">{inc.id}</span>
                        <span
                          className={`rounded border border-[var(--memphis-plum)] px-1.5 py-0.5 text-[10px] font-bold ${severityBadgeClass(
                            inc.severity
                          )}`}
                        >
                          {inc.severity}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-xs font-bold text-[var(--memphis-plum)]">
                        {inc.affectedModule}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-[11px] text-[var(--memphis-plum)]/80">
                        {inc.errorDescription}
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-bold tabular-nums text-[var(--memphis-plum)]/75">
                        <span>{inc.status}</span>
                        <span>{inc.occurrenceCount}x · {formatTs(inc.lastSeenAt)}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div
            className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-5 xl:col-span-7"
            style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
          >
            {!selectedIncident ? (
              <div className="py-12 text-center text-xs font-semibold text-[var(--memphis-plum)]/70">
                Pilih insiden di sebelah kiri untuk melihat detail lengkap, diagnosis AI, dan kontrol persetujuan.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-[var(--memphis-plum)]/20 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold">{selectedIncident.id}</span>
                      <span
                        className={`rounded border-2 border-[var(--memphis-plum)] px-2 py-0.5 text-[11px] font-bold ${severityBadgeClass(
                          selectedIncident.severity
                        )}`}
                      >
                        {selectedIncident.severity}
                      </span>
                      <span className="rounded border-2 border-[var(--memphis-plum)] bg-white px-2 py-0.5 font-mono text-[11px] font-bold">
                        {selectedIncident.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--memphis-plum)]/80 tabular-nums">
                      Waktu: {formatTs(selectedIncident.createdAt)} · Terakhir dilihat:{' '}
                      {formatTs(selectedIncident.lastSeenAt)} · Kejadian: {selectedIncident.occurrenceCount}x
                    </p>
                  </div>
                </div>

                {/* 12 Required Incident Record Fields */}
                <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border-2 border-[var(--memphis-plum)]/25 bg-white p-3">
                    <dt className="font-bold uppercase text-[10px] text-[var(--memphis-plum)]/70">Modul Terdampak & Layer</dt>
                    <dd className="mt-1 font-mono font-semibold">{selectedIncident.affectedModule} ({selectedIncident.sourceLayer})</dd>
                  </div>
                  <div className="rounded-xl border-2 border-[var(--memphis-plum)]/25 bg-white p-3">
                    <dt className="font-bold uppercase text-[10px] text-[var(--memphis-plum)]/70">Request / Error Code</dt>
                    <dd className="mt-1 font-mono font-semibold">
                      {selectedIncident.errorCode ?? '-'} · reqId: {selectedIncident.requestId ?? '-'}
                    </dd>
                  </div>
                  <div className="rounded-xl border-2 border-[var(--memphis-plum)]/25 bg-white p-3 sm:col-span-2">
                    <dt className="font-bold uppercase text-[10px] text-[var(--memphis-plum)]/70">Deskripsi Error (Ter-sanitasi)</dt>
                    <dd className="mt-1 font-medium">{selectedIncident.errorDescription}</dd>
                  </div>
                  <div className="rounded-xl border-2 border-[var(--memphis-plum)]/25 bg-white p-3 sm:col-span-2">
                    <dt className="font-bold uppercase text-[10px] text-[var(--memphis-plum)]/70">Akar Masalah (RCA)</dt>
                    <dd className="mt-1 font-medium">{selectedIncident.rootCause}</dd>
                  </div>
                  <div className="rounded-xl border-2 border-[var(--memphis-plum)]/25 bg-white p-3 sm:col-span-2">
                    <dt className="font-bold uppercase text-[10px] text-[var(--memphis-plum)]/70">Dampak Bisnis / Operasional</dt>
                    <dd className="mt-1 font-medium">{selectedIncident.businessImpact}</dd>
                  </div>
                  <div className="rounded-xl border-2 border-[var(--memphis-plum)]/25 bg-white p-3 sm:col-span-2">
                    <dt className="font-bold uppercase text-[10px] text-[var(--memphis-plum)]/70">
                      Diagnosis AI ({selectedIncident.aiDiagnosis.engine} · {selectedIncident.aiDiagnosis.aiStatus})
                    </dt>
                    <dd className="mt-1 space-y-1">
                      <div>
                        Confidence: <span className="font-mono font-bold">{selectedIncident.aiDiagnosis.confidence}</span> · Rekomendasi:{' '}
                        <span className="font-mono font-bold">{selectedIncident.aiDiagnosis.recommendedAction}</span>
                      </div>
                      <p className="text-[11px] text-[var(--memphis-plum)]/85">
                        {selectedIncident.aiDiagnosis.reasoningSummary}
                      </p>
                    </dd>
                  </div>
                  <div className="rounded-xl border-2 border-[var(--memphis-plum)]/25 bg-white p-3 sm:col-span-2">
                    <dt className="font-bold uppercase text-[10px] text-[var(--memphis-plum)]/70">Tindakan yang Diambil</dt>
                    <dd className="mt-1 font-semibold">{selectedIncident.actionTaken}</dd>
                  </div>
                  <div className="rounded-xl border-2 border-[var(--memphis-plum)]/25 bg-white p-3">
                    <dt className="font-bold uppercase text-[10px] text-[var(--memphis-plum)]/70">Hasil Verifikasi & Rollback</dt>
                    <dd className="mt-1 font-mono font-semibold">
                      Verifikasi: {selectedIncident.verificationResult} · Rollback: {selectedIncident.rollbackStatus}
                    </dd>
                  </div>
                  <div className="rounded-xl border-2 border-[var(--memphis-plum)]/25 bg-white p-3">
                    <dt className="font-bold uppercase text-[10px] text-[var(--memphis-plum)]/70">Tindakan Manusia & Persetujuan</dt>
                    <dd className="mt-1 font-semibold">
                      {selectedIncident.adminActionRequired ? 'YA — Perlu Tinjauan Admin' : 'Tidak diperlukan'}
                      {selectedIncident.approvedBy ? ` · Oleh ${selectedIncident.approvedBy}` : ''}
                    </dd>
                  </div>
                </dl>

                {/* Admin Decision Controls */}
                <div className="flex flex-wrap items-center gap-2 border-t-2 border-[var(--memphis-plum)]/20 pt-3">
                  {selectedIncident.status === 'AWAITING_APPROVAL' && (
                    <>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void runBusy('approve', async () => {
                            const res = await approveSentinelIncident(selectedIncident.id);
                            setSnapshot(res.snapshot);
                            onToast(`Tindakan pada ${selectedIncident.id} disetujui & dieksekusi.`);
                          })
                        }
                        className="memphis-interactive memphis-focus inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-3.5 text-xs font-bold"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Setujui & Jalankan</span>
                      </button>

                      <input
                        type="text"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Alasan penolakan (opsional)"
                        className="h-[40px] rounded-xl border-2 border-[var(--memphis-plum)] bg-white px-3 text-xs"
                      />

                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void runBusy('reject', async () => {
                            const res = await rejectSentinelIncident(selectedIncident.id, rejectReason);
                            setSnapshot(res.snapshot);
                            setRejectReason('');
                            onToast(`Tindakan pada ${selectedIncident.id} ditolak & dieskalasikan.`);
                          })
                        }
                        className="memphis-interactive memphis-focus inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-pink)] px-3.5 text-xs font-bold text-[var(--memphis-cream)]"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Tolak</span>
                      </button>
                    </>
                  )}

                  {selectedIncident.status !== 'CLOSED' && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        void runBusy('close', async () => {
                          const res = await closeSentinelIncident(
                            selectedIncident.id,
                            'Ditutup melalui panel admin KSB Sentinel'
                          );
                          setSnapshot(res.snapshot);
                          onToast(`Insiden ${selectedIncident.id} ditutup.`);
                        })
                      }
                      className="memphis-interactive memphis-focus ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-white px-3.5 text-xs font-bold"
                    >
                      <span>Tutup Insiden</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SECURITY ALERTS */}
      {subTab === 'alerts' && (
        <div
          className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-5"
          style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
        >
          <div className="space-y-2.5">
            {snapshot.securityAlerts.length === 0 ? (
              <div className="py-10 text-center text-xs font-semibold text-[var(--memphis-plum)]/70">
                Belum ada peringatan keamanan yang tercatat.
              </div>
            ) : (
              snapshot.securityAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-col gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold">{alert.id}</span>
                      <span
                        className={`rounded border border-[var(--memphis-plum)] px-1.5 py-0.5 text-[10px] font-bold ${severityBadgeClass(
                          alert.severity
                        )}`}
                      >
                        {alert.severity}
                      </span>
                      <span className="rounded border border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-1.5 py-0.5 font-mono text-[10px] font-bold">
                        {alert.category}
                      </span>
                      {alert.blocked && (
                        <span className="rounded bg-[var(--memphis-plum)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--memphis-mint)]">
                          DIBLOKIR
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[var(--memphis-plum)]">{alert.summary}</p>
                    <p className="font-mono text-[11px] text-[var(--memphis-plum)]/75 tabular-nums">
                      {formatTs(alert.createdAt)} · IP: {alert.actorIp ?? '-'} · Aktor:{' '}
                      {alert.actorUsername ?? '-'} · Path: {alert.path ?? '-'}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {alert.acknowledged ? (
                      <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-2.5 py-1 text-[11px] font-bold">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Ditinjau
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void runBusy(`ack-${alert.id}`, async () => {
                            const res = await acknowledgeSentinelAlert(alert.id);
                            setSnapshot(res.snapshot);
                            onToast(`Alert ${alert.id} ditandai sudah ditinjau.`);
                          })
                        }
                        className="memphis-interactive memphis-focus min-h-[36px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3 text-xs font-bold"
                      >
                        Tandai Ditinjau
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: NOTIFICATIONS */}
      {subTab === 'notifications' && (
        <div
          className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 sm:p-5"
          style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
        >
          <div className="space-y-3">
            {snapshot.notifications.length === 0 ? (
              <div className="py-10 text-center text-xs font-semibold text-[var(--memphis-plum)]/70">
                Belum ada notifikasi insiden untuk administrator.
              </div>
            ) : (
              snapshot.notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border-2 border-[var(--memphis-plum)] p-3.5 ${
                    n.readAt ? 'bg-white/85' : 'bg-[var(--memphis-yellow)]/35'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border border-[var(--memphis-plum)] px-1.5 py-0.5 text-[10px] font-bold ${severityBadgeClass(
                          n.severity
                        )}`}
                      >
                        {n.severity}
                      </span>
                      <span className="font-mono text-xs font-bold">{n.title}</span>
                      <span className="rounded border border-[var(--memphis-plum)] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold">
                        {n.channel} · {n.deliveryStatus}
                      </span>
                    </div>
                    {!n.readAt && (
                      <button
                        type="button"
                        onClick={() =>
                          void runBusy(`read-${n.id}`, async () => {
                            const res = await markSentinelNotificationRead(n.id);
                            setSnapshot(res.snapshot);
                          })
                        }
                        className="rounded-lg border-2 border-[var(--memphis-plum)] bg-white px-2.5 py-1 text-[11px] font-bold"
                      >
                        Tandai Dibaca
                      </button>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                    <div><span className="font-bold">Modul:</span> {n.affectedModule}</div>
                    <div><span className="font-bold">Status Resolusi:</span> {n.resolutionStatus}</div>
                    <div className="sm:col-span-2"><span className="font-bold">Dampak:</span> {n.operationalImpact}</div>
                    <div className="sm:col-span-2"><span className="font-bold">Tindakan AI:</span> {n.aiActionSummary}</div>
                  </div>
                  <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[var(--memphis-plum)]/75">
                    <span>{formatTs(n.createdAt)}</span>
                    {n.incidentId && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedIncidentId(n.incidentId);
                          setSubTab('incidents');
                        }}
                        className="font-bold underline"
                      >
                        Buka {n.incidentId}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: RELIABILITY, CIRCUIT BREAKERS, QUEUES & AUDIT */}
      {subTab === 'reliability' && (
        <div className="space-y-4">
          {/* Circuit Breakers & Error Frequency */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div
              className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4"
              style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
            >
              <h3 className="text-xs font-bold uppercase tracking-wide">Circuit Breakers</h3>
              <div className="mt-3 space-y-2">
                {snapshot.circuitBreakers.map((cb) => (
                  <div
                    key={cb.name}
                    className="flex items-center justify-between rounded-xl border-2 border-[var(--memphis-plum)] bg-white px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-mono font-bold">{cb.name}</div>
                      <div className="text-[11px] text-[var(--memphis-plum)]/75">
                        Gagal berturut-turut: {cb.consecutiveFailures}/{cb.failureThreshold}
                      </div>
                    </div>
                    <span
                      className={`rounded-lg border-2 border-[var(--memphis-plum)] px-2 py-0.5 font-mono text-[11px] font-bold ${
                        cb.state === 'OPEN'
                          ? 'bg-[var(--memphis-pink)] text-[var(--memphis-cream)]'
                          : cb.state === 'HALF_OPEN'
                            ? 'bg-[var(--memphis-yellow)]'
                            : 'bg-[var(--memphis-mint)]'
                      }`}
                    >
                      {cb.state}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4"
              style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
            >
              <h3 className="text-xs font-bold uppercase tracking-wide">Frekuensi Error per Modul</h3>
              <div className="mt-3 space-y-2">
                {metrics.errorFrequencyByModule.length === 0 ? (
                  <div className="rounded-xl border-2 border-dashed border-[var(--memphis-plum)]/30 p-4 text-center text-xs text-[var(--memphis-plum)]/70">
                    Belum ada error per modul tercatat.
                  </div>
                ) : (
                  metrics.errorFrequencyByModule.map((item) => (
                    <div
                      key={item.module}
                      className="flex items-center justify-between rounded-xl border-2 border-[var(--memphis-plum)] bg-white px-3 py-2 text-xs"
                    >
                      <span className="truncate font-mono font-semibold">{item.module}</span>
                      <span className="rounded border border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2 py-0.5 font-mono font-bold tabular-nums">
                        {item.count}x
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Retry & Dead-Letter Queue */}
          <div
            className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4"
            style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide">
                Antrean Retry ({snapshot.retryQueue.length}) & Dead-Letter Queue ({snapshot.deadLetterQueue.length})
              </h3>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  void runBusy('retry', async () => {
                    const res = await processSentinelRetryQueue();
                    setSnapshot(res.snapshot);
                    onToast(
                      `Retry diproses: ${res.result.processed} (sukses ${res.result.completed}, DLQ ${res.result.movedToDlq}).`
                    );
                  })
                }
                className="memphis-interactive memphis-focus inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3 text-xs font-bold"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Proses Antrean Retry</span>
              </button>
            </div>

            {snapshot.deadLetterQueue.length > 0 && (
              <div className="mt-3 space-y-2">
                {snapshot.deadLetterQueue.map((dlq) => (
                  <div
                    key={dlq.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-white p-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold">{dlq.id}</span> · {dlq.jobType} ({dlq.attempts}x gagal)
                      <div className="text-[11px] text-[var(--memphis-pink)]">{dlq.finalError}</div>
                    </div>
                    {!dlq.requeuedAt && (
                      <button
                        type="button"
                        onClick={() =>
                          void runBusy(`dlq-${dlq.id}`, async () => {
                            const res = await requeueSentinelDlqJob(dlq.id);
                            setSnapshot(res.snapshot);
                            onToast(`Job DLQ ${dlq.id} dijadwalkan ulang.`);
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-2.5 py-1 font-bold"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Requeue</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Immutable Audit Trail */}
          <div
            className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4"
            style={{ boxShadow: 'var(--memphis-shadow-sm)' }}
          >
            <h3 className="text-xs font-bold uppercase tracking-wide">
              Audit Trail Append-Only KSB Sentinel ({snapshot.auditTrail.length})
            </h3>
            <div className="mt-3 max-h-[320px] overflow-y-auto rounded-xl border-2 border-[var(--memphis-plum)] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/35 text-[11px] font-bold">
                  <tr>
                    <th className="px-3 py-2">Waktu</th>
                    <th className="px-3 py-2">Event</th>
                    <th className="px-3 py-2">Aktor</th>
                    <th className="px-3 py-2">Target</th>
                    <th className="px-3 py-2">Ringkasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--memphis-plum)]/15">
                  {snapshot.auditTrail.map((entry) => (
                    <tr key={entry.id}>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] tabular-nums">
                        {formatTs(entry.eventAt)}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] font-bold">{entry.eventType}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">{entry.actor}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">{entry.targetId}</td>
                      <td className="px-3 py-2 text-[11px]">{entry.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
