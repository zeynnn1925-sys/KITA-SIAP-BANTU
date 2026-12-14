import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  AdminBootstrapAuthError,
  changeAdminPasscode,
  claimInitialAdminPasscode,
  createOperatorUserTx,
  getAuthStatusSummary,
  listOperatorUsers,
  loginAdminWithPasscode,
  loginOperatorWithCredentials,
  logoutAdminSession,
  recordRbacSecurityAuditEvent,
  resolveAuthenticatedAdminActor,
  revokeOperatorSessionsTx,
  revokeTechTokensForOrder,
  rotateTechTokenForOrder,
  setOperatorActiveTx,
  updateOperatorRoleTx,
  validateAdminProductionStartup,
  verifyTechAccessToken,
} from './server/auth.ts';
import { toNodeHandler } from 'better-auth/node';
import { verifyPassword } from 'better-auth/crypto';
import {
  BETTER_AUTH_CLIENT_IP_HEADER,
  createBetterAuthInstance,
  hasBetterAuthTables,
  validateBetterAuthSecurityConfig,
} from './server/auth/betterAuth.ts';
import {
  checkSensitiveEndpointPolicy,
  evaluateIdentityAccess,
  evaluateSessionAssurance,
  refreshSessionReauthentication,
  resolveLinkedOperatorIdentity,
  resolveSensitiveAuthPolicy,
  upgradeSessionAssuranceAfterTwoFactor,
} from './server/auth/sessionAssurance.ts';
import {
  assertAuthorized,
  hasPermission,
  RbacAuthorizationError,
  type RbacActorContext,
  type RbacPermission,
  type RbacRole,
} from './server/security/rbacPolicy.ts';
import {
  buildBackupPayload,
  decryptBackupText,
  encryptBackupText,
  getBackupReadinessSummary,
  isEncryptedBackupConfigured,
  isEncryptedBackupEnvelope,
  listDailyBackups,
  runDailyBackupIfNeeded,
  startDailyBackupScheduler,
  stopDailyBackupScheduler,
  verifyBackupBundle,
} from './server/db/backup.ts';
import { closeDb, getDataDir, getDb } from './server/db/database.ts';
import { computeAdisBusinessIntelligence } from './server/db/adisAnalytics.ts';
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
  getFinancialReconciliationTx,
  getOrderLedgerSummaryTx,
  getPublicAvailabilityForDate,
  getPublicTariffs,
  getSystemSettings,
  getTechnicianTaskByToken,
  importBackupTx,
  importOrdersFromSheetsMergeTx,
  normalizeEmbedOriginsList,
  recordOrderLedgerMutationTx,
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
import type { LedgerTransactionType } from './server/db/phase3LedgerAndInvoice.ts';
import {
  getSheetsMirrorStatus,
  processSheetsQueueTick,
  registerSheetsFailureHook,
  retryFailedSheetsQueue,
  startSheetsMirrorWorker,
  stopSheetsMirrorWorker,
} from './server/integrations/googleSheetsMirror.ts';
import { acknowledgeNotification } from './server/sentinel/notificationService.ts';
import { isKillSwitchActive, setKillSwitchState } from './server/sentinel/policyEngine.ts';
import {
  processRetryQueueTick,
  requeueDeadLetterJob,
  runIsolatedRecoverySimulation,
  sentinelMetrics,
} from './server/sentinel/reliability.ts';
import {
  approvePendingRemediation,
  rejectPendingRemediation,
  setSentinelRemediationHooks,
} from './server/sentinel/remediationExecutor.ts';
import { detectSecretExposure, sanitizeTelemetryString } from './server/sentinel/sanitizer.ts';
import { detectSqlInjectionInRequest, recordSecurityAlert } from './server/sentinel/securityDetector.ts';
import {
  closeIncidentByAdmin,
  getSentinelDashboardSnapshot,
  reportAndHandleIncident,
  resolveSentinelDb,
} from './server/sentinel/sentinelCoordinator.ts';
import { acknowledgeSecurityAlert } from './server/sentinel/sentinelStore.ts';
import {
  type CorrelatedRequest,
  HttpError,
  logEvent,
  requestCorrelationMiddleware,
} from './server/security/logger.ts';
import {
  AuthLockoutLimiter,
  SlidingWindowRateLimiter,
} from './server/security/rateLimiter.ts';
import {
  resolveTrustProxyConfig,
  type TrustProxyValue,
  validateStartupEnumConfig,
} from './server/security/startupConfig.ts';
import {
  MultipartParseError,
  parseMultipartRequest,
} from './server/storage/multipartParser.ts';
import {
  cleanupOrphanedMediaFiles,
  CloudStorageUnconfiguredError,
  getOrderMediaById,
  listOrderMediaMetadata,
  type MediaBucket,
  resolveActiveStorageProvider,
  softDeleteOrderMedia,
  type StoredMediaMetadata,
  storeValidatedOrderMedia,
  UploadValidationError,
} from './server/storage/storageProvider.ts';
import { getJakartaTodayISO } from './server/utils/time.ts';
import type {
  LeadSource,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ServiceTariffCategory,
} from './src/types.ts';

function resolveServerPort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
        return parsed;
      }
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
        return parsed;
      }
    }
  }
  const envPort = Number(process.env.PORT);
  return Number.isInteger(envPort) && envPort > 0 && envPort <= 65535
    ? envPort
    : 3000;
}

const PORT = resolveServerPort();
const ADMIN_SESSION_COOKIE = 'ksb_admin_session';
const SESSION_COOKIE_MAX_AGE_SEC = 24 * 60 * 60;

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

export interface CreateAppOptions {
  isProd?: boolean;
  trustProxy?: TrustProxyValue;
  enableSchedulers?: boolean;
  rateLimitMaxEntries?: number;
}

