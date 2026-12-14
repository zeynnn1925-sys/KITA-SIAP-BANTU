import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const capturedGeminiRequests: Array<{ model: string; contents: string }> = [];

vi.mock('@google/genai', () => {
  class MockGoogleGenAI {
    models = {
      generateContent: vi.fn(async (req: { model: string; contents: string }) => {
        capturedGeminiRequests.push({
          model: req.model,
          contents: String(req.contents ?? ''),
        });
        return {
          text: JSON.stringify({
            rootCause: 'Gangguan koneksi sementara berhasil dianalisis tanpa membocorkan kredensial.',
            confidence: 'HIGH',
            severityRecommendation: 'MEDIUM',
            businessImpact: 'Operasional utama tetap berjalan.',
            recommendedAction: 'none',
            reasoningSummary: 'Payload aman untuk triase.',
          }),
        };
      }),
    };
  }
  return {
    GoogleGenAI: MockGoogleGenAI,
    Type: { OBJECT: 'OBJECT', STRING: 'STRING' },
  };
});

import express, { type NextFunction, type Request, type Response } from 'express';
import { recordRbacSecurityAuditEvent } from '../../server/auth.ts';
import { getDb } from '../../server/db/database.ts';
import {
  logEvent,
  redactSensitive,
  requestCorrelationMiddleware,
} from '../../server/security/logger.ts';
import { redactSecretsInString } from '../../server/security/redaction.ts';
import {
  diagnoseIncidentWithSentinel,
  resetHourlyAiCallTrackerForTest,
} from '../../server/sentinel/aiDiagnosisEngine.ts';
import { dispatchIncidentNotification } from '../../server/sentinel/notificationService.ts';
import {
  enqueueRetryJob,
  processRetryQueueTick,
} from '../../server/sentinel/reliability.ts';
import { runRemediationPipeline } from '../../server/sentinel/remediationExecutor.ts';
import {
  detectSecretExposure,
  sanitizeEvidenceObject,
  sanitizeTelemetryString,
} from '../../server/sentinel/sanitizer.ts';
import { recordSecurityAlert } from '../../server/sentinel/securityDetector.ts';
import { reportAndHandleIncident } from '../../server/sentinel/sentinelCoordinator.ts';
import {
  appendSentinelAuditTrail,
  listDeadLetterJobs,
  listIncidents,
  listNotifications,
  listRemediations,
  listSecurityAlerts,
  listSentinelAuditTrail,
} from '../../server/sentinel/sentinelStore.ts';
import { type IsolatedTestEnv, setupIsolatedTestEnv } from '../helpers/testEnv.ts';

const SYNTHETIC_SECRETS = {
  betterAuthSecret: 'syn_ba_secret_9a8b7c6d5e4f3a2b1c0d9e8f',
  betterAuthRotated: 'syn_ba_rotated_11223344556677889900aabb',
  bootstrapToken: 'syn_boot_tok_778899aabbccddeeff',
  sessionSecret: 'syn_sess_sec_00112233445566778899',
  backupKey: 'syn_backup_key_ffeeddccbbaa99887766',
  geminiKey: 'AIzaSySyntheticGeminiTestKey0123456789abcd',
  oauthAccess: 'ya29.a0SyntheticOAuthAccessToken9876543210xyz',
  oauthRefresh: '1//0gSyntheticOAuthRefreshToken1234567890abc',
  bearerJwt: 'syn.jwt.header.payload.signatureXYZ987',
  basicCreds: 'YWRtaW46U3ludGhldGljQmFzaWNQYXNzMTIz',
  sessionCookie: 'ksb_ba_syn_cookie_val_9988776655',
  adminCookie: 'ksb_admin_syn_cookie_4433221100',
  dbPassword: 'SynPgPassWord#2026',
  dbUrl: 'postgresql://ksb_app:SynPgPassWord#2026@10.20.30.40:5432/ksb_prod?sslmode=require',
  saPrivateKeyId: 'syn_key_id_abc123def456789',
  saPrivateKeyPem:
    '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCtestSyntheticKey\n-----END PRIVATE KEY-----',
  gcsPrivateKeyPem:
    '-----BEGIN RSA PRIVATE KEY-----\\nMIIEowIBAAKCAQEAtestSyntheticGcsEscapedKeyLine\\n-----END RSA PRIVATE KEY-----',
  telegramToken: '987654321:AASyntheticTelegramBotTokenSecretValueXYZ',
  webhookUrl: 'https://hooks.slack.com/services/T000SYN/B000SYN/SyntheticSlackSecret99',
  emailRelayUrl: 'https://relay.internal.example/send?api_key=syn_relay_key_776655',
  totpSecret: 'JBSWY3DPEHPK3PXPSYN',
  otpValue: '492817',
  backupCode1: 'SYN-BK-1122',
  backupCode2: 'SYN-BK-3344',
  recoveryCode: 'SYN-RC-8899-0011',
  discoveredSecret: 'syn_discovered_custom_partner_token_4455',
};

