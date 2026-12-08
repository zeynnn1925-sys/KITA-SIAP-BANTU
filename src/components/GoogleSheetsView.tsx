import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FolderSearch,
  LogOut,
  Plus,
  RefreshCw,
  Server,
  Table,
  X,
} from 'lucide-react';
import {
  clearCachedToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
  type WorkspaceUser,
} from '../lib/googleAuth';
import {
  createKsbSpreadsheet,
  extractSpreadsheetId,
  getSpreadsheetMetadata,
  listDriveSpreadsheets,
  parseOrdersFromSheetRows,
  readSheetValues,
  syncKsbDataToSpreadsheet,
  WorkspaceAuthError,
  type DriveSpreadsheetFile,
  type SpreadsheetMetadata,
} from '../lib/googleSheetsApi';
import type {
  CustomerRecord,
  ServiceOrder,
  ServiceTariffCategory,
  SheetsMirrorStatus,
} from '../types';
import { toLocalDateISO } from '../utils/format';

interface GoogleSheetsViewProps {
  orders: ServiceOrder[];
  customers: CustomerRecord[];
  tariffs: ServiceTariffCategory[];
  sheetsMirror?: SheetsMirrorStatus | null;
  onRefreshSheetsMirror?: () => Promise<SheetsMirrorStatus | null>;
  onResyncSheetsMirror?: () => Promise<{
    ok: boolean;
    status?: SheetsMirrorStatus;
    error?: string;
  }>;
  onRetryFailedSheetsMirror?: () => Promise<{
    ok: boolean;
    requeuedCount?: number;
    status?: SheetsMirrorStatus;
    error?: string;
  }>;
  onImportOrdersFromSheet: (importedOrders: ServiceOrder[]) => Promise<void>;
  onToast: (text: string, tone?: 'ok' | 'err') => void;
}

type PendingAction =
  | { type: 'create_sheet'; title: string }
  | {
      type: 'push_sync';
      spreadsheetId: string;
      spreadsheetTitle: string;
    }
  | {
      type: 'pull_import';
      spreadsheetTitle: string;
      tabTitle: string;
      parsedOrders: ServiceOrder[];
      skippedCount: number;
    };

