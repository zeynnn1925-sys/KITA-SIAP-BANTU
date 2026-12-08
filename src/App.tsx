import { lazy, Suspense } from 'react';
import { AdminAuthScreen } from './components/AdminAuthScreen';
import { useOpsStore } from './store/useOpsStore';

const AdminDashboard = lazy(() => import('./components/AdminDashboard'));

export default function App() {
  const {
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
    retryAuthStatus,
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
  } = useOpsStore();

  if (authState !== 'authenticated') {
    return (
      <AdminAuthScreen
        authState={authState}
        requiresBootstrapToken={requiresBootstrapToken}
        authConnectionError={authConnectionError}
        onRetryConnection={retryAuthStatus}
        onSetupPasscode={setupAdminPasscode}
        onLogin={loginAdmin}
      />
    );
  }

  return (
    <Suspense
      fallback={
        <div className="memphis-scope flex min-h-screen items-center justify-center bg-[var(--memphis-cream)] p-6">
          <div
            className="rounded-2xl border-[3px] border-[var(--memphis-plum)] bg-[var(--memphis-yellow)] px-6 py-4 font-bold text-[var(--memphis-plum)]"
            style={{
              fontFamily: 'var(--memphis-font-display)',
              boxShadow: 'var(--memphis-shadow-md)',
            }}
          >
            Memuat panel admin KITA SIAP BANTU...
          </div>
        </div>
      }
    >
      <AdminDashboard
        orders={orders}
        tariffs={tariffs}
        technicians={technicians}
        customers={customers}
        analytics={analytics}
        auditEvents={auditEvents}
        adisReport={adisReport}
        storageMode={storageMode}
        settings={settings}
        sheetsMirror={sheetsMirror}
        incomingOrderAlert={incomingOrderAlert}
        todayISO={todayISO}
        onLogoutAdmin={logoutAdmin}
        onChangePasscode={changeAdminPasscode}
        onGetIntegrationsStatus={getIntegrationsStatus}
        onUpdateSettings={updateSettings}
        onRefreshSheetsMirror={refreshSheetsMirrorStatus}
        onResyncSheetsMirror={resyncSheetsMirror}
        onRetryFailedSheetsMirror={retryFailedSheetsMirror}
        onClearTestOrders={clearTestOrders}
        onDismissIncomingAlert={dismissIncomingOrderAlert}
        onSimulateWebhookLead={simulateWebhookLead}
        onRefreshAdisAudit={refreshAdisAudit}
        onUpsertOrder={upsertOrder}
        onUpdateOrderStatus={updateOrderStatus}
        onUpdateOrderPayment={updateOrderPayment}
        onRotateOrderTechToken={rotateOrderTechToken}
        onRevokeOrderTechToken={revokeOrderTechToken}
        onDeleteOrder={deleteOrder}
        onUpsertTechnician={upsertTechnician}
        onToggleTechnicianActive={toggleTechnicianActive}
        onDeleteTechnician={deleteTechnician}
        onUpdateCategoryTariff={updateCategoryTariff}
        onCreateCategoryTariff={createCategoryTariff}
        onToggleArchiveCategory={toggleArchiveCategory}
        onResetTariffsToDefault={resetTariffsToDefault}
        onListServerBackups={listServerBackups}
        onRunServerBackup={runServerBackup}
        onDownloadServerBackup={downloadServerBackup}
        onImportBackupData={importBackupData}
        onImportSheetsOrders={importSheetsOrders}
        onResetSampleData={resetSampleData}
      />
    </Suspense>
  );
}
