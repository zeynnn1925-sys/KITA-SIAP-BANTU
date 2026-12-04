import crypto from 'node:crypto';
import type { OrderStatus } from '../src/types.ts';
import { getDb } from './db/database.ts';

const SETTING_ADMIN_HASH = 'admin_passcode_hash';
const SETTING_TECH_CIPHER_KEY = 'tech_token_cipher_key';

const PERSISTENT_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const BROWSER_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours server cap for browser-session cookie
const TECH_COMPLETED_EXPIRY_MS = 48 * 60 * 60 * 1000; // 48 hours after Selesai / Dibatalkan

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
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
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  let hex = getSetting(SETTING_TECH_CIPHER_KEY);
  if (!hex || hex.length !== 64) {
    hex = crypto.randomBytes(32).toString('hex');
    try {
      setSetting(SETTING_TECH_CIPHER_KEY, hex);
    } catch {
      // ignore if read-only
    }
  }
  return Buffer.from(hex, 'hex');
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
  const a = crypto.createHash('sha256').update(plain, 'utf8').digest();
  const b = crypto.createHash('sha256').update(envPasscode, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

export function isEnvPasscodeActive(): boolean {
  return Boolean(process.env.KSB_ADMIN_PASSCODE?.trim());
}

export function isAdminSetupNeeded(): boolean {
  if (isEnvPasscodeActive()) return false;
  return !getSetting(SETTING_ADMIN_HASH);
}

function issueServerAdminSession(remember: boolean): {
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
  db.prepare(
    `INSERT INTO admin_sessions (token_hash, is_persistent, expires_at, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(tokenHash, remember ? 1 : 0, expiresAt, nowISO);

  return { token, isPersistent: remember, expiresAt };
}

export function verifyAdminSessionToken(rawToken: string | undefined): boolean {
  if (isAdminSetupNeeded()) return false;
  const clean = String(rawToken ?? '').trim();
  if (!clean) return false;
  const db = getDb();
  const nowISO = new Date().toISOString();
  const tokenHash = sha256Hex(clean);
  const row = db
    .prepare(
      `SELECT token_hash, expires_at FROM admin_sessions WHERE token_hash = ?`
    )
    .get(tokenHash) as { token_hash: string; expires_at: string } | undefined;

  if (!row) return false;
  if (row.expires_at <= nowISO) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
    return false;
  }
  return true;
}

export function getAuthStatusSummary(cookieToken?: string): {
  authenticated: boolean;
  needsSetup: boolean;
} {
  const needsSetup = isAdminSetupNeeded();
  const authenticated = !needsSetup && verifyAdminSessionToken(cookieToken);
  return {
    authenticated,
    needsSetup,
  };
}

export function claimInitialAdminPasscode(
  passcode: string,
  remember = true
): {
  token: string;
  isPersistent: boolean;
} {
  const trimmed = String(passcode ?? '').trim();
  if (trimmed.length < 6 || trimmed.length > 128) {
    throw new Error('Passcode minimal 6 karakter.');
  }
  if (isEnvPasscodeActive()) {
    throw new Error('Passcode admin sudah dikonfigurasi di server.');
  }

  const db = getDb();
  const nowISO = new Date().toISOString();
  const hashed = hashPasscode(trimmed);

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare('SELECT value FROM app_settings WHERE key = ?')
      .get(SETTING_ADMIN_HASH) as { value: string } | undefined;

    if (existing) {
      throw new Error('Passcode admin sudah dibuat sebelumnya.');
    }

    setSetting(SETTING_ADMIN_HASH, hashed, nowISO);

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'admin_auth', 'CLAIM_ADMIN_PASSCODE', 'admin', ?, ?)`
    ).run(
      nowISO,
      'Passcode administrator pertama kali berhasil dibuat.',
      JSON.stringify({ setupAt: nowISO })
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
  if (next.length < 6 || next.length > 128) {
    throw new Error('Passcode baru minimal 6 karakter.');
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
  const id = `ttok-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;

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
  db.prepare(
    'UPDATE technician_tokens SET revoked_at = ? WHERE order_id = ? AND revoked_at IS NULL'
  ).run(nowISO, orderId);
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
  return ensureTechTokenForOrder(orderId, ord.technician_id);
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
