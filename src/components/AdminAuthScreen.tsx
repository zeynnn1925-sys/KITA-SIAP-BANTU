import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { AdminAuthState } from '../types';
import { KsbBrandMark } from './icons/KsbIcons';
import {
  MemphisDotCluster,
  MemphisTriangleCluster,
} from './MemphisShowcase';

interface AdminAuthScreenProps {
  authState: Exclude<AdminAuthState, 'authenticated'>;
  requiresBootstrapToken?: boolean;
  authConnectionError?: boolean;
  onRetryConnection?: () => void;
  onSetupPasscode: (
    passcode: string,
    remember?: boolean,
    bootstrapToken?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onLogin: (
    passcode: string,
    remember?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function AdminAuthScreen({
  authState,
  requiresBootstrapToken = false,
  authConnectionError = false,
  onRetryConnection,
  onSetupPasscode,
  onLogin,
}: AdminAuthScreenProps) {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [bootstrapToken, setBootstrapToken] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [rememberSession, setRememberSession] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const trimmedPass = passcode.trim();
  const trimmedConfirm = confirmPasscode.trim();
  const trimmedBootstrap = bootstrapToken.trim();
  const meetsLength = trimmedPass.length >= 8 && trimmedPass.length <= 128;
  const confirmMatches = trimmedConfirm.length > 0 && trimmedPass === trimmedConfirm;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (authState === 'needs_setup') {
      if (requiresBootstrapToken && !trimmedBootstrap) {
        setErrorMsg('Masukkan Token Bootstrap Server untuk aktivasi awal.');
        return;
      }
      if (trimmedPass.length < 8 || trimmedPass.length > 128) {
        setErrorMsg('Passcode admin minimal 8 karakter (maksimal 128 karakter).');
        return;
      }
      if (trimmedPass !== trimmedConfirm) {
        setErrorMsg('Konfirmasi passcode tidak sama.');
        return;
      }
      setSubmitting(true);
      const res = await onSetupPasscode(
        trimmedPass,
        rememberSession,
        requiresBootstrapToken ? trimmedBootstrap : undefined
      );
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(res.error || 'Gagal menyimpan passcode.');
      } else {
        setPasscode('');
        setConfirmPasscode('');
        setBootstrapToken('');
      }
      return;
    }

    if (!trimmedPass) {
      setErrorMsg('Masukkan passcode admin.');
      return;
    }
    setSubmitting(true);
    const res = await onLogin(trimmedPass, rememberSession);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Passcode salah');
    } else {
      setPasscode('');
    }
  };

  return (
    <div
      className="memphis-scope memphis-pattern-dots flex min-h-screen flex-col items-center justify-center overflow-x-hidden p-4 text-[var(--memphis-plum)]"
      style={{
        backgroundColor: 'var(--memphis-cream)',
        fontFamily: 'var(--memphis-font-body)',
      }}
    >
      <div className="relative w-full max-w-md">
        <MemphisTriangleCluster className="pointer-events-none absolute -right-4 -top-6 h-16 w-16 rotate-12" />
        <MemphisDotCluster className="pointer-events-none -bottom-5 -left-5 absolute h-12 w-12" />

        <div
          className="relative z-10 overflow-hidden rounded-[22px] border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-6 sm:p-7"
          style={{ boxShadow: 'var(--memphis-shadow-lg)' }}
        >
          <div className="flex items-center justify-between gap-3 border-b-[2.5px] border-[var(--memphis-plum)] pb-4">
            <div className="flex items-center gap-3">
              <span
                className="flex h-12 w-[74px] shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-1"
                style={{
                  boxShadow: '3px 3px 0 0 var(--memphis-plum)',
                  transform: 'rotate(-2deg)',
                }}
              >
                <KsbBrandMark className="h-full w-full" />
              </span>
              <h1
                className="text-lg font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                KITA SIAP BANTU
              </h1>
            </div>

            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]">
              <Lock className="h-5 w-5" />
            </span>
          </div>

