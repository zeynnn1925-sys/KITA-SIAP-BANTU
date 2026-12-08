import { Component, ErrorInfo, ReactNode } from 'react';
import { reportFrontendClientError } from '../lib/sentinelClient';

interface AppErrorBoundaryProps {
  children: ReactNode;
  portalName?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const portal = this.props.portalName ?? 'app';
    const message = error?.message ?? 'Unknown render error';
    const componentStack = info?.componentStack?.split('\n').slice(0, 4).join(' | ');
    console.error('[KSB-UI] Unhandled render error:', {
      portal,
      message,
      componentStack,
    });
    reportFrontendClientError({
      message,
      stack: componentStack || error?.stack,
      source: 'ErrorBoundary',
      route: `/${portal}`,
    });
  }

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="memphis-scope flex min-h-screen items-center justify-center bg-[var(--memphis-cream)] p-6 text-[var(--memphis-plum)]">
        <div
          className="w-full max-w-md rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-6"
          style={{ boxShadow: '6px 6px 0 0 var(--memphis-plum)' }}
          role="alert"
        >
          <div className="inline-block rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-2.5 py-1 font-mono text-xs font-bold">
            KITA SIAP BANTU
          </div>
          <h1
            className="mt-3 text-lg font-bold text-[var(--memphis-plum)]"
            style={{ fontFamily: 'var(--memphis-font-display)' }}
          >
            Terjadi kendala saat menampilkan halaman
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[var(--memphis-plum)]/85">
            Aplikasi mengalami gangguan tampilan sementara di browser Anda. Data di server tetap aman. Silakan muat ulang halaman untuk melanjutkan.
          </p>
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={this.handleReload}
              className="memphis-interactive memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)]"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      </div>
    );
  }
}