export function createApp(options?: CreateAppOptions) {
  const IS_PROD = options?.isProd ?? process.env.NODE_ENV === 'production';
  const trustProxy = resolveTrustProxyConfig(options?.trustProxy);
  const enableSchedulers = options?.enableSchedulers ?? false;
  const maxEntries = options?.rateLimitMaxEntries ?? 10_000;

  // Initialize SQLite database and enforce fail-fast production security config
  getDb();
  validateAdminProductionStartup(IS_PROD);
  validateStartupEnumConfig(IS_PROD);
  validateBetterAuthSecurityConfig({
    isProd: IS_PROD,
    betterAuthSecret: process.env.BETTER_AUTH_SECRET,
    sessionSecret: process.env.KSB_SESSION_SECRET,
    betterAuthUrl: process.env.BETTER_AUTH_URL,
    trustedOriginsRaw: process.env.BETTER_AUTH_TRUSTED_ORIGINS,
    rpId: process.env.BETTER_AUTH_RP_ID,
  });
  resolveSentinelDb();

  const reauthLockouts = new AuthLockoutLimiter({
    windowMs: ADMIN_WINDOW_MS,
    maxFailures: ADMIN_MAX_FAILURES,
    lockoutMs: ADMIN_LOCKOUT_MS,
    maxEntries,
  });

  const betterAuthInstance = createBetterAuthInstance({
    db: getDb(),
    isProd: IS_PROD,
  });
  const betterAuthNodeHandler = toNodeHandler({
    handler: async (webReq: globalThis.Request) => {
      const authDb = getDb();
      let reqPath = '';
      try {
        reqPath = new URL(webReq.url).pathname;
      } catch {
        reqPath = '';
      }
      const subPath = reqPath.startsWith('/api/auth')
        ? reqPath.slice('/api/auth'.length).toLowerCase()
        : reqPath.toLowerCase();
      const reqMethod = webReq.method.toUpperCase();
      const clientIp = webReq.headers.get(BETTER_AUTH_CLIENT_IP_HEADER) ?? 'unknown';

      const jsonAuthResponse = (
        payload: unknown,
        status = 200,
        extraHeaders?: HeadersInit
      ): globalThis.Response => {
        const headers = new Headers(extraHeaders);
        headers.set('content-type', 'application/json; charset=utf-8');
        return new globalThis.Response(JSON.stringify(payload), { status, headers });
      };

      const logAuthBlockAlert = (
        category: 'unauthorized_access' | 'privilege_escalation',
        summary: string,
        evidence: Record<string, unknown>
      ) => {
        try {
          recordSecurityAlert({
            category,
            severity: category === 'privilege_escalation' ? 'HIGH' : 'MEDIUM',
            actorIp: clientIp,
            path: reqPath,
            summary,
            evidence,
            blocked: true,
            db: resolveSentinelDb(),
          });
        } catch {
          // non-fatal
        }
      };

      // Explicit KSB session assurance inspection endpoint
      if (reqMethod === 'GET' && subPath === '/ksb/session-assurance') {
        const existingSession = await betterAuthInstance.api.getSession({
          headers: webReq.headers,
        });
        if (!existingSession?.session?.id || !existingSession?.user?.id) {
          return jsonAuthResponse(
            {
              authenticated: false,
              error: 'Sesi autentikasi tidak ditemukan.',
              code: 'SESSION_INVALID',
            },
            401
          );
        }
        const evalResult = evaluateSessionAssurance(authDb, {
          sessionId: existingSession.session.id,
          userId: existingSession.user.id,
        });
        if (!evalResult.sessionValid) {
          return jsonAuthResponse(
            {
              ...evalResult,
              error: 'Sesi autentikasi tidak valid atau telah kedaluwarsa.',
              code: 'SESSION_INVALID',
            },
            401
          );
        }
        if (!evalResult.identityAllowed) {
          return jsonAuthResponse(
            {
              ...evalResult,
              error: 'Akun tidak memenuhi syarat akses autentikasi admin.',
              code: evalResult.identityDenyCode ?? 'ACCOUNT_FORBIDDEN',
            },
            403
          );
        }
        return jsonAuthResponse(evalResult, 200);
      }

      // Explicit KSB step-up / reauthentication endpoint (password or TOTP)
      if (reqMethod === 'POST' && subPath === '/ksb/reauthenticate') {
        const existingSession = await betterAuthInstance.api.getSession({
          headers: webReq.headers,
        });
        if (!existingSession?.session?.id || !existingSession?.user?.id) {
          return jsonAuthResponse(
            {
              error: 'Sesi autentikasi diperlukan untuk melakukan reautentikasi.',
              code: 'SESSION_INVALID',
            },
            401
          );
        }
        const evalBefore = evaluateSessionAssurance(authDb, {
          sessionId: existingSession.session.id,
          userId: existingSession.user.id,
        });
        if (!evalBefore.sessionValid) {
          return jsonAuthResponse(
            {
              error: 'Sesi autentikasi tidak valid atau telah kedaluwarsa.',
              code: 'SESSION_INVALID',
            },
            401
          );
        }
        if (!evalBefore.identityAllowed) {
          return jsonAuthResponse(
            {
              error: 'Akun tidak memenuhi syarat akses autentikasi admin.',
              code: evalBefore.identityDenyCode ?? 'ACCOUNT_FORBIDDEN',
            },
            403
          );
        }

        const lockoutKey = `${existingSession.user.id}:${clientIp}`;
        const lockoutRemainingMs = reauthLockouts.getLockoutRemainingMs(lockoutKey);
        if (lockoutRemainingMs > 0) {
          return jsonAuthResponse(
            {
              error: 'Terlalu banyak percobaan reautentikasi. Silakan coba lagi nanti.',
              code: 'TOO_MANY_REQUESTS',
              retryAfterSeconds: Math.ceil(lockoutRemainingMs / 1000),
            },
            429
          );
        }

        let body: Record<string, unknown> = {};
        try {
          const parsed = (await webReq.json()) as unknown;
          if (parsed && typeof parsed === 'object') {
            body = parsed as Record<string, unknown>;
          }
        } catch {
          return jsonAuthResponse(
            { error: 'Payload reautentikasi harus berupa JSON.', code: 'INVALID_PAYLOAD' },
            400
          );
        }

        const totpCode =
          typeof body.totpCode === 'string' && body.totpCode.trim().length > 0
            ? body.totpCode.trim()
            : null;
        const password =
          typeof body.password === 'string' && body.password.length > 0 ? body.password : null;

        if (!totpCode && !password) {
          return jsonAuthResponse(
            {
              error: 'Masukkan kata sandi atau kode TOTP untuk melakukan reautentikasi.',
              code: 'REAUTH_CREDENTIAL_REQUIRED',
            },
            400
          );
        }

        if (totpCode) {
          if (!evalBefore.mfaEnabled) {
            return jsonAuthResponse(
              {
                error: 'Autentikasi dua faktor (TOTP) belum aktif pada akun ini.',
                code: 'TWO_FACTOR_NOT_ENABLED',
              },
              400
            );
          }
          try {
            await betterAuthInstance.api.verifyTOTP({
              body: { code: totpCode },
              headers: webReq.headers,
            });
          } catch {
            reauthLockouts.recordFailure(lockoutKey);
            logAuthBlockAlert(
              'unauthorized_access',
              `Reautentikasi TOTP gagal pada ${reqPath}.`,
              { userId: existingSession.user.id, method: 'totp' }
            );
            return jsonAuthResponse(
              {
                error: 'Kode TOTP reautentikasi tidak valid.',
                code: 'INVALID_REAUTHENTICATION',
              },
              401
            );
          }
          reauthLockouts.clear(lockoutKey);
          refreshSessionReauthentication(authDb, {
            sessionId: existingSession.session.id,
            userId: existingSession.user.id,
            elevateMfaVerified: true,
          });
          const updated = evaluateSessionAssurance(authDb, {
            sessionId: existingSession.session.id,
            userId: existingSession.user.id,
          });
          return jsonAuthResponse({ reauthenticated: true, assurance: updated }, 200);
        }

        // Password verification branch
        const accountRow = authDb
          .prepare(
            `SELECT password FROM "ba_account"
             WHERE "userId" = ? AND "providerId" = 'credential'
             LIMIT 1`
          )
          .get(existingSession.user.id) as { password?: string | null } | undefined;

        const validPass =
          typeof accountRow?.password === 'string' && accountRow.password.length > 0
            ? await verifyPassword({ hash: accountRow.password, password: password! })
            : false;

        if (!validPass) {
          reauthLockouts.recordFailure(lockoutKey);
          logAuthBlockAlert(
            'unauthorized_access',
            `Reautentikasi kata sandi gagal pada ${reqPath}.`,
            { userId: existingSession.user.id, method: 'password' }
          );
          return jsonAuthResponse(
            {
              error: 'Kata sandi reautentikasi tidak valid.',
              code: 'INVALID_REAUTHENTICATION',
            },
            401
          );
        }

        reauthLockouts.clear(lockoutKey);
        refreshSessionReauthentication(authDb, {
          sessionId: existingSession.session.id,
          userId: existingSession.user.id,
          elevateMfaVerified: false,
        });
        const updated = evaluateSessionAssurance(authDb, {
          sessionId: existingSession.session.id,
          userId: existingSession.user.id,
        });
        return jsonAuthResponse({ reauthenticated: true, assurance: updated }, 200);
      }

      // Pre-handler identity eligibility check on Passkey login before issuing any session
      if (reqMethod === 'POST' && subPath === '/passkey/verify-authentication') {
        try {
          const clonedBody = (await webReq.clone().json()) as {
            response?: { id?: unknown };
          } | null;
          const credId = clonedBody?.response?.id;
          if (typeof credId === 'string' && credId.length > 0) {
            const pkOwner = authDb
              .prepare(
                `SELECT u.id, u.email, u."twoFactorEnabled"
                 FROM "ba_passkey" p
                 JOIN "ba_user" u ON u.id = p."userId"
                 WHERE p."credentialID" = ?
                 LIMIT 1`
              )
              .get(credId) as
              | { id: string; email: string; twoFactorEnabled: number }
              | undefined;
            if (pkOwner) {
              const linkedOp = resolveLinkedOperatorIdentity(authDb, pkOwner.id, pkOwner.email);
              const access = evaluateIdentityAccess(pkOwner, linkedOp);
              if (!access.allowed) {
                logAuthBlockAlert(
                  'unauthorized_access',
                  `Login Passkey ditolak (${access.code}) untuk identitas nonaktif/terbatas.`,
                  { userId: pkOwner.id, code: access.code }
                );
                return jsonAuthResponse(
                  {
                    error: 'Akun tidak memenuhi syarat akses autentikasi admin.',
                    code: access.code ?? 'ACCOUNT_FORBIDDEN',
                  },
                  403
                );
              }
            }
          }
        } catch {
          // Let Better Auth validate malformed WebAuthn payloads
        }
      }

      // Check existing session once for pre-handler gates and post-handler two-factor step-up
      const isTwoFactorVerify =
        reqMethod === 'POST' &&
        (subPath === '/two-factor/verify-totp' ||
          subPath === '/two-factor/verify-backup-code');

      let preSession:
        | { session: { id: string; userId: string }; user: { id: string } }
        | null = null;
      const mayHavePolicy =
        isTwoFactorVerify || resolveSensitiveAuthPolicy(reqMethod, subPath, true) !== null;
      if (mayHavePolicy) {
        const fetched = await betterAuthInstance.api.getSession({ headers: webReq.headers });
        if (fetched?.session?.id && fetched?.user?.id) {
          preSession = fetched;
        }
      }

      let preAuthMethod:
        | 'password'
        | 'password_totp'
        | 'password_backup_code'
        | 'passkey'
        | 'passkey_totp'
        | 'passkey_backup_code'
        | 'unknown'
        | undefined;
      if (isTwoFactorVerify && preSession) {
        const evalResult = evaluateSessionAssurance(authDb, {
          sessionId: preSession.session.id,
          userId: preSession.user.id,
        });
        preAuthMethod = evalResult.authMethod;
        if (!evalResult.sessionValid) {
          return jsonAuthResponse(
            {
              error: 'Sesi autentikasi tidak valid atau telah kedaluwarsa.',
              code: 'SESSION_INVALID',
            },
            401
          );
        }
        if (!evalResult.identityAllowed) {
          logAuthBlockAlert(
            'unauthorized_access',
            `Verifikasi 2FA ditolak (${evalResult.identityDenyCode}) untuk identitas diblokir.`,
            { userId: preSession.user.id, code: evalResult.identityDenyCode }
          );
          return jsonAuthResponse(
            {
              error: 'Akun tidak memenuhi syarat akses autentikasi admin.',
              code: evalResult.identityDenyCode ?? 'ACCOUNT_FORBIDDEN',
            },
            403
          );
        }
      }

      if (mayHavePolicy && !isTwoFactorVerify) {
        if (!preSession) {
          logAuthBlockAlert(
            'unauthorized_access',
            `Akses endpoint sensitif ${reqMethod} ${reqPath} tanpa sesi ditolak.`,
            { method: reqMethod, path: reqPath }
          );
          return jsonAuthResponse(
            {
              error: 'Sesi autentikasi diperlukan untuk mengakses endpoint ini.',
              code: 'SESSION_INVALID',
            },
            401
          );
        }
        const evalResult = evaluateSessionAssurance(authDb, {
          sessionId: preSession.session.id,
          userId: preSession.user.id,
        });
        const policy = resolveSensitiveAuthPolicy(reqMethod, subPath, evalResult.mfaEnabled);
        if (policy) {
          const gate = checkSensitiveEndpointPolicy(evalResult, policy);
          if (!gate.allowed) {
            logAuthBlockAlert(
              gate.code === 'MFA_ASSURANCE_REQUIRED' ||
                gate.code === 'MFA_POLICY_MANDATORY'
                ? 'privilege_escalation'
                : 'unauthorized_access',
              `Endpoint sensitif ${reqMethod} ${reqPath} ditolak (${gate.code}).`,
              {
                userId: evalResult.userId,
                sessionId: evalResult.sessionId,
                authMethod: evalResult.authMethod,
                mfaVerified: evalResult.mfaVerified,
                reauthFresh: evalResult.reauthFresh,
                code: gate.code,
              }
            );
            return jsonAuthResponse(
              {
                error: gate.error,
                code: gate.code,
                authMethod: evalResult.authMethod,
                mfaVerified: evalResult.mfaVerified,
                mfaSatisfied: evalResult.mfaSatisfied,
                reauthFresh: evalResult.reauthFresh,
              },
              gate.status
            );
          }
        }
      }

      const response = await betterAuthInstance.handler(webReq);

      if (
        reqPath === '/api/auth/sign-in/email' &&
        (response.status === 400 || response.status === 401 || response.status === 403)
      ) {
        return jsonAuthResponse(
          {
            error: 'Email atau kata sandi tidak valid.',
            message: 'Email atau kata sandi tidak valid.',
            code: 'INVALID_CREDENTIALS',
          },
          401
        );
      }

      // Passkey authentication NEVER satisfies KSB MFA assurance on its own
      if (subPath === '/passkey/verify-authentication' && response.status === 200) {
        try {
          const payload = (await response.json()) as {
            session?: { id?: string; userId?: string };
            user?: { id?: string };
          } & Record<string, unknown>;
          const sessionId = payload?.session?.id;
          const userId = payload?.user?.id ?? payload?.session?.userId;
          if (typeof sessionId === 'string' && typeof userId === 'string') {
            const evalAfter = evaluateSessionAssurance(authDb, { sessionId, userId });
            if (!evalAfter.identityAllowed) {
              authDb.prepare('DELETE FROM "ba_session" WHERE id = ?').run(sessionId);
              return jsonAuthResponse(
                {
                  error: 'Akun tidak memenuhi syarat akses autentikasi admin.',
                  code: evalAfter.identityDenyCode ?? 'ACCOUNT_FORBIDDEN',
                },
                403
              );
            }
            return jsonAuthResponse(
              {
                ...payload,
                authMethod: 'passkey',
                mfaVerified: false,
                mfaAssuranceRequired: evalAfter.mfaRequired,
                requiresMfaStepUp: evalAfter.requiresMfaStepUp,
                mfaSatisfied: evalAfter.mfaSatisfied,
                userVerificationSatisfiesMfa: false,
              },
              200,
              response.headers
            );
          }
          return jsonAuthResponse(payload, 200, response.headers);
        } catch {
          return response;
        }
      }

      // Upgrade Passkey (or existing password) session assurance after TOTP / backup code verification
      if (isTwoFactorVerify && preSession && response.status === 200) {
        const survivingRow = authDb
          .prepare('SELECT id FROM "ba_session" WHERE id = ? AND "userId" = ? LIMIT 1')
          .get(preSession.session.id, preSession.user.id) as { id?: string } | undefined;
        let targetSessionId = survivingRow?.id;
        if (!targetSessionId) {
          // Initial TOTP enrollment uses Better Auth replaceSession() which replaces preSession.session.id
          const replacedRow = authDb
            .prepare('SELECT id FROM "ba_session" WHERE "userId" = ? ORDER BY rowid DESC LIMIT 1')
            .get(preSession.user.id) as { id?: string } | undefined;
          targetSessionId = replacedRow?.id;
        }
        if (targetSessionId) {
          upgradeSessionAssuranceAfterTwoFactor(authDb, {
            sessionId: targetSessionId,
            userId: preSession.user.id,
            factorKind: subPath === '/two-factor/verify-totp' ? 'totp' : 'backup_code',
            previousAuthMethod: preAuthMethod,
          });
        }
        try {
          const payload = (await response.json()) as Record<string, unknown>;
          const evalAfter = targetSessionId
            ? evaluateSessionAssurance(authDb, {
                sessionId: targetSessionId,
                userId: preSession.user.id,
              })
            : null;
          return jsonAuthResponse(
            {
              ...payload,
              authMethod: evalAfter?.authMethod ?? 'unknown',
              mfaVerified: evalAfter?.mfaVerified ?? false,
              mfaSatisfied: evalAfter?.mfaSatisfied ?? false,
            },
            200,
            response.headers
          );
        } catch {
          return response;
        }
      }

      return response;
    },
  });

  if (enableSchedulers) {
    if (IS_PROD && !isEncryptedBackupConfigured()) {
      logEvent(
        'warn',
        'backup_encryption_unconfigured',
        {
          message:
            'KSB_BACKUP_ENCRYPTION_KEY belum diatur; cadangan harian lokal ditulis tanpa enkripsi payload.',
        },
        { channel: 'critical' }
      );
    }
    startDailyBackupScheduler();
    startSheetsMirrorWorker();
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);
  app.use(requestCorrelationMiddleware);

  // Global security headers & route-level CSP/anti-clickjacking policy
  // Mounted ahead of both Better Auth and express.json() so /api/auth/* inherits full headers.
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    if (IS_PROD && isHttpsRequest(req)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    const pathOnly = req.path || '';
    if (
      pathOnly.startsWith('/api/admin') ||
      pathOnly.startsWith('/api/tech') ||
      pathOnly.startsWith('/api/auth')
    ) {
      res.setHeader('Cache-Control', 'no-store');
    }

    if (
      pathOnly === '/admin' ||
      pathOnly.startsWith('/admin/') ||
      pathOnly === '/api/admin' ||
      pathOnly.startsWith('/api/admin/')
    ) {
      const adminCsp = IS_PROD
        ? "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://lh3.googleusercontent.com https://*.googleusercontent.com; connect-src 'self' https://accounts.google.com https://www.googleapis.com https://sheets.googleapis.com; frame-src https://accounts.google.com"
        : "frame-ancestors 'none'";
      res.setHeader('Content-Security-Policy', adminCsp);
      res.setHeader('X-Frame-Options', 'DENY');
    } else if (pathOnly.startsWith('/api')) {
      res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
      res.setHeader('X-Frame-Options', 'DENY');
    } else if (pathOnly === '/') {
      if (IS_PROD) {
        const rootCsp =
          "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://lh3.googleusercontent.com https://*.googleusercontent.com; connect-src 'self' https://accounts.google.com https://www.googleapis.com https://sheets.googleapis.com; frame-src https://accounts.google.com";
        res.setHeader('Content-Security-Policy', rootCsp);
        res.setHeader('X-Frame-Options', 'DENY');
      } else {
        res.removeHeader('X-Frame-Options');
      }
    } else if (pathOnly === '/pesan') {
      const settings = getSystemSettings();
      const allowed = normalizeEmbedOriginsList(settings.embedAllowedOrigins);
      const frameAncestors =
        allowed.length > 0
          ? `frame-ancestors 'self' ${allowed.join(' ')}`
          : "frame-ancestors 'self'";
      const pesanCsp = IS_PROD
        ? `default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; ${frameAncestors}; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'`
        : frameAncestors;
      res.setHeader('Content-Security-Policy', pesanCsp);
      res.removeHeader('X-Frame-Options');
    } else if (pathOnly === '/layanan' || pathOnly === '/bio' || pathOnly === '/lacak') {
      const publicCsp = IS_PROD
        ? "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'"
        : "frame-ancestors 'self'";
      res.setHeader('Content-Security-Policy', publicCsp);
      if (IS_PROD) res.setHeader('X-Frame-Options', 'DENY');
    } else if (pathOnly.startsWith('/t/')) {
      const techCsp = IS_PROD
        ? "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'"
        : "frame-ancestors 'none'";
      res.setHeader('Content-Security-Policy', techCsp);
      res.setHeader('X-Frame-Options', 'DENY');
    }
    next();
  });

  function isBetterAuthCsrfAllowed(req: Request): boolean {
    const method = req.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return true;
    }

    const fetchSite = String(req.header('sec-fetch-site') ?? '')
      .trim()
      .toLowerCase();
    if (fetchSite === 'cross-site') {
      return false;
    }

    const fwdHost = trustProxy
      ? String(req.header('x-forwarded-host') ?? '')
          .split(',')[0]
          .trim()
          .toLowerCase()
      : '';
    const directHost = String(req.header('host') ?? '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const expectedHost = fwdHost || directHost;

    const origin = req.header('origin');
    if (origin) {
      if (!expectedHost) return false;
      try {
        const parsedOrigin = new URL(origin);
        return parsedOrigin.host.toLowerCase() === expectedHost;
      } catch {
        return false;
      }
    }

    const referer = req.header('referer');
    if (referer) {
      if (!expectedHost) return false;
      try {
        const parsedRef = new URL(referer);
        return parsedRef.host.toLowerCase() === expectedHost;
      } catch {
        return false;
      }
    }

    return true;
  }

  // Isolated Better Auth route mount — MUST stay before express.json() so raw request streams pass intact
  app.all('/api/auth/*', (req: CorrelatedRequest, res: Response, next: NextFunction) => {
    res.on('finish', () => {
      sentinelMetrics.recordHttpOutcome(res.statusCode);
    });

    // Query/URL SQLi check before stream is consumed
    const sqliHit = detectSqlInjectionInRequest(req);
    if (sqliHit.detected) {
      try {
        recordSecurityAlert({
          category: 'sql_injection',
          severity: 'HIGH',
          actorIp: getClientIp(req),
          path: req.path,
          summary: `Percobaan SQL injection (${sqliHit.patternName}) diblokir pada ${req.method} ${req.path}.`,
          evidence: {
            patternName: sqliHit.patternName,
            fieldPath: sqliHit.fieldPath,
            requestId: req.requestId,
          },
          blocked: true,
          db: resolveSentinelDb(),
        });
      } catch {
        // non-fatal
      }
      res.status(400).json({
        error: 'Permintaan ditolak oleh filter keamanan input.',
        requestId: req.requestId,
      });
      return;
    }

    // Hard-block public self-registration endpoints
    const subPath = req.path.slice('/api/auth'.length).toLowerCase();
    if (subPath === '/sign-up' || subPath.startsWith('/sign-up/')) {
      try {
        recordSecurityAlert({
          category: 'unauthorized_access',
          severity: 'MEDIUM',
          actorIp: getClientIp(req),
          path: req.path,
          summary: `Percobaan akses endpoint pendaftaran publik ${req.path} diblokir (403).`,
          evidence: { method: req.method, path: req.path },
          blocked: true,
          db: resolveSentinelDb(),
        });
      } catch {
        // non-fatal
      }
      res.status(403).json({
        error: 'Pendaftaran akun publik dinonaktifkan.',
        requestId: req.requestId,
      });
      return;
    }

    // CSRF same-origin / Fetch Metadata validation on mutating Better Auth requests
    if (!isBetterAuthCsrfAllowed(req)) {
      try {
        recordSecurityAlert({
          category: 'csrf_session_abuse',
          severity: 'HIGH',
          actorIp: getClientIp(req),
          path: req.originalUrl || req.path,
          summary: `Validasi asal sesi (CSRF/Origin) gagal pada ${req.method} ${req.originalUrl || req.path}.`,
          evidence: {
            method: req.method,
            origin: req.header('origin') ?? null,
            referer: req.header('referer') ?? null,
            secFetchSite: req.header('sec-fetch-site') ?? null,
          },
          blocked: true,
          db: resolveSentinelDb(),
        });
      } catch {
        // non-fatal
      }
      res.status(403).json({
        error: 'Permintaan ditolak karena validasi asal sesi tidak sesuai.',
        requestId: req.requestId,
      });
      return;
    }

    // Normalize trusted client IP header and prevent forwarding-header spoofing when trustProxy is disabled
    req.headers[BETTER_AUTH_CLIENT_IP_HEADER] = getClientIp(req);
    if (!trustProxy) {
      delete req.headers['x-forwarded-for'];
      delete req.headers['x-forwarded-host'];
      delete req.headers['x-forwarded-proto'];
    }

    // Fail-closed 503 if Better Auth tables (migration 015) have not been applied to this DB
    if (!hasBetterAuthTables(getDb())) {
      res.status(503).json({
        error: 'Layanan autentikasi hibrid belum diaktifkan pada basis data ini.',
        requestId: req.requestId,
      });
      return;
    }

    void betterAuthNodeHandler(req, res).catch((err) => {
      next(err);
    });
  });

  app.use(express.json({ limit: '3mb' }));

  const adminLoginLockouts = new AuthLockoutLimiter({
    windowMs: ADMIN_WINDOW_MS,
    maxFailures: ADMIN_MAX_FAILURES,
    lockoutMs: ADMIN_LOCKOUT_MS,
    maxEntries,
  });
  const adminSetupLockouts = new AuthLockoutLimiter({
    windowMs: ADMIN_WINDOW_MS,
    maxFailures: ADMIN_MAX_FAILURES,
    lockoutMs: ADMIN_LOCKOUT_MS,
    maxEntries,
  });
  const adminChangePassLockouts = new AuthLockoutLimiter({
    windowMs: ADMIN_WINDOW_MS,
    maxFailures: ADMIN_MAX_FAILURES,
    lockoutMs: ADMIN_LOCKOUT_MS,
    maxEntries,
  });
  const trackOrderBuckets = new SlidingWindowRateLimiter({
    windowMs: TRACK_WINDOW_MS,
    maxRequests: TRACK_MAX_ATTEMPTS,
    maxEntries,
  });
  const publicOrderBuckets = new SlidingWindowRateLimiter({
    windowMs: PUBLIC_ORDER_WINDOW_MS,
    maxRequests: PUBLIC_ORDER_MAX_REQUESTS,
    maxEntries,
  });
  const techTaskBuckets = new SlidingWindowRateLimiter({
    windowMs: TECH_WINDOW_MS,
    maxRequests: TECH_MAX_REQUESTS,
    maxEntries,
  });
  const webhookBuckets = new SlidingWindowRateLimiter({
    windowMs: WEBHOOK_WINDOW_MS,
    maxRequests: WEBHOOK_MAX_REQUESTS,
    maxEntries,
  });
  const clientTelemetryBuckets = new SlidingWindowRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 20,
    maxEntries,
  });

  setSentinelRemediationHooks({
    onClearSafeCaches: () => ({
      prunedTrackBuckets: trackOrderBuckets.prune(),
      prunedPublicBuckets: publicOrderBuckets.prune(),
      prunedTechBuckets: techTaskBuckets.prune(),
      prunedWebhookBuckets: webhookBuckets.prune(),
      prunedTelemetryBuckets: clientTelemetryBuckets.prune(),
    }),
  });

  registerSheetsFailureHook((errorMessage, context) => {
    void reportAndHandleIncident({
      sourceLayer: 'google_sheets',
      affectedModule: 'googleSheetsMirror',
      errorCode: context.isFinalFailure ? 'SHEETS_FINAL_FAILURE' : 'SHEETS_SYNC_ERROR',
      errorMessage,
      evidence: context,
      requestedSeverity: context.isFinalFailure ? 'HIGH' : 'MEDIUM',
      autoRemediate: true,
      useGemini: false,
      onBroadcastSse: broadcastSentinelEvent,
    }).catch(() => undefined);
  });

  // KSB Sentinel HTTP metrics & SQLi probe inspection middleware (for JSON/API routes after express.json)
  app.use((req: CorrelatedRequest, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api') && !req.path.startsWith('/api/auth')) {
      res.on('finish', () => {
        sentinelMetrics.recordHttpOutcome(res.statusCode);
      });
    }

    if (
      req.path.startsWith('/api') &&
      !req.path.startsWith('/api/auth') &&
      !req.path.endsWith('/media') &&
      req.path !== '/api/public/telemetry/client-error'
    ) {
      const sqliHit = detectSqlInjectionInRequest(req);
      if (sqliHit.detected) {
        const sentinelDb = resolveSentinelDb();
        recordSecurityAlert({
          category: 'sql_injection',
          severity: 'HIGH',
          actorIp: getClientIp(req),
          path: req.path,
          summary: `Percobaan SQL injection (${sqliHit.patternName}) diblokir pada ${req.method} ${req.path}.`,
          evidence: {
            patternName: sqliHit.patternName,
            fieldPath: sqliHit.fieldPath,
            requestId: req.requestId,
          },
          blocked: true,
          db: sentinelDb,
        });
        void reportAndHandleIncident({
          sourceLayer: 'rest_api',
          affectedModule: req.path,
          errorCode: 'SQLI_PROBE_BLOCKED',
          errorMessage: `Percobaan SQL injection (${sqliHit.patternName}) diblokir pada ${req.path}.`,
          evidence: {
            patternName: sqliHit.patternName,
            fieldPath: sqliHit.fieldPath,
          },
          requestedSeverity: 'HIGH',
          requestId: req.requestId,
          useGemini: false,
          onBroadcastSse: broadcastSentinelEvent,
        }).catch(() => undefined);
        res.status(400).json({
          error: 'Permintaan ditolak oleh filter keamanan input.',
          requestId: req.requestId,
        });
        return;
      }
    }
    next();
  });

  function getClientIp(req: Request): string {
    return req.ip || req.socket?.remoteAddress || 'unknown';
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
  if (IS_PROD) {
    // Production never downgrades SameSite based on untrusted client headers
    return isHttps ? '; Secure; SameSite=Strict' : '; SameSite=Lax';
  }
  // Non-production HTTPS (e.g., AI Studio iFrame preview) requires SameSite=None; Partitioned
  return isHttps ? '; Secure; SameSite=None; Partitioned' : '; SameSite=Lax';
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
  const referer = req.header('referer');

  if (origin) {
    if (!expectedHost) return false;
    try {
      const parsedOrigin = new URL(origin);
      const originHost = parsedOrigin.host.toLowerCase();
      if (originHost === expectedHost) {
        return true;
      }
      // In non-prod local dev proxies, Host may be localhost/127.0.0.1 while browser Origin is preview host
      if (
        !IS_PROD &&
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

  if (referer && expectedHost) {
    try {
      const refHost = new URL(referer).host.toLowerCase();
      if (refHost !== expectedHost) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return hasCustomHeader;
}

interface AdminAuthedRequest extends Request {
  adminActor?: RbacActorContext;
}

function requireAdminAuth(req: AdminAuthedRequest, res: Response, next: NextFunction) {
  const cookieToken = readCookieValue(req, ADMIN_SESSION_COOKIE);
  const actor = resolveAuthenticatedAdminActor(cookieToken);
  if (!actor) {
    sentinelMetrics.recordAuthFailure();
    try {
      recordSecurityAlert({
        category: 'unauthorized_access',
        severity: 'MEDIUM',
        actorIp: getClientIp(req),
        path: req.originalUrl || req.path,
        summary: `Akses tidak terautentikasi ke endpoint admin ${req.method} ${req.originalUrl || req.path} ditolak (401).`,
        evidence: { method: req.method, path: req.originalUrl || req.path },
        blocked: true,
        db: resolveSentinelDb(),
      });
    } catch {
      // keep auth fail-closed
    }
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
    try {
      recordSecurityAlert({
        category: 'csrf_session_abuse',
        severity: 'HIGH',
        actorIp: getClientIp(req),
        actorUsername: actor.username,
        path: req.originalUrl || req.path,
        summary: `Validasi asal sesi (CSRF/Origin) gagal pada ${req.method} ${req.originalUrl || req.path}.`,
        evidence: { method: req.method, role: actor.role },
        blocked: true,
        db: resolveSentinelDb(),
      });
    } catch {
      // keep fail-closed
    }
    res.status(403).json({
      error: 'Permintaan ditolak karena validasi asal sesi tidak sesuai.',
    });
    return;
  }

  req.adminActor = actor;
  next();
}

function requirePermission(permission: RbacPermission) {
  return (req: AdminAuthedRequest, res: Response, next: NextFunction) => {
    try {
      assertAuthorized(req.adminActor, permission);
      next();
    } catch (err) {
      if (err instanceof RbacAuthorizationError) {
        if (req.adminActor) {
          recordRbacSecurityAuditEvent({
            actorUsername: req.adminActor.username,
            action: 'RBAC_ACCESS_DENIED',
            targetId: req.path,
            summary: `Akses ditolak ke ${req.method} ${req.path}: role ${req.adminActor.role} tidak memiliki izin ${permission}.`,
            metadata: {
              role: req.adminActor.role,
              permission,
              code: err.code,
              path: req.path,
            },
          });
          const isEscalation =
            permission === 'users.manage_roles' ||
            err.code === 'PRIVILEGE_ESCALATION_BLOCKED' ||
            err.code === 'SELF_ROLE_MODIFICATION_FORBIDDEN' ||
            err.code === 'OWNER_PROTECTED';
          try {
            recordSecurityAlert({
              category: isEscalation ? 'privilege_escalation' : 'unauthorized_access',
              severity: isEscalation ? 'HIGH' : 'MEDIUM',
              actorIp: getClientIp(req),
              actorUsername: req.adminActor.username,
              path: req.originalUrl || req.path,
              summary: `RBAC menolak ${req.adminActor.username} (${req.adminActor.role}) untuk izin ${permission}.`,
              evidence: { code: err.code, permission, role: req.adminActor.role },
              blocked: true,
              db: resolveSentinelDb(),
            });
          } catch {
            // non-fatal
          }
        }
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      res.status(403).json({ error: 'Akses ditolak.' });
    }
  };
}

function assertReqPermission(
  req: AdminAuthedRequest,
  permission: RbacPermission
): RbacActorContext {
  try {
    return assertAuthorized(req.adminActor, permission);
  } catch (err) {
    if (err instanceof RbacAuthorizationError && req.adminActor) {
      recordRbacSecurityAuditEvent({
        actorUsername: req.adminActor.username,
        action: 'RBAC_ACCESS_DENIED',
        targetId: req.path,
        summary: `Akses ditolak ke ${req.method} ${req.path}: role ${req.adminActor.role} tidak memiliki izin ${permission}.`,
        metadata: {
          role: req.adminActor.role,
          permission,
          code: err.code,
          path: req.path,
        },
      });
      try {
        recordSecurityAlert({
          category: 'unauthorized_access',
          severity: 'MEDIUM',
          actorIp: getClientIp(req),
          actorUsername: req.adminActor.username,
          path: req.originalUrl || req.path,
          summary: `RBAC menolak ${req.adminActor.username} (${req.adminActor.role}) untuk izin ${permission}.`,
          evidence: { code: err.code, permission, role: req.adminActor.role },
          blocked: true,
          db: resolveSentinelDb(),
        });
      } catch {
        // non-fatal
      }
    }
    throw err;
  }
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
  return '';
}

function requireTechAuth(req: TechAuthedRequest, res: Response, next: NextFunction) {
  if (typeof req.query.token === 'string' && req.query.token.trim() !== '') {
    res.status(400).json({
      error:
        'Token akses teknisi tidak diizinkan melalui parameter URL. Gunakan header Authorization Bearer.',
    });
    return;
  }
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

function broadcastSentinelEvent(eventType: string, data: unknown) {
  const payload = JSON.stringify({
    type: eventType,
    timestamp: new Date().toISOString(),
    payload: data,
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

app.get('/api/ready', (_req: Request, res: Response) => {
  try {
    const db = getDb();
    db.prepare('SELECT 1 AS ok').get();
    fs.accessSync(getDataDir(), fs.constants.W_OK);
    res.json({
      ok: true,
      sqlite: 'ok',
      dataDirWritable: true,
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      ok: false,
      sqlite: 'unavailable',
      timestamp: new Date().toISOString(),
    });
  }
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
      error: IS_PROD ? 'Gagal memuat katalog layanan.' : err instanceof Error ? err.message : 'Gagal memuat katalog layanan.',
    });
  }
});

publicRouter.get('/availability', (req: Request, res: Response) => {
  try {
    const dateISO = String(req.query.date ?? '').trim();
    const categoryId = String(req.query.categoryId ?? '').trim() || undefined;
    const availability = getPublicAvailabilityForDate(dateISO, categoryId);
    res.json(availability);
  } catch (err) {
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    res.status(statusCode).json({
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

  if (!publicOrderBuckets.check(getClientIp(req))) {
    sentinelMetrics.recordRateLimitHit();
    try {
      recordSecurityAlert({
        category: 'rate_limit_exceeded',
        severity: 'MEDIUM',
        actorIp: getClientIp(req),
        path: '/api/public/orders',
        summary: 'Rate limit pembuatan order publik terlampaui.',
        blocked: true,
        db: resolveSentinelDb(),
      });
    } catch {
      // non-fatal
    }
    res.status(429).json({
      error: 'Terlalu banyak permintaan dari perangkat Anda. Coba lagi 1 menit lagi.',
    });
    return;
  }

  try {
    const body = req.body ?? {};
    // Strict public field whitelisting (SEC-05: cannot inject isTest, status, pricing, or technicianId)
    const order = createPublicOrderTx(
      {
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        address: body.address,
        area: body.area,
        date: body.date,
        time: body.time,
        leadSource: body.leadSource,
        campaignTag: body.campaignTag,
        externalRef: body.externalRef,
        idempotencyKey:
          body.idempotencyKey ?? req.header('x-idempotency-key') ?? undefined,
        categoryId: body.categoryId,
        jasa: body.jasa,
        detail: body.detail,
        specId: body.specId,
        conditionId: body.conditionId,
        customServiceName: body.customServiceName,
        notes: body.notes,
        isTest: false,
      },
      'public_portal'
    );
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
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    res.status(statusCode).json({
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

  if (!trackOrderBuckets.check(getClientIp(req))) {
    sentinelMetrics.recordRateLimitHit();
    try {
      recordSecurityAlert({
        category: 'rate_limit_exceeded',
        severity: 'MEDIUM',
        actorIp: getClientIp(req),
        path: '/api/public/track',
        summary: 'Rate limit pelacakan order publik terlampaui.',
        blocked: true,
        db: resolveSentinelDb(),
      });
    } catch {
      // non-fatal
    }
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

publicRouter.post('/telemetry/client-error', async (req: CorrelatedRequest, res: Response) => {
  if (!clientTelemetryBuckets.check(getClientIp(req))) {
    sentinelMetrics.recordRateLimitHit();
    res.status(429).json({ error: 'Terlalu banyak laporan telemetri error.' });
    return;
  }

  const body = req.body ?? {};
  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
  if (!rawMessage) {
    res.status(400).json({ error: 'Pesan error wajib disertakan.' });
    return;
  }

  const source = sanitizeTelemetryString(String(body.source ?? 'ErrorBoundary'), 60);
  const route = sanitizeTelemetryString(String(body.route ?? '/'), 160);
  const stackSummary = typeof body.stack === 'string' ? body.stack.slice(0, 3000) : null;

  try {
    const result = await reportAndHandleIncident({
      sourceLayer: 'frontend_react',
      affectedModule: `frontend:${route}`,
      errorCode: source,
      errorMessage: rawMessage.slice(0, 1000),
      stackSummary,
      evidence: {
        route,
        source,
        userAgent: sanitizeTelemetryString(String(req.header('user-agent') ?? ''), 120),
      },
      requestedSeverity: 'LOW',
      requestId: req.requestId,
      autoRemediate: true,
      useGemini: false,
      onBroadcastSse: broadcastSentinelEvent,
    });
    res.status(201).json({
      ok: true,
      incidentId: result.incident.id,
      status: result.incident.status,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal merekam laporan error frontend.',
    });
  }
});

publicRouter.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint publik tidak ditemukan.' });
});

app.use('/api/public', publicRouter);

// =============================================================================
// 2. WEBHOOK ENDPOINT (/api/webhooks/leads) — Constant-time secret & idempotency
// =============================================================================
app.post('/api/webhooks/leads', (req: Request, res: Response) => {
  if (!webhookBuckets.check(getClientIp(req))) {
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
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    res.status(statusCode).json({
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
  if (!techTaskBuckets.check(getClientIp(req))) {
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
    void processSheetsQueueTick(false);
    res.json({ ok: true, task });
  } catch (err) {
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    res.status(statusCode).json({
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
  if (!techTaskBuckets.check(getClientIp(req))) {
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
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal memperbarui progres tugas.',
    });
  }
}

techRouter.patch('/orders/:orderId', handleTechOrderUpdate);
techRouter.post('/orders/:orderId', handleTechOrderUpdate);

techRouter.get('/orders/:orderId/media', (req: TechAuthedRequest, res: Response) => {
  const verified = req.techAuth!;
  const requestedOrderId = String(req.params.orderId ?? '').trim();
  if (requestedOrderId !== verified.orderId) {
    res.status(403).json({
      error: 'Akses ditolak: token teknisi hanya berlaku untuk 1 order yang ditugaskan.',
    });
    return;
  }
  try {
    const db = getDb();
    res.json({ ok: true, media: listOrderMediaMetadata(db, verified.orderId) });
  } catch (err) {
    const statusCode = err instanceof UploadValidationError ? err.statusCode : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal memuat daftar media order.',
    });
  }
});

techRouter.post('/orders/:orderId/media', async (req: TechAuthedRequest, res: Response) => {
  if (!techTaskBuckets.check(getClientIp(req))) {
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
    const parsed = await parseMultipartRequest(req);
    if (parsed.files.length === 0) {
      res.status(400).json({ error: 'Minimal 1 file foto wajib dilampirkan.' });
      return;
    }

    const bucketRaw = String(parsed.fields.bucket ?? 'before').trim();
    if (bucketRaw !== 'before' && bucketRaw !== 'after') {
      res.status(400).json({
        error: 'Teknisi hanya dapat mengunggah foto ke bucket before atau after.',
      });
      return;
    }

    const db = getDb();
    const orderExists = db
      .prepare('SELECT id FROM service_orders WHERE id = ?')
      .get(verified.orderId) as { id: string } | undefined;
    if (!orderExists) {
      res.status(404).json({ error: 'Order tidak ditemukan.' });
      return;
    }

    const provider = resolveActiveStorageProvider(getDataDir());
    const uploaded: StoredMediaMetadata[] = [];

    for (const file of parsed.files) {
      const meta = await storeValidatedOrderMedia({
        db,
        provider,
        upload: {
          orderId: verified.orderId,
          bucket: bucketRaw as MediaBucket,
          mimeType: file.mimeType,
          originalFilename: file.originalFilename,
          buffer: file.buffer,
          actor: {
            actorType: 'technician',
            actorId: verified.technicianId,
            assignedOrderId: verified.orderId,
          },
        },
      });
      uploaded.push(meta);
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'order', ?, 'TECH_MEDIA_UPLOADED', ?, ?, ?)`
    ).run(
      new Date().toISOString(),
      verified.orderId,
      `tech:${verified.technicianId}`,
      `Teknisi mengunggah ${uploaded.length} file media (${bucketRaw}) pada order ${verified.orderId}.`,
      JSON.stringify({
        bucket: bucketRaw,
        mediaIds: uploaded.map((u) => u.id),
      })
    );

    broadcastSync('tech_task_updated', { orderId: verified.orderId });
    res.status(201).json({
      ok: true,
      uploaded,
      media: listOrderMediaMetadata(db, verified.orderId),
    });
  } catch (err) {
    const statusCode =
      err instanceof MultipartParseError || err instanceof UploadValidationError
        ? err.statusCode
        : err instanceof CloudStorageUnconfiguredError
          ? 503
          : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal mengunggah foto lapangan.',
    });
  }
});

techRouter.get('/media/:mediaId', async (req: TechAuthedRequest, res: Response) => {
  const verified = req.techAuth!;
  const mediaId = String(req.params.mediaId ?? '').trim();
  try {
    const db = getDb();
    const meta = getOrderMediaById(db, mediaId);
    if (!meta) {
      res.status(404).json({ error: 'File media tidak ditemukan.' });
      return;
    }
    if (meta.orderId !== verified.orderId) {
      res.status(403).json({
        error: 'Akses ditolak: token teknisi tidak boleh membaca media milik order lain.',
      });
      return;
    }

    const provider = resolveActiveStorageProvider(getDataDir());
    const bin = await provider.getObject(meta.storageKey);
    if (!bin) {
      res.status(404).json({ error: 'Objek biner media tidak ditemukan di penyimpanan.' });
      return;
    }

    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${meta.originalFilename.replace(/"/g, '')}"`
    );
    res.send(bin);
  } catch (err) {
    const statusCode =
      err instanceof UploadValidationError
        ? err.statusCode
        : err instanceof CloudStorageUnconfiguredError
          ? 503
          : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal membaca file media.',
    });
  }
});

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
    const status = getAuthStatusSummary(cookieToken, IS_PROD);
    res.json({
      authenticated: status.authenticated,
      needsSetup: status.needsSetup,
      requiresBootstrapToken: status.requiresBootstrapToken,
      ...(status.rbacEnabled || status.authenticated
        ? {
            rbacEnabled: status.rbacEnabled,
            currentOperator: status.currentOperator,
          }
        : {}),
    });
  } catch {
    res.status(500).json({ error: 'Gagal memeriksa status sesi.' });
  }
});

adminRouter.post('/auth/setup', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const lockRemaining = adminSetupLockouts.getLockoutRemainingMs(ip);
  if (lockRemaining > 0) {
    res.status(429).json({
      error: 'Terlalu banyak percobaan gagal. Silakan coba lagi setelah 15 menit.',
    });
    return;
  }
  try {
    const remember = req.body?.remember === true;
    const bootstrapToken = String(
      req.header('x-ksb-bootstrap-token') ?? req.body?.bootstrapToken ?? ''
    );
    const result = claimInitialAdminPasscode(
      String(req.body?.passcode ?? ''),
      remember,
      { bootstrapToken, isProd: IS_PROD }
    );
    adminSetupLockouts.clear(ip);
    adminLoginLockouts.clear(ip);
    setAdminSessionCookie(req, res, result.token, result.isPersistent);
    res.status(201).json({ ok: true });
  } catch (err) {
    adminSetupLockouts.recordFailure(ip);
    const statusCode =
      err instanceof AdminBootstrapAuthError ? err.statusCode : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal mengatur passcode.',
    });
  }
});

adminRouter.post('/auth/login', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const lockRemaining = adminLoginLockouts.getLockoutRemainingMs(ip);
  if (lockRemaining > 0) {
    sentinelMetrics.recordRateLimitHit();
    try {
      recordSecurityAlert({
        category: 'brute_force',
        severity: 'HIGH',
        actorIp: ip,
        actorUsername: String(req.body?.username ?? '').trim() || null,
        path: '/api/admin/auth/login',
        summary: 'Percobaan login admin ditolak karena IP sedang terkunci (brute-force lockout).',
        blocked: true,
        db: resolveSentinelDb(),
      });
    } catch {
      // non-fatal
    }
    const mins = Math.max(1, Math.ceil(lockRemaining / 60000));
    res.status(429).json({
      error: `Akses diblokir sementara selama ${mins} menit karena terlalu banyak percobaan.`,
    });
    return;
  }
  try {
    const remember = req.body?.remember === true;
    const username = String(req.body?.username ?? '').trim();
    const password = String(req.body?.password ?? '');
    if (username) {
      const result = loginOperatorWithCredentials(username, password, remember);
      adminLoginLockouts.clear(ip);
      setAdminSessionCookie(req, res, result.token, result.isPersistent);
      res.json({ ok: true, operator: result.operator });
      return;
    }

    const result = loginAdminWithPasscode(
      String(req.body?.passcode ?? ''),
      remember
    );
    adminLoginLockouts.clear(ip);
    setAdminSessionCookie(req, res, result.token, result.isPersistent);
    res.json({ ok: true });
  } catch (err) {
    sentinelMetrics.recordAuthFailure();
    const lockedNow = adminLoginLockouts.recordFailure(ip);
    try {
      const attemptedUser = String(req.body?.username ?? '').trim() || null;
      const sentinelDb = resolveSentinelDb();
      recordSecurityAlert({
        category: lockedNow ? 'brute_force' : 'suspicious_login',
        severity: lockedNow ? 'HIGH' : 'LOW',
        actorIp: ip,
        actorUsername: attemptedUser,
        path: '/api/admin/auth/login',
        summary: lockedNow
          ? 'Brute-force login terdeteksi: ambang gagal login tercapai, IP dikunci 15 menit.'
          : 'Percobaan login admin gagal.',
        evidence: { lockedNow },
        blocked: true,
        db: sentinelDb,
      });
      if (lockedNow) {
        void reportAndHandleIncident({
          sourceLayer: 'auth_session',
          affectedModule: '/api/admin/auth/login',
          errorCode: 'BRUTE_FORCE_LOCKOUT',
          errorMessage: 'Brute-force login terdeteksi dan IP dikunci sementara selama 15 menit.',
          requestedSeverity: 'HIGH',
          useGemini: false,
          onBroadcastSse: broadcastSentinelEvent,
        }).catch(() => undefined);
      }
    } catch {
      // non-fatal
    }
    const statusCode =
      err instanceof AdminBootstrapAuthError ? err.statusCode : 401;
    res.status(statusCode).json({
      error: err instanceof AdminBootstrapAuthError ? err.message : 'Passcode salah',
    });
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
  const ip = getClientIp(req);
  const lockRemaining = adminChangePassLockouts.getLockoutRemainingMs(ip);
  if (lockRemaining > 0) {
    const mins = Math.max(1, Math.ceil(lockRemaining / 60000));
    res.status(429).json({
      error: `Terlalu banyak percobaan ubah passcode gagal. Coba lagi dalam ${mins} menit.`,
    });
    return;
  }
  try {
    const remember = req.body?.remember === true;
    const result = changeAdminPasscode(
      String(req.body?.currentPasscode ?? ''),
      String(req.body?.newPasscode ?? ''),
      remember
    );
    adminChangePassLockouts.clear(ip);
    setAdminSessionCookie(req, res, result.token, result.isPersistent);
    res.json({ ok: true });
  } catch (err) {
    adminChangePassLockouts.recordFailure(ip);
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal mengganti passcode.',
    });
  }
});

adminRouter.get(
  '/operators',
  requirePermission('users.manage_roles'),
  (req: AdminAuthedRequest, res: Response) => {
    try {
      res.json({ ok: true, operators: listOperatorUsers(req.adminActor) });
    } catch (err) {
      const statusCode =
        err instanceof RbacAuthorizationError || err instanceof AdminBootstrapAuthError
          ? err.statusCode
          : 400;
      res.status(statusCode).json({
        error: err instanceof Error ? err.message : 'Gagal memuat daftar operator.',
        ...(err instanceof RbacAuthorizationError ? { code: err.code } : {}),
      });
    }
  }
);

adminRouter.post(
  '/operators',
  requirePermission('users.manage_roles'),
  (req: AdminAuthedRequest, res: Response) => {
    try {
      const operator = createOperatorUserTx(req.adminActor, {
        username: String(req.body?.username ?? ''),
        displayName: String(req.body?.displayName ?? ''),
        role: String(req.body?.role ?? '') as RbacRole,
        password: String(req.body?.password ?? ''),
      });
      res.status(201).json({
        ok: true,
        operator,
        operators: listOperatorUsers(req.adminActor),
      });
    } catch (err) {
      const statusCode =
        err instanceof RbacAuthorizationError || err instanceof AdminBootstrapAuthError
          ? err.statusCode
          : 400;
      res.status(statusCode).json({
        error: err instanceof Error ? err.message : 'Gagal membuat akun operator.',
        ...(err instanceof RbacAuthorizationError ? { code: err.code } : {}),
      });
    }
  }
);

adminRouter.patch(
  '/operators/:id/role',
  requirePermission('users.manage_roles'),
  (req: AdminAuthedRequest, res: Response) => {
    try {
      const operator = updateOperatorRoleTx(
        req.adminActor,
        String(req.params.id ?? '').trim(),
        String(req.body?.role ?? '').trim() as RbacRole
      );
      res.json({
        ok: true,
        operator,
        operators: listOperatorUsers(req.adminActor),
      });
    } catch (err) {
      const statusCode =
        err instanceof RbacAuthorizationError || err instanceof AdminBootstrapAuthError
          ? err.statusCode
          : 400;
      res.status(statusCode).json({
        error: err instanceof Error ? err.message : 'Gagal mengubah role operator.',
        ...(err instanceof RbacAuthorizationError ? { code: err.code } : {}),
      });
    }
  }
);

adminRouter.patch(
  '/operators/:id/active',
  requirePermission('users.manage_roles'),
  (req: AdminAuthedRequest, res: Response) => {
    try {
      const operator = setOperatorActiveTx(
        req.adminActor,
        String(req.params.id ?? '').trim(),
        Boolean(req.body?.isActive)
      );
      res.json({
        ok: true,
        operator,
        operators: listOperatorUsers(req.adminActor),
      });
    } catch (err) {
      const statusCode =
        err instanceof RbacAuthorizationError || err instanceof AdminBootstrapAuthError
          ? err.statusCode
          : 400;
      res.status(statusCode).json({
        error: err instanceof Error ? err.message : 'Gagal mengubah status aktif operator.',
        ...(err instanceof RbacAuthorizationError ? { code: err.code } : {}),
      });
    }
  }
);

adminRouter.post(
  '/operators/:id/revoke-sessions',
  requirePermission('users.manage_roles'),
  (req: AdminAuthedRequest, res: Response) => {
    try {
      const result = revokeOperatorSessionsTx(
        req.adminActor,
        String(req.params.id ?? '').trim()
      );
      res.json({
        ok: true,
        ...result,
        operators: listOperatorUsers(req.adminActor),
      });
    } catch (err) {
      const statusCode =
        err instanceof RbacAuthorizationError || err instanceof AdminBootstrapAuthError
          ? err.statusCode
          : 400;
      res.status(statusCode).json({
        error: err instanceof Error ? err.message : 'Gagal mencabut sesi operator.',
        ...(err instanceof RbacAuthorizationError ? { code: err.code } : {}),
      });
    }
  }
);

adminRouter.get('/events', requirePermission('orders.read'), (req: Request, res: Response) => {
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

adminRouter.get('/bootstrap', requirePermission('orders.read'), (req: AdminAuthedRequest, res: Response) => {
  try {
    const canViewFinancials = hasPermission(req.adminActor, 'orders.view_financials');
    const canReadAudit = hasPermission(req.adminActor, 'audit.read');
    const rawOrders = getAllOrders();
    const orders = canViewFinancials
      ? rawOrders
      : rawOrders.map((o) => ({ ...o, operationalCost: 0, technicianFee: 0 }));

    res.json({
      orders,
      tariffs: getAllTariffs(),
      technicians: getAllTechnicians(),
      auditEvents: canReadAudit ? getAuditEvents(50) : [],
      adisReport: canReadAudit ? runAdisAudit() : null,
      settings: getSystemSettings(),
      sheetsMirror: getSheetsMirrorStatus(),
      currentOperator: req.adminActor
        ? { userId: req.adminActor.userId, username: req.adminActor.username, role: req.adminActor.role }
        : null,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memuat database SQLite.',
    });
  }
});

adminRouter.get('/settings', requirePermission('integrations.manage'), (_req: Request, res: Response) => {
  try {
    res.json({ settings: getSystemSettings() });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal membaca pengaturan sistem.',
    });
  }
});

adminRouter.put('/settings', requirePermission('integrations.manage'), (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const updated = updateSystemSettingsTx({
      publicBaseUrl: body.publicBaseUrl,
      embedAllowedOrigins: body.embedAllowedOrigins,
      bookingMaxDaysAhead: body.bookingMaxDaysAhead,
      closedWeekdays: body.closedWeekdays,
      holidayDatesISO: body.holidayDatesISO,
      maxOrdersPerTechPerDay: body.maxOrdersPerTechPerDay,
      enforceTechSpecialtyFilter: body.enforceTechSpecialtyFilter,
      dpCancellationPolicy: body.dpCancellationPolicy,
      lunasSurveyDeductionIdr: body.lunasSurveyDeductionIdr,
      requireRefundReference: body.requireRefundReference,
      invoiceFormat: body.invoiceFormat,
      auditRetentionDays: body.auditRetentionDays,
      backupRetentionDays: body.backupRetentionDays,
      preRestoreRetentionDays: body.preRestoreRetentionDays,
      mediaRetentionDays: body.mediaRetentionDays,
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

adminRouter.get('/orders', requirePermission('orders.read'), (req: AdminAuthedRequest, res: Response) => {
  try {
    const canViewFinancials = hasPermission(req.adminActor, 'orders.view_financials');
    const rawOrders = getAllOrders();
    const orders = canViewFinancials
      ? rawOrders
      : rawOrders.map((o) => ({ ...o, operationalCost: 0, technicianFee: 0 }));
    res.json({ orders });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memuat daftar order.',
    });
  }
});

adminRouter.post('/orders', (req: AdminAuthedRequest, res: Response) => {
  try {
    const isEdit = Boolean(req.body?.id);
    assertReqPermission(req, isEdit ? 'orders.edit' : 'orders.create');
    if (req.body?.status === 'Dibatalkan') {
      assertReqPermission(req, 'orders.cancel');
    }
    if (Number(req.body?.paidAmount ?? 0) > 0 || req.body?.paymentStatus === 'Lunas' || req.body?.paymentStatus === 'DP') {
      assertReqPermission(req, 'orders.payment_record');
    }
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
    if (err instanceof RbacAuthorizationError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal menyimpan order.',
    });
  }
});

adminRouter.patch('/orders/:id/status', (req: AdminAuthedRequest, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '');
    const status = req.body?.status as OrderStatus;
    assertReqPermission(req, status === 'Dibatalkan' ? 'orders.cancel' : 'orders.edit');
    updateOrderStatusTx(orderId, status);
    broadcastSync('order_status');
    void processSheetsQueueTick(false);
    res.json({
      ok: true,
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    if (err instanceof RbacAuthorizationError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal mengubah status order.',
    });
  }
});

adminRouter.patch('/orders/:id/payment', requirePermission('orders.payment_record'), (req: AdminAuthedRequest, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '');
    const paymentStatus = req.body?.paymentStatus as PaymentStatus;
    const paymentMethod = req.body?.paymentMethod as PaymentMethod;
    const paidAmount = req.body?.paidAmount as number | undefined;
    const payment = updateOrderPaymentTx(
      orderId,
      paymentStatus,
      paymentMethod,
      paidAmount,
      req.adminActor?.username ?? 'admin'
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
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    if (statusCode === 409) {
      const msg = err instanceof Error ? err.message : 'Konflik integritas pembayaran order.';
      try {
        recordSecurityAlert({
          category: 'suspicious_payment_modification',
          severity: 'HIGH',
          actorIp: getClientIp(req),
          actorUsername: req.adminActor?.username ?? null,
          path: req.path,
          summary: `Modifikasi pembayaran berisiko ditolak (409): ${msg}`,
          evidence: { orderId: req.params.id },
          blocked: true,
          db: resolveSentinelDb(),
        });
      } catch {
        // non-fatal
      }
      void reportAndHandleIncident({
        sourceLayer: 'payment_invoice',
        affectedModule: 'payment_ledger',
        errorCode: 'PAYMENT_CONFLICT_409',
        errorMessage: msg,
        requestedSeverity: 'HIGH',
        useGemini: false,
        onBroadcastSse: broadcastSentinelEvent,
      }).catch(() => undefined);
    }
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal memperbarui pembayaran order.',
    });
  }
});

adminRouter.get('/orders/:id/ledger', requirePermission('orders.view_financials'), (req: Request, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '').trim();
    const data = getOrderLedgerSummaryTx(orderId);
    res.json({ ok: true, ...data });
  } catch (err) {
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal membaca ledger pembayaran order.',
    });
  }
});

