import { createRoot } from 'react-dom/client';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { TechnicianPortalView } from '../components/TechnicianPortalView';
import { installGlobalErrorTelemetry } from '../lib/sentinelClient';
import '../index.css';

installGlobalErrorTelemetry('technician');

function readTechTokenFromPath(): string {
  if (typeof window === 'undefined') return '';
  const match = window.location.pathname.match(/^\/t\/([^/]+)/);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]).trim();
    } catch {
      return match[1].trim();
    }
  }
  return '';
}

function TechApp() {
  const token = readTechTokenFromPath();
  return <TechnicianPortalView token={token} />;
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary portalName="technician">
    <TechApp />
  </AppErrorBoundary>
);
