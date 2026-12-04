import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  changeAdminPasscode,
  claimInitialAdminPasscode,
  getAuthStatusSummary,
  loginAdminWithPasscode,
  logoutAdminSession,
  revokeTechTokensForOrder,
  rotateTechTokenForOrder,
  verifyAdminSessionToken,
  verifyTechAccessToken,
} from './server/auth.ts';
import {
  buildBackupPayload,
  listDailyBackups,
  runDailyBackupIfNeeded,
  startDailyBackupScheduler,
} from './server/db/backup.ts';
import { getDataDir, getDb } from './server/db/database.ts';
import { runAdisAudit } from './server/db/adisValidator.ts';
import {
  archiveCategoryTariffTx,
  createCategoryTariffTx,
  createPublicOrderTx,
  createWebhookOrderTx,
  deleteOrderTx,
  deleteTechnicianTx,
  deleteTestOrdersTx,
  getAllOrders,
  getAllTariffs,
  getAllTechnicians,
  getAuditEvents,
  getPublicAvailabilityForDate,
  getPublicTariffs,
  getSystemSettings,
  getTechnicianTaskByToken,
  importBackupTx,
  normalizeEmbedOriginsList,
  resetSampleDataTx,
  resetTariffsToDefaultTx,
  toggleTechnicianActiveTx,
  trackPublicOrder,
  updateCategoryTariffTx,
  updateOrderPaymentTx,
  updateOrderStatusTx,
  updateSystemSettingsTx,
  updateTechnicianTaskTx,
  upsertOrderTx,
  upsertTechnicianTx,
} from './server/db/repository.ts';
import {
  getSheetsMirrorStatus,
  processSheetsQueueTick,
  startSheetsMirrorWorker,
} from './server/integrations/googleSheetsMirror.ts';
import type {
  LeadSource,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ServiceTariffCategory,
} from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const ADMIN_SESSION_COOKIE = 'ksb_admin_session';
const SESSION_COOKIE_MAX_AGE_SEC = 24 * 60 * 60;

// Initialize SQLite database, migrations, initial seed, automated daily backup & Sheets mirror worker
getDb();
startDailyBackupScheduler();
startSheetsMirrorWorker();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '3mb' }));

// Scoped IP rate limiters
interface LockoutBucket {
  failures: number[];
  lockedUntil: number;
}

const ADMIN_WINDOW_MS = 60 * 1000; // 1 minute
const ADMIN_MAX_FAILURES = 5;
const ADMIN_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

const TRACK_WINDOW_MS = 60 * 1000; // 1 minute
const TRACK_MAX_ATTEMPTS = 5;

const PUBLIC_ORDER_WINDOW_MS = 60 * 1000;
const PUBLIC_ORDER_MAX_REQUESTS = 10;

const TECH_WINDOW_MS = 60 * 1000;
const TECH_MAX_REQUESTS = 40;

const WEBHOOK_WINDOW_MS = 60 * 1000;
const WEBHOOK_MAX_REQUESTS = 30;

const adminLoginLockouts = new Map<string, LockoutBucket>();
const adminSetupLockouts = new Map<string, LockoutBucket>();
const trackOrderBuckets = new Map<string, number[]>();
const publicOrderBuckets = new Map<string, number[]>();
const techTaskBuckets = new Map<string, number[]>();
const webhookBuckets = new Map<string, number[]>();

// Route-level anti-clickjacking & embed allowlist headers
app.use((req: Request, res: Response, next: NextFunction) => {
  const pathOnly = req.path || '';
  if (
    pathOnly === '/admin' ||
    pathOnly.startsWith('/admin/') ||
    pathOnly === '/api/admin' ||
    pathOnly.startsWith('/api/admin/')
  ) {
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
    res.setHeader('X-Frame-Options', 'DENY');
  } else if (pathOnly === '/') {
    if (IS_PROD) {
      res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
      res.setHeader('X-Frame-Options', 'DENY');
    } else {
      res.removeHeader('X-Frame-Options');
    }
  } else if (pathOnly === '/pesan') {
    const settings = getSystemSettings();
    const allowed = normalizeEmbedOriginsList(settings.embedAllowedOrigins);
    const policy =
      allowed.length > 0
        ? `frame-ancestors 'self' ${allowed.join(' ')}`
        : "frame-ancestors 'self'";
    res.setHeader('Content-Security-Policy', policy);
    res.removeHeader('X-Frame-Options');
  }
  next();
});

function getClientIp(req: Request): string {
  return (
    String(req.headers['x-forwarded-for'] ?? req.ip ?? 'unknown')
      .split(',')[0]
      .trim() || 'unknown'
  );
}