adminRouter.post('/orders/:id/ledger', (req: AdminAuthedRequest, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '').trim();
    const body = req.body ?? {};
    const txType = String(body.transactionType ?? '').trim() as LedgerTransactionType;
    const isRefundOrAdjustment =
      txType === 'REFUND' ||
      txType === 'REVERSAL' ||
      txType === 'ADJUSTMENT_PLUS' ||
      txType === 'ADJUSTMENT_MINUS';
    const actor = assertReqPermission(
      req,
      isRefundOrAdjustment ? 'orders.refund_approve' : 'orders.payment_record'
    );

    const idempotencyKey =
      String(
        req.header('idempotency-key') ??
          req.header('x-idempotency-key') ??
          body.idempotencyKey ??
          ''
      ).trim() || null;

    const result = recordOrderLedgerMutationTx({
      orderId,
      transactionType: txType,
      amount: Number(body.amount),
      paymentMethod: body.paymentMethod as PaymentMethod,
      notes: body.notes !== undefined ? String(body.notes) : '',
      referenceTransactionId: body.referenceTransactionId
        ? String(body.referenceTransactionId).trim()
        : null,
      createdBy: actor.username,
      idempotencyKey,
      metadata:
        body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
          ? (body.metadata as Record<string, unknown>)
          : { via: 'api_admin_ledger', role: actor.role },
    });

    if (!result.duplicate) {
      broadcastSync('order_payment', { orderId });
      void processSheetsQueueTick(false);
    }

    res.status(result.duplicate ? 200 : 201).json({
      ok: true,
      duplicate: result.duplicate,
      transaction: result.transaction,
      summary: result.summary,
      transactions: result.transactions,
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    if (err instanceof RbacAuthorizationError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    if (statusCode === 409) {
      const msg = err instanceof Error ? err.message : 'Konflik integritas ledger pembayaran.';
      try {
        recordSecurityAlert({
          category: 'suspicious_payment_modification',
          severity: 'HIGH',
          actorIp: getClientIp(req),
          actorUsername: req.adminActor?.username ?? null,
          path: req.path,
          summary: `Modifikasi pembayaran/ledger berisiko ditolak (409): ${msg}`,
          evidence: { orderId: req.params.id },
          blocked: true,
          db: resolveSentinelDb(),
        });
      } catch {
        // non-fatal
      }
      void reportAndHandleIncident({
        sourceLayer: 'payment_invoice',
        affectedModule: 'payment_ledger',
        errorCode: 'PAYMENT_CONFLICT_409',
        errorMessage: msg,
        requestedSeverity: 'HIGH',
        useGemini: false,
        onBroadcastSse: broadcastSentinelEvent,
      }).catch(() => undefined);
    }
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal mencatat transaksi ledger pembayaran.',
    });
  }
});

