import { createRoot } from 'react-dom/client';
import { TechnicianPortalView } from '../components/TechnicianPortalView';
import '../index.css';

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

createRoot(document.getElementById('root')!).render(<TechApp />);
