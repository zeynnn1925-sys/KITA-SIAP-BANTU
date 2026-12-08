import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  CANONICAL_LEAD_SOURCES,
  CANONICAL_ORDER_STATUSES,
  normalizeLeadSource,
  type AuditEventRecord,
  type DpCancellationPolicy,
  type InvoiceNumberFormat,
  type LeadSource,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type PublicAvailabilityResponse,
  type PublicServiceCatalogItem,
  type PublicTrackOrderResult,
  type ServiceCategoryId,
  type ServiceIconKey,
  type ServiceOrder,
  type ServiceTariffCategory,
  type SlotAvailabilityItem,
  type SystemSettings,
  type Technician,
  type TechnicianPortalTask,
} from '../../src/types.ts';
import { DEFAULT_MASTER_TARIFFS } from '../../src/utils/defaultCatalog.ts';
import { normalizePhone } from '../../src/utils/format.ts';
import {
  ensureTechTokenForOrder,
  getActiveTechTokensMap,
  revokeTechTokensForOrder,
  syncTechTokenExpiryForOrderStatus,
} from '../auth.ts';
import { enqueueSheetsSync } from '../integrations/googleSheetsMirror.ts';
import { HttpError } from '../security/logger.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../utils/time.ts';
import { createPreRestoreSnapshot } from './backup.ts';
import {
  generateRandomTrackingCode,
  getDb,
  seedDatabaseIfEmpty,
} from './database.ts';
import {
  allocateNextInvoiceSequenceTx,
  executeLedgerMutationInOpenTx,
  getLedgerNetForOrder,
  hasTable,
  listLedgerTransactionsForOrder,
  runPhase3Reconciliation,
  syncOrderLedgerDeltaInOpenTx,
  type LedgerBalanceSummary,
  type LedgerTransactionRecord,
  type LedgerTransactionType,
  type Phase3ReconciliationReport,
  type RecordLedgerInput,
} from './phase3LedgerAndInvoice.ts';

const VALID_LEAD_SOURCES = new Set<LeadSource>(CANONICAL_LEAD_SOURCES);

const VALID_ORDER_STATUSES = new Set<OrderStatus>(CANONICAL_ORDER_STATUSES);

const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, Set<OrderStatus>> = {
  'Baru Masuk': new Set<OrderStatus>(['Baru Masuk', 'Dijadwalkan', 'Dikerjakan', 'Dibatalkan']),
  Dijadwalkan: new Set<OrderStatus>(['Baru Masuk', 'Dijadwalkan', 'Dikerjakan', 'Selesai', 'Dibatalkan']),
  Dikerjakan: new Set<OrderStatus>(['Dijadwalkan', 'Dikerjakan', 'Selesai', 'Dibatalkan']),
  Selesai: new Set<OrderStatus>(['Selesai']),
  Dibatalkan: new Set<OrderStatus>(['Dibatalkan']),
};

function assertOrderStatusTransition(fromStatus: OrderStatus, toStatus: OrderStatus): void {
  const allowed = ALLOWED_ORDER_TRANSITIONS[fromStatus];
  if (!allowed || !allowed.has(toStatus)) {
    throw new HttpError(
      409,
      `Transisi status order tidak diizinkan: ${fromStatus} -> ${toStatus}.`
    );
  }
}

