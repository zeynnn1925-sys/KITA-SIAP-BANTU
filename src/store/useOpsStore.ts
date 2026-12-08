import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_MASTER_TARIFFS } from '../utils/defaultCatalog';
import {
  AdisAuditReport,
  AdminAuthState,
  AuditEventRecord,
  DailyBackupInfo,
  IncomingOrderAlert,
  LeadSource,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ServiceCategoryId,
  ServiceIconKey,
  ServiceOrder,
  ServiceTariffCategory,
  SheetsMirrorStatus,
  SystemSettings,
  Technician,
} from '../types';
import { buildCustomerRecords, computeAnalytics } from '../utils/crm';
import { toLocalDateISO } from '../utils/format';

const TARIFFS_STORAGE_KEY = 'ksb_ops_tariffs_v1';

function normalizeOrderDefaults(o: ServiceOrder): ServiceOrder {
  const total = Math.max(0, Math.round(o.totalPrice || 0));
  const paymentStatus: PaymentStatus =
    o.paymentStatus ?? (o.status === 'Selesai' ? 'Lunas' : 'Belum Bayar');
  const paymentMethod: PaymentMethod = o.paymentMethod ?? 'Transfer Bank';
  const paidAmount =
    paymentStatus === 'Lunas'
      ? total
      : paymentStatus === 'Belum Bayar'
        ? 0
        : Math.min(total, Math.max(0, Math.round(o.paidAmount ?? 0)));

  return {
    ...o,
    technicianId: o.technicianId ?? null,
    technicianName: o.technicianName ?? null,
    operationalCost: Math.max(0, Math.round(o.operationalCost ?? 0)),
    technicianFee: Math.max(0, Math.round(o.technicianFee ?? 0)),
    beforePhotos: Array.isArray(o.beforePhotos) ? o.beforePhotos : [],
    afterPhotos: Array.isArray(o.afterPhotos) ? o.afterPhotos : [],
    fieldReportNotes: o.fieldReportNotes ?? '',
    techPortalToken: o.techPortalToken,
    trackingCode: o.trackingCode,
    paymentStatus,
    paymentMethod,
    paidAmount,
  };
}

function normalizeTariffDefaults(
  t: Partial<ServiceTariffCategory> & { id: string },
  idx: number
): ServiceTariffCategory {
  const fallback = DEFAULT_MASTER_TARIFFS.find((d) => d.id === t.id);
  return {
    id: t.id,
    code: t.code ?? fallback?.code ?? String(idx + 1).padStart(2, '0'),
    name: t.name ?? fallback?.name ?? t.id,
    shortName: t.shortName ?? fallback?.shortName ?? t.name ?? t.id,
    description:
      t.description ??
      fallback?.description ??
      'Layanan profesional bergaransi dari tim KITA SIAP BANTU.',
    iconKey: (t.iconKey ?? fallback?.iconKey ?? 'sparkles') as ServiceIconKey,
    specLabel: t.specLabel ?? fallback?.specLabel ?? 'Paket / Ukuran',
    conditionLabel: t.conditionLabel ?? fallback?.conditionLabel ?? 'Kondisi Awal',
    repeatCycleDays: Math.max(1, Math.round(t.repeatCycleDays ?? fallback?.repeatCycleDays ?? 90)),
    isCustom: Boolean(t.isCustom ?? fallback?.isCustom ?? false),
    isActive: t.isActive !== undefined ? Boolean(t.isActive) : true,
    showOnPublic: t.showOnPublic !== undefined ? Boolean(t.showOnPublic) : true,
    sortOrder: typeof t.sortOrder === 'number' ? t.sortOrder : (fallback?.sortOrder ?? idx + 1),
    specs:
      Array.isArray(t.specs) && t.specs.length > 0
        ? t.specs
        : fallback?.specs ?? [
            { id: `${t.id}_std`, label: 'Paket Standar', basePrice: 150000 },
          ],
    conditions:
      Array.isArray(t.conditions) && t.conditions.length > 0
        ? t.conditions
        : fallback?.conditions ?? [
            { id: `${t.id}_normal`, label: 'Kondisi Normal', extraCost: 0 },
          ],
  };
}

function loadTariffsFromStorage(): ServiceTariffCategory[] {
  try {
    const raw = localStorage.getItem(TARIFFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length >= 1) {
        return parsed.map((t, idx) => normalizeTariffDefaults(t, idx));
      }
    }
  } catch {
    // Fallback to default tariffs
  }
  return DEFAULT_MASTER_TARIFFS;
}

export interface UpsertOrderInput {
  id?: string;
  date: string;
  time: string;
  customerName: string;
  customerPhone: string;
  address: string;
  area: string;
  leadSource: LeadSource;
  campaignTag?: string;
  externalRef?: string;
  status: OrderStatus;
  categoryId: ServiceCategoryId;
  specId: string;
  specLabel: string;
  conditionId: string;
  conditionLabel: string;
  customServiceName?: string;
  technicianId?: string | null;
  basePrice: number;
  conditionCost: number;
  discount: number;
  operationalCost?: number;
  technicianFee?: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  notes: string;
  saveToMasterTariff?: boolean;
}

export interface CreateCategoryInput {
  name: string;
  shortName?: string;
  description?: string;
  iconKey?: ServiceIconKey;
  specLabel?: string;
  conditionLabel?: string;
  repeatCycleDays?: number;
  showOnPublic?: boolean;
  specs: { id?: string; label: string; basePrice: number }[];
  conditions: { id?: string; label: string; extraCost: number }[];
}

export interface UpsertTechnicianInput {
  id?: string;
  name: string;
  phone: string;
  specialtyCategoryIds: ServiceCategoryId[];
  isActive: boolean;
  notes: string;
}

