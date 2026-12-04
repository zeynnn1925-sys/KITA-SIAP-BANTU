import { useEffect, useMemo, useState } from 'react';
import { CategoryPerformanceItem, LeadSourceBreakdownItem } from '../../utils/crm';
import { formatCompactRupiah, formatRupiah } from '../../utils/format';

const LEAD_COLORS: Record<string, { color: string; opacity?: number }> = {
  WhatsApp: { color: 'var(--memphis-mint)' },
  TikTok: { color: 'var(--memphis-plum)' },
  Instagram: { color: 'var(--memphis-pink)' },
  Facebook: { color: 'var(--memphis-pink)', opacity: 0.72 },
  Website: { color: 'var(--memphis-yellow)' },
  'Langganan/Repeat': { color: 'var(--memphis-plum)', opacity: 0.72 },
  Lainnya: { color: 'var(--memphis-mint)', opacity: 0.65 },
};

const CATEGORY_DONUT_PALETTE: { color: string; opacity?: number }[] = [
  { color: 'var(--memphis-pink)' },
  { color: 'var(--memphis-mint)' },
  { color: 'var(--memphis-yellow)' },
  { color: 'var(--memphis-plum)' },
  { color: 'var(--memphis-mint)', opacity: 0.65 },
  { color: 'var(--memphis-plum)', opacity: 0.45 },
];

interface DonutSegment {
  id: string;
  label: string;
  value: number;
  secondaryLabel: string;
  percentage: number;
  color: string;
  opacity?: number;
}