const EXTRA_ENV_KEYS = [
  'BETTER_AUTH_SECRETS',
  'GOOGLE_SERVICE_ACCOUNT_JSON',
  'KSB_GCS_CREDENTIALS_JSON',
  'DATABASE_URL',
  'KSB_SENTINEL_TELEGRAM_BOT_TOKEN',
  'KSB_SENTINEL_TELEGRAM_CHAT_ID',
  'KSB_SENTINEL_WEBHOOK_URL',
  'KSB_SENTINEL_EMAIL_RELAY_URL',
  'KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED',
  'GEMINI_API_KEY',
  'KSB_CUSTOM_PARTNER_TOKEN',
] as const;

describe('Phase C: Hardened Logger Redaction, Sentinel Sanitization & Critical Telemetry', () => {
  let envHandle: IsolatedTestEnv;
  const savedExtraEnv = new Map<string, string | undefined>();
  const capturedStdout: string[] = [];
  const capturedStderr: string[] = [];
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
    capturedGeminiRequests.length = 0;
    capturedStdout.length = 0;
    capturedStderr.length = 0;
    resetHourlyAiCallTrackerForTest();

    for (const k of EXTRA_ENV_KEYS) {
      savedExtraEnv.set(k, process.env[k]);
      delete process.env[k];
    }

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
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
    for (const k of EXTRA_ENV_KEYS) {
      const prev = savedExtraEnv.get(k);
      if (prev === undefined) delete process.env[k];
      else process.env[k] = prev;
    }
    envHandle.cleanup();
  });

  function assertNoRawSecrets(serializedOutput: string, forbiddenSecrets: string[]): void {
    for (const secret of forbiddenSecrets) {
      expect(serializedOutput).not.toContain(secret);
    }
  }

  it('1. Deeply redacts nested objects, arrays, circular refs, and NEVER mutates original objects', () => {
    const originalPayload: Record<string, unknown> = {
      user: 'admin',
      nested: {
        backupCodes: [SYNTHETIC_SECRETS.backupCode1, SYNTHETIC_SECRETS.backupCode2],
        recoveryCode: SYNTHETIC_SECRETS.recoveryCode,
        totp: SYNTHETIC_SECRETS.totpSecret,
        otp: SYNTHETIC_SECRETS.otpValue,
        oauth: {
          access_token: SYNTHETIC_SECRETS.oauthAccess,
          refresh_token: SYNTHETIC_SECRETS.oauthRefresh,
        },
      },
      headers: [
        `Authorization: Bearer ${SYNTHETIC_SECRETS.bearerJwt}`,
        `Cookie: ksb_admin_session=${SYNTHETIC_SECRETS.adminCookie}; ksb_ba.session_token=${SYNTHETIC_SECRETS.sessionCookie}`,
      ],
    };
    originalPayload.self = originalPayload;

    const redacted = redactSensitive(originalPayload) as Record<string, unknown>;

    // Original object stays completely intact (including circular pointer & raw values)
    expect(originalPayload.self).toBe(originalPayload);
    expect((originalPayload.nested as Record<string, unknown>).recoveryCode).toBe(
      SYNTHETIC_SECRETS.recoveryCode
    );
    expect((originalPayload.nested as Record<string, unknown>).totp).toBe(
      SYNTHETIC_SECRETS.totpSecret
    );

    expect(redacted.self).toBe('[CIRCULAR]');
    const nested = redacted.nested as Record<string, unknown>;
    expect(nested.backupCodes).toBe('[REDACTED]');
    expect(nested.recoveryCode).toBe('[REDACTED]');
    expect(nested.totp).toBe('[REDACTED]');
    expect(nested.otp).toBe('[REDACTED]');
    expect(nested.oauth).toEqual({
      access_token: '[REDACTED]',
      refresh_token: '[REDACTED]',
    });

    const serialized = JSON.stringify(redacted);
    assertNoRawSecrets(serialized, [
      SYNTHETIC_SECRETS.backupCode1,
      SYNTHETIC_SECRETS.backupCode2,
      SYNTHETIC_SECRETS.recoveryCode,
      SYNTHETIC_SECRETS.totpSecret,
      SYNTHETIC_SECRETS.otpValue,
      SYNTHETIC_SECRETS.oauthAccess,
      SYNTHETIC_SECRETS.oauthRefresh,
      SYNTHETIC_SECRETS.bearerJwt,
      SYNTHETIC_SECRETS.adminCookie,
      SYNTHETIC_SECRETS.sessionCookie,
    ]);
  });

  it('2. Sanitizes Error.message, Error.stack, Error.cause, and custom non-enumerable properties', () => {
    const rootCause = new Error(
      `OAuth failed with refresh_token=${SYNTHETIC_SECRETS.oauthRefresh} and url=https://api.example.com/cb?access_token=${SYNTHETIC_SECRETS.oauthAccess}&recoveryCode=${SYNTHETIC_SECRETS.recoveryCode}`
    );
    const err = new Error(
      `DB connect failed: ${SYNTHETIC_SECRETS.dbUrl} Authorization: Basic ${SYNTHETIC_SECRETS.basicCreds}`,
      { cause: rootCause }
    );
    Object.defineProperty(err, 'stack', {
      value: `Error: DB connect failed\n    at connect (${SYNTHETIC_SECRETS.dbUrl})\n    at auth (Bearer ${SYNTHETIC_SECRETS.bearerJwt})`,
      enumerable: false,
      configurable: true,
    });
    Object.defineProperty(err, 'nonEnumerableContext', {
      value: `otpauth://totp/KSB:admin@example.com?secret=${SYNTHETIC_SECRETS.totpSecret}&issuer=KSB Set-Cookie: ksb_ba.session_token=${SYNTHETIC_SECRETS.sessionCookie}; HttpOnly`,
      enumerable: false,
      configurable: true,
    });

    const redacted = redactSensitive(err) as Record<string, unknown>;
    expect(redacted.name).toBe('Error');
    expect(typeof redacted.message).toBe('string');
    expect(typeof redacted.stack).toBe('string');
    expect(typeof redacted.nonEnumerableContext).toBe('string');
    expect(redacted.cause).toBeTruthy();

    const serialized = JSON.stringify(redacted);
    assertNoRawSecrets(serialized, [
      SYNTHETIC_SECRETS.dbPassword,
      SYNTHETIC_SECRETS.basicCreds,
      SYNTHETIC_SECRETS.bearerJwt,
      SYNTHETIC_SECRETS.oauthRefresh,
      SYNTHETIC_SECRETS.oauthAccess,
      SYNTHETIC_SECRETS.recoveryCode,
      SYNTHETIC_SECRETS.totpSecret,
      SYNTHETIC_SECRETS.sessionCookie,
    ]);
  });

  it('3. Redacts PEM private keys (multiline & escaped), service account JSONs, DB URLs, Telegram tokens, webhook URLs, and all runtime env secrets', () => {
    process.env.BETTER_AUTH_SECRET = SYNTHETIC_SECRETS.betterAuthSecret;
    process.env.BETTER_AUTH_SECRETS = `1:${SYNTHETIC_SECRETS.betterAuthRotated},2:${SYNTHETIC_SECRETS.betterAuthSecret}`;
    process.env.KSB_ADMIN_BOOTSTRAP_TOKEN = SYNTHETIC_SECRETS.bootstrapToken;
    process.env.KSB_SESSION_SECRET = SYNTHETIC_SECRETS.sessionSecret;
    process.env.KSB_BACKUP_ENCRYPTION_KEY = SYNTHETIC_SECRETS.backupKey;
    process.env.GEMINI_API_KEY = SYNTHETIC_SECRETS.geminiKey;
    process.env.DATABASE_URL = SYNTHETIC_SECRETS.dbUrl;
    process.env.KSB_SENTINEL_TELEGRAM_BOT_TOKEN = SYNTHETIC_SECRETS.telegramToken;
    process.env.KSB_SENTINEL_WEBHOOK_URL = SYNTHETIC_SECRETS.webhookUrl;
    process.env.KSB_SENTINEL_EMAIL_RELAY_URL = SYNTHETIC_SECRETS.emailRelayUrl;
    process.env.KSB_CUSTOM_PARTNER_TOKEN = SYNTHETIC_SECRETS.discoveredSecret;
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON = JSON.stringify({
      type: 'service_account',
      client_email: 'sheets-bot@ksb-test.iam.gserviceaccount.com',
      private_key_id: SYNTHETIC_SECRETS.saPrivateKeyId,
      private_key: SYNTHETIC_SECRETS.saPrivateKeyPem,
    });
    process.env.KSB_GCS_CREDENTIALS_JSON = JSON.stringify({
      type: 'service_account',
      private_key_id: 'gcs_key_id_synthetic_999',
      private_key: SYNTHETIC_SECRETS.gcsPrivateKeyPem,
      client_secret: 'gcs_client_secret_synthetic_888',
    });

    const dirtySamples = [
      `Env leak BA=${SYNTHETIC_SECRETS.betterAuthSecret} rotated=${SYNTHETIC_SECRETS.betterAuthRotated} boot=${SYNTHETIC_SECRETS.bootstrapToken}`,
      `Session=${SYNTHETIC_SECRETS.sessionSecret} backup=${SYNTHETIC_SECRETS.backupKey} gemini=${SYNTHETIC_SECRETS.geminiKey}`,
      `Custom=${SYNTHETIC_SECRETS.discoveredSecret}`,
      `DB=${SYNTHETIC_SECRETS.dbUrl} password=${SYNTHETIC_SECRETS.dbPassword}`,
      `SA=${process.env.GOOGLE_SERVICE_ACCOUNT_JSON}`,
      `GCS=${process.env.KSB_GCS_CREDENTIALS_JSON}`,
      `TG=https://api.telegram.org/bot${encodeURIComponent(SYNTHETIC_SECRETS.telegramToken)}/sendMessage token=${SYNTHETIC_SECRETS.telegramToken}`,
      `Webhook=${SYNTHETIC_SECRETS.webhookUrl} Email=${SYNTHETIC_SECRETS.emailRelayUrl}`,
      `Backup={"backupCodes":["${SYNTHETIC_SECRETS.backupCode1}","${SYNTHETIC_SECRETS.backupCode2}"],"recoveryCode":"${SYNTHETIC_SECRETS.recoveryCode}","totp":"${SYNTHETIC_SECRETS.totpSecret}","otp":"${SYNTHETIC_SECRETS.otpValue}"}`,
    ];

    for (const sample of dirtySamples) {
      expect(detectSecretExposure(sample).exposed).toBe(true);
      const scrubbed = redactSecretsInString(sample);
      const telemetryScrubbed = sanitizeTelemetryString(sample, 2000);

      for (const out of [scrubbed, telemetryScrubbed]) {
        assertNoRawSecrets(out, [
          SYNTHETIC_SECRETS.betterAuthSecret,
          SYNTHETIC_SECRETS.betterAuthRotated,
          SYNTHETIC_SECRETS.bootstrapToken,
          SYNTHETIC_SECRETS.sessionSecret,
          SYNTHETIC_SECRETS.backupKey,
          SYNTHETIC_SECRETS.geminiKey,
          SYNTHETIC_SECRETS.discoveredSecret,
          SYNTHETIC_SECRETS.dbPassword,
          SYNTHETIC_SECRETS.saPrivateKeyId,
          'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCtestSyntheticKey',
          'MIIEowIBAAKCAQEAtestSyntheticGcsEscapedKeyLine',
          'gcs_client_secret_synthetic_888',
          SYNTHETIC_SECRETS.telegramToken,
          encodeURIComponent(SYNTHETIC_SECRETS.telegramToken),
          SYNTHETIC_SECRETS.webhookUrl,
          SYNTHETIC_SECRETS.emailRelayUrl,
          SYNTHETIC_SECRETS.backupCode1,
          SYNTHETIC_SECRETS.backupCode2,
          SYNTHETIC_SECRETS.recoveryCode,
          SYNTHETIC_SECRETS.totpSecret,
          SYNTHETIC_SECRETS.otpValue,
        ]);
      }
    }
  });

  it('4. Keeps critical and security telemetry active under KSB_REQUEST_LOG_LEVEL=silent while suppressing ordinary request/lifecycle logs', async () => {
    process.env.KSB_REQUEST_LOG_LEVEL = 'silent';
    process.env.BETTER_AUTH_SECRET = SYNTHETIC_SECRETS.betterAuthSecret;

    // 4a. Ordinary request and lifecycle logs MUST be suppressed under silent
    const miniApp = express();
    miniApp.use(requestCorrelationMiddleware);
    miniApp.get('/api/health', (_req: Request, res: Response) => {
      res.status(200).json({ ok: true });
    });
    miniApp.get('/api/boom', () => {
      throw new Error(
        `Boom secret=${SYNTHETIC_SECRETS.betterAuthSecret} db=${SYNTHETIC_SECRETS.dbUrl}`
      );
    });
    miniApp.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
      logEvent(
        'error',
        'unhandled_express_error',
        {
          requestId: (req as { requestId?: string }).requestId,
          method: req.method,
          path: req.path,
          error: err,
        },
        { channel: 'critical' }
      );
      res.status(500).json({ error: 'Internal error' });
    });

    await request(miniApp).get('/api/health').expect(200);
    logEvent('info', 'server_listening', { port: 3000 });
    expect(capturedStdout.length).toBe(0);
    expect(capturedStderr.length).toBe(0);

    // 4b. Unhandled express error MUST emit even under silent, and MUST redact secrets
    await request(miniApp).get('/api/boom').expect(500);
    expect(
      capturedStderr.some((line) => line.includes('"event":"unhandled_express_error"'))
    ).toBe(true);

    // 4c. Critical & security events MUST emit even under silent
    recordSecurityAlert({
      category: 'secret_exposure',
      severity: 'LOW',
      summary: `Alert containing ${SYNTHETIC_SECRETS.betterAuthSecret}`,
      evidence: { recoveryCode: SYNTHETIC_SECRETS.recoveryCode },
      db: getDb(),
    });
    recordRbacSecurityAuditEvent({
      actorUsername: 'admin-ops',
      action: 'RBAC_ACCESS_DENIED',
      targetId: 'op-1',
      summary: `Denied with cookie=${SYNTHETIC_SECRETS.sessionCookie}`,
      metadata: { totp: SYNTHETIC_SECRETS.totpSecret },
    });
    logEvent('warn', 'better_auth_session_blocked', {
      userId: 'u-1',
      reason: 'OPERATOR_DISABLED',
      cookie: SYNTHETIC_SECRETS.sessionCookie,
    });
    logEvent('warn', 'better_auth_api_error', {
      message: `Invalid token=${SYNTHETIC_SECRETS.bearerJwt}`,
    });
    logEvent('error', 'server_startup_failed', {
      error: new Error(`Boot failed db=${SYNTHETIC_SECRETS.dbUrl}`),
    });

    const allEmitted = [...capturedStdout, ...capturedStderr].join('\n');
    expect(allEmitted).not.toContain('"event":"http_request"');
    expect(allEmitted).not.toContain('"event":"server_listening"');
    expect(allEmitted).toContain('"event":"unhandled_express_error"');
    expect(allEmitted).toContain('"event":"sentinel_security_alert"');
    expect(allEmitted).toContain('"event":"security_audit_event"');
    expect(allEmitted).toContain('"event":"better_auth_session_blocked"');
    expect(allEmitted).toContain('"event":"better_auth_api_error"');
    expect(allEmitted).toContain('"event":"server_startup_failed"');

    assertNoRawSecrets(allEmitted, Object.values(SYNTHETIC_SECRETS));
  });

  it('5. Redacts secrets BEFORE persistence across all Sentinel tables and BEFORE Gemini AI / external notifications', async () => {
    const db = getDb();
    process.env.GEMINI_API_KEY = SYNTHETIC_SECRETS.geminiKey;
    process.env.KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED = '1';
    process.env.KSB_SENTINEL_TELEGRAM_BOT_TOKEN = SYNTHETIC_SECRETS.telegramToken;
    process.env.KSB_SENTINEL_TELEGRAM_CHAT_ID = '100200300';
    process.env.KSB_SENTINEL_WEBHOOK_URL = SYNTHETIC_SECRETS.webhookUrl;
    process.env.KSB_SENTINEL_EMAIL_RELAY_URL = SYNTHETIC_SECRETS.emailRelayUrl;
    process.env.BETTER_AUTH_SECRET = SYNTHETIC_SECRETS.betterAuthSecret;
    process.env.DATABASE_URL = SYNTHETIC_SECRETS.dbUrl;

    const sentPayloads: string[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const target = String(input);
      if (init?.body) {
        sentPayloads.push(String(init.body));
      }
      if (target.includes('api.telegram.org')) {
        // Simulate fetch throwing an error containing the bot URL with encoded token!
        throw new Error(`FetchError: request to ${target} failed`);
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    // 5a. Gemini diagnosis must scrub ALL secrets BEFORE ai.models.generateContent
    await diagnoseIncidentWithSentinel({
      sourceLayer: 'backend_express',
      affectedModule: `/api/admin/auth?token=${SYNTHETIC_SECRETS.bootstrapToken}`,
      errorCode: 'AUTH_FAIL',
      errorMessage: `Crash for db=${SYNTHETIC_SECRETS.dbUrl} backupCodes=["${SYNTHETIC_SECRETS.backupCode1}"] totp=${SYNTHETIC_SECRETS.totpSecret}`,
      stackSummary: `Error at login\n    Authorization: Bearer ${SYNTHETIC_SECRETS.bearerJwt}\n    ${SYNTHETIC_SECRETS.saPrivateKeyPem}`,
      evidence: {
        recoveryCode: SYNTHETIC_SECRETS.recoveryCode,
        otp: SYNTHETIC_SECRETS.otpValue,
        oauth: { refresh_token: SYNTHETIC_SECRETS.oauthRefresh },
      },
      useGemini: true,
      db,
    });

    expect(capturedGeminiRequests.length).toBe(1);
    const geminiPrompt = capturedGeminiRequests[0].contents;
    assertNoRawSecrets(geminiPrompt, [
      SYNTHETIC_SECRETS.bootstrapToken,
      SYNTHETIC_SECRETS.dbPassword,
      SYNTHETIC_SECRETS.backupCode1,
      SYNTHETIC_SECRETS.totpSecret,
      SYNTHETIC_SECRETS.bearerJwt,
      'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCtestSyntheticKey',
      SYNTHETIC_SECRETS.recoveryCode,
      SYNTHETIC_SECRETS.otpValue,
      SYNTHETIC_SECRETS.oauthRefresh,
      SYNTHETIC_SECRETS.geminiKey,
    ]);

    // 5b. Full incident + external notification (including failing Telegram URL error) + remediation + retry/DLQ
    const handled = await reportAndHandleIncident({
      sourceLayer: 'backend_express',
      affectedModule: `/api/sync?secret=${SYNTHETIC_SECRETS.betterAuthSecret}`,
      errorCode: 'SYNC_500',
      errorMessage: `External failure token=${SYNTHETIC_SECRETS.oauthAccess} webhook=${SYNTHETIC_SECRETS.webhookUrl}`,
      stackSummary: `Error\n    Cookie: ksb_ba.session_token=${SYNTHETIC_SECRETS.sessionCookie}`,
      evidence: { password: SYNTHETIC_SECRETS.dbPassword },
      requestedSeverity: 'HIGH',
      autoRemediate: true,
      useGemini: false,
      externalChannels: ['telegram', 'webhook', 'email'],
      db,
    });

    await dispatchIncidentNotification({
      incident: handled.incident,
      channels: ['webhook'],
      db,
    });

    await runRemediationPipeline({
      incidentId: handled.incident.id,
      actionKey: 'clear_safe_runtime_cache',
      severity: 'LOW',
      confidence: 'HIGH',
      requestedBy: 'owner',
      forceActionFailure: true,
      db,
    });

    enqueueRetryJob({
      jobType: 'sheets_sync_retry',
      payload: {
        simulateFail: true,
        errorMessage: `Retry failed with db=${SYNTHETIC_SECRETS.dbUrl} token=${SYNTHETIC_SECRETS.telegramToken}`,
        backupCodes: [SYNTHETIC_SECRETS.backupCode1],
      },
      maxAttempts: 1,
      delayMs: 0,
      db,
    });
    await processRetryQueueTick(db);

    appendSentinelAuditTrail({
      actor: 'tester',
      eventType: 'MANUAL_CHECK',
      targetId: handled.incident.id,
      summary: `Checked ${SYNTHETIC_SECRETS.betterAuthSecret}`,
      payload: { recoveryCode: SYNTHETIC_SECRETS.recoveryCode },
      alsoWriteCoreAudit: true,
      db,
    });

    const persistedBundle = JSON.stringify({
      incidents: listIncidents(50, db),
      alerts: listSecurityAlerts(50, db),
      remediations: listRemediations(50, db),
      notifications: listNotifications(50, db),
      dlq: listDeadLetterJobs(50, db),
      sentinelAudit: listSentinelAuditTrail(100, db),
      coreAudit: db.prepare('SELECT * FROM audit_events ORDER BY id DESC LIMIT 50').all(),
    });

    const allForbidden = [
      ...Object.values(SYNTHETIC_SECRETS),
      encodeURIComponent(SYNTHETIC_SECRETS.telegramToken),
      'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCtestSyntheticKey',
    ];
    assertNoRawSecrets(persistedBundle, allForbidden);
    assertNoRawSecrets(sentPayloads.join('\n'), allForbidden);

    // Ensure console spy output during the test also never exposed any raw synthetic secret
    const allConsoleOutput = [...capturedStdout, ...capturedStderr].join('\n');
    assertNoRawSecrets(allConsoleOutput, allForbidden);
  });

  it('6. sanitizeEvidenceObject handles Error and Array inputs cleanly without losing structure', () => {
    const err = new Error(`Failed with password=${SYNTHETIC_SECRETS.dbPassword}`);
    const sanitizedErr = sanitizeEvidenceObject(err);
    expect(sanitizedErr.name).toBe('Error');
    expect(String(sanitizedErr.message)).not.toContain(SYNTHETIC_SECRETS.dbPassword);

    const sanitizedArr = sanitizeEvidenceObject([
      { authorization: `Bearer ${SYNTHETIC_SECRETS.bearerJwt}`, ok: 'yes' },
    ]);
    expect(Array.isArray(sanitizedArr.value)).toBe(true);
    expect(JSON.stringify(sanitizedArr)).not.toContain(SYNTHETIC_SECRETS.bearerJwt);
  });
});