          {authState === 'loading' ? (
            <div className="py-10 text-center">
              <div
                className="inline-block rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)] px-4 py-2 text-xs font-bold text-[var(--memphis-plum)]"
                style={{ fontFamily: 'var(--memphis-font-display)' }}
              >
                Memeriksa sesi admin...
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {authConnectionError && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-yellow)] px-3.5 py-2.5 text-xs font-bold text-[var(--memphis-plum)]">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-[var(--memphis-pink)]" />
                    <span>Koneksi ke server otentikasi terganggu.</span>
                  </div>
                  {onRetryConnection && (
                    <button
                      type="button"
                      onClick={onRetryConnection}
                      className="memphis-focus inline-flex min-h-[36px] items-center gap-1 rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-2.5 text-xs font-bold text-[var(--memphis-plum)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Muat Ulang</span>
                    </button>
                  )}
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3.5 py-2.5 text-xs font-bold text-[var(--memphis-yellow)]"
                >
                  {errorMsg}
                </div>
              )}

              <div>
                <label
                  htmlFor="ksb-admin-passcode"
                  className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]"
                >
                  {authState === 'needs_setup'
                    ? 'Buat Passcode Admin (min. 8 karakter)'
                    : 'Passcode Admin'}
                </label>
                <div className="relative flex items-center">
                  <input
                    id="ksb-admin-passcode"
                    type={showPasscode ? 'text' : 'password'}
                    autoFocus
                    autoComplete={
                      authState === 'needs_setup' ? 'new-password' : 'current-password'
                    }
                    required
                    value={passcode}
                    onChange={(e) => {
                      setPasscode(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder={
                      authState === 'needs_setup'
                        ? 'Minimal 8 karakter...'
                        : 'Masukkan passcode admin...'
                    }
                    className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] pl-3.5 pr-12 font-mono text-sm font-bold text-[var(--memphis-plum)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((p) => !p)}
                    className="memphis-focus absolute right-1 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--memphis-plum)]"
                    aria-label={showPasscode ? 'Sembunyikan passcode' : 'Lihat passcode'}
                  >
                    {showPasscode ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {authState === 'needs_setup' && (
                <>
                  {requiresBootstrapToken && (
                    <div>
                      <label
                        htmlFor="ksb-admin-bootstrap-token"
                        className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]"
                      >
                        Token Bootstrap Server (KSB_ADMIN_BOOTSTRAP_TOKEN)
                      </label>
                      <input
                        id="ksb-admin-bootstrap-token"
                        type={showPasscode ? 'text' : 'password'}
                        required
                        value={bootstrapToken}
                        onChange={(e) => {
                          setBootstrapToken(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder="Masukkan token bootstrap server..."
                        className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 font-mono text-sm font-bold text-[var(--memphis-plum)]"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="ksb-admin-passcode-confirm"
                      className="mb-1 block text-xs font-bold text-[var(--memphis-plum)]"
                    >
                      Ulangi Passcode Admin
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="ksb-admin-passcode-confirm"
                        type={showPasscode ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPasscode}
                        onChange={(e) => {
                          setConfirmPasscode(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder="Ketik ulang passcode..."
                        className="memphis-focus min-h-[44px] w-full rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] pl-3.5 pr-12 font-mono text-sm font-bold text-[var(--memphis-plum)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((p) => !p)}
                        className="memphis-focus absolute right-1 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--memphis-plum)]"
                        aria-label={
                          showPasscode ? 'Sembunyikan konfirmasi' : 'Lihat konfirmasi'
                        }
                      >
                        {showPasscode ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border-2 border-[var(--memphis-plum)] px-2.5 py-1 ${
                        meetsLength
                          ? 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                          : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]/70'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Min. 8 karakter</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border-2 border-[var(--memphis-plum)] px-2.5 py-1 ${
                        confirmMatches
                          ? 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                          : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)]/70'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Konfirmasi cocok</span>
                    </span>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--memphis-plum)]">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(e) => setRememberSession(e.target.checked)}
                    className="h-4 w-4 accent-[var(--memphis-plum)]"
                  />
                  <span>Tetap masuk 24 jam</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="memphis-interactive memphis-focus-on-dark flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-sm font-bold text-[var(--memphis-yellow)] disabled:opacity-50"
                style={{
                  fontFamily: 'var(--memphis-font-display)',
                  boxShadow: '4px 4px 0 0 var(--memphis-pink)',
                }}
              >
                <Lock className="h-4 w-4" />
                <span>
                  {submitting
                    ? 'Memverifikasi...'
                    : authState === 'needs_setup'
                      ? 'Simpan & Masuk'
                      : 'Masuk'}
                </span>
              </button>

              <p className="pt-1 text-center text-xs font-medium text-[var(--memphis-plum)]/75">
                Hubungi pemilik sistem
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
