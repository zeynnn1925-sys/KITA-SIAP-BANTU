import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveBetterAuthBaseUrl } from '../../server/auth/betterAuth.ts';
import {
  startDailyBackupScheduler,
  stopDailyBackupScheduler,
} from '../../server/db/backup.ts';
import { getDb } from '../../server/db/database.ts';
import { enqueueSheetsSync } from '../../server/integrations/googleSheetsMirror.ts';
import { logEvent, redactSensitive } from '../../server/security/logger.ts';
import { redactSecretsInString } from '../../server/security/redaction.ts';
import {
  resolveRequestLogLevelConfig,
  resolveStorageProviderMode,
} from '../../server/security/startupConfig.ts';
import { detectSecretExposure } from '../../server/sentinel/sanitizer.ts';
import { type IsolatedTestEnv, setupIsolatedTestEnv } from '../helpers/testEnv.ts';

const SYNTHETIC_HEX_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const SYNTHETIC_B64_KEY = 'c3ludGhldGljLWJhY2t1cC1rZXktMzItYnl0ZXMtc2E=';
const SYNTHETIC_RAW_KEY = 'syn-backup-passphrase-rotation-0123456789';
const SYNTHETIC_PARTNER_B64 = 'cGFydG5lci1zeW50aGV0aWMtYmFja3VwLWtleS0zMmI=';

