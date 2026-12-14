import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('SEC-02 Integration: First-Boot Admin Takeover Prevention', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('fails fast in production when required secrets or canonical URL are missing', () => {
    expect(() => createApp({ isProd: true })).toThrow(/KSB_SESSION_SECRET/);

    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    expect(() => createApp({ isProd: true })).toThrow(/KSB_ADMIN_BOOTSTRAP_TOKEN/);

    process.env.KSB_ADMIN_BOOTSTRAP_TOKEN = 'one-time-bootstrap-secret-2026';
    expect(() => createApp({ isProd: true })).toThrow(/BETTER_AUTH_SECRET/);

    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    expect(() => createApp({ isProd: true })).toThrow(/BETTER_AUTH_URL/);
  });

  it('rejects anonymous or invalid-token setup in production, permits single authorized bootstrap, and rejects subsequent attempts', async () => {
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_BOOTSTRAP_TOKEN = 'one-time-bootstrap-secret-2026';
    process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
    process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';

    const app = createApp({ isProd: true, trustProxy: false });

    const initialStatus = await request(app).get('/api/admin/auth/status');
    expect(initialStatus.status).toBe(200);
    expect(initialStatus.body).toEqual({
      authenticated: false,
      needsSetup: true,
      requiresBootstrapToken: true,
    });

    // Anonymous setup without bootstrap token -> 403
    const anonSetup = await request(app)
      .post('/api/admin/auth/setup')
      .send({ passcode: 'Attacker123!' });
    expect(anonSetup.status).toBe(403);

    // Wrong bootstrap token -> 403
    const wrongSetup = await request(app)
      .post('/api/admin/auth/setup')
      .set('x-ksb-bootstrap-token', 'wrong-bootstrap-token')
      .send({ passcode: 'Attacker123!' });
    expect(wrongSetup.status).toBe(403);

    // Valid authorized bootstrap works once -> 201 + HttpOnly cookie
    const validSetup = await request(app)
      .post('/api/admin/auth/setup')
      .set('x-ksb-bootstrap-token', 'one-time-bootstrap-secret-2026')
      .send({ passcode: 'OwnerPasscode#2026', remember: true });
    expect(validSetup.status).toBe(201);
    expect(validSetup.body.ok).toBe(true);
    const setCookieHeader = String(validSetup.headers['set-cookie']?.[0] ?? '');
    expect(setCookieHeader).toContain('ksb_admin_session=');
    expect(setCookieHeader).toContain('HttpOnly');

    // Subsequent setup attempts even WITH the valid bootstrap token -> 409
    const replaySetup = await request(app)
      .post('/api/admin/auth/setup')
      .set('x-ksb-bootstrap-token', 'one-time-bootstrap-secret-2026')
      .send({ passcode: 'AnotherPasscode#2026' });
    expect(replaySetup.status).toBe(409);

    // Subsequent status no longer needs setup
    const afterStatus = await request(app).get('/api/admin/auth/status');
    expect(afterStatus.body).toEqual({
      authenticated: false,
      needsSetup: false,
      requiresBootstrapToken: false,
    });

    // Owner can log in with the claimed passcode
    const loginOk = await request(app)
      .post('/api/admin/auth/login')
      .send({ passcode: 'OwnerPasscode#2026' });
    expect(loginOk.status).toBe(200);
  });

  it('preserves legitimate local non-production initial setup without requiring bootstrap token', async () => {
    const app = createApp({ isProd: false, trustProxy: false });

    const status = await request(app).get('/api/admin/auth/status');
    expect(status.status).toBe(200);
    expect(status.body).toEqual({
      authenticated: false,
      needsSetup: true,
      requiresBootstrapToken: false,
    });

    const devSetup = await request(app)
      .post('/api/admin/auth/setup')
      .send({ passcode: 'LocalDevPass123' });
    expect(devSetup.status).toBe(201);

    // Second setup still rejected once initialized
    const secondSetup = await request(app)
      .post('/api/admin/auth/setup')
      .send({ passcode: 'OverridePass123' });
    expect(secondSetup.status).toBe(409);
  });
});
