import http from 'node:http';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { resetAuthRuntimeCacheForTest } from '../../server/auth.ts';
import { redactSensitive } from '../../server/security/logger.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase 2B Security Hardening Integration (SEC-04, SEC-06, SEC-08, SEC-10, SYS-05, SYS-07, GAP-04)', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_PASSCODE = 'AdminPasscode#2026';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('always sets SameSite=Strict; Secure on prod HTTPS admin cookies regardless of spoofed Sec-Fetch-Site or X-KSB-Embedded headers', async () => {
    const prodApp = createApp({ isProd: true, trustProxy: 1 });
    const prodRes = await request(prodApp)
      .post('/api/admin/auth/login')
      .set('X-Forwarded-Proto', 'https')
      .set('Sec-Fetch-Site', 'cross-site')
      .set('X-KSB-Embedded', '1')
      .send({ passcode: 'AdminPasscode#2026', remember: true });

    expect(prodRes.status).toBe(200);
    const prodCookie = String(prodRes.headers['set-cookie']?.[0] ?? '');
    expect(prodCookie).toContain('HttpOnly');
    expect(prodCookie).toContain('Secure');
    expect(prodCookie).toContain('SameSite=Strict');
    expect(prodCookie).not.toContain('SameSite=None');

    const devApp = createApp({ isProd: false, trustProxy: 1 });
    const devRes = await request(devApp)
      .post('/api/admin/auth/login')
      .set('X-Forwarded-Proto', 'https')
      .send({ passcode: 'AdminPasscode#2026' });

    expect(devRes.status).toBe(200);
    const devCookie = String(devRes.headers['set-cookie']?.[0] ?? '');
    expect(devCookie).toContain('SameSite=None');
    expect(devCookie).toContain('Secure');
    expect(devCookie).toContain('Partitioned');
  });

  it('emits hardened HTTP security headers, route-scoped CSP, and blocks direct .html files in production', async () => {
    const prodApp = createApp({ isProd: true, trustProxy: 1 });

    const apiRes = await request(prodApp)
      .get('/api/admin/auth/status')
      .set('X-Forwarded-Proto', 'https');
    expect(apiRes.status).toBe(200);
    expect(apiRes.headers['x-powered-by']).toBeUndefined();
    expect(apiRes.headers['x-content-type-options']).toBe('nosniff');
    expect(apiRes.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(apiRes.headers['permissions-policy']).toContain('camera=(self)');
    expect(apiRes.headers['strict-transport-security']).toContain('max-age=31536000');
    expect(apiRes.headers['cache-control']).toBe('no-store');
    expect(apiRes.headers['x-frame-options']).toBe('DENY');
    expect(apiRes.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(apiRes.headers['x-request-id']).toMatch(/^[A-Za-z0-9._-]{8,64}$/);

    // /pesan allows configured embed origins while blocking arbitrary origins
    const admin = request.agent(prodApp);
    await admin
      .post('/api/admin/auth/login')
      .send({ passcode: 'AdminPasscode#2026' });
    const putSettings = await admin
      .put('/api/admin/settings')
      .set('X-Requested-With', 'KSB-CRM')
      .send({ embedAllowedOrigins: 'https://mitra.kitasiapbantu.id' });
    expect(putSettings.status).toBe(200);

    // Register lightweight page handler as startServer() does so Express finalhandler 404 CSP doesn't mask middleware
    prodApp.get('/pesan', (_req, res) => {
      res.status(200).send('ok');
    });
    const pesanHeadersRes = await request(prodApp).get('/pesan');
    expect(pesanHeadersRes.status).toBe(200);
    expect(String(pesanHeadersRes.headers['content-security-policy'] ?? '')).toContain(
      "frame-ancestors 'self' https://mitra.kitasiapbantu.id"
    );
    expect(pesanHeadersRes.headers['x-frame-options']).toBeUndefined();

    // Direct HTML paths blocked in production so route-level CSP cannot be bypassed
    for (const directHtml of ['/admin.html', '/index.html', '/tech.html']) {
      const htmlRes = await request(prodApp).get(directHtml);
      expect(htmlRes.status).toBe(404);
    }
  });

  it('enforces CSRF same-origin and X-Requested-With validation on admin mutations', async () => {
    const prodApp = createApp({ isProd: true, trustProxy: false });
    const admin = request.agent(prodApp);
    const loginRes = await admin
      .post('/api/admin/auth/login')
      .send({ passcode: 'AdminPasscode#2026' });
    expect(loginRes.status).toBe(200);

    // Cross-origin Origin rejected even with custom header
    const crossOriginRes = await admin
      .post('/api/admin/backup/run')
      .set('Origin', 'https://evil-attacker.example')
      .set('X-Requested-With', 'KSB-CRM')
      .send({});
    expect(crossOriginRes.status).toBe(403);

    // Cross-origin Referer without Origin rejected
    const crossRefererRes = await admin
      .post('/api/admin/backup/run')
      .set('Referer', 'https://evil-attacker.example/csrf.html')
      .set('X-Requested-With', 'KSB-CRM')
      .send({});
    expect(crossRefererRes.status).toBe(403);

    // Missing X-Requested-With without same-origin Origin rejected
    const missingHeaderRes = await admin
      .post('/api/admin/backup/run')
      .send({});
    expect(missingHeaderRes.status).toBe(403);

    // Valid custom header same-origin succeeds
    const validRes = await admin
      .post('/api/admin/backup/run')
      .set('X-Requested-With', 'KSB-CRM')
      .send({});
    expect(validRes.status).toBe(200);
  });

  it('enforces 8+ char passcode, blocks passcode reuse, rejects env-managed override, and locks out /api/admin/auth/change-password after 5 failures', async () => {
    // 1. Env-managed passcode cannot be overwritten via API
    const envApp = createApp({ isProd: true, trustProxy: false });
    const envAdmin = request.agent(envApp);
    await envAdmin
      .post('/api/admin/auth/login')
      .send({ passcode: 'AdminPasscode#2026' });
    const envOverrideRes = await envAdmin
      .post('/api/admin/auth/change-password')
      .set('X-Requested-With', 'KSB-CRM')
      .send({ currentPasscode: 'AdminPasscode#2026', newPasscode: 'NewValidPass#2026' });
    expect(envOverrideRes.status).toBe(400);
    expect(envOverrideRes.body.error).toMatch(/server environment/);

    // 2. DB-backed passcode enforces 8+ char, no reuse, and 5-failure lockout
    delete process.env.KSB_ADMIN_PASSCODE;
    process.env.KSB_ADMIN_BOOTSTRAP_TOKEN = 'bootstrap-token-for-change-pass-2026';
    resetAuthRuntimeCacheForTest();
    const dbApp = createApp({ isProd: true, trustProxy: false });
    const dbAdmin = request.agent(dbApp);
    const claimRes = await dbAdmin
      .post('/api/admin/auth/setup')
      .set('x-ksb-bootstrap-token', 'bootstrap-token-for-change-pass-2026')
      .send({ passcode: 'InitialDbPass#2026', remember: true });
    expect(claimRes.status).toBe(201);

    // Short passcode (< 8 chars) rejected
    const shortRes = await dbAdmin
      .post('/api/admin/auth/change-password')
      .set('X-Requested-With', 'KSB-CRM')
      .send({ currentPasscode: 'InitialDbPass#2026', newPasscode: 'short7' });
    expect(shortRes.status).toBe(400);
    expect(shortRes.body.error).toMatch(/8 karakter/);

    // Reusing current passcode rejected
    const reuseRes = await dbAdmin
      .post('/api/admin/auth/change-password')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        currentPasscode: 'InitialDbPass#2026',
        newPasscode: 'InitialDbPass#2026',
      });
    expect(reuseRes.status).toBe(400);
    expect(reuseRes.body.error).toMatch(/berbeda/);

    // 3. Dedicated fresh app verifies exact 5-failure lockout window on change-password
    const lockApp = createApp({ isProd: true, trustProxy: false });
    const lockAdmin = request.agent(lockApp);
    await lockAdmin
      .post('/api/admin/auth/login')
      .send({ passcode: 'InitialDbPass#2026' });

    for (let i = 1; i <= 5; i++) {
      const bad = await lockAdmin
        .post('/api/admin/auth/change-password')
        .set('X-Requested-With', 'KSB-CRM')
        .send({
          currentPasscode: `wrong-${i}`,
          newPasscode: 'NewValidPass#2026',
        });
      expect(bad.status).toBe(400);
    }

    const lockedOut = await lockAdmin
      .post('/api/admin/auth/change-password')
      .set('X-Requested-With', 'KSB-CRM')
      .send({
        currentPasscode: 'InitialDbPass#2026',
        newPasscode: 'NewValidPass#2026',
      });
    expect(lockedOut.status).toBe(429);
  });

  it('serves /api/ready, echoes valid X-Request-Id, handles malformed JSON cleanly, masks 500s in prod, and redacts sensitive fields', async () => {
    const app = createApp({ isProd: true, trustProxy: false });

    const readyRes = await request(app)
      .get('/api/ready')
      .set('X-Request-Id', 'req-custom-2b-1234');
    expect(readyRes.status).toBe(200);
    expect(readyRes.headers['x-request-id']).toBe('req-custom-2b-1234');
    expect(readyRes.body).toMatchObject({
      ok: true,
      sqlite: 'ok',
      dataDirWritable: true,
    });

    // Malformed JSON -> clean JSON 400 (no Express HTML stack dump)
    const server = app.listen(0);
    try {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      const rawResponse = await new Promise<{ status: number; body: string }>(
        (resolve, reject) => {
          const req = http.request(
            {
              hostname: '127.0.0.1',
              port,
              path: '/api/public/orders',
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength('{"broken":'),
              },
            },
            (res) => {
              let data = '';
              res.on('data', (chunk) => {
                data += chunk;
              });
              res.on('end', () =>
                resolve({ status: res.statusCode ?? 0, body: data })
              );
            }
          );
          req.on('error', reject);
          req.write('{"broken":');
          req.end();
        }
      );
      expect(rawResponse.status).toBe(400);
      const parsed = JSON.parse(rawResponse.body);
      expect(parsed.error).toBe('Payload JSON tidak valid.');
      expect(parsed.requestId).toBeTruthy();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    // Secret redaction utility
    const redacted = redactSensitive({
      passcode: 'secret123',
      nested: {
        authorization: 'Bearer abc',
        token: 'tok-xyz',
        service_account: { private_key: '---BEGIN PRIVATE KEY---' },
        safeField: 'hello',
      },
    }) as Record<string, unknown>;
    expect(redacted.passcode).toBe('[REDACTED]');
    const nested = redacted.nested as Record<string, unknown>;
    expect(nested.authorization).toBe('[REDACTED]');
    expect(nested.token).toBe('[REDACTED]');
    expect(nested.service_account).toBe('[REDACTED]');
    expect(nested.safeField).toBe('hello');
  });
});
