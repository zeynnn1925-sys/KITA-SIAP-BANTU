import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { PublicPortalView } from '../components/PublicPortalView';
import { installGlobalErrorTelemetry } from '../lib/sentinelClient';
import '../index.css';
import type { PublicPortalMode } from '../types';

installGlobalErrorTelemetry('public');

function readPublicModeFromPath(): PublicPortalMode {
  if (typeof window === 'undefined') return 'bio';
  const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
  if (cleanPath === '/pesan') return 'booking';
  if (cleanPath === '/lacak') return 'track';
  return 'bio';
}

function pathForPublicMode(mode: PublicPortalMode): string {
  if (mode === 'booking') return '/pesan';
  if (mode === 'track') return '/lacak';
  return '/layanan';
}

function PublicApp() {
  const [mode, setMode] = useState<PublicPortalMode>(() => readPublicModeFromPath());

  useEffect(() => {
    const onPop = () => setMode(readPublicModeFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const handleModeChange = useCallback((nextMode: PublicPortalMode) => {
    setMode(nextMode);
    const targetPath = pathForPublicMode(nextMode);
    if (window.location.pathname !== targetPath) {
      const search = window.location.search || '';
      window.history.pushState({}, '', `${targetPath}${search}`);
    }
  }, []);

  const isEmbed =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('embed') === '1';

  return (
    <PublicPortalView
      initialMode={mode}
      isEmbed={isEmbed}
      onModeChange={handleModeChange}
    />
  );
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary portalName="public">
    <PublicApp />
  </AppErrorBoundary>
);
