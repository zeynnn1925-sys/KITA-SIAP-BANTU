import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Calendar, ExternalLink, Plus } from 'lucide-react';
import { formatDateID, formatRupiah } from '../utils/format';

export const MEMPHIS_EASE = [0.22, 1, 0.36, 1] as const;
export const MEMPHIS_DURATION = 0.3;

export function MemphisSquiggle({
  className = 'h-5 w-24',
  stroke = 'var(--memphis-pink)',
  strokeWidth = 4,
}: {
  className?: string;
  stroke?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 120 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 16C12 4 20 4 28 16C36 28 44 4 52 16C60 28 68 4 76 16C84 28 92 4 100 16C106 25 112 10 116 8"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MemphisZigzag({
  className = 'h-6 w-20',
  stroke = 'var(--memphis-plum)',
}: {
  className?: string;
  stroke?: string;
}) {
  return (
    <svg
      viewBox="0 0 96 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <polyline
        points="4,18 18,6 32,18 46,6 60,18 74,6 88,18"
        stroke={stroke}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MemphisTriangleCluster({
  className = 'h-14 w-14',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Solid pop pink offset triangle */}
      <polygon points="18,12 52,22 24,52" fill="var(--memphis-pink)" />
      {/* Bold plum wireframe triangle */}
      <polygon
        points="12,18 44,28 18,56"
        fill="none"
        stroke="var(--memphis-plum)"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Mint floating dot */}
      <circle
        cx="50"
        cy="48"
        r="6"
        fill="var(--memphis-mint)"
        stroke="var(--memphis-plum)"
        strokeWidth="3"
      />
    </svg>
  );
}

export function MemphisDotCluster({
  className = 'h-12 w-12',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {[8, 22, 36].map((x) =>
        [8, 22, 36].map((y) => (
          <circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r={(x + y) % 28 === 0 ? 3.5 : 2.5}
            fill={x === y ? 'var(--memphis-pink)' : 'var(--memphis-plum)'}
          />
        ))
      )}
    </svg>
  );
}

export function MemphisGeoArch({
  className = 'h-10 w-10',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 38C8 22 16 12 24 12C32 12 40 22 40 38"
        stroke="var(--memphis-plum)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="24" cy="28" r="6" fill="var(--memphis-yellow)" stroke="var(--memphis-plum)" strokeWidth="3" />
    </svg>
  );
}

interface DashboardMemphisHeroProps {
  todayISO: string;
  todayScheduleCount: number;
  activeServicesCount: number;
  collectedRevenue: number;
  followUpDueCount: number;
  onOpenNewOrder: () => void;
  onNavigateToSchedule: () => void;
  onNavigateToCRM: () => void;
}