function isValidCalendarDateISO(dateISO: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return false;
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const VALID_PAYMENT_STATUSES = new Set<PaymentStatus>([
  'Belum Bayar',
  'DP',
  'Lunas',
]);

const VALID_PAYMENT_METHODS = new Set<PaymentMethod>([
  'Transfer Bank',
  'QRIS',
  'Tunai',
]);

const VALID_ICON_KEYS = new Set<ServiceIconKey>([
  'cuci_toren',
  'home_cleaning',
  'caregiver',
  'home_care_fisio',
  'massage_bekam',
  'jastip',
  'transportasi_supir',
  'ojek_panggilan',
  'guide_lokal',
  'tukang_bangunan',
  'teknisi_rumahan',
  'packing_pindahan',
  'jasa_custom',
  'sparkles',
  'wrench',
  'shield',
  'truck',
  'heart',
  'briefcase',
  'megaphone',
]);

function safeIconKey(raw: string | undefined | null): ServiceIconKey {
  if (raw && VALID_ICON_KEYS.has(raw as ServiceIconKey)) {
    return raw as ServiceIconKey;
  }
  return 'jasa_custom';
}

const DATA_IMAGE_REGEX = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const MAX_PHOTOS_PER_BUCKET = 4;
const MAX_PHOTO_DECODED_BYTES = 350 * 1024;
const MAX_PHOTO_DATAURL_CHARS = 500_000;

function sanitizeText(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function hasValidImageMagicBytes(
  mimeSubtype: string,
  buf: Buffer
): boolean {
  if (mimeSubtype === 'jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeSubtype === 'png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeSubtype === 'webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function safeParsePhotos(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is string =>
          typeof item === 'string' &&
          item.length <= MAX_PHOTO_DATAURL_CHARS &&
          DATA_IMAGE_REGEX.test(item)
      )
      .slice(0, MAX_PHOTOS_PER_BUCKET);
  } catch {
    return [];
  }
}

function sanitizeIncomingPhotos(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const clean: string[] = [];
  for (const item of raw) {
    if (clean.length >= MAX_PHOTOS_PER_BUCKET) break;
    if (typeof item !== 'string') continue;
    if (item.length > MAX_PHOTO_DATAURL_CHARS) {
      throw new Error('Ukuran gambar terlalu besar setelah kompresi (maks ~350KB/foto).');
    }
    const match = DATA_IMAGE_REGEX.exec(item);
    if (!match) {
      throw new Error('Format foto tidak valid. Gunakan JPEG, PNG, atau WebP.');
    }
    const [, subtype, b64] = match;
    const decoded = Buffer.from(b64, 'base64');
    if (decoded.length === 0 || decoded.length > MAX_PHOTO_DECODED_BYTES) {
      throw new Error('Ukuran file foto melebihi batas maksimal 350KB.');
    }
    if (!hasValidImageMagicBytes(subtype, decoded)) {
      throw new Error('Signature file foto tidak sesuai format JPEG, PNG, atau WebP.');
    }
    clean.push(item);
  }
  return clean;
}

function maskCustomerName(name: string): string {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Pelanggan';
  return parts
    .map((p) => (p.length <= 2 ? p[0] + '*' : p.slice(0, 2) + '*'.repeat(Math.min(5, p.length - 2))))
    .join(' ');
}

function generateUniqueTrackingCodeTx(): string {
  const db = getDb();
  let code = generateRandomTrackingCode();
  while (db.prepare('SELECT 1 FROM service_orders WHERE tracking_code = ?').get(code)) {
    code = generateRandomTrackingCode();
  }
  return code;
}

export interface ServerUpsertOrderInput {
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
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paidAmount?: number;
  notes: string;
  saveToMasterTariff?: boolean;
  isTest?: boolean;
}

export interface ServerPublicOrderInput {
  customerName: string;
  customerPhone: string;
  address?: string;
  area?: string;
  date?: string;
  time?: string;
  leadSource?: string;
  campaignTag?: string;
  externalRef?: string;
  idempotencyKey?: string;
  categoryId?: string;
  jasa?: string;
  detail?: string;
  specId?: string;
  conditionId?: string;
  customServiceName?: string;
  notes?: string;
  isTest?: boolean;
}

export type CreateOrderSource = 'public_portal' | 'webhook' | 'admin';

export interface UnifiedCreateOrderResult {
  order: ServiceOrder;
  duplicate: boolean;
}

export interface ServerCreateTariffInput {
  name: string;
  shortName?: string;
  description?: string;
  iconKey?: ServiceIconKey;
  specLabel?: string;
  conditionLabel?: string;
  repeatCycleDays?: number;
  showOnPublic?: boolean;
  isCustom?: boolean;
  specs?: { label: string; basePrice: number }[];
  conditions?: { label: string; extraCost: number }[];
}

export interface ServerUpsertTechnicianInput {
  id?: string;
  name: string;
  phone: string;
  specialtyCategoryIds: ServiceCategoryId[];
  isActive?: boolean;
  notes?: string;
}

function normalizePaymentValues(
  totalPrice: number,
  paymentStatus?: PaymentStatus,
  paymentMethod?: PaymentMethod,
  paidAmount?: number
): {
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paidAmount: number;
} {
  const safeStatus: PaymentStatus =
    paymentStatus && VALID_PAYMENT_STATUSES.has(paymentStatus)
      ? paymentStatus
      : 'Belum Bayar';
  const safeMethod: PaymentMethod =
    paymentMethod && VALID_PAYMENT_METHODS.has(paymentMethod)
      ? paymentMethod
      : 'Transfer Bank';

  if (safeStatus === 'Lunas') {
    return {
      paymentStatus: 'Lunas',
      paymentMethod: safeMethod,
      paidAmount: totalPrice,
    };
  }
  if (safeStatus === 'Belum Bayar') {
    return {
      paymentStatus: 'Belum Bayar',
      paymentMethod: safeMethod,
      paidAmount: 0,
    };
  }

  const clampedDp = Math.min(
    totalPrice,
    Math.max(0, Math.round(Number(paidAmount) || 0))
  );
  return {
    paymentStatus: 'DP',
    paymentMethod: safeMethod,
    paidAmount: clampedDp,
  };
}

export function getAllTariffs(): ServiceTariffCategory[] {
  const db = getDb();
  const catRows = db
    .prepare(
      `SELECT id, code, name, short_name, description, icon_key,
              spec_label, condition_label, repeat_cycle_days, is_custom,
              is_active, show_on_public, sort_order
       FROM service_categories
       ORDER BY sort_order ASC, code ASC`
    )
    .all() as {
    id: ServiceCategoryId;
    code: string;
    name: string;
    short_name: string;
    description: string;
    icon_key: string;
    spec_label: string;
    condition_label: string;
    repeat_cycle_days: number;
    is_custom: number;
    is_active: number;
    show_on_public: number;
    sort_order: number;
  }[];

  const specStmt = db.prepare(
    `SELECT id, label, base_price
     FROM tariff_specs
     WHERE category_id = ?
     ORDER BY sort_order ASC`
  );
  const condStmt = db.prepare(
    `SELECT id, label, extra_cost
     FROM tariff_conditions
     WHERE category_id = ?
     ORDER BY sort_order ASC`
  );

  return catRows.map((cat) => {
    const specs = (
      specStmt.all(cat.id) as { id: string; label: string; base_price: number }[]
    ).map((s) => ({
      id: s.id,
      label: s.label,
      basePrice: s.base_price,
    }));

    const conditions = (
      condStmt.all(cat.id) as { id: string; label: string; extra_cost: number }[]
    ).map((c) => ({
      id: c.id,
      label: c.label,
      extraCost: c.extra_cost,
    }));

    return {
      id: cat.id,
      code: cat.code,
      name: cat.name,
      shortName: cat.short_name,
      description: cat.description ?? '',
      iconKey: safeIconKey(cat.icon_key || cat.id),
      specLabel: cat.spec_label,
      conditionLabel: cat.condition_label,
      repeatCycleDays: cat.repeat_cycle_days,
      isCustom: cat.is_custom === 1,
      isActive: cat.is_active !== 0,
      showOnPublic: cat.show_on_public !== 0,
      sortOrder: cat.sort_order ?? 0,
      specs,
      conditions,
    };
  });
}

const SETTING_PUBLIC_BASE_URL = 'public_base_url';
const SETTING_EMBED_ALLOWED_ORIGINS = 'embed_allowed_origins';
const SETTING_BOOKING_MAX_DAYS_AHEAD = 'booking_max_days_ahead';
const SETTING_CLOSED_WEEKDAYS = 'closed_weekdays';
const SETTING_HOLIDAY_DATES_ISO = 'holiday_dates_iso';
const SETTING_MAX_ORDERS_PER_TECH_PER_DAY = 'max_orders_per_tech_per_day';
const SETTING_ENFORCE_TECH_SPECIALTY_FILTER = 'enforce_tech_specialty_filter';
const SETTING_DP_CANCELLATION_POLICY = 'dp_cancellation_policy';
const SETTING_LUNAS_SURVEY_DEDUCTION_IDR = 'lunas_survey_deduction_idr';
const SETTING_REQUIRE_REFUND_REFERENCE = 'require_refund_reference';
const SETTING_INVOICE_FORMAT = 'invoice_format';
const SETTING_AUDIT_RETENTION_DAYS = 'audit_retention_days';
const SETTING_BACKUP_RETENTION_DAYS = 'backup_retention_days';
const SETTING_PRE_RESTORE_RETENTION_DAYS = 'pre_restore_retention_days';
const SETTING_MEDIA_RETENTION_DAYS = 'media_retention_days';

export const DEFAULT_OPERATIONAL_SETTINGS = {
  bookingMaxDaysAhead: 90,
  closedWeekdays: [] as number[],
  holidayDatesISO: [] as string[],
  maxOrdersPerTechPerDay: 4,
  enforceTechSpecialtyFilter: true,
  dpCancellationPolicy: 'refund_or_forfeit' as DpCancellationPolicy,
  lunasSurveyDeductionIdr: 0,
  requireRefundReference: true,
  invoiceFormat: 'KSB-YYMMDD-XXX' as InvoiceNumberFormat,
  auditRetentionDays: 730,
  backupRetentionDays: 30,
  preRestoreRetentionDays: 7,
  mediaRetentionDays: 365,
};

const WEEKDAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

function parseClampedInt(
  raw: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  const rounded = Math.round(n);
  return Math.max(min, Math.min(max, rounded));
}

function parseBoolSetting(raw: unknown, fallback: boolean): boolean {
  if (typeof raw === 'boolean') return raw;
  const str = String(raw ?? '').trim().toLowerCase();
  if (str === 'true' || str === '1' || str === 'yes') return true;
  if (str === 'false' || str === '0' || str === 'no') return false;
  return fallback;
}

function parseClosedWeekdays(raw: unknown): number[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = raw.split(/[\s,;]+/).filter(Boolean);
    }
  }
  const unique = new Set<number>();
  for (const item of list) {
    const n = Number(item);
    if (Number.isInteger(n) && n >= 0 && n <= 6) {
      unique.add(n);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

function parseHolidayDates(raw: unknown): string[] {
  let list: unknown[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = raw.split(/[\s,;]+/).filter(Boolean);
    }
  }
  const unique = new Set<string>();
  for (const item of list) {
    const dateStr = String(item ?? '').trim();
    if (isValidCalendarDateISO(dateStr)) {
      unique.add(dateStr);
    }
  }
  return Array.from(unique).sort();
}

export function getJakartaWeekday(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isDateClosedByPolicy(
  dateISO: string,
  settings: SystemSettings
): { closed: boolean; reason: string | null } {
  const holidaySet = new Set(settings.holidayDatesISO ?? []);
  if (holidaySet.has(dateISO)) {
    return {
      closed: true,
      reason: `Tanggal ${dateISO} ditetapkan sebagai hari libur operasional.`,
    };
  }
  const weekday = getJakartaWeekday(dateISO);
  const closedWeekdays = settings.closedWeekdays ?? [];
  if (closedWeekdays.includes(weekday)) {
    const dayName = WEEKDAY_NAMES_ID[weekday] ?? 'Hari Libur';
    return {
      closed: true,
      reason: `Hari ${dayName} (${dateISO}) ditetapkan sebagai hari tutup operasional rutin.`,
    };
  }
  return { closed: false, reason: null };
}

export function normalizeEmbedOriginsList(raw: string): string[] {
  const parts = String(raw ?? '')
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const valid: string[] = [];
  const seen = new Set<string>();
  for (const token of parts) {
    try {
      const parsed = new URL(token);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      const origin = parsed.origin;
      if (!seen.has(origin)) {
        seen.add(origin);
        valid.push(origin);
      }
    } catch {
      // ignore invalid origin token
    }
  }
  return valid;
}

export function getSystemSettings(): SystemSettings {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT key, value FROM app_settings WHERE key IN (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    )
    .all(
      SETTING_PUBLIC_BASE_URL,
      SETTING_EMBED_ALLOWED_ORIGINS,
      SETTING_BOOKING_MAX_DAYS_AHEAD,
      SETTING_CLOSED_WEEKDAYS,
      SETTING_HOLIDAY_DATES_ISO,
      SETTING_MAX_ORDERS_PER_TECH_PER_DAY,
      SETTING_ENFORCE_TECH_SPECIALTY_FILTER,
      SETTING_DP_CANCELLATION_POLICY,
      SETTING_LUNAS_SURVEY_DEDUCTION_IDR,
      SETTING_REQUIRE_REFUND_REFERENCE,
      SETTING_INVOICE_FORMAT,
      SETTING_AUDIT_RETENTION_DAYS,
      SETTING_BACKUP_RETENTION_DAYS,
      SETTING_PRE_RESTORE_RETENTION_DAYS,
      SETTING_MEDIA_RETENTION_DAYS
    ) as { key: string; value: string }[];

  const map = new Map(rows.map((r) => [r.key, r.value]));

  const rawBase = map.has(SETTING_PUBLIC_BASE_URL)
    ? map.get(SETTING_PUBLIC_BASE_URL)!
    : process.env.PUBLIC_BASE_URL?.trim() || '';
  const rawEmbed = map.has(SETTING_EMBED_ALLOWED_ORIGINS)
    ? map.get(SETTING_EMBED_ALLOWED_ORIGINS)!
    : process.env.KSB_EMBED_ALLOWED_ORIGINS?.trim() || '';

  const dpRaw = map.get(SETTING_DP_CANCELLATION_POLICY);
  const dpCancellationPolicy: DpCancellationPolicy =
    dpRaw === 'require_refund' ? 'require_refund' : DEFAULT_OPERATIONAL_SETTINGS.dpCancellationPolicy;

  const invRaw = map.get(SETTING_INVOICE_FORMAT);
  const invoiceFormat: InvoiceNumberFormat =
    invRaw === 'KSB-YYYYMMDD-XXXX' ? 'KSB-YYYYMMDD-XXXX' : DEFAULT_OPERATIONAL_SETTINGS.invoiceFormat;

  return {
    publicBaseUrl: rawBase.trim().replace(/\/+$/, ''),
    embedAllowedOrigins: rawEmbed.trim(),
    bookingMaxDaysAhead: parseClampedInt(
      map.get(SETTING_BOOKING_MAX_DAYS_AHEAD),
      DEFAULT_OPERATIONAL_SETTINGS.bookingMaxDaysAhead,
      1,
      365
    ),
    closedWeekdays: parseClosedWeekdays(map.get(SETTING_CLOSED_WEEKDAYS)),
    holidayDatesISO: parseHolidayDates(map.get(SETTING_HOLIDAY_DATES_ISO)),
    maxOrdersPerTechPerDay: parseClampedInt(
      map.get(SETTING_MAX_ORDERS_PER_TECH_PER_DAY),
      DEFAULT_OPERATIONAL_SETTINGS.maxOrdersPerTechPerDay,
      0,
      24
    ),
    enforceTechSpecialtyFilter: parseBoolSetting(
      map.get(SETTING_ENFORCE_TECH_SPECIALTY_FILTER),
      DEFAULT_OPERATIONAL_SETTINGS.enforceTechSpecialtyFilter
    ),
    dpCancellationPolicy,
    lunasSurveyDeductionIdr: parseClampedInt(
      map.get(SETTING_LUNAS_SURVEY_DEDUCTION_IDR),
      DEFAULT_OPERATIONAL_SETTINGS.lunasSurveyDeductionIdr,
      0,
      1_000_000
    ),
    requireRefundReference: parseBoolSetting(
      map.get(SETTING_REQUIRE_REFUND_REFERENCE),
      DEFAULT_OPERATIONAL_SETTINGS.requireRefundReference
    ),
    invoiceFormat,
    auditRetentionDays: parseClampedInt(
      map.get(SETTING_AUDIT_RETENTION_DAYS),
      DEFAULT_OPERATIONAL_SETTINGS.auditRetentionDays,
      90,
      3650
    ),
    backupRetentionDays: parseClampedInt(
      map.get(SETTING_BACKUP_RETENTION_DAYS),
      DEFAULT_OPERATIONAL_SETTINGS.backupRetentionDays,
      7,
      365
    ),
    preRestoreRetentionDays: parseClampedInt(
      map.get(SETTING_PRE_RESTORE_RETENTION_DAYS),
      DEFAULT_OPERATIONAL_SETTINGS.preRestoreRetentionDays,
      1,
      90
    ),
    mediaRetentionDays: parseClampedInt(
      map.get(SETTING_MEDIA_RETENTION_DAYS),
      DEFAULT_OPERATIONAL_SETTINGS.mediaRetentionDays,
      30,
      3650
    ),
  };
}

export function updateSystemSettingsTx(
  input: Partial<SystemSettings>
): SystemSettings {
  const db = getDb();
  const nowISO = new Date().toISOString();
  const current = getSystemSettings();

  let nextBaseUrl = current.publicBaseUrl;
  if (input.publicBaseUrl !== undefined) {
    const trimmed = String(input.publicBaseUrl ?? '').trim().replace(/\/+$/, '');
    if (trimmed) {
      let parsed: URL;
      try {
        parsed = new URL(trimmed);
      } catch {
        throw new Error('PUBLIC_BASE_URL harus berupa URL valid (contoh: https://pesan.domainanda.id).');
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('PUBLIC_BASE_URL harus diawali http:// atau https://.');
      }
      nextBaseUrl = parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, ''));
    } else {
      nextBaseUrl = '';
    }
  }

  let nextEmbedOrigins = current.embedAllowedOrigins;
  if (input.embedAllowedOrigins !== undefined) {
    const rawParts = String(input.embedAllowedOrigins ?? '')
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const cleaned: string[] = [];
    for (const part of rawParts) {
      let parsed: URL;
      try {
        parsed = new URL(part);
      } catch {
        throw new Error(`Domain embed "${part}" tidak valid. Gunakan format asal lengkap seperti https://websiteanda.id`);
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error(`Domain embed "${part}" harus memakai http:// atau https://.`);
      }
      if (!cleaned.includes(parsed.origin)) {
        cleaned.push(parsed.origin);
      }
    }
    nextEmbedOrigins = cleaned.join(', ');
  }

  let nextBookingMaxDaysAhead =
    current.bookingMaxDaysAhead ?? DEFAULT_OPERATIONAL_SETTINGS.bookingMaxDaysAhead;
  if (input.bookingMaxDaysAhead !== undefined) {
    const num = Number(input.bookingMaxDaysAhead);
    if (!Number.isFinite(num) || num < 1 || num > 365) {
      throw new Error('Batas hari booking ke depan harus antara 1 hingga 365 hari.');
    }
    nextBookingMaxDaysAhead = Math.round(num);
  }

  let nextClosedWeekdays =
    current.closedWeekdays ?? DEFAULT_OPERATIONAL_SETTINGS.closedWeekdays;
  if (input.closedWeekdays !== undefined) {
    if (!Array.isArray(input.closedWeekdays)) {
      throw new Error('closedWeekdays harus berupa daftar angka hari (0–6).');
    }
    for (const d of input.closedWeekdays) {
      if (!Number.isInteger(Number(d)) || Number(d) < 0 || Number(d) > 6) {
        throw new Error('Nilai hari tutup harus angka bulat 0 (Minggu) hingga 6 (Sabtu).');
      }
    }
    nextClosedWeekdays = parseClosedWeekdays(input.closedWeekdays);
    if (nextClosedWeekdays.length >= 7) {
      throw new Error('Minimal harus ada 1 hari kerja aktif dalam seminggu.');
    }
  }

  let nextHolidayDatesISO =
    current.holidayDatesISO ?? DEFAULT_OPERATIONAL_SETTINGS.holidayDatesISO;
  if (input.holidayDatesISO !== undefined) {
    const rawItems = Array.isArray(input.holidayDatesISO)
      ? input.holidayDatesISO
      : String(input.holidayDatesISO ?? '')
          .split(/[\s,;]+/)
          .filter(Boolean);
    for (const item of rawItems) {
      const s = String(item ?? '').trim();
      if (s && !isValidCalendarDateISO(s)) {
        throw new Error(`Tanggal libur "${s}" tidak valid. Gunakan format YYYY-MM-DD.`);
      }
    }
    nextHolidayDatesISO = parseHolidayDates(rawItems);
  }

  let nextMaxOrdersPerTechPerDay =
    current.maxOrdersPerTechPerDay ?? DEFAULT_OPERATIONAL_SETTINGS.maxOrdersPerTechPerDay;
  if (input.maxOrdersPerTechPerDay !== undefined) {
    const num = Number(input.maxOrdersPerTechPerDay);
    if (!Number.isFinite(num) || num < 0 || num > 24) {
      throw new Error('Batas order per teknisi per hari harus antara 0 (tanpa batas) hingga 24.');
    }
    nextMaxOrdersPerTechPerDay = Math.round(num);
  }

  const nextEnforceTechSpecialtyFilter =
    input.enforceTechSpecialtyFilter !== undefined
      ? Boolean(input.enforceTechSpecialtyFilter)
      : (current.enforceTechSpecialtyFilter ??
          DEFAULT_OPERATIONAL_SETTINGS.enforceTechSpecialtyFilter);

  let nextDpCancellationPolicy =
    current.dpCancellationPolicy ?? DEFAULT_OPERATIONAL_SETTINGS.dpCancellationPolicy;
  if (input.dpCancellationPolicy !== undefined) {
    if (
      input.dpCancellationPolicy !== 'refund_or_forfeit' &&
      input.dpCancellationPolicy !== 'require_refund'
    ) {
      throw new Error('dpCancellationPolicy tidak valid.');
    }
    nextDpCancellationPolicy = input.dpCancellationPolicy;
  }

  let nextLunasSurveyDeductionIdr =
    current.lunasSurveyDeductionIdr ?? DEFAULT_OPERATIONAL_SETTINGS.lunasSurveyDeductionIdr;
  if (input.lunasSurveyDeductionIdr !== undefined) {
    const num = Number(input.lunasSurveyDeductionIdr);
    if (!Number.isFinite(num) || num < 0 || num > 1_000_000) {
      throw new Error('Potongan biaya survei/kunjungan refund Lunas harus antara Rp 0 hingga Rp 1.000.000.');
    }
    nextLunasSurveyDeductionIdr = Math.round(num);
  }

  const nextRequireRefundReference =
    input.requireRefundReference !== undefined
      ? Boolean(input.requireRefundReference)
      : (current.requireRefundReference ??
          DEFAULT_OPERATIONAL_SETTINGS.requireRefundReference);

  let nextInvoiceFormat =
    current.invoiceFormat ?? DEFAULT_OPERATIONAL_SETTINGS.invoiceFormat;
  if (input.invoiceFormat !== undefined) {
    if (
      input.invoiceFormat !== 'KSB-YYMMDD-XXX' &&
      input.invoiceFormat !== 'KSB-YYYYMMDD-XXXX'
    ) {
      throw new Error('Format nomor invoice tidak valid.');
    }
    nextInvoiceFormat = input.invoiceFormat;
  }

  const nextAuditRetentionDays =
    input.auditRetentionDays !== undefined
      ? (() => {
          const n = Number(input.auditRetentionDays);
          if (!Number.isFinite(n) || n < 90 || n > 3650) {
            throw new Error('Retensi audit log harus antara 90 hingga 3650 hari.');
          }
          return Math.round(n);
        })()
      : (current.auditRetentionDays ?? DEFAULT_OPERATIONAL_SETTINGS.auditRetentionDays);

  const nextBackupRetentionDays =
    input.backupRetentionDays !== undefined
      ? (() => {
          const n = Number(input.backupRetentionDays);
          if (!Number.isFinite(n) || n < 7 || n > 365) {
            throw new Error('Retensi backup harian harus antara 7 hingga 365 hari.');
          }
          return Math.round(n);
        })()
      : (current.backupRetentionDays ?? DEFAULT_OPERATIONAL_SETTINGS.backupRetentionDays);

  const nextPreRestoreRetentionDays =
    input.preRestoreRetentionDays !== undefined
      ? (() => {
          const n = Number(input.preRestoreRetentionDays);
          if (!Number.isFinite(n) || n < 1 || n > 90) {
            throw new Error('Retensi pre-restore snapshot harus antara 1 hingga 90 hari.');
          }
          return Math.round(n);
        })()
      : (current.preRestoreRetentionDays ??
          DEFAULT_OPERATIONAL_SETTINGS.preRestoreRetentionDays);

  const nextMediaRetentionDays =
    input.mediaRetentionDays !== undefined
      ? (() => {
          const n = Number(input.mediaRetentionDays);
          if (!Number.isFinite(n) || n < 30 || n > 3650) {
            throw new Error('Retensi foto/dokumen order harus antara 30 hingga 3650 hari.');
          }
          return Math.round(n);
        })()
      : (current.mediaRetentionDays ?? DEFAULT_OPERATIONAL_SETTINGS.mediaRetentionDays);

  const nextSettings: SystemSettings = {
    publicBaseUrl: nextBaseUrl,
    embedAllowedOrigins: nextEmbedOrigins,
    bookingMaxDaysAhead: nextBookingMaxDaysAhead,
    closedWeekdays: nextClosedWeekdays,
    holidayDatesISO: nextHolidayDatesISO,
    maxOrdersPerTechPerDay: nextMaxOrdersPerTechPerDay,
    enforceTechSpecialtyFilter: nextEnforceTechSpecialtyFilter,
    dpCancellationPolicy: nextDpCancellationPolicy,
    lunasSurveyDeductionIdr: nextLunasSurveyDeductionIdr,
    requireRefundReference: nextRequireRefundReference,
    invoiceFormat: nextInvoiceFormat,
    auditRetentionDays: nextAuditRetentionDays,
    backupRetentionDays: nextBackupRetentionDays,
    preRestoreRetentionDays: nextPreRestoreRetentionDays,
    mediaRetentionDays: nextMediaRetentionDays,
  };

  db.exec('BEGIN IMMEDIATE');
  try {
    const upsert = db.prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    );
    upsert.run(SETTING_PUBLIC_BASE_URL, nextBaseUrl, nowISO);
    upsert.run(SETTING_EMBED_ALLOWED_ORIGINS, nextEmbedOrigins, nowISO);
    upsert.run(SETTING_BOOKING_MAX_DAYS_AHEAD, String(nextBookingMaxDaysAhead), nowISO);
    upsert.run(SETTING_CLOSED_WEEKDAYS, JSON.stringify(nextClosedWeekdays), nowISO);
    upsert.run(SETTING_HOLIDAY_DATES_ISO, JSON.stringify(nextHolidayDatesISO), nowISO);
    upsert.run(SETTING_MAX_ORDERS_PER_TECH_PER_DAY, String(nextMaxOrdersPerTechPerDay), nowISO);
    upsert.run(SETTING_ENFORCE_TECH_SPECIALTY_FILTER, String(nextEnforceTechSpecialtyFilter), nowISO);
    upsert.run(SETTING_DP_CANCELLATION_POLICY, nextDpCancellationPolicy, nowISO);
    upsert.run(SETTING_LUNAS_SURVEY_DEDUCTION_IDR, String(nextLunasSurveyDeductionIdr), nowISO);
    upsert.run(SETTING_REQUIRE_REFUND_REFERENCE, String(nextRequireRefundReference), nowISO);
    upsert.run(SETTING_INVOICE_FORMAT, nextInvoiceFormat, nowISO);
    upsert.run(SETTING_AUDIT_RETENTION_DAYS, String(nextAuditRetentionDays), nowISO);
    upsert.run(SETTING_BACKUP_RETENTION_DAYS, String(nextBackupRetentionDays), nowISO);
    upsert.run(SETTING_PRE_RESTORE_RETENTION_DAYS, String(nextPreRestoreRetentionDays), nowISO);
    upsert.run(SETTING_MEDIA_RETENTION_DAYS, String(nextMediaRetentionDays), nowISO);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'settings', 'UPDATE_SYSTEM_SETTINGS', 'admin', ?, ?)`
    ).run(
      nowISO,
      `Pengaturan sistem & kebijakan operasional diperbarui (horizon=${nextBookingMaxDaysAhead}h, cap=${nextMaxOrdersPerTechPerDay}/teknisi/hari, retensi backup=${nextBackupRetentionDays}h).`,
      JSON.stringify(nextSettings)
    );

    db.exec('COMMIT');
    return nextSettings;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getPublicTariffs(): PublicServiceCatalogItem[] {
  return getAllTariffs()
    .filter((t) => t.isActive && t.showOnPublic)
    .map((t) => {
      const specPrices = t.specs.map((s) => s.basePrice);
      const condCosts = t.conditions.map((c) => c.extraCost);
      const minSpec = specPrices.length > 0 ? Math.min(...specPrices) : 0;
      const maxSpec = specPrices.length > 0 ? Math.max(...specPrices) : 0;
      const minCond = condCosts.length > 0 ? Math.min(...condCosts) : 0;
      const maxCond = condCosts.length > 0 ? Math.max(...condCosts) : 0;

      return {
        id: t.id,
        code: t.code,
        name: t.name,
        shortName: t.shortName,
        description: t.description,
        iconKey: t.iconKey,
        specLabel: t.specLabel,
        conditionLabel: t.conditionLabel,
        isCustom: t.isCustom,
        sortOrder: t.sortOrder,
        priceRangeMin: Math.max(0, minSpec + minCond),
        priceRangeMax: Math.max(0, maxSpec + maxCond),
        specs: t.specs,
        conditions: t.conditions,
      };
    });
}

export function getAllTechnicians(): Technician[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, name, phone, specialty_category_ids_json, is_active, notes, created_at, updated_at
       FROM technicians
       ORDER BY is_active DESC, name ASC`
    )
    .all() as {
    id: string;
    name: string;
    phone: string;
    specialty_category_ids_json: string;
    is_active: number;
    notes: string;
    created_at: string;
    updated_at: string;
  }[];

  return rows.map((r) => {
    let specialties: ServiceCategoryId[] = [];
    try {
      const parsed = JSON.parse(r.specialty_category_ids_json);
      if (Array.isArray(parsed)) specialties = parsed;
    } catch {
      specialties = [];
    }
    return {
      id: r.id,
      name: r.name,
      phone: r.phone,
      specialtyCategoryIds: specialties,
      isActive: r.is_active === 1,
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });
}

const ORDER_SELECT_SQL = `SELECT
  so.id, so.invoice_number, so.tracking_code, so.date, so.time,
  so.customer_name_snapshot, so.customer_phone_snapshot,
  so.address, so.area, so.lead_source, so.campaign_tag, so.external_ref,
  so.idempotency_key, so.is_test, so.status,
  so.category_id, so.category_name_snapshot,
  so.spec_id, so.spec_label, so.condition_id, so.condition_label,
  so.custom_service_name,
  so.technician_id, COALESCE(t.name, so.technician_name_snapshot) AS technician_name,
  so.base_price, so.condition_cost, so.discount, so.total_price,
  so.operational_cost, so.technician_fee,
  so.payment_status, so.payment_method, so.paid_amount,
  so.notes, so.before_photos_json, so.after_photos_json, so.field_report_notes,
  so.created_at, so.updated_at
FROM service_orders so
LEFT JOIN technicians t ON t.id = so.technician_id`;

interface RawOrderRow {
  id: string;
  invoice_number: string;
  tracking_code: string | null;
  date: string;
  time: string;
  customer_name_snapshot: string;
  customer_phone_snapshot: string;
  address: string;
  area: string;
  lead_source: LeadSource;
  campaign_tag: string;
  external_ref: string | null;
  idempotency_key: string | null;
  is_test: number;
  status: OrderStatus;
  category_id: ServiceCategoryId;
  category_name_snapshot: string;
  spec_id: string;
  spec_label: string;
  condition_id: string;
  condition_label: string;
  custom_service_name: string | null;
  technician_id: string | null;
  technician_name: string | null;
  base_price: number;
  condition_cost: number;
  discount: number;
  total_price: number;
  operational_cost: number;
  technician_fee: number;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  paid_amount: number;
  notes: string;
  before_photos_json: string;
  after_photos_json: string;
  field_report_notes: string;
  created_at: string;
  updated_at: string;
}

