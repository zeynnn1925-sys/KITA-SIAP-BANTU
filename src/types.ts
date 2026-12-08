export type ServiceCategoryId = string;

export type ServiceIconKey =
  | 'cuci_toren'
  | 'home_cleaning'
  | 'caregiver'
  | 'home_care_fisio'
  | 'massage_bekam'
  | 'jastip'
  | 'transportasi_supir'
  | 'ojek_panggilan'
  | 'guide_lokal'
  | 'tukang_bangunan'
  | 'teknisi_rumahan'
  | 'packing_pindahan'
  | 'jasa_custom'
  | 'sparkles'
  | 'wrench'
  | 'shield'
  | 'truck'
  | 'heart'
  | 'briefcase'
  | 'megaphone';

export const CANONICAL_LEAD_SOURCES = [
  'WhatsApp',
  'TikTok',
  'Instagram',
  'Facebook',
  'Website',
  'Langganan/Repeat',
  'Lainnya',
] as const;

export type LeadSource = (typeof CANONICAL_LEAD_SOURCES)[number];

export const CANONICAL_ORDER_STATUSES = [
  'Baru Masuk',
  'Dijadwalkan',
  'Dikerjakan',
  'Selesai',
  'Dibatalkan',
] as const;

export type OrderStatus = (typeof CANONICAL_ORDER_STATUSES)[number];

export function normalizeLeadSource(
  raw: unknown,
  fallback: LeadSource = 'Lainnya'
): LeadSource {
  const clean = String(raw ?? '').trim();
  if (!clean) return fallback;
  const lower = clean.toLowerCase();

  for (const canonical of CANONICAL_LEAD_SOURCES) {
    if (canonical.toLowerCase() === lower) {
      return canonical;
    }
  }

  if (lower === 'wa' || lower === 'whatsapp') return 'WhatsApp';
  if (lower === 'tt' || lower === 'tiktok') return 'TikTok';
  if (lower === 'ig' || lower === 'instagram') return 'Instagram';
  if (lower === 'fb' || lower === 'facebook' || lower === 'meta') return 'Facebook';
  if (lower === 'web' || lower === 'website') return 'Website';
  if (
    lower === 'repeat order' ||
    lower === 'repeat_order' ||
    lower === 'repeat' ||
    lower === 'langganan' ||
    lower === 'langganan/repeat'
  ) {
    return 'Langganan/Repeat';
  }
  return 'Lainnya';
}

export interface TariffSpecOption {
  id: string;
  label: string;
  basePrice: number;
}

export interface TariffConditionOption {
  id: string;
  label: string;
  extraCost: number;
}

export interface ServiceTariffCategory {
  id: ServiceCategoryId;
  code: string;
  name: string;
  shortName: string;
  description: string;
  iconKey: ServiceIconKey;
  specLabel: string;
  conditionLabel: string;
  repeatCycleDays: number;
  isCustom?: boolean;
  isActive: boolean;
  showOnPublic: boolean;
  sortOrder: number;
  specs: TariffSpecOption[];
  conditions: TariffConditionOption[];
}

export type PaymentStatus = 'Belum Bayar' | 'DP' | 'Lunas';

export type PaymentMethod = 'Transfer Bank' | 'QRIS' | 'Tunai';