adminRouter.get('/reconciliation', requirePermission('orders.view_financials'), (_req: Request, res: Response) => {
  try {
    const report = getFinancialReconciliationTx();
    res.json({ ok: true, report });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal menjalankan rekonsiliasi keuangan.',
    });
  }
});

adminRouter.get('/orders/:id/media', requirePermission('orders.read'), (req: Request, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '').trim();
    const db = getDb();
    res.json({ ok: true, media: listOrderMediaMetadata(db, orderId) });
  } catch (err) {
    const statusCode = err instanceof UploadValidationError ? err.statusCode : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal memuat media order.',
    });
  }
});

adminRouter.post('/orders/:id/media', requirePermission('orders.edit'), async (req: AdminAuthedRequest, res: Response) => {
  try {
    const orderId = String(req.params.id ?? '').trim();
    const db = getDb();
    const orderExists = db
      .prepare('SELECT id FROM service_orders WHERE id = ?')
      .get(orderId) as { id: string } | undefined;
    if (!orderExists) {
      res.status(404).json({ error: 'Order tidak ditemukan.' });
      return;
    }

    const parsed = await parseMultipartRequest(req);
    if (parsed.files.length === 0) {
      res.status(400).json({ error: 'Minimal 1 file gambar wajib dilampirkan.' });
      return;
    }

    const bucketRaw = String(parsed.fields.bucket ?? 'before').trim();
    if (bucketRaw !== 'before' && bucketRaw !== 'after' && bucketRaw !== 'document') {
      res.status(400).json({
        error: 'Bucket media harus bernilai before, after, atau document.',
      });
      return;
    }

    const provider = resolveActiveStorageProvider(getDataDir());
    const uploaded: StoredMediaMetadata[] = [];
    const actorUsername = req.adminActor?.username ?? 'admin';

    for (const file of parsed.files) {
      const meta = await storeValidatedOrderMedia({
        db,
        provider,
        upload: {
          orderId,
          bucket: bucketRaw as MediaBucket,
          mimeType: file.mimeType,
          originalFilename: file.originalFilename,
          buffer: file.buffer,
          actor: {
            actorType: 'admin',
            actorId: actorUsername,
          },
        },
      });
      uploaded.push(meta);
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'order', ?, 'ORDER_MEDIA_UPLOADED', ?, ?, ?)`
    ).run(
      new Date().toISOString(),
      orderId,
      actorUsername,
      `Operator mengunggah ${uploaded.length} file media (${bucketRaw}) pada order ${orderId}.`,
      JSON.stringify({
        bucket: bucketRaw,
        mediaIds: uploaded.map((u) => u.id),
      })
    );

    broadcastSync('order_media_updated', { orderId });
    res.status(201).json({
      ok: true,
      uploaded,
      media: listOrderMediaMetadata(db, orderId),
    });
  } catch (err) {
    const statusCode =
      err instanceof MultipartParseError || err instanceof UploadValidationError
        ? err.statusCode
        : err instanceof CloudStorageUnconfiguredError
          ? 503
          : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal mengunggah media order.',
    });
  }
});

adminRouter.get('/media/:mediaId', requirePermission('orders.read'), async (req: Request, res: Response) => {
  try {
    const mediaId = String(req.params.mediaId ?? '').trim();
    const db = getDb();
    const meta = getOrderMediaById(db, mediaId);
    if (!meta) {
      res.status(404).json({ error: 'Media order tidak ditemukan.' });
      return;
    }

    const provider = resolveActiveStorageProvider(getDataDir());
    const bin = await provider.getObject(meta.storageKey);
    if (!bin) {
      res.status(404).json({ error: 'Objek biner media tidak ditemukan di penyimpanan.' });
      return;
    }

    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${meta.originalFilename.replace(/"/g, '')}"`
    );
    res.send(bin);
  } catch (err) {
    const statusCode =
      err instanceof UploadValidationError
        ? err.statusCode
        : err instanceof CloudStorageUnconfiguredError
          ? 503
          : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal mengambil file media.',
    });
  }
});