function getLockoutRemainingMs(
  map: Map<string, LockoutBucket>,
  ip: string
): number {
  const now = Date.now();
  const bucket = map.get(ip);
  if (!bucket) return 0;
  if (bucket.lockedUntil > now) {
    return bucket.lockedUntil - now;
  }
  const recent = bucket.failures.filter((ts) => now - ts < ADMIN_WINDOW_MS);
  if (recent.length === 0) {
    map.delete(ip);
  } else {
    bucket.failures = recent;
    bucket.lockedUntil = 0;
  }
  return 0;
}

function recordAuthFailure(map: Map<string, LockoutBucket>, ip: string): boolean {
  const now = Date.now();
  const bucket = map.get(ip) ?? { failures: [], lockedUntil: 0 };
  bucket.failures = bucket.failures.filter((ts) => now - ts < ADMIN_WINDOW_MS);
  bucket.failures.push(now);
  if (bucket.failures.length >= ADMIN_MAX_FAILURES) {
    bucket.lockedUntil = now + ADMIN_LOCKOUT_MS;
    map.set(ip, bucket);
    return true;
  }
  map.set(ip, bucket);
  return false;
}

function clearAuthLockout(map: Map<string, LockoutBucket>, ip: string) {
  map.delete(ip);
}

function checkSlidingRateLimit(
  buckets: Map<string, number[]>,
  ip: string,
  windowMs: number,
  maxRequests: number
): boolean {
  const now = Date.now();
  const prev = buckets.get(ip) ?? [];
  const recent = prev.filter((ts) => now - ts < windowMs);
  if (recent.length >= maxRequests) {
    buckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  buckets.set(ip, recent);
  return true;
}

function isHttpsRequest(req: Request): boolean {
  const fwdProto = String(req.header('x-forwarded-proto') ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || fwdProto === 'https';
}

function readCookieValue(req: Request, name: string): string | undefined {
  const rawCookie = req.header('cookie');
  if (!rawCookie) return undefined;
  const pairs = rawCookie.split(';');
  for (const part of pairs) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const k = part.slice(0, eqIdx).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return part.slice(eqIdx + 1).trim();
      }
    }
  }
  return undefined;
}

function buildAdminCookieFlags(req: Request): string {
  const isHttps = isHttpsRequest(req);
  const isCrossSiteIframe =
    req.header('sec-fetch-site') === 'cross-site' ||
    req.header('x-ksb-embedded') === '1' ||
    !IS_PROD;
  if (isHttps && isCrossSiteIframe) {
    return '; Secure; SameSite=None; Partitioned';
  }
  if (isHttps) {
    return '; Secure; SameSite=Strict';
  }
  return '; SameSite=Lax';
}

function setAdminSessionCookie(
  req: Request,
  res: Response,
  token: string,
  isPersistent: boolean
) {
  const flags = buildAdminCookieFlags(req);
  const ttlPart = isPersistent ? `; Max-Age=${SESSION_COOKIE_MAX_AGE_SEC}` : '';
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/${ttlPart}; HttpOnly${flags}`
  );
}

function clearAdminSessionCookie(req: Request, res: Response) {
  const flags = buildAdminCookieFlags(req);
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_SESSION_COOKIE}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly${flags}`
  );
}

