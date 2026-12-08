import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCircle2, X } from 'lucide-react';
import {
  ActiveTab,
  AdisAuditReport,
  AuditEventRecord,
  CustomerRecord,
  DailyBackupInfo,
  IncomingOrderAlert,
  LeadSource,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ServiceCategoryId,
  ServiceOrder,
  ServiceTariffCategory,
  SheetsMirrorStatus,
  SystemSettings,
  Technician,
} from '../types';
import {
  CreateCategoryInput,
  UpsertOrderInput,
  UpsertTechnicianInput,
} from '../store/useOpsStore';
import { computeAnalytics } from '../utils/crm';
import { exportBackupJSON, exportOrdersToCSV } from '../utils/format';
import { AdisAuditView } from './AdisAuditView';
import { CommandMenu } from './CommandMenu';
import { CustomerDetailDrawer } from './CustomerDetailDrawer';
import { CustomersCRM } from './CustomersCRM';
import { DashboardAnalytics } from './DashboardAnalytics';
import { GoogleSheetsView } from './GoogleSheetsView';
import { InvoicePreviewDrawer } from './InvoicePreviewDrawer';
import { MasterTariffSheet } from './MasterTariffSheet';
import { MobileBottomNav } from './MobileBottomNav';
import { OmnichannelHubView } from './OmnichannelHubView';
import { OrderIntakeDrawer, OrderPrefill } from './OrderIntakeDrawer';
import { OrdersTable } from './OrdersTable';
import { ScheduleDispatchView } from './ScheduleDispatchView';
import { SentinelView } from './SentinelView';
import { SettingsView } from './SettingsView';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

const VALID_ADMIN_TABS: readonly ActiveTab[] = [
  'dashboard',
  'orders',
  'schedule',
  'customers',
  'tariffs',
  'channels',
  'sheets',
  'audit',
  'sentinel',
  'settings',
];

function resolveInitialAdminTab(): ActiveTab {
  if (typeof window === 'undefined') return 'dashboard';
  const param = new URLSearchParams(window.location.search).get('tab');
  if (param && (VALID_ADMIN_TABS as readonly string[]).includes(param)) {
    return param as ActiveTab;
  }
  return 'dashboard';
}