adminRouter.delete('/media/:mediaId', requirePermission('orders.edit'), async (req: AdminAuthedRequest, res: Response) => {
  try {
    const mediaId = String(req.params.mediaId ?? '').trim();
    const db = getDb();
    const provider = resolveActiveStorageProvider(getDataDir());
    const deleted = await softDeleteOrderMedia({ db, provider, mediaId });
    if (!deleted) {
      res.status(404).json({ error: 'Media order tidak ditemukan.' });
      return;
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'order', ?, 'ORDER_MEDIA_DELETED', ?, ?, ?)`
    ).run(
      new Date().toISOString(),
      deleted.orderId,
      req.adminActor?.username ?? 'admin',
      `Menghapus media ${deleted.id} (${deleted.bucket}) dari order ${deleted.orderId}.`,
      JSON.stringify({ mediaId: deleted.id, storageKey: deleted.storageKey })
    );

    broadcastSync('order_media_updated', { orderId: deleted.orderId });
    res.json({ ok: true, deleted });
  } catch (err) {
    const statusCode =
      err instanceof UploadValidationError
        ? err.statusCode
        : err instanceof CloudStorageUnconfiguredError
          ? 503
          : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal menghapus media order.',
    });
  }
});

adminRouter.post('/media/cleanup-orphans', requirePermission('backups.manage'), async (req: AdminAuthedRequest, res: Response) => {
  try {
    const db = getDb();
    const provider = resolveActiveStorageProvider(getDataDir());
    const result = await cleanupOrphanedMediaFiles({ db, provider });
    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'order_media', 'MEDIA_ORPHAN_CLEANUP', ?, ?, ?)`
    ).run(
      new Date().toISOString(),
      req.adminActor?.username ?? 'admin',
      `Pembersihan media yatim selesai (${result.deletedKeys.length} file dihapus dari ${result.scannedKeys} objek).`,
      JSON.stringify(result)
    );
    res.json({ ok: true, ...result });
  } catch (err) {
    const statusCode = err instanceof CloudStorageUnconfiguredError ? 503 : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal membersihkan file media yatim.',
    });
  }
});