function mapRawOrderRow(r: RawOrderRow, techPortalToken?: string): ServiceOrder {
  return {
    id: r.id,
    invoiceNumber: r.invoice_number,
    trackingCode: r.tracking_code || undefined,
    date: r.date,
    time: r.time,
    customerName: r.customer_name_snapshot,
    customerPhone: r.customer_phone_snapshot,
    address: r.address,
    area: r.area,
    leadSource: normalizeLeadSource(r.lead_source, 'Lainnya'),
    campaignTag: r.campaign_tag || undefined,
    externalRef: r.external_ref || undefined,
    idempotencyKey: r.idempotency_key || undefined,
    isTest: r.is_test === 1,
    status: r.status,
    categoryId: r.category_id,
    categoryName: r.category_name_snapshot,
    specId: r.spec_id,
    specLabel: r.spec_label,
    conditionId: r.condition_id,
    conditionLabel: r.condition_label,
    customServiceName: r.custom_service_name ?? undefined,
    technicianId: r.technician_id ?? null,
    technicianName: r.technician_name ?? null,
    basePrice: r.base_price,
    conditionCost: r.condition_cost,
    discount: r.discount,
    totalPrice: r.total_price,
    operationalCost: r.operational_cost ?? 0,
    technicianFee: r.technician_fee ?? 0,
    paymentStatus: r.payment_status ?? 'Belum Bayar',
    paymentMethod: r.payment_method ?? 'Transfer Bank',
    paidAmount: r.paid_amount ?? 0,
    notes: r.notes,
    beforePhotos: safeParsePhotos(r.before_photos_json),
    afterPhotos: safeParsePhotos(r.after_photos_json),
    fieldReportNotes: r.field_report_notes || '',
    techPortalToken,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function getAllOrders(options?: { includeTechTokens?: boolean }): ServiceOrder[] {
  const includeTechTokens = options?.includeTechTokens !== false;
  const db = getDb();
  const rows = db
    .prepare(`${ORDER_SELECT_SQL} ORDER BY so.date DESC, so.time DESC, so.created_at DESC`)
    .all() as unknown as RawOrderRow[];

  // Read-only token lookup: GET operations must never mint or rotate technician tokens
  const activeTokens = includeTechTokens ? getActiveTechTokensMap() : null;
  return rows.map((r) =>
    mapRawOrderRow(
      r,
      includeTechTokens && r.technician_id ? activeTokens?.get(r.id) : undefined
    )
  );
}

export function getAuditEvents(limit = 40): AuditEventRecord[] {
  const db = getDb();
  const safeLimit = Math.max(1, Math.min(200, Math.round(limit)));
  const rows = db
    .prepare(
      `SELECT id, event_at, entity_type, entity_id, action, actor, summary
       FROM audit_events
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(safeLimit) as {
    id: number;
    event_at: string;
    entity_type: AuditEventRecord['entityType'];
    entity_id: string;
    action: string;
    actor: string;
    summary: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    eventAt: r.event_at,
    entityType: r.entity_type,
    entityId: r.entity_id,
    action: r.action,
    actor: r.actor,
    summary: r.summary,
  }));
}

function generateNextInvoiceTx(dateISO: string): string {
  const db = getDb();
  const format =
    getSystemSettings().invoiceFormat ?? DEFAULT_OPERATIONAL_SETTINGS.invoiceFormat;
  if (hasTable(db, 'invoice_sequences')) {
    return allocateNextInvoiceSequenceTx(db, dateISO, format).invoiceNumber;
  }
  const fullDigits = dateISO.replace(/-/g, '');
  const compact = format === 'KSB-YYYYMMDD-XXXX' ? fullDigits : fullDigits.slice(2);
  const padLen = format === 'KSB-YYYYMMDD-XXXX' ? 4 : 3;
  const prefix = `KSB-${compact}-`;
  const rows = db
    .prepare('SELECT invoice_number FROM service_orders WHERE invoice_number LIKE ?')
    .all(`${prefix}%`) as { invoice_number: string }[];
  let maxSeq = 0;
  for (const r of rows) {
    const seq = parseInt(r.invoice_number.slice(prefix.length), 10);
    if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
  }
  return `${prefix}${String(maxSeq + 1).padStart(padLen, '0')}`;
}

export function createOrder(
  payload: ServerUpsertOrderInput | ServerPublicOrderInput,
  source: CreateOrderSource,
  options?: { allowTestFlag?: boolean }
): UnifiedCreateOrderResult {
  const db = getDb();
  const isAdmin = source === 'admin';
  const adminPayload = isAdmin ? (payload as ServerUpsertOrderInput) : null;
  const publicPayload = !isAdmin ? (payload as ServerPublicOrderInput) : null;

  const customerName = sanitizeText(payload.customerName, 120);
  const customerPhone = sanitizeText(payload.customerPhone, 32);
  if (customerName.length < 2) {
    throw new HttpError(400, 'Nama pelanggan minimal 2 karakter.');
  }
  const normDigits = normalizePhone(customerPhone);
  if (isAdmin ? !customerPhone : normDigits.length < 8 || normDigits.length > 16) {
    throw new HttpError(400, 'Nomor WhatsApp pelanggan tidak valid (8–16 digit).');
  }
  const normPhone = normDigits || customerPhone;

  const address = sanitizeText(payload.address, 300);
  const area = sanitizeText(payload.area, 100);
  const todayWibISO = getJakartaTodayISO();
  const requestedDate = String(payload.date ?? '').trim();
  const date = isAdmin
    ? requestedDate
    : requestedDate
      ? requestedDate
      : todayWibISO;
  if (!isValidCalendarDateISO(date)) {
    throw new HttpError(400, 'Format tanggal harus YYYY-MM-DD yang valid.');
  }

  const requestedTime = String(payload.time ?? '').trim();
  const time = requestedTime || '09:00';
  if (!/^\d{2}:\d{2}$/.test(time)) {
    throw new HttpError(400, 'Format jam harus HH:MM.');
  }

  const operationalSettings = getSystemSettings();

  if (source === 'public_portal') {
    if (date < todayWibISO) {
      throw new HttpError(400, 'Tanggal pemesanan tidak boleh di masa lalu (WIB).');
    }
    const maxDaysAhead =
      operationalSettings.bookingMaxDaysAhead ??
      DEFAULT_OPERATIONAL_SETTINGS.bookingMaxDaysAhead;
    const maxHorizonISO = addDaysToDateISO(todayWibISO, maxDaysAhead);
    if (date > maxHorizonISO) {
      throw new HttpError(
        400,
        `Tanggal pemesanan maksimal ${maxDaysAhead} hari ke depan.`
      );
    }
    const closedCheck = isDateClosedByPolicy(date, operationalSettings);
    if (closedCheck.closed) {
      throw new HttpError(
        400,
        closedCheck.reason ??
          `Tanggal ${date} merupakan hari tutup operasional.`
      );
    }
    if (!STANDARD_BOOKING_SLOTS.includes(time)) {
      throw new HttpError(400, `Slot jam "${time}" tidak tersedia untuk pemesanan online.`);
    }
  }

  const fallbackLead: LeadSource =
    source === 'webhook' ? 'WhatsApp' : source === 'public_portal' ? 'Website' : 'Lainnya';
  const leadSource = normalizeLeadSource(payload.leadSource, fallbackLead);

  const orderStatus: OrderStatus =
    isAdmin && adminPayload?.status
      ? VALID_ORDER_STATUSES.has(adminPayload.status)
        ? adminPayload.status
        : (() => {
            throw new HttpError(400, 'Status order tidak valid.');
          })()
      : 'Baru Masuk';

  const campaignTag = sanitizeText(payload.campaignTag, 80);
  const externalRef = payload.externalRef ? sanitizeText(payload.externalRef, 120) : null;
  const rawIdempotencyKey =
    !isAdmin && publicPayload?.idempotencyKey
      ? sanitizeText(publicPayload.idempotencyKey, 120)
      : '';
  const idempotencyKey = rawIdempotencyKey ? `${source}:${rawIdempotencyKey}` : '';
  // SEC-05: Only admin or explicit admin-simulation calls can create simulated test orders
  const isTest = isAdmin || options?.allowTestFlag ? Boolean(payload.isTest) : false;
  const nowISO = new Date().toISOString();

  let notesText = sanitizeText(payload.notes, 600);
  const detailText = sanitizeText(publicPayload?.detail, 180);

  db.exec('BEGIN IMMEDIATE');
  try {
    const rawCategoryHint = sanitizeText(
      payload.categoryId || publicPayload?.jasa || '',
      100
    );
    const allCats = db
      .prepare(
        `SELECT id, code, name, short_name, is_custom, is_active
         FROM service_categories`
      )
      .all() as {
      id: ServiceCategoryId;
      code: string;
      name: string;
      short_name: string;
      is_custom: number;
      is_active: number;
    }[];

    const hintLower = rawCategoryHint.toLowerCase();
    let catRow =
      allCats.find((c) => c.id.toLowerCase() === hintLower) ??
      allCats.find((c) => c.code.toLowerCase() === hintLower) ??
      allCats.find(
        (c) =>
          c.short_name.toLowerCase() === hintLower ||
          c.name.toLowerCase() === hintLower
      ) ??
      (hintLower
        ? allCats.find(
            (c) =>
              c.name.toLowerCase().includes(hintLower) ||
              hintLower.includes(c.short_name.toLowerCase())
          )
        : undefined);

    if (!catRow && source === 'webhook') {
      catRow = allCats.find((c) => c.id === 'jasa_custom' && c.is_active !== 0);
    }

    if (!catRow) {
      throw new HttpError(400, 'Kategori layanan tidak ditemukan.');
    }
    if (!isAdmin && catRow.is_active === 0) {
      throw new HttpError(400, 'Kategori layanan tidak tersedia atau sedang diarsipkan.');
    }

    const specs = db
      .prepare(
        'SELECT id, label, base_price FROM tariff_specs WHERE category_id = ? ORDER BY sort_order ASC'
      )
      .all(catRow.id) as { id: string; label: string; base_price: number }[];

    const conditions = db
      .prepare(
        'SELECT id, label, extra_cost FROM tariff_conditions WHERE category_id = ? ORDER BY sort_order ASC'
      )
      .all(catRow.id) as { id: string; label: string; extra_cost: number }[];

    if (specs.length === 0 || conditions.length === 0) {
      throw new HttpError(400, 'Tarif layanan belum dikonfigurasi.');
    }

    const matchedSpec =
      (payload.specId ? specs.find((s) => s.id === payload.specId) : undefined) ??
      (detailText
        ? specs.find(
            (s) =>
              s.label.toLowerCase() === detailText.toLowerCase() ||
              s.label.toLowerCase().includes(detailText.toLowerCase())
          )
        : undefined) ??
      specs[0];

    const matchedCond =
      (payload.conditionId
        ? conditions.find((c) => c.id === payload.conditionId)
        : undefined) ?? conditions[0];

    if (
      detailText &&
      !specs.some((s) => s.label.toLowerCase() === detailText.toLowerCase())
    ) {
      notesText = notesText ? `Detail: ${detailText} | ${notesText}` : `Detail: ${detailText}`;
      notesText = notesText.slice(0, 600);
    }

    const customServiceName =
      catRow.is_custom === 1
        ? sanitizeText(
            payload.customServiceName ||
              (!allCats.some((c) => c.id.toLowerCase() === hintLower)
                ? rawCategoryHint
                : ''),
            140
          ) || (isAdmin ? undefined : 'Permintaan Layanan Custom')
        : undefined;

    if (idempotencyKey) {
      const existingByKey = db
        .prepare(`${ORDER_SELECT_SQL} WHERE so.idempotency_key = ?`)
        .get(idempotencyKey) as RawOrderRow | undefined;
      if (existingByKey) {
        const samePayload =
          normalizePhone(existingByKey.customer_phone_snapshot) === normPhone &&
          existingByKey.date === date &&
          existingByKey.time === time &&
          existingByKey.category_id === catRow.id &&
          existingByKey.spec_id === matchedSpec.id &&
          existingByKey.condition_id === matchedCond.id &&
          (existingByKey.custom_service_name ?? null) === (customServiceName ?? null) &&
          existingByKey.address === address &&
          existingByKey.notes === notesText;

        if (!samePayload) {
          throw new HttpError(
            409,
            'Idempotency-Key sudah digunakan untuk detail pesanan yang berbeda.'
          );
        }

        db.exec('COMMIT');
        return {
          order: mapRawOrderRow(existingByKey, undefined),
          duplicate: true,
        };
      }
    }

    if (source === 'public_portal') {
      const enforceSpecialty =
        operationalSettings.enforceTechSpecialtyFilter !== false;
      const eligibleTechs = getEligibleTechniciansForCategory(
        db,
        catRow.id,
        enforceSpecialty
      );
      const eligibleCount = eligibleTechs.length;

      if (eligibleCount <= 0) {
        throw new HttpError(
          409,
          enforceSpecialty && catRow.id !== 'jasa_custom'
            ? `Belum ada teknisi aktif dengan spesialisasi "${catRow.short_name}" yang tersedia untuk pemesanan online saat ini.`
            : 'Belum ada teknisi aktif yang tersedia untuk pemesanan online saat ini.'
        );
      }

      const dayOrders = db
        .prepare(
          `SELECT time, category_id, technician_id
           FROM service_orders
           WHERE date = ? AND status != 'Dibatalkan' AND is_test = 0`
        )
        .all(date) as {
        time: string;
        category_id: string;
        technician_id: string | null;
      }[];

      const occupyingOrders = filterOccupyingOrdersForPool(
        dayOrders,
        eligibleTechs,
        catRow.id,
        enforceSpecialty
      );

      const maxPerTechPerDay =
        operationalSettings.maxOrdersPerTechPerDay ??
        DEFAULT_OPERATIONAL_SETTINGS.maxOrdersPerTechPerDay;
      if (
        maxPerTechPerDay > 0 &&
        occupyingOrders.length >= eligibleCount * maxPerTechPerDay
      ) {
        throw new HttpError(
          409,
          `Kapasitas harian teknisi pada tanggal ${date} sudah penuh (maksimal ${maxPerTechPerDay} pekerjaan per teknisi per hari). Silakan pilih tanggal lain.`
        );
      }

      const hourPrefix = time.slice(0, 2);
      const bookedCount = occupyingOrders.filter(
        (o) => String(o.time || '09:00').slice(0, 2) === hourPrefix
      ).length;

      if (bookedCount >= eligibleCount) {
        throw new HttpError(
          409,
          `Slot jam ${time} pada tanggal ${date} sudah penuh. Silakan pilih jam atau tanggal lain.`
        );
      }
    }

    // Pricing: strictly server-calculated from Master Jasa for public & webhook; admin may adjust
    const basePrice = isAdmin
      ? Math.max(
          0,
          Math.round(
            Number.isFinite(Number(adminPayload?.basePrice))
              ? Number(adminPayload!.basePrice)
              : matchedSpec.base_price
          )
        )
      : Math.max(0, Math.round(matchedSpec.base_price));

    const conditionCost = isAdmin
      ? Math.max(
          0,
          Math.round(
            Number.isFinite(Number(adminPayload?.conditionCost))
              ? Number(adminPayload!.conditionCost)
              : matchedCond.extra_cost
          )
        )
      : Math.max(0, Math.round(matchedCond.extra_cost));

    const discount = isAdmin
      ? Math.max(0, Math.round(Number(adminPayload?.discount) || 0))
      : 0;
    const operationalCost = isAdmin
      ? Math.max(0, Math.round(Number(adminPayload?.operationalCost) || 0))
      : 0;
    const technicianFee = isAdmin
      ? Math.max(0, Math.round(Number(adminPayload?.technicianFee) || 0))
      : 0;
    const totalPrice = Math.max(0, basePrice + conditionCost - discount);

    const payment = isAdmin
      ? normalizePaymentValues(
          totalPrice,
          adminPayload?.paymentStatus,
          adminPayload?.paymentMethod,
          adminPayload?.paidAmount
        )
      : {
          paymentStatus: 'Belum Bayar' as PaymentStatus,
          paymentMethod: 'Transfer Bank' as PaymentMethod,
          paidAmount: 0,
        };

    if (
      orderStatus === 'Dibatalkan' &&
      (payment.paidAmount > 0 || payment.paymentStatus !== 'Belum Bayar')
    ) {
      throw new HttpError(
        409,
        'Order berstatus Dibatalkan harus memiliki status pembayaran Belum Bayar (Rp 0).'
      );
    }

    let technicianId: string | null = null;
    let technicianName: string | null = null;
    if (isAdmin && adminPayload?.technicianId?.trim()) {
      const techRow = db
        .prepare('SELECT id, name FROM technicians WHERE id = ?')
        .get(adminPayload.technicianId.trim()) as { id: string; name: string } | undefined;
      if (techRow) {
        technicianId = techRow.id;
        technicianName = techRow.name;
      }
    }

    const specLabel = isAdmin
      ? sanitizeText(adminPayload?.specLabel, 140) || matchedSpec.label
      : matchedSpec.label;
    const conditionLabel = isAdmin
      ? sanitizeText(adminPayload?.conditionLabel, 140) || matchedCond.label
      : matchedCond.label;

    const existingCust = db
      .prepare('SELECT id FROM customers WHERE normalized_phone = ?')
      .get(normPhone) as { id: string } | undefined;

    let customerId: string;
    if (existingCust) {
      customerId = existingCust.id;
      db.prepare(
        `UPDATE customers
         SET name = ?, phone = ?,
             latest_address = CASE WHEN ? != '' THEN ? ELSE latest_address END,
             latest_area = CASE WHEN ? != '' THEN ? ELSE latest_area END,
             updated_at = ?
         WHERE id = ?`
      ).run(
        customerName,
        customerPhone,
        address,
        address,
        area,
        area,
        nowISO,
        customerId
      );
    } else {
      customerId = `cust-${crypto.randomUUID()}`;
      db.prepare(
        `INSERT INTO customers (
          id, name, phone, normalized_phone, latest_address, latest_area, first_lead_source, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        customerId,
        customerName,
        customerPhone,
        normPhone,
        address,
        area,
        leadSource,
        nowISO,
        nowISO
      );
    }

    const orderId = `ord-${crypto.randomUUID()}`;
    const invoiceNumber = generateNextInvoiceTx(date);
    const trackingCode = generateUniqueTrackingCodeTx();

    db.prepare(
      `INSERT INTO service_orders (
        id, invoice_number, tracking_code, customer_id, category_id, date, time,
        customer_name_snapshot, customer_phone_snapshot, address, area,
        lead_source, campaign_tag, external_ref, idempotency_key, is_test,
        status, status_changed_at, category_name_snapshot,
        spec_id, spec_label, condition_id, condition_label, custom_service_name,
        technician_id, technician_name_snapshot,
        base_price, condition_cost, discount, total_price,
        operational_cost, technician_fee,
        payment_status, payment_method, paid_amount,
        notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      orderId,
      invoiceNumber,
      trackingCode,
      customerId,
      catRow.id,
      date,
      time,
      customerName,
      customerPhone,
      address,
      area,
      leadSource,
      campaignTag,
      externalRef,
      idempotencyKey || null,
      isTest ? 1 : 0,
      orderStatus,
      nowISO,
      catRow.name,
      matchedSpec.id,
      specLabel,
      matchedCond.id,
      conditionLabel,
      customServiceName ?? null,
      technicianId,
      technicianName,
      basePrice,
      conditionCost,
      discount,
      totalPrice,
      operationalCost,
      technicianFee,
      payment.paymentStatus,
      payment.paymentMethod,
      payment.paidAmount,
      notesText,
      nowISO,
      nowISO
    );

    if (isAdmin && adminPayload?.saveToMasterTariff && catRow.is_custom === 0) {
      db.prepare(
        'UPDATE tariff_specs SET base_price = ? WHERE id = ? AND category_id = ?'
      ).run(basePrice, matchedSpec.id, catRow.id);

      db.prepare(
        'UPDATE tariff_conditions SET extra_cost = ? WHERE id = ? AND category_id = ?'
      ).run(conditionCost, matchedCond.id, catRow.id);

      db.prepare('UPDATE service_categories SET updated_at = ? WHERE id = ?').run(
        nowISO,
        catRow.id
      );

      db.prepare(
        `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
         VALUES (?, 'tariff', ?, 'SYNC_TARIFF_FROM_ORDER', 'admin', ?, ?)`
      ).run(
        nowISO,
        catRow.id,
        `Master tarif ${catRow.name} diperbarui dari order ${invoiceNumber}.`,
        JSON.stringify({
          specId: matchedSpec.id,
          basePrice,
          conditionId: matchedCond.id,
          conditionCost,
        })
      );
    }

    const action =
      source === 'webhook'
        ? isTest
          ? 'CREATE_WEBHOOK_TEST'
          : 'CREATE_WEBHOOK_ORDER'
        : source === 'public_portal'
          ? 'CREATE_PUBLIC_ORDER'
          : 'CREATE_ORDER';
    const actor = source === 'admin' ? 'admin' : source;
    const summaryPrefix =
      source === 'webhook'
        ? isTest
          ? 'Simulasi ORDER UJI'
          : 'Webhook lead'
        : source === 'public_portal'
          ? 'Order portal publik'
          : 'Order baru';

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'order', ?, ?, ?, ?, ?)`
    ).run(
      nowISO,
      orderId,
      action,
      actor,
      `${summaryPrefix} ${invoiceNumber} [${trackingCode}] (${customerName} · ${leadSource}) masuk status ${orderStatus} senilai Rp ${totalPrice.toLocaleString('id-ID')}.`,
      JSON.stringify({
        invoiceNumber,
        trackingCode,
        status: orderStatus,
        leadSource,
        campaignTag,
        externalRef,
        isTest,
        categoryId: catRow.id,
        totalPrice,
      })
    );

    if (!isTest && payment.paidAmount > 0 && hasTable(db, 'payment_ledger')) {
      executeLedgerMutationInOpenTx(db, {
        orderId,
        transactionType:
          payment.paymentStatus === 'DP' ? 'DOWN_PAYMENT' : 'PAYMENT',
        amount: payment.paidAmount,
        paymentMethod: payment.paymentMethod,
        notes: `Pembayaran awal order ${invoiceNumber}`,
        createdBy: actor,
        idempotencyKey: `opening:${orderId}`,
        metadata: { source, invoiceNumber },
      });
    }

    db.exec('COMMIT');

    const techPortalToken = technicianId
      ? ensureTechTokenForOrder(orderId, technicianId)
      : undefined;
    if (technicianId) {
      syncTechTokenExpiryForOrderStatus(orderId, orderStatus, nowISO);
    }
    if (!isTest) {
      enqueueSheetsSync('sync_order', orderId, { source });
    }

    return {
      duplicate: false,
      order: {
        id: orderId,
        invoiceNumber,
        trackingCode,
        date,
        time,
        customerName,
        customerPhone,
        address,
        area,
        leadSource,
        campaignTag: campaignTag || undefined,
        externalRef: externalRef || undefined,
        idempotencyKey: idempotencyKey || undefined,
        isTest,
        status: orderStatus,
        categoryId: catRow.id,
        categoryName: catRow.name,
        specId: matchedSpec.id,
        specLabel,
        conditionId: matchedCond.id,
        conditionLabel,
        customServiceName,
        technicianId,
        technicianName,
        basePrice,
        conditionCost,
        discount,
        totalPrice,
        operationalCost,
        technicianFee,
        paymentStatus: payment.paymentStatus,
        paymentMethod: payment.paymentMethod,
        paidAmount: payment.paidAmount,
        notes: notesText,
        beforePhotos: [],
        afterPhotos: [],
        fieldReportNotes: '',
        techPortalToken,
        createdAt: nowISO,
        updatedAt: nowISO,
      },
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function upsertOrderTx(input: ServerUpsertOrderInput): ServiceOrder {
  if (!input.id) {
    return createOrder(input, 'admin').order;
  }

  const db = getDb();

  if (!input.customerName?.trim() || !input.customerPhone?.trim()) {
    throw new HttpError(400, 'Nama dan nomor WhatsApp pelanggan wajib diisi.');
  }
  const leadSource = normalizeLeadSource(input.leadSource, 'Lainnya');
  if (!VALID_ORDER_STATUSES.has(input.status)) {
    throw new HttpError(400, 'Status order tidak valid.');
  }
  if (!isValidCalendarDateISO(input.date)) {
    throw new HttpError(400, 'Format tanggal harus YYYY-MM-DD yang valid.');
  }

  const basePrice = Math.max(0, Math.round(Number(input.basePrice) || 0));
  const conditionCost = Math.max(0, Math.round(Number(input.conditionCost) || 0));
  const discount = Math.max(0, Math.round(Number(input.discount) || 0));
  const operationalCost = Math.max(0, Math.round(Number(input.operationalCost) || 0));
  const technicianFee = Math.max(0, Math.round(Number(input.technicianFee) || 0));
  const totalPrice = Math.max(0, basePrice + conditionCost - discount);
  const payment = normalizePaymentValues(
    totalPrice,
    input.paymentStatus,
    input.paymentMethod,
    input.paidAmount
  );

  const campaignTag = String(input.campaignTag ?? '').trim().slice(0, 80);
  const externalRef = input.externalRef ? String(input.externalRef).trim().slice(0, 120) : null;
  const nowISO = new Date().toISOString();
  const normPhone =
    normalizePhone(input.customerPhone) || input.customerPhone.trim();

  db.exec('BEGIN IMMEDIATE');
  try {
    const catRow = db
      .prepare('SELECT id, name, is_custom FROM service_categories WHERE id = ?')
      .get(input.categoryId) as
      | { id: ServiceCategoryId; name: string; is_custom: number }
      | undefined;

    if (!catRow) {
      throw new Error('Kategori jasa tidak ditemukan.');
    }

    let technicianId: string | null = null;
    let technicianName: string | null = null;
    if (input.technicianId && input.technicianId.trim()) {
      const techRow = db
        .prepare('SELECT id, name FROM technicians WHERE id = ?')
        .get(input.technicianId.trim()) as { id: string; name: string } | undefined;
      if (techRow) {
        technicianId = techRow.id;
        technicianName = techRow.name;
      }
    }

    const existingCust = db
      .prepare('SELECT id FROM customers WHERE normalized_phone = ?')
      .get(normPhone) as { id: string } | undefined;

    let customerId: string;
    if (existingCust) {
      customerId = existingCust.id;
      db.prepare(
        `UPDATE customers
         SET name = ?, phone = ?, latest_address = ?, latest_area = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        input.customerName.trim(),
        input.customerPhone.trim(),
        (input.address ?? '').trim(),
        (input.area ?? '').trim(),
        nowISO,
        customerId
      );
    } else {
      customerId = `cust-${normPhone}-${Date.now().toString(36)}`;
      db.prepare(
        `INSERT INTO customers (
          id, name, phone, normalized_phone, latest_address, latest_area, first_lead_source, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        customerId,
        input.customerName.trim(),
        input.customerPhone.trim(),
        normPhone,
        (input.address ?? '').trim(),
        (input.area ?? '').trim(),
        leadSource,
        nowISO,
        nowISO
      );
    }

    const existingOrder = db
      .prepare(
        'SELECT id, invoice_number, tracking_code, is_test, idempotency_key, status, status_changed_at, technician_id, created_at, before_photos_json, after_photos_json, field_report_notes FROM service_orders WHERE id = ?'
      )
      .get(input.id) as
      | {
          id: string;
          invoice_number: string;
          tracking_code: string | null;
          is_test: number;
          idempotency_key: string | null;
          status: OrderStatus;
          status_changed_at: string | null;
          technician_id: string | null;
          created_at: string;
          before_photos_json: string;
          after_photos_json: string;
          field_report_notes: string;
        }
      | undefined;

    if (!existingOrder) {
      throw new HttpError(404, 'Order yang akan diubah tidak ditemukan.');
    }

    assertOrderStatusTransition(existingOrder.status, input.status);
    if (
      input.status === 'Dibatalkan' &&
      (payment.paidAmount > 0 || payment.paymentStatus !== 'Belum Bayar')
    ) {
      throw new HttpError(
        409,
        'Order berstatus Dibatalkan harus memiliki status pembayaran Belum Bayar (Rp 0).'
      );
    }

    const orderId = existingOrder.id;
    const invoiceNumber = existingOrder.invoice_number;
    const trackingCode = existingOrder.tracking_code || generateUniqueTrackingCodeTx();
    const createdAt = existingOrder.created_at;
    const prevTechId = existingOrder.technician_id ?? null;
    const prevStatus = existingOrder.status;
    const statusChangedAt =
      prevStatus === input.status
        ? existingOrder.status_changed_at || nowISO
        : nowISO;
    const existingBeforePhotos = safeParsePhotos(existingOrder.before_photos_json);
    const existingAfterPhotos = safeParsePhotos(existingOrder.after_photos_json);
    const existingFieldReportNotes = existingOrder.field_report_notes ?? '';
    const isTest = existingOrder.is_test === 1;
    const ledgerActive = !isTest && hasTable(db, 'payment_ledger');
    if (ledgerActive) {
      const preSummary = getLedgerNetForOrder(db, orderId);
      if (payment.paidAmount < preSummary.netPaid) {
        throw new HttpError(
          409,
          'Pengurangan nominal pembayaran (refund/reversal/koreksi minus) wajib dicatat melalui transaksi ledger eksplisit (/api/admin/orders/:id/ledger).'
        );
      }
    }

    db.prepare(
      `UPDATE service_orders SET
        tracking_code = ?, customer_id = ?, category_id = ?, date = ?, time = ?,
        customer_name_snapshot = ?, customer_phone_snapshot = ?,
        address = ?, area = ?, lead_source = ?, campaign_tag = ?, external_ref = ?, status = ?, status_changed_at = ?,
        category_name_snapshot = ?, spec_id = ?, spec_label = ?,
        condition_id = ?, condition_label = ?, custom_service_name = ?,
        technician_id = ?, technician_name_snapshot = ?,
        base_price = ?, condition_cost = ?, discount = ?, total_price = ?,
        operational_cost = ?, technician_fee = ?,
        payment_status = ?, payment_method = ?, paid_amount = ?,
        notes = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      trackingCode,
      customerId,
      input.categoryId,
      input.date,
      input.time || '09:00',
      input.customerName.trim(),
      input.customerPhone.trim(),
      (input.address ?? '').trim(),
      (input.area ?? '').trim(),
      leadSource,
      campaignTag,
      externalRef,
      input.status,
      statusChangedAt,
      catRow.name,
      input.specId,
      input.specLabel.trim() || 'Standar',
      input.conditionId,
      input.conditionLabel.trim() || 'Normal',
      catRow.is_custom === 1 ? input.customServiceName?.trim() || null : null,
      technicianId,
      technicianName,
      basePrice,
      conditionCost,
      discount,
      totalPrice,
      operationalCost,
      technicianFee,
      payment.paymentStatus,
      payment.paymentMethod,
      payment.paidAmount,
      (input.notes ?? '').trim(),
      nowISO,
      orderId
    );

    if (ledgerActive) {
      syncOrderLedgerDeltaInOpenTx(db, {
        orderId,
        targetPaidAmount: payment.paidAmount,
        paymentMethod: payment.paymentMethod,
        actor: 'admin',
        reason: `Pembaruan pembayaran order ${invoiceNumber}`,
        metadata: { via: 'upsertOrderTx' },
      });
    }

    if (input.saveToMasterTariff && catRow.is_custom === 0) {
      db.prepare(
        'UPDATE tariff_specs SET base_price = ? WHERE id = ? AND category_id = ?'
      ).run(basePrice, input.specId, input.categoryId);

      db.prepare(
        'UPDATE tariff_conditions SET extra_cost = ? WHERE id = ? AND category_id = ?'
      ).run(conditionCost, input.conditionId, input.categoryId);

      db.prepare('UPDATE service_categories SET updated_at = ? WHERE id = ?').run(
        nowISO,
        input.categoryId
      );

      db.prepare(
        `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
         VALUES (?, 'tariff', ?, 'SYNC_TARIFF_FROM_ORDER', 'admin', ?, ?)`
      ).run(
        nowISO,
        input.categoryId,
        `Master tarif ${catRow.name} diperbarui dari order ${invoiceNumber}.`,
        JSON.stringify({ specId: input.specId, basePrice, conditionId: input.conditionId, conditionCost })
      );
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'order', ?, 'UPDATE_ORDER', 'admin', ?, ?)`
    ).run(
      nowISO,
      orderId,
      `Update order ${invoiceNumber} (${input.customerName.trim()}) senilai Rp ${totalPrice.toLocaleString('id-ID')} [${payment.paymentStatus}].`,
      JSON.stringify({
        invoiceNumber,
        trackingCode,
        status: input.status,
        totalPrice,
        paymentStatus: payment.paymentStatus,
        technicianId,
        categoryId: input.categoryId,
        leadSource,
        campaignTag,
      })
    );

    db.exec('COMMIT');

    if (prevTechId && prevTechId !== technicianId) {
      revokeTechTokensForOrder(orderId);
    }
    let techPortalToken: string | undefined;
    if (technicianId) {
      if (prevTechId !== technicianId) {
        techPortalToken = ensureTechTokenForOrder(orderId, technicianId);
      } else {
        techPortalToken = getActiveTechTokensMap().get(orderId);
      }
    }
    if (technicianId && prevStatus !== input.status) {
      syncTechTokenExpiryForOrderStatus(orderId, input.status, nowISO);
    }
    if (!isTest) {
      enqueueSheetsSync('sync_order', orderId, { action: 'update' });
    }

    return {
      id: orderId,
      invoiceNumber,
      trackingCode,
      date: input.date,
      time: input.time || '09:00',
      customerName: input.customerName.trim(),
      customerPhone: input.customerPhone.trim(),
      address: (input.address ?? '').trim(),
      area: (input.area ?? '').trim(),
      leadSource,
      campaignTag: campaignTag || undefined,
      externalRef: externalRef || undefined,
      idempotencyKey: existingOrder.idempotency_key || undefined,
      isTest,
      status: input.status,
      categoryId: input.categoryId,
      categoryName: catRow.name,
      specId: input.specId,
      specLabel: input.specLabel.trim() || 'Standar',
      conditionId: input.conditionId,
      conditionLabel: input.conditionLabel.trim() || 'Normal',
      customServiceName:
        catRow.is_custom === 1 ? input.customServiceName?.trim() : undefined,
      technicianId,
      technicianName,
      basePrice,
      conditionCost,
      discount,
      totalPrice,
      operationalCost,
      technicianFee,
      paymentStatus: payment.paymentStatus,
      paymentMethod: payment.paymentMethod,
      paidAmount: payment.paidAmount,
      notes: (input.notes ?? '').trim(),
      beforePhotos: existingBeforePhotos,
      afterPhotos: existingAfterPhotos,
      fieldReportNotes: existingFieldReportNotes,
      techPortalToken,
      createdAt,
      updatedAt: nowISO,
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function createWebhookOrderTx(
  input: ServerPublicOrderInput,
  options?: { allowTestFlag?: boolean }
): UnifiedCreateOrderResult {
  return createOrder(input, 'webhook', options);
}

export function createPublicOrderTx(
  input: ServerPublicOrderInput,
  sourceActor: 'public_portal' | 'webhook' = 'public_portal'
): ServiceOrder {
  return createOrder(input, sourceActor).order;
}

export function updateOrderStatusTx(orderId: string, status: OrderStatus) {
  if (!VALID_ORDER_STATUSES.has(status)) {
    throw new HttpError(400, 'Status order tidak valid.');
  }
  const db = getDb();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare(
        'SELECT id, invoice_number, status, paid_amount, payment_status, is_test FROM service_orders WHERE id = ?'
      )
      .get(orderId) as
      | {
          id: string;
          invoice_number: string;
          status: OrderStatus;
          paid_amount: number;
          payment_status: PaymentStatus;
          is_test: number;
        }
      | undefined;

    if (!existing) {
      throw new HttpError(404, 'Order tidak ditemukan.');
    }

    assertOrderStatusTransition(existing.status, status);
    if (
      status === 'Dibatalkan' &&
      (existing.paid_amount > 0 || existing.payment_status !== 'Belum Bayar')
    ) {
      const policy = getSystemSettings();
      const guidance =
        existing.payment_status === 'DP'
          ? policy.dpCancellationPolicy === 'require_refund'
            ? 'Catat transaksi REFUND via ledger sampai saldo bersih Rp 0 (Belum Bayar) sebelum membatalkan order DP.'
            : 'Catat transaksi REFUND atau ADJUSTMENT_MINUS (DP hangus) via ledger sampai saldo bersih Rp 0 (Belum Bayar) sebelum membatalkan order DP.'
          : policy.lunasSurveyDeductionIdr && policy.lunasSurveyDeductionIdr > 0
            ? `Order berstatus Lunas wajib diproses REFUND via ledger (maksimal dikurangi biaya survei/kunjungan Rp ${policy.lunasSurveyDeductionIdr.toLocaleString('id-ID')}) hingga saldo Rp 0 sebelum dibatalkan.`
            : 'Order berstatus Lunas wajib diproses REFUND penuh via ledger hingga saldo bersih Rp 0 sebelum dibatalkan.';
      throw new HttpError(
        409,
        `Order dengan pembayaran tercatat tidak dapat dibatalkan; ${guidance}`
      );
    }

    db.prepare(
      'UPDATE service_orders SET status = ?, status_changed_at = ?, updated_at = ? WHERE id = ?'
    ).run(status, nowISO, nowISO, orderId);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'order', ?, 'UPDATE_STATUS', 'admin', ?, ?)`
    ).run(
      nowISO,
      orderId,
      `Status ${existing.invoice_number} diubah: ${existing.status} -> ${status}.`,
      JSON.stringify({ invoiceNumber: existing.invoice_number, from: existing.status, to: status })
    );

    db.exec('COMMIT');
    syncTechTokenExpiryForOrderStatus(orderId, status, nowISO);
    if (existing.is_test === 0) {
      enqueueSheetsSync('sync_order', orderId, { action: 'status', status });
    }
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function updateOrderPaymentTx(
  orderId: string,
  paymentStatus: PaymentStatus,
  paymentMethod: PaymentMethod,
  paidAmount?: number,
  actor = 'admin'
): { paymentStatus: PaymentStatus; paymentMethod: PaymentMethod; paidAmount: number } {
  const db = getDb();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare(
        'SELECT id, invoice_number, status, total_price, payment_status, is_test FROM service_orders WHERE id = ?'
      )
      .get(orderId) as
      | {
          id: string;
          invoice_number: string;
          status: OrderStatus;
          total_price: number;
          payment_status: PaymentStatus;
          is_test: number;
        }
      | undefined;

    if (!existing) {
      throw new HttpError(404, 'Order tidak ditemukan.');
    }
    if (existing.status === 'Dibatalkan') {
      throw new HttpError(
        409,
        'Status pembayaran tidak dapat diubah pada order yang sudah dibatalkan.'
      );
    }

    const normalized = normalizePaymentValues(
      existing.total_price,
      paymentStatus,
      paymentMethod,
      paidAmount
    );

    const ledgerActive = existing.is_test === 0 && hasTable(db, 'payment_ledger');
    if (ledgerActive) {
      const preSummary = getLedgerNetForOrder(db, orderId);
      if (normalized.paidAmount < preSummary.netPaid) {
        throw new HttpError(
          409,
          'Pengurangan saldo pembayaran (refund/reversal/koreksi minus) wajib dicatat melalui transaksi ledger eksplisit (/api/admin/orders/:id/ledger) dengan alasan yang jelas.'
        );
      }
      if (normalized.paidAmount === preSummary.netPaid) {
        db.prepare(
          `UPDATE service_orders
           SET payment_status = ?, payment_method = ?, paid_amount = ?, updated_at = ?
           WHERE id = ?`
        ).run(
          normalized.paymentStatus,
          normalized.paymentMethod,
          normalized.paidAmount,
          nowISO,
          orderId
        );
      } else {
        syncOrderLedgerDeltaInOpenTx(db, {
          orderId,
          targetPaidAmount: normalized.paidAmount,
          paymentMethod: normalized.paymentMethod,
          actor,
          reason: `Pembaruan pembayaran ${existing.invoice_number} (${normalized.paymentStatus})`,
          metadata: { via: 'updateOrderPaymentTx' },
        });
      }
    } else {
      db.prepare(
        `UPDATE service_orders
         SET payment_status = ?, payment_method = ?, paid_amount = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        normalized.paymentStatus,
        normalized.paymentMethod,
        normalized.paidAmount,
        nowISO,
        orderId
      );

      db.prepare(
        `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
         VALUES (?, 'order', ?, 'UPDATE_PAYMENT', ?, ?, ?)`
      ).run(
        nowISO,
        orderId,
        actor,
        `Pembayaran ${existing.invoice_number}: ${normalized.paymentStatus} (${normalized.paymentMethod}) · Rp ${normalized.paidAmount.toLocaleString('id-ID')}.`,
        JSON.stringify({
          invoiceNumber: existing.invoice_number,
          ...normalized,
        })
      );
    }

    db.exec('COMMIT');
    if (existing.is_test === 0) {
      enqueueSheetsSync('sync_order', orderId, { action: 'payment' });
    }
    return normalized;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function deleteOrderTx(orderId: string) {
  const db = getDb();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare(
        'SELECT id, invoice_number, customer_name_snapshot, total_price, is_test FROM service_orders WHERE id = ?'
      )
      .get(orderId) as
      | {
          id: string;
          invoice_number: string;
          customer_name_snapshot: string;
          total_price: number;
          is_test: number;
        }
      | undefined;

    if (!existing) {
      throw new HttpError(404, 'Order tidak ditemukan.');
    }

    if (hasTable(db, 'payment_ledger')) {
      const ledgerCount = (
        db
          .prepare('SELECT COUNT(*) AS cnt FROM payment_ledger WHERE order_id = ?')
          .get(orderId) as { cnt: number }
      ).cnt;
      if (ledgerCount > 0) {
        throw new HttpError(
          409,
          `Order ${existing.invoice_number} sudah memiliki ${ledgerCount} catatan transaksi append-only di payment_ledger dan tidak boleh dihapus.`
        );
      }
    }

    db.prepare('DELETE FROM service_orders WHERE id = ?').run(orderId);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'order', ?, 'DELETE_ORDER', 'admin', ?, ?)`
    ).run(
      nowISO,
      orderId,
      `Menghapus order ${existing.invoice_number} (${existing.customer_name_snapshot}).`,
      JSON.stringify(existing)
    );

    db.exec('COMMIT');
    if (existing.is_test === 0) {
      enqueueSheetsSync('delete_order', orderId, { action: 'delete' });
    }
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function deleteTestOrdersTx(): number {
  const db = getDb();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const rows = db
      .prepare('SELECT id, customer_id FROM service_orders WHERE is_test = 1')
      .all() as { id: string; customer_id: string }[];

    if (rows.length === 0) {
      db.exec('COMMIT');
      return 0;
    }

    db.prepare('DELETE FROM service_orders WHERE is_test = 1').run();
    // Clean up customers that only existed for test orders
    db.prepare(
      `DELETE FROM customers
       WHERE id NOT IN (SELECT DISTINCT customer_id FROM service_orders)`
    ).run();

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'test_orders', 'CLEANUP_TEST_ORDERS', 'admin', ?, ?)`
    ).run(
      nowISO,
      `Membersihkan ${rows.length} order simulasi (ORDER UJI).`,
      JSON.stringify({ deletedCount: rows.length })
    );

    db.exec('COMMIT');
    return rows.length;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function upsertTechnicianTx(input: ServerUpsertTechnicianInput): Technician {
  const db = getDb();
  const name = input.name?.trim();
  const phone = input.phone?.trim();
  if (!name || !phone) {
    throw new Error('Nama dan nomor WhatsApp teknisi/mitra wajib diisi.');
  }

  const specialties = Array.isArray(input.specialtyCategoryIds)
    ? input.specialtyCategoryIds
    : [];
  const isActive = input.isActive !== false;
  const notes = (input.notes ?? '').trim();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    let techId = input.id?.trim();
    let createdAt = nowISO;
    let action = 'CREATE_TECHNICIAN';

    if (techId) {
      const existing = db
        .prepare('SELECT id, created_at FROM technicians WHERE id = ?')
        .get(techId) as { id: string; created_at: string } | undefined;

      if (!existing) {
        throw new Error('Data teknisi tidak ditemukan.');
      }
      createdAt = existing.created_at;
      action = 'UPDATE_TECHNICIAN';

      db.prepare(
        `UPDATE technicians
         SET name = ?, phone = ?, specialty_category_ids_json = ?, is_active = ?, notes = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        name,
        phone,
        JSON.stringify(specialties),
        isActive ? 1 : 0,
        notes,
        nowISO,
        techId
      );

      db.prepare(
        'UPDATE service_orders SET technician_name_snapshot = ? WHERE technician_id = ?'
      ).run(name, techId);
    } else {
      techId = `tech-${crypto.randomUUID()}`;
      db.prepare(
        `INSERT INTO technicians (
          id, name, phone, specialty_category_ids_json, is_active, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        techId,
        name,
        phone,
        JSON.stringify(specialties),
        isActive ? 1 : 0,
        notes,
        createdAt,
        nowISO
      );
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'technician', ?, ?, 'admin', ?, ?)`
    ).run(
      nowISO,
      techId,
      action,
      `${action === 'CREATE_TECHNICIAN' ? 'Menambah mitra teknisi' : 'Update mitra teknisi'}: ${name}.`,
      JSON.stringify({ name, phone, specialties, isActive })
    );

    db.exec('COMMIT');

    return {
      id: techId,
      name,
      phone,
      specialtyCategoryIds: specialties,
      isActive,
      notes,
      createdAt,
      updatedAt: nowISO,
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function toggleTechnicianActiveTx(techId: string, isActive: boolean) {
  const db = getDb();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare('SELECT id, name FROM technicians WHERE id = ?')
      .get(techId) as { id: string; name: string } | undefined;

    if (!existing) {
      throw new Error('Data teknisi tidak ditemukan.');
    }

    db.prepare('UPDATE technicians SET is_active = ?, updated_at = ? WHERE id = ?').run(
      isActive ? 1 : 0,
      nowISO,
      techId
    );

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'technician', ?, 'TOGGLE_TECHNICIAN_STATUS', 'admin', ?, ?)`
    ).run(
      nowISO,
      techId,
      `Mitra ${existing.name} diubah statusnya menjadi ${isActive ? 'Aktif' : 'Nonaktif'}.`,
      JSON.stringify({ isActive })
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function deleteTechnicianTx(techId: string) {
  const db = getDb();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare('SELECT id, name FROM technicians WHERE id = ?')
      .get(techId) as { id: string; name: string } | undefined;

    if (!existing) {
      throw new Error('Data teknisi tidak ditemukan.');
    }

    db.prepare(
      'UPDATE technician_tokens SET revoked_at = ? WHERE technician_id = ? AND revoked_at IS NULL'
    ).run(nowISO, techId);
    db.prepare(
      'UPDATE service_orders SET technician_id = NULL WHERE technician_id = ?'
    ).run(techId);
    db.prepare('DELETE FROM technicians WHERE id = ?').run(techId);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'technician', ?, 'DELETE_TECHNICIAN', 'admin', ?, ?)`
    ).run(
      nowISO,
      techId,
      `Menghapus mitra teknisi ${existing.name}.`,
      JSON.stringify(existing)
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function updateCategoryTariffTx(updated: ServiceTariffCategory) {
  const db = getDb();
  const nowISO = new Date().toISOString();
  const safeCycle = Math.max(1, Math.min(3650, Math.round(updated.repeatCycleDays)));
  const safeName = updated.name?.trim();
  const safeShort = updated.shortName?.trim() || safeName;
  if (!safeName) {
    throw new Error('Nama kategori layanan tidak boleh kosong.');
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare('SELECT id, name, sort_order FROM service_categories WHERE id = ?')
      .get(updated.id) as { id: string; name: string; sort_order: number } | undefined;

    if (!existing) {
      throw new Error('Kategori tarif tidak ditemukan.');
    }

    const safeIcon = safeIconKey(updated.iconKey || updated.id);
    const safeDesc = String(updated.description ?? '').trim();
    const safeSpecLabel = updated.specLabel?.trim() || 'Spesifikasi / Ukuran';
    const safeCondLabel = updated.conditionLabel?.trim() || 'Kondisi Lapangan';
    const safeActive = updated.isActive !== false ? 1 : 0;
    const safePublic = updated.showOnPublic !== false ? 1 : 0;
    const safeOrder = Number.isFinite(updated.sortOrder)
      ? Math.round(updated.sortOrder)
      : existing.sort_order;

    db.prepare(
      `UPDATE service_categories
       SET name = ?, short_name = ?, description = ?, icon_key = ?,
           spec_label = ?, condition_label = ?, repeat_cycle_days = ?,
           is_active = ?, show_on_public = ?, sort_order = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      safeName,
      safeShort,
      safeDesc,
      safeIcon,
      safeSpecLabel,
      safeCondLabel,
      safeCycle,
      safeActive,
      safePublic,
      safeOrder,
      nowISO,
      updated.id
    );

    const safeSpecs =
      Array.isArray(updated.specs) && updated.specs.length > 0
        ? updated.specs
        : [{ id: `${updated.id}_spec_1`, label: 'Paket Standar', basePrice: 100000 }];

    db.prepare('DELETE FROM tariff_specs WHERE category_id = ?').run(updated.id);
    const insSpec = db.prepare(
      'INSERT INTO tariff_specs (id, category_id, label, base_price, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    safeSpecs.forEach((s, idx) => {
      insSpec.run(
        s.id || `${updated.id}_spec_${idx + 1}`,
        updated.id,
        s.label.trim() || 'Opsi Standar',
        Math.max(0, Math.round(s.basePrice)),
        idx
      );
    });

    const safeConds =
      Array.isArray(updated.conditions) && updated.conditions.length > 0
        ? updated.conditions
        : [{ id: `${updated.id}_cond_1`, label: 'Kondisi Normal', extraCost: 0 }];

    db.prepare('DELETE FROM tariff_conditions WHERE category_id = ?').run(updated.id);
    const insCond = db.prepare(
      'INSERT INTO tariff_conditions (id, category_id, label, extra_cost, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    safeConds.forEach((c, idx) => {
      insCond.run(
        c.id || `${updated.id}_cond_${idx + 1}`,
        updated.id,
        c.label.trim() || 'Kondisi Standar',
        Math.max(0, Math.round(c.extraCost)),
        idx
      );
    });

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'tariff', ?, 'UPDATE_TARIFF', 'admin', ?, ?)`
    ).run(
      nowISO,
      updated.id,
      `Update Master Jasa ${safeName} (siklus ${safeCycle} hari, ${safeSpecs.length} paket, ${safeActive ? 'Aktif' : 'Arsip'}).`,
      JSON.stringify({
        name: safeName,
        repeatCycleDays: safeCycle,
        specsCount: safeSpecs.length,
        isActive: safeActive === 1,
        showOnPublic: safePublic === 1,
      })
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function createCategoryTariffTx(
  input: ServerCreateTariffInput
): ServiceTariffCategory {
  const db = getDb();
  const name = String(input.name ?? '').trim();
  if (name.length < 2) {
    throw new Error('Nama jasa baru minimal 2 karakter.');
  }
  const shortName = String(input.shortName ?? '').trim() || name.slice(0, 24);
  const description = String(input.description ?? '').trim();
  const iconKey = safeIconKey(input.iconKey || 'sparkles');
  const specLabel = String(input.specLabel ?? '').trim() || 'Paket / Ukuran Layanan';
  const conditionLabel =
    String(input.conditionLabel ?? '').trim() || 'Kondisi Lapangan';
  const repeatCycleDays = Math.max(
    1,
    Math.min(3650, Math.round(Number(input.repeatCycleDays) || 30))
  );
  const showOnPublic = input.showOnPublic !== false;
  const isCustom = Boolean(input.isCustom);
  const nowISO = new Date().toISOString();

  const slugBase = shortName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28) || 'jasa';
  const id = `${slugBase}_${Date.now().toString(36).slice(-4)}`;

  const specsInput =
    Array.isArray(input.specs) && input.specs.length > 0
      ? input.specs
      : [{ label: 'Paket Standar', basePrice: 125000 }];
  const condsInput =
    Array.isArray(input.conditions) && input.conditions.length > 0
      ? input.conditions
      : [
          { label: 'Kondisi Standar', extraCost: 0 },
          { label: 'Kondisi Khusus / Berat', extraCost: 50000 },
        ];

  db.exec('BEGIN IMMEDIATE');
  try {
    const existingRows = db
      .prepare('SELECT code, sort_order FROM service_categories')
      .all() as { code: string; sort_order: number }[];
    let maxCode = 0;
    let maxOrder = 0;
    for (const r of existingRows) {
      const c = parseInt(r.code, 10);
      if (!Number.isNaN(c) && c > maxCode) maxCode = c;
      if (r.sort_order > maxOrder) maxOrder = r.sort_order;
    }
    const code = String(maxCode + 1).padStart(2, '0');
    const sortOrder = maxOrder + 1;

    db.prepare(
      `INSERT INTO service_categories (
        id, code, name, short_name, description, icon_key,
        spec_label, condition_label, repeat_cycle_days, is_custom,
        is_active, show_on_public, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
    ).run(
      id,
      code,
      name,
      shortName,
      description,
      iconKey,
      specLabel,
      conditionLabel,
      repeatCycleDays,
      isCustom ? 1 : 0,
      showOnPublic ? 1 : 0,
      sortOrder,
      nowISO
    );

    const insSpec = db.prepare(
      'INSERT INTO tariff_specs (id, category_id, label, base_price, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    const createdSpecs = specsInput.map((s, idx) => {
      const specId = `${id}_spec_${idx + 1}`;
      const label = String(s.label ?? '').trim() || `Paket ${idx + 1}`;
      const basePrice = Math.max(0, Math.round(Number(s.basePrice) || 0));
      insSpec.run(specId, id, label, basePrice, idx);
      return { id: specId, label, basePrice };
    });

    const insCond = db.prepare(
      'INSERT INTO tariff_conditions (id, category_id, label, extra_cost, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    const createdConditions = condsInput.map((c, idx) => {
      const condId = `${id}_cond_${idx + 1}`;
      const label = String(c.label ?? '').trim() || `Kondisi ${idx + 1}`;
      const extraCost = Math.max(0, Math.round(Number(c.extraCost) || 0));
      insCond.run(condId, id, label, extraCost, idx);
      return { id: condId, label, extraCost };
    });

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'tariff', ?, 'CREATE_TARIFF', 'admin', ?, ?)`
    ).run(
      nowISO,
      id,
      `Menambah layanan baru [${code}] ${name} (${createdSpecs.length} paket, siklus ${repeatCycleDays} hari).`,
      JSON.stringify({ id, code, name, shortName, showOnPublic })
    );

    db.exec('COMMIT');

    return {
      id,
      code,
      name,
      shortName,
      description,
      iconKey,
      specLabel,
      conditionLabel,
      repeatCycleDays,
      isCustom,
      isActive: true,
      showOnPublic,
      sortOrder,
      specs: createdSpecs,
      conditions: createdConditions,
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function archiveCategoryTariffTx(
  categoryId: string,
  isActive: boolean,
  deleteIfUnused = false
): { deleted: boolean; isActive: boolean } {
  const db = getDb();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare('SELECT id, name, is_custom FROM service_categories WHERE id = ?')
      .get(categoryId) as { id: string; name: string; is_custom: number } | undefined;

    if (!existing) {
      throw new Error('Kategori layanan tidak ditemukan.');
    }

    if (!isActive) {
      const activeCount = (
        db
          .prepare('SELECT COUNT(*) AS cnt FROM service_categories WHERE is_active = 1 AND id != ?')
          .get(categoryId) as { cnt: number }
      ).cnt;
      if (activeCount < 1) {
        throw new Error('Minimal harus ada 1 kategori layanan aktif.');
      }
    }

    const orderCount = (
      db
        .prepare('SELECT COUNT(*) AS cnt FROM service_orders WHERE category_id = ?')
        .get(categoryId) as { cnt: number }
    ).cnt;

    if (deleteIfUnused && !isActive && orderCount === 0 && existing.is_custom === 0) {
      db.prepare('DELETE FROM service_categories WHERE id = ?').run(categoryId);
      db.prepare(
        `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
         VALUES (?, 'tariff', ?, 'DELETE_TARIFF', 'admin', ?, ?)`
      ).run(
        nowISO,
        categoryId,
        `Menghapus permanen layanan ${existing.name} (0 riwayat order).`,
        JSON.stringify({ categoryId, name: existing.name })
      );
      db.exec('COMMIT');
      return { deleted: true, isActive: false };
    }

    db.prepare(
      'UPDATE service_categories SET is_active = ?, updated_at = ? WHERE id = ?'
    ).run(isActive ? 1 : 0, nowISO, categoryId);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'tariff', ?, ?, 'admin', ?, ?)`
    ).run(
      nowISO,
      categoryId,
      isActive ? 'RESTORE_TARIFF' : 'ARCHIVE_TARIFF',
      `${isActive ? 'Mengaktifkan kembali' : 'Mengarsipkan'} layanan ${existing.name}.`,
      JSON.stringify({ categoryId, isActive })
    );

    db.exec('COMMIT');
    return { deleted: false, isActive };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function resetTariffsToDefaultTx() {
  const db = getDb();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const upsertCat = db.prepare(`
      INSERT INTO service_categories (
        id, code, name, short_name, description, icon_key,
        spec_label, condition_label, repeat_cycle_days, is_custom,
        is_active, show_on_public, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        code = excluded.code,
        name = excluded.name,
        short_name = excluded.short_name,
        description = excluded.description,
        icon_key = excluded.icon_key,
        spec_label = excluded.spec_label,
        condition_label = excluded.condition_label,
        repeat_cycle_days = excluded.repeat_cycle_days,
        is_custom = excluded.is_custom,
        is_active = excluded.is_active,
        show_on_public = excluded.show_on_public,
        sort_order = excluded.sort_order,
        updated_at = excluded.updated_at
    `);

    for (const cat of DEFAULT_MASTER_TARIFFS) {
      upsertCat.run(
        cat.id,
        cat.code,
        cat.name,
        cat.shortName,
        cat.description,
        cat.iconKey,
        cat.specLabel,
        cat.conditionLabel,
        cat.repeatCycleDays,
        cat.isCustom ? 1 : 0,
        1,
        1,
        cat.sortOrder,
        nowISO
      );

      db.prepare('DELETE FROM tariff_specs WHERE category_id = ?').run(cat.id);
      const insSpec = db.prepare(
        'INSERT INTO tariff_specs (id, category_id, label, base_price, sort_order) VALUES (?, ?, ?, ?, ?)'
      );
      cat.specs.forEach((s, idx) => {
        insSpec.run(s.id, cat.id, s.label, s.basePrice, idx);
      });

      db.prepare('DELETE FROM tariff_conditions WHERE category_id = ?').run(cat.id);
      const insCond = db.prepare(
        'INSERT INTO tariff_conditions (id, category_id, label, extra_cost, sort_order) VALUES (?, ?, ?, ?, ?)'
      );
      cat.conditions.forEach((c, idx) => {
        insCond.run(c.id, cat.id, c.label, c.extraCost, idx);
      });
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'tariff', 'all', 'RESET_DEFAULT_TARIFFS', 'admin', ?, ?)`
    ).run(
      nowISO,
      'Mengembalikan seluruh 13 kategori Master Tarif bawaan ke standar awal.',
      JSON.stringify({ categoriesCount: DEFAULT_MASTER_TARIFFS.length })
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

const SUPPORTED_BACKUP_VERSIONS = new Set([1, 2, 3, 4]);

export interface BackupImportPayload {
  version?: unknown;
  orders?: unknown;
  tariffs?: unknown;
  technicians?: unknown;
}

export interface ImportBackupOptions {
  beforeCommitHook?: () => void;
}

function assertNonNegativeFiniteInt(value: unknown, fieldName: string, rowLabel: string): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`Nilai ${fieldName} tidak valid pada ${rowLabel}.`);
  }
  return Math.round(num);
}

function validateAndNormalizeBackupPayload(raw: BackupImportPayload) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Struktur file backup JSON tidak valid.');
  }

  const version = raw.version;
  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    !SUPPORTED_BACKUP_VERSIONS.has(version)
  ) {
    throw new Error(
      `Versi backup tidak didukung atau tidak ada (${String(version ?? 'kosong')}). Versi didukung: 1–4.`
    );
  }

  if (!Array.isArray(raw.orders)) {
    throw new Error('Data orders pada file backup tidak valid.');
  }

  let validatedTariffs: ServiceTariffCategory[] | undefined;
  if (raw.tariffs !== undefined) {
    if (!Array.isArray(raw.tariffs) || raw.tariffs.length === 0) {
      throw new Error('Data tariffs pada file backup tidak valid.');
    }
    const seenCatIds = new Set<string>();
    validatedTariffs = raw.tariffs.map((cat, idx) => {
      if (!cat || typeof cat !== 'object' || Array.isArray(cat)) {
        throw new Error(`Kategori tarif #${idx + 1} rusak.`);
      }
      const c = cat as ServiceTariffCategory;
      const catId = String(c.id ?? '').trim();
      const catName = String(c.name ?? '').trim();
      if (!catId || !catName) {
        throw new Error(`Kategori tarif #${idx + 1} wajib memiliki id dan name.`);
      }
      if (seenCatIds.has(catId)) {
        throw new Error(`Duplikat id kategori tarif pada backup: ${catId}.`);
      }
      seenCatIds.add(catId);
      return c;
    });
  }

  let validatedTechs: Technician[] | undefined;
  if (raw.technicians !== undefined) {
    if (!Array.isArray(raw.technicians)) {
      throw new Error('Data technicians pada file backup tidak valid.');
    }
    const seenTechIds = new Set<string>();
    validatedTechs = raw.technicians.map((tech, idx) => {
      if (!tech || typeof tech !== 'object' || Array.isArray(tech)) {
        throw new Error(`Data teknisi #${idx + 1} rusak.`);
      }
      const t = tech as Technician;
      const techId = String(t.id ?? '').trim();
      const techName = String(t.name ?? '').trim();
      const techPhone = String(t.phone ?? '').trim();
      if (!techId || !techName || !techPhone) {
        throw new Error(`Data teknisi #${idx + 1} wajib memiliki id, name, dan phone.`);
      }
      if (seenTechIds.has(techId)) {
        throw new Error(`Duplikat id teknisi pada backup: ${techId}.`);
      }
      seenTechIds.add(techId);
      return t;
    });
  }

  const db = getDb();
  const existingCatIds = new Set(
    (db.prepare('SELECT id FROM service_categories').all() as { id: string }[]).map((r) => r.id)
  );
  if (validatedTariffs) {
    for (const c of validatedTariffs) {
      existingCatIds.add(String(c.id).trim());
    }
  }

  const seenOrderIds = new Set<string>();
  const seenInvoices = new Set<string>();
  const seenTrackingCodes = new Set<string>();
  const seenIdempotencyKeys = new Set<string>();

  const validatedOrders: ServiceOrder[] = raw.orders.map((item, idx) => {
    const label = `order #${idx + 1}`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`Entri ${label} bukan objek valid.`);
    }
    const ord = item as ServiceOrder;
    const id = String(ord.id ?? '').trim();
    const invoiceNumber = String(ord.invoiceNumber ?? '').trim();
    const customerName = String(ord.customerName ?? '').trim();
    const customerPhone = String(ord.customerPhone ?? '').trim();
    const categoryId = String(ord.categoryId ?? '').trim();
    const date = String(ord.date ?? '').trim();

    if (!id || !invoiceNumber || !customerName || !customerPhone || !categoryId) {
      throw new Error(
        `Field wajib kosong pada ${label} (id, invoiceNumber, customerName, customerPhone, categoryId).`
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error(`Format tanggal tidak valid pada ${label} (${invoiceNumber}).`);
    }
    if (!existingCatIds.has(categoryId)) {
      throw new Error(
        `Referensi categoryId '${categoryId}' tidak ditemukan untuk ${label} (${invoiceNumber}).`
      );
    }
    if (!VALID_ORDER_STATUSES.has(ord.status)) {
      throw new Error(`Status order tidak valid pada ${label} (${invoiceNumber}).`);
    }
    if (seenOrderIds.has(id)) {
      throw new Error(`Duplikat order id pada backup: ${id}.`);
    }
    if (seenInvoices.has(invoiceNumber)) {
      throw new Error(`Duplikat nomor invoice pada backup: ${invoiceNumber}.`);
    }
    seenOrderIds.add(id);
    seenInvoices.add(invoiceNumber);

    const trackingCode = ord.trackingCode ? String(ord.trackingCode).trim().toUpperCase() : '';
    if (trackingCode) {
      if (!/^[A-Z0-9-]{6,24}$/.test(trackingCode)) {
        throw new Error(`Format trackingCode tidak valid pada ${label} (${invoiceNumber}).`);
      }
      if (seenTrackingCodes.has(trackingCode)) {
        throw new Error(`Duplikat trackingCode pada backup: ${trackingCode}.`);
      }
      seenTrackingCodes.add(trackingCode);
    }

    const idempotencyKey = ord.idempotencyKey ? String(ord.idempotencyKey).trim() : '';
    if (idempotencyKey) {
      if (seenIdempotencyKeys.has(idempotencyKey)) {
        throw new Error(`Duplikat idempotencyKey pada backup: ${idempotencyKey}.`);
      }
      seenIdempotencyKeys.add(idempotencyKey);
    }

    assertNonNegativeFiniteInt(ord.basePrice ?? 0, 'basePrice', label);
    assertNonNegativeFiniteInt(ord.conditionCost ?? 0, 'conditionCost', label);
    assertNonNegativeFiniteInt(ord.discount ?? 0, 'discount', label);
    if (ord.paidAmount !== undefined) {
      assertNonNegativeFiniteInt(ord.paidAmount, 'paidAmount', label);
    }

    return {
      ...ord,
      id,
      invoiceNumber,
      trackingCode: trackingCode || undefined,
      idempotencyKey: idempotencyKey || undefined,
      customerName,
      customerPhone,
      categoryId,
      date,
    };
  });

  return {
    version,
    orders: validatedOrders,
    tariffs: validatedTariffs,
    technicians: validatedTechs,
  };
}

