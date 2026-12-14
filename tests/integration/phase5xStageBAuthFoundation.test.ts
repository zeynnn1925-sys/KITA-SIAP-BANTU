import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from 'better-auth/crypto';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import {
  createOperatorUserTx,
  loginOperatorWithCredentials,
  resolveAuthenticatedAdminActor,
} from '../../server/auth.ts';
import {
  createBetterAuthInstance,
  resetBetterAuthDevSecretForTest,
  validateBetterAuthSecurityConfig,
} from '../../server/auth/betterAuth.ts';
import { verifyBackupBundle } from '../../server/db/backup.ts';
import { getDb } from '../../server/db/database.ts';
import { rollbackMigrationStep } from '../../server/db/migrationEngine.ts';
import {
  POSTGRES_PHASE5X_ADDITIVE_DDL,
  POSTGRES_PHASE5X_ROLLBACK_DDL,
} from '../../server/db/migrations/phase5xAuthPostgresSchema.ts';
import {
  BETTER_AUTH_ASSURANCE_TABLES,
  BETTER_AUTH_TABLES,
  bootstrapPhase5xAuthSchema,
  buildPhase5xAuthSqliteMigrations,
  isBetterAuthAssuranceSchemaAvailable,
  isBetterAuthSchemaAvailable,
} from '../../server/db/migrations/phase5xAuthSqliteMigrations.ts';
import { createPublicOrderTx, upsertTechnicianTx } from '../../server/db/repository.ts';
import { getSheetsMirrorStatus } from '../../server/integrations/googleSheetsMirror.ts';
import { redactSensitive } from '../../server/security/logger.ts';
import {
  ALL_RBAC_ROLES,
  CANDIDATE_ROLE_PERMISSIONS,
  hasPermission,
} from '../../server/security/rbacPolicy.ts';
import { resolveSentinelDb } from '../../server/sentinel/sentinelCoordinator.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

const BETTER_AUTH_ENV_KEYS = [
  'BETTER_AUTH_SECRET',
  'BETTER_AUTH_URL',
  'BETTER_AUTH_TRUSTED_ORIGINS',
  'BETTER_AUTH_RP_ID',
] as const;