export function GoogleSheetsView({
  orders,
  customers,
  tariffs,
  sheetsMirror,
  onRefreshSheetsMirror,
  onResyncSheetsMirror,
  onRetryFailedSheetsMirror,
  onImportOrdersFromSheet,
  onToast,
}: GoogleSheetsViewProps) {
  const [mirrorSyncing, setMirrorSyncing] = useState(false);

  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [token, setToken] = useState<string | null>(() => getAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [driveSearch, setDriveSearch] = useState('');
  const [loadingDrive, setLoadingDrive] = useState(false);

  const [manualIdInput, setManualIdInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState(
    `KITA SIAP BANTU — Operasional & CRM (${toLocalDateISO()})`
  );

  const [activeSheet, setActiveSheet] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('');
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  useEffect(() => {
    onRefreshSheetsMirror?.();
  }, [onRefreshSheetsMirror]);

  const handleServerResync = async () => {
    if (!onResyncSheetsMirror) return;
    setMirrorSyncing(true);
    const res = await onResyncSheetsMirror();
    setMirrorSyncing(false);
    if (res.ok) {
      onToast('Sinkronisasi ulang Google Sheets Mirror selesai dijalankan.');
    } else {
      onToast(res.error || 'Gagal menjalankan sync ulang server.', 'err');
    }
  };

  const handleRetryFailedMirror = async () => {
    if (!onRetryFailedSheetsMirror) return;
    setMirrorSyncing(true);
    const res = await onRetryFailedSheetsMirror();
    setMirrorSyncing(false);
    if (res.ok) {
      onToast(
        `${res.requeuedCount ?? 0} antrean mirror yang gagal diproses ulang.`
      );
    } else {
      onToast(
        res.error || 'Gagal memproses ulang antrean mirror yang gagal.',
        'err'
      );
    }
  };

  useEffect(() => {
    const unsub = initAuth(
      (authUser, accessToken) => {
        setUser(authUser);
        setToken(accessToken);
        setNeedsAuth(false);
      },
      () => {
        setToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsub();
  }, []);

  const handleAuthError = useCallback(
    (err: unknown) => {
      if (err instanceof WorkspaceAuthError) {
        clearCachedToken();
        setToken(null);
        setNeedsAuth(true);
      }
      onToast(
        err instanceof Error ? err.message : 'Terjadi kesalahan pada Google API.',
        'err'
      );
    },
    [onToast]
  );

  const loadDriveFiles = useCallback(
    async (accessToken: string, q = '') => {
      setLoadingDrive(true);
      try {
        const files = await listDriveSpreadsheets(accessToken, q);
        setDriveFiles(files);
      } catch (err) {
        handleAuthError(err);
      } finally {
        setLoadingDrive(false);
      }
    },
    [handleAuthError]
  );

  useEffect(() => {
    if (token && !needsAuth) {
      loadDriveFiles(token, '');
    }
  }, [token, needsAuth, loadDriveFiles]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setUser(res.user);
        setToken(res.accessToken);
        setNeedsAuth(false);
        onToast(`Terhubung dengan akun ${res.user.email ?? 'Google'}.`);
      }
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Gagal masuk dengan Google.',
        'err'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setDriveFiles([]);
    setActiveSheet(null);
    setPreviewRows([]);
    onToast('Sesi Google Workspace ditutup.');
  };

  const openSpreadsheet = async (rawIdOrUrl: string) => {
    const activeToken = getAccessToken() || token;
    if (!activeToken) {
      setNeedsAuth(true);
      return;
    }
    const id = extractSpreadsheetId(rawIdOrUrl);
    if (!id) {
      onToast('Masukkan ID atau URL Google Spreadsheet yang valid.', 'err');
      return;
    }

    setLoadingSheet(true);
    try {
      const meta = await getSpreadsheetMetadata(activeToken, id);
      setActiveSheet(meta);
      const firstTab = meta.sheets[0]?.title ?? '';
      setSelectedTab(firstTab);
      if (firstTab) {
        const rows = await readSheetValues(activeToken, meta.spreadsheetId, firstTab);
        setPreviewRows(rows);
      } else {
        setPreviewRows([]);
      }
      onToast(`Spreadsheet "${meta.title}" berhasil dibuka.`);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleSelectTab = async (tabTitle: string) => {
    const activeToken = getAccessToken() || token;
    if (!activeToken || !activeSheet) return;
    setSelectedTab(tabTitle);
    setLoadingSheet(true);
    try {
      const rows = await readSheetValues(
        activeToken,
        activeSheet.spreadsheetId,
        tabTitle
      );
      setPreviewRows(rows);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoadingSheet(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingAction) return;
    const activeToken = getAccessToken() || token;
    if (!activeToken) {
      setPendingAction(null);
      setNeedsAuth(true);
      return;
    }

    setSyncing(true);
    try {
      const productionOrders = orders.filter((o) => !o.isTest);
      if (pendingAction.type === 'create_sheet') {
        const created = await createKsbSpreadsheet(
          activeToken,
          pendingAction.title
        );
        const synced = await syncKsbDataToSpreadsheet({
          accessToken: activeToken,
          spreadsheetId: created.spreadsheetId,
          orders: productionOrders,
          customers,
          tariffs,
        });
        setActiveSheet(synced);
        setSelectedTab('Orders');
        const rows = await readSheetValues(
          activeToken,
          synced.spreadsheetId,
          'Orders'
        );
        setPreviewRows(rows);
        loadDriveFiles(activeToken, driveSearch);
        onToast(`Spreadsheet baru "${synced.title}" dibuat dan disinkronkan.`);
      } else if (pendingAction.type === 'push_sync') {
        const synced = await syncKsbDataToSpreadsheet({
          accessToken: activeToken,
          spreadsheetId: pendingAction.spreadsheetId,
          orders: productionOrders,
          customers,
          tariffs,
        });
        setActiveSheet(synced);
        const targetTab = synced.sheets.some((s) => s.title === selectedTab)
          ? selectedTab
          : 'Orders';
        setSelectedTab(targetTab);
        const rows = await readSheetValues(
          activeToken,
          synced.spreadsheetId,
          targetTab
        );
        setPreviewRows(rows);
        onToast(
          `Sinkronisasi selesai: ${productionOrders.length} order produksi & ${customers.length} pelanggan tertulis ke Google Sheets.`
        );
      } else if (pendingAction.type === 'pull_import') {
        await onImportOrdersFromSheet(pendingAction.parsedOrders);
        onToast(
          `Berhasil menggabungkan ${pendingAction.parsedOrders.length} order dari tab "${pendingAction.tabTitle}" ke SQLite tanpa menghapus data yang ada.`
        );
      }
      setPendingAction(null);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setSyncing(false);
    }
  };

  const handlePreparePullImport = () => {
    if (!activeSheet || !selectedTab) return;
    const { validOrders, skippedCount } = parseOrdersFromSheetRows(
      previewRows,
      tariffs
    );
    if (validOrders.length === 0) {
      onToast(
        'Tidak ditemukan baris order valid pada tab ini (pastikan header memiliki kolom Nama Pelanggan & No WhatsApp).',
        'err'
      );
      return;
    }
    setPendingAction({
      type: 'pull_import',
      spreadsheetTitle: activeSheet.title,
      tabTitle: selectedTab,
      parsedOrders: validOrders,
      skippedCount,
    });
  };

  return (
    <div className="space-y-6">
      {/* Server-Side One-Way Google Sheets Mirror Status (Service Account) */}
      <section className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 shadow-[6px_6px_0_0_var(--memphis-plum)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]">
              <Server className="h-5 w-5 text-[var(--memphis-plum)]" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-mono text-base font-bold text-[var(--memphis-plum)]">
                  Mirror Otomatis Satu Arah (Server → Google Sheets)
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border-2 px-2 py-0.5 font-mono text-[11px] font-bold ${
                    sheetsMirror?.configured
                      ? 'border-[var(--memphis-plum)] bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                      : 'border-[var(--memphis-pink)] bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                  }`}
                >
                  {sheetsMirror?.configured ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Aktif (Service Account)</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5 text-[var(--memphis-pink)]" />
                      <span>Belum Dikonfigurasi di Env Server</span>
                    </>
                  )}
                </span>
              </div>
              <p className="memphis-body-measure mt-1 text-xs font-medium text-[var(--memphis-plum)]/85">
                Setiap order masuk dari publik, webhook, atau admin otomatis masuk antrean sinkronisasi server menggunakan kredensial{' '}
                <code className="font-mono font-bold">GOOGLE_SERVICE_ACCOUNT_JSON</code> dan{' '}
                <code className="font-mono font-bold">KSB_SHEETS_SPREADSHEET_ID</code>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRefreshSheetsMirror && (
              <button
                type="button"
                onClick={() => onRefreshSheetsMirror()}
                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Cek Status</span>
              </button>
            )}
            {onRetryFailedSheetsMirror && (sheetsMirror?.failedCount ?? 0) > 0 && (
              <button
                type="button"
                disabled={mirrorSyncing || !sheetsMirror?.configured}
                onClick={handleRetryFailedMirror}
                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-yellow)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-pink)] disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Coba Lagi Gagal ({sheetsMirror?.failedCount ?? 0})</span>
              </button>
            )}
            {onResyncSheetsMirror && (
              <button
                type="button"
                disabled={mirrorSyncing || !sheetsMirror?.configured}
                onClick={handleServerResync}
                className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)] disabled:opacity-50"
              >
                <ArrowUpFromLine className="h-4 w-4" />
                <span>{mirrorSyncing ? 'Menyinkronkan...' : 'Sync Ulang Semua'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/20 p-3">
            <div className="font-mono text-[10px] font-bold uppercase text-[var(--memphis-plum)]/75">
              Spreadsheet & Tab
            </div>
            <div className="mt-1 truncate font-mono text-xs font-bold text-[var(--memphis-plum)]">
              {sheetsMirror?.spreadsheetId ? `${sheetsMirror.tabName} (${sheetsMirror.spreadsheetId.slice(0, 12)}…)` : '-'}
            </div>
          </div>

          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/25 p-3">
            <div className="font-mono text-[10px] font-bold uppercase text-[var(--memphis-plum)]/75">
              Service Account
            </div>
            <div className="mt-1 truncate font-mono text-xs font-bold text-[var(--memphis-plum)]">
              {sheetsMirror?.serviceAccountEmail || 'Belum diset'}
            </div>
          </div>

          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3">
            <div className="font-mono text-[10px] font-bold uppercase text-[var(--memphis-plum)]/75">
              Antrean / Gagal
            </div>
            <div className="mt-1 font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums">
              Pending: {sheetsMirror?.pendingCount ?? 0} · Gagal: {sheetsMirror?.failedCount ?? 0}
            </div>
          </div>

          <div className="rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-3">
            <div className="font-mono text-[10px] font-bold uppercase text-[var(--memphis-plum)]/75">
              Sinkronisasi Terakhir
            </div>
            <div className="mt-1 truncate font-mono text-xs font-bold text-[var(--memphis-plum)] tabular-nums">
              {sheetsMirror?.lastSuccessAt ? sheetsMirror.lastSuccessAt.replace('T', ' ').slice(0, 19) : 'Belum pernah'}
            </div>
          </div>
        </div>

        {sheetsMirror?.lastError && (
          <div className="mt-3 rounded-xl border-2 border-[var(--memphis-pink)] bg-[var(--memphis-plum)] px-3.5 py-2 font-mono text-xs font-bold text-[var(--memphis-yellow)]">
            Error Mirror Terakhir: {sheetsMirror.lastError}
          </div>
        )}
      </section>

      {/* Auth Card */}
      <section className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] p-5 shadow-[6px_6px_0_0_var(--memphis-plum)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-mono text-base font-bold text-[var(--memphis-plum)]">
              Koneksi Google Sheets & Google Drive
            </h2>
            <p className="memphis-body-measure mt-1 text-xs font-medium text-[var(--memphis-plum)]/90">
              {needsAuth || !token
                ? 'Masuk dengan akun Google Anda untuk membaca, membuat, atau menyinkronkan spreadsheet operasional.'
                : `Terhubung sebagai ${user?.displayName || user?.email || 'Akun Google'} (${user?.email ?? ''}). Token sesi hanya disimpan di memori browser.`}
            </p>
          </div>

          {needsAuth || !token ? (
            <button
              type="button"
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="gsi-material-button memphis-focus"
            >
              <div className="gsi-material-button-state" />
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {isLoggingIn ? 'Menghubungkan...' : 'Sign in with Google'}
                </span>
                <span style={{ display: 'none' }}>Sign in with Google</span>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              {user?.photoURL && (
                <img
                  src={user.photoURL}
                  alt={user.displayName ?? 'Profil Google'}
                  referrerPolicy="no-referrer"
                  className="h-11 w-11 rounded-full border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] shadow-[2px_2px_0_0_var(--memphis-plum)]"
                />
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
              >
                <LogOut className="h-4 w-4" />
                <span>Putuskan Akun</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {!needsAuth && token && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left Panel: Drive Browser + Create New Sheet */}
          <div className="space-y-4 xl:col-span-4">
            {/* Create New KSB Sheet */}
            <div className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-4 shadow-[5px_5px_0_0_var(--memphis-plum)]">
              <div className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                Buat Spreadsheet Baru untuk KITA SIAP BANTU
              </div>
              <p className="mt-1 text-xs text-[var(--memphis-plum)]/80">
                Membuat file Google Sheets baru berisi tab Orders, Pelanggan_CRM, dan Master_Tarif.
              </p>
              <div className="mt-3 space-y-2.5">
                <input
                  type="text"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  placeholder="Nama spreadsheet baru"
                  className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-semibold text-[var(--memphis-plum)]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPendingAction({
                      type: 'create_sheet',
                      title:
                        newSheetTitle.trim() ||
                        `KITA SIAP BANTU (${toLocalDateISO()})`,
                    })
                  }
                  className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-3 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-pink)]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Buat & Sinkronkan Spreadsheet</span>
                </button>
              </div>
            </div>

            {/* Open by URL / ID */}
            <div className="rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 p-4 shadow-[5px_5px_0_0_var(--memphis-plum)]">
              <div className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                Buka via Link atau ID Spreadsheet
              </div>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  value={manualIdInput}
                  onChange={(e) => setManualIdInput(e.target.value)}
                  placeholder="Tempel URL atau Spreadsheet ID..."
                  className="h-11 flex-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 font-mono text-xs font-semibold text-[var(--memphis-plum)]"
                />
                <button
                  type="button"
                  onClick={() => openSpreadsheet(manualIdInput)}
                  className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
                >
                  Buka
                </button>
              </div>
            </div>

            {/* Drive Spreadsheets List */}
            <div className="overflow-hidden rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] shadow-[5px_5px_0_0_var(--memphis-plum)]">
              <div className="border-b-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]/30 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                    Spreadsheet di Google Drive
                  </span>
                  <button
                    type="button"
                    onClick={() => loadDriveFiles(token, driveSearch)}
                    className="memphis-interactive memphis-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)]"
                    aria-label="Muat ulang daftar Drive"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${loadingDrive ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <div className="relative flex-1">
                    <FolderSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--memphis-plum)]" />
                    <input
                      type="text"
                      value={driveSearch}
                      onChange={(e) => setDriveSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') loadDriveFiles(token, driveSearch);
                      }}
                      placeholder="Filter nama file Drive..."
                      className="h-11 w-full rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] pl-9 pr-3 text-xs font-semibold text-[var(--memphis-plum)]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => loadDriveFiles(token, driveSearch)}
                    className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]"
                  >
                    Cari
                  </button>
                </div>
              </div>

              <div className="max-h-72 divide-y-2 divide-[var(--memphis-plum)]/30 overflow-y-auto">
                {loadingDrive && driveFiles.length === 0 ? (
                  <div className="p-4 text-center text-xs font-semibold text-[var(--memphis-plum)]">
                    Memuat daftar spreadsheet dari Google Drive...
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="p-4 text-center text-xs font-semibold text-[var(--memphis-plum)]/75">
                    Tidak ada spreadsheet yang ditemukan.
                  </div>
                ) : (
                  driveFiles.map((file) => {
                    const isSelected = activeSheet?.spreadsheetId === file.id;
                    return (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => openSpreadsheet(file.id)}
                        className={`memphis-focus flex min-h-[44px] w-full items-start gap-2.5 px-4 py-3 text-left transition-colors ${
                          isSelected
                            ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)]'
                            : 'hover:bg-[var(--memphis-mint)]/20'
                        }`}
                      >
                        <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-[var(--memphis-plum)]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-[var(--memphis-plum)]">
                            {file.name}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] font-semibold text-[var(--memphis-plum)]/75">
                            Diubah: {file.modifiedTime.slice(0, 10)}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Right Panel: Active Spreadsheet Inspector & Two-Way Sync */}
          <div className="xl:col-span-8">
            {!activeSheet ? (
              <div className="memphis-pattern-dots flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border-[2.5px] border-[var(--memphis-plum)] p-8 text-center shadow-[6px_6px_0_0_var(--memphis-plum)]">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] shadow-[4px_4px_0_0_var(--memphis-pink)]">
                  <Table className="h-8 w-8 text-[var(--memphis-plum)]" />
                </div>
                <p className="mt-4 font-mono text-base font-bold text-[var(--memphis-plum)]">
                  Pilih atau Buat Google Spreadsheet
                </p>
                <p className="memphis-body-measure mt-1.5 text-xs font-medium text-[var(--memphis-plum)]/85">
                  Pilih file dari daftar Google Drive di sebelah kiri, tempel link spreadsheet, atau buat file baru untuk menyinkronkan data Order, CRM Pelanggan, dan Master Tarif.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] shadow-[6px_6px_0_0_var(--memphis-plum)]">
                {/* Active Sheet Header */}
                <div className="border-b-[2.5px] border-[var(--memphis-plum)] bg-[var(--memphis-mint)]/25 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-mono text-base font-bold text-[var(--memphis-plum)]">
                          {activeSheet.title}
                        </h3>
                        <a
                          href={activeSheet.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 text-xs font-bold text-[var(--memphis-plum)] shadow-[2px_2px_0_0_var(--memphis-plum)]"
                        >
                          <span>Buka di Sheets</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                      <div className="mt-1 font-mono text-xs font-semibold text-[var(--memphis-plum)]/75">
                        ID: {activeSheet.spreadsheetId}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePreparePullImport}
                        disabled={loadingSheet || previewRows.length < 2}
                        className="memphis-interactive memphis-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3.5 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)] disabled:opacity-40 whitespace-nowrap"
                      >
                        <ArrowDownToLine className="h-4 w-4" />
                        <span>Impor Tab Ini ke SQLite</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPendingAction({
                            type: 'push_sync',
                            spreadsheetId: activeSheet.spreadsheetId,
                            spreadsheetTitle: activeSheet.title,
                          })
                        }
                        className="memphis-interactive memphis-focus-on-dark inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-xs font-bold text-[var(--memphis-yellow)] shadow-[4px_4px_0_0_var(--memphis-pink)] whitespace-nowrap"
                      >
                        <ArrowUpFromLine className="h-4 w-4" />
                        <span>Sinkronkan Data KSB ke Sheets</span>
                      </button>
                    </div>
                  </div>

                  {/* Dynamic Sheet Tab Selector */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t-2 border-[var(--memphis-plum)]/30 pt-3">
                    <span className="mr-1 font-mono text-xs font-bold text-[var(--memphis-plum)]">
                      Tab Sheet:
                    </span>
                    {activeSheet.sheets.map((tab) => {
                      const active = selectedTab === tab.title;
                      return (
                        <button
                          key={tab.sheetId}
                          type="button"
                          onClick={() => handleSelectTab(tab.title)}
                          className={`memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] px-3.5 text-xs font-bold ${
                            active
                              ? 'bg-[var(--memphis-yellow)] text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]'
                              : 'bg-[var(--memphis-cream)] text-[var(--memphis-plum)] hover:bg-[var(--memphis-mint)]/35'
                          }`}
                        >
                          {tab.title}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Sheet Data Preview Table */}
                {loadingSheet ? (
                  <div className="p-10 text-center text-xs font-bold text-[var(--memphis-plum)]">
                    Membaca isi tab "{selectedTab}" dari Google Sheets...
                  </div>
                ) : previewRows.length === 0 ? (
                  <div className="p-10 text-center text-xs font-bold text-[var(--memphis-plum)]/80">
                    Tab "{selectedTab}" masih kosong. Klik "Sinkronkan Data KSB ke Sheets" untuk mengisi data operasional.
                  </div>
                ) : (
                  <div className="max-h-[520px] overflow-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 bg-[var(--memphis-yellow)]">
                        <tr className="border-b-2 border-[var(--memphis-plum)] text-[var(--memphis-plum)]">
                          <th className="w-10 border-r-2 border-[var(--memphis-plum)] px-2.5 py-2.5 text-center font-mono text-[11px] font-bold">
                            #
                          </th>
                          {previewRows[0].map((cell, cIdx) => (
                            <th
                              key={cIdx}
                              className="whitespace-nowrap border-r-2 border-[var(--memphis-plum)] px-3 py-2.5 font-mono font-bold"
                            >
                              {cell || `Kolom ${cIdx + 1}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y-2 divide-[var(--memphis-plum)]/25">
                        {previewRows.slice(1, 101).map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="hover:bg-[var(--memphis-mint)]/15"
                          >
                            <td className="border-r-2 border-[var(--memphis-plum)]/35 bg-[var(--memphis-yellow)]/20 px-2.5 py-2 text-center font-mono text-[11px] font-bold text-[var(--memphis-plum)] tabular-nums">
                              {rIdx + 2}
                            </td>
                            {previewRows[0].map((_, cIdx) => (
                              <td
                                key={cIdx}
                                className="max-w-[220px] truncate border-r-2 border-[var(--memphis-plum)]/25 px-3 py-2 font-medium text-[var(--memphis-plum)]"
                              >
                                {row[cIdx] ?? ''}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mandatory Explicit User Confirmation Dialog for Mutating Operations */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            className="fixed inset-0 bg-[var(--memphis-plum)]/55"
            onClick={() => !syncing && setPendingAction(null)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-cream)] p-5 shadow-[8px_8px_0_0_var(--memphis-pink)]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-yellow)]">
                  <AlertTriangle className="h-5 w-5 text-[var(--memphis-plum)]" />
                </span>
                <h3 className="font-mono text-sm font-bold text-[var(--memphis-plum)]">
                  {pendingAction.type === 'create_sheet' &&
                    'Konfirmasi Pembuatan Google Spreadsheet'}
                  {pendingAction.type === 'push_sync' &&
                    'Konfirmasi Pembaruan Data Google Sheets'}
                  {pendingAction.type === 'pull_import' &&
                    'Konfirmasi Impor Data ke Database SQLite'}
                </h3>
              </div>
              <button
                type="button"
                disabled={syncing}
                onClick={() => setPendingAction(null)}
                className="memphis-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)] hover:bg-[var(--memphis-yellow)]"
                aria-label="Tutup dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="memphis-body-measure mt-3 space-y-2 text-xs leading-relaxed text-[var(--memphis-plum)]">
              {pendingAction.type === 'create_sheet' && (
                <p>
                  Sistem akan membuat spreadsheet baru berjudul{' '}
                  <strong className="font-bold">"{pendingAction.title}"</strong>{' '}
                  di Google Drive Anda dan langsung menuliskan{' '}
                  <strong className="font-mono font-bold">
                    {orders.length} order
                  </strong>
                  ,{' '}
                  <strong className="font-mono font-bold">
                    {customers.length} pelanggan CRM
                  </strong>
                  , serta{' '}
                  <strong className="font-mono font-bold">
                    {tariffs.length} kategori tarif
                  </strong>
                  .
                </p>
              )}

              {pendingAction.type === 'push_sync' && (
                <p>
                  Operasi ini akan menghapus dan menimpa isi tab{' '}
                  <strong className="font-mono font-bold">Orders</strong> (
                  {orders.length} baris),{' '}
                  <strong className="font-mono font-bold">Pelanggan_CRM</strong>{' '}
                  ({customers.length} baris), dan{' '}
                  <strong className="font-mono font-bold">Master_Tarif</strong> (
                  {tariffs.length} kategori) pada spreadsheet{' '}
                  <strong className="font-bold">
                    "{pendingAction.spreadsheetTitle}"
                  </strong>
                  .
                </p>
              )}

              {pendingAction.type === 'pull_import' && (
                <p>
                  Operasi ini akan menggabungkan (merge/upsert){' '}
                  <strong className="font-mono font-bold">
                    {pendingAction.parsedOrders.length} order valid
                  </strong>{' '}
                  dari tab{' '}
                  <strong className="font-mono font-bold">
                    {pendingAction.tabTitle}
                  </strong>{' '}
                  pada spreadsheet "{pendingAction.spreadsheetTitle}" ke database
                  SQLite tanpa menghapus pelanggan, foto lapangan, kode lacak, atau
                  penugasan teknisi yang sudah ada
                  {pendingAction.skippedCount > 0
                    ? ` (${pendingAction.skippedCount} baris dilewati karena nama/WA kosong).`
                    : '.'}
                </p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={syncing}
                onClick={() => setPendingAction(null)}
                className="memphis-interactive memphis-focus min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-4 text-xs font-bold text-[var(--memphis-plum)] shadow-[3px_3px_0_0_var(--memphis-plum)]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={syncing}
                onClick={executeConfirmedAction}
                className="memphis-interactive memphis-focus-on-dark min-h-[44px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 text-xs font-bold text-[var(--memphis-yellow)] shadow-[4px_4px_0_0_var(--memphis-pink)] disabled:opacity-60"
              >
                {syncing ? 'Memproses...' : 'Konfirmasi & Lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
