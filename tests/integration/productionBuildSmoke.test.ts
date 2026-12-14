import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

async function allocateFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Failed to allocate ephemeral port')));
        return;
      }
      const port = addr.port;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForReady(port: number, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastErr: unknown = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/ready`, {
        headers: { Connection: 'close' },
      });
      if (res.status === 200) {
        const body = (await res.json()) as { ok?: boolean; sqlite?: string };
        if (body.ok === true && body.sqlite === 'ok') return;
      }
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(
    `Compiled server not ready within ${timeoutMs}ms: ${String(lastErr ?? 'timeout')}`
  );
}

describe('Phase 3 Production Server Build Smoke Test (SYS-03)', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
  });

  it('executes compiled dist-server/server.mjs directly with node (no tsx), enforces fail-fast missing secret, serves /api/health & /api/ready, and shuts down cleanly on SIGTERM', async () => {
    const compiledEntry = path.resolve(process.cwd(), 'dist-server', 'server.mjs');
    const distHtml = path.resolve(process.cwd(), 'dist', 'admin.html');
    expect(fs.existsSync(compiledEntry)).toBe(true);
    expect(fs.existsSync(distHtml)).toBe(true);

    // 1. Missing KSB_SESSION_SECRET in production must fail fast with non-zero exit
    const failTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksb-prod-fail-'));
    tempDirs.push(failTempDir);
    const failPort = await allocateFreePort();

    const failEnv: NodeJS.ProcessEnv = {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(failPort),
      KSB_DATA_DIR: failTempDir,
      KSB_TRUST_PROXY: 'false',
    };
    delete failEnv.VITEST;
    delete failEnv.KSB_DISABLE_AUTOSTART;
    delete failEnv.KSB_SESSION_SECRET;
    delete failEnv.BETTER_AUTH_SECRET;
    delete failEnv.BETTER_AUTH_URL;

    const failExitCode = await new Promise<number | null>((resolve) => {
      const proc = spawn(process.execPath, [compiledEntry], {
        cwd: process.cwd(),
        env: failEnv,
        stdio: 'ignore',
      });
      proc.once('exit', (code) => resolve(code));
    });
    expect(failExitCode).not.toBe(0);

    // 2. Valid production env boots directly via `node dist-server/server.mjs`
    const prodTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksb-prod-ok-'));
    tempDirs.push(prodTempDir);
    const prodPort = await allocateFreePort();

    const prodEnv: NodeJS.ProcessEnv = {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(prodPort),
      KSB_DATA_DIR: prodTempDir,
      KSB_TRUST_PROXY: 'false',
      KSB_SESSION_SECRET: 'compiled-prod-smoke-session-secret-0123456789abcdef',
      KSB_ADMIN_PASSCODE: 'CompiledSmoke#2026',
      BETTER_AUTH_SECRET: 'compiled-prod-smoke-ba-secret-0123456789abcdef',
      BETTER_AUTH_URL: 'https://admin.kitasiapbantu.id',
    };
    delete prodEnv.VITEST;
    delete prodEnv.KSB_DISABLE_AUTOSTART;

    const child = spawn(process.execPath, [compiledEntry], {
      cwd: process.cwd(),
      env: prodEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    try {
      await waitForReady(prodPort, 10_000);

      const healthRes = await fetch(`http://127.0.0.1:${prodPort}/api/health`, {
        headers: { 'X-Request-Id': 'smoke-req-001' },
      });
      expect(healthRes.status).toBe(200);
      expect(healthRes.headers.get('x-request-id')).toBe('smoke-req-001');
      expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
      expect(healthRes.headers.get('x-frame-options')).toBe('DENY');
      const healthBody = (await healthRes.json()) as { ok?: boolean };
      expect(healthBody.ok).toBe(true);

      // Malformed JSON payload triggers centralized JSON error handler without leaking stack traces
      const badJsonRes = await fetch(`http://127.0.0.1:${prodPort}/api/public/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"broken": ',
      });
      expect(badJsonRes.status).toBe(400);
      expect(badJsonRes.headers.get('x-request-id')).toBeTruthy();
      const badJsonBody = (await badJsonRes.json()) as { error?: string; requestId?: string };
      expect(badJsonBody.error).toBe('Payload JSON tidak valid.');
      expect(badJsonBody.requestId).toBe(badJsonRes.headers.get('x-request-id'));

      // SYS-05: Direct .html access blocked in production
      const directHtmlRes = await fetch(`http://127.0.0.1:${prodPort}/admin.html`);
      expect(directHtmlRes.status).toBe(404);

      const exitCode = await new Promise<number | null>((resolve, reject) => {
        const timer = setTimeout(() => {
          child.kill('SIGKILL');
          reject(new Error('Compiled server did not exit on SIGTERM within 6000ms'));
        }, 6_000);
        child.once('exit', (code) => {
          clearTimeout(timer);
          resolve(code);
        });
        child.kill('SIGTERM');
      });
      expect(exitCode).toBe(0);
    } finally {
      if (child.exitCode === null) {
        child.kill('SIGKILL');
      }
    }
  });
});
