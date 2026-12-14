import crypto from 'node:crypto';
import type { OrderStatus } from '../src/types.ts';
import { getDb } from './db/database.ts';
import { hasTable } from './db/phase3LedgerAndInvoice.ts';
import { logEvent } from './security/logger.ts';
import {
  ALL_RBAC_ROLES,
  assertAuthorized,
  assertRoleAssignmentAllowed,
  RbacAuthorizationError,
  type RbacActorContext,
  type RbacRole,
} from './security/rbacPolicy.ts';
import { assertProductionSecurityConfig } from './security/startupConfig.ts';
import { sanitizeEvidenceObject, sanitizeTelemetryString } from './sentinel/sanitizer.ts';

const SETTING_ADMIN_HASH = 'admin_passcode_hash';
const SETTING_BOOTSTRAP_CLAIMED = 'admin_bootstrap_used_at';

const PERSISTENT_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const BROWSER_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours server cap for browser-session cookie
const TECH_COMPLETED_EXPIRY_MS = 48 * 60 * 60 * 1000; // 48 hours after Selesai / Dibatalkan

let ephemeralDevCipherKey: Buffer | null = null;
let cachedEnvPasscodeRecord: {
  sourceDigest: string;
  salt: string;
  derivedHex: string;
} | null = null;

export function resetAuthRuntimeCacheForTest(): void {
  ephemeralDevCipherKey = null;
  cachedEnvPasscodeRecord = null;
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const bufB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function getSetting(key: string): string | null {
  const db = getDb();
  const row = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

function setSetting(key: string, value: string, nowISO = new Date().toISOString()) {
  const db = getDb();
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, value, nowISO);
}

function getTechCipherKey(): Buffer {
  const envSecret = process.env.KSB_SESSION_SECRET?.trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (envSecret && envSecret.length >= 32) {
    return crypto.createHash('sha256').update(envSecret, 'utf8').digest();
  }

  if (isProd) {
    throw new Error(
      'Konfigurasi produksi tidak aman: KSB_SESSION_SECRET minimal 32 karakter wajib diisi.'
    );
  }

  // Non-production fallback: keep ephemeral master key strictly in process memory (never stored in SQLite)
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret, 'utf8').digest();
  }
  if (!ephemeralDevCipherKey) {
    ephemeralDevCipherKey = crypto.randomBytes(32);
  }
  return ephemeralDevCipherKey;
}

