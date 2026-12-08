import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';

function useIsMobileViewport() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isMobile;
}

interface ResponsiveDrawerProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerBadge?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  contentId?: string;
  children: React.ReactNode;
}

export function ResponsiveDrawer({
  open,
  onClose,
  title,
  subtitle,
  headerBadge,
  footer,
  maxWidthClass = 'md:max-w-xl',
  contentId,
  children,
}: ResponsiveDrawerProps) {
  const isMobile = useIsMobileViewport();
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:items-stretch md:justify-end"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.05 : 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={onClose}
            className="no-print fixed inset-0 bg-[var(--memphis-plum)]/45 backdrop-blur-[2px]"
          />

          <motion.div
            id={contentId}
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : isMobile
                  ? { y: '100%', opacity: 0.96 }
                  : { x: '100%', opacity: 0.96 }
            }
            animate={
              shouldReduceMotion
                ? { opacity: 1 }
                : isMobile
                  ? { y: 0, opacity: 1 }
                  : { x: 0, opacity: 1 }
            }
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : isMobile
                  ? { y: '100%', opacity: 0.92 }
                  : { x: '100%', opacity: 0.92 }
            }
            transition={
              shouldReduceMotion
                ? { duration: 0.05 }
                : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
            }
            className={`memphis-scope relative z-10 flex w-full flex-col overflow-hidden bg-[var(--memphis-cream)] text-[var(--memphis-plum)] ${
              isMobile
                ? 'max-h-[92dvh] rounded-t-[20px] border-t-[3px] border-x-[3px] border-[var(--memphis-plum)]'
                : `h-full ${maxWidthClass} border-l-[3px] border-[var(--memphis-plum)]`
            }`}
            style={{ boxShadow: '-8px 0 0 0 var(--memphis-plum)' }}
          >
            {/* Mobile Drag Handle */}
            {isMobile && (
              <div className="no-print flex shrink-0 justify-center pt-2.5 pb-1">
                <div className="h-1.5 w-12 rounded-sm border border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]" />
              </div>
            )}

            {/* Header */}
            <div className="no-print flex shrink-0 items-start justify-between gap-3 border-b-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="min-w-0 flex-1">
                {headerBadge && <div className="mb-1.5">{headerBadge}</div>}
                <div
                  className="text-[20px] font-bold tracking-tight text-[var(--memphis-plum)]"
                  style={{ fontFamily: 'var(--memphis-font-display)' }}
                >
                  {title}
                </div>
                {subtitle && (
                  <div className="mt-0.5 text-xs font-medium text-[var(--memphis-plum)]/75">
                    {subtitle}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="memphis-focus flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)] transition-all duration-300 ease-[var(--memphis-ease)] hover:bg-[var(--memphis-yellow)] active:translate-y-0.5"
                style={{ boxShadow: '2px 2px 0 0 var(--memphis-plum)' }}
                aria-label="Tutup panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {children}
            </div>

            {/* Optional Sticky Footer */}
            {footer && (
              <div className="no-print pb-safe shrink-0 border-t-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 py-3 sm:px-5">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
