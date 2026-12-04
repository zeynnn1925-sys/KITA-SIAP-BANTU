import {
  CANONICAL_LEAD_SOURCES,
  CANONICAL_ORDER_STATUSES,
  normalizeLeadSource,
  type AuditEventRecord,
  type LeadSource,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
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
import { normalizePhone, toLocalDateISO } from '../../src/utils/format.ts';
import {
  ensureTechTokenForOrder,
  revokeTechTokensForOrder,
  syncTechTokenExpiryForOrderStatus,
} from '../auth.ts';
import { enqueueSheetsSync } from '../integrations/googleSheetsMirror.ts';
import {
  generateRandomTrackingCode,
  getDb,
  seedDatabaseIfEmpty,
} from './database.ts';

const VALID_LEAD_SOURCES = new Set<LeadSource>(CANONICAL_LEAD_SOURCES);

const VALID_ORDER_STATUSES = new Set<OrderStatus>(CANONICAL_ORDER_STATUSES);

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
  const baseRow = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(SETTING_PUBLIC_BASE_URL) as { value: string } | undefined;
  const embedRow = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(SETTING_EMBED_ALLOWED_ORIGINS) as { value: string } | undefined;

  const rawBase =
    baseRow !== undefined
      ? baseRow.value
      : process.env.PUBLIC_BASE_URL?.trim() || '';
  const rawEmbed =
    embedRow !== undefined
      ? embedRow.value
      : process.env.KSB_EMBED_ALLOWED_ORIGINS?.trim() || '';

  return {
    publicBaseUrl: rawBase.trim().replace(/\/+$/, ''),
    embedAllowedOrigins: rawEmbed.trim(),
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

  db.exec('BEGIN IMMEDIATE');
  try {
    const upsert = db.prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    );
    upsert.run(SETTING_PUBLIC_BASE_URL, nextBaseUrl, nowISO);
    upsert.run(SETTING_EMBED_ALLOWED_ORIGINS, nextEmbedOrigins, nowISO);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'settings', 'UPDATE_SYSTEM_SETTINGS', 'admin', ?, ?)`
    ).run(
      nowISO,
      `Pengaturan URL publik & keamanan embed diperbarui (${nextBaseUrl || 'belum diisi'}).`,
      JSON.stringify({ publicBaseUrl: nextBaseUrl, embedAllowedOrigins: nextEmbedOrigins })
    );

    db.exec('COMMIT');
    return {
      publicBaseUrl: nextBaseUrl,
      embedAllowedOrigins: nextEmbedOrigins,
    };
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

function mapRawOrderRow(r: RawOrderRow, includeTechTokens: boolean): ServiceOrder {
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
    techPortalToken:
      includeTechTokens && r.technician_id
        ? ensureTechTokenForOrder(r.id, r.technician_id)
        : undefined,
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

  return rows.map((r) => mapRawOrderRow(r, includeTechTokens));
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
  const compact = dateISO.replace(/-/g, '').slice(2);
  const prefix = `KSB-${compact}-`;
  const rows = db
    .prepare('SELECT invoice_number FROM service_orders WHERE invoice_number LIKE ?')
    .all(`${prefix}%`) as { invoice_number: string }[];
  let maxSeq = 0;
  for (const r of rows) {
    const seq = parseInt(r.invoice_number.slice(prefix.length), 10);
    if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function createOrder(
  payload: ServerUpsertOrderInput | ServerPublicOrderInput,
  source: CreateOrderSource
): UnifiedCreateOrderResult {
  const db = getDb();
  const isAdmin = source === 'admin';
  const adminPayload = isAdmin ? (payload as ServerUpsertOrderInput) : null;
  const publicPayload = !isAdmin ? (payload as ServerPublicOrderInput) : null;

  const customerName = sanitizeText(payload.customerName, 120);
  const customerPhone = sanitizeText(payload.customerPhone, 32);
  if (customerName.length < 2) {
    throw new Error('Nama pelanggan minimal 2 karakter.');
  }
  const normDigits = normalizePhone(customerPhone);
  if (isAdmin ? !customerPhone : normDigits.length < 8 || normDigits.length > 16) {
    throw new Error('Nomor WhatsApp pelanggan tidak valid (8–16 digit).');
  }
  const normPhone = normDigits || customerPhone;

  const address = sanitizeText(payload.address, 300);
  const area = sanitizeText(payload.area, 100);
  const requestedDate = String(payload.date ?? '').trim();
  const date = isAdmin
    ? requestedDate
    : /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
      ? requestedDate
      : toLocalDateISO();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Format tanggal harus YYYY-MM-DD.');
  }

  const requestedTime = String(payload.time ?? '').trim();
  const time = /^\d{2}:\d{2}$/.test(requestedTime) ? requestedTime : '09:00';

  const fallbackLead: LeadSource =
    source === 'webhook' ? 'WhatsApp' : source === 'public_portal' ? 'Website' : 'Lainnya';
  const leadSource = normalizeLeadSource(payload.leadSource, fallbackLead);

  const orderStatus: OrderStatus =
    isAdmin && adminPayload?.status
      ? VALID_ORDER_STATUSES.has(adminPayload.status)
        ? adminPayload.status
        : (() => {
            throw new Error('Status order tidak valid.');
          })()
      : 'Baru Masuk';

  const campaignTag = sanitizeText(payload.campaignTag, 80);
  const externalRef = payload.externalRef ? sanitizeText(payload.externalRef, 120) : null;
  const idempotencyKey =
    !isAdmin && publicPayload?.idempotencyKey
      ? sanitizeText(publicPayload.idempotencyKey, 160)
      : '';
  const isTest = Boolean(payload.isTest);
  const nowISO = new Date().toISOString();

  let notesText = sanitizeText(payload.notes, 600);
  const detailText = sanitizeText(publicPayload?.detail, 180);

  db.exec('BEGIN IMMEDIATE');
  try {
    if (idempotencyKey) {
      const existingByKey = db
        .prepare(`${ORDER_SELECT_SQL} WHERE so.idempotency_key = ?`)
        .get(idempotencyKey) as RawOrderRow | undefined;
      if (existingByKey) {
        db.exec('COMMIT');
        return {
          order: mapRawOrderRow(existingByKey, isAdmin),
          duplicate: true,
        };
      }
    }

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
      throw new Error('Kategori layanan tidak ditemukan.');
    }
    if (!isAdmin && catRow.is_active === 0) {
      throw new Error('Kategori layanan tidak tersedia atau sedang diarsipkan.');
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
      throw new Error('Tarif layanan belum dikonfigurasi.');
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
      customerId = `cust-${normPhone}-${Date.now().toString(36)}`;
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

    const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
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
    throw new Error('Nama dan nomor WhatsApp pelanggan wajib diisi.');
  }
  const leadSource = normalizeLeadSource(input.leadSource, 'Lainnya');
  if (!VALID_ORDER_STATUSES.has(input.status)) {
    throw new Error('Status order tidak valid.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error('Format tanggal harus YYYY-MM-DD.');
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
      throw new Error('Order yang akan diubah tidak ditemukan.');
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
    const techPortalToken = technicianId
      ? ensureTechTokenForOrder(orderId, technicianId)
      : undefined;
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
  input: ServerPublicOrderInput
): UnifiedCreateOrderResult {
  return createOrder(input, 'webhook');
}

export function createPublicOrderTx(
  input: ServerPublicOrderInput,
  sourceActor: 'public_portal' | 'webhook' = 'public_portal'
): ServiceOrder {
  return createOrder(input, sourceActor).order;
}

export function updateOrderStatusTx(orderId: string, status: OrderStatus) {
  if (!VALID_ORDER_STATUSES.has(status)) {
    throw new Error('Status order tidak valid.');
  }
  const db = getDb();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare('SELECT id, invoice_number, status, is_test FROM service_orders WHERE id = ?')
      .get(orderId) as
      | { id: string; invoice_number: string; status: OrderStatus; is_test: number }
      | undefined;

    if (!existing) {
      throw new Error('Order tidak ditemukan.');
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
  paidAmount?: number
): { paymentStatus: PaymentStatus; paymentMethod: PaymentMethod; paidAmount: number } {
  const db = getDb();
  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare(
        'SELECT id, invoice_number, total_price, payment_status, is_test FROM service_orders WHERE id = ?'
      )
      .get(orderId) as
      | {
          id: string;
          invoice_number: string;
          total_price: number;
          payment_status: PaymentStatus;
          is_test: number;
        }
      | undefined;

    if (!existing) {
      throw new Error('Order tidak ditemukan.');
    }

    const normalized = normalizePaymentValues(
      existing.total_price,
      paymentStatus,
      paymentMethod,
      paidAmount
    );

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
       VALUES (?, 'order', ?, 'UPDATE_PAYMENT', 'admin', ?, ?)`
    ).run(
      nowISO,
      orderId,
      `Pembayaran ${existing.invoice_number}: ${normalized.paymentStatus} (${normalized.paymentMethod}) · Rp ${normalized.paidAmount.toLocaleString('id-ID')}.`,
      JSON.stringify({
        invoiceNumber: existing.invoice_number,
        ...normalized,
      })
    );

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
      throw new Error('Order tidak ditemukan.');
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
      techId = `tech-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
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

export function importBackupTx(
  orders: ServiceOrder[],
  tariffs?: ServiceTariffCategory[],
  technicians?: Technician[]
): { importedOrders: number } {
  const db = getDb();
  const nowISO = new Date().toISOString();

  if (!Array.isArray(orders)) {
    throw new Error('Data orders pada file backup tidak valid.');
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
    db.exec('DELETE FROM technician_tokens');
    const insOrd = db.prepare(`
      INSERT INTO service_orders (
        id, invoice_number, tracking_code, customer_id, category_id, date, time,
        customer_name_snapshot, customer_phone_snapshot, address, area,
        lead_source, campaign_tag, external_ref, is_test, status, status_changed_at, category_name_snapshot,
        spec_id, spec_label, condition_id, condition_label, custom_service_name,
        technician_id, technician_name_snapshot,
        base_price, condition_cost, discount, total_price,
        operational_cost, technician_fee,
        payment_status, payment_method, paid_amount,
        notes, before_photos_json, after_photos_json, field_report_notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const ord of orders) {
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
        customerId = `cust-${normPhone}-${Math.random().toString(36).slice(2, 6)}`;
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
      const payment = normalizePaymentValues(
        total,
        fallbackPayStatus,
        ord.paymentMethod,
        ord.paidAmount
      );

      const validTechId =
        ord.technicianId && techSet.has(ord.technicianId) ? ord.technicianId : null;
      const ordStatus = VALID_ORDER_STATUSES.has(ord.status) ? ord.status : 'Baru Masuk';
      const trackingCode =
        ord.trackingCode && /^[A-Z0-9-]{6,20}$/.test(ord.trackingCode.trim())
          ? ord.trackingCode.trim().toUpperCase()
          : generateUniqueTrackingCodeTx();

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
        ord.isTest ? 1 : 0,
        ordStatus,
        ord.updatedAt || nowISO,
        ord.categoryName,
        ord.specId,
        ord.specLabel,
        ord.conditionId,
        ord.conditionLabel,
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
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'backup_restore', 'IMPORT_JSON_BACKUP', 'admin', ?, ?)`
    ).run(
      nowISO,
      `Restore JSON backup berhasil: ${orders.length} order dimuat ke SQLite.`,
      JSON.stringify({ importedOrders: orders.length })
    );

    db.exec('COMMIT');
    enqueueSheetsSync('full_resync', null, { action: 'backup_import' });
    return { importedOrders: orders.length };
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

export function getPublicAvailabilityForDate(dateISO: string): {
  date: string;
  activeTechniciansCount: number;
  slots: SlotAvailabilityItem[];
} {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    throw new Error('Format tanggal harus YYYY-MM-DD.');
  }
  const db = getDb();
  const activeTechCount = Math.max(
    1,
    (
      db
        .prepare('SELECT COUNT(*) AS cnt FROM technicians WHERE is_active = 1')
        .get() as { cnt: number }
    ).cnt
  );

  const dayOrders = db
    .prepare(
      `SELECT time FROM service_orders
       WHERE date = ? AND status != 'Dibatalkan'`
    )
    .all(dateISO) as { time: string }[];

  const countByHour = new Map<string, number>();
  for (const row of dayOrders) {
    const hourPrefix = String(row.time || '09:00').slice(0, 2) + ':00';
    countByHour.set(hourPrefix, (countByHour.get(hourPrefix) ?? 0) + 1);
  }

  const slots: SlotAvailabilityItem[] = STANDARD_BOOKING_SLOTS.map((slotTime) => {
    const bookedCount = countByHour.get(slotTime) ?? 0;
    const availableCount = Math.max(0, activeTechCount - bookedCount);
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

  return {
    date: dateISO,
    activeTechniciansCount: activeTechCount,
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
    throw new Error('Status lapangan hanya boleh Dijadwalkan, Dikerjakan, atau Selesai.');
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
        `SELECT so.id, so.invoice_number, so.status, so.status_changed_at, t.name AS tech_name, t.is_active AS tech_active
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
          tech_name: string;
          tech_active: number;
        }
      | undefined;

    if (!existing || existing.tech_active === 0) {
      throw new Error('Akses tugas teknisi tidak valid atau penugasan telah dialihkan.');
    }

    if (existing.status === 'Dibatalkan') {
      throw new Error('Order ini sudah dibatalkan oleh admin.');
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
    enqueueSheetsSync('sync_order', params.orderId, { action: 'tech_update', status: params.status });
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

