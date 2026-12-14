import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';

async function allocateFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Failed to resolve ephemeral port')));
        return;
      }
      const port = addr.port;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForServerReady(port: number, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/ready`, {
        headers: { Connection: 'close' },
      });
      if (res.status === 200) {
        const body = (await res.json()) as { ok?: boolean; sqlite?: string };
        if (body.ok === true && body.sqlite === 'ok') {
          return;
        }
      }
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(
    `Server failed to become ready within ${timeoutMs}ms: ${String(lastError ?? 'timeout')}`
  );
}

describe('Phase 2B Finalization: Separate-Process Graceful Shutdown (GAP-07)', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  async function verifySignalShutdown(signal: 'SIGTERM' | 'SIGINT') {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksb-shutdown-'));
    tempDirs.push(tempDir);
    const port = await allocateFreePort();

    const tsxBin = path.resolve(
      process.cwd(),
      'node_modules',
      '.bin',
      process.platform === 'win32' ? 'tsx.cmd' : 'tsx'
    );
    const childEnv: NodeJS.ProcessEnv = {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      KSB_DATA_DIR: tempDir,
      KSB_TRUST_PROXY: 'false',
      KSB_SESSION_SECRET: 'prod-shutdown-session-secret-0123456789abcdef',
      KSB_ADMIN_PASSCODE: 'ShutdownAdmin#2026',
      BETTER_AUTH_SECRET: 'prod-shutdown-ba-secret-0123456789abcdef',
      BETTER_AUTH_URL: 'https://admin.kitasiapbantu.id',
    };
    delete childEnv.VITEST;
    delete childEnv.KSB_DISABLE_AUTOSTART;

    const child = spawn(tsxBin, ['server.ts'], {
      cwd: process.cwd(),
      env: childEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    try {
      await waitForServerReady(port, 12_000);

      const exitPromise = new Promise<{
        code: number | null;
        signal: NodeJS.Signals | null;
      }>((resolve) => {
        child.once('exit', (code, exitSignal) => resolve({ code, signal: exitSignal }));
      });

      child.kill(signal);
      const { code } = await exitPromise;

      expect(code, `Expected clean exit 0 on ${signal}. stderr=${stderr}\nstdout=${stdout}`).toBe(0);
      expect(stdout).toContain('server_listening');
      expect(stdout).toContain('server_shutdown_start');
      expect(stdout).toContain('server_shutdown_complete');

      // Ensure SQLite WAL was checkpointed/truncated and database passes integrity_check
      const dbPath = path.join(tempDir, 'ksb_ops.sqlite');
      const walPath = `${dbPath}-wal`;
      if (fs.existsSync(walPath)) {
        expect(fs.statSync(walPath).size).toBe(0);
      }

      const verifyDb = new DatabaseSync(dbPath, { readOnly: true });
      try {
        const check = verifyDb.prepare('PRAGMA integrity_check;').get() as {
          integrity_check: string;
        };
        expect(check.integrity_check).toBe('ok');
      } finally {
        verifyDb.close();
      }
    } finally {
      if (child.exitCode === null && !child.killed) {
        child.kill('SIGKILL');
      }
    }
  }

  it('stops schedulers, closes HTTP server, checkpoints SQLite, and exits 0 on SIGTERM', async () => {
    await verifySignalShutdown('SIGTERM');
  }, 20_000);

  it('stops schedulers, closes HTTP server, checkpoints SQLite, and exits 0 on SIGINT', async () => {
    await verifySignalShutdown('SIGINT');
  }, 20_000);
});