export interface Technician {
  id: string;
  name: string;
  phone: string;
  specialtyCategoryIds: ServiceCategoryId[];
  isActive: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceOrder {
  id: string;
  invoiceNumber: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  customerName: string;
  customerPhone: string;
  address: string;
  area: string;
  leadSource: LeadSource;
  campaignTag?: string;
  externalRef?: string;
  status: OrderStatus;
  categoryId: ServiceCategoryId;
  categoryName: string;
  specId: string;
  specLabel: string;
  conditionId: string;
  conditionLabel: string;
  customServiceName?: string;
  technicianId?: string | null;
  technicianName?: string | null;
  basePrice: number;
  conditionCost: number;
  discount: number;
  totalPrice: number;
  operationalCost: number;
  technicianFee: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  notes: string;
  beforePhotos?: string[];
  afterPhotos?: string[];
  fieldReportNotes?: string;
  techPortalToken?: string;
  trackingCode?: string;
  isTest?: boolean;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
}

export type PublicPortalMode = 'bio' | 'booking' | 'track';

export type AdminAuthState = 'loading' | 'needs_setup' | 'locked' | 'authenticated';

export interface PublicServiceCatalogItem {
  id: ServiceCategoryId;
  code: string;
  name: string;
  shortName: string;
  description: string;
  iconKey: ServiceIconKey;
  specLabel: string;
  conditionLabel: string;
  isCustom?: boolean;
  sortOrder: number;
  priceRangeMin?: number;
  priceRangeMax?: number;
  specs: TariffSpecOption[];
  conditions: TariffConditionOption[];
}

export type DpCancellationPolicy = 'refund_or_forfeit' | 'require_refund';
export type InvoiceNumberFormat = 'KSB-YYMMDD-XXX' | 'KSB-YYYYMMDD-XXXX';

export interface SystemSettings {
  publicBaseUrl: string;
  embedAllowedOrigins: string;
  bookingMaxDaysAhead?: number;
  closedWeekdays?: number[];
  holidayDatesISO?: string[];
  maxOrdersPerTechPerDay?: number;
  enforceTechSpecialtyFilter?: boolean;
  dpCancellationPolicy?: DpCancellationPolicy;
  lunasSurveyDeductionIdr?: number;
  requireRefundReference?: boolean;
  invoiceFormat?: InvoiceNumberFormat;
  auditRetentionDays?: number;
  backupRetentionDays?: number;
  preRestoreRetentionDays?: number;
  mediaRetentionDays?: number;
}

export interface SheetsMirrorStatus {
  configured: boolean;
  spreadsheetId: string;
  tabName: string;
  serviceAccountEmail: string | null;
  pendingCount: number;
  failedCount: number;
  lastSuccessAt: string | null;
  lastError: string | null;
}

export interface IncomingOrderAlert {
  orderId: string;
  invoiceNumber: string;
  trackingCode?: string;
  customerName: string;
  categoryName: string;
  leadSource: LeadSource;
  isTest?: boolean;
  timestamp: string;
}

export interface PublicTrackOrderResult {
  trackingCode: string;
  maskedCustomerName: string;
  serviceName: string;
  specLabel: string;
  conditionLabel: string;
  date: string;
  time: string;
  area: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  totalPrice: number;
  paidAmount: number;
  technicianName: string | null;
  beforePhotos: string[];
  afterPhotos: string[];
  fieldReportNotes: string;
  updatedAt: string;
}

export interface TechnicianPortalTask {
  orderId: string;
  trackingCode: string;
  date: string;
  time: string;
  customerName: string;
  customerPhone: string;
  address: string;
  area: string;
  status: OrderStatus;
  serviceName: string;
  specLabel: string;
  conditionLabel: string;
  technicianName: string;
  notes: string;
  beforePhotos: string[];
  afterPhotos: string[];
  fieldReportNotes: string;
  updatedAt: string;
  expiresAt?: string | null;
}

export interface DailyBackupInfo {
  fileName: string;
  dateISO: string;
  sizeBytes: number;
  createdAt: string;
}

export interface SlotAvailabilityItem {
  time: string;
  bookedCount: number;
  availableCount: number;
  status: 'tersedia' | 'terbatas' | 'penuh';
}

export interface PublicAvailabilityResponse {
  date: string;
  categoryId?: string | null;
  activeTechniciansCount: number;
  isClosedDay: boolean;
  closedReason: string | null;
  bookingMaxDaysAhead: number;
  maxOrdersPerTechPerDay: number;
  enforceTechSpecialtyFilter: boolean;
  slots: SlotAvailabilityItem[];
}

export type FollowUpStatus =
  | 'Jatuh Tempo'
  | 'Perlu Follow-Up'
  | 'Terjadwal'
  | 'Aman';

export interface CustomerOrderTimelineItem {
  order: ServiceOrder;
  daysSincePrevious: number | null;
}

export interface CustomerRecord {
  key: string; // normalized phone or fallback name
  name: string;
  phone: string;
  normalizedPhone: string;
  latestAddress: string;
  latestArea: string;
  firstLeadSource: LeadSource;
  totalOrders: number;
  completedOrders: number;
  activeOrdersCount: number;
  totalSpend: number; // LTV from non-cancelled orders (or completed)
  completedSpend: number;
  firstOrderDate: string;
  lastOrderDate: string;
  lastCategoryId: ServiceCategoryId;
  lastCategoryName: string;
  lastSpecLabel: string;
  repeatCycleDays: number;
  daysSinceLastOrder: number;
  averageGapDays: number | null;
  recommendedNextDate: string;
  daysUntilDue: number; // negative means overdue
  followUpStatus: FollowUpStatus;
  timeline: CustomerOrderTimelineItem[];
}

export type ActiveTab =
  | 'dashboard'
  | 'orders'
  | 'schedule'
  | 'customers'
  | 'tariffs'
  | 'channels'
  | 'sheets'
  | 'audit'
  | 'sentinel'
  | 'settings';

export type DatePeriodFilter = 'all' | 'today' | '7d' | '30d' | 'month' | 'custom';

export interface AuditEventRecord {
  id: number;
  eventAt: string;
  entityType: 'order' | 'tariff' | 'customer' | 'technician' | 'system';
  entityId: string;
  action: string;
  actor: string;
  summary: string;
}

export interface AdisValidationCheck {
  id: string;
  gate: string;
  name: string;
  status: 'PASS' | 'FAIL';
  measuredValue: string;
  expectedRule: string;
}

export interface AdisDataContractField {
  table: string;
  column: string;
  type: string;
  keyStatus: string;
  sensitivity: 'Public' | 'Internal' | 'Confidential (PII)';
  definition: string;
}

export interface AdisFormulaDefinition {
  id: string;
  metric: string;
  formula: string;
  basis: string;
  unit: string;
}

export interface AdisMigrationRecord {
  version: string;
  description: string;
  appliedAt: string;
}

export interface AdisAuditReport {
  engine: string;
  generatedAtUtc: string;
  currency: string;
  accountingBasis: string;
  tableCounts: {
    serviceCategories: number;
    tariffSpecs: number;
    tariffConditions: number;
    technicians: number;
    customers: number;
    serviceOrders: number;
    auditEvents: number;
  };
  reconciliation: {
    ordersCount: number;
    validOrdersCount: number;
    completedRevenueIdr: number;
    pipelineRevenueIdr: number;
    collectedPaidIdr: number;
    outstandingReceivableIdr: number;
    totalOperationalCostIdr?: number;
    totalTechnicianFeeIdr?: number;
    completedNetProfitIdr?: number;
    categoryRevenueSumIdr: number;
    reconciliationDiffIdr: number;
    completenessPct: number;
    duplicateInvoiceCount: number;
  };
  checks: AdisValidationCheck[];
  migrations: AdisMigrationRecord[];
  dataDictionary: AdisDataContractField[];
  formulas: AdisFormulaDefinition[];
}

export type AdisBiPeriodKey = 'daily' | 'weekly' | 'monthly' | 'annual';

export interface AdisBiPeriodMetrics {
  period: AdisBiPeriodKey;
  label: string;
  startDate: string;
  endDate: string;
  ordersCount: number;
  completedOrdersCount: number;
  cancelledOrdersCount: number;
  pipelineRevenueIdr: number;
  completedRevenueIdr: number;
  cashReceivedGrossIdr: number;
  refundsIdr: number;
  netCashCollectedIdr: number;
  outstandingReceivableIdr: number;
  expensesOperationalIdr: number;
  expensesTechnicianFeeIdr: number;
  totalExpensesIdr: number;
  grossProfitCompletedIdr: number;
  netProfitCompletedIdr: number;
}

export interface AdisBiServicePerformanceItem {
  categoryId: string;
  categoryName: string;
  ordersCount: number;
  completedCount: number;
  pipelineRevenueIdr: number;
  completedRevenueIdr: number;
  expensesIdr: number;
  netProfitIdr: number;
  netMarginPct: number;
  shareOfPipelinePct: number;
}

export interface AdisBiTechnicianPerformanceItem {
  technicianId: string;
  technicianName: string;
  isActive: boolean;
  assignedCount: number;
  completedCount: number;
  completionRatePct: number;
  totalRevenueHandledIdr: number;
  totalFeeEarnedIdr: number;
}

export interface AdisBiTopCustomerItem {
  customerId: string;
  name: string;
  maskedPhone: string;
  ordersCount: number;
  completedOrdersCount: number;
  ltvIdr: number;
}

export interface AdisBiLeadConversionItem {
  leadSource: string;
  totalLeads: number;
  completedCount: number;
  cancelledCount: number;
  conversionRatePct: number;
  pipelineRevenueIdr: number;
}

export interface AdisBiReconciliationCheck {
  name: string;
  passed: boolean;
  diffIdr: number;
  detail: string;
}

export interface AdisBiReport {
  generatedAtUtc: string;
  referenceDateISO: string;
  ledgerActive: boolean;
  financialSummary: {
    ordersCount: number;
    validOrdersCount: number;
    completedOrdersCount: number;
    cancelledOrdersCount: number;
    pipelineRevenueIdr: number;
    completedRevenueIdr: number;
    cancelledValueIdr: number;
    cashReceivedGrossIdr: number;
    refundsIdr: number;
    netCashCollectedIdr: number;
    outstandingReceivableIdr: number;
    expensesOperationalIdr: number;
    expensesTechnicianFeeIdr: number;
    totalExpensesIdr: number;
    completedOperationalCostIdr: number;
    completedTechnicianFeeIdr: number;
    grossProfitCompletedIdr: number;
    netProfitCompletedIdr: number;
  };
  periods: AdisBiPeriodMetrics[];
  servicePerformance: AdisBiServicePerformanceItem[];
  technicianPerformance: AdisBiTechnicianPerformanceItem[];
  customerAnalytics: {
    totalCustomers: number;
    repeatCustomers: number;
    newCustomersInMonth: number;
    repeatRatePct: number;
    topCustomersByLtv: AdisBiTopCustomerItem[];
  };
  bookingConversion: {
    totalOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    completionRatePct: number;
    cancellationRatePct: number;
    byLeadSource: AdisBiLeadConversionItem[];
  };
  operationalPerformance: {
    pendingUnassignedCount: number;
    activeInProgressCount: number;
    overdueScheduledCount: number;
    fieldReportCompliancePct: number;
  };
  reconciliation: {
    reconciled: boolean;
    orderLedgerMismatches: number;
    cashPlusReceivableDiffIdr: number;
    categorySumDiffIdr: number;
    ledgerNetCashIdr: number;
    ordersNetPaidIdr: number;
    checks: AdisBiReconciliationCheck[];
  };
}