function encryptToken(plainToken: string): string {
  const key = getTechCipherKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plainToken, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptToken(packed: string): string | null {
  try {
    const parts = packed.split(':');
    if (parts.length !== 3) return null;
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const enc = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getTechCipherKey(), iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
    return plain || null;
  } catch {
    return null;
  }
}

function hashPasscode(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasscodeHash(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedBuf = crypto.scryptSync(plain, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function verifyEnvPasscode(plain: string, envPasscode: string): boolean {
  const sourceDigest = sha256Hex(envPasscode);
  if (!cachedEnvPasscodeRecord || cachedEnvPasscodeRecord.sourceDigest !== sourceDigest) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derivedHex = crypto.scryptSync(envPasscode, salt, 64).toString('hex');
    cachedEnvPasscodeRecord = { sourceDigest, salt, derivedHex };
  }
  const derivedBuf = crypto.scryptSync(plain, cachedEnvPasscodeRecord.salt, 64);
  const expectedBuf = Buffer.from(cachedEnvPasscodeRecord.derivedHex, 'hex');
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

export function isEnvPasscodeActive(): boolean {
  return Boolean(process.env.KSB_ADMIN_PASSCODE?.trim());
}

export function hasStoredAdminHash(): boolean {
  return Boolean(getSetting(SETTING_ADMIN_HASH));
}

export function isAdminSetupNeeded(): boolean {
  if (isEnvPasscodeActive()) return false;
  return !hasStoredAdminHash();
}

export function requiresBootstrapTokenForSetup(
  isProd = process.env.NODE_ENV === 'production'
): boolean {
  return (
    isProd ||
    process.env.KSB_REQUIRE_BOOTSTRAP_TOKEN === 'true' ||
    Boolean(process.env.KSB_ADMIN_BOOTSTRAP_TOKEN?.trim())
  );
}

export function validateAdminProductionStartup(
  isProd = process.env.NODE_ENV === 'production'
): void {
  assertProductionSecurityConfig({
    isProd,
    sessionSecret: process.env.KSB_SESSION_SECRET,
    envAdminPasscode: process.env.KSB_ADMIN_PASSCODE,
    hasStoredAdminHash: hasStoredAdminHash(),
    bootstrapToken: process.env.KSB_ADMIN_BOOTSTRAP_TOKEN,
    backupEncryptionKey: process.env.KSB_BACKUP_ENCRYPTION_KEY,
    webhookSecret: process.env.KSB_WEBHOOK_SECRET,
  });
}

export function isRbacOperatorSchemaAvailable(): boolean {
  return hasTable(getDb(), 'operator_users');
}

function issueServerAdminSession(
  remember: boolean,
  operator?: { id: string; role: RbacRole; sessionVersion: number }
): {
  token: string;
  isPersistent: boolean;
  expiresAt: string;
} {
  const db = getDb();
  const nowMs = Date.now();
  const nowISO = new Date(nowMs).toISOString();
  const ttlMs = remember ? PERSISTENT_SESSION_TTL_MS : BROWSER_SESSION_TTL_MS;
  const expiresAt = new Date(nowMs + ttlMs).toISOString();
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = sha256Hex(token);

  db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(nowISO);

  if (operator && isRbacOperatorSchemaAvailable()) {
    db.prepare(
      `INSERT INTO admin_sessions (
        token_hash, is_persistent, expires_at, created_at,
        operator_user_id, role_snapshot, session_version
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      tokenHash,
      remember ? 1 : 0,
      expiresAt,
      nowISO,
      operator.id,
      operator.role,
      operator.sessionVersion
    );
  } else {
    db.prepare(
      `INSERT INTO admin_sessions (token_hash, is_persistent, expires_at, created_at)
       VALUES (?, ?, ?, ?)`
    ).run(tokenHash, remember ? 1 : 0, expiresAt, nowISO);
  }

  return { token, isPersistent: remember, expiresAt };
}

export function resolveAuthenticatedAdminActor(
  rawToken: string | undefined
): RbacActorContext | null {
  const clean = String(rawToken ?? '').trim();
  if (!clean) return null;
  const db = getDb();
  const nowISO = new Date().toISOString();
  const tokenHash = sha256Hex(clean);
  const hasRbacCols = isRbacOperatorSchemaAvailable();

  if (hasRbacCols) {
    const row = db
      .prepare(
        `SELECT token_hash, expires_at, operator_user_id, role_snapshot, session_version
         FROM admin_sessions
         WHERE token_hash = ?`
      )
      .get(tokenHash) as
      | {
          token_hash: string;
          expires_at: string;
          operator_user_id: string | null;
          role_snapshot: string | null;
          session_version: number | null;
        }
      | undefined;

    if (!row) return null;
    if (row.expires_at <= nowISO) {
      db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }

    if (row.operator_user_id) {
      const op = db
        .prepare(
          `SELECT id, username, display_name, role, is_active, session_version
           FROM operator_users
           WHERE id = ?`
        )
        .get(row.operator_user_id) as
        | {
            id: string;
            username: string;
            display_name: string;
            role: RbacRole;
            is_active: number;
            session_version: number;
          }
        | undefined;

      if (!op || op.is_active !== 1 || Number(row.session_version) !== Number(op.session_version)) {
        db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
        return null;
      }

      return {
        userId: op.id,
        username: op.username,
        role: op.role,
        isActive: true,
        tokenSessionVersion: Number(row.session_version),
        currentSessionVersion: Number(op.session_version),
      };
    }

    // Legacy single-passcode owner session
    if (isAdminSetupNeeded()) return null;
    return {
      userId: 'legacy-owner',
      username: 'owner',
      role: 'owner',
      isActive: true,
      tokenSessionVersion: 1,
      currentSessionVersion: 1,
    };
  }

  if (isAdminSetupNeeded()) return null;
  const row = db
    .prepare(`SELECT token_hash, expires_at FROM admin_sessions WHERE token_hash = ?`)
    .get(tokenHash) as { token_hash: string; expires_at: string } | undefined;

  if (!row) return null;
  if (row.expires_at <= nowISO) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return {
    userId: 'legacy-owner',
    username: 'owner',
    role: 'owner',
    isActive: true,
    tokenSessionVersion: 1,
    currentSessionVersion: 1,
  };
}

export function verifyAdminSessionToken(rawToken: string | undefined): boolean {
  return Boolean(resolveAuthenticatedAdminActor(rawToken));
}

export function getAuthStatusSummary(
  cookieToken?: string,
  isProd = process.env.NODE_ENV === 'production'
): {
  authenticated: boolean;
  needsSetup: boolean;
  requiresBootstrapToken: boolean;
  rbacEnabled: boolean;
  currentOperator: {
    userId: string;
    username: string;
    role: RbacRole;
  } | null;
} {
  const actor = resolveAuthenticatedAdminActor(cookieToken);
  const rbacEnabled = isRbacOperatorSchemaAvailable();
  const hasAnyOperator =
    rbacEnabled &&
    ((
      getDb()
        .prepare('SELECT COUNT(*) AS cnt FROM operator_users WHERE is_active = 1')
        .get() as { cnt: number }
    ).cnt > 0);
  const needsSetup = isAdminSetupNeeded() && !hasAnyOperator;
  const authenticated = Boolean(actor);
  return {
    authenticated,
    needsSetup,
    requiresBootstrapToken: needsSetup ? requiresBootstrapTokenForSetup(isProd) : false,
    rbacEnabled,
    currentOperator: actor
      ? {
          userId: actor.userId,
          username: actor.username,
          role: actor.role,
        }
      : null,
  };
}

export class AdminBootstrapAuthError extends Error {
  readonly statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function claimInitialAdminPasscode(
  passcode: string,
  remember = true,
  options?: { bootstrapToken?: string; isProd?: boolean }
): {
  token: string;
  isPersistent: boolean;
} {
  const isProd = options?.isProd ?? process.env.NODE_ENV === 'production';
  if (isEnvPasscodeActive()) {
    throw new AdminBootstrapAuthError(
      'Passcode admin sudah dikonfigurasi di server.',
      409
    );
  }

  const requireToken = requiresBootstrapTokenForSetup(isProd);
  if (requireToken) {
    const expectedBootstrap = process.env.KSB_ADMIN_BOOTSTRAP_TOKEN?.trim() ?? '';
    if (expectedBootstrap.length < 16) {
      throw new AdminBootstrapAuthError(
        'Bootstrap admin tidak diizinkan: KSB_ADMIN_BOOTSTRAP_TOKEN belum dikonfigurasi.',
        403
      );
    }
    const providedBootstrap = String(options?.bootstrapToken ?? '').trim();
    if (!providedBootstrap || !constantTimeStringEqual(providedBootstrap, expectedBootstrap)) {
      throw new AdminBootstrapAuthError(
        'Token bootstrap server tidak valid atau tidak disertakan.',
        403
      );
    }
  }

  const trimmed = String(passcode ?? '').trim();
  if (trimmed.length < 8 || trimmed.length > 128) {
    throw new AdminBootstrapAuthError('Passcode minimal 8 karakter.', 400);
  }

  const db = getDb();
  const nowISO = new Date().toISOString();
  const hashed = hashPasscode(trimmed);

  db.exec('BEGIN IMMEDIATE');
  try {
    const existingHash = db
      .prepare('SELECT value FROM app_settings WHERE key = ?')
      .get(SETTING_ADMIN_HASH) as { value: string } | undefined;
    const alreadyClaimed = db
      .prepare('SELECT value FROM app_settings WHERE key = ?')
      .get(SETTING_BOOTSTRAP_CLAIMED) as { value: string } | undefined;

    if (existingHash || alreadyClaimed) {
      throw new AdminBootstrapAuthError('Passcode admin sudah dibuat sebelumnya.', 409);
    }

    setSetting(SETTING_ADMIN_HASH, hashed, nowISO);
    setSetting(SETTING_BOOTSTRAP_CLAIMED, nowISO, nowISO);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'admin_auth', 'CLAIM_ADMIN_PASSCODE', 'admin', ?, ?)`
    ).run(
      nowISO,
      'Passcode administrator pertama kali berhasil dibuat.',
      JSON.stringify({ setupAt: nowISO, usedBootstrapToken: requireToken })
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const sess = issueServerAdminSession(remember);
  return {
    token: sess.token,
    isPersistent: sess.isPersistent,
  };
}

export function loginAdminWithPasscode(
  passcode: string,
  remember = true
): {
  token: string;
  isPersistent: boolean;
} {
  if (isAdminSetupNeeded()) {
    throw new Error('Passcode salah');
  }
  const trimmed = String(passcode ?? '').trim();
  if (!trimmed) {
    throw new Error('Passcode salah');
  }

  const envPass = process.env.KSB_ADMIN_PASSCODE?.trim();
  let valid = false;

  if (envPass) {
    valid = verifyEnvPasscode(trimmed, envPass);
  } else {
    const storedHash = getSetting(SETTING_ADMIN_HASH);
    valid = storedHash ? verifyPasscodeHash(trimmed, storedHash) : false;
  }

  if (!valid) {
    throw new Error('Passcode salah');
  }

  const db = getDb();
  const nowISO = new Date().toISOString();
  db.prepare(
    `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
     VALUES (?, 'system', 'admin_auth', 'ADMIN_LOGIN', 'admin', ?, ?)`
  ).run(
    nowISO,
    'Admin berhasil masuk ke dashboard CRM.',
    JSON.stringify({ loginAt: nowISO })
  );

  const sess = issueServerAdminSession(remember);
  return {
    token: sess.token,
    isPersistent: sess.isPersistent,
  };
}

export function changeAdminPasscode(
  currentPasscode: string,
  newPasscode: string,
  remember = true
): { token: string; isPersistent: boolean } {
  if (isEnvPasscodeActive()) {
    throw new Error(
      'Passcode dikelola di server environment. Hubungi pemilik sistem untuk mengubahnya.'
    );
  }
  const storedHash = getSetting(SETTING_ADMIN_HASH);
  if (!storedHash) {
    throw new Error('Passcode admin belum diatur.');
  }
  const currentTrimmed = String(currentPasscode ?? '').trim();
  if (!currentTrimmed || !verifyPasscodeHash(currentTrimmed, storedHash)) {
    throw new Error('Passcode saat ini tidak cocok.');
  }
  const next = String(newPasscode ?? '').trim();
  if (next.length < 8 || next.length > 128) {
    throw new Error('Passcode baru minimal 8 karakter.');
  }
  if (next === currentTrimmed) {
    throw new Error('Passcode baru harus berbeda dari passcode saat ini.');
  }

  const db = getDb();
  const nowISO = new Date().toISOString();
  const nextHash = hashPasscode(next);

  db.exec('BEGIN IMMEDIATE');
  try {
    setSetting(SETTING_ADMIN_HASH, nextHash, nowISO);
    db.exec('DELETE FROM admin_sessions');
    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'admin_auth', 'CHANGE_ADMIN_PASSCODE', 'admin', ?, ?)`
    ).run(
      nowISO,
      'Passcode administrator diperbarui dan seluruh sesi sebelumnya dicabut.',
      JSON.stringify({ changedAt: nowISO })
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const sess = issueServerAdminSession(remember);
  return { token: sess.token, isPersistent: sess.isPersistent };
}

export function logoutAdminSession(rawToken?: string) {
  const db = getDb();
  const nowISO = new Date().toISOString();
  if (rawToken && rawToken.trim()) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(
      sha256Hex(rawToken.trim())
    );
  } else {
    db.exec('DELETE FROM admin_sessions');
  }
  db.prepare(
    `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
     VALUES (?, 'system', 'admin_auth', 'ADMIN_LOGOUT', 'admin', ?, ?)`
  ).run(nowISO, 'Sesi admin keluar (kunci sesi).', JSON.stringify({ logoutAt: nowISO }));
}

// =============================================================================
// Technician Per-Order Access Tokens (32-byte random, SHA-256 hashed in SQLite)
// =============================================================================

export function getActiveTechTokensMap(): Map<string, string> {
  const db = getDb();
  const nowISO = new Date().toISOString();
  const rows = db
    .prepare(
      `SELECT tt.order_id, tt.technician_id, tt.token_enc
       FROM technician_tokens tt
       INNER JOIN service_orders so ON so.id = tt.order_id
       WHERE tt.revoked_at IS NULL
         AND so.technician_id IS NOT NULL
         AND tt.technician_id = so.technician_id
         AND (tt.expires_at IS NULL OR tt.expires_at > ?)
       ORDER BY tt.created_at DESC`
    )
    .all(nowISO) as {
    order_id: string;
    technician_id: string;
    token_enc: string;
  }[];

  const out = new Map<string, string>();
  for (const row of rows) {
    if (out.has(row.order_id)) continue;
    const plain = decryptToken(row.token_enc);
    if (plain) {
      out.set(row.order_id, plain);
    }
  }
  return out;
}

export function ensureTechTokenForOrder(orderId: string, technicianId: string): string {
  const db = getDb();
  const nowISO = new Date().toISOString();

  const existing = db
    .prepare(
      `SELECT id, token_enc
       FROM technician_tokens
       WHERE order_id = ? AND technician_id = ?
         AND revoked_at IS NULL
         AND (expires_at IS NULL OR expires_at > ?)
       ORDER BY created_at DESC
       LIMIT 1`
    )
    .get(orderId, technicianId, nowISO) as
    | { id: string; token_enc: string }
    | undefined;

  if (existing) {
    const decrypted = decryptToken(existing.token_enc);
    if (decrypted) return decrypted;
  }

  // Revoke stale tokens for this order before issuing a fresh 32-byte token
  db.prepare(
    'UPDATE technician_tokens SET revoked_at = ? WHERE order_id = ? AND revoked_at IS NULL'
  ).run(nowISO, orderId);

  const ord = db
    .prepare('SELECT status, status_changed_at FROM service_orders WHERE id = ?')
    .get(orderId) as { status: OrderStatus; status_changed_at: string | null } | undefined;

  let expiresAt: string | null = null;
  if (ord && (ord.status === 'Selesai' || ord.status === 'Dibatalkan')) {
    const baseMs = ord.status_changed_at ? Date.parse(ord.status_changed_at) : Date.now();
    const validBase = Number.isFinite(baseMs) ? baseMs : Date.now();
    expiresAt = new Date(validBase + TECH_COMPLETED_EXPIRY_MS).toISOString();
  }

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = sha256Hex(rawToken);
  const tokenEnc = encryptToken(rawToken);
  const id = `ttok-${crypto.randomUUID()}`;

  db.prepare(
    `INSERT INTO technician_tokens (
      id, order_id, technician_id, token_hash, token_enc, expires_at, revoked_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`
  ).run(id, orderId, technicianId, tokenHash, tokenEnc, expiresAt, nowISO);

  return rawToken;
}

export function revokeTechTokensForOrder(orderId: string) {
  const db = getDb();
  const nowISO = new Date().toISOString();
  const result = db
    .prepare(
      'UPDATE technician_tokens SET revoked_at = ? WHERE order_id = ? AND revoked_at IS NULL'
    )
    .run(nowISO, orderId);
  if (Number(result.changes ?? 0) > 0) {
    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'order', ?, 'REVOKE_TECH_TOKEN', 'admin', ?, ?)`
    ).run(
      nowISO,
      orderId,
      `Token akses teknisi untuk order ${orderId} dicabut.`,
      JSON.stringify({ orderId, revokedCount: Number(result.changes ?? 0) })
    );
  }
}

export function rotateTechTokenForOrder(orderId: string): string | null {
  const db = getDb();
  const nowISO = new Date().toISOString();
  const ord = db
    .prepare('SELECT technician_id FROM service_orders WHERE id = ?')
    .get(orderId) as { technician_id: string | null } | undefined;

  db.prepare(
    'UPDATE technician_tokens SET revoked_at = ? WHERE order_id = ? AND revoked_at IS NULL'
  ).run(nowISO, orderId);

  if (!ord?.technician_id) return null;
  const freshToken = ensureTechTokenForOrder(orderId, ord.technician_id);
  db.prepare(
    `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
     VALUES (?, 'order', ?, 'ROTATE_TECH_TOKEN', 'admin', ?, ?)`
  ).run(
    nowISO,
    orderId,
    `Token akses teknisi untuk order ${orderId} dirotasi ulang.`,
    JSON.stringify({ orderId, technicianId: ord.technician_id })
  );
  return freshToken;
}

export function syncTechTokenExpiryForOrderStatus(
  orderId: string,
  status: OrderStatus,
  nowISO = new Date().toISOString()
) {
  const db = getDb();
  if (status === 'Selesai' || status === 'Dibatalkan') {
    const exp = new Date(Date.now() + TECH_COMPLETED_EXPIRY_MS).toISOString();
    db.prepare(
      `UPDATE technician_tokens
       SET expires_at = ?
       WHERE order_id = ? AND revoked_at IS NULL AND expires_at IS NULL`
    ).run(exp, orderId);
  } else {
    db.prepare(
      `UPDATE technician_tokens
       SET expires_at = NULL
       WHERE order_id = ? AND revoked_at IS NULL`
    ).run(orderId);
  }
}

export function verifyTechAccessToken(
  rawToken: string | undefined
): { orderId: string; technicianId: string; expiresAt: string | null } | null {
  const clean = String(rawToken ?? '').trim();
  if (!clean) return null;
  const db = getDb();
  const nowISO = new Date().toISOString();
  const tokenHash = sha256Hex(clean);

  const row = db
    .prepare(
      `SELECT tt.order_id, tt.technician_id, tt.expires_at, tt.revoked_at,
              so.technician_id AS current_tech_id, t.is_active AS tech_active
       FROM technician_tokens tt
       INNER JOIN service_orders so ON so.id = tt.order_id
       INNER JOIN technicians t ON t.id = tt.technician_id
       WHERE tt.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        order_id: string;
        technician_id: string;
        expires_at: string | null;
        revoked_at: string | null;
        current_tech_id: string | null;
        tech_active: number;
      }
    | undefined;

  if (!row) return null;
  if (row.revoked_at) return null;
  if (row.expires_at && row.expires_at <= nowISO) return null;
  if (row.current_tech_id !== row.technician_id) return null;
  if (row.tech_active === 0) return null;

  return {
    orderId: row.order_id,
    technicianId: row.technician_id,
    expiresAt: row.expires_at,
  };
}

// =============================================================================
// Phase 4: Multi-Operator RBAC Login, Provisioning, Role & Session Control
// =============================================================================

export interface OperatorUserPublicRecord {
  id: string;
  username: string;
  displayName: string;
  role: RbacRole;
  isActive: boolean;
  sessionVersion: number;
  createdAt: string;
  updatedAt: string;
}

export function recordRbacSecurityAuditEvent(params: {
  actorUsername: string;
  action:
    | 'RBAC_USER_CREATED'
    | 'RBAC_ROLE_CHANGED'
    | 'RBAC_USER_STATUS_CHANGED'
    | 'RBAC_USER_REVOKED'
    | 'RBAC_ACCESS_DENIED'
    | 'RBAC_OPERATOR_LOGIN';
  targetId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}) {
  const safeActor = sanitizeTelemetryString(params.actorUsername, 120);
  const safeTargetId = sanitizeTelemetryString(params.targetId, 120);
  const safeSummary = sanitizeTelemetryString(params.summary, 600);
  const safeMetadata = sanitizeEvidenceObject(params.metadata ?? {});

  logEvent(
    params.action === 'RBAC_ACCESS_DENIED' ? 'warn' : 'info',
    'security_audit_event',
    {
      action: params.action,
      actor: safeActor,
      targetId: safeTargetId,
      summary: safeSummary,
      metadata: safeMetadata,
    },
    { channel: 'security' }
  );

  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', ?, ?, ?, ?, ?)`
    ).run(
      new Date().toISOString(),
      safeTargetId,
      params.action,
      safeActor,
      safeSummary,
      JSON.stringify(safeMetadata)
    );
  } catch {
    // audit logging should not crash fail-closed auth handlers if DB is closing
  }
}

export function loginOperatorWithCredentials(
  username: string,
  password: string,
  remember = true
): {
  token: string;
  isPersistent: boolean;
  operator: OperatorUserPublicRecord;
} {
  if (!isRbacOperatorSchemaAvailable()) {
    throw new AdminBootstrapAuthError(
      'Skema multi-operator RBAC belum diaktifkan pada database ini.',
      400
    );
  }
  const cleanUser = String(username ?? '').trim().toLowerCase();
  const cleanPass = String(password ?? '').trim();
  if (!cleanUser || !cleanPass) {
    throw new AdminBootstrapAuthError('Username dan password wajib diisi.', 401);
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, username, display_name, role, password_hash, is_active, session_version, created_at, updated_at
       FROM operator_users
       WHERE lower(username) = ?`
    )
    .get(cleanUser) as
    | {
        id: string;
        username: string;
        display_name: string;
        role: RbacRole;
        password_hash: string;
        is_active: number;
        session_version: number;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!row || !verifyPasscodeHash(cleanPass, row.password_hash)) {
    throw new AdminBootstrapAuthError('Username atau password salah.', 401);
  }
  if (row.is_active !== 1) {
    throw new AdminBootstrapAuthError('Akun operator dinonaktifkan oleh administrator.', 401);
  }
  if (row.role === 'technician') {
    throw new AdminBootstrapAuthError(
      'Akun teknisi hanya dapat mengakses Portal Teknisi melalui tautan tugas khusus.',
      403
    );
  }

  const sess = issueServerAdminSession(remember, {
    id: row.id,
    role: row.role,
    sessionVersion: row.session_version,
  });

  recordRbacSecurityAuditEvent({
    actorUsername: row.username,
    action: 'RBAC_OPERATOR_LOGIN',
    targetId: row.id,
    summary: `Operator ${row.username} (${row.role}) masuk ke sistem admin.`,
    metadata: { role: row.role, sessionVersion: row.session_version },
  });

  return {
    token: sess.token,
    isPersistent: sess.isPersistent,
    operator: {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      role: row.role,
      isActive: row.is_active === 1,
      sessionVersion: row.session_version,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
  };
}

export function listOperatorUsers(
  actingActor: RbacActorContext | null | undefined
): OperatorUserPublicRecord[] {
  assertAuthorized(actingActor, 'users.manage_roles');
  if (!isRbacOperatorSchemaAvailable()) {
    return [];
  }
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, username, display_name, role, is_active, session_version, created_at, updated_at
       FROM operator_users
       ORDER BY created_at ASC`
    )
    .all() as {
    id: string;
    username: string;
    display_name: string;
    role: RbacRole;
    is_active: number;
    session_version: number;
    created_at: string;
    updated_at: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    displayName: r.display_name,
    role: r.role,
    isActive: r.is_active === 1,
    sessionVersion: r.session_version,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function createOperatorUserTx(
  actingActor: RbacActorContext | null | undefined,
  input: {
    username: string;
    displayName: string;
    role: RbacRole;
    password: string;
  }
): OperatorUserPublicRecord {
  const actor = assertAuthorized(actingActor, 'users.manage_roles');
  if (!isRbacOperatorSchemaAvailable()) {
    throw new AdminBootstrapAuthError(
      'Tabel operator_users belum aktif pada skema database ini.',
      409
    );
  }

  const username = String(input.username ?? '').trim().toLowerCase();
  const displayName = String(input.displayName ?? '').trim().slice(0, 80);
  const role = String(input.role ?? '').trim() as RbacRole;
  const password = String(input.password ?? '').trim();

  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    throw new AdminBootstrapAuthError(
      'Username harus 3–40 karakter huruf kecil, angka, titik, underscore, atau strip.',
      400
    );
  }
  if (displayName.length < 2) {
    throw new AdminBootstrapAuthError('Nama tampilan operator minimal 2 karakter.', 400);
  }
  if (!ALL_RBAC_ROLES.includes(role)) {
    throw new AdminBootstrapAuthError(`Role "${role}" tidak dikenal.`, 400);
  }
  if (role === 'owner' && actor.role !== 'owner') {
    throw new RbacAuthorizationError(
      'Hanya Owner yang berwenang membuat operator dengan role Owner.',
      403,
      'PRIVILEGE_ESCALATION_BLOCKED'
    );
  }
  if (password.length < 8 || password.length > 128) {
    throw new AdminBootstrapAuthError('Password operator minimal 8 karakter.', 400);
  }

  const db = getDb();
  const dup = db
    .prepare('SELECT id FROM operator_users WHERE lower(username) = ?')
    .get(username) as { id: string } | undefined;
  if (dup) {
    throw new AdminBootstrapAuthError(`Username "${username}" sudah digunakan.`, 409);
  }

  const id = `op-${crypto.randomUUID()}`;
  const nowISO = new Date().toISOString();
  const passwordHash = hashPasscode(password);

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `INSERT INTO operator_users (
        id, username, display_name, role, password_hash, is_active, session_version, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?)`
    ).run(id, username, displayName, role, passwordHash, nowISO, nowISO);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', ?, 'RBAC_USER_CREATED', ?, ?, ?)`
    ).run(
      nowISO,
      id,
      actor.username,
      `Membuat akun operator ${username} (${displayName}) dengan role ${role}.`,
      JSON.stringify({ operatorId: id, username, role, createdBy: actor.username })
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    id,
    username,
    displayName,
    role,
    isActive: true,
    sessionVersion: 1,
    createdAt: nowISO,
    updatedAt: nowISO,
  };
}

export function updateOperatorRoleTx(
  actingActor: RbacActorContext | null | undefined,
  targetUserId: string,
  nextRole: RbacRole
): OperatorUserPublicRecord {
  const actor = assertAuthorized(actingActor, 'users.manage_roles');
  if (!isRbacOperatorSchemaAvailable()) {
    throw new AdminBootstrapAuthError('Tabel operator_users belum aktif.', 409);
  }

  const db = getDb();
  const existing = db
    .prepare(
      `SELECT id, username, display_name, role, is_active, session_version, created_at, updated_at
       FROM operator_users WHERE id = ?`
    )
    .get(targetUserId) as
    | {
        id: string;
        username: string;
        display_name: string;
        role: RbacRole;
        is_active: number;
        session_version: number;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!existing) {
    throw new AdminBootstrapAuthError('Akun operator tidak ditemukan.', 404);
  }

  assertRoleAssignmentAllowed({
    actingActor: actor,
    targetUserId: existing.id,
    targetCurrentRole: existing.role,
    nextRole,
  });

  const nowISO = new Date().toISOString();
  const nextSessionVersion = existing.session_version + 1;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `UPDATE operator_users
       SET role = ?, session_version = ?, updated_at = ?
       WHERE id = ?`
    ).run(nextRole, nextSessionVersion, nowISO, existing.id);

    db.prepare('DELETE FROM admin_sessions WHERE operator_user_id = ?').run(existing.id);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', ?, 'RBAC_ROLE_CHANGED', ?, ?, ?)`
    ).run(
      nowISO,
      existing.id,
      actor.username,
      `Mengubah role ${existing.username}: ${existing.role} -> ${nextRole} & mencabut sesi aktif.`,
      JSON.stringify({
        operatorId: existing.id,
        username: existing.username,
        previousRole: existing.role,
        nextRole,
        nextSessionVersion,
      })
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    id: existing.id,
    username: existing.username,
    displayName: existing.display_name,
    role: nextRole,
    isActive: existing.is_active === 1,
    sessionVersion: nextSessionVersion,
    createdAt: existing.created_at,
    updatedAt: nowISO,
  };
}

export function setOperatorActiveTx(
  actingActor: RbacActorContext | null | undefined,
  targetUserId: string,
  isActive: boolean
): OperatorUserPublicRecord {
  const actor = assertAuthorized(actingActor, 'users.manage_roles');
  if (!isRbacOperatorSchemaAvailable()) {
    throw new AdminBootstrapAuthError('Tabel operator_users belum aktif.', 409);
  }
  if (actor.userId === targetUserId && !isActive) {
    throw new RbacAuthorizationError(
      'Operator tidak diperbolehkan menonaktifkan akunnya sendiri.',
      403,
      'SELF_DEACTIVATION_FORBIDDEN'
    );
  }

  const db = getDb();
  const existing = db
    .prepare(
      `SELECT id, username, display_name, role, is_active, session_version, created_at, updated_at
       FROM operator_users WHERE id = ?`
    )
    .get(targetUserId) as
    | {
        id: string;
        username: string;
        display_name: string;
        role: RbacRole;
        is_active: number;
        session_version: number;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!existing) {
    throw new AdminBootstrapAuthError('Akun operator tidak ditemukan.', 404);
  }
  if (existing.role === 'owner' && actor.role !== 'owner') {
    throw new RbacAuthorizationError(
      'Hanya Owner yang dapat mengubah status akun Owner.',
      403,
      'OWNER_PROTECTED'
    );
  }

  const nowISO = new Date().toISOString();
  const nextSessionVersion = isActive
    ? existing.session_version
    : existing.session_version + 1;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `UPDATE operator_users
       SET is_active = ?, session_version = ?, updated_at = ?
       WHERE id = ?`
    ).run(isActive ? 1 : 0, nextSessionVersion, nowISO, existing.id);

    if (!isActive) {
      db.prepare('DELETE FROM admin_sessions WHERE operator_user_id = ?').run(existing.id);
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', ?, 'RBAC_USER_STATUS_CHANGED', ?, ?, ?)`
    ).run(
      nowISO,
      existing.id,
      actor.username,
      `Akun operator ${existing.username} diubah menjadi ${isActive ? 'AKTIF' : 'NONAKTIF'}.`,
      JSON.stringify({ operatorId: existing.id, isActive, nextSessionVersion })
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    id: existing.id,
    username: existing.username,
    displayName: existing.display_name,
    role: existing.role,
    isActive,
    sessionVersion: nextSessionVersion,
    createdAt: existing.created_at,
    updatedAt: nowISO,
  };
}