export function importBackupTx(
  payloadOrOrders: BackupImportPayload | ServiceOrder[],
  legacyTariffs?: ServiceTariffCategory[],
  legacyTechnicians?: Technician[],
  options?: ImportBackupOptions
): { importedOrders: number; snapshotFileName: string } {
  const normalizedInput: BackupImportPayload = Array.isArray(payloadOrOrders)
    ? {
        version: undefined,
        orders: payloadOrOrders,
        tariffs: legacyTariffs,
        technicians: legacyTechnicians,
      }
    : payloadOrOrders;

  const validated = validateAndNormalizeBackupPayload(normalizedInput);
  const { orders, tariffs, technicians } = validated;

  // Mandatory atomic SQLite snapshot BEFORE any destructive mutation
  const snapshot = createPreRestoreSnapshot();

  const db = getDb();
  const nowISO = new Date().toISOString();

  if (hasTable(db, 'payment_ledger')) {
    const existingLedgerCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM payment_ledger').get() as {
        cnt: number;
      }
    ).cnt;
    if (existingLedgerCount > 0) {
      throw new HttpError(
        409,
        'Restore overwrite JSON ditolak karena tabel payment_ledger append-only sudah memiliki transaksi aktif.'
      );
    }
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    if (Array.isArray(tariffs) && tariffs.length >= 1) {
      const upsertCat = db.prepare(`
        INSERT INTO service_categories (
          id, code, name, short_name, description, icon_key,
          spec_label, condition_label, repeat_cycle_days, is_custom,
          is_active, show_on_public, sort_order, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          code = excluded.code,
          name = excluded.name,
          short_name = excluded.short_name,
          description = excluded.description,
          icon_key = excluded.icon_key,
          spec_label = excluded.spec_label,
          condition_label = excluded.condition_label,
          repeat_cycle_days = excluded.repeat_cycle_days,
          is_custom = excluded.is_custom,
          is_active = excluded.is_active,
          show_on_public = excluded.show_on_public,
          sort_order = excluded.sort_order,
          updated_at = excluded.updated_at
      `);

      tariffs.forEach((cat, idxCat) => {
        upsertCat.run(
          cat.id,
          cat.code || String(idxCat + 1).padStart(2, '0'),
          cat.name,
          cat.shortName || cat.name,
          cat.description ?? '',
          safeIconKey(cat.iconKey || cat.id),
          cat.specLabel || 'Spesifikasi',
          cat.conditionLabel || 'Kondisi',
          Math.max(1, Math.round(cat.repeatCycleDays || 30)),
          cat.isCustom ? 1 : 0,
          cat.isActive === false ? 0 : 1,
          cat.showOnPublic === false ? 0 : 1,
          Number.isFinite(cat.sortOrder) ? cat.sortOrder : idxCat + 1,
          nowISO
        );

        db.prepare('DELETE FROM tariff_specs WHERE category_id = ?').run(cat.id);
        const insSpec = db.prepare(
          'INSERT INTO tariff_specs (id, category_id, label, base_price, sort_order) VALUES (?, ?, ?, ?, ?)'
        );
        (cat.specs ?? []).forEach((s, idx) => {
          insSpec.run(s.id, cat.id, s.label, Math.max(0, Math.round(s.basePrice)), idx);
        });

        db.prepare('DELETE FROM tariff_conditions WHERE category_id = ?').run(cat.id);
        const insCond = db.prepare(
          'INSERT INTO tariff_conditions (id, category_id, label, extra_cost, sort_order) VALUES (?, ?, ?, ?, ?)'
        );
        (cat.conditions ?? []).forEach((c, idx) => {
          insCond.run(c.id, cat.id, c.label, Math.max(0, Math.round(c.extraCost)), idx);
        });
      });
    }

    db.exec('DELETE FROM technician_tokens');
    db.exec('DELETE FROM service_orders');
    db.exec('DELETE FROM customers');

    if (Array.isArray(technicians) && technicians.length > 0) {
      db.exec('DELETE FROM technicians');
      const insTech = db.prepare(`
        INSERT INTO technicians (
          id, name, phone, specialty_category_ids_json, is_active, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const tech of technicians) {
        insTech.run(
          tech.id,
          tech.name,
          tech.phone,
          JSON.stringify(tech.specialtyCategoryIds ?? []),
          tech.isActive === false ? 0 : 1,
          tech.notes || '',
          tech.createdAt || nowISO,
          tech.updatedAt || nowISO
        );
      }
    }

    const techSet = new Set(
      (db.prepare('SELECT id FROM technicians').all() as { id: string }[]).map((r) => r.id)
    );

    const selectCust = db.prepare(
      'SELECT id FROM customers WHERE normalized_phone = ?'
    );
    const insCust = db.prepare(`
      INSERT INTO customers (
        id, name, phone, normalized_phone, latest_address, latest_area, first_lead_source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updCust = db.prepare(`
      UPDATE customers SET name = ?, phone = ?, latest_address = ?, latest_area = ?, updated_at = ? WHERE id = ?
    `);
    const insOrd = db.prepare(`
      INSERT INTO service_orders (
        id, invoice_number, tracking_code, customer_id, category_id, date, time,
        customer_name_snapshot, customer_phone_snapshot, address, area,
        lead_source, campaign_tag, external_ref, idempotency_key, is_test, status, status_changed_at, category_name_snapshot,
        spec_id, spec_label, condition_id, condition_label, custom_service_name,
        technician_id, technician_name_snapshot,
        base_price, condition_cost, discount, total_price,
        operational_cost, technician_fee,
        payment_status, payment_method, paid_amount,
        notes, before_photos_json, after_photos_json, field_report_notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let idx = 0; idx < orders.length; idx++) {
      if (options?.beforeCommitHook && idx === Math.floor(orders.length / 2)) {
        options.beforeCommitHook();
      }
      const ord = orders[idx];
      const normPhone = normalizePhone(ord.customerPhone) || ord.customerPhone;
      const safeLeadSource = normalizeLeadSource(ord.leadSource, 'Lainnya');
      const existingCust = selectCust.get(normPhone) as { id: string } | undefined;
      let customerId: string;
      if (existingCust) {
        customerId = existingCust.id;
        updCust.run(
          ord.customerName,
          ord.customerPhone,
          ord.address || '',
          ord.area || '',
          ord.updatedAt || nowISO,
          customerId
        );
      } else {
        customerId = `cust-${crypto.randomUUID()}`;
        insCust.run(
          customerId,
          ord.customerName,
          ord.customerPhone,
          normPhone,
          ord.address || '',
          ord.area || '',
          safeLeadSource,
          ord.createdAt || nowISO,
          ord.updatedAt || nowISO
        );
      }

      const base = Math.max(0, Math.round(ord.basePrice || 0));
      const cond = Math.max(0, Math.round(ord.conditionCost || 0));
      const disc = Math.max(0, Math.round(ord.discount || 0));
      const opCost = Math.max(0, Math.round(ord.operationalCost || 0));
      const techFee = Math.max(0, Math.round(ord.technicianFee || 0));
      const total = Math.max(0, base + cond - disc);

      const fallbackPayStatus: PaymentStatus =
        ord.paymentStatus && VALID_PAYMENT_STATUSES.has(ord.paymentStatus)
          ? ord.paymentStatus
          : ord.status === 'Selesai'
            ? 'Lunas'
            : 'Belum Bayar';
      const basePayment = normalizePaymentValues(
        total,
        fallbackPayStatus,
        ord.paymentMethod,
        ord.paidAmount
      );

      const validTechId =
        ord.technicianId && techSet.has(ord.technicianId) ? ord.technicianId : null;
      const ordStatus = ord.status;
      const payment =
        ordStatus === 'Dibatalkan'
          ? {
              paymentStatus: 'Belum Bayar' as PaymentStatus,
              paymentMethod: basePayment.paymentMethod,
              paidAmount: 0,
            }
          : basePayment;
      const trackingCode = ord.trackingCode || generateUniqueTrackingCodeTx();

      insOrd.run(
        ord.id,
        ord.invoiceNumber,
        trackingCode,
        customerId,
        ord.categoryId,
        ord.date,
        ord.time || '09:00',
        ord.customerName,
        ord.customerPhone,
        ord.address || '',
        ord.area || '',
        safeLeadSource,
        ord.campaignTag ?? '',
        ord.externalRef ?? null,
        ord.idempotencyKey ?? null,
        ord.isTest ? 1 : 0,
        ordStatus,
        ord.updatedAt || nowISO,
        ord.categoryName || ord.categoryId,
        ord.specId || `${ord.categoryId}_std`,
        ord.specLabel || 'Standar',
        ord.conditionId || `${ord.categoryId}_normal`,
        ord.conditionLabel || 'Normal',
        ord.customServiceName ?? null,
        validTechId,
        ord.technicianName ?? null,
        base,
        cond,
        disc,
        total,
        opCost,
        techFee,
        payment.paymentStatus,
        payment.paymentMethod,
        payment.paidAmount,
        ord.notes || '',
        JSON.stringify(Array.isArray(ord.beforePhotos) ? safeParsePhotos(JSON.stringify(ord.beforePhotos)) : []),
        JSON.stringify(Array.isArray(ord.afterPhotos) ? safeParsePhotos(JSON.stringify(ord.afterPhotos)) : []),
        ord.fieldReportNotes || '',
        ord.createdAt || nowISO,
        ord.updatedAt || nowISO
      );

      if (!ord.isTest && payment.paidAmount > 0 && hasTable(db, 'payment_ledger')) {
        executeLedgerMutationInOpenTx(db, {
          orderId: ord.id,
          transactionType: payment.paymentStatus === 'DP' ? 'DOWN_PAYMENT' : 'PAYMENT',
          amount: payment.paidAmount,
          paymentMethod: payment.paymentMethod,
          notes: `Saldo pembukaan restore JSON (${ord.invoiceNumber})`,
          createdBy: 'backup_restore',
          idempotencyKey: `restore:${ord.id}`,
          metadata: { source: 'backup_import' },
        });
      }
    }

    if (options?.beforeCommitHook && orders.length === 0) {
      options.beforeCommitHook();
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'backup_restore', 'IMPORT_JSON_BACKUP', 'admin', ?, ?)`
    ).run(
      nowISO,
      `Restore JSON backup v${validated.version} berhasil: ${orders.length} order dimuat ke SQLite (snapshot: ${snapshot.fileName}).`,
      JSON.stringify({
        importedOrders: orders.length,
        version: validated.version,
        snapshotFileName: snapshot.fileName,
      })
    );

    db.exec('COMMIT');
    enqueueSheetsSync('full_resync', null, { action: 'backup_import' });
    return { importedOrders: orders.length, snapshotFileName: snapshot.fileName };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function importOrdersFromSheetsMergeTx(
  incomingOrders: unknown
): { insertedCount: number; updatedCount: number; skippedCount: number } {
  if (!Array.isArray(incomingOrders) || incomingOrders.length === 0) {
    throw new Error('Tidak ada baris order valid untuk digabungkan dari Google Sheets.');
  }

  const db = getDb();
  const nowISO = new Date().toISOString();

  const categoryRows = db
    .prepare('SELECT id, name FROM service_categories')
    .all() as { id: string; name: string }[];
  const categoryMap = new Map(categoryRows.map((r) => [r.id, r.name]));
  const fallbackCategoryId = categoryMap.has('jasa_custom')
    ? 'jasa_custom'
    : categoryRows[0]?.id;
  if (!fallbackCategoryId) {
    throw new Error('Master kategori layanan kosong.');
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    let insertedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    const findExistingOrder = db.prepare(`
      SELECT id, invoice_number, tracking_code, customer_id, category_id,
             idempotency_key, operational_cost, technician_fee,
             technician_id, technician_name_snapshot,
             before_photos_json, after_photos_json, field_report_notes,
             status, status_changed_at, is_test
      FROM service_orders
      WHERE id = ? OR invoice_number = ?
      LIMIT 1
    `);

    const selectCust = db.prepare('SELECT id FROM customers WHERE normalized_phone = ?');
    const insCust = db.prepare(`
      INSERT INTO customers (
        id, name, phone, normalized_phone, latest_address, latest_area, first_lead_source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updCust = db.prepare(`
      UPDATE customers
      SET name = ?, phone = ?,
          latest_address = CASE WHEN ? != '' THEN ? ELSE latest_address END,
          latest_area = CASE WHEN ? != '' THEN ? ELSE latest_area END,
          updated_at = ?
      WHERE id = ?
    `);

    for (const raw of incomingOrders) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        skippedCount += 1;
        continue;
      }
      const ord = raw as Partial<ServiceOrder>;
      const customerName = sanitizeText(ord.customerName, 120);
      const customerPhone = sanitizeText(ord.customerPhone, 32);
      const normPhone = normalizePhone(customerPhone);
      if (!customerName || !normPhone) {
        skippedCount += 1;
        continue;
      }

      const safeDate =
        typeof ord.date === 'string' && isValidCalendarDateISO(ord.date.trim())
          ? ord.date.trim()
          : getJakartaTodayISO();
      const safeTime =
        typeof ord.time === 'string' && /^\d{2}:\d{2}$/.test(ord.time.trim())
          ? ord.time.trim()
          : '09:00';
      const safeLeadSource = normalizeLeadSource(ord.leadSource, 'Lainnya');
      const safeStatus: OrderStatus =
        ord.status && VALID_ORDER_STATUSES.has(ord.status) ? ord.status : 'Baru Masuk';

      const requestedCatId = sanitizeText(ord.categoryId, 80);
      const resolvedCatId = categoryMap.has(requestedCatId)
        ? requestedCatId
        : fallbackCategoryId;
      const resolvedCatName = categoryMap.get(resolvedCatId) ?? sanitizeText(ord.categoryName, 120) ?? 'Layanan';

      const existingCust = selectCust.get(normPhone) as { id: string } | undefined;
      let customerId: string;
      const cleanAddress = sanitizeText(ord.address, 260);
      const cleanArea = sanitizeText(ord.area, 100);
      if (existingCust) {
        customerId = existingCust.id;
        updCust.run(
          customerName,
          customerPhone,
          cleanAddress,
          cleanAddress,
          cleanArea,
          cleanArea,
          nowISO,
          customerId
        );
      } else {
        customerId = `cust-${crypto.randomUUID()}`;
        insCust.run(
          customerId,
          customerName,
          customerPhone,
          normPhone,
          cleanAddress,
          cleanArea,
          safeLeadSource,
          nowISO,
          nowISO
        );
      }

      const rawId = sanitizeText(ord.id, 120);
      const rawInvoice = sanitizeText(ord.invoiceNumber, 64);

      const existingOrder = findExistingOrder.get(rawId, rawInvoice) as
        | {
            id: string;
            invoice_number: string;
            tracking_code: string | null;
            customer_id: string;
            category_id: string;
            idempotency_key: string | null;
            operational_cost: number;
            technician_fee: number;
            technician_id: string | null;
            technician_name_snapshot: string | null;
            before_photos_json: string;
            after_photos_json: string;
            field_report_notes: string;
            status: OrderStatus;
            status_changed_at: string | null;
            is_test: number;
          }
        | undefined;

      const basePrice = Math.max(0, Math.round(Number(ord.basePrice) || 0));
      const conditionCost = Math.max(0, Math.round(Number(ord.conditionCost) || 0));
      const discount = Math.max(0, Math.round(Number(ord.discount) || 0));
      const totalPrice = Math.max(0, basePrice + conditionCost - discount);

      const payment = normalizePaymentValues(
        totalPrice,
        ord.paymentStatus,
        ord.paymentMethod,
        ord.paidAmount
      );

      if (existingOrder) {
        const opCost =
          Number(ord.operationalCost) > 0
            ? Math.round(Number(ord.operationalCost))
            : existingOrder.operational_cost;
        const techFee =
          Number(ord.technicianFee) > 0
            ? Math.round(Number(ord.technicianFee))
            : existingOrder.technician_fee;
        const resolvedStatus = ALLOWED_ORDER_TRANSITIONS[existingOrder.status]?.has(safeStatus)
          ? safeStatus
          : existingOrder.status;
        const finalPayment =
          resolvedStatus === 'Dibatalkan'
            ? {
                paymentStatus: 'Belum Bayar' as PaymentStatus,
                paymentMethod: payment.paymentMethod,
                paidAmount: 0,
              }
            : payment;
        const statusChangedAt =
          existingOrder.status === resolvedStatus
            ? existingOrder.status_changed_at || nowISO
            : nowISO;

        // Non-destructive update: preserves tracking_code, idempotency_key, photos, field reports, and technician assignments/tokens
        db.prepare(
          `UPDATE service_orders SET
             customer_id = ?, category_id = ?, date = ?, time = ?,
             customer_name_snapshot = ?, customer_phone_snapshot = ?,
             address = CASE WHEN ? != '' THEN ? ELSE address END,
             area = CASE WHEN ? != '' THEN ? ELSE area END,
             lead_source = ?, campaign_tag = ?, status = ?, status_changed_at = ?,
             category_name_snapshot = ?, spec_id = ?, spec_label = ?,
             condition_id = ?, condition_label = ?, custom_service_name = ?,
             base_price = ?, condition_cost = ?, discount = ?, total_price = ?,
             operational_cost = ?, technician_fee = ?,
             payment_status = ?, payment_method = ?, paid_amount = ?,
             notes = CASE WHEN ? != '' THEN ? ELSE notes END,
             updated_at = ?
           WHERE id = ?`
        ).run(
          customerId,
          resolvedCatId,
          safeDate,
          safeTime,
          customerName,
          customerPhone,
          cleanAddress,
          cleanAddress,
          cleanArea,
          cleanArea,
          safeLeadSource,
          sanitizeText(ord.campaignTag, 100),
          resolvedStatus,
          statusChangedAt,
          resolvedCatName,
          sanitizeText(ord.specId, 80) || `${resolvedCatId}_std`,
          sanitizeText(ord.specLabel, 140) || 'Standar',
          sanitizeText(ord.conditionId, 80) || `${resolvedCatId}_normal`,
          sanitizeText(ord.conditionLabel, 140) || 'Normal',
          resolvedCatId === 'jasa_custom' ? sanitizeText(ord.customServiceName, 140) || null : null,
          basePrice,
          conditionCost,
          discount,
          totalPrice,
          opCost,
          techFee,
          finalPayment.paymentStatus,
          finalPayment.paymentMethod,
          finalPayment.paidAmount,
          sanitizeText(ord.notes, 500),
          sanitizeText(ord.notes, 500),
          nowISO,
          existingOrder.id
        );
        updatedCount += 1;
      } else {
        const orderId = `ord-${crypto.randomUUID()}`;
        const invoiceNumber =
          rawInvoice && !db.prepare('SELECT 1 FROM service_orders WHERE invoice_number = ?').get(rawInvoice)
            ? rawInvoice
            : generateNextInvoiceTx(safeDate);
        const requestedTrk = sanitizeText(ord.trackingCode, 24).toUpperCase();
        const trackingCode =
          requestedTrk &&
          /^[A-Z0-9-]{6,24}$/.test(requestedTrk) &&
          !db.prepare('SELECT 1 FROM service_orders WHERE tracking_code = ?').get(requestedTrk)
            ? requestedTrk
            : generateUniqueTrackingCodeTx();

        const insertPayment =
          safeStatus === 'Dibatalkan'
            ? {
                paymentStatus: 'Belum Bayar' as PaymentStatus,
                paymentMethod: payment.paymentMethod,
                paidAmount: 0,
              }
            : payment;

        db.prepare(
          `INSERT INTO service_orders (
            id, invoice_number, tracking_code, customer_id, category_id, date, time,
            customer_name_snapshot, customer_phone_snapshot, address, area,
            lead_source, campaign_tag, external_ref, idempotency_key, is_test,
            status, status_changed_at, category_name_snapshot,
            spec_id, spec_label, condition_id, condition_label, custom_service_name,
            technician_id, technician_name_snapshot,
            base_price, condition_cost, discount, total_price,
            operational_cost, technician_fee,
            payment_status, payment_method, paid_amount,
            notes, before_photos_json, after_photos_json, field_report_notes,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', '', ?, ?)`
        ).run(
          orderId,
          invoiceNumber,
          trackingCode,
          customerId,
          resolvedCatId,
          safeDate,
          safeTime,
          customerName,
          customerPhone,
          cleanAddress,
          cleanArea,
          safeLeadSource,
          sanitizeText(ord.campaignTag, 100),
          ord.externalRef ? sanitizeText(ord.externalRef, 120) : null,
          safeStatus,
          nowISO,
          resolvedCatName,
          sanitizeText(ord.specId, 80) || `${resolvedCatId}_std`,
          sanitizeText(ord.specLabel, 140) || 'Standar',
          sanitizeText(ord.conditionId, 80) || `${resolvedCatId}_normal`,
          sanitizeText(ord.conditionLabel, 140) || 'Normal',
          resolvedCatId === 'jasa_custom' ? sanitizeText(ord.customServiceName, 140) || null : null,
          basePrice,
          conditionCost,
          discount,
          totalPrice,
          Math.max(0, Math.round(Number(ord.operationalCost) || 0)),
          Math.max(0, Math.round(Number(ord.technicianFee) || 0)),
          insertPayment.paymentStatus,
          insertPayment.paymentMethod,
          insertPayment.paidAmount,
          sanitizeText(ord.notes, 500),
          ord.createdAt || nowISO,
          nowISO
        );
        insertedCount += 1;
      }
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'sheets_merge_import', 'IMPORT_SHEETS_MERGE', 'admin', ?, ?)`
    ).run(
      nowISO,
      `Impor merge Google Sheets: ${insertedCount} order baru, ${updatedCount} diperbarui, ${skippedCount} dilewati (data eksisting tetap utuh).`,
      JSON.stringify({ insertedCount, updatedCount, skippedCount })
    );

    db.exec('COMMIT');
    return { insertedCount, updatedCount, skippedCount };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function resetSampleDataTx() {
  const db = getDb();
  seedDatabaseIfEmpty(db, true);
}

const STANDARD_BOOKING_SLOTS = [
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
];

interface EligibleTechPoolItem {
  id: string;
  specialtyCategoryIds: ServiceCategoryId[];
}

function getEligibleTechniciansForCategory(
  db: DatabaseSync,
  categoryId: string | undefined,
  enforceSpecialty: boolean
): EligibleTechPoolItem[] {
  const rows = db
    .prepare(
      'SELECT id, specialty_category_ids_json FROM technicians WHERE is_active = 1'
    )
    .all() as { id: string; specialty_category_ids_json: string }[];

  const parsed: EligibleTechPoolItem[] = rows.map((r) => {
    let specs: ServiceCategoryId[] = [];
    try {
      const arr = JSON.parse(r.specialty_category_ids_json || '[]');
      if (Array.isArray(arr)) {
        specs = arr.filter((x): x is ServiceCategoryId => typeof x === 'string');
      }
    } catch {
      specs = [];
    }
    return { id: r.id, specialtyCategoryIds: specs };
  });

  if (!enforceSpecialty || !categoryId || categoryId === 'jasa_custom') {
    return parsed;
  }
  return parsed.filter(
    (t) =>
      t.specialtyCategoryIds.length === 0 ||
      t.specialtyCategoryIds.includes(categoryId as ServiceCategoryId)
  );
}

function filterOccupyingOrdersForPool<
  T extends { category_id: string; technician_id: string | null },
>(
  orders: T[],
  eligibleTechs: EligibleTechPoolItem[],
  categoryId: string | undefined,
  enforceSpecialty: boolean
): T[] {
  if (!enforceSpecialty || !categoryId || categoryId === 'jasa_custom') {
    return orders;
  }
  const eligibleIds = new Set(eligibleTechs.map((t) => t.id));
  return orders.filter((row) => {
    if (row.technician_id) {
      return eligibleIds.has(row.technician_id);
    }
    if (row.category_id === categoryId) {
      return true;
    }
    return eligibleTechs.some(
      (t) =>
        t.specialtyCategoryIds.length === 0 ||
        t.specialtyCategoryIds.includes(row.category_id as ServiceCategoryId)
    );
  });
}

export function getPublicAvailabilityForDate(
  dateISO: string,
  categoryId?: string
): PublicAvailabilityResponse {
  if (!isValidCalendarDateISO(dateISO)) {
    throw new HttpError(400, 'Format tanggal harus YYYY-MM-DD yang valid.');
  }
  const db = getDb();
  const settings = getSystemSettings();
  const enforceSpecialty = settings.enforceTechSpecialtyFilter !== false;
  const cleanCategoryId = String(categoryId ?? '').trim() || undefined;
  const bookingMaxDaysAhead =
    settings.bookingMaxDaysAhead ??
    DEFAULT_OPERATIONAL_SETTINGS.bookingMaxDaysAhead;
  const maxOrdersPerTechPerDay =
    settings.maxOrdersPerTechPerDay ??
    DEFAULT_OPERATIONAL_SETTINGS.maxOrdersPerTechPerDay;

  const eligibleTechs = getEligibleTechniciansForCategory(
    db,
    cleanCategoryId,
    enforceSpecialty
  );
  const activeTechCount = eligibleTechs.length;

  const todayWibISO = getJakartaTodayISO();
  const isPastDate = dateISO < todayWibISO;
  const maxHorizonISO = addDaysToDateISO(todayWibISO, bookingMaxDaysAhead);
  const isBeyondHorizon = dateISO > maxHorizonISO;
  const closedCheck = isDateClosedByPolicy(dateISO, settings);

  const dayOrders = db
    .prepare(
      `SELECT time, category_id, technician_id FROM service_orders
       WHERE date = ? AND status != 'Dibatalkan' AND is_test = 0`
    )
    .all(dateISO) as {
    time: string;
    category_id: string;
    technician_id: string | null;
  }[];

  const occupyingOrders = filterOccupyingOrdersForPool(
    dayOrders,
    eligibleTechs,
    cleanCategoryId,
    enforceSpecialty
  );

  const countByHour = new Map<string, number>();
  for (const row of occupyingOrders) {
    const hourPrefix = String(row.time || '09:00').slice(0, 2) + ':00';
    countByHour.set(hourPrefix, (countByHour.get(hourPrefix) ?? 0) + 1);
  }

  const remainingDailyCapacity =
    maxOrdersPerTechPerDay > 0
      ? Math.max(0, activeTechCount * maxOrdersPerTechPerDay - occupyingOrders.length)
      : Number.POSITIVE_INFINITY;

  const dateBlocked = isPastDate || isBeyondHorizon || closedCheck.closed;

  const slots: SlotAvailabilityItem[] = STANDARD_BOOKING_SLOTS.map((slotTime) => {
    const bookedCount = countByHour.get(slotTime) ?? 0;
    const hourlyAvail =
      dateBlocked || activeTechCount <= 0
        ? 0
        : Math.max(0, activeTechCount - bookedCount);
    const availableCount = Math.min(hourlyAvail, remainingDailyCapacity);
    const status: SlotAvailabilityItem['status'] =
      availableCount === 0
        ? 'penuh'
        : availableCount === 1 && activeTechCount > 1
          ? 'terbatas'
          : 'tersedia';
    return {
      time: slotTime,
      bookedCount,
      availableCount,
      status,
    };
  });

  const closedReason = isBeyondHorizon
    ? `Tanggal ${dateISO} melebihi batas pemesanan maksimal ${bookingMaxDaysAhead} hari ke depan.`
    : closedCheck.reason;

  return {
    date: dateISO,
    categoryId: cleanCategoryId ?? null,
    activeTechniciansCount: activeTechCount,
    isClosedDay: closedCheck.closed || isBeyondHorizon,
    closedReason,
    bookingMaxDaysAhead,
    maxOrdersPerTechPerDay,
    enforceTechSpecialtyFilter: enforceSpecialty,
    slots,
  };
}

export function trackPublicOrder(
  trackingCode: string,
  phoneLast4: string
): PublicTrackOrderResult | null {
  const cleanCode = String(trackingCode ?? '').trim().toUpperCase();
  const cleanDigits = String(phoneLast4 ?? '').replace(/\D/g, '');
  if (!cleanCode || cleanDigits.length !== 4) {
    return null;
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT
         so.tracking_code, so.date, so.time, so.area, so.status,
         so.customer_name_snapshot, so.customer_phone_snapshot,
         so.category_id, so.category_name_snapshot, so.custom_service_name,
         so.spec_label, so.condition_label,
         COALESCE(t.name, so.technician_name_snapshot) AS technician_name,
         so.total_price, so.paid_amount, so.payment_status,
         so.before_photos_json, so.after_photos_json, so.field_report_notes,
         so.updated_at
       FROM service_orders so
       LEFT JOIN technicians t ON t.id = so.technician_id
       WHERE UPPER(so.tracking_code) = ?`
    )
    .get(cleanCode) as
    | {
        tracking_code: string | null;
        date: string;
        time: string;
        area: string;
        status: OrderStatus;
        customer_name_snapshot: string;
        customer_phone_snapshot: string;
        category_id: string;
        category_name_snapshot: string;
        custom_service_name: string | null;
        spec_label: string;
        condition_label: string;
        technician_name: string | null;
        total_price: number;
        paid_amount: number;
        payment_status: PaymentStatus;
        before_photos_json: string;
        after_photos_json: string;
        field_report_notes: string;
        updated_at: string;
      }
    | undefined;

  if (!row || !row.tracking_code) return null;

  const normPhone = normalizePhone(row.customer_phone_snapshot);
  if (!normPhone.endsWith(cleanDigits)) {
    return null;
  }

  const serviceName =
    row.category_id === 'jasa_custom' && row.custom_service_name
      ? `${row.custom_service_name} (Custom)`
      : row.category_name_snapshot;

  return {
    trackingCode: row.tracking_code,
    maskedCustomerName: maskCustomerName(row.customer_name_snapshot),
    serviceName,
    specLabel: row.spec_label,
    conditionLabel: row.condition_label,
    date: row.date,
    time: row.time || '09:00',
    area: row.area || '-',
    status: row.status,
    paymentStatus: row.payment_status,
    totalPrice: row.total_price,
    paidAmount: row.paid_amount,
    technicianName: row.technician_name,
    beforePhotos: safeParsePhotos(row.before_photos_json),
    afterPhotos: safeParsePhotos(row.after_photos_json),
    fieldReportNotes: row.field_report_notes || '',
    updatedAt: row.updated_at,
  };
}

export function getTechnicianTaskByToken(
  orderId: string,
  technicianId: string,
  expiresAt?: string | null
): TechnicianPortalTask | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT
         so.id, so.tracking_code, so.date, so.time,
         so.customer_name_snapshot, so.customer_phone_snapshot,
         so.address, so.area, so.status,
         so.category_id, so.category_name_snapshot, so.custom_service_name,
         so.spec_label, so.condition_label,
         so.technician_id, t.name AS technician_name, t.is_active AS tech_active,
         so.notes, so.before_photos_json, so.after_photos_json, so.field_report_notes,
         so.updated_at
       FROM service_orders so
       INNER JOIN technicians t ON t.id = so.technician_id
       WHERE so.id = ? AND so.technician_id = ?`
    )
    .get(orderId, technicianId) as
    | {
        id: string;
        tracking_code: string | null;
        date: string;
        time: string;
        customer_name_snapshot: string;
        customer_phone_snapshot: string;
        address: string;
        area: string;
        status: OrderStatus;
        category_id: string;
        category_name_snapshot: string;
        custom_service_name: string | null;
        spec_label: string;
        condition_label: string;
        technician_id: string;
        technician_name: string;
        tech_active: number;
        notes: string;
        before_photos_json: string;
        after_photos_json: string;
        field_report_notes: string;
        updated_at: string;
      }
    | undefined;

  if (!row || row.tech_active === 0) return null;

  const serviceName =
    row.category_id === 'jasa_custom' && row.custom_service_name
      ? `${row.custom_service_name} (Custom)`
      : row.category_name_snapshot;

  return {
    orderId: row.id,
    trackingCode: row.tracking_code || '-',
    date: row.date,
    time: row.time || '09:00',
    customerName: row.customer_name_snapshot,
    customerPhone: row.customer_phone_snapshot,
    address: row.address,
    area: row.area,
    status: row.status,
    serviceName,
    specLabel: row.spec_label,
    conditionLabel: row.condition_label,
    technicianName: row.technician_name,
    notes: row.notes,
    beforePhotos: safeParsePhotos(row.before_photos_json),
    afterPhotos: safeParsePhotos(row.after_photos_json),
    fieldReportNotes: row.field_report_notes || '',
    updatedAt: row.updated_at,
    expiresAt: expiresAt ?? null,
  };
}

const ALLOWED_TECH_STATUSES = new Set<OrderStatus>([
  'Dijadwalkan',
  'Dikerjakan',
  'Selesai',
]);

export function updateTechnicianTaskTx(params: {
  orderId: string;
  technicianId: string;
  status: OrderStatus;
  fieldReportNotes: string;
  beforePhotos: unknown;
  afterPhotos: unknown;
  expiresAt?: string | null;
}): TechnicianPortalTask {
  if (!ALLOWED_TECH_STATUSES.has(params.status)) {
    throw new HttpError(400, 'Status lapangan hanya boleh Dijadwalkan, Dikerjakan, atau Selesai.');
  }
  const cleanBefore = sanitizeIncomingPhotos(params.beforePhotos);
  const cleanAfter = sanitizeIncomingPhotos(params.afterPhotos);
  const cleanNotes = sanitizeText(params.fieldReportNotes, 800);
  const nowISO = new Date().toISOString();
  const db = getDb();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare(
        `SELECT so.id, so.invoice_number, so.status, so.status_changed_at, so.is_test, t.name AS tech_name, t.is_active AS tech_active
         FROM service_orders so
         INNER JOIN technicians t ON t.id = so.technician_id
         WHERE so.id = ? AND so.technician_id = ?`
      )
      .get(params.orderId, params.technicianId) as
      | {
          id: string;
          invoice_number: string;
          status: OrderStatus;
          status_changed_at: string | null;
          is_test: number;
          tech_name: string;
          tech_active: number;
        }
      | undefined;

    if (!existing || existing.tech_active === 0) {
      throw new HttpError(403, 'Akses tugas teknisi tidak valid atau penugasan telah dialihkan.');
    }

    if (existing.status === 'Dibatalkan') {
      throw new HttpError(409, 'Order ini sudah dibatalkan oleh admin.');
    }
    if (existing.status === 'Selesai') {
      throw new HttpError(409, 'Order ini sudah berstatus Selesai dan terkunci.');
    }
    if (existing.status === 'Dikerjakan' && params.status === 'Dijadwalkan') {
      throw new HttpError(409, 'Order yang sedang Dikerjakan tidak dapat dikembalikan ke Dijadwalkan.');
    }

    const statusChangedAt =
      existing.status === params.status
        ? existing.status_changed_at || nowISO
        : nowISO;

    db.prepare(
      `UPDATE service_orders
       SET status = ?, status_changed_at = ?, before_photos_json = ?, after_photos_json = ?, field_report_notes = ?, updated_at = ?
       WHERE id = ? AND technician_id = ?`
    ).run(
      params.status,
      statusChangedAt,
      JSON.stringify(cleanBefore),
      JSON.stringify(cleanAfter),
      cleanNotes,
      nowISO,
      params.orderId,
      params.technicianId
    );

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'order', ?, 'TECH_PORTAL_UPDATE', 'technician', ?, ?)`
    ).run(
      nowISO,
      params.orderId,
      `Teknisi ${existing.tech_name} memperbarui ${existing.invoice_number}: status ${params.status} (${cleanBefore.length} foto sebelum, ${cleanAfter.length} foto sesudah).`,
      JSON.stringify({
        invoiceNumber: existing.invoice_number,
        status: params.status,
        beforeCount: cleanBefore.length,
        afterCount: cleanAfter.length,
      })
    );

    db.exec('COMMIT');
    syncTechTokenExpiryForOrderStatus(params.orderId, params.status, nowISO);
    if (existing.is_test === 0) {
      enqueueSheetsSync('sync_order', params.orderId, { action: 'tech_update', status: params.status });
    }
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const updated = getTechnicianTaskByToken(
    params.orderId,
    params.technicianId,
    params.expiresAt
  );
  if (!updated) {
    throw new Error('Gagal memuat ulang tugas teknisi.');
  }
  return updated;
}