adminRouter.post('/orders/:id/rotate-tech-token', requirePermission('orders.assign_technician'), (req: Request, res: Response) => {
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

adminRouter.post('/orders/:id/revoke-tech-token', requirePermission('orders.assign_technician'), (req: Request, res: Response) => {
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

adminRouter.delete('/orders/test-orders', requirePermission('orders.cancel'), (_req: Request, res: Response) => {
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

adminRouter.delete('/orders/:id', requirePermission('orders.cancel'), (req: Request, res: Response) => {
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
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal menghapus order.',
    });
  }
});

adminRouter.get('/technicians', requirePermission('orders.read'), (_req: Request, res: Response) => {
  try {
    res.json({ technicians: getAllTechnicians() });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memuat teknisi.',
    });
  }
});

adminRouter.post('/technicians', requirePermission('technicians.manage'), (req: Request, res: Response) => {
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

adminRouter.patch('/technicians/:id/toggle', requirePermission('technicians.manage'), (req: Request, res: Response) => {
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

adminRouter.delete('/technicians/:id', requirePermission('technicians.manage'), (req: Request, res: Response) => {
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

adminRouter.post('/tariffs', requirePermission('tariffs.manage'), (req: Request, res: Response) => {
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

adminRouter.put('/tariffs/:id', requirePermission('tariffs.manage'), (req: Request, res: Response) => {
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

adminRouter.patch('/tariffs/:id/archive', requirePermission('tariffs.manage'), (req: Request, res: Response) => {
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

adminRouter.post('/tariffs/reset', requirePermission('tariffs.manage'), (_req: Request, res: Response) => {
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

adminRouter.get('/integrations/status', requirePermission('integrations.manage'), (_req: Request, res: Response) => {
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

adminRouter.post('/integrations/test-webhook', requirePermission('integrations.manage'), (req: Request, res: Response) => {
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
    }, { allowTestFlag: true });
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

adminRouter.get('/sheets-mirror/status', requirePermission('integrations.manage'), (_req: Request, res: Response) => {
  try {
    res.json({ status: getSheetsMirrorStatus() });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal membaca status Google Sheets Mirror.',
    });
  }
});

adminRouter.post('/sheets-mirror/resync', requirePermission('integrations.manage'), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const status = await processSheetsQueueTick(true);
    res.json({ ok: true, status });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/sheets-mirror/retry-failed', requirePermission('integrations.manage'), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const retriedCount = retryFailedSheetsQueue();
    const status = await processSheetsQueueTick(false);
    res.json({ ok: true, retriedCount, status });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/backups', requirePermission('backups.manage'), (_req: Request, res: Response) => {
  try {
    res.json({
      dataDir: getDataDir(),
      encryptionEnabled: isEncryptedBackupConfigured(),
      backups: listDailyBackups(),
    });
  } catch (err) {
    res.status(500).json({
      error: IS_PROD ? 'Gagal membaca daftar cadangan.' : err instanceof Error ? err.message : 'Gagal membaca daftar cadangan.',
    });
  }
});

adminRouter.get('/backup/export', requirePermission('backups.manage'), (req: Request, res: Response) => {
  try {
    const wantsEncrypted = req.query.encrypted === '1' || req.query.encrypted === 'true';
    const payload = buildBackupPayload();
    const plainJson = JSON.stringify(payload, null, 2);
    const todayISO = getJakartaTodayISO();

    if (wantsEncrypted) {
      if (!isEncryptedBackupConfigured()) {
        res.status(400).json({
          error: 'KSB_BACKUP_ENCRYPTION_KEY belum dikonfigurasi untuk ekspor terenkripsi.',
        });
        return;
      }
      const encryptedBody = encryptBackupText(plainJson);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="kita-siap-bantu-backup-${todayISO}.json.enc"`
      );
      res.send(encryptedBody);
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="kita-siap-bantu-backup-${todayISO}.json"`
    );
    res.send(plainJson);
  } catch (err) {
    res.status(500).json({
      error: IS_PROD ? 'Gagal mengekspor cadangan.' : err instanceof Error ? err.message : 'Gagal mengekspor cadangan.',
    });
  }
});

adminRouter.post('/backup/run', requirePermission('backups.manage'), (_req: Request, res: Response) => {
  try {
    const backup = runDailyBackupIfNeeded(true);
    res.json({
      ok: true,
      encryptionEnabled: isEncryptedBackupConfigured(),
      backup,
      backups: listDailyBackups(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal membuat cadangan server.',
    });
  }
});

adminRouter.get('/backup/readiness', requirePermission('backups.manage'), (_req: Request, res: Response) => {
  try {
    res.json({ ok: true, readiness: getBackupReadinessSummary() });
  } catch (err) {
    res.status(500).json({
      error: IS_PROD ? 'Gagal memeriksa kesiapan cadangan.' : err instanceof Error ? err.message : 'Gagal memeriksa kesiapan cadangan.',
    });
  }
});

adminRouter.post('/backup/verify', requirePermission('backups.manage'), (req: AdminAuthedRequest, res: Response) => {
  try {
    const rawBody = req.body?.payload !== undefined ? req.body.payload : req.body;
    const verification = verifyBackupBundle(rawBody);
    if (!verification.valid) {
      const severity = verification.secretLeakDetected ? 'CRITICAL' : 'HIGH';
      try {
        recordSecurityAlert({
          category: 'backup_integrity_failure',
          severity,
          actorIp: getClientIp(req),
          actorUsername: req.adminActor?.username ?? null,
          path: '/api/admin/backup/verify',
          summary: verification.issues.join(' | ') || 'Verifikasi integritas backup gagal.',
          evidence: { secretLeakDetected: verification.secretLeakDetected },
          blocked: true,
          db: resolveSentinelDb(),
        });
      } catch {
        // non-fatal
      }
      res.status(400).json({
        ok: false,
        error: verification.issues.join(' | ') || 'Verifikasi integritas backup gagal.',
        verification,
      });
      return;
    }
    res.json({ ok: true, verification });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal memverifikasi cadangan.',
    });
  }
});

adminRouter.post('/backup/import', requirePermission('backups.manage'), (req: Request, res: Response) => {
  try {
    const rawBody = req.body ?? {};
    const resolvedPayload = isEncryptedBackupEnvelope(rawBody)
      ? JSON.parse(decryptBackupText(rawBody))
      : rawBody;
    const result = importBackupTx(resolvedPayload);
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
    const statusCode = err instanceof HttpError ? err.statusCode : 400;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Gagal mengimpor backup JSON.',
    });
  }
});

adminRouter.post('/sheets/import-orders', requirePermission('integrations.manage'), (req: Request, res: Response) => {
  try {
    const result = importOrdersFromSheetsMergeTx(req.body?.orders);
    broadcastSync('sheets_merge_import');
    res.json({
      ok: true,
      ...result,
      orders: getAllOrders(),
      tariffs: getAllTariffs(),
      technicians: getAllTechnicians(),
      auditEvents: getAuditEvents(50),
      adisReport: runAdisAudit(),
    });
  } catch (err) {
    res.status(400).json({
      error:
        err instanceof Error
          ? err.message
          : 'Gagal menggabungkan order dari Google Sheets.',
    });
  }
});

adminRouter.post('/reset-sample', requirePermission('backups.manage'), (_req: Request, res: Response) => {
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

adminRouter.get('/adis/report', requirePermission('audit.read'), (_req: Request, res: Response) => {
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

adminRouter.get('/adis/bi-report', requirePermission('orders.view_financials'), (req: Request, res: Response) => {
  try {
    const rawRefDate = String(req.query.referenceDate ?? '').trim();
    if (rawRefDate && !/^\d{4}-\d{2}-\d{2}$/.test(rawRefDate)) {
      res.status(400).json({
        error: 'Parameter referenceDate harus berformat YYYY-MM-DD.',
      });
      return;
    }
    const report = computeAdisBusinessIntelligence(
      rawRefDate ? { referenceDateISO: rawRefDate } : undefined
    );
    res.json({ ok: true, report });
  } catch (err) {
    res.status(500).json({
      error: IS_PROD ? 'Gagal menyusun laporan BI ADIS.' : err instanceof Error ? err.message : 'Gagal menyusun laporan BI ADIS.',
    });
  }
});

// =============================================================================
// 4B. KSB SENTINEL ADMIN ENDPOINTS (/api/admin/sentinel/*)
// =============================================================================
adminRouter.get('/sentinel/dashboard', requirePermission('audit.read'), (_req: Request, res: Response) => {
  try {
    res.json({ ok: true, snapshot: getSentinelDashboardSnapshot() });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memuat dashboard KSB Sentinel.',
    });
  }
});

adminRouter.post('/sentinel/incidents/:id/approve', requirePermission('users.manage_roles'), async (req: AdminAuthedRequest, res: Response) => {
  try {
    const incidentId = String(req.params.id ?? '').trim();
    const adminUsername = req.adminActor?.username ?? 'owner';
    const result = await approvePendingRemediation({
      incidentId,
      adminUsername,
      db: resolveSentinelDb(),
    });
    broadcastSentinelEvent('sentinel_incident', result.incident);
    res.json({
      ok: true,
      incident: result.incident,
      remediation: result.remediation,
      snapshot: getSentinelDashboardSnapshot(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menyetujui tindakan remediasi.',
    });
  }
});

adminRouter.post('/sentinel/incidents/:id/reject', requirePermission('users.manage_roles'), (req: AdminAuthedRequest, res: Response) => {
  try {
    const incidentId = String(req.params.id ?? '').trim();
    const adminUsername = req.adminActor?.username ?? 'owner';
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
    const incident = rejectPendingRemediation({
      incidentId,
      adminUsername,
      reason,
      db: resolveSentinelDb(),
    });
    broadcastSentinelEvent('sentinel_incident', incident);
    res.json({
      ok: true,
      incident,
      snapshot: getSentinelDashboardSnapshot(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menolak tindakan remediasi.',
    });
  }
});

adminRouter.post('/sentinel/incidents/:id/close', requirePermission('users.manage_roles'), (req: AdminAuthedRequest, res: Response) => {
  try {
    const incidentId = String(req.params.id ?? '').trim();
    const adminUsername = req.adminActor?.username ?? 'owner';
    const note = typeof req.body?.note === 'string' ? req.body.note : '';
    const incident = closeIncidentByAdmin({
      incidentId,
      adminUsername,
      note,
      onBroadcastSse: broadcastSentinelEvent,
    });
    res.json({
      ok: true,
      incident,
      snapshot: getSentinelDashboardSnapshot(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menutup insiden Sentinel.',
    });
  }
});

adminRouter.post('/sentinel/kill-switch', requirePermission('users.manage_roles'), (req: AdminAuthedRequest, res: Response) => {
  try {
    const active = Boolean(req.body?.active);
    const reason = sanitizeTelemetryString(String(req.body?.reason ?? 'Diubah via dashboard admin'), 200);
    const adminUsername = req.adminActor?.username ?? 'owner';
    const resultingState = setKillSwitchState(active, adminUsername, reason, resolveSentinelDb());
    broadcastSentinelEvent('sentinel_kill_switch', { active: resultingState });
    res.json({
      ok: true,
      killSwitchActive: isKillSwitchActive(resolveSentinelDb()),
      snapshot: getSentinelDashboardSnapshot(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal mengubah status kill switch KSB Sentinel.',
    });
  }
});

adminRouter.post('/sentinel/recovery-simulation', requirePermission('backups.manage'), (_req: Request, res: Response) => {
  try {
    const drill = runIsolatedRecoverySimulation();
    res.json({
      ok: true,
      drill,
      snapshot: getSentinelDashboardSnapshot(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal menjalankan simulasi recovery terisolasi.',
    });
  }
});

adminRouter.post('/sentinel/alerts/:id/ack', requirePermission('audit.read'), (req: AdminAuthedRequest, res: Response) => {
  try {
    const alertId = String(req.params.id ?? '').trim();
    const adminUsername = req.adminActor?.username ?? 'admin';
    const acknowledged = acknowledgeSecurityAlert(alertId, adminUsername, resolveSentinelDb());
    res.json({
      ok: true,
      acknowledged,
      snapshot: getSentinelDashboardSnapshot(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menandai peringatan keamanan.',
    });
  }
});

adminRouter.post('/sentinel/notifications/:id/read', requirePermission('audit.read'), (req: Request, res: Response) => {
  try {
    const id = String(req.params.id ?? '').trim();
    const updated = acknowledgeNotification(id, resolveSentinelDb());
    res.json({
      ok: true,
      updated,
      snapshot: getSentinelDashboardSnapshot(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal menandai notifikasi telah dibaca.',
    });
  }
});

adminRouter.post('/sentinel/retry-queue/process', requirePermission('users.manage_roles'), async (_req: Request, res: Response) => {
  try {
    const result = await processRetryQueueTick(resolveSentinelDb());
    res.json({
      ok: true,
      result,
      snapshot: getSentinelDashboardSnapshot(),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Gagal memproses antrean retry Sentinel.',
    });
  }
});

adminRouter.post('/sentinel/dlq/:id/requeue', requirePermission('users.manage_roles'), (req: AdminAuthedRequest, res: Response) => {
  try {
    const dlqId = String(req.params.id ?? '').trim();
    const adminUsername = req.adminActor?.username ?? 'owner';
    const job = requeueDeadLetterJob(dlqId, adminUsername, resolveSentinelDb());
    if (!job) {
      res.status(404).json({ error: 'Entri Dead-Letter Queue tidak ditemukan.' });
      return;
    }
    res.json({
      ok: true,
      job,
      snapshot: getSentinelDashboardSnapshot(),
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Gagal memproses ulang job DLQ.',
    });
  }
});

adminRouter.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint admin tidak ditemukan.' });
});

app.use('/api/admin', adminRouter);

// SYS-05: Block direct .html access in production so entry HTML always goes through route-scoped CSP headers
if (IS_PROD) {
  app.get(['/admin.html', '/index.html', '/tech.html'], (_req: Request, res: Response) => {
    res.status(404).send('Halaman tidak ditemukan.');
  });
}

// Default-deny for any unknown /api/* namespace
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

// Centralized API error handler (malformed JSON, HttpError, secret leak check, and Sentinel incident capture)
app.use((err: unknown, req: CorrelatedRequest, res: Response, _next: NextFunction) => {
  const isSyntaxJson =
    err instanceof SyntaxError &&
    typeof (err as { status?: unknown }).status === 'number' &&
    (err as { status?: number }).status === 400 &&
    'body' in err;

  if (isSyntaxJson) {
    logEvent(
      'warn',
      'malformed_json_payload',
      {
        requestId: req.requestId,
        method: req.method,
        path: req.path,
      },
      { channel: 'request' }
    );
    res.status(400).json({
      error: 'Payload JSON tidak valid.',
      requestId: req.requestId,
    });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: !IS_PROD || err.exposeInProd ? err.message : 'Permintaan gagal diproses.',
      requestId: req.requestId,
    });
    return;
  }

  const rawMessage = err instanceof Error ? err.message : 'Internal server error';
  const rawStack = err instanceof Error && typeof err.stack === 'string' ? err.stack : '';
  const secretExposure = detectSecretExposure(
    rawStack ? `${rawMessage}\n${rawStack}` : rawMessage
  );
  if (secretExposure.exposed) {
    try {
      recordSecurityAlert({
        category: 'secret_exposure',
        severity: 'CRITICAL',
        actorIp: getClientIp(req),
        path: req.path,
        summary: `Potensi kebocoran secret pada pesan error dicegah Sentinel (${secretExposure.matchedTypes.join(', ')}).`,
        evidence: { findings: secretExposure.matchedTypes, requestId: req.requestId },
        blocked: true,
        db: resolveSentinelDb(),
      });
    } catch {
      // non-fatal
    }
  }

  const safeLogMessage = sanitizeTelemetryString(rawMessage, 400);
  const safeStackSummary = rawStack ? sanitizeTelemetryString(rawStack, 1500) : null;
  logEvent(
    'error',
    'unhandled_express_error',
    {
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      message: safeLogMessage,
      error: err,
    },
    { channel: 'critical' }
  );

  void reportAndHandleIncident({
    sourceLayer: 'backend_express',
    affectedModule: req.path || '/api',
    errorCode: 'EXPRESS_500',
    errorMessage: safeLogMessage,
    stackSummary: safeStackSummary,
    requestedSeverity: secretExposure.exposed ? 'CRITICAL' : 'HIGH',
    requestId: req.requestId,
    useGemini: false,
    onBroadcastSse: broadcastSentinelEvent,
  }).catch(() => undefined);

  res.status(500).json({
    error: IS_PROD || secretExposure.exposed ? 'Terjadi kesalahan internal server.' : safeLogMessage,
    requestId: req.requestId,
  });
});

  app.locals.closeSseStreams = () => {
    for (const sseRes of sseClients) {
      try {
        sseRes.end();
      } catch {
        // ignore closed stream
      }
    }
    sseClients.clear();
  };

  return app;
}

// =============================================================================
// 5. ENTRYPOINT ROUTING (Strict Bundle Isolation: Public vs Tech vs Admin)
// =============================================================================
export async function startServer() {
  const IS_PROD = process.env.NODE_ENV === 'production';
  const app = createApp({ enableSchedulers: true, isProd: IS_PROD });
  let viteDevServer: { close(): Promise<void> } | null = null;

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(hmrDisabled ? { hmr: false, ws: false } : {}),
      },
      appType: 'custom',
    });
    viteDevServer = vite;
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
    // SYS-05: Block direct .html access so every entry goes through route-scoped CSP headers
    app.get(['/admin.html', '/index.html', '/tech.html'], (_req: Request, res: Response) => {
      res.status(404).send('Halaman tidak ditemukan.');
    });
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

  const server = app.listen(PORT, '0.0.0.0', () => {
    logEvent('info', 'server_listening', { host: '0.0.0.0', port: PORT, isProd: IS_PROD });
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logEvent('info', 'server_shutdown_start', { signal });
    stopDailyBackupScheduler();
    stopSheetsMirrorWorker();

    if (typeof app.locals.closeSseStreams === 'function') {
      app.locals.closeSseStreams();
    }

    if (viteDevServer) {
      void viteDevServer.close().catch(() => undefined);
    }

    server.close(() => {
      closeDb();
      logEvent('info', 'server_shutdown_complete', { signal });
      process.exit(0);
    });
    server.closeIdleConnections?.();

    const forceTimer = setTimeout(() => {
      closeDb();
      process.exit(1);
    }, 5000);
    forceTimer.unref?.();
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));

  return server;
}

if (process.env.VITEST !== 'true' && process.env.KSB_DISABLE_AUTOSTART !== '1') {
  startServer().catch((err) => {
    logEvent(
      'error',
      'server_startup_failed',
      {
        error: err,
      },
      { channel: 'critical' }
    );
    process.exit(1);
  });
}