export function DashboardMemphisHero({
  todayISO,
  todayScheduleCount,
  activeServicesCount,
  collectedRevenue,
  followUpDueCount,
  onOpenNewOrder,
  onNavigateToSchedule,
  onNavigateToCRM,
}: DashboardMemphisHeroProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      aria-label="Sorotan Operasional & Portal Pelanggan"
      className="memphis-scope memphis-pattern-dots relative overflow-hidden rounded-[20px] border-[3px] border-[var(--memphis-plum)] p-4 sm:p-6 lg:p-7"
      style={{
        boxShadow: 'var(--memphis-shadow-lg)',
      }}
    >
      {/* Decorative Geometric Memphis Elements (Zero purple gradients, crisp SVG shapes) */}
      <MemphisTriangleCluster className="pointer-events-none absolute -right-2 -top-2 h-16 w-16 rotate-12 opacity-90 sm:right-6 sm:top-4" />
      <MemphisDotCluster className="pointer-events-none absolute bottom-3 left-3 hidden h-12 w-12 opacity-75 sm:block" />

      <div className="relative z-10 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Left Main Focal Column (Non-uniform cream hero card with tilted sticker & Space Grotesk 40/64px scale) */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: MEMPHIS_DURATION, ease: MEMPHIS_EASE }}
          className="flex flex-col justify-between rounded-[16px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 sm:p-6 lg:col-span-7"
          style={{ boxShadow: 'var(--memphis-shadow-md)' }}
        >
          <div>
            {/* Tilted Pop Sticker */}
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <span
                className="memphis-sticker-float inline-flex min-h-[32px] items-center gap-1.5 border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-3 py-1 font-bold text-[var(--memphis-plum)]"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  fontSize: 'var(--memphis-text-14)',
                  boxShadow: 'var(--memphis-shadow-sm)',
                  ['--memphis-tilt' as string]: '-2deg',
                  transform: 'rotate(-2deg)',
                }}
              >
                <span>{activeServicesCount} Layanan Aktif</span>
              </span>

              <MemphisSquiggle className="h-5 w-20 sm:w-24" />
            </div>

            <h2
              className="memphis-display font-bold text-[var(--memphis-plum)] text-[40px] lg:text-[64px]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
              }}
            >
              Siap Bantu Hari Ini.
            </h2>

            <p
              className="memphis-body-measure mt-3 text-[var(--memphis-plum)]"
              style={{
                fontSize: 'var(--memphis-text-16)',
              }}
            >
              Kelola {todayScheduleCount} jadwal kunjungan ({formatDateID(todayISO)}), pantau kas masuk{' '}
              <strong
                className="font-bold tabular-nums"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                {formatRupiah(collectedRevenue)}
              </strong>
              , dan terima order langsung dari Website, Bio Link, serta TikTok tanpa pindah aplikasi.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenNewOrder}
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-5 py-2.5 font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                fontSize: 'var(--memphis-text-16)',
                boxShadow: 'var(--memphis-shadow-sm)',
              }}
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Input Order Baru</span>
            </button>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-5 py-2.5 font-bold text-[var(--memphis-plum)]"
              style={{
                fontFamily: 'var(--memphis-font-display)',
                fontSize: 'var(--memphis-text-16)',
                boxShadow: 'var(--memphis-shadow-sm)',
              }}
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span>Lihat Portal Publik</span>
            </a>
          </div>
        </motion.div>

        {/* Right Non-Uniform Asymmetric Stack (Varied tilts, shapes & palette pairings) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          {/* Card 1: Tilted Mint Dispatch Card */}
          <motion.button
            type="button"
            onClick={onNavigateToSchedule}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14, rotate: -1 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0, rotate: -1 }}
            whileHover={shouldReduceMotion ? undefined : { y: -3, rotate: 0 }}
            whileTap={shouldReduceMotion ? undefined : { y: 2, scale: 0.98 }}
            transition={{ duration: MEMPHIS_DURATION, ease: MEMPHIS_EASE }}
            className="memphis-focus group relative flex min-h-[44px] flex-col justify-between overflow-hidden rounded-[16px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)] p-5 text-left"
            style={{ boxShadow: 'var(--memphis-shadow-md)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div
                  className="font-semibold text-[var(--memphis-plum)]"
                  style={{ fontSize: 'var(--memphis-text-14)' }}
                >
                  Antrean Lapangan Hari Ini
                </div>
                <div
                  className="memphis-display mt-1 font-bold tabular-nums text-[var(--memphis-plum)]"
                  style={{ fontSize: 'var(--memphis-text-28)' }}
                >
                  {todayScheduleCount} Tugas
                </div>
              </div>
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]"
                style={{ boxShadow: '3px 3px 0 0 var(--memphis-plum)' }}
              >
                <Calendar className="h-5 w-5" />
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t-2 border-[var(--memphis-plum)] pt-2.5">
              <span
                className="font-semibold text-[var(--memphis-plum)]"
                style={{ fontSize: 'var(--memphis-text-14)' }}
              >
                Atur Teknisi & Jam Kunjungan
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
            </div>
          </motion.button>

          {/* Card 2: Tilted Plum High-Contrast Repeat Card + Pink Large Sticker */}
          <motion.button
            type="button"
            onClick={onNavigateToCRM}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16, rotate: 1.5 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0, rotate: 1.5 }}
            whileHover={shouldReduceMotion ? undefined : { y: -3, rotate: 0 }}
            whileTap={shouldReduceMotion ? undefined : { y: 2, scale: 0.98 }}
            transition={{ duration: MEMPHIS_DURATION, ease: MEMPHIS_EASE }}
            className="memphis-focus-on-dark group relative flex min-h-[44px] flex-col justify-between overflow-hidden rounded-[16px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] p-5 text-left text-[var(--memphis-cream)]"
            style={{ boxShadow: 'var(--memphis-shadow-pop)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  className="inline-block border-2 border-[var(--memphis-cream)] bg-[var(--memphis-pink)] px-2.5 py-0.5 font-bold text-[var(--memphis-cream)]"
                  style={{
                    fontFamily: 'var(--memphis-font-display)',
                    fontSize: 'var(--memphis-text-20)',
                    transform: 'rotate(-2deg)',
                  }}
                >
                  Repeat CRM
                </span>
                <div
                  className="memphis-display mt-2 font-bold tabular-nums text-[var(--memphis-yellow)]"
                  style={{ fontSize: 'var(--memphis-text-28)' }}
                >
                  {followUpDueCount} Follow-Up
                </div>
              </div>
              <MemphisZigzag className="h-5 w-14 shrink-0" stroke="var(--memphis-yellow)" />
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t-2 border-[var(--memphis-yellow)] pt-2.5">
              <span
                className="font-medium text-[var(--memphis-cream)]"
                style={{ fontSize: 'var(--memphis-text-14)' }}
              >
                Sapa Pelanggan via WhatsApp
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--memphis-yellow)] transition-transform duration-300 group-hover:translate-x-1" />
            </div>
          </motion.button>
        </div>
      </div>
    </section>
  );
}