function isSameOriginMutationAllowed(req: Request): boolean {
  const hasCustomHeader = req.header('x-requested-with') === 'KSB-CRM';
  const fwdHost = String(req.header('x-forwarded-host') ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const directHost = String(req.header('host') ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const expectedHost = fwdHost || directHost;
  const origin = req.header('origin');
  if (origin && expectedHost) {
    try {
      const parsedOrigin = new URL(origin);
      const originHost = parsedOrigin.host.toLowerCase();
      if (originHost === expectedHost) {
        return true;
      }
      // Behind local reverse proxies, Host may be localhost/127.0.0.1 while browser Origin is public
      if (
        hasCustomHeader &&
        !fwdHost &&
        (directHost.startsWith('localhost') ||
          directHost.startsWith('127.0.0.1') ||
          directHost.startsWith('0.0.0.0'))
      ) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
  return hasCustomHeader || Boolean(origin && expectedHost);
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const cookieToken = readCookieValue(req, ADMIN_SESSION_COOKIE);
  if (!verifyAdminSessionToken(cookieToken)) {
    res.status(401).json({
      error: 'Akses ditolak. Silakan masuk sebagai admin terlebih dahulu.',
    });
    return;
  }

  const method = req.method.toUpperCase();
  if (
    method !== 'GET' &&
    method !== 'HEAD' &&
    method !== 'OPTIONS' &&
    !isSameOriginMutationAllowed(req)
  ) {
    res.status(403).json({
      error: 'Permintaan ditolak karena validasi asal sesi tidak sesuai.',
    });
    return;
  }

  next();
}

interface TechAuthedRequest extends Request {
  techAuth?: {
    orderId: string;
    technicianId: string;
    expiresAt: string | null;
  };
}

function extractTechToken(req: Request): string {
  const auth = req.header('authorization') ?? '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  const headerToken = req.header('x-tech-token');
  if (headerToken) return headerToken.trim();
  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  if (typeof req.body?.token === 'string' && req.body.token.trim()) {
    return req.body.token.trim();
  }
  return '';
}

function requireTechAuth(req: TechAuthedRequest, res: Response, next: NextFunction) {
  const rawToken = extractTechToken(req);
  const verified = verifyTechAccessToken(rawToken);
  if (!verified) {
    res.status(401).json({
      error: 'Tautan atau token tugas teknisi tidak valid, kedaluwarsa, atau telah dicabut.',
    });
    return;
  }
  req.techAuth = verified;
  next();
}

function verifyWebhookSecret(providedHeader: string | undefined): boolean {
  const configured = process.env.KSB_WEBHOOK_SECRET?.trim();
  if (!configured || !providedHeader) {
    return false;
  }
  const expectedBuf = crypto.createHash('sha256').update(configured).digest();
  const providedBuf = crypto
    .createHash('sha256')
    .update(providedHeader.trim())
    .digest();
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

// Real-time Server-Sent Events (SSE) clients for live admin sync
const sseClients = new Set<Response>();

interface SyncBroadcastMeta {
  orderId?: string;
  invoiceNumber?: string;
  trackingCode?: string;
  customerName?: string;
  categoryName?: string;
  leadSource?: LeadSource;
  isTest?: boolean;
}

function broadcastSync(reason: string, meta?: SyncBroadcastMeta) {
  const payload = JSON.stringify({
    type: 'sync',
    reason,
    timestamp: new Date().toISOString(),
    ...(meta ? { meta } : {}),
  });
  for (const res of sseClients) {
    try {
      res.write(`data: ${payload}\n\n`);
    } catch {
      sseClients.delete(res);
    }
  }
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, engine: 'sqlite-adis', timestamp: new Date().toISOString() });
});

// =============================================================================
// 1. PUBLIC API NAMESPACE (/api/public/*) — No login, strict public data only
// =============================================================================
const publicRouter = express.Router();

publicRouter.get('/services', (_req: Request, res: Response) => {
  try {
    res.json({
      brand: 'KITA SIAP BANTU',
      hotline: '0896 4357 3243',
      whatsappNumber: '6289643573243',
      services: getPublicTariffs(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memuat katalog layanan.',
    });
  }
});

publicRouter.get('/availability', (req: Request, res: Response) => {
  try {
    const dateISO = String(req.query.date ?? '').trim();
    const availability = getPublicAvailabilityForDate(dateISO);
    res.json(availability);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal memeriksa ketersediaan jadwal.',
    });
  }
});

publicRouter.post('/orders', (req: Request, res: Response) => {
  // Honeypot anti-bot field (hidden in UI)
  if (String(req.body?.website ?? req.body?.hp_company ?? '').trim() !== '') {
    res.status(400).json({ error: 'Permintaan tidak dapat diproses.' });
    return;
  }

  if (
    !checkSlidingRateLimit(
      publicOrderBuckets,
      getClientIp(req),
      PUBLIC_ORDER_WINDOW_MS,
      PUBLIC_ORDER_MAX_REQUESTS
    )
  ) {
    res.status(429).json({
      error: 'Terlalu banyak permintaan dari perangkat Anda. Coba lagi 1 menit lagi.',
    });
    return;
  }

  try {
    const order = createPublicOrderTx(req.body ?? {}, 'public_portal');
    broadcastSync('public_order_created', {
      orderId: order.id,
      invoiceNumber: order.invoiceNumber,
      trackingCode: order.trackingCode,
      customerName: order.customerName,
      categoryName: order.categoryName,
      leadSource: order.leadSource,
      isTest: false,
    });
    void processSheetsQueueTick(false);
    res.status(201).json({
      ok: true,
      trackingCode: order.trackingCode,
      order: {
        trackingCode: order.trackingCode,
        date: order.date,
        time: order.time,
        categoryName: order.categoryName,
        specLabel: order.specLabel,
        conditionLabel: order.conditionLabel,
        totalPrice: order.totalPrice,
        status: order.status,
      },
      message: `Pesanan diterima dengan kode lacak ${order.trackingCode}. Simpan kode ini untuk memantau progres teknisi.`,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal mengirim pesanan.',
    });
  }
});

publicRouter.post('/track', (req: Request, res: Response) => {
  // Honeypot check
  if (String(req.body?.website ?? req.body?.hp_company ?? '').trim() !== '') {
    res.status(400).json({ error: 'Permintaan tidak dapat diproses.' });
    return;
  }

  if (
    !checkSlidingRateLimit(
      trackOrderBuckets,
      getClientIp(req),
      TRACK_WINDOW_MS,
      TRACK_MAX_ATTEMPTS
    )
  ) {
    res.status(429).json({
      error: 'Terlalu banyak percobaan pelacakan. Tunggu 1 menit lalu coba lagi.',
    });
    return;
  }

  const trackingCode = String(req.body?.trackingCode ?? '');
  const phoneLast4 = String(req.body?.phoneLast4 ?? '');
  const tracked = trackPublicOrder(trackingCode, phoneLast4);
  if (!tracked) {
    // Constant generic response: never leak whether tracking code exists
    res.status(404).json({
      error: 'Data pesanan tidak ditemukan atau kode verifikasi tidak sesuai.',
    });
    return;
  }
  res.json({ ok: true, order: tracked });
});

publicRouter.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint publik tidak ditemukan.' });
});