export function revokeOperatorSessionsTx(
  actingActor: RbacActorContext | null | undefined,
  targetUserId: string
): { revoked: boolean; sessionVersion: number } {
  const actor = assertAuthorized(actingActor, 'users.manage_roles');
  if (!isRbacOperatorSchemaAvailable()) {
    throw new AdminBootstrapAuthError('Tabel operator_users belum aktif.', 409);
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id, username, role, session_version FROM operator_users WHERE id = ?')
    .get(targetUserId) as
    | { id: string; username: string; role: RbacRole; session_version: number }
    | undefined;

  if (!existing) {
    throw new AdminBootstrapAuthError('Akun operator tidak ditemukan.', 404);
  }
  if (existing.role === 'owner' && actor.role !== 'owner') {
    throw new RbacAuthorizationError(
      'Hanya Owner yang berwenang mencabut sesi akun Owner.',
      403,
      'OWNER_PROTECTED'
    );
  }

  const nowISO = new Date().toISOString();
  const nextSessionVersion = existing.session_version + 1;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      'UPDATE operator_users SET session_version = ?, updated_at = ? WHERE id = ?'
    ).run(nextSessionVersion, nowISO, existing.id);

    const res = db
      .prepare('DELETE FROM admin_sessions WHERE operator_user_id = ?')
      .run(existing.id);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', ?, 'RBAC_USER_REVOKED', ?, ?, ?)`
    ).run(
      nowISO,
      existing.id,
      actor.username,
      `Seluruh sesi operator ${existing.username} dicabut secara paksa (session_version=${nextSessionVersion}).`,
      JSON.stringify({
        operatorId: existing.id,
        deletedSessions: Number(res.changes ?? 0),
        nextSessionVersion,
      })
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { revoked: true, sessionVersion: nextSessionVersion };
}