export function getOrderLedgerSummaryTx(orderId: string): {
  summary: LedgerBalanceSummary;
  transactions: LedgerTransactionRecord[];
  ledgerEnabled: boolean;
} {
  const db = getDb();
  const ledgerEnabled = hasTable(db, 'payment_ledger');
  return {
    ledgerEnabled,
    summary: getLedgerNetForOrder(db, orderId),
    transactions: listLedgerTransactionsForOrder(db, orderId),
  };
}

export function recordOrderLedgerMutationTx(input: {
  orderId: string;
  transactionType: LedgerTransactionType;
  amount: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  referenceTransactionId?: string | null;
  createdBy: string;
  idempotencyKey?: string | null;
  metadata?: Record<string, unknown>;
}): {
  transaction: LedgerTransactionRecord;
  duplicate: boolean;
  summary: LedgerBalanceSummary;
  transactions: LedgerTransactionRecord[];
} {
  const db = getDb();
  const method = VALID_PAYMENT_METHODS.has(input.paymentMethod)
    ? input.paymentMethod
    : 'Transfer Bank';

  const result = executeMutationWithEnqueue(db, {
    ...input,
    paymentMethod: method,
  });

  return {
    ...result,
    transactions: listLedgerTransactionsForOrder(db, input.orderId),
  };
}