app.use('/api/public', publicRouter);

// =============================================================================
// 2. WEBHOOK ENDPOINT (/api/webhooks/leads) — Constant-time secret & idempotency
// =============================================================================
app.post('/api/webhooks/leads', (req: Request, res: Response) => {
  if (
    !checkSlidingRateLimit(
      webhookBuckets,
      getClientIp(req),
      WEBHOOK_WINDOW_MS,
      WEBHOOK_MAX_REQUESTS
    )
  ) {
    res.status(429).json({
      error: 'Terlalu banyak permintaan webhook. Coba lagi 1 menit lagi.',
    });
    return;
  }

  const providedSecret = req.header('x-ksb-webhook-secret');
  if (!verifyWebhookSecret(providedSecret)) {
    res.status(401).json({
      error: 'Unauthorized: webhook secret tidak valid.',
    });
    return;
  }

  try {
    const body = req.body ?? {};
    const result = createWebhookOrderTx({
      customerName:
        body.nama ?? body.customerName ?? body.name ?? body.customer_name,
      customerPhone:
        body.wa ?? body.customerPhone ?? body.phone ?? body.customer_phone,
      address: body.alamat ?? body.address ?? '',
      area: body.area ?? body.kota ?? '',
      date: body.tanggal ?? body.date,
      time: body.jam ?? body.time,
      leadSource:
        body.sumber ??
        body.leadSource ??
        body.lead_source ??
        body.source ??
        body.utm_source ??
        'WhatsApp',
      campaignTag:
        body.kampanye ??
        body.utm_campaign ??
        body.campaignTag ??
        body.campaign ??
        '',
      externalRef: body.externalRef ?? body.external_ref ?? body.messageId,
      idempotencyKey:
        body.idempotency_key ??
        body.idempotencyKey ??
        req.header('x-idempotency-key') ??
        '',
      categoryId: body.categoryId ?? body.category_id ?? body.jasa ?? 'jasa_custom',
      jasa: body.jasa ?? body.service ?? body.categoryName ?? body.service_name,
      detail: body.detail ?? body.spec ?? body.spesifikasi,
      specId: body.specId ?? body.spec_id,
      conditionId: body.conditionId ?? body.condition_id,
      customServiceName:
        body.customServiceName ?? body.service_name ?? body.jasa,
      notes: body.catatan ?? body.notes ?? body.message ?? '',
      isTest: false,
    });

    if (!result.duplicate) {
      broadcastSync('webhook_lead_created', {
        orderId: result.order.id,
        invoiceNumber: result.order.invoiceNumber,
        trackingCode: result.order.trackingCode,
        customerName: result.order.customerName,
        categoryName: result.order.categoryName,
        leadSource: result.order.leadSource,
        isTest: false,
      });
      void processSheetsQueueTick(false);
    }

    res.status(result.duplicate ? 200 : 201).json({
      ok: true,
      duplicate: result.duplicate,
      trackingCode: result.order.trackingCode,
      invoiceNumber: result.order.invoiceNumber,
      totalPrice: result.order.totalPrice,
      status: result.order.status,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal memproses webhook lead.',
    });
  }
});

// =============================================================================
// 3. TECHNICIAN PORTAL NAMESPACE (/api/tech/*) — 1 token = 1 order, no financials
// =============================================================================
const techRouter = express.Router();
techRouter.use(requireTechAuth);

techRouter.get('/task', (req: TechAuthedRequest, res: Response) => {
  const verified = req.techAuth!;
  const task = getTechnicianTaskByToken(
    verified.orderId,
    verified.technicianId,
    verified.expiresAt
  );
  if (!task) {
    res.status(404).json({
      error: 'Tugas ini sudah tidak tersedia atau teknisi telah dialihkan oleh admin.',
    });
    return;
  }
  res.json({ ok: true, task });
});