export function LeadSourceDonutChart({
  leadBreakdown,
  totalValidOrders,
}: {
  leadBreakdown: LeadSourceBreakdownItem[];
  totalValidOrders: number;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const segments = useMemo<DonutSegment[]>(() => {
    const total = leadBreakdown.reduce((sum, item) => sum + item.count, 0);
    return leadBreakdown.map((item) => {
      const style = LEAD_COLORS[item.source] ?? { color: 'var(--memphis-plum)' };
      return {
        id: item.source,
        label: item.source,
        value: item.count,
        secondaryLabel: formatCompactRupiah(item.revenue),
        percentage:
          total > 0 ? Math.round((item.count / total) * 100) : item.percentage,
        color: style.color,
        opacity: style.opacity,
      };
    });
  }, [leadBreakdown]);

  const activeSeg = segments.find((s) => s.id === activeId) ?? null;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const nonZero = segments.filter((s) => s.value > 0);
  const totalValue = nonZero.reduce((sum, s) => sum + s.value, 0);
  const gapPx = nonZero.length > 1 ? 4 : 0;

  let cumulativeOffset = 0;

  return (
    <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-6">
      {/* Memphis SVG Donut */}
      <div className="relative flex h-[172px] w-[172px] shrink-0 items-center justify-center">
        <svg
          viewBox="0 0 160 160"
          className="h-full w-full -rotate-90 overflow-visible"
          role="img"
          aria-label="Diagram lingkaran distribusi sumber lead"
        >
          <circle
            cx="80"
            cy="80"
            r={radius + 14}
            fill="none"
            stroke="var(--memphis-plum)"
            strokeWidth="2.5"
          />
          <circle
            cx="80"
            cy="80"
            r={radius - 14}
            fill="var(--memphis-cream)"
            stroke="var(--memphis-plum)"
            strokeWidth="2.5"
          />
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="var(--memphis-cream)"
            strokeWidth="24"
          />
          {totalValue > 0 &&
            nonZero.map((seg) => {
              const rawLen = (seg.value / totalValue) * circumference;
              const dashLen = Math.max(0, rawLen - gapPx);
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += rawLen;
              const isSelected = activeId === seg.id;
              const isDimmed = activeId !== null && !isSelected;
              const baseOpacity = seg.opacity ?? 1;

              return (
                <circle
                  key={seg.id}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isSelected ? 26 : 22}
                  strokeDasharray={`${dashLen} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  className="cursor-pointer transition-all duration-300 ease-[var(--memphis-ease)]"
                  style={{ opacity: isDimmed ? 0.25 : baseOpacity }}
                  onMouseEnter={() => setActiveId(seg.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onClick={() =>
                    setActiveId((prev) => (prev === seg.id ? null : seg.id))
                  }
                />
              );
            })}
        </svg>

        {/* Center Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          {activeSeg ? (
            <>
              <span
                className="max-w-[84px] truncate text-[10px] font-bold uppercase tracking-wide text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {activeSeg.label}
              </span>
              <span
                className="mt-0.5 text-xl font-bold text-[var(--memphis-plum)] tabular-nums"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {activeSeg.percentage}%
              </span>
              <span className="text-[11px] font-semibold text-[var(--memphis-plum)]/80 tabular-nums">
                {activeSeg.value} order
              </span>
            </>
          ) : (
            <>
              <span className="text-[11px] font-semibold text-[var(--memphis-plum)]/80">
                Total Order
              </span>
              <span
                className="mt-0.5 text-[28px] font-bold leading-none tracking-tight text-[var(--memphis-plum)] tabular-nums"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {totalValidOrders}
              </span>
              <span className="mt-0.5 text-[10px] font-semibold text-[var(--memphis-plum)]/70">
                Ketuk segmen
              </span>
            </>
          )}
        </div>
      </div>

      {/* Interactive Legend List */}
      <div className="w-full min-w-0 flex-1 space-y-1.5">
        {segments.map((seg) => {
          const isSelected = activeId === seg.id;
          return (
            <button
              key={seg.id}
              type="button"
              onMouseEnter={() => setActiveId(seg.id)}
              onMouseLeave={() => setActiveId(null)}
              onClick={() =>
                setActiveId((prev) => (prev === seg.id ? null : seg.id))
              }
              className={`memphis-focus flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left text-xs transition-all duration-300 ease-[var(--memphis-ease)] ${
                isSelected
                  ? 'border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                  : 'border-[var(--memphis-plum)]/25 bg-[var(--memphis-cream)] hover:border-[var(--memphis-plum)]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-3 w-3 shrink-0 rounded-sm border-[1.5px] border-[var(--memphis-plum)]"
                  style={{
                    backgroundColor: seg.color,
                    opacity: seg.opacity ?? 1,
                  }}
                />
                <span
                  className="truncate font-bold text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  {seg.label}
                </span>
              </div>
              <div
                className="flex shrink-0 items-center gap-2.5 tabular-nums"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                <span className="text-[11px] font-semibold text-[var(--memphis-plum)]/75">
                  {seg.value} ({seg.percentage}%)
                </span>
                <span className="min-w-[64px] text-right font-bold text-[var(--memphis-plum)]">
                  {seg.secondaryLabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CategoryDonutOverview({
  categoryStats,
  metric,
  onSelectCategory,
}: {
  categoryStats: CategoryPerformanceItem[];
  metric: 'revenue' | 'count';
  onSelectCategory: (categoryId: CategoryPerformanceItem['categoryId']) => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const { slices, totalValue } = useMemo(() => {
    const activeCats = [...categoryStats]
      .filter((c) => (metric === 'revenue' ? c.revenue : c.orderCount) > 0)
      .sort((a, b) =>
        metric === 'revenue'
          ? b.revenue - a.revenue
          : b.orderCount - a.orderCount
      );

    const total = activeCats.reduce(
      (sum, c) => sum + (metric === 'revenue' ? c.revenue : c.orderCount),
      0
    );

    const top5 = activeCats.slice(0, 5);
    const rest = activeCats.slice(5);

    const mapped = top5.map((c, idx) => {
      const val = metric === 'revenue' ? c.revenue : c.orderCount;
      const swatch = CATEGORY_DONUT_PALETTE[idx];
      return {
        id: c.categoryId as string,
        categoryId: c.categoryId,
        label: c.shortName,
        value: val,
        orderCount: c.orderCount,
        revenue: c.revenue,
        percentage: total > 0 ? Math.round((val / total) * 100) : 0,
        color: swatch.color,
        opacity: swatch.opacity,
        clickable: true,
      };
    });

    if (rest.length > 0) {
      const restVal = rest.reduce(
        (sum, c) => sum + (metric === 'revenue' ? c.revenue : c.orderCount),
        0
      );
      const restCount = rest.reduce((sum, c) => sum + c.orderCount, 0);
      const restRev = rest.reduce((sum, c) => sum + c.revenue, 0);
      const swatch = CATEGORY_DONUT_PALETTE[5];
      mapped.push({
        id: '__others__',
        categoryId: rest[0].categoryId,
        label: `${rest.length} Jasa Lainnya`,
        value: restVal,
        orderCount: restCount,
        revenue: restRev,
        percentage: total > 0 ? Math.round((restVal / total) * 100) : 0,
        color: swatch.color,
        opacity: swatch.opacity,
        clickable: false,
      });
    }

    return { slices: mapped, totalValue: total };
  }, [categoryStats, metric]);

  const activeSlice = slices.find((s) => s.id === activeId) ?? null;

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const gapPx = slices.length > 1 ? 4 : 0;
  let cumulativeOffset = 0;

  return (
    <div className="memphis-pattern-dots mt-4 flex flex-col items-center gap-4 rounded-2xl border-[2.5px] border-[var(--memphis-plum)] p-4 sm:flex-row sm:items-center sm:gap-5">
      {/* Donut Ring */}
      <div className="relative flex h-[152px] w-[152px] shrink-0 items-center justify-center">
        <svg
          viewBox="0 0 144 144"
          className="h-full w-full -rotate-90 overflow-visible"
          role="img"
          aria-label="Diagram lingkaran komposisi kategori jasa"
        >
          <circle
            cx="72"
            cy="72"
            r={radius + 12}
            fill="var(--memphis-cream)"
            stroke="var(--memphis-plum)"
            strokeWidth="2.5"
          />
          <circle
            cx="72"
            cy="72"
            r={radius - 12}
            fill="var(--memphis-cream)"
            stroke="var(--memphis-plum)"
            strokeWidth="2.5"
          />
          {totalValue > 0 &&
            slices.map((sl) => {
              const rawLen = (sl.value / totalValue) * circumference;
              const dashLen = Math.max(0, rawLen - gapPx);
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += rawLen;
              const isSelected = activeId === sl.id;
              const isDimmed = activeId !== null && !isSelected;
              const baseOpacity = sl.opacity ?? 1;

              return (
                <circle
                  key={sl.id}
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke={sl.color}
                  strokeWidth={isSelected ? 22 : 19}
                  strokeDasharray={`${dashLen} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  className="cursor-pointer transition-all duration-300 ease-[var(--memphis-ease)]"
                  style={{ opacity: isDimmed ? 0.25 : baseOpacity }}
                  onMouseEnter={() => setActiveId(sl.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onClick={() =>
                    setActiveId((prev) => (prev === sl.id ? null : sl.id))
                  }
                />
              );
            })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
          {activeSlice ? (
            <>
              <span
                className="max-w-[78px] truncate text-[10px] font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {activeSlice.label}
              </span>
              <span
                className="mt-0.5 text-lg font-bold text-[var(--memphis-plum)] tabular-nums"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {activeSlice.percentage}%
              </span>
              <span className="text-[10px] font-semibold text-[var(--memphis-plum)]/80 tabular-nums">
                {metric === 'revenue'
                  ? formatCompactRupiah(activeSlice.revenue)
                  : `${activeSlice.orderCount} order`}
              </span>
            </>
          ) : (
            <>
              <span className="text-[10px] font-bold text-[var(--memphis-plum)]/80">
                {metric === 'revenue' ? 'Total Omzet' : 'Total Order'}
              </span>
              <span
                className="mt-0.5 text-sm font-bold text-[var(--memphis-plum)] tabular-nums"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {metric === 'revenue'
                  ? formatCompactRupiah(totalValue)
                  : `${totalValue}x`}
              </span>
              <span className="text-[10px] font-semibold text-[var(--memphis-plum)]/70">
                Top 5 Jasa
              </span>
            </>
          )}
        </div>
      </div>

      {/* Compact Top-5 + Lainnya Chips */}
      <div className="grid w-full min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
        {slices.length === 0 ? (
          <div className="col-span-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] py-4 text-center text-xs font-semibold text-[var(--memphis-plum)]">
            Belum ada transaksi jasa yang tercatat.
          </div>
        ) : (
          slices.map((sl) => {
            const isSelected = activeId === sl.id;
            return (
              <button
                key={sl.id}
                type="button"
                onMouseEnter={() => setActiveId(sl.id)}
                onMouseLeave={() => setActiveId(null)}
                onClick={() => {
                  setActiveId((prev) => (prev === sl.id ? null : sl.id));
                  if (sl.clickable) onSelectCategory(sl.categoryId);
                }}
                className={`memphis-interactive memphis-focus flex min-h-[44px] items-center justify-between gap-2 rounded-xl border-2 border-[var(--memphis-plum)] px-3 py-2 text-left text-xs ${
                  isSelected
                    ? 'bg-[var(--memphis-yellow)]'
                    : 'bg-[var(--memphis-cream)]'
                }`}
                style={{ boxShadow: '2px 2px 0 0 var(--memphis-plum)' }}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm border-[1.5px] border-[var(--memphis-plum)]"
                    style={{
                      backgroundColor: sl.color,
                      opacity: sl.opacity ?? 1,
                    }}
                  />
                  <span
                    className="truncate font-bold text-[var(--memphis-plum)]"
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {sl.label}
                  </span>
                </div>
                <span
                  className="shrink-0 text-xs font-bold text-[var(--memphis-plum)] tabular-nums"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  {sl.percentage}%
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

interface TrendPoint {
  label: string;
  revenue: number;
  count: number;
}

export function RevenueAreaChart({
  data,
  mode,
}: {
  data: TrendPoint[];
  mode: 'daily' | 'monthly';
}) {
  const [selectedIdx, setSelectedIdx] = useState<number>(
    Math.max(0, data.length - 1)
  );

  useEffect(() => {
    const lastNonZero = [...data]
      .reverse()
      .findIndex((d) => d.revenue > 0);
    if (lastNonZero !== -1) {
      setSelectedIdx(data.length - 1 - lastNonZero);
    } else {
      setSelectedIdx(Math.max(0, data.length - 1));
    }
  }, [data, mode]);

  const width = 420;
  const height = 168;
  const padLeft = 52;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxRev = Math.max(100000, ...data.map((d) => d.revenue));
  const niceMax = Math.ceil(maxRev / 100000) * 100000;

  const points = useMemo(() => {
    const count = Math.max(1, data.length);
    return data.map((pt, idx) => {
      const x =
        count === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (count - 1)) * plotW;
      const y = padTop + plotH - (pt.revenue / niceMax) * plotH;
      return { ...pt, x, y, idx };
    });
  }, [data, niceMax, padLeft, padTop, plotH, plotW]);

  const linePath = useMemo(() => {
    if (points.length === 0) return '';
    return points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
  }, [points]);

  const areaPath = useMemo(() => {
    if (points.length === 0) return '';
    const baseY = padTop + plotH;
    const first = points[0];
    const last = points[points.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} ${baseY} L ${first.x.toFixed(1)} ${baseY} Z`;
  }, [linePath, padTop, plotH, points]);

  const visibleXLabelIndices = useMemo(() => {
    if (mode === 'monthly' || data.length <= 6) {
      return new Set(data.map((_, i) => i));
    }
    const last = data.length - 1;
    return new Set([0, Math.round(last / 3), Math.round((last * 2) / 3), last]);
  }, [data, mode]);

  const activePoint = points[selectedIdx] ?? points[points.length - 1];
  const colW = points.length > 1 ? plotW / (points.length - 1) : plotW;

  return (
    <div className="mt-4 space-y-3">
      {/* Persistent Readout Strip */}
      {activePoint && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3.5 py-2 text-xs"
          style={{ boxShadow: '2px 2px 0 0 var(--memphis-plum)' }}
        >
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rotate-45 border border-[var(--memphis-plum)] bg-[var(--memphis-pink)]" />
            <span
              className="font-bold text-[var(--memphis-plum)]"
              style={{ fontFamily: 'var(--memphis-font-display)' }}
            >
              {activePoint.label}
            </span>
          </div>
          <div
            className="flex items-center gap-3 font-bold text-[var(--memphis-plum)] tabular-nums"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            <span>{activePoint.count} order</span>
            <span className="rounded border-[1.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2 py-0.5">
              {formatRupiah(activePoint.revenue)}
            </span>
          </div>
        </div>
      )}

      {/* Responsive Crisp Geometric Area Chart (Zero Gradients) */}
      <div className="w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none overflow-visible"
          role="img"
          aria-label="Diagram tren pendapatan"
        >
          {/* Horizontal Gridlines & Y-Axis Labels */}
          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + plotH - ratio * plotH;
            const val = Math.round(niceMax * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--memphis-plum)"
                  strokeOpacity={ratio === 0 ? 0.9 : 0.22}
                  strokeDasharray={ratio === 0 ? undefined : '4 4'}
                  strokeWidth={ratio === 0 ? 2 : 1.5}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="var(--memphis-plum)"
                  className="text-[9.5px] font-bold"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  {val === 0 ? '0' : formatCompactRupiah(val).replace('Rp ', '')}
                </text>
              </g>
            );
          })}

          {/* Crisp Solid-Opacity Mint Area & Bold Plum Line */}
          {areaPath && (
            <path d={areaPath} fill="var(--memphis-mint)" fillOpacity="0.35" />
          )}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="var(--memphis-plum)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Active Guide Line */}
          {activePoint && (
            <line
              x1={activePoint.x}
              y1={padTop}
              x2={activePoint.x}
              y2={padTop + plotH}
              stroke="var(--memphis-pink)"
              strokeDasharray="3 3"
              strokeWidth="2"
            />
          )}

          {/* Data Nodes + Sparse X Labels */}
          {points.map((pt) => {
            const isSelected = activePoint?.idx === pt.idx;
            const showLabel = visibleXLabelIndices.has(pt.idx);

            return (
              <g key={pt.label}>
                {showLabel && (
                  <text
                    x={pt.x}
                    y={height - 6}
                    textAnchor={
                      pt.idx === 0
                        ? 'start'
                        : pt.idx === points.length - 1
                          ? 'end'
                          : 'middle'
                    }
                    fill="var(--memphis-plum)"
                    fillOpacity={isSelected ? 1 : 0.72}
                    className={`text-[9.5px] ${isSelected ? 'font-bold' : 'font-semibold'}`}
                    style={{ fontFamily: 'var(--memphis-font-display)' }}
                  >
                    {pt.label}
                  </text>
                )}

                {(pt.revenue > 0 || isSelected) && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 5.5 : 3.5}
                    fill={
                      isSelected ? 'var(--memphis-pink)' : 'var(--memphis-yellow)'
                    }
                    stroke="var(--memphis-plum)"
                    strokeWidth={isSelected ? 2.5 : 2}
                  />
                )}

                <rect
                  x={pt.x - colW / 2}
                  y={padTop - 4}
                  width={Math.max(colW, 18)}
                  height={plotH + 16}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setSelectedIdx(pt.idx)}
                  onClick={() => setSelectedIdx(pt.idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
