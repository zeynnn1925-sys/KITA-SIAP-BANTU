import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Database, RefreshCw, ShieldAlert } from 'lucide-react';
import { AdisAuditReport, AdisBiReport, AuditEventRecord } from '../types';
import { formatRupiah } from '../utils/format';

interface AdisAuditViewProps {
  adisReport: AdisAuditReport | null;
  auditEvents: AuditEventRecord[];
  storageMode: 'sqlite' | 'local';
  onRefresh: () => void;
}

export function AdisAuditView({
  adisReport,
  auditEvents,
  storageMode,
  onRefresh,
}: AdisAuditViewProps) {
  const [biReport, setBiReport] = useState<AdisBiReport | null>(null);
  const [biDeniedNotice, setBiDeniedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (storageMode !== 'sqlite') {
      setBiReport(null);
      setBiDeniedNotice(null);
      return;
    }
    let cancelled = false;
    fetch('/api/admin/adis/bi-report', { credentials: 'same-origin' })
      .then(async (res) => {
        if (res.status === 403 || res.status === 401) {
          if (!cancelled) {
            setBiReport(null);
            setBiDeniedNotice('Ringkasan laba bersih & kas rinci hanya tersedia untuk role Owner dan Finance.');
          }
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; report?: AdisBiReport };
        if (!cancelled && data.ok && data.report) {
          setBiReport(data.report);
          setBiDeniedNotice(null);
        }
      })
      .catch(() => {
        // Ignore transient offline preview error
      });
    return () => {
      cancelled = true;
    };
  }, [storageMode, adisReport?.generatedAtUtc]);

  if (!adisReport) {
    return (
      <div
        className="memphis-pattern-dots rounded-[20px] border-[3px] border-[var(--memphis-plum)] p-8 text-center"
        style={{ boxShadow: 'var(--memphis-shadow-md)' }}
      >
        <div className="mx-auto max-w-md rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-6">
          <Database className="mx-auto h-7 w-7 text-[var(--memphis-plum)]" />
          <p
            className="mt-2 text-base font-bold text-[var(--memphis-plum)]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            Laporan Audit ADIS Belum Tersedia
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--memphis-plum)]/80">
            {storageMode === 'local'
              ? 'Aplikasi berjalan pada mode fallback localStorage tanpa koneksi server SQLite.'
              : 'Memuat hasil validasi database SQLite...'}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            className="memphis-interactive memphis-focus mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)]"
            style={{
              fontFamily: 'var(--memphis-font-display)',
              boxShadow: '3px 3px 0 0 var(--memphis-plum)',
            }}
          >
            <RefreshCw className="h-4 w-4" />
            <span>Jalankan Audit Ulang</span>
          </button>
        </div>
      </div>
    );
  }

  const passedCount = adisReport.checks.filter((c) => c.status === 'PASS').length;

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <section
        className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5"
        style={{ boxShadow: 'var(--memphis-shadow-md)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-[2.5px] border-[var(--memphis-plum)] pb-4">
          <div>
            <h2
              className="text-[20px] font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {adisReport.engine}
            </h2>
            <p className="mt-1 text-xs font-medium text-[var(--memphis-plum)]/80">
              Mata uang: {adisReport.currency} · Basis: {adisReport.accountingBasis}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="rounded-md border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-2.5 py-1 text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {passedCount}/{adisReport.checks.length} Gates Lolos
            </span>
            <button
              type="button"
              onClick={onRefresh}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 text-xs font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                boxShadow: '2px 2px 0 0 var(--memphis-plum)',
              }}
            >
              <RefreshCw className="h-4 w-4" />
              <span>Validasi Ulang</span>
            </button>
          </div>
        </div>

        {/* Real Table Row Counts & Reconciliation */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3">
            <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/75">
              Jasa · Teknisi
            </div>
            <div
              className="mt-0.5 text-lg font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {adisReport.tableCounts.serviceCategories} · {adisReport.tableCounts.technicians}
            </div>
          </div>
          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/45 p-3">
            <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/80">
              Pelanggan · Order
            </div>
            <div
              className="mt-0.5 text-lg font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {adisReport.tableCounts.customers} · {adisReport.tableCounts.serviceOrders}
            </div>
          </div>
          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/35 p-3">
            <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/80">
              Kas Masuk (Paid)
            </div>
            <div
              className="mt-0.5 text-lg font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {formatRupiah(adisReport.reconciliation.collectedPaidIdr)}
            </div>
          </div>
          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3">
            <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/75">
              Piutang (Sisa)
            </div>
            <div
              className="mt-0.5 text-lg font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {formatRupiah(adisReport.reconciliation.outstandingReceivableIdr)}
            </div>
          </div>
          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/45 p-3">
            <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/80">
              audit_events
            </div>
            <div
              className="mt-0.5 text-lg font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {adisReport.tableCounts.auditEvents}
            </div>
          </div>
          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] p-3">
            <div className="text-[11px] font-bold text-[var(--memphis-plum)]">
              Selisih Rekonsiliasi
            </div>
            <div
              className="mt-0.5 text-lg font-bold text-[var(--memphis-plum)] tabular-nums"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {formatRupiah(adisReport.reconciliation.reconciliationDiffIdr)}
            </div>
          </div>
        </div>
      </section>

      {/* ADIS Business Intelligence & Financial Reconciliation */}
      {biDeniedNotice ? (
        <section
          className="rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 text-xs font-semibold text-[var(--memphis-plum)]/85"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          {biDeniedNotice}
        </section>
      ) : null}

      {biReport ? (
        <section
          className="overflow-hidden rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="h-5 w-5 text-[var(--memphis-plum)]" />
              <div>
                <h3
                  className="text-[18px] font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  ADIS Business Intelligence &amp; Rekonsiliasi Keuangan
                </h3>
                <p className="text-xs font-medium text-[var(--memphis-plum)]/80">
                  Acuan Tanggal Jakarta: {biReport.referenceDateISO} · Non-Test Orders Only ({biReport.financialSummary.ordersCount} order)
                </p>
              </div>
            </div>
            <span
              className={`rounded-md border-2 border-[var(--memphis-plum)] px-2.5 py-1 text-xs font-bold ${
                biReport.reconciliation.reconciled
                  ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                  : 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
              }`}
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {biReport.reconciliation.reconciled
                ? 'REKONSILIASI SAH · SELISIH RP 0'
                : `TERDETEKSI ${biReport.reconciliation.orderLedgerMismatches} SELISIH`}
            </span>
          </div>

          <div className="space-y-5 p-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3">
                <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/75">Pipeline Aktif</div>
                <div className="mt-0.5 text-sm font-bold text-[var(--memphis-plum)] tabular-nums" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                  {formatRupiah(biReport.financialSummary.pipelineRevenueIdr)}
                </div>
              </div>
              <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/45 p-3">
                <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/80">Pendapatan Selesai</div>
                <div className="mt-0.5 text-sm font-bold text-[var(--memphis-plum)] tabular-nums" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                  {formatRupiah(biReport.financialSummary.completedRevenueIdr)}
                </div>
              </div>
              <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/35 p-3">
                <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/80">Kas Bruto Masuk</div>
                <div className="mt-0.5 text-sm font-bold text-[var(--memphis-plum)] tabular-nums" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                  {formatRupiah(biReport.financialSummary.cashReceivedGrossIdr)}
                </div>
              </div>
              <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3">
                <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/75">Refund / Koreksi</div>
                <div className="mt-0.5 text-sm font-bold text-[var(--memphis-plum)] tabular-nums" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                  {formatRupiah(biReport.financialSummary.refundsIdr)}
                </div>
              </div>
              <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] p-3">
                <div className="text-[11px] font-bold text-[var(--memphis-plum)]">Kas Bersih</div>
                <div className="mt-0.5 text-sm font-bold text-[var(--memphis-plum)] tabular-nums" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                  {formatRupiah(biReport.financialSummary.netCashCollectedIdr)}
                </div>
              </div>
              <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3">
                <div className="text-[11px] font-semibold text-[var(--memphis-plum)]/75">Total Biaya</div>
                <div className="mt-0.5 text-sm font-bold text-[var(--memphis-plum)] tabular-nums" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                  {formatRupiah(biReport.financialSummary.totalExpensesIdr)}
                </div>
              </div>
              <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] p-3">
                <div className="text-[11px] font-bold text-[var(--memphis-plum)]">Laba Bersih (Selesai)</div>
                <div className="mt-0.5 text-sm font-bold text-[var(--memphis-plum)] tabular-nums" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                  {formatRupiah(biReport.financialSummary.netProfitCompletedIdr)}
                </div>
              </div>
            </div>

            {/* Period Breakdown */}
            <div className="overflow-x-auto rounded-xl border-2 border-[var(--memphis-plum)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/40 text-[var(--memphis-plum)]" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                    <th className="px-4 py-2 font-bold">Periode</th>
                    <th className="px-3 py-2 font-bold text-right">Order (Selesai)</th>
                    <th className="px-3 py-2 font-bold text-right">Pipeline</th>
                    <th className="px-3 py-2 font-bold text-right">Kas Bersih</th>
                    <th className="px-3 py-2 font-bold text-right">Biaya</th>
                    <th className="px-4 py-2 font-bold text-right">Laba Bersih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--memphis-plum)]/20">
                  {biReport.periods.map((p) => (
                    <tr key={p.period}>
                      <td className="px-4 py-2 font-bold text-[var(--memphis-plum)]">{p.label}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{p.ordersCount} ({p.completedOrdersCount})</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(p.pipelineRevenueIdr)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(p.netCashCollectedIdr)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(p.totalExpensesIdr)}</td>
                      <td className="px-4 py-2 text-right font-bold tabular-nums">{formatRupiah(p.netProfitCompletedIdr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Customer Retention + Operational Health + Reconciliation Checks */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 text-xs">
                <div className="font-bold text-[var(--memphis-plum)]" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                  Retensi Pelanggan &amp; Kesehatan Operasional
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>Total Pelanggan: <strong>{biReport.customerAnalytics.totalCustomers}</strong></div>
                  <div>Pelanggan Repeat: <strong>{biReport.customerAnalytics.repeatCustomers} ({biReport.customerAnalytics.repeatRatePct}%)</strong></div>
                  <div>Rasio Selesai: <strong>{biReport.bookingConversion.completionRatePct}%</strong></div>
                  <div>Rasio Batal: <strong>{biReport.bookingConversion.cancellationRatePct}%</strong></div>
                  <div>Order Belum Ditugaskan: <strong>{biReport.operationalPerformance.pendingUnassignedCount}</strong></div>
                  <div>Jadwal Lewat Hari: <strong>{biReport.operationalPerformance.overdueScheduledCount}</strong></div>
                </div>
              </div>
              <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 text-xs">
                <div className="font-bold text-[var(--memphis-plum)]" style={{ fontFamily: 'var(--memphis-font-display)' }}>
                  Bukti Rekonsiliasi Ledger &amp; Akuntansi
                </div>
                <ul className="mt-2 space-y-1.5">
                  {biReport.reconciliation.checks.map((chk) => (
                    <li key={chk.name} className="flex items-start justify-between gap-2">
                      <span className="font-medium text-[var(--memphis-plum)]/90">{chk.name}: {chk.detail}</span>
                      <span
                        className={`shrink-0 rounded border border-[var(--memphis-plum)] px-1.5 py-0.5 text-[10px] font-bold ${
                          chk.passed ? 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)]' : 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                        }`}
                      >
                        {chk.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* ADIS Quality Gates Table */}
      <section
        className="overflow-hidden rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]"
        style={{ boxShadow: 'var(--memphis-shadow-md)' }}
      >
        <div className="border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-5 py-3.5">
          <h3
            className="text-[20px] font-bold text-[var(--memphis-plum)]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            ADIS Quality & Reconciliation Gates
          </h3>
          <p className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/85">
            Pengujian deterministik skema OLTP, keunikan kunci, integritas relasi FK, dan rekonsiliasi aritmetika
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr
                className="border-b-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                <th className="px-5 py-2.5 font-bold">Gate</th>
                <th className="px-4 py-2.5 font-bold">Pernyataan Pengujian</th>
                <th className="px-4 py-2.5 font-bold">Hasil Pengukuran</th>
                <th className="px-4 py-2.5 font-bold">Aturan Wajib</th>
                <th className="px-5 py-2.5 font-bold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[var(--memphis-plum)]/20">
              {adisReport.checks.map((chk) => (
                <tr key={chk.id}>
                  <td
                    className="px-5 py-3 text-xs font-bold text-[var(--memphis-plum)]/75"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {chk.gate}
                  </td>
                  <td className="px-4 py-3 font-bold text-[var(--memphis-plum)]">
                    {chk.name}
                  </td>
                  <td
                    className="px-4 py-3 font-bold text-[var(--memphis-plum)] tabular-nums"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {chk.measuredValue}
                  </td>
                  <td className="px-4 py-3 font-medium text-[var(--memphis-plum)]/80">
                    {chk.expectedRule}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border-2 px-2 py-0.5 text-xs font-bold ${
                        chk.status === 'PASS'
                          ? 'border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                          : 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                      }`}
                      style={{ fontFamily: 'var(--memphis-font-display)' }}
                    >
                      {chk.status === 'PASS' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5 text-[var(--memphis-pink)]" />
                      )}
                      {chk.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Data Contract + Formula Catalog */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div
          className="overflow-hidden rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-5 py-3.5">
            <h3
              className="text-base font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Data Dictionary & Klasifikasi Sensitivitas (PII)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr
                  className="border-b-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  <th className="px-4 py-2.5 font-bold">Tabel.Kolom</th>
                  <th className="px-3 py-2.5 font-bold">Kunci / Batasan</th>
                  <th className="px-4 py-2.5 font-bold">Sensitivitas</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-[var(--memphis-plum)]/20">
                {adisReport.dataDictionary.map((col) => (
                  <tr key={`${col.table}.${col.column}`}>
                    <td className="px-4 py-2.5">
                      <div
                        className="font-bold text-[var(--memphis-plum)]"
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {col.table}.{col.column}
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-[var(--memphis-plum)]/75">
                        {col.definition}
                      </div>
                    </td>
                    <td
                      className="px-3 py-2.5 text-[11px] font-bold text-[var(--memphis-plum)]"
                      style={{ fontFamily: 'var(--memphis-font-display)' }}
                    >
                      <div>{col.type}</div>
                      <div className="text-[var(--memphis-plum)]/70">{col.keyStatus}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-block whitespace-nowrap rounded-md border-2 border-[var(--memphis-plum)] px-2 py-0.5 text-[11px] font-bold ${
                          col.sensitivity === 'Confidential (PII)'
                            ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                            : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]'
                        }`}
                        style={{ fontFamily: 'var(--memphis-font-display)' }}
                      >
                        {col.sensitivity}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div
          className="overflow-hidden rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div className="border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-5 py-3.5">
            <h3
              className="text-base font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              Katalog Rumus Deterministik & Migrasi Skema
            </h3>
          </div>
          <div className="divide-y-2 divide-[var(--memphis-plum)]/20">
            {adisReport.formulas.map((f) => (
              <div key={f.id} className="px-4 py-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-bold text-[var(--memphis-plum)]"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {f.metric}
                  </span>
                  <span
                    className="text-[11px] font-bold text-[var(--memphis-plum)]/75"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {f.id} · {f.unit}
                  </span>
                </div>
                <div
                  className="mt-1.5 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/30 px-2.5 py-1.5 text-[11px] font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  {f.formula}
                </div>
                <div className="mt-1 text-[11px] font-medium text-[var(--memphis-plum)]/75">
                  Basis: {f.basis}
                </div>
              </div>
            ))}

            <div className="bg-[var(--memphis-yellow)]/20 px-4 py-3">
              <div
                className="text-xs font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Riwayat Migrasi Skema SQLite
              </div>
              <div className="mt-1.5 space-y-1">
                {adisReport.migrations.map((m) => (
                  <div
                    key={m.version}
                    className="flex items-center justify-between gap-3 text-[11px] font-medium text-[var(--memphis-plum)]"
                  >
                    <span
                      className="font-bold text-[var(--memphis-plum)]"
                      style={{ fontFamily: 'var(--memphis-font-display)' }}
                    >
                      {m.version}
                    </span>
                    <span className="truncate text-[var(--memphis-plum)]/80">
                      {m.description}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Append-Only Audit Events */}
      <section
        className="overflow-hidden rounded-[20px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)]"
        style={{ boxShadow: 'var(--memphis-shadow-md)' }}
      >
        <div className="border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-5 py-3.5 text-[var(--memphis-cream)]">
          <h3
            className="text-base font-bold text-[var(--memphis-yellow)]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            Log Jejak Audit (Append-Only Audit Trail)
          </h3>
          <p className="mt-0.5 text-xs font-medium text-[var(--memphis-cream)]/90">
            Setiap penambahan, perubahan status, penghapusan order, dan pembaruan tarif tercatat otomatis
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr
                className="border-b-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                <th className="px-5 py-2.5 font-bold">Waktu (UTC)</th>
                <th className="px-4 py-2.5 font-bold">Aksi</th>
                <th className="px-4 py-2.5 font-bold">Entitas</th>
                <th className="px-5 py-2.5 font-bold">Ringkasan Perubahan</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[var(--memphis-plum)]/20">
              {auditEvents.map((ev) => (
                <tr key={ev.id}>
                  <td
                    className="px-5 py-2.5 text-[11px] font-bold text-[var(--memphis-plum)]/75 tabular-nums whitespace-nowrap"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {ev.eventAt.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td
                    className="px-4 py-2.5 text-[11px] font-bold text-[var(--memphis-plum)] whitespace-nowrap"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {ev.action}
                  </td>
                  <td
                    className="px-4 py-2.5 text-[11px] font-semibold text-[var(--memphis-plum)]/80 whitespace-nowrap"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {ev.entityType} · {ev.entityId.slice(0, 16)}
                  </td>
                  <td className="px-5 py-2.5 font-medium text-[var(--memphis-plum)]">
                    {ev.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