techRouter.post('/task', (req: TechAuthedRequest, res: Response) => {
  if (
    !checkSlidingRateLimit(
      techTaskBuckets,
      getClientIp(req),
      TECH_WINDOW_MS,
      TECH_MAX_REQUESTS
    )
  ) {
    res.status(429).json({
      error: 'Terlalu banyak pembaruan dari perangkat Anda. Coba lagi sebentar.',
    });
    return;
  }
  const verified = req.techAuth!;
  try {
    const task = updateTechnicianTaskTx({
      orderId: verified.orderId,
      technicianId: verified.technicianId,
      status: req.body?.status as OrderStatus,
      fieldReportNotes: String(req.body?.fieldReportNotes ?? ''),
      beforePhotos: req.body?.beforePhotos,
      afterPhotos: req.body?.afterPhotos,
      expiresAt: verified.expiresAt,
    });
    broadcastSync('tech_task_updated');
    res.json({ ok: true, task });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menyimpan laporan lapangan.',
    });
  }
});

techRouter.get('/orders/:orderId', (req: TechAuthedRequest, res: Response) => {
  const verified = req.techAuth!;
  const requestedOrderId = String(req.params.orderId ?? '').trim();
  if (requestedOrderId !== verified.orderId) {
    res.status(403).json({
      error: 'Akses ditolak: token teknisi hanya berlaku untuk 1 order yang ditugaskan.',
    });
    return;
  }
  const task = getTechnicianTaskByToken(
    verified.orderId,
    verified.technicianId,
    verified.expiresAt
  );
  if (!task) {
    res.status(404).json({
      error: 'Tugas ini sudah tidak tersedia.',
    });
    return;
  }
  res.json({ ok: true, task });
});

function handleTechOrderUpdate(req: TechAuthedRequest, res: Response) {
  if (
    !checkSlidingRateLimit(
      techTaskBuckets,
      getClientIp(req),
      TECH_WINDOW_MS,
      TECH_MAX_REQUESTS
    )
  ) {
    res.status(429).json({
      error: 'Terlalu banyak pembaruan dari perangkat Anda. Coba lagi sebentar.',
    });
    return;
  }
  const verified = req.techAuth!;
  const requestedOrderId = String(req.params.orderId ?? '').trim();
  if (requestedOrderId !== verified.orderId) {
    res.status(403).json({
      error: 'Akses ditolak: token teknisi hanya berlaku untuk 1 order yang ditugaskan.',
    });
    return;
  }
  try {
    const task = updateTechnicianTaskTx({
      orderId: verified.orderId,
      technicianId: verified.technicianId,
      status: req.body?.status as OrderStatus,
      fieldReportNotes: String(req.body?.fieldReportNotes ?? ''),
      beforePhotos: req.body?.beforePhotos,
      afterPhotos: req.body?.afterPhotos,
      expiresAt: verified.expiresAt,
    });
    broadcastSync('tech_task_updated');
    void processSheetsQueueTick(false);
    res.json({ ok: true, task });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal memperbarui progres tugas.',
    });
  }
}

techRouter.patch('/orders/:orderId', handleTechOrderUpdate);
techRouter.post('/orders/:orderId', handleTechOrderUpdate);

techRouter.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint teknisi tidak ditemukan.' });
});

app.use('/api/tech', techRouter);

// =============================================================================
// 4. ADMIN API NAMESPACE (/api/admin/*) — Global session guard (default deny)
// =============================================================================
const adminRouter = express.Router();

// Pre-auth endpoints (only login, setup, status)
adminRouter.get('/auth/status', (req: Request, res: Response) => {
  try {
    const cookieToken = readCookieValue(req, ADMIN_SESSION_COOKIE);
    const status = getAuthStatusSummary(cookieToken);
    res.json({
      authenticated: status.authenticated,
      needsSetup: status.needsSetup,
    });
  } catch {
    res.status(500).json({ error: 'Gagal memeriksa status sesi.' });
  }
});

adminRouter.post('/auth/setup', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const lockRemaining = getLockoutRemainingMs(adminSetupLockouts, ip);
  if (lockRemaining > 0) {
    res.status(429).json({
      error: 'Terlalu banyak percobaan gagal. Silakan coba lagi setelah 15 menit.',
    });
    return;
  }
  try {
    const remember = req.body?.remember === true;
    const result = claimInitialAdminPasscode(
      String(req.body?.passcode ?? ''),
      remember
    );
    clearAuthLockout(adminSetupLockouts, ip);
    clearAuthLockout(adminLoginLockouts, ip);
    setAdminSessionCookie(req, res, result.token, result.isPersistent);
    res.status(201).json({ ok: true });
  } catch (err) {
    recordAuthFailure(adminSetupLockouts, ip);
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal mengatur passcode.',
    });
  }
});