export interface AdminDashboardProps {
  orders: ServiceOrder[];
  tariffs: ServiceTariffCategory[];
  technicians: Technician[];
  customers: CustomerRecord[];
  analytics: ReturnType<typeof computeAnalytics>;
  auditEvents: AuditEventRecord[];
  adisReport: AdisAuditReport | null;
  storageMode: 'sqlite' | 'local';
  settings: SystemSettings;
  sheetsMirror: SheetsMirrorStatus | null;
  incomingOrderAlert: IncomingOrderAlert | null;
  todayISO: string;
  onLogoutAdmin: () => void;
  onChangePasscode: (
    currentPasscode: string,
    newPasscode: string
  ) => Promise<{ ok: boolean; error?: string; message?: string }>;
  onGetIntegrationsStatus: () => Promise<{ webhookSecretConfigured: boolean } | null>;
  onUpdateSettings: (
    next: SystemSettings
  ) => Promise<{ ok: boolean; settings?: SystemSettings; error?: string }>;
  onRefreshSheetsMirror: () => Promise<SheetsMirrorStatus | null>;
  onResyncSheetsMirror: () => Promise<{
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
  onClearTestOrders: () => Promise<{
    ok: boolean;
    deletedCount?: number;
    error?: string;
  }>;
  onDismissIncomingAlert: () => void;
  onSimulateWebhookLead: (payload: {
    customerName: string;
    customerPhone: string;
    leadSource: LeadSource;
    categoryId: string;
    campaignTag?: string;
  }) => Promise<{ ok: boolean; order?: ServiceOrder; error?: string }>;
  onRefreshAdisAudit: () => Promise<void>;
  onUpsertOrder: (input: UpsertOrderInput) => Promise<ServiceOrder>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onUpdateOrderPayment: (
    orderId: string,
    paymentStatus: PaymentStatus,
    paymentMethod: PaymentMethod,
    paidAmount?: number
  ) => Promise<void>;
  onRotateOrderTechToken: (
    orderId: string
  ) => Promise<{ ok: boolean; techPortalToken?: string; error?: string }>;
  onRevokeOrderTechToken: (
    orderId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onUpsertTechnician: (input: UpsertTechnicianInput) => Promise<Technician>;
  onToggleTechnicianActive: (techId: string, isActive: boolean) => Promise<void>;
  onDeleteTechnician: (techId: string) => Promise<void>;
  onUpdateCategoryTariff: (updated: ServiceTariffCategory) => Promise<void>;
  onCreateCategoryTariff: (
    input: CreateCategoryInput
  ) => Promise<ServiceTariffCategory>;
  onToggleArchiveCategory: (
    categoryId: string,
    isActive: boolean,
    deleteIfUnused?: boolean
  ) => Promise<{ deleted: boolean; isActive: boolean }>;
  onResetTariffsToDefault: () => Promise<void>;
  onListServerBackups: () => Promise<{
    dataDir: string;
    backups: DailyBackupInfo[];
  } | null>;
  onRunServerBackup: () => Promise<{
    ok: boolean;
    backups?: DailyBackupInfo[];
    error?: string;
  }>;
  onDownloadServerBackup: () => Promise<{ ok: boolean; error?: string }>;
  onImportBackupData: (
    rawJson: string
  ) => Promise<{ ok: boolean; message: string }>;
  onImportSheetsOrders: (
    orders: ServiceOrder[]
  ) => Promise<{ ok: boolean; message: string }>;
  onResetSampleData: () => Promise<void>;
}

export default function AdminDashboard({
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
  onLogoutAdmin,
  onChangePasscode,
  onGetIntegrationsStatus,
  onUpdateSettings,
  onRefreshSheetsMirror,
  onResyncSheetsMirror,
  onRetryFailedSheetsMirror,
  onClearTestOrders,
  onDismissIncomingAlert,
  onSimulateWebhookLead,
  onRefreshAdisAudit,
  onUpsertOrder,
  onUpdateOrderStatus,
  onUpdateOrderPayment,
  onRotateOrderTechToken,
  onRevokeOrderTechToken,
  onDeleteOrder,
  onUpsertTechnician,
  onToggleTechnicianActive,
  onDeleteTechnician,
  onUpdateCategoryTariff,
  onCreateCategoryTariff,
  onToggleArchiveCategory,
  onResetTariffsToDefault,
  onListServerBackups,
  onRunServerBackup,
  onDownloadServerBackup,
  onImportBackupData,
  onImportSheetsOrders,
  onResetSampleData,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>(resolveInitialAdminTab);
  const [orderDrawerOpen, setOrderDrawerOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<ServiceOrder | null>(null);
  const [orderPrefill, setOrderPrefill] = useState<OrderPrefill | null>(null);

  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string | null>(
    null
  );
  const [invoiceOrderId, setInvoiceOrderId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [ordersInitialCategory, setOrdersInitialCategory] = useState<
    ServiceCategoryId | 'all'
  >('all');

  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(
    null
  );

  const showToast = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
  };

  const lastChimedOrderIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Play soft two-tone Web Audio bell chime when a new incoming order arrives
  useEffect(() => {
    if (!incomingOrderAlert?.orderId) return;
    if (lastChimedOrderIdRef.current === incomingOrderAlert.orderId) return;
    lastChimedOrderIdRef.current = incomingOrderAlert.orderId;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const playTone = (freq: number, startOffset: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
        gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + startOffset);
        osc.stop(ctx.currentTime + startOffset + duration + 0.02);
      };
      playTone(659.25, 0, 0.18); // E5
      playTone(880, 0.14, 0.28); // A5
      setTimeout(() => {
        ctx.close().catch(() => undefined);
      }, 700);
    } catch {
      // Ignore browser autoplay / Web Audio restrictions
    }
  }, [incomingOrderAlert]);

  const selectedCustomer = selectedCustomerKey
    ? customers.find((c) => c.key === selectedCustomerKey) ?? null
    : null;

  const invoiceOrder = invoiceOrderId
    ? orders.find((o) => o.id === invoiceOrderId) ?? null
    : null;

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'Baru Masuk').length,
    [orders]
  );