describe('Phase D1: Backup Keyring Redaction & Complete Structured Logger Migration', () => {
  let envHandle: IsolatedTestEnv;
  const capturedStdout: string[] = [];
  const capturedStderr: string[] = [];
  let savedPartnerKeys: string | undefined;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    capturedStdout.length = 0;
    capturedStderr.length = 0;
    savedPartnerKeys = process.env.KSB_PARTNER_ENCRYPTION_KEYS;
    delete process.env.KSB_PARTNER_ENCRYPTION_KEYS;

    vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      capturedStdout.push(args.map((a) => String(a)).join(' '));
    });
    vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
      capturedStderr.push(args.map((a) => String(a)).join(' '));
    });
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      capturedStderr.push(args.map((a) => String(a)).join(' '));
    });
  });

  afterEach(() => {
    stopDailyBackupScheduler();
    vi.restoreAllMocks();
    if (savedPartnerKeys === undefined) delete process.env.KSB_PARTNER_ENCRYPTION_KEYS;
    else process.env.KSB_PARTNER_ENCRYPTION_KEYS = savedPartnerKeys;
    envHandle.cleanup();
  });

  it('1. Redacts KSB_BACKUP_ENCRYPTION_KEYS keyring entries, hex/base64 prefixes, raw payloads, and discovered *_ENCRYPTION_KEYS', () => {
    const keyring = `k2:hex:${SYNTHETIC_HEX_KEY},k1:base64:${SYNTHETIC_B64_KEY},k0:${SYNTHETIC_RAW_KEY}`;
    process.env.KSB_BACKUP_ENCRYPTION_KEYS = keyring;
    process.env.KSB_BACKUP_ENCRYPTION_KEY = `hex:${SYNTHETIC_HEX_KEY}`;
    process.env.KSB_PARTNER_ENCRYPTION_KEYS = `p1:base64:${SYNTHETIC_PARTNER_B64}`;

    const dirtySamples = [
      `full=${keyring}`,
      `entryHex=k2:hex:${SYNTHETIC_HEX_KEY} keyspecHex=hex:${SYNTHETIC_HEX_KEY} rawHex=${SYNTHETIC_HEX_KEY}`,
      `entryB64=k1:base64:${SYNTHETIC_B64_KEY} keyspecB64=base64:${SYNTHETIC_B64_KEY} rawB64=${SYNTHETIC_B64_KEY}`,
      `rawEntry=k0:${SYNTHETIC_RAW_KEY} rawPass=${SYNTHETIC_RAW_KEY}`,
      `partnerRaw=${SYNTHETIC_PARTNER_B64}`,
    ];

    const forbiddenSegments = [
      keyring,
      `k2:hex:${SYNTHETIC_HEX_KEY}`,
      `hex:${SYNTHETIC_HEX_KEY}`,
      SYNTHETIC_HEX_KEY,
      `k1:base64:${SYNTHETIC_B64_KEY}`,
      `base64:${SYNTHETIC_B64_KEY}`,
      SYNTHETIC_B64_KEY,
      `k0:${SYNTHETIC_RAW_KEY}`,
      SYNTHETIC_RAW_KEY,
      `p1:base64:${SYNTHETIC_PARTNER_B64}`,
      SYNTHETIC_PARTNER_B64,
    ];

    for (const sample of dirtySamples) {
      expect(detectSecretExposure(sample).exposed).toBe(true);
      const scrubbed = redactSecretsInString(sample);
      for (const secret of forbiddenSegments) {
        expect(scrubbed).not.toContain(secret);
      }
    }

    const structuredRedacted = redactSensitive({
      backupEncryptionKeys: 'inline-secret-not-in-env-0123456789abcdef',
      nested: {
        error: new Error(`Keyring error: ${SYNTHETIC_HEX_KEY} / ${SYNTHETIC_B64_KEY}`),
      },
    });
    const serialized = JSON.stringify(structuredRedacted);
    expect(serialized).toContain('"backupEncryptionKeys":"[REDACTED]"');
    expect(serialized).not.toContain('inline-secret-not-in-env-0123456789abcdef');
    expect(serialized).not.toContain(SYNTHETIC_HEX_KEY);
    expect(serialized).not.toContain(SYNTHETIC_B64_KEY);
  });

  it('2. Routes startDailyBackupScheduler failures through critical structured logEvent even under KSB_REQUEST_LOG_LEVEL=silent', () => {
    process.env.KSB_REQUEST_LOG_LEVEL = 'silent';
    process.env.KSB_BACKUP_ENCRYPTION_KEYS = `k2:hex:${SYNTHETIC_HEX_KEY}`;

    // Trigger real filesystem failure inside the isolated temp data directory
    fs.writeFileSync(path.join(envHandle.tempDir, 'backups'), 'blocker-file', 'utf8');
    startDailyBackupScheduler();

    expect(capturedStderr.length).toBeGreaterThanOrEqual(1);
    const parsedInitial = JSON.parse(capturedStderr[0]) as Record<string, unknown>;
    expect(parsedInitial.level).toBe('error');
    expect(parsedInitial.channel).toBe('critical');
    expect(parsedInitial.event).toBe('daily_backup_failed');
    expect(parsedInitial.stage).toBe('initial');

    // Also verify default channel mapping & secret scrubbing on Error objects
    logEvent('error', 'daily_backup_failed', {
      stage: 'periodic',
      error: new Error(`Key fail k2:hex:${SYNTHETIC_HEX_KEY} raw=${SYNTHETIC_RAW_KEY}`),
    });
    const parsedPeriodic = JSON.parse(
      capturedStderr[capturedStderr.length - 1]
    ) as Record<string, unknown>;
    expect(parsedPeriodic.channel).toBe('critical');
    expect(parsedPeriodic.event).toBe('daily_backup_failed');
    expect(JSON.stringify(parsedPeriodic)).not.toContain(SYNTHETIC_HEX_KEY);
  });

  it('3. Routes enqueueSheetsSync DB errors through redacted structured logEvent without breaking normal enqueue', () => {
    const db = getDb();

    // Normal enqueue continues writing cleanly to sheets_sync_queue
    enqueueSheetsSync('sync_order', 'ord-d1-ok', { action: 'create' });
    const countRow = db
      .prepare('SELECT COUNT(*) AS cnt FROM sheets_sync_queue WHERE order_id = ?')
      .get('ord-d1-ok') as { cnt: number };
    expect(countRow.cnt).toBe(1);
    expect(capturedStderr.length).toBe(0);

    // Induce failure in isolated temp DB by dropping queue table + leaking a synthetic secret into sqlite trigger/table error
    process.env.KSB_BACKUP_ENCRYPTION_KEYS = `k1:base64:${SYNTHETIC_B64_KEY}`;
    db.exec('DROP TABLE sheets_sync_queue;');
    db.exec(
      `CREATE TABLE sheets_sync_queue (id INTEGER PRIMARY KEY, order_id TEXT, operation TEXT, payload_json TEXT, status TEXT, attempts INTEGER, next_retry_at TEXT, last_error TEXT, created_at TEXT, updated_at TEXT);
       CREATE TRIGGER fail_sheets_queue BEFORE INSERT ON sheets_sync_queue BEGIN
         SELECT RAISE(ABORT, 'Queue failed with key ${SYNTHETIC_B64_KEY}');
       END;`
    );

    enqueueSheetsSync('sync_order', 'ord-d1-err', { action: 'update' });
    expect(capturedStderr.length).toBe(1);
    const parsed = JSON.parse(capturedStderr[0]) as Record<string, unknown>;
    expect(parsed.level).toBe('error');
    expect(parsed.channel).toBe('lifecycle');
    expect(parsed.event).toBe('sheets_queue_enqueue_failed');
    expect(parsed.operation).toBe('sync_order');
    expect(parsed.orderId).toBe('ord-d1-err');
    expect(JSON.stringify(parsed)).not.toContain(SYNTHETIC_B64_KEY);
  });

  it('4. Emits structured JSON for startupConfig and betterAuth warnings without circular recursion', () => {
    process.env.KSB_REQUEST_LOG_LEVEL = 'unrecognized_mode';
    process.env.KSB_STORAGE_PROVIDER = 'unknown_backend';
    process.env.PUBLIC_APP_URL = 'https://legacy-ignored.example.com';

    expect(resolveRequestLogLevelConfig(false)).toEqual({ level: 'info', explicit: false });
    expect(resolveRequestLogLevelConfig(false)).toEqual({ level: 'info', explicit: false });
    expect(resolveStorageProviderMode(false)).toBe('local');
    expect(resolveBetterAuthBaseUrl(false)).toBe('http://localhost:3000');

    expect(capturedStderr.length).toBe(3);
    const entries = capturedStderr.map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(entries[0]).toMatchObject({
      level: 'warn',
      channel: 'lifecycle',
      event: 'startup_config_warning',
      dedupeKey: 'KSB_REQUEST_LOG_LEVEL:unrecognized_mode',
    });
    expect(entries[1]).toMatchObject({
      level: 'warn',
      channel: 'lifecycle',
      event: 'startup_config_warning',
      dedupeKey: 'KSB_STORAGE_PROVIDER:unknown_backend',
    });
    expect(entries[2]).toMatchObject({
      level: 'warn',
      channel: 'lifecycle',
      event: 'deprecated_public_app_url',
    });
  });
});