adminRouter.post('/auth/login', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const lockRemaining = getLockoutRemainingMs(adminLoginLockouts, ip);
  if (lockRemaining > 0) {
    const mins = Math.max(1, Math.ceil(lockRemaining / 60000));
    res.status(429).json({
      error: `Akses diblokir sementara selama ${mins} menit karena terlalu banyak percobaan.`,
    });
    return;
  }
  try {
    const remember = req.body?.remember === true;
    const result = loginAdminWithPasscode(
      String(req.body?.passcode ?? ''),
      remember
    );
    clearAuthLockout(adminLoginLockouts, ip);
    setAdminSessionCookie(req, res, result.token, result.isPersistent);
    res.json({ ok: true });
  } catch {
    recordAuthFailure(adminLoginLockouts, ip);
    res.status(401).json({ error: 'Passcode salah' });
  }
});

// Global Admin Namespace Guard — ALL routes below require valid HttpOnly server session
adminRouter.use(requireAdminAuth);

adminRouter.post('/auth/logout', (req: Request, res: Response) => {
  try {
    const cookieToken = readCookieValue(req, ADMIN_SESSION_COOKIE);
    logoutAdminSession(cookieToken);
    clearAdminSessionCookie(req, res);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Gagal keluar sesi.' });
  }
});

adminRouter.post('/auth/change-password', (req: Request, res: Response) => {
  try {
    const remember = req.body?.remember === true;
    const result = changeAdminPasscode(
      String(req.body?.currentPasscode ?? ''),
      String(req.body?.newPasscode ?? ''),
      remember
    );
    setAdminSessionCookie(req, res, result.token, result.isPersistent);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal mengganti passcode.',
    });
  }
});

adminRouter.get('/events', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(
    `data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`
  );
  sseClients.add(res);

  const keepAlive = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

adminRouter.get('/bootstrap', (_req: Request, res: Response) => {
  try {
    res.json({
      orders: getAllOrders(),
      tariffs: getAllTariffs(),
      technicians: getAllTechnicians(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
      settings: getSystemSettings(),
      sheetsMirror: getSheetsMirrorStatus(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memuat database SQLite.',
    });
  }
});

adminRouter.get('/settings', (_req: Request, res: Response) => {
  try {
    res.json({ settings: getSystemSettings() });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal membaca pengaturan sistem.',
    });
  }
});

adminRouter.put('/settings', (req: Request, res: Response) => {
  try {
    const updated = updateSystemSettingsTx({
      publicBaseUrl: req.body?.publicBaseUrl,
      embedAllowedOrigins: req.body?.embedAllowedOrigins,
    });
    broadcastSync('settings_updated');
    res.json({
      ok: true,
      settings: updated,
      auditEvents: getAuditEvents(50),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan sistem.',
    });
  }
});

adminRouter.get('/orders', (_req: Request, res: Response) => {
  try {
    res.json({ orders: getAllOrders() });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memuat daftar order.',
    });
  }
});

adminRouter.post('/orders', (req: Request, res: Response) => {
  try {
    const saved = upsertOrderTx(req.body);
    broadcastSync('order_upsert');
    void processSheetsQueueTick(false);
    res.json({
      order: saved,
      tariffs: getAllTariffs(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menyimpan order.',
    });
  }
});

adminRouter.patch('/orders/:id/status', (req: Request, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '');
    const status = req.body?.status as OrderStatus;
    updateOrderStatusTx(orderId, status);
    broadcastSync('order_status');
    void processSheetsQueueTick(false);
    res.json({
      ok: true,
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal mengubah status order.',
    });
  }
});

adminRouter.patch('/orders/:id/payment', (req: Request, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '');
    const paymentStatus = req.body?.paymentStatus as PaymentStatus;
    const paymentMethod = req.body?.paymentMethod as PaymentMethod;
    const paidAmount = req.body?.paidAmount as number | undefined;
    const payment = updateOrderPaymentTx(
      orderId,
      paymentStatus,
      paymentMethod,
      paidAmount
    );
    broadcastSync('order_payment');
    void processSheetsQueueTick(false);
    res.json({
      ok: true,
      payment,
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal memperbarui pembayaran order.',
    });
  }
});

adminRouter.post('/orders/:id/rotate-tech-token', (req: Request, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '').trim();
    const newToken = rotateTechTokenForOrder(orderId);
    if (!newToken) {
      res.status(400).json({
        error: 'Order tidak memiliki teknisi yang ditugaskan.',
      });
      return;
    }
    broadcastSync('tech_token_rotated');
    res.json({ ok: true, techPortalToken: newToken });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal memperbarui tautan teknisi.',
    });
  }
});