function executeMutationWithEnqueue(
  db: DatabaseSync,
  input: RecordLedgerInput
) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const orderRow = db
      .prepare('SELECT is_test FROM service_orders WHERE id = ?')
      .get(input.orderId) as { is_test: number } | undefined;
    const res = executeLedgerMutationInOpenTx(db, input);
    db.exec('COMMIT');
    if (!res.duplicate && orderRow && orderRow.is_test === 0) {
      enqueueSheetsSync('sync_order', input.orderId, {
        action: 'ledger_tx',
        txType: input.transactionType,
      });
    }
    return res;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}

export function getFinancialReconciliationTx(): Phase3ReconciliationReport & {
  ledgerEnabled: boolean;
} {
  const db = getDb();
  if (!hasTable(db, 'payment_ledger')) {
    const count = (sql: string) =>
      Number((db.prepare(sql).get() as { cnt: number }).cnt);
    const customersCount = count('SELECT COUNT(*) AS cnt FROM customers');
    const ordersCount = count(
      'SELECT COUNT(*) AS cnt FROM service_orders WHERE is_test = 0'
    );
    const invoicesCount = count(
      'SELECT COUNT(DISTINCT invoice_number) AS cnt FROM service_orders WHERE is_test = 0'
    );
    const auditEventsCount = count('SELECT COUNT(*) AS cnt FROM audit_events');
    const totalOrderValueIdr = count(
      "SELECT COALESCE(SUM(total_price), 0) AS cnt FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
    );
    const netCollectedIdr = count(
      "SELECT COALESCE(SUM(paid_amount), 0) AS cnt FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
    );
    const totalReceivableIdr = count(
      "SELECT COALESCE(SUM(MAX(0, total_price - paid_amount)), 0) AS cnt FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
    );
    const duplicateInvoices = count(
      `SELECT COUNT(*) AS cnt FROM (
         SELECT invoice_number FROM service_orders WHERE is_test = 0 GROUP BY invoice_number HAVING COUNT(*) > 1
       )`
    );
    return {
      ledgerEnabled: false,
      customersCount,
      ordersCount,
      invoicesCount,
      ledgerTransactionsCount: 0,
      auditEventsCount,
      totalOrderValueIdr,
      grossPaidInflowIdr: netCollectedIdr,
      totalRefundsIdr: 0,
      netCollectedIdr,
      totalReceivableIdr,
      orphanOrderCustomers: 0,
      orphanLedgerOrders: 0,
      orderLedgerMismatches: 0,
      duplicateInvoices,
      ok: ordersCount === invoicesCount && duplicateInvoices === 0,
    };
  }
  return {
    ledgerEnabled: true,
    ...runPhase3Reconciliation(db),
  };
}