async function seedIsolatedBetterAuthUser(
  db: DatabaseSync,
  params: {
    id?: string;
    email: string;
    name: string;
    password: string;
    twoFactorEnabled?: boolean;
  }
) {
  const userId = params.id ?? `ba-usr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(params.password);

  db.prepare(
    `INSERT INTO "ba_user" ("id", "name", "email", "emailVerified", "image", "createdAt", "updatedAt", "twoFactorEnabled")
     VALUES (?, ?, ?, 1, NULL, ?, ?, ?)`
  ).run(userId, params.name, params.email.toLowerCase(), now, now, params.twoFactorEnabled ? 1 : 0);

  db.prepare(
    `INSERT INTO "ba_account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
     VALUES (?, ?, 'credential', ?, ?, ?, ?)`
  ).run(`ba-acc-${userId}`, userId, userId, passwordHash, now, now);

  return { userId, email: params.email.toLowerCase() };
}

function decodeBase32(input: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotpFromUri(totpUri: string, timestampMs = Date.now()): string {
  const url = new URL(totpUri);
  const secretB32 = url.searchParams.get('secret');
  if (!secretB32) {
    throw new Error('Missing secret parameter in totpURI');
  }
  const period = Number(url.searchParams.get('period') || '30');
  const digits = Number(url.searchParams.get('digits') || '6');
  const key = decodeBase32(secretB32);
  const counter = Math.floor(timestampMs / 1000 / period);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const bin =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(bin % 10 ** digits).padStart(digits, '0');
}

function encodeCborText(text: string): Buffer {
  const utf8 = Buffer.from(text, 'utf8');
  if (utf8.length <= 23) {
    return Buffer.concat([Buffer.from([0x60 + utf8.length]), utf8]);
  }
  return Buffer.concat([Buffer.from([0x78, utf8.length]), utf8]);
}

function encodeCborBytes(bytes: Buffer): Buffer {
  if (bytes.length <= 23) {
    return Buffer.concat([Buffer.from([0x40 + bytes.length]), bytes]);
  }
  if (bytes.length <= 255) {
    return Buffer.concat([Buffer.from([0x58, bytes.length]), bytes]);
  }
  const hdr = Buffer.alloc(3);
  hdr[0] = 0x59;
  hdr.writeUInt16BE(bytes.length, 1);
  return Buffer.concat([hdr, bytes]);
}

function createVirtualEs256Passkey() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  const jwk = publicKey.export({ format: 'jwk' }) as { x: string; y: string };
  const xBytes = Buffer.from(jwk.x, 'base64url');
  const yBytes = Buffer.from(jwk.y, 'base64url');
  const credIdRaw = crypto.randomBytes(16);
  const credentialId = credIdRaw.toString('base64url');
  let signCount = 0;

  // COSE EC2 P-256 map: { 1: 2, 3: -7, -1: 1, -2: x, -3: y }
  const cosePublicKey = Buffer.concat([
    Buffer.from([0xa5]),
    Buffer.from([0x01, 0x02]),
    Buffer.from([0x03, 0x26]),
    Buffer.from([0x20, 0x01]),
    Buffer.from([0x21]),
    encodeCborBytes(xBytes),
    Buffer.from([0x22]),
    encodeCborBytes(yBytes),
  ]);

  return {
    credentialId,
    buildRegistrationResponse(params: { challenge: string; origin: string; rpId: string }) {
      signCount += 1;
      const rpIdHash = crypto.createHash('sha256').update(params.rpId).digest();
      const flags = Buffer.from([0x45]); // UP (0x01) | UV (0x04) | AT (0x40)
      const counterBuf = Buffer.alloc(4);
      counterBuf.writeUInt32BE(signCount, 0);
      const aaguid = Buffer.alloc(16, 0);
      const credIdLen = Buffer.alloc(2);
      credIdLen.writeUInt16BE(credIdRaw.length, 0);
      const authData = Buffer.concat([
        rpIdHash,
        flags,
        counterBuf,
        aaguid,
        credIdLen,
        credIdRaw,
        cosePublicKey,
      ]);
      const attestationObject = Buffer.concat([
        Buffer.from([0xa3]),
        encodeCborText('fmt'),
        encodeCborText('none'),
        encodeCborText('attStmt'),
        Buffer.from([0xa0]),
        encodeCborText('authData'),
        encodeCborBytes(authData),
      ]);
      const clientDataJSON = Buffer.from(
        JSON.stringify({
          type: 'webauthn.create',
          challenge: params.challenge,
          origin: params.origin,
          crossOrigin: false,
        }),
        'utf8'
      );
      return {
        id: credentialId,
        rawId: credentialId,
        type: 'public-key',
        authenticatorAttachment: 'platform',
        clientExtensionResults: {},
        response: {
          attestationObject: attestationObject.toString('base64url'),
          clientDataJSON: clientDataJSON.toString('base64url'),
          transports: ['internal'],
        },
      };
    },
    buildAuthenticationResponse(params: { challenge: string; origin: string; rpId: string }) {
      signCount += 1;
      const rpIdHash = crypto.createHash('sha256').update(params.rpId).digest();
      const flags = Buffer.from([0x05]); // UP (0x01) | UV (0x04)
      const counterBuf = Buffer.alloc(4);
      counterBuf.writeUInt32BE(signCount, 0);
      const authenticatorData = Buffer.concat([rpIdHash, flags, counterBuf]);
      const clientDataJSON = Buffer.from(
        JSON.stringify({
          type: 'webauthn.get',
          challenge: params.challenge,
          origin: params.origin,
          crossOrigin: false,
        }),
        'utf8'
      );
      const clientDataHash = crypto.createHash('sha256').update(clientDataJSON).digest();
      const signature = crypto.sign(
        'sha256',
        Buffer.concat([authenticatorData, clientDataHash]),
        privateKey
      );
      return {
        id: credentialId,
        rawId: credentialId,
        type: 'public-key',
        authenticatorAttachment: 'platform',
        clientExtensionResults: {},
        response: {
          authenticatorData: authenticatorData.toString('base64url'),
          clientDataJSON: clientDataJSON.toString('base64url'),
          signature: signature.toString('base64url'),
        },
      };
    },
  };
}

describe('Phase 5.x Stage B: Better Auth Backend Foundation (Isolated)', () => {
  let envHandle: IsolatedTestEnv;
  const savedBetterAuthEnv = new Map<string, string | undefined>();

  beforeEach(() => {
    for (const key of BETTER_AUTH_ENV_KEYS) {
      savedBetterAuthEnv.set(key, process.env[key]);
      delete process.env[key];
    }
    resetBetterAuthDevSecretForTest();
    envHandle = setupIsolatedTestEnv();
  });

  afterEach(() => {
    envHandle.cleanup();
    resetBetterAuthDevSecretForTest();
    for (const key of BETTER_AUTH_ENV_KEYS) {
      const prev = savedBetterAuthEnv.get(key);
      if (prev === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = prev;
      }
    }
  });

  it('1. Initializes Better Auth safely on readOnly DatabaseSync without DDL or writes', () => {
    const roPath = path.join(envHandle.tempDir, 'readonly-check.sqlite');
    const seedDb = new DatabaseSync(roPath);
    seedDb.exec('CREATE TABLE ping (id INTEGER PRIMARY KEY); INSERT INTO ping VALUES (1);');
    seedDb.close();

    const beforeBytes = fs.readFileSync(roPath);
    const roDb = new DatabaseSync(roPath, { readOnly: true });
    try {
      const auth = createBetterAuthInstance({ db: roDb, isProd: false });
      expect(auth).toBeDefined();
      expect(typeof auth.handler).toBe('function');
      expect(isBetterAuthSchemaAvailable(roDb)).toBe(false);
    } finally {
      roDb.close();
    }
    const afterBytes = fs.readFileSync(roPath);
    expect(Buffer.compare(beforeBytes, afterBytes)).toBe(0);
  });

  it('2. Verifies node:sqlite DatabaseSync transactions, parameterized queries, and concurrent auth requests', async () => {
    const db = getDb();
    bootstrapPhase5xAuthSchema(db);

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `INSERT INTO "ba_verification" ("id", "identifier", "value", "expiresAt", "createdAt", "updatedAt")
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        'ver-tx-1',
        'tx-check',
        'token-val',
        new Date(Date.now() + 60_000).toISOString(),
        new Date().toISOString(),
        new Date().toISOString()
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const row = db
      .prepare('SELECT identifier, value FROM "ba_verification" WHERE id = ?')
      .get('ver-tx-1') as { identifier: string; value: string } | undefined;
    expect(row).toEqual({ identifier: 'tx-check', value: 'token-val' });

    const app = createApp({ isProd: false, trustProxy: false });
    const responses = await Promise.all([
      request(app).get('/api/auth/ok'),
      request(app).get('/api/auth/get-session'),
      request(app).get('/api/auth/ok'),
      request(app).get('/api/auth/get-session'),
      request(app).get('/api/auth/ok'),
      request(app).get('/api/auth/get-session'),
    ]);
    for (let i = 0; i < responses.length; i += 2) {
      expect(responses[i].status).toBe(200);
      expect(responses[i].body).toEqual({ ok: true });
      expect(responses[i + 1].status).toBe(200);
      expect(responses[i + 1].body).toBeNull();
    }
  });

  it('3 & 4. Creates all Better Auth tables (015 & 016), additive operator_users columns, and enforces constraints & FK cascades', () => {
    const db = getDb();
    const report = bootstrapPhase5xAuthSchema(db);
    expect(report.appliedVersions).toContain('015_better_auth_hybrid_schema');
    expect(report.appliedVersions).toContain(
      '016_better_auth_referential_integrity_and_assurance'
    );
    expect(isBetterAuthSchemaAvailable(db)).toBe(true);
    expect(isBetterAuthAssuranceSchemaAvailable(db)).toBe(true);

    for (const tbl of [...BETTER_AUTH_TABLES, ...BETTER_AUTH_ASSURANCE_TABLES]) {
      const exists = db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?")
        .get(tbl) as { name?: string } | undefined;
      expect(exists?.name).toBe(tbl);
    }

    const opCols = (db.prepare('PRAGMA table_info(operator_users);').all() as { name: string }[]).map(
      (c) => c.name
    );
    expect(opCols).toEqual(
      expect.arrayContaining(['email', 'auth_user_id', 'must_reset_password', 'mfa_required'])
    );

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO "ba_user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt", "twoFactorEnabled")
       VALUES ('u1', 'Admin Satu', 'admin1@ksb.local', 1, ?, ?, 0)`
    ).run(now, now);

    // Duplicate email rejected
    expect(() =>
      db
        .prepare(
          `INSERT INTO "ba_user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt", "twoFactorEnabled")
           VALUES ('u2', 'Admin Dua', 'admin1@ksb.local', 1, ?, ?, 0)`
        )
        .run(now, now)
    ).toThrow();

    // Duplicate credentialID & negative counter rejected
    db.prepare(
      `INSERT INTO "ba_passkey" ("id", "name", "publicKey", "userId", "credentialID", "counter", "deviceType", "backedUp")
       VALUES ('pk1', 'Key 1', 'pub1', 'u1', 'cred-1', 0, 'singleDevice', 0)`
    ).run();
    expect(() =>
      db
        .prepare(
          `INSERT INTO "ba_passkey" ("id", "name", "publicKey", "userId", "credentialID", "counter", "deviceType", "backedUp")
           VALUES ('pk2', 'Key 2', 'pub2', 'u1', 'cred-1', 0, 'singleDevice', 0)`
        )
        .run()
    ).toThrow();
    expect(() =>
      db
        .prepare(
          `INSERT INTO "ba_passkey" ("id", "name", "publicKey", "userId", "credentialID", "counter", "deviceType", "backedUp")
           VALUES ('pk3', 'Key 3', 'pub3', 'u1', 'cred-3', -1, 'singleDevice', 0)`
        )
        .run()
    ).toThrow();

    // FK cascade deletes sessions and passkeys when ba_user is deleted
    db.prepare(
      `INSERT INTO "ba_session" ("id", "expiresAt", "token", "createdAt", "updatedAt", "userId")
       VALUES ('s1', ?, 'tok-1', ?, ?, 'u1')`
    ).run(now, now, now);
    db.prepare('DELETE FROM "ba_user" WHERE id = ?').run('u1');
    const remSessions = db
      .prepare('SELECT COUNT(*) AS cnt FROM "ba_session" WHERE userId = ?')
      .get('u1') as { cnt: number };
    const remPasskeys = db
      .prepare('SELECT COUNT(*) AS cnt FROM "ba_passkey" WHERE userId = ?')
      .get('u1') as { cnt: number };
    expect(remSessions.cnt).toBe(0);
    expect(remPasskeys.cnt).toBe(0);
  });

  it('5 & 6. Repeats migrations idempotently with checksums, blocks /app/applet/3000, and rolls back 016 -> 015 cleanly', () => {
    const db = getDb();
    const first = bootstrapPhase5xAuthSchema(db);
    expect(first.appliedVersions).toContain('015_better_auth_hybrid_schema');
    expect(first.appliedVersions).toContain(
      '016_better_auth_referential_integrity_and_assurance'
    );

    const second = bootstrapPhase5xAuthSchema(db);
    expect(second.appliedVersions).toHaveLength(0);
    expect(second.skippedVersions).toContain('015_better_auth_hybrid_schema');
    expect(second.skippedVersions).toContain(
      '016_better_auth_referential_integrity_and_assurance'
    );

    upsertTechnicianTx({
      name: 'Teknisi Rollback Uji',
      phone: '081234500099',
      specialtyCategoryIds: ['cuci_toren'],
    });
    const futureBookingDate = addDaysToDateISO(getJakartaTodayISO(), 2);
    const order = createPublicOrderTx({
      customerName: 'Pelanggan Uji Rollback',
      customerPhone: '081234567000',
      categoryId: 'cuci_toren',
      date: futureBookingDate,
      time: '10:00',
    });

    const migrations = buildPhase5xAuthSqliteMigrations();
    const step016 = migrations.find(
      (s) => s.version === '016_better_auth_referential_integrity_and_assurance'
    )!;
    const step015 = migrations.find((s) => s.version === '015_better_auth_hybrid_schema')!;

    rollbackMigrationStep(db, step016);
    expect(isBetterAuthAssuranceSchemaAvailable(db)).toBe(false);
    expect(isBetterAuthSchemaAvailable(db)).toBe(true);

    rollbackMigrationStep(db, step015);
    expect(isBetterAuthSchemaAvailable(db)).toBe(false);

    // Core tables & data preserved after rollback
    const ordersCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM service_orders WHERE id = ?')
      .get(order.id) as { cnt: number };
    expect(ordersCount.cnt).toBe(1);

    // Guard blocks active preview DB directory path check
    const fakePreviewDb = {
      prepare: () => ({
        all: () => [{ seq: 0, name: 'main', file: '/app/applet/3000/ksb_ops.sqlite' }],
      }),
    } as unknown as DatabaseSync;
    expect(() => bootstrapPhase5xAuthSchema(fakePreviewDb)).toThrow(/MIGRATION BLOCKED/i);
  });

  it('7 & 8. Integrates Express 4 handler before express.json(), fails closed 503 pre-migration, and preserves security headers', async () => {
    const db = getDb();
    const unmigratedApp = createApp({ isProd: false, trustProxy: false });
    const unmigratedRes = await request(unmigratedApp).get('/api/auth/ok');
    expect(unmigratedRes.status).toBe(503);
    expect(unmigratedRes.headers['cache-control']).toBe('no-store');
    expect(unmigratedRes.headers['x-content-type-options']).toBe('nosniff');
    expect(unmigratedRes.headers['x-frame-options']).toBe('DENY');

    bootstrapPhase5xAuthSchema(db);
    await seedIsolatedBetterAuthUser(db, {
      email: 'admin.stageb@kitasiapbantu.id',
      name: 'Admin Stage B',
      password: 'StrongPassword#2026',
    });

    const app = createApp({ isProd: false, trustProxy: false });
    const okRes = await request(app).get('/api/auth/ok');
    expect(okRes.status).toBe(200);
    expect(okRes.body).toEqual({ ok: true });
    expect(okRes.headers['cache-control']).toBe('no-store');
    expect(okRes.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(okRes.headers['x-request-id']).toBeTruthy();

    // POST /api/auth/sign-in/email parses raw body cleanly because toNodeHandler sits ahead of express.json()
    const signInRes = await request(app)
      .post('/api/auth/sign-in/email')
      .send({ email: 'admin.stageb@kitasiapbantu.id', password: 'StrongPassword#2026' });
    expect(signInRes.status).toBe(200);
    expect(signInRes.body?.user?.email).toBe('admin.stageb@kitasiapbantu.id');
    const rawSignInCookies = signInRes.headers['set-cookie'];
    const cookies = Array.isArray(rawSignInCookies)
      ? rawSignInCookies
      : rawSignInCookies
        ? [rawSignInCookies]
        : [];
    expect(cookies.some((c: string) => c.includes('ksb_ba'))).toBe(true);

    // Downstream express.json() routes continue working normally
    upsertTechnicianTx({
      name: 'Teknisi Middleware Uji',
      phone: '081234500088',
      specialtyCategoryIds: ['cuci_toren'],
    });
    const futureBookingDate = addDaysToDateISO(getJakartaTodayISO(), 2);
    const availRes = await request(app).get(
      `/api/public/availability?date=${encodeURIComponent(futureBookingDate)}`
    );
    expect(availRes.status).toBe(200);
    const openSlot = (
      availRes.body?.slots as { time: string; availableCount: number }[] | undefined
    )?.find((s) => s.availableCount > 0);
    expect(openSlot).toBeTruthy();

    const orderRes = await request(app).post('/api/public/orders').send({
      customerName: 'Uji Middleware',
      customerPhone: '081234567891',
      categoryId: 'cuci_toren',
      date: futureBookingDate,
      time: openSlot!.time,
    });
    expect(orderRes.status).toBe(201);
  });

  it('9 & 10. Blocks public registration (403 + databaseHook) and enforces generic anti-enumeration sign-in errors', async () => {
    const db = getDb();
    bootstrapPhase5xAuthSchema(db);
    await seedIsolatedBetterAuthUser(db, {
      email: 'ops.admin@kitasiapbantu.id',
      name: 'Ops Admin',
      password: 'OpsSecret#2026',
    });

    const app = createApp({ isProd: false, trustProxy: false });

    const signUpRes = await request(app).post('/api/auth/sign-up/email').send({
      email: 'attacker@evil.example',
      password: 'Password123!',
      name: 'Attacker',
    });
    expect(signUpRes.status).toBe(403);
    const attackerRow = db
      .prepare('SELECT id FROM "ba_user" WHERE email = ?')
      .get('attacker@evil.example');
    expect(attackerRow).toBeUndefined();

    // Direct auth.handler call also blocked by disableSignUp + databaseHooks.user.create.before
    const directAuth = createBetterAuthInstance({ db, isProd: false });
    const directSignUp = await directAuth.handler(
      new Request('http://localhost:3000/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'direct.attacker@evil.example',
          password: 'Password123!',
          name: 'Direct Attacker',
        }),
      })
    );
    expect(directSignUp.status).toBeGreaterThanOrEqual(400);
    expect(
      db.prepare('SELECT id FROM "ba_user" WHERE email = ?').get('direct.attacker@evil.example')
    ).toBeUndefined();

    // Missing email vs wrong password produce identical 401 generic error body
    const missingRes = await request(app)
      .post('/api/auth/sign-in/email')
      .send({ email: 'does-not-exist@kitasiapbantu.id', password: 'WrongPassword#123' });
    const wrongPassRes = await request(app)
      .post('/api/auth/sign-in/email')
      .send({ email: 'ops.admin@kitasiapbantu.id', password: 'WrongPassword#123' });

    expect(missingRes.status).toBe(401);
    expect(wrongPassRes.status).toBe(401);
    expect(missingRes.body).toEqual(wrongPassRes.body);
    expect(missingRes.body).toEqual({
      error: 'Email atau kata sandi tidak valid.',
      message: 'Email atau kata sandi tidak valid.',
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('11. Enforces shared SQLite DB rate limiting across app instances and ignores spoofed IP headers when trustProxy=false', async () => {
    const db = getDb();
    bootstrapPhase5xAuthSchema(db);
    await seedIsolatedBetterAuthUser(db, {
      email: 'ratelimit@kitasiapbantu.id',
      name: 'Rate Limit Test',
      password: 'CorrectPass#2026',
    });

    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'AdminPasscode#2026';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';

    const appInstanceA = createApp({ isProd: true, trustProxy: false });
    const appInstanceB = createApp({ isProd: true, trustProxy: false });

    for (let i = 1; i <= 5; i += 1) {
      const res = await request(appInstanceA)
        .post('/api/auth/sign-in/email')
        .set('X-Forwarded-For', `203.0.113.${i}`)
        .set('x-ksb-client-ip', `198.51.100.${i}`)
        .send({ email: 'ratelimit@kitasiapbantu.id', password: `WrongPass#${i}` });
      expect(res.status).toBe(401);
    }

    // 6th attempt hits shared SQLite ba_rate_limit on a completely separate createApp() instance
    const blockedRes = await request(appInstanceB)
      .post('/api/auth/sign-in/email')
      .set('X-Forwarded-For', '203.0.113.99')
      .set('x-ksb-client-ip', '198.51.100.99')
      .send({ email: 'ratelimit@kitasiapbantu.id', password: 'CorrectPass#2026' });
    expect(blockedRes.status).toBe(429);

    const rateRows = db.prepare('SELECT key, count FROM "ba_rate_limit"').all() as {
      key: string;
      count: number;
    }[];
    expect(rateRows.some((r) => r.key.endsWith('|/sign-in/email') && r.count >= 5)).toBe(true);
    expect(rateRows.some((r) => r.key.includes('203.0.113.'))).toBe(false);
    expect(rateRows.some((r) => r.key.includes('198.51.100.'))).toBe(false);
  });

  it('12 & 13. Enforces Secure/HttpOnly/SameSite cookies, CSRF Origin/Referer checks, and prod secret validation', async () => {
    const db = getDb();
    bootstrapPhase5xAuthSchema(db);
    await seedIsolatedBetterAuthUser(db, {
      email: 'cookie.csrf@kitasiapbantu.id',
      name: 'Cookie CSRF Admin',
      password: 'CookieCsrf#2026',
    });

    // Prod startup rejects short, missing, or identical BETTER_AUTH_SECRET, or non-HTTPS BETTER_AUTH_URL
    expect(() =>
      validateBetterAuthSecurityConfig({
        isProd: true,
        betterAuthSecret: 'too-short-secret',
        sessionSecret: 'prod-session-secret-0123456789abcdef',
        betterAuthUrl: 'https://admin.kitasiapbantu.id',
      })
    ).toThrow(/BETTER_AUTH_SECRET/);

    expect(() =>
      validateBetterAuthSecurityConfig({
        isProd: true,
        betterAuthSecret: '',
        sessionSecret: 'prod-session-secret-0123456789abcdef',
        betterAuthUrl: 'https://admin.kitasiapbantu.id',
      })
    ).toThrow(/BETTER_AUTH_SECRET/);

    expect(() =>
      validateBetterAuthSecurityConfig({
        isProd: true,
        betterAuthSecret: 'a'.repeat(40),
        betterAuthUrl: 'http://admin.kitasiapbantu.id',
      })
    ).toThrow(/HTTPS/);

    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'AdminPasscode#2026';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
    process.env.BETTER_AUTH_TRUSTED_ORIGINS = 'https://admin.kitasiapbantu.id';

    const prodApp = createApp({ isProd: true, trustProxy: 1 });
    const prodLogin = await request(prodApp)
      .post('/api/auth/sign-in/email')
      .set('Host', 'admin.kitasiapbantu.id')
      .set('X-Forwarded-Proto', 'https')
      .set('Origin', 'https://admin.kitasiapbantu.id')
      .send({ email: 'cookie.csrf@kitasiapbantu.id', password: 'CookieCsrf#2026' });

    expect(prodLogin.status).toBe(200);
    const rawProdCookies = prodLogin.headers['set-cookie'];
    const prodCookies = Array.isArray(rawProdCookies)
      ? rawProdCookies
      : rawProdCookies
        ? [rawProdCookies]
        : [];
    const sessionCookie = prodCookies.find((c: string) => c.includes('ksb_ba'));
    expect(sessionCookie).toBeTruthy();
    expect(sessionCookie!.toLowerCase()).toContain('httponly');
    expect(sessionCookie!.toLowerCase()).toContain('secure');
    expect(sessionCookie!.toLowerCase()).toContain('samesite=strict');

    // Cross-origin Origin, cross-origin Referer, and Sec-Fetch-Site: cross-site rejected 403
    const crossOrigin = await request(prodApp)
      .post('/api/auth/sign-in/email')
      .set('Host', 'admin.kitasiapbantu.id')
      .set('Origin', 'https://evil-attacker.example')
      .send({ email: 'cookie.csrf@kitasiapbantu.id', password: 'CookieCsrf#2026' });
    expect(crossOrigin.status).toBe(403);

    const crossReferer = await request(prodApp)
      .post('/api/auth/sign-in/email')
      .set('Host', 'admin.kitasiapbantu.id')
      .set('Referer', 'https://evil-attacker.example/csrf.html')
      .send({ email: 'cookie.csrf@kitasiapbantu.id', password: 'CookieCsrf#2026' });
    expect(crossReferer.status).toBe(403);

    const crossFetchSite = await request(prodApp)
      .post('/api/auth/sign-in/email')
      .set('Host', 'admin.kitasiapbantu.id')
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ email: 'cookie.csrf@kitasiapbantu.id', password: 'CookieCsrf#2026' });
    expect(crossFetchSite.status).toBe(403);

    const sentinelDb = resolveSentinelDb();
    const csrfAlert = sentinelDb
      .prepare(
        "SELECT category FROM sentinel_security_alerts WHERE category = 'csrf_session_abuse' LIMIT 1"
      )
      .get() as { category?: string } | undefined;
    expect(csrfAlert?.category).toBe('csrf_session_abuse');
  });

  it('14. Redacts Better Auth secrets in logs and blocks ba_* injection inside verifyBackupBundle', () => {
    const redacted = redactSensitive({
      secret: 'ba-secret-value',
      password: 'PlainPassword123',
      backupCodes: 'unused',
      nested: {
        token: 'session-token-123',
        credential: 'webauthn-blob',
        safe: 'ok',
      },
    }) as Record<string, unknown>;
    expect(redacted.secret).toBe('[REDACTED]');
    expect(redacted.password).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).token).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).credential).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).safe).toBe('ok');

    for (const forbiddenAuthTable of [
      'ba_user',
      'ba_session',
      'ba_account',
      'ba_verification',
      'ba_two_factor',
      'ba_passkey',
    ]) {
      const check = verifyBackupBundle({
        version: 1,
        orders: [],
        technicians: [],
        tariffs: [],
        settings: {},
        [forbiddenAuthTable]: [{ id: 'injected' }],
      });
      expect(check.valid).toBe(false);
    }
  });

  it('15, 16 & 17. Preserves legacy admin passcode auth, 6-role RBAC enforcement, and Google OAuth/Sheets routes & CSP', async () => {
    const db = getDb();
    bootstrapPhase5xAuthSchema(db);
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'AdminPasscode#2026';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';

    const app = createApp({ isProd: true, trustProxy: 1 });

    // 15. Legacy admin login + status remain active and use ksb_admin_session
    const legacyLogin = await request(app)
      .post('/api/admin/auth/login')
      .set('X-Forwarded-Proto', 'https')
      .send({ passcode: 'AdminPasscode#2026' });
    expect(legacyLogin.status).toBe(200);
    expect(String(legacyLogin.headers['set-cookie']?.[0] ?? '')).toContain('ksb_admin_session=');

    // 16. RBAC 6 roles remain enforced
    expect(ALL_RBAC_ROLES).toEqual([
      'owner',
      'administrator',
      'finance',
      'customer_service',
      'operations',
      'technician',
    ]);
    expect(CANDIDATE_ROLE_PERMISSIONS.customer_service.has('orders.read')).toBe(true);
    expect(CANDIDATE_ROLE_PERMISSIONS.customer_service.has('integrations.manage')).toBe(false);

    const ownerCookieHeader = String(legacyLogin.headers['set-cookie']?.[0] ?? '').split(';')[0];
    const ownerSessionToken = decodeURIComponent(
      ownerCookieHeader.replace(/^ksb_admin_session=/, '')
    );
    const ownerActor = resolveAuthenticatedAdminActor(ownerSessionToken);
    expect(ownerActor?.role).toBe('owner');

    const csOp = createOperatorUserTx(ownerActor, {
      username: 'cs.uji.stageb',
      displayName: 'CS Uji Stage B',
      role: 'customer_service',
      password: 'CsPassword#2026',
    });
    expect(
      hasPermission(
        {
          userId: csOp.id,
          username: csOp.username,
          role: 'customer_service',
          isActive: true,
          tokenSessionVersion: 1,
          currentSessionVersion: 1,
        },
        'orders.read'
      )
    ).toBe(true);
    const csSession = loginOperatorWithCredentials('cs.uji.stageb', 'CsPassword#2026');
    const csAgent = request.agent(app);
    const csSettingsWrite = await csAgent
      .put('/api/admin/settings')
      .set('Cookie', `ksb_admin_session=${encodeURIComponent(csSession.token)}`)
      .set('X-Requested-With', 'KSB-CRM')
      .send({ companyName: 'Blocked' });
    expect(csSettingsWrite.status).toBe(403);

    // 17. Google OAuth/Sheets CSP & status endpoints stay intact
    const adminPageRes = await request(app).get('/api/admin/settings').set(
      'Cookie',
      String(legacyLogin.headers['set-cookie']?.[0] ?? '').split(';')[0]
    );
    expect(adminPageRes.status).toBe(200);
    expect(adminPageRes.headers['content-security-policy']).toContain(
      'https://accounts.google.com/gsi/client'
    );
    expect(adminPageRes.headers['content-security-policy']).toContain(
      'https://sheets.googleapis.com'
    );
    const sheetsStatus = getSheetsMirrorStatus();
    expect(typeof sheetsStatus.configured).toBe('boolean');
  });

  it('18. Enforces DB-level referential integrity on operator_users.auth_user_id (016 triggers) & ba_session_assurance FKs, and matches Postgres DDL', () => {
    const db = getDb();
    const step016 = buildPhase5xAuthSqliteMigrations().find(
      (s) => s.version === '016_better_auth_referential_integrity_and_assurance'
    )!;
    bootstrapPhase5xAuthSchema(db);

    const fkRows = db
      .prepare('PRAGMA foreign_key_list("ba_session_assurance");')
      .all() as { table: string; on_delete: string; on_update: string }[];
    expect(
      fkRows.some(
        (fk) =>
          fk.table === 'ba_session' &&
          fk.on_delete.toUpperCase() === 'CASCADE' &&
          fk.on_update.toUpperCase() === 'CASCADE'
      )
    ).toBe(true);
    expect(
      fkRows.some(
        (fk) =>
          fk.table === 'ba_user' &&
          fk.on_delete.toUpperCase() === 'CASCADE' &&
          fk.on_update.toUpperCase() === 'CASCADE'
      )
    ).toBe(true);

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO "ba_user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt", "twoFactorEnabled")
       VALUES ('ba-ref-1', 'Ref Owner', 'ref.owner@kitasiapbantu.id', 1, ?, ?, 0)`
    ).run(now, now);

    const ownerPasswordHash = 'scrypt$salt$hash';
    db.prepare(
      `INSERT INTO operator_users (id, username, display_name, role, password_hash, is_active, session_version, created_at, updated_at, email, auth_user_id)
       VALUES ('op-ref-1', 'ref.owner', 'Ref Owner', 'administrator', ?, 1, 1, ?, ?, 'ref.owner@kitasiapbantu.id', 'ba-ref-1')`
    ).run(ownerPasswordHash, now, now);

    // Rejects orphan INSERT and orphan UPDATE via SQLite triggers
    expect(() =>
      db
        .prepare(
          `INSERT INTO operator_users (id, username, display_name, role, password_hash, is_active, session_version, created_at, updated_at, email, auth_user_id)
           VALUES ('op-orphan', 'op.orphan', 'Orphan', 'finance', ?, 1, 1, ?, ?, 'orphan@kitasiapbantu.id', 'ba-does-not-exist')`
        )
        .run(ownerPasswordHash, now, now)
    ).toThrow(/FOREIGN KEY constraint failed/i);

    expect(() =>
      db
        .prepare('UPDATE operator_users SET auth_user_id = ? WHERE id = ?')
        .run('ba-missing-target', 'op-ref-1')
    ).toThrow(/FOREIGN KEY constraint failed/i);

    // ON UPDATE CASCADE propagates ba_user.id change cleanly
    db.prepare('PRAGMA foreign_keys = OFF;').run();
    // Temporarily disable triggers? No: update ba_user.id cascades via trg_ba_user_update_cascade_operator (when no child sessions yet)
    db.prepare('PRAGMA foreign_keys = ON;').run();
    db.prepare('UPDATE "ba_user" SET id = ? WHERE id = ?').run('ba-ref-1-renamed', 'ba-ref-1');
    const updatedOp = db
      .prepare('SELECT auth_user_id FROM operator_users WHERE id = ?')
      .get('op-ref-1') as { auth_user_id: string | null };
    expect(updatedOp.auth_user_id).toBe('ba-ref-1-renamed');

    // ON DELETE SET NULL clears operator_users.auth_user_id without deleting the operator row
    db.prepare('DELETE FROM "ba_user" WHERE id = ?').run('ba-ref-1-renamed');
    const nullifiedOp = db
      .prepare('SELECT id, auth_user_id FROM operator_users WHERE id = ?')
      .get('op-ref-1') as { id: string; auth_user_id: string | null } | undefined;
    expect(nullifiedOp?.id).toBe('op-ref-1');
    expect(nullifiedOp?.auth_user_id).toBeNull();

    // Rollback 016 drops triggers & ba_session_assurance without dropping operator_users columns
    rollbackMigrationStep(db, step016);
    expect(isBetterAuthAssuranceSchemaAvailable(db)).toBe(false);
    const colsAfterRollback = (
      db.prepare('PRAGMA table_info(operator_users);').all() as { name: string }[]
    ).map((c) => c.name);
    expect(colsAfterRollback).toEqual(
      expect.arrayContaining(['email', 'auth_user_id', 'must_reset_password', 'mfa_required'])
    );

    // Orphan check blocks 016 precondition when orphan row exists prior to 016
    db.prepare('UPDATE operator_users SET auth_user_id = ? WHERE id = ?').run(
      'ba-orphan-precondition',
      'op-ref-1'
    );
    expect(() => bootstrapPhase5xAuthSchema(db)).toThrow(/orphan/i);

    // Companion Postgres DDL declares matching constraints without mutating core tables
    expect(POSTGRES_PHASE5X_ADDITIVE_DDL).toContain('fk_operator_users_auth_user');
    expect(POSTGRES_PHASE5X_ADDITIVE_DDL).toContain('ON DELETE SET NULL ON UPDATE CASCADE');
    expect(POSTGRES_PHASE5X_ADDITIVE_DDL).toContain('CREATE TABLE IF NOT EXISTS "ba_session_assurance"');
    expect(POSTGRES_PHASE5X_ROLLBACK_DDL).toContain('DROP CONSTRAINT IF EXISTS fk_operator_users_auth_user');
  });

  it('19, 20 & 21. Enforces Passkey MFA assurance policy, TOTP step-up, fresh reauthentication, and active/non-technician identity gating', async () => {
    const db = getDb();
    bootstrapPhase5xAuthSchema(db);
    const seeded = await seedIsolatedBetterAuthUser(db, {
      email: 'passkey.owner@kitasiapbantu.id',
      name: 'Passkey Owner',
      password: 'OwnerPassword#2026',
      twoFactorEnabled: false,
    });

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO operator_users (id, username, display_name, role, password_hash, is_active, session_version, created_at, updated_at, email, auth_user_id, mfa_required)
       VALUES ('op-pk-1', 'pk.owner', 'Passkey Owner', 'owner', 'legacy-unused', 1, 1, ?, ?, ?, ?, 1)`
    ).run(now, now, seeded.email, seeded.userId);

    const app = createApp({ isProd: false, trustProxy: false });
    const passwordAgent = request.agent(app);

    const loginRes = await passwordAgent
      .post('/api/auth/sign-in/email')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ email: seeded.email, password: 'OwnerPassword#2026' });
    expect(loginRes.status).toBe(200);

    // Before TOTP enrollment/verification, Passkey registration MUST be blocked (MFA_ASSURANCE_REQUIRED)
    const preMfaRegOpts = await passwordAgent
      .get('/api/auth/passkey/generate-register-options')
      .set('Host', 'localhost:3000');
    expect(preMfaRegOpts.status).toBe(403);
    expect(preMfaRegOpts.body?.code).toBe('MFA_ASSURANCE_REQUIRED');

    // Enroll TOTP & verify initial code to elevate session MFA assurance
    const enableRes = await passwordAgent
      .post('/api/auth/two-factor/enable')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ password: 'OwnerPassword#2026' });
    expect(enableRes.status).toBe(200);
    const totpURI = String(enableRes.body?.totpURI ?? '');
    expect(totpURI).toContain('otpauth://totp/');

    const verifyTotpEnrollRes = await passwordAgent
      .post('/api/auth/two-factor/verify-totp')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ code: generateTotpFromUri(totpURI) });
    expect(verifyTotpEnrollRes.status).toBe(200);
    expect(verifyTotpEnrollRes.body?.mfaVerified).toBe(true);
    expect(verifyTotpEnrollRes.body?.mfaSatisfied).toBe(true);

    // Mandatory MFA policy blocks disabling two-factor
    const disableMfaRes = await passwordAgent
      .post('/api/auth/two-factor/disable')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ password: 'OwnerPassword#2026' });
    expect(disableMfaRes.status).toBe(403);
    expect(disableMfaRes.body?.code).toBe('MFA_POLICY_MANDATORY');

    // Now MFA + fresh reauth are satisfied: register real ES256 WebAuthn Passkey
    const regOptsRes = await passwordAgent
      .get('/api/auth/passkey/generate-register-options?authenticatorAttachment=platform')
      .set('Host', 'localhost:3000');
    expect(regOptsRes.status).toBe(200);
    const virtualPasskey = createVirtualEs256Passkey();
    const verifyRegRes = await passwordAgent
      .post('/api/auth/passkey/verify-registration')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({
        name: 'Laptop Admin Passkey',
        response: virtualPasskey.buildRegistrationResponse({
          challenge: regOptsRes.body.challenge,
          origin: 'http://localhost:3000',
          rpId: 'localhost',
        }),
      });
    expect(verifyRegRes.status).toBe(200);
    const registeredPasskeyId = String(verifyRegRes.body?.id);
    expect(registeredPasskeyId).toBeTruthy();

    // New agent signs in via Passkey ONLY (with WebAuthn UV=1): must NOT satisfy MFA!
    const passkeyAgent = request.agent(app);
    const authOptsRes = await passkeyAgent
      .get('/api/auth/passkey/generate-authenticate-options')
      .set('Host', 'localhost:3000');
    expect(authOptsRes.status).toBe(200);

    const passkeySignInRes = await passkeyAgent
      .post('/api/auth/passkey/verify-authentication')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({
        response: virtualPasskey.buildAuthenticationResponse({
          challenge: authOptsRes.body.challenge,
          origin: 'http://localhost:3000',
          rpId: 'localhost',
        }),
      });
    expect(passkeySignInRes.status).toBe(200);
    expect(passkeySignInRes.body?.authMethod).toBe('passkey');
    expect(passkeySignInRes.body?.mfaVerified).toBe(false);
    expect(passkeySignInRes.body?.mfaAssuranceRequired).toBe(true);
    expect(passkeySignInRes.body?.requiresMfaStepUp).toBe(true);
    expect(passkeySignInRes.body?.mfaSatisfied).toBe(false);
    expect(passkeySignInRes.body?.userVerificationSatisfiesMfa).toBe(false);

    const preStepUpAssurance = await passkeyAgent
      .get('/api/auth/ksb/session-assurance')
      .set('Host', 'localhost:3000');
    expect(preStepUpAssurance.status).toBe(200);
    expect(preStepUpAssurance.body?.authMethod).toBe('passkey');
    expect(preStepUpAssurance.body?.mfaVerified).toBe(false);
    expect(preStepUpAssurance.body?.mfaSatisfied).toBe(false);

    // Passkey-only session is rejected on MFA-required sensitive endpoints
    for (const checkCall of [
      () => passkeyAgent.get('/api/auth/passkey/list-user-passkeys').set('Host', 'localhost:3000'),
      () => passkeyAgent.get('/api/auth/passkey/generate-register-options').set('Host', 'localhost:3000'),
      () =>
        passkeyAgent
          .post('/api/auth/passkey/update-passkey')
          .set('Host', 'localhost:3000')
          .set('Origin', 'http://localhost:3000')
          .send({ id: registeredPasskeyId, name: 'Bypassed' }),
      () =>
        passkeyAgent
          .post('/api/auth/passkey/delete-passkey')
          .set('Host', 'localhost:3000')
          .set('Origin', 'http://localhost:3000')
          .send({ id: registeredPasskeyId }),
      () =>
        passkeyAgent
          .post('/api/auth/change-password')
          .set('Host', 'localhost:3000')
          .set('Origin', 'http://localhost:3000')
          .send({ currentPassword: 'OwnerPassword#2026', newPassword: 'NewPassword#2026' }),
      () =>
        passkeyAgent
          .post('/api/auth/two-factor/get-totp-uri')
          .set('Host', 'localhost:3000')
          .set('Origin', 'http://localhost:3000')
          .send({ password: 'OwnerPassword#2026' }),
      () =>
        passkeyAgent
          .post('/api/auth/two-factor/generate-backup-codes')
          .set('Host', 'localhost:3000')
          .set('Origin', 'http://localhost:3000')
          .send({ password: 'OwnerPassword#2026' }),
    ]) {
      const blocked = await checkCall();
      expect(blocked.status).toBe(403);
      expect(blocked.body?.code).toBe('MFA_ASSURANCE_REQUIRED');
    }

    // Step up the Passkey session with TOTP -> now passkey_totp satisfies MFA assurance
    const stepUpRes = await passkeyAgent
      .post('/api/auth/two-factor/verify-totp')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ code: generateTotpFromUri(totpURI) });
    expect(stepUpRes.status).toBe(200);
    expect(stepUpRes.body?.authMethod).toBe('passkey_totp');
    expect(stepUpRes.body?.mfaVerified).toBe(true);
    expect(stepUpRes.body?.mfaSatisfied).toBe(true);

    const listPasskeysOk = await passkeyAgent
      .get('/api/auth/passkey/list-user-passkeys')
      .set('Host', 'localhost:3000');
    expect(listPasskeysOk.status).toBe(200);
    expect(Array.isArray(listPasskeysOk.body)).toBe(true);
    expect(listPasskeysOk.body.length).toBe(1);

    // Expire reauthentication (> 10 minutes) -> sensitive mutations require fresh reauth
    const staleIso = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    db.prepare('UPDATE "ba_session_assurance" SET "reauthenticatedAt" = ? WHERE "userId" = ?').run(
      staleIso,
      seeded.userId
    );
    const staleUpdate = await passkeyAgent
      .post('/api/auth/passkey/update-passkey')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ id: registeredPasskeyId, name: 'ShouldRequireReauth' });
    expect(staleUpdate.status).toBe(403);
    expect(staleUpdate.body?.code).toBe('REAUTHENTICATION_REQUIRED');

    // Invalid reauth rejected, valid password reauth restores fresh window
    const badReauth = await passkeyAgent
      .post('/api/auth/ksb/reauthenticate')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ password: 'WrongPassword#2026' });
    expect(badReauth.status).toBe(401);

    const okReauth = await passkeyAgent
      .post('/api/auth/ksb/reauthenticate')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ password: 'OwnerPassword#2026' });
    expect(okReauth.status).toBe(200);
    expect(okReauth.body?.reauthenticated).toBe(true);
    expect(okReauth.body?.assurance?.reauthFresh).toBe(true);

    const renamedPasskey = await passkeyAgent
      .post('/api/auth/passkey/update-passkey')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ id: registeredPasskeyId, name: 'Renamed After Reauth' });
    expect(renamedPasskey.status).toBe(200);
    expect(renamedPasskey.body?.passkey?.name).toBe('Renamed After Reauth');

    // Disabling operator account immediately revokes assurance & blocks Passkey login
    db.prepare('UPDATE operator_users SET is_active = 0 WHERE id = ?').run('op-pk-1');
    const disabledSessionCheck = await passkeyAgent
      .get('/api/auth/ksb/session-assurance')
      .set('Host', 'localhost:3000');
    expect(disabledSessionCheck.status).toBe(403);
    expect(disabledSessionCheck.body?.code).toBe('ACCOUNT_DISABLED');

    const disabledAuthOpts = await request(app)
      .get('/api/auth/passkey/generate-authenticate-options')
      .set('Host', 'localhost:3000');
    const disabledAuthCookie = disabledAuthOpts.headers['set-cookie'] ?? [];
    const disabledPasskeyLogin = await request(app)
      .post('/api/auth/passkey/verify-authentication')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', disabledAuthCookie)
      .send({
        response: virtualPasskey.buildAuthenticationResponse({
          challenge: disabledAuthOpts.body.challenge,
          origin: 'http://localhost:3000',
          rpId: 'localhost',
        }),
      });
    expect(disabledPasskeyLogin.status).toBe(403);
    expect(disabledPasskeyLogin.body?.code).toBe('ACCOUNT_DISABLED');

    // Technician role is also strictly forbidden from admin Passkey authentication
    db.prepare('UPDATE operator_users SET is_active = 1, role = ? WHERE id = ?').run(
      'technician',
      'op-pk-1'
    );
    const techAuthOpts = await request(app)
      .get('/api/auth/passkey/generate-authenticate-options')
      .set('Host', 'localhost:3000');
    const techPasskeyLogin = await request(app)
      .post('/api/auth/passkey/verify-authentication')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', techAuthOpts.headers['set-cookie'] ?? [])
      .send({
        response: virtualPasskey.buildAuthenticationResponse({
          challenge: techAuthOpts.body.challenge,
          origin: 'http://localhost:3000',
          rpId: 'localhost',
        }),
      });
    expect(techPasskeyLogin.status).toBe(403);
    expect(techPasskeyLogin.body?.code).toBe('TECHNICIAN_ROLE_FORBIDDEN');

    // Restore owner role, expire reauth again, verify TOTP reauthentication & passkey revocation
    db.prepare('UPDATE operator_users SET is_active = 1, role = ? WHERE id = ?').run(
      'owner',
      'op-pk-1'
    );
    db.prepare('UPDATE "ba_session_assurance" SET "reauthenticatedAt" = ? WHERE "userId" = ?').run(
      staleIso,
      seeded.userId
    );
    const staleDelete = await passkeyAgent
      .post('/api/auth/passkey/delete-passkey')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ id: registeredPasskeyId });
    expect(staleDelete.status).toBe(403);
    expect(staleDelete.body?.code).toBe('REAUTHENTICATION_REQUIRED');

    const badTotpReauth = await passkeyAgent
      .post('/api/auth/ksb/reauthenticate')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ totpCode: '000000' });
    expect(badTotpReauth.status).toBe(401);

    const okTotpReauth = await passkeyAgent
      .post('/api/auth/ksb/reauthenticate')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ totpCode: generateTotpFromUri(totpURI) });
    expect(okTotpReauth.status).toBe(200);
    expect(okTotpReauth.body?.reauthenticated).toBe(true);
    expect(okTotpReauth.body?.assurance?.mfaVerified).toBe(true);
    expect(okTotpReauth.body?.assurance?.reauthFresh).toBe(true);

    const deletePasskeyOk = await passkeyAgent
      .post('/api/auth/passkey/delete-passkey')
      .set('Host', 'localhost:3000')
      .set('Origin', 'http://localhost:3000')
      .send({ id: registeredPasskeyId });
    expect(deletePasskeyOk.status).toBe(200);
    expect(deletePasskeyOk.body?.status).toBe(true);
  });
});