export function useOpsStore() {
  // Security: Admin auth relies strictly on HttpOnly session cookie (zero tokens/passcodes in storage)
  const [authState, setAuthState] = useState<AdminAuthState>('loading');
  const [requiresBootstrapToken, setRequiresBootstrapToken] = useState<boolean>(false);
  const [authConnectionError, setAuthConnectionError] = useState<boolean>(false);

  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [tariffs, setTariffs] = useState<ServiceTariffCategory[]>(() =>
    loadTariffsFromStorage()
  );
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEventRecord[]>([]);
  const [adisReport, setAdisReport] = useState<AdisAuditReport | null>(null);
  const [storageMode] = useState<'sqlite' | 'local'>('sqlite');
  const [settings, setSettings] = useState<SystemSettings>({
    publicBaseUrl: '',
    embedAllowedOrigins: '',
  });
  const [sheetsMirror, setSheetsMirror] = useState<SheetsMirrorStatus | null>(null);
  const [incomingOrderAlert, setIncomingOrderAlert] =
    useState<IncomingOrderAlert | null>(null);

  const ordersRef = useRef<ServiceOrder[]>([]);
  const tariffsRef = useRef<ServiceTariffCategory[]>(tariffs);
  const techniciansRef = useRef<Technician[]>([]);
  const inFlightKeysRef = useRef<Set<string>>(new Set());

  const seenBaruMasukIdsRef = useRef<Set<string> | null>(null);
  const sseConnectedRef = useRef(false);

  const setOrdersSynced = useCallback(
    (updater: ServiceOrder[] | ((prev: ServiceOrder[]) => ServiceOrder[])) => {
      const next =
        typeof updater === 'function' ? updater(ordersRef.current) : updater;
      ordersRef.current = next;
      setOrders(next);
    },
    []
  );

  const setTechniciansSynced = useCallback(
    (updater: Technician[] | ((prev: Technician[]) => Technician[])) => {
      const next =
        typeof updater === 'function'
          ? updater(techniciansRef.current)
          : updater;
      techniciansRef.current = next;
      setTechnicians(next);
    },
    []
  );

  const persistTariffsCache = useCallback(
    (
      updater:
        | ServiceTariffCategory[]
        | ((prev: ServiceTariffCategory[]) => ServiceTariffCategory[])
    ) => {
      const next =
        typeof updater === 'function' ? updater(tariffsRef.current) : updater;
      tariffsRef.current = next;
      setTariffs(next);
      try {
        localStorage.setItem(TARIFFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
    },
    []
  );

  const clearAdminSessionState = useCallback(
    (nextAuthState: AdminAuthState = 'locked') => {
      setAuthState(nextAuthState);
      setOrdersSynced([]);
      setTechniciansSynced([]);
      setAuditEvents([]);
      setAdisReport(null);
      setSettings({ publicBaseUrl: '', embedAllowedOrigins: '' });
      setSheetsMirror(null);
      setIncomingOrderAlert(null);
      seenBaruMasukIdsRef.current = null;
      sseConnectedRef.current = false;
    },
    [setOrdersSynced, setTechniciansSynced]
  );

  const isInIframe = useCallback((): string => {
    try {
      return typeof window !== 'undefined' && window.self !== window.top ? '1' : '0';
    } catch {
      return '1';
    }
  }, []);

  const authFetch = useCallback(
    async (input: string, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers ?? {});
      headers.set('X-Requested-With', 'KSB-CRM');
      headers.set('X-KSB-Embedded', isInIframe());
      const res = await fetch(input, {
        ...init,
        headers,
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        clearAdminSessionState('locked');
      }
      return res;
    },
    [clearAdminSessionState, isInIframe]
  );

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/bootstrap');
      if (!res.ok) return false;
      const data = await res.json();
      if (Array.isArray(data.orders)) {
        const normalizedOrders = (data.orders as ServiceOrder[]).map(normalizeOrderDefaults);
        if (seenBaruMasukIdsRef.current !== null) {
          const freshIncoming = normalizedOrders.find(
            (o) =>
              o.status === 'Baru Masuk' &&
              !seenBaruMasukIdsRef.current!.has(o.id)
          );
          if (freshIncoming) {
            setIncomingOrderAlert({
              orderId: freshIncoming.id,
              invoiceNumber: freshIncoming.invoiceNumber,
              trackingCode: freshIncoming.trackingCode,
              customerName: freshIncoming.customerName,
              categoryName: freshIncoming.categoryName,
              leadSource: freshIncoming.leadSource,
              isTest: freshIncoming.isTest,
              timestamp: freshIncoming.createdAt || new Date().toISOString(),
            });
          }
          for (const o of normalizedOrders) {
            if (o.status === 'Baru Masuk') {
              seenBaruMasukIdsRef.current.add(o.id);
            }
          }
        } else {
          seenBaruMasukIdsRef.current = new Set(
            normalizedOrders
              .filter((o) => o.status === 'Baru Masuk')
              .map((o) => o.id)
          );
        }
        setOrdersSynced(normalizedOrders);
      }
      if (Array.isArray(data.tariffs) && data.tariffs.length >= 1) {
        persistTariffsCache(
          data.tariffs.map((t: ServiceTariffCategory, idx: number) =>
            normalizeTariffDefaults(t, idx)
          )
        );
      }
      if (Array.isArray(data.technicians)) {
        setTechniciansSynced(data.technicians);
      }
      if (Array.isArray(data.auditEvents)) {
        setAuditEvents(data.auditEvents);
      }
      if (data.adisReport) {
        setAdisReport(data.adisReport);
      }
      if (data.settings && typeof data.settings === 'object') {
        setSettings({
          ...(data.settings as SystemSettings),
          publicBaseUrl: String(data.settings.publicBaseUrl ?? ''),
          embedAllowedOrigins: String(data.settings.embedAllowedOrigins ?? ''),
        });
      }
      if (data.sheetsMirror && typeof data.sheetsMirror === 'object') {
        setSheetsMirror(data.sheetsMirror as SheetsMirrorStatus);
      }
      return true;
    } catch {
      return false;
    }
  }, [authFetch, persistTariffsCache, setOrdersSynced, setTechniciansSynced]);

  const fetchAuthStatus = useCallback(async () => {
    setAuthConnectionError(false);
    try {
      const res = await fetch('/api/admin/auth/status', {
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setAuthConnectionError(true);
        setAuthState('locked');
        return;
      }
      const data = await res.json();
      setRequiresBootstrapToken(Boolean(data.requiresBootstrapToken));
      if (data.needsSetup) {
        clearAdminSessionState('needs_setup');
      } else if (data.authenticated) {
        setAuthState('authenticated');
        const loaded = await fetchBootstrap();
        if (!loaded) {
          setAuthConnectionError(true);
        }
      } else {
        clearAdminSessionState('locked');
      }
    } catch {
      setAuthConnectionError(true);
      setAuthState('locked');
    }
  }, [clearAdminSessionState, fetchBootstrap]);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    if (authState !== 'authenticated') return;

    let active = true;
    let reconnectTimer: number | null = null;
    const controller = new AbortController();

    const fallbackPollTimer = window.setInterval(() => {
      if (active && !sseConnectedRef.current) {
        void fetchBootstrap();
      }
    }, 5000);

    const connectSse = async () => {
      try {
        const res = await fetch('/api/admin/events', {
          headers: { 'X-Requested-With': 'KSB-CRM' },
          credentials: 'same-origin',
          signal: controller.signal,
        });
        if (res.status === 401) {
          sseConnectedRef.current = false;
          if (active) clearAdminSessionState('locked');
          return;
        }
        if (!res.ok || !res.body) {
          throw new Error('SSE unavailable');
        }
        sseConnectedRef.current = true;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (active) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            const lines = frame.split('\n');
            for (const line of lines) {
              if (!line.startsWith('data:')) continue;
              const jsonText = line.slice(5).trim();
              if (!jsonText) continue;
              try {
                const parsed = JSON.parse(jsonText);
                if (parsed?.type === 'sync') {
                  if (
                    (parsed.reason === 'public_order_created' ||
                      parsed.reason === 'webhook_lead_created' ||
                      parsed.reason === 'webhook_test_created') &&
                    parsed.meta?.orderId
                  ) {
                    const orderId = String(parsed.meta.orderId);
                    if (seenBaruMasukIdsRef.current) {
                      seenBaruMasukIdsRef.current.add(orderId);
                    }
                    setIncomingOrderAlert({
                      orderId,
                      invoiceNumber: String(parsed.meta.invoiceNumber ?? ''),
                      trackingCode: parsed.meta.trackingCode
                        ? String(parsed.meta.trackingCode)
                        : undefined,
                      customerName: String(parsed.meta.customerName ?? 'Pelanggan Baru'),
                      categoryName: String(parsed.meta.categoryName ?? 'Layanan'),
                      leadSource: (parsed.meta.leadSource ?? 'Website') as LeadSource,
                      isTest: Boolean(parsed.meta.isTest),
                      timestamp: String(parsed.timestamp ?? new Date().toISOString()),
                    });
                  }
                  void fetchBootstrap();
                }
              } catch {
                // ignore parse error
              }
            }
          }
        }
      } catch {
        // Reconnect cleanly unless aborted
      }

      sseConnectedRef.current = false;
      if (active && !controller.signal.aborted) {
        reconnectTimer = window.setTimeout(connectSse, 3500);
      }
    };

    connectSse();

    return () => {
      active = false;
      sseConnectedRef.current = false;
      controller.abort();
      window.clearInterval(fallbackPollTimer);
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
    };
  }, [authState, clearAdminSessionState, fetchBootstrap]);

  const setupAdminPasscode = useCallback(
    async (
      passcode: string,
      remember = false,
      bootstrapToken?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        setAuthConnectionError(false);
        const res = await fetch('/api/admin/auth/setup', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'KSB-CRM',
            'X-KSB-Embedded': isInIframe(),
            ...(bootstrapToken ? { 'X-KSB-Bootstrap-Token': bootstrapToken } : {}),
          },
          credentials: 'same-origin',
          body: JSON.stringify({ passcode, remember, bootstrapToken }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Gagal menyimpan passcode.' };
        }
        setAuthState('authenticated');
        const loaded = await fetchBootstrap();
        if (!loaded) {
          clearAdminSessionState('locked');
          return {
            ok: false,
            error:
              'Sesi admin tidak dapat disimpan oleh browser di frame ini. Coba buka halaman di tab baru.',
          };
        }
        return { ok: true };
      } catch {
        setAuthConnectionError(true);
        return { ok: false, error: 'Gagal terhubung ke server otentikasi.' };
      }
    },
    [clearAdminSessionState, fetchBootstrap, isInIframe]
  );

  const loginAdmin = useCallback(
    async (
      passcode: string,
      remember = false
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        setAuthConnectionError(false);
        const res = await fetch('/api/admin/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'KSB-CRM',
            'X-KSB-Embedded': isInIframe(),
          },
          credentials: 'same-origin',
          body: JSON.stringify({ passcode, remember }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Passcode salah' };
        }
        setAuthState('authenticated');
        const loaded = await fetchBootstrap();
        if (!loaded) {
          clearAdminSessionState('locked');
          return {
            ok: false,
            error:
              'Sesi admin tidak dapat disimpan oleh browser di frame ini. Coba buka halaman di tab baru.',
          };
        }
        return { ok: true };
      } catch {
        setAuthConnectionError(true);
        return { ok: false, error: 'Gagal terhubung ke server otentikasi.' };
      }
    },
    [clearAdminSessionState, fetchBootstrap, isInIframe]
  );

  const logoutAdmin = useCallback(async () => {
    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: {
          'X-Requested-With': 'KSB-CRM',
          'X-KSB-Embedded': isInIframe(),
        },
        credentials: 'same-origin',
      });
    } catch {
      // ignore network error on logout
    } finally {
      clearAdminSessionState('locked');
    }
  }, [clearAdminSessionState, isInIframe]);

  const changeAdminPasscode = useCallback(
    async (
      currentPasscode: string,
      newPasscode: string
    ): Promise<{ ok: boolean; error?: string; message?: string }> => {
      try {
        const res = await authFetch('/api/admin/auth/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentPasscode, newPasscode }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Gagal mengubah passcode.' };
        }
        return { ok: true, message: data.message || 'Passcode admin diperbarui.' };
      } catch {
        return { ok: false, error: 'Gagal terhubung ke server.' };
      }
    },
    [authFetch]
  );

  const getIntegrationsStatus = useCallback(async (): Promise<{
    webhookSecretConfigured: boolean;
    publicBaseUrl?: string;
    embedAllowedOrigins?: string;
    allowedEmbedOriginsList?: string[];
    sheetsMirror?: SheetsMirrorStatus;
  } | null> => {
    try {
      const res = await authFetch('/api/admin/integrations/status');
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.sheetsMirror) {
        setSheetsMirror(data.sheetsMirror as SheetsMirrorStatus);
      }
      return data;
    } catch {
      return null;
    }
  }, [authFetch]);

  const updateSettings = useCallback(
    async (
      next: SystemSettings
    ): Promise<{ ok: boolean; settings?: SystemSettings; error?: string }> => {
      try {
        const res = await authFetch('/api/admin/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(next),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            error: data?.error || 'Gagal menyimpan pengaturan domain & embed.',
          };
        }
        const saved: SystemSettings = {
          ...(data.settings && typeof data.settings === 'object' ? data.settings : next),
          publicBaseUrl: String(data.settings?.publicBaseUrl ?? next.publicBaseUrl ?? ''),
          embedAllowedOrigins: String(
            data.settings?.embedAllowedOrigins ?? next.embedAllowedOrigins ?? ''
          ),
        };
        setSettings(saved);
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        return { ok: true, settings: saved };
      } catch {
        return { ok: false, error: 'Gagal menghubungi server.' };
      }
    },
    [authFetch]
  );

  const refreshSheetsMirrorStatus = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/sheets-mirror/status');
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.status) {
        setSheetsMirror(data.status as SheetsMirrorStatus);
        return data.status as SheetsMirrorStatus;
      }
      return null;
    } catch {
      return null;
    }
  }, [authFetch]);

  const resyncSheetsMirror = useCallback(async (): Promise<{
    ok: boolean;
    status?: SheetsMirrorStatus;
    error?: string;
  }> => {
    const opKey = 'sheets-mirror-resync';
    if (inFlightKeysRef.current.has(opKey)) {
      return { ok: false, error: 'Sinkronisasi sedang berlangsung.' };
    }
    inFlightKeysRef.current.add(opKey);
    try {
      const res = await authFetch('/api/admin/sheets-mirror/resync', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error: data?.error || 'Gagal menyinkronkan ulang ke Google Sheets.',
        };
      }
      if (data?.status) {
        setSheetsMirror(data.status as SheetsMirrorStatus);
      }
      return { ok: true, status: data.status as SheetsMirrorStatus };
    } catch {
      return { ok: false, error: 'Gagal menghubungi server.' };
    } finally {
      inFlightKeysRef.current.delete(opKey);
    }
  }, [authFetch]);

  const retryFailedSheetsMirror = useCallback(async (): Promise<{
    ok: boolean;
    requeuedCount?: number;
    status?: SheetsMirrorStatus;
    error?: string;
  }> => {
    const opKey = 'sheets-mirror-retry-failed';
    if (inFlightKeysRef.current.has(opKey)) {
      return { ok: false, error: 'Pemrosesan ulang sedang berlangsung.' };
    }
    inFlightKeysRef.current.add(opKey);
    try {
      const res = await authFetch('/api/admin/sheets-mirror/retry-failed', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error: data?.error || 'Gagal memproses ulang antrean mirror yang gagal.',
        };
      }
      if (data?.status) {
        setSheetsMirror(data.status as SheetsMirrorStatus);
      }
      return {
        ok: true,
        requeuedCount: Number(data?.requeuedCount ?? 0),
        status: data.status as SheetsMirrorStatus,
      };
    } catch {
      return { ok: false, error: 'Gagal menghubungi server.' };
    } finally {
      inFlightKeysRef.current.delete(opKey);
    }
  }, [authFetch]);

  const clearTestOrders = useCallback(async (): Promise<{
    ok: boolean;
    deletedCount?: number;
    error?: string;
  }> => {
    const opKey = 'clear-test-orders';
    if (inFlightKeysRef.current.has(opKey)) {
      return { ok: false, error: 'Pembersihan data uji sedang berjalan.' };
    }
    inFlightKeysRef.current.add(opKey);
    try {
      const res = await authFetch('/api/admin/orders/test-orders', {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error: data?.error || 'Gagal membersihkan data uji.',
        };
      }
      setOrdersSynced((prev) => prev.filter((o) => !o.isTest));
      if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
      if (data.adisReport) setAdisReport(data.adisReport);
      return { ok: true, deletedCount: Number(data.deletedCount ?? 0) };
    } catch {
      return { ok: false, error: 'Gagal menghubungi server.' };
    } finally {
      inFlightKeysRef.current.delete(opKey);
    }
  }, [authFetch, setOrdersSynced]);

  const dismissIncomingOrderAlert = useCallback(() => {
    setIncomingOrderAlert(null);
  }, []);

  const simulateWebhookLead = useCallback(
    async (payload: {
      customerName: string;
      customerPhone: string;
      leadSource: LeadSource;
      categoryId: string;
      campaignTag?: string;
    }): Promise<{ ok: boolean; order?: ServiceOrder; error?: string }> => {
      try {
        const res = await authFetch('/api/admin/integrations/test-webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Simulasi webhook gagal.' };
        }
        return { ok: true, order: data.order as ServiceOrder };
      } catch {
        return { ok: false, error: 'Gagal menghubungi endpoint simulasi.' };
      }
    },
    [authFetch]
  );

  const refreshAdisAudit = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/adis/report');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
      if (data.adisReport) setAdisReport(data.adisReport);
    } catch {
      // ignore offline
    }
  }, [authFetch]);

  const upsertOrder = useCallback(
    async (input: UpsertOrderInput): Promise<ServiceOrder> => {
      const opKey = `order-upsert:${input.id || 'new'}`;
      if (inFlightKeysRef.current.has(opKey)) {
        throw new Error('Permintaan penyimpanan order sedang diproses.');
      }
      inFlightKeysRef.current.add(opKey);
      try {
        const res = await authFetch('/api/admin/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });

        if (res.status === 401) {
          throw new Error('Sesi admin terkunci. Silakan masuk kembali.');
        }

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Gagal menyimpan order ke server.');
        }

        const savedOrder = normalizeOrderDefaults(data.order as ServiceOrder);
        if (input.id) {
          setOrdersSynced((prev) =>
            prev.map((o) => (o.id === input.id ? savedOrder : o))
          );
        } else {
          setOrdersSynced((prev) => [savedOrder, ...prev]);
        }
        if (Array.isArray(data.tariffs)) persistTariffsCache(data.tariffs);
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
        return savedOrder;
      } finally {
        inFlightKeysRef.current.delete(opKey);
      }
    },
    [authFetch, persistTariffsCache, setOrdersSynced]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      const opKey = `order-status:${orderId}`;
      if (inFlightKeysRef.current.has(opKey)) return;
      inFlightKeysRef.current.add(opKey);

      const snapshot = ordersRef.current;
      const nowISO = new Date().toISOString();
      setOrdersSynced((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status, updatedAt: nowISO } : o
        )
      );

      try {
        const res = await authFetch(
          `/api/admin/orders/${encodeURIComponent(orderId)}/status`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setOrdersSynced(snapshot);
          throw new Error(
            data?.error || 'Gagal memperbarui status order di server.'
          );
        }
        if (data.order) {
          const updatedOrder = normalizeOrderDefaults(data.order as ServiceOrder);
          setOrdersSynced((prev) =>
            prev.map((o) => (o.id === orderId ? updatedOrder : o))
          );
        }
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
      } catch (err) {
        setOrdersSynced(snapshot);
        throw err instanceof Error
          ? err
          : new Error('Gagal terhubung ke server untuk mengubah status.');
      } finally {
        inFlightKeysRef.current.delete(opKey);
      }
    },
    [authFetch, setOrdersSynced]
  );

  const updateOrderPayment = useCallback(
    async (
      orderId: string,
      paymentStatus: PaymentStatus,
      paymentMethod: PaymentMethod,
      paidAmount?: number
    ) => {
      const opKey = `order-payment:${orderId}`;
      if (inFlightKeysRef.current.has(opKey)) return;
      inFlightKeysRef.current.add(opKey);

      const snapshot = ordersRef.current;
      const nowISO = new Date().toISOString();
      setOrdersSynced((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          const nextPaid =
            paymentStatus === 'Lunas'
              ? o.totalPrice
              : paymentStatus === 'Belum Bayar'
                ? 0
                : Math.min(
                    o.totalPrice,
                    Math.max(0, Math.round(paidAmount ?? o.paidAmount))
                  );
          return {
            ...o,
            paymentStatus,
            paymentMethod,
            paidAmount: nextPaid,
            updatedAt: nowISO,
          };
        })
      );

      try {
        const res = await authFetch(
          `/api/admin/orders/${encodeURIComponent(orderId)}/payment`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paymentStatus, paymentMethod, paidAmount }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setOrdersSynced(snapshot);
          throw new Error(
            data?.error || 'Gagal memperbarui status pembayaran di server.'
          );
        }
        if (data.order) {
          const updatedOrder = normalizeOrderDefaults(data.order as ServiceOrder);
          setOrdersSynced((prev) =>
            prev.map((o) => (o.id === orderId ? updatedOrder : o))
          );
        }
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
      } catch (err) {
        setOrdersSynced(snapshot);
        throw err instanceof Error
          ? err
          : new Error('Gagal terhubung ke server untuk memperbarui pembayaran.');
      } finally {
        inFlightKeysRef.current.delete(opKey);
      }
    },
    [authFetch, setOrdersSynced]
  );

  const rotateOrderTechToken = useCallback(
    async (
      orderId: string
    ): Promise<{ ok: boolean; techPortalToken?: string; error?: string }> => {
      try {
        const res = await authFetch(
          `/api/admin/orders/${encodeURIComponent(orderId)}/rotate-tech-token`,
          { method: 'POST' }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            error: data?.error || 'Gagal memperbarui tautan teknisi.',
          };
        }
        const nextToken = String(data.techPortalToken ?? '');
        setOrdersSynced((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? { ...o, techPortalToken: nextToken || undefined }
              : o
          )
        );
        return { ok: true, techPortalToken: nextToken };
      } catch {
        return { ok: false, error: 'Gagal menghubungi server.' };
      }
    },
    [authFetch, setOrdersSynced]
  );

  const revokeOrderTechToken = useCallback(
    async (orderId: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await authFetch(
          `/api/admin/orders/${encodeURIComponent(orderId)}/revoke-tech-token`,
          { method: 'POST' }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            error: data?.error || 'Gagal mencabut tautan teknisi.',
          };
        }
        setOrdersSynced((prev) =>
          prev.map((o) =>
            o.id === orderId ? { ...o, techPortalToken: undefined } : o
          )
        );
        return { ok: true };
      } catch {
        return { ok: false, error: 'Gagal menghubungi server.' };
      }
    },
    [authFetch, setOrdersSynced]
  );

  const deleteOrder = useCallback(
    async (orderId: string) => {
      const opKey = `order-delete:${orderId}`;
      if (inFlightKeysRef.current.has(opKey)) return;
      inFlightKeysRef.current.add(opKey);

      const snapshot = ordersRef.current;
      setOrdersSynced((prev) => prev.filter((o) => o.id !== orderId));

      try {
        const res = await authFetch(
          `/api/admin/orders/${encodeURIComponent(orderId)}`,
          {
            method: 'DELETE',
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setOrdersSynced(snapshot);
          throw new Error(data?.error || 'Gagal menghapus order dari server.');
        }
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
      } catch (err) {
        setOrdersSynced(snapshot);
        throw err instanceof Error
          ? err
          : new Error('Gagal terhubung ke server untuk menghapus order.');
      } finally {
        inFlightKeysRef.current.delete(opKey);
      }
    },
    [authFetch, setOrdersSynced]
  );

  const upsertTechnician = useCallback(
    async (input: UpsertTechnicianInput): Promise<Technician> => {
      const opKey = `tech-upsert:${input.id || 'new'}`;
      if (inFlightKeysRef.current.has(opKey)) {
        throw new Error('Permintaan penyimpanan data teknisi sedang diproses.');
      }
      inFlightKeysRef.current.add(opKey);
      try {
        const res = await authFetch('/api/admin/technicians', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Gagal menyimpan data teknisi.');
        }
        if (Array.isArray(data.technicians)) {
          setTechniciansSynced(data.technicians);
        }
        if (Array.isArray(data.orders)) {
          setOrdersSynced(data.orders.map(normalizeOrderDefaults));
        }
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
        return data.technician as Technician;
      } finally {
        inFlightKeysRef.current.delete(opKey);
      }
    },
    [authFetch, setOrdersSynced, setTechniciansSynced]
  );

  const toggleTechnicianActive = useCallback(
    async (techId: string, isActive: boolean) => {
      const opKey = `tech-toggle:${techId}`;
      if (inFlightKeysRef.current.has(opKey)) return;
      inFlightKeysRef.current.add(opKey);

      const snapshot = techniciansRef.current;
      const nowISO = new Date().toISOString();
      setTechniciansSynced((prev) =>
        prev.map((t) =>
          t.id === techId ? { ...t, isActive, updatedAt: nowISO } : t
        )
      );

      try {
        const res = await authFetch(
          `/api/admin/technicians/${encodeURIComponent(techId)}/toggle`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isActive }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setTechniciansSynced(snapshot);
          throw new Error(
            data?.error || 'Gagal mengubah status keaktifan teknisi.'
          );
        }
        if (Array.isArray(data.technicians)) {
          setTechniciansSynced(data.technicians);
        }
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
      } catch (err) {
        setTechniciansSynced(snapshot);
        throw err instanceof Error
          ? err
          : new Error('Gagal terhubung ke server.');
      } finally {
        inFlightKeysRef.current.delete(opKey);
      }
    },
    [authFetch, setTechniciansSynced]
  );

  const deleteTechnician = useCallback(
    async (techId: string) => {
      const opKey = `tech-delete:${techId}`;
      if (inFlightKeysRef.current.has(opKey)) return;
      inFlightKeysRef.current.add(opKey);

      const techSnapshot = techniciansRef.current;
      const ordersSnapshot = ordersRef.current;
      setTechniciansSynced((prev) => prev.filter((t) => t.id !== techId));
      setOrdersSynced((prev) =>
        prev.map((o) =>
          o.technicianId === techId ? { ...o, technicianId: null } : o
        )
      );

      try {
        const res = await authFetch(
          `/api/admin/technicians/${encodeURIComponent(techId)}`,
          {
            method: 'DELETE',
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setTechniciansSynced(techSnapshot);
          setOrdersSynced(ordersSnapshot);
          throw new Error(data?.error || 'Gagal menghapus data teknisi.');
        }
        if (Array.isArray(data.technicians)) {
          setTechniciansSynced(data.technicians);
        }
        if (Array.isArray(data.orders)) {
          setOrdersSynced(data.orders.map(normalizeOrderDefaults));
        }
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
      } catch (err) {
        setTechniciansSynced(techSnapshot);
        setOrdersSynced(ordersSnapshot);
        throw err instanceof Error
          ? err
          : new Error('Gagal terhubung ke server.');
      } finally {
        inFlightKeysRef.current.delete(opKey);
      }
    },
    [authFetch, setOrdersSynced, setTechniciansSynced]
  );

  const updateCategoryTariff = useCallback(
    async (updated: ServiceTariffCategory) => {
      const opKey = `tariff-update:${updated.id}`;
      if (inFlightKeysRef.current.has(opKey)) return;
      inFlightKeysRef.current.add(opKey);

      const snapshot = tariffsRef.current;
      persistTariffsCache((prev) =>
        prev.map((t) => (t.id === updated.id ? updated : t))
      );

      try {
        const res = await authFetch(
          `/api/admin/tariffs/${encodeURIComponent(updated.id)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updated),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          persistTariffsCache(snapshot);
          throw new Error(
            data?.error || 'Gagal menyimpan perubahan master tarif.'
          );
        }
        if (Array.isArray(data.tariffs)) {
          persistTariffsCache(
            data.tariffs.map((t: ServiceTariffCategory, idx: number) =>
              normalizeTariffDefaults(t, idx)
            )
          );
        }
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
      } catch (err) {
        persistTariffsCache(snapshot);
        throw err instanceof Error
          ? err
          : new Error('Gagal terhubung ke server saat menyimpan tarif.');
      } finally {
        inFlightKeysRef.current.delete(opKey);
      }
    },
    [authFetch, persistTariffsCache]
  );

  const createCategoryTariff = useCallback(
    async (input: CreateCategoryInput): Promise<ServiceTariffCategory> => {
      const opKey = 'tariff-create';
      if (inFlightKeysRef.current.has(opKey)) {
        throw new Error('Permintaan pembuatan kategori jasa sedang diproses.');
      }
      inFlightKeysRef.current.add(opKey);
      try {
        const res = await authFetch('/api/admin/tariffs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Gagal menambah kategori jasa baru.');
        }
        if (Array.isArray(data.tariffs)) {
          persistTariffsCache(
            data.tariffs.map((t: ServiceTariffCategory, idx: number) =>
              normalizeTariffDefaults(t, idx)
            )
          );
        }
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
        return data.category as ServiceTariffCategory;
      } finally {
        inFlightKeysRef.current.delete(opKey);
      }
    },
    [authFetch, persistTariffsCache]
  );

  const toggleArchiveCategory = useCallback(
    async (
      categoryId: string,
      isActive: boolean,
      deleteIfUnused = false
    ): Promise<{ deleted: boolean; isActive: boolean }> => {
      const opKey = `tariff-archive:${categoryId}`;
      if (inFlightKeysRef.current.has(opKey)) {
        throw new Error('Permintaan perubahan status kategori sedang diproses.');
      }
      inFlightKeysRef.current.add(opKey);
      try {
        const res = await authFetch(
          `/api/admin/tariffs/${encodeURIComponent(categoryId)}/archive`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isActive, deleteIfUnused }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Gagal mengubah status layanan.');
        }
        if (Array.isArray(data.tariffs)) {
          persistTariffsCache(
            data.tariffs.map((t: ServiceTariffCategory, idx: number) =>
              normalizeTariffDefaults(t, idx)
            )
          );
        }
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
        return {
          deleted: Boolean(data.deleted),
          isActive: Boolean(data.isActive),
        };
      } finally {
        inFlightKeysRef.current.delete(opKey);
      }
    },
    [authFetch, persistTariffsCache]
  );

  const resetTariffsToDefault = useCallback(async () => {
    const opKey = 'tariff-reset';
    if (inFlightKeysRef.current.has(opKey)) return;
    inFlightKeysRef.current.add(opKey);
    const snapshot = tariffsRef.current;
    try {
      const res = await authFetch('/api/admin/tariffs/reset', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        persistTariffsCache(snapshot);
        throw new Error(
          data?.error || 'Gagal mengembalikan master tarif ke default.'
        );
      }
      if (Array.isArray(data.tariffs)) {
        persistTariffsCache(
          data.tariffs.map((t: ServiceTariffCategory, idx: number) =>
            normalizeTariffDefaults(t, idx)
          )
        );
      }
      if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
      if (data.adisReport) setAdisReport(data.adisReport);
    } catch (err) {
      persistTariffsCache(snapshot);
      throw err instanceof Error
        ? err
        : new Error('Gagal terhubung ke server saat reset tarif.');
    } finally {
      inFlightKeysRef.current.delete(opKey);
    }
  }, [authFetch, persistTariffsCache]);

  const listServerBackups = useCallback(async (): Promise<{
    dataDir: string;
    backups: DailyBackupInfo[];
  } | null> => {
    try {
      const res = await authFetch('/api/admin/backups');
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, [authFetch]);

  const runServerBackup = useCallback(async (): Promise<{
    ok: boolean;
    backups?: DailyBackupInfo[];
    error?: string;
  }> => {
    try {
      const res = await authFetch('/api/admin/backup/run', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data?.error || 'Gagal menjalankan backup server.' };
      }
      return { ok: true, backups: data.backups as DailyBackupInfo[] };
    } catch {
      return { ok: false, error: 'Gagal menghubungi server.' };
    }
  }, [authFetch]);

  const downloadServerBackup = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await authFetch('/api/admin/backup/export');
      if (!res.ok) {
        return { ok: false, error: 'Gagal mengunduh cadangan dari server.' };
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kita-siap-bantu-backup-${toLocalDateISO()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Gagal mengunduh cadangan dari server.' };
    }
  }, [authFetch]);

  const importBackupData = useCallback(
    async (rawJson: string): Promise<{ ok: boolean; message: string }> => {
      try {
        const parsed = JSON.parse(rawJson);
        if (!parsed || !Array.isArray(parsed.orders)) {
          return {
            ok: false,
            message: 'Format file JSON tidak valid (daftar order tidak ditemukan).',
          };
        }

        const res = await authFetch('/api/admin/backup/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            version: parsed.version,
            orders: parsed.orders,
            tariffs: parsed.tariffs,
            technicians: parsed.technicians,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.orders)) {
            setOrdersSynced(data.orders.map(normalizeOrderDefaults));
          }
          if (Array.isArray(data.tariffs)) persistTariffsCache(data.tariffs);
          if (Array.isArray(data.technicians)) {
            setTechniciansSynced(data.technicians);
          }
          if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
          if (data.adisReport) setAdisReport(data.adisReport);
          return {
            ok: true,
            message: `Berhasil memulihkan ${data.importedOrders} order ke database SQLite.`,
          };
        }
        const errData = await res.json().catch(() => ({}));
        return {
          ok: false,
          message: errData?.error || 'Gagal mengimpor cadangan ke database server.',
        };
      } catch {
        return { ok: false, message: 'Gagal membaca file JSON. Pastikan format valid.' };
      }
    },
    [authFetch, persistTariffsCache, setOrdersSynced, setTechniciansSynced]
  );

  const importSheetsOrders = useCallback(
    async (
      importedOrders: ServiceOrder[]
    ): Promise<{
      ok: boolean;
      insertedCount?: number;
      updatedCount?: number;
      skippedCount?: number;
      message: string;
    }> => {
      try {
        const res = await authFetch('/api/admin/sheets/import-orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orders: importedOrders }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            message: data?.error || 'Gagal menggabungkan data dari Google Sheets.',
          };
        }
        if (Array.isArray(data.orders)) {
          setOrdersSynced(data.orders.map(normalizeOrderDefaults));
        }
        if (Array.isArray(data.tariffs)) persistTariffsCache(data.tariffs);
        if (Array.isArray(data.technicians)) {
          setTechniciansSynced(data.technicians);
        }
        if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
        if (data.adisReport) setAdisReport(data.adisReport);
        return {
          ok: true,
          insertedCount: Number(data.insertedCount ?? 0),
          updatedCount: Number(data.updatedCount ?? 0),
          skippedCount: Number(data.skippedCount ?? 0),
          message: `Merge Sheets selesai: ${data.insertedCount ?? 0} order baru, ${data.updatedCount ?? 0} diperbarui.`,
        };
      } catch {
        return { ok: false, message: 'Gagal menghubungi server untuk impor Google Sheets.' };
      }
    },
    [authFetch, persistTariffsCache, setOrdersSynced, setTechniciansSynced]
  );

  const resetSampleData = useCallback(async () => {
    const opKey = 'reset-sample-data';
    if (inFlightKeysRef.current.has(opKey)) return;
    inFlightKeysRef.current.add(opKey);
    const prevOrders = ordersRef.current;
    const prevTechs = techniciansRef.current;
    const prevTariffs = tariffsRef.current;
    try {
      const res = await authFetch('/api/admin/reset-sample', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal mengosongkan data sampel.');
      }
      if (Array.isArray(data.orders)) {
        setOrdersSynced(data.orders.map(normalizeOrderDefaults));
      }
      if (Array.isArray(data.tariffs)) persistTariffsCache(data.tariffs);
      if (Array.isArray(data.technicians)) setTechniciansSynced(data.technicians);
      if (Array.isArray(data.auditEvents)) setAuditEvents(data.auditEvents);
      if (data.adisReport) setAdisReport(data.adisReport);
    } catch (err) {
      setOrdersSynced(prevOrders);
      setTechniciansSynced(prevTechs);
      persistTariffsCache(prevTariffs);
      throw err instanceof Error
        ? err
        : new Error('Gagal terhubung ke server saat reset data.');
    } finally {
      inFlightKeysRef.current.delete(opKey);
    }
  }, [authFetch, persistTariffsCache, setOrdersSynced, setTechniciansSynced]);

  const todayISO = toLocalDateISO();

  const customers = useMemo(
    () => buildCustomerRecords(orders, tariffs, todayISO),
    [orders, tariffs, todayISO]
  );

  const analytics = useMemo(
    () => computeAnalytics(orders, customers, tariffs, todayISO),
    [orders, customers, tariffs, todayISO]
  );

  return {
    authState,
    requiresBootstrapToken,
    authConnectionError,
    orders,
    tariffs,
    technicians,
    customers,
    analytics,
    auditEvents,
    adisReport,
    storageMode,
    settings,
    sheetsMirror,
    incomingOrderAlert,
    todayISO,
    retryAuthStatus: fetchAuthStatus,
    setupAdminPasscode,
    loginAdmin,
    logoutAdmin,
    changeAdminPasscode,
    getIntegrationsStatus,
    updateSettings,
    refreshSheetsMirrorStatus,
    resyncSheetsMirror,
    retryFailedSheetsMirror,
    clearTestOrders,
    dismissIncomingOrderAlert,
    simulateWebhookLead,
    refreshAdisAudit,
    upsertOrder,
    updateOrderStatus,
    updateOrderPayment,
    rotateOrderTechToken,
    revokeOrderTechToken,
    deleteOrder,
    upsertTechnician,
    toggleTechnicianActive,
    deleteTechnician,
    updateCategoryTariff,
    createCategoryTariff,
    toggleArchiveCategory,
    resetTariffsToDefault,
    listServerBackups,
    runServerBackup,
    downloadServerBackup,
    importBackupData,
    importSheetsOrders,
    resetSampleData,
  };
}
