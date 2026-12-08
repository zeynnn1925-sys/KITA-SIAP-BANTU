import { createRoot } from 'react-dom/client';
import App from '../App';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { installGlobalErrorTelemetry } from '../lib/sentinelClient';
import '../index.css';

installGlobalErrorTelemetry('admin');

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary portalName="admin">
    <App />
  </AppErrorBoundary>
);