  const todayScheduleCount = useMemo(
    () =>
      orders.filter((o) => o.date === todayISO && o.status !== 'Dibatalkan')
        .length,
    [orders, todayISO]
  );

  const activeTariffsCount = useMemo(
    () => tariffs.filter((t) => t.isActive !== false).length,
    [tariffs]
  );

  const openNewOrderDrawer = (prefillData: OrderPrefill | null = null) => {
    setEditingOrder(null);
    setOrderPrefill(prefillData);
    setOrderDrawerOpen(true);
  };

  const openEditOrderDrawer = (order: ServiceOrder) => {
    setEditingOrder(order);
    setOrderPrefill(null);
    setOrderDrawerOpen(true);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        if (commandOpen) setCommandOpen(false);
        else if (orderDrawerOpen) setOrderDrawerOpen(false);
        else if (invoiceOrderId) setInvoiceOrderId(null);
        else if (selectedCustomerKey) setSelectedCustomerKey(null);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (
        !isTyping &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'n' &&
        !commandOpen &&
        !orderDrawerOpen &&
        !invoiceOrderId
      ) {
        e.preventDefault();
        openNewOrderDrawer();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandOpen, orderDrawerOpen, selectedCustomerKey, invoiceOrderId]);

  const handleSaveOrder = async (input: UpsertOrderInput) => {
    try {
      const saved = await onUpsertOrder(input);
      showToast(
        input.id
          ? `Order ${saved.invoiceNumber} diperbarui.`
          : `Order baru ${saved.invoiceNumber} berhasil disimpan.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan order.';
      showToast(msg, 'err');
      throw err;
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await onDeleteOrder(orderId);
      showToast('Order berhasil dihapus.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus order.';
      showToast(msg, 'err');
      throw err;
    }
  };

  const handleExportCSV = () => {
    exportOrdersToCSV(orders);
    showToast(`Berhasil mengekspor ${orders.length} order ke CSV.`);
  };

  const handleBackupJSON = () => {
    exportBackupJSON(orders, tariffs, technicians);
    showToast('Cadangan JSON lengkap berhasil diunduh.');
  };

  const handleImportJSON = async (raw: string) => {
    const res = await onImportBackupData(raw);
    showToast(res.message, res.ok ? 'ok' : 'err');
  };

  const handleResetSample = async () => {
    try {
      await onResetSampleData();
      showToast(
        'Database order & teknisi dikosongkan dan master tarif dikembalikan ke standar awal.'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengosongkan data sampel.',
        'err'
      );
    }
  };

  const handleCreateRepeatOrder = (customer: CustomerRecord) => {
    setSelectedCustomerKey(null);
    openNewOrderDrawer({
      customerName: customer.name,
      customerPhone: customer.phone,
      address: customer.latestAddress,
      area: customer.latestArea,
      leadSource: 'Langganan/Repeat',
      categoryId: customer.lastCategoryId,
    });
  };

  return (
    <div className="memphis-scope flex min-h-screen bg-[var(--memphis-cream)] text-[var(--memphis-plum)]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        ordersCount={orders.length}
        newOrdersCount={newOrdersCount}
        customersCount={customers.length}
        followUpDueCount={analytics.followUpDueCount}
        todayScheduleCount={todayScheduleCount}
        activeTariffsCount={activeTariffsCount}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeTab={activeTab}
          onOpenCommandMenu={() => setCommandOpen(true)}
          onOpenNewOrder={() => openNewOrderDrawer()}
          onLockAdmin={onLogoutAdmin}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 pb-24 sm:p-6 lg:pb-6">
          {activeTab === 'dashboard' && (
            <DashboardAnalytics
              analytics={analytics}
              orders={orders}
              customers={customers}
              todayISO={todayISO}
              activeServicesCount={activeTariffsCount}
              onSelectCustomer={(cust) => setSelectedCustomerKey(cust.key)}
              onEditOrder={openEditOrderDrawer}
              onFilterOrdersByCategory={(catId) => {
                setOrdersInitialCategory(catId);
                setActiveTab('orders');
              }}
              onNavigateToCRM={() => setActiveTab('customers')}
              onNavigateToSchedule={() => setActiveTab('schedule')}
              onOpenNewOrder={() => openNewOrderDrawer()}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersTable
              orders={orders}
              tariffs={tariffs}
              todayISO={todayISO}
              initialCategoryFilter={ordersInitialCategory}
              onClearInitialCategoryFilter={() => setOrdersInitialCategory('all')}
              onEditOrder={openEditOrderDrawer}
              onOpenInvoice={(ord) => setInvoiceOrderId(ord.id)}
              onUpdateStatus={async (id, st) => {
                try {
                  await onUpdateOrderStatus(id, st);
                  showToast(`Status order diubah menjadi ${st}.`);
                } catch (err) {
                  showToast(
                    err instanceof Error
                      ? err.message
                      : 'Gagal mengubah status order.',
                    'err'
                  );
                }
              }}
              onClearTestOrders={async () => {
                const res = await onClearTestOrders();
                showToast(
                  res.ok
                    ? `${res.deletedCount ?? 0} order uji berhasil dibersihkan.`
                    : res.error || 'Gagal membersihkan data uji.',
                  res.ok ? 'ok' : 'err'
                );
              }}
              onNewOrder={() => openNewOrderDrawer()}
            />
          )}

          {activeTab === 'schedule' && (
            <ScheduleDispatchView
              orders={orders}
              technicians={technicians}
              tariffs={tariffs}
              todayISO={todayISO}
              publicBaseUrl={settings.publicBaseUrl}
              onEditOrder={openEditOrderDrawer}
              onOpenInvoice={(ord) => setInvoiceOrderId(ord.id)}
              onUpdateOrderStatus={async (id, st) => {
                try {
                  await onUpdateOrderStatus(id, st);
                  showToast(`Status order diubah menjadi ${st}.`);
                } catch (err) {
                  showToast(
                    err instanceof Error
                      ? err.message
                      : 'Gagal mengubah status order.',
                    'err'
                  );
                }
              }}
              onNewOrderForDate={(dateISO, technicianId) =>
                openNewOrderDrawer({ date: dateISO, technicianId })
              }
              onUpsertTechnician={async (input) => {
                try {
                  const saved = await onUpsertTechnician(input);
                  showToast(
                    input.id
                      ? `Data teknisi ${saved.name} diperbarui.`
                      : `Teknisi baru ${saved.name} ditambahkan.`
                  );
                  return saved;
                } catch (err) {
                  showToast(
                    err instanceof Error
                      ? err.message
                      : 'Gagal menyimpan data teknisi.',
                    'err'
                  );
                  throw err;
                }
              }}
              onToggleTechnicianActive={async (techId, isActive) => {
                try {
                  await onToggleTechnicianActive(techId, isActive);
                  showToast(
                    isActive
                      ? 'Status mitra teknisi diaktifkan.'
                      : 'Status mitra teknisi dinonaktifkan.'
                  );
                } catch (err) {
                  showToast(
                    err instanceof Error
                      ? err.message
                      : 'Gagal mengubah status mitra teknisi.',
                    'err'
                  );
                }
              }}
              onDeleteTechnician={async (techId) => {
                try {
                  await onDeleteTechnician(techId);
                  showToast('Data teknisi dihapus dari roster.');
                } catch (err) {
                  showToast(
                    err instanceof Error
                      ? err.message
                      : 'Gagal menghapus data teknisi.',
                    'err'
                  );
                }
              }}
              onRotateTechToken={async (orderId) => {
                const res = await onRotateOrderTechToken(orderId);
                showToast(
                  res.ok
                    ? 'Link portal teknisi berhasil diperbarui.'
                    : res.error || 'Gagal memperbarui link teknisi.',
                  res.ok ? 'ok' : 'err'
                );
                return res;
              }}
              onRevokeTechToken={async (orderId) => {
                const res = await onRevokeOrderTechToken(orderId);
                showToast(
                  res.ok
                    ? 'Akses portal teknisi dicabut.'
                    : res.error || 'Gagal mencabut akses teknisi.',
                  res.ok ? 'ok' : 'err'
                );
                return res;
              }}
            />
          )}

          {activeTab === 'customers' && (
            <CustomersCRM
              customers={customers}
              onSelectCustomer={(cust) => setSelectedCustomerKey(cust.key)}
            />
          )}

          {activeTab === 'tariffs' && (
            <MasterTariffSheet
              tariffs={tariffs}
              orders={orders}
              onUpdateCategory={onUpdateCategoryTariff}
              onCreateCategory={onCreateCategoryTariff}
              onArchiveCategory={onToggleArchiveCategory}
              onResetDefaults={async () => {
                try {
                  await onResetTariffsToDefault();
                  showToast('Master tarif dikembalikan ke standar awal.');
                } catch (err) {
                  showToast(
                    err instanceof Error
                      ? err.message
                      : 'Gagal mereset master tarif.',
                    'err'
                  );
                }
              }}
              onToast={showToast}
            />
          )}

          {activeTab === 'channels' && (
            <OmnichannelHubView
              tariffs={tariffs}
              publicBaseUrl={settings.publicBaseUrl}
              embedAllowedOrigins={settings.embedAllowedOrigins}
              onNavigateSettings={() => setActiveTab('settings')}
              onFetchIntegrationsStatus={onGetIntegrationsStatus}
              onSimulateWebhook={onSimulateWebhookLead}
              onOrderSimulated={() => {
                onRefreshAdisAudit();
              }}
              onToast={showToast}
            />
          )}

          {activeTab === 'sheets' && (
            <GoogleSheetsView
              orders={orders}
              customers={customers}
              tariffs={tariffs}
              sheetsMirror={sheetsMirror}
              onRefreshSheetsMirror={onRefreshSheetsMirror}
              onResyncSheetsMirror={onResyncSheetsMirror}
              onRetryFailedSheetsMirror={onRetryFailedSheetsMirror}
              onImportOrdersFromSheet={async (importedOrders) => {
                const res = await onImportSheetsOrders(importedOrders);
                if (!res.ok) {
                  throw new Error(res.message);
                }
              }}
              onToast={showToast}
            />
          )}

          {activeTab === 'audit' && (
            <AdisAuditView
              adisReport={adisReport}
              auditEvents={auditEvents}
              storageMode={storageMode}
              onRefresh={async () => {
                await onRefreshAdisAudit();
                showToast('Validasi & rekonsiliasi ADIS selesai dijalankan.');
              }}
            />
          )}

          {activeTab === 'sentinel' && <SentinelView onToast={showToast} />}

          {activeTab === 'settings' && (
            <SettingsView
              storageMode={storageMode}
              settings={settings}
              onUpdateSettings={onUpdateSettings}
              ordersCount={orders.length}
              customersCount={customers.length}
              activeTariffsCount={activeTariffsCount}
              totalTariffsCount={tariffs.length}
              activeTechsCount={technicians.filter((t) => t.isActive).length}
              totalTechsCount={technicians.length}
              auditEventsCount={auditEvents.length}
              onExportCSV={handleExportCSV}
              onBackupJSON={handleBackupJSON}
              onImportJSON={handleImportJSON}
              onResetSampleData={handleResetSample}
              onFetchServerBackups={onListServerBackups}
              onRunServerBackup={onRunServerBackup}
              onDownloadServerBackup={onDownloadServerBackup}
              onChangePasscode={onChangePasscode}
              onLockAdmin={onLogoutAdmin}
              onNavigateTab={setActiveTab}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        followUpDueCount={analytics.followUpDueCount}
        ordersCount={orders.length}
        newOrdersCount={newOrdersCount}
        onOpenNewOrder={() => openNewOrderDrawer()}
      />

      <OrderIntakeDrawer
        open={orderDrawerOpen}
        editingOrder={editingOrder}
        prefill={orderPrefill}
        tariffs={tariffs}
        customers={customers}
        technicians={technicians}
        orders={orders}
        publicBaseUrl={settings.publicBaseUrl}
        onClose={() => setOrderDrawerOpen(false)}
        onSave={handleSaveOrder}
        onDelete={handleDeleteOrder}
      />

      <CustomerDetailDrawer
        customer={selectedCustomer}
        onClose={() => setSelectedCustomerKey(null)}
        onCreateRepeatOrder={handleCreateRepeatOrder}
        onEditOrder={(ord) => {
          setSelectedCustomerKey(null);
          openEditOrderDrawer(ord);
        }}
        onOpenInvoice={(ord) => {
          setSelectedCustomerKey(null);
          setInvoiceOrderId(ord.id);
        }}
      />

      <InvoicePreviewDrawer
        order={invoiceOrder}
        publicBaseUrl={settings.publicBaseUrl}
        onClose={() => setInvoiceOrderId(null)}
        onUpdatePayment={async (orderId, paymentStatus, paymentMethod, paidAmount) => {
          try {
            await onUpdateOrderPayment(orderId, paymentStatus, paymentMethod, paidAmount);
            showToast(`Pembayaran diperbarui: ${paymentStatus} (${paymentMethod}).`);
          } catch (err) {
            showToast(
              err instanceof Error
                ? err.message
                : 'Gagal memperbarui pembayaran order.',
              'err'
            );
            throw err;
          }
        }}
        onEditOrder={(ord) => {
          setInvoiceOrderId(null);
          openEditOrderDrawer(ord);
        }}
      />

      <CommandMenu
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        customers={customers}
        orders={orders}
        tariffs={tariffs}
        onNavigateTab={setActiveTab}
        onNewOrder={(catId) =>
          openNewOrderDrawer(catId ? { categoryId: catId } : null)
        }
        onSelectCustomer={(cust) => setSelectedCustomerKey(cust.key)}
        onSelectOrder={openEditOrderDrawer}
        onExportCSV={handleExportCSV}
        onBackupJSON={handleBackupJSON}
      />

      {incomingOrderAlert && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-4 top-20 z-50 w-[min(92vw,390px)] rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] p-4 text-[var(--memphis-plum)]"
          style={{ boxShadow: '6px 6px 0 0 var(--memphis-pink)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-pink)] text-[var(--memphis-cream)]">
                <Bell className="h-4 w-4" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded border-2 border-[var(--memphis-plum)] px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      incomingOrderAlert.isTest
                        ? 'bg-[var(--memphis-plum)] text-[var(--memphis-yellow)]'
                        : 'bg-[var(--memphis-mint)] text-[var(--memphis-plum)]'
                    }`}
                  >
                    {incomingOrderAlert.isTest ? 'ORDER UJI' : 'ORDER BARU MASUK'}
                  </span>
                  <span className="font-mono text-[11px] font-bold">
                    {incomingOrderAlert.leadSource}
                  </span>
                </div>
                <div className="mt-1 font-mono text-sm font-bold leading-tight">
                  {incomingOrderAlert.customerName}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissIncomingAlert}
              className="memphis-focus flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] text-[var(--memphis-plum)]"
              aria-label="Tutup notifikasi order baru"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-cream)] px-3 py-2 text-xs">
            <div className="font-bold">{incomingOrderAlert.categoryName}</div>
            <div className="mt-0.5 font-mono text-[11px] font-semibold text-[var(--memphis-plum)]/80">
              {incomingOrderAlert.trackingCode || incomingOrderAlert.invoiceNumber}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('orders');
                onDismissIncomingAlert();
              }}
              className="memphis-interactive memphis-focus-on-dark min-h-[40px] rounded-xl border-2 border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-3.5 text-xs font-bold text-[var(--memphis-yellow)] shadow-[3px_3px_0_0_var(--memphis-mint)]"
            >
              Lihat Daftar Order
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          className="no-print fixed bottom-20 right-4 z-50 flex items-center gap-2.5 rounded-xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-plum)] px-4 py-2 text-xs font-bold text-[var(--memphis-cream)] lg:bottom-5 lg:right-5"
          style={{
            boxShadow:
              toast.tone === 'err'
                ? '4px 4px 0 0 var(--memphis-pink)'
                : '4px 4px 0 0 var(--memphis-mint)',
          }}
        >
          <CheckCircle2
            className={`h-4 w-4 shrink-0 ${
              toast.tone === 'err'
                ? 'text-[var(--memphis-pink)]'
                : 'text-[var(--memphis-yellow)]'
            }`}
          />
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="memphis-focus-on-dark ml-1 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--memphis-cream)] hover:bg-[var(--memphis-cream)]/15"
            aria-label="Tutup notifikasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