adminRouter.post('/orders/:id/revoke-tech-token', (req: Request, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '').trim();
    revokeTechTokensForOrder(orderId);
    broadcastSync('tech_token_revoked');
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal mencabut tautan teknisi.',
    });
  }
});

adminRouter.delete('/orders/test-orders', (_req: Request, res: Response) => {
  try {
    const deletedCount = deleteTestOrdersTx();
    broadcastSync('test_orders_cleared');
    res.json({
      ok: true,
      deletedCount,
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal membersihkan order uji.',
    });
  }
});

adminRouter.delete('/orders/:id', (req: Request, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '');
    deleteOrderTx(orderId);
    broadcastSync('order_delete');
    void processSheetsQueueTick(false);
    res.json({
      ok: true,
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menghapus order.',
    });
  }
});

adminRouter.get('/technicians', (_req: Request, res: Response) => {
  try {
    res.json({ technicians: getAllTechnicians() });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memuat teknisi.',
    });
  }
});

adminRouter.post('/technicians', (req: Request, res: Response) => {
  try {
    const technician = upsertTechnicianTx(req.body);
    broadcastSync('technician_upsert');
    res.json({
      technician,
      technicians: getAllTechnicians(),
      orders: getAllOrders(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menyimpan data teknisi.',
    });
  }
});

adminRouter.patch('/technicians/:id/toggle', (req: Request, res: Response) => {
  try {
    const techId = String(req.params.id ?? '');
    const isActive = Boolean(req.body?.isActive);
    toggleTechnicianActiveTx(techId, isActive);
    broadcastSync('technician_toggle');
    res.json({
      ok: true,
      technicians: getAllTechnicians(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal mengubah status teknisi.',
    });
  }
});

adminRouter.delete('/technicians/:id', (req: Request, res: Response) => {
  try {
    const techId = String(req.params.id ?? '');
    deleteTechnicianTx(techId);
    broadcastSync('technician_delete');
    res.json({
      ok: true,
      technicians: getAllTechnicians(),
      orders: getAllOrders(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menghapus mitra teknisi.',
    });
  }
});

adminRouter.post('/tariffs', (req: Request, res: Response) => {
  try {
    const created = createCategoryTariffTx(req.body ?? {});
    broadcastSync('tariff_create');
    res.status(201).json({
      ok: true,
      category: created,
      tariffs: getAllTariffs(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menambah kategori jasa baru.',
    });
  }
});

adminRouter.put('/tariffs/:id', (req: Request, res: Response) => {
  try {
    const payload = {
      ...req.body,
      id: String(req.params.id ?? ''),
    } as ServiceTariffCategory;
    updateCategoryTariffTx(payload);
    broadcastSync('tariff_update');
    res.json({
      ok: true,
      tariffs: getAllTariffs(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal memperbarui master tarif.',
    });
  }
});

adminRouter.patch('/tariffs/:id/archive', (req: Request, res: Response) => {
  try {
    const categoryId = String(req.params.id ?? '');
    const isActive = Boolean(req.body?.isActive);
    const deleteIfUnused = Boolean(req.body?.deleteIfUnused);
    const result = archiveCategoryTariffTx(categoryId, isActive, deleteIfUnused);
    broadcastSync('tariff_archive');
    res.json({
      ok: true,
      ...result,
      tariffs: getAllTariffs(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal mengubah status layanan.',
    });
  }
});

adminRouter.post('/tariffs/reset', (_req: Request, res: Response) => {
  try {
    resetTariffsToDefaultTx();
    broadcastSync('tariff_reset');
    res.json({
      tariffs: getAllTariffs(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal mereset master tarif.',
    });
  }
});

adminRouter.get('/integrations/status', (_req: Request, res: Response) => {
  const settings = getSystemSettings();
  res.json({
    webhookSecretConfigured: Boolean(process.env.KSB_WEBHOOK_SECRET?.trim()),
    publicBaseUrl: settings.publicBaseUrl,
    embedAllowedOrigins: settings.embedAllowedOrigins,
    allowedEmbedOriginsList: normalizeEmbedOriginsList(settings.embedAllowedOrigins),
    publicBookingEndpoint: '/api/public/orders',
    publicTrackEndpoint: '/api/public/track',
    webhookEndpoint: '/api/webhooks/leads',
    sheetsMirror: getSheetsMirrorStatus(),
  });
});

adminRouter.post('/integrations/test-webhook', (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const result = createWebhookOrderTx({
      customerName: body.customerName || 'Simulasi Lead Otomatis',
      customerPhone: body.customerPhone || '081234567890',
      address: body.address || 'Jl. Kemang Timur No. 88',
      area: body.area || 'Jakarta Selatan',
      date: body.date,
      time: body.time || '10:00',
      leadSource: body.leadSource || 'TikTok',
      campaignTag: body.campaignTag || 'simulasi_webhook_hub',
      externalRef: `sim-${Date.now()}`,
      categoryId: body.categoryId || 'cuci_toren',
      specId: body.specId,
      conditionId: body.conditionId,
      notes: body.notes || 'Order uji coba otomatis dari Konsol Webhook API.',
      isTest: true,
    });
    broadcastSync('webhook_test_created', {
      orderId: result.order.id,
      invoiceNumber: result.order.invoiceNumber,
      trackingCode: result.order.trackingCode,
      customerName: result.order.customerName,
      categoryName: result.order.categoryName,
      leadSource: result.order.leadSource,
      isTest: true,
    });
    res.status(201).json({
      ok: true,
      order: result.order,
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Simulasi webhook gagal.',
    });
  }
});

adminRouter.get('/sheets-mirror/status', (_req: Request, res: Response) => {
  try {
    res.json({ status: getSheetsMirrorStatus() });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal membaca status Google Sheets Mirror.',
    });
  }
});

adminRouter.post('/sheets-mirror/resync', async (_req: Request, res: Response) => {
  try {
    const status = await processSheetsQueueTick(true);
    res.json({ ok: true, status });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal menjalankan sinkronisasi ulang Google Sheets.',
    });
  }
});

adminRouter.get('/backups', (_req: Request, res: Response) => {
  try {
    res.json({
      dataDir: getDataDir(),
      backups: listDailyBackups(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal membaca daftar cadangan.',
    });
  }
});

adminRouter.get('/backup/export', (_req: Request, res: Response) => {
  try {
    const payload = buildBackupPayload();
    const todayISO = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="kita-siap-bantu-backup-${todayISO}.json"`
    );
    res.send(JSON.stringify(payload, null, 2));
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal mengekspor cadangan.',
    });
  }
});

adminRouter.post('/backup/run', (_req: Request, res: Response) => {
  try {
    const backup = runDailyBackupIfNeeded(true);
    res.json({
      ok: true,
      backup,
      backups: listDailyBackups(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal membuat cadangan server.',
    });
  }
});

adminRouter.post('/backup/import', (req: Request, res: Response) => {
  try {
    const { orders, tariffs, technicians } = req.body ?? {};
    const result = importBackupTx(orders, tariffs, technicians);
    broadcastSync('backup_import');
    void processSheetsQueueTick(false);
    res.json({
      ...result,
      orders: getAllOrders(),
      tariffs: getAllTariffs(),
      technicians: getAllTechnicians(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal mengimpor backup JSON.',
    });
  }
});

adminRouter.post('/reset-sample', (_req: Request, res: Response) => {
  try {
    resetSampleDataTx();
    broadcastSync('reset_sample');
    res.json({
      orders: getAllOrders(),
      tariffs: getAllTariffs(),
      technicians: getAllTechnicians(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal mereset data awal.',
    });
  }
});

adminRouter.get('/adis/report', (_req: Request, res: Response) => {
  try {
    res.json({
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal menjalankan audit ADIS.',
    });
  }
});

adminRouter.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint admin tidak ditemukan.' });
});

app.use('/api/admin', adminRouter);

// Default-deny for any unknown /api/* namespace
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

// =============================================================================
// 5. ENTRYPOINT ROUTING (Strict Bundle Isolation: Public vs Tech vs Admin)
// =============================================================================
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    const serveDevHtml =
      (htmlFileName: string) =>
      async (req: Request, res: Response, next: NextFunction) => {
        try {
          const rawPath = path.resolve(process.cwd(), htmlFileName);
          const rawHtml = fs.readFileSync(rawPath, 'utf8');
          const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
          res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
        } catch (err) {
          vite.ssrFixStacktrace?.(err as Error);
          next(err);
        }
      };

    app.get(['/', '/admin', '/admin/*'], serveDevHtml('admin.html'));
    app.get(['/layanan', '/bio', '/pesan', '/lacak'], serveDevHtml('index.html'));
    app.get('/t/:token', serveDevHtml('tech.html'));
    app.use((_req: Request, res: Response) => {
      res.status(404).send('Halaman tidak ditemukan.');
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));

    app.get(['/', '/admin', '/admin/*'], (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'admin.html'));
    });
    app.get(['/layanan', '/bio', '/pesan', '/lacak'], (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
    app.get('/t/:token', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'tech.html'));
    });
    app.use((_req: Request, res: Response) => {
      res.status(404).send('Halaman tidak ditemukan.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KITA SIAP BANTU server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
