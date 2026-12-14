import crypto from 'node:crypto';
import net from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { betterAuth } from 'better-auth';
import { twoFactor } from 'better-auth/plugins';
import { passkey } from '@better-auth/passkey';
import {
  isBetterAuthAssuranceSchemaAvailable,
  isBetterAuthSchemaAvailable,
} from '../db/migrations/phase5xAuthSqliteMigrations.ts';
import { logEvent, redactSensitive } from '../security/logger.ts';
import {
  evaluateIdentityAccess,
  isMfaPolicyRequiredForUser,
  recordSessionAssurance,
  resolveLinkedOperatorIdentity,
} from './sessionAssurance.ts';

export const BETTER_AUTH_COOKIE_PREFIX = 'ksb_ba';
export const BETTER_AUTH_BASE_PATH = '/api/auth';
export const BETTER_AUTH_CLIENT_IP_HEADER = 'x-ksb-client-ip';

const AI_STUDIO_DEV_ORIGIN =
  'https://ais-dev-ul6twbqcal5dgx3epwlnqf-435930496939.asia-southeast1.run.app';
const AI_STUDIO_SHARED_ORIGIN =
  'https://ais-pre-ul6twbqcal5dgx3epwlnqf-435930496939.asia-southeast1.run.app';

const PUBLIC_SUFFIX_DISALLOWLIST = new Set<string>([
  'co.id',
  'or.id',
  'web.id',
  'my.id',
  'go.id',
  'ac.id',
  'sch.id',
  'net.id',
  'biz.id',
  'mil.id',
  'desa.id',
  'ponpes.id',
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'com.au',
  'net.au',
  'org.au',
  'co.jp',
  'ne.jp',
  'or.jp',
  'com.sg',
  'edu.sg',
  'com.my',
  'com.br',
  'com.cn',
  'co.nz',
  'co.kr',
  'github.io',
  'pages.dev',
  'workers.dev',
  'vercel.app',
  'netlify.app',
  'herokuapp.com',
  'appspot.com',
  'web.app',
  'firebaseapp.com',
  'cloudfront.net',
  'amazonaws.com',
  's3.amazonaws.com',
  'run.app',
  'a.run.app',
  'uc.r.appspot.com',
]);

let ephemeralDevAuthSecret: string | null = null;
let warnedDeprecatedPublicAppUrl = false;

export function resetBetterAuthDevSecretForTest(): void {
  ephemeralDevAuthSecret = null;
  warnedDeprecatedPublicAppUrl = false;
}

function isPrivateOrLocalHostname(rawHostname: string): boolean {
  const host = rawHostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::' ||
    host === '::1' ||
    host === 'localhost.localdomain' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa') ||
    host.endsWith('.intranet') ||
    host.endsWith('.lan')
  ) {
    return true;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  if (net.isIPv6(host)) {
    if (
      host === '::1' ||
      host === '::' ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('::ffff:127.') ||
      host.startsWith('::ffff:10.') ||
      host.startsWith('::ffff:192.168.') ||
      host.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
    const mapped172 = /^::ffff:172\.(\d{1,3})\./.exec(host);
    if (mapped172) {
      const second = Number(mapped172[1]);
      if (second >= 16 && second <= 31) return true;
    }
  }

  return false;
}

function parseStrictOriginUrl(
  rawUrl: string,
  envVarName: string,
  options: { requireHttps: boolean; forbidLocalOrPrivate: boolean }
): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error(`Konfigurasi ${envVarName} tidak valid: nilai kosong.`);
  }
  if (trimmed.includes('*')) {
    throw new Error(
      `Konfigurasi ${envVarName} tidak valid: wildcard (*) tidak diizinkan.`
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      `Konfigurasi ${envVarName} tidak valid: format URL tidak dapat diurai.`
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      `Konfigurasi ${envVarName} tidak valid: protokol harus http atau https.`
    );
  }

  if (parsed.username || parsed.password) {
    throw new Error(
      `Konfigurasi ${envVarName} tidak aman: kredensial userinfo di URL tidak diizinkan.`
    );
  }

  if (
    parsed.search ||
    parsed.hash ||
    (parsed.pathname !== '' && parsed.pathname !== '/')
  ) {
    throw new Error(
      `Konfigurasi ${envVarName} tidak valid: gunakan origin murni tanpa path, query, atau fragment.`
    );
  }

  if (options.requireHttps && parsed.protocol !== 'https:') {
    throw new Error(
      `Konfigurasi produksi tidak aman: ${envVarName} wajib menggunakan HTTPS.`
    );
  }

  const hostWithoutBrackets = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (options.forbidLocalOrPrivate) {
    if (net.isIP(hostWithoutBrackets) !== 0) {
      throw new Error(
        `Konfigurasi produksi tidak aman: ${envVarName} tidak boleh menggunakan alamat IP mentah.`
      );
    }
    if (isPrivateOrLocalHostname(hostWithoutBrackets)) {
      throw new Error(
        `Konfigurasi produksi tidak aman: ${envVarName} tidak boleh menggunakan host lokal atau internal.`
      );
    }
  }

  return parsed.origin;
}

function isPublicSuffixHostname(hostname: string): boolean {
  if (PUBLIC_SUFFIX_DISALLOWLIST.has(hostname)) {
    return true;
  }
  // Regional Cloud Run suffixes such as asia-southeast2.run.app or us-central1.run.app
  if (/^[a-z0-9-]+\.run\.app$/.test(hostname)) {
    return true;
  }
  return false;
}

function isOriginHostCompatibleWithRpId(originHost: string, rpId: string): boolean {
  const normalizedOriginHost = originHost.trim().toLowerCase();
  const normalizedRpId = rpId.trim().toLowerCase();
  return (
    normalizedOriginHost === normalizedRpId ||
    normalizedOriginHost.endsWith(`.${normalizedRpId}`)
  );
}

function validatePasskeyRpIdCandidate(
  rawRpId: string,
  options: {
    isProd: boolean;
    baseUrl: string;
    originsToVerify: string[];
  }
): string {
  const trimmed = rawRpId.trim();
  if (!trimmed) {
    throw new Error('Konfigurasi BETTER_AUTH_RP_ID tidak valid: nilai kosong.');
  }
  if (
    /[\s/:\\?#@*]|\.\./.test(trimmed) ||
    trimmed.startsWith('.') ||
    trimmed.endsWith('.')
  ) {
    throw new Error(
      'Konfigurasi BETTER_AUTH_RP_ID tidak valid: hanya boleh berisi hostname domain tanpa skema, port, path, atau wildcard.'
    );
  }

  const normalized = trimmed.toLowerCase();
  if (normalized.length > 253) {
    throw new Error(
      'Konfigurasi BETTER_AUTH_RP_ID tidak valid: panjang hostname melebihi 253 karakter.'
    );
  }

  const labels = normalized.split('.');
  const validLabelRegex = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (labels.some((label) => !validLabelRegex.test(label))) {
    throw new Error(
      'Konfigurasi BETTER_AUTH_RP_ID tidak valid: format label hostname tidak sesuai RFC 1123.'
    );
  }

  if (net.isIP(normalized) !== 0 || /^\d+\.\d+\.\d+\.\d+$/.test(normalized)) {
    throw new Error(
      'Konfigurasi BETTER_AUTH_RP_ID tidak valid: WebAuthn RP ID tidak boleh berupa alamat IP.'
    );
  }

  if (options.isProd) {
    if (labels.length < 2) {
      throw new Error(
        'Konfigurasi produksi tidak aman: BETTER_AUTH_RP_ID wajib berupa domain terregistrasi minimal dua label (bukan single-label/localhost).'
      );
    }
    if (isPrivateOrLocalHostname(normalized)) {
      throw new Error(
        'Konfigurasi produksi tidak aman: BETTER_AUTH_RP_ID tidak boleh berupa host lokal atau internal.'
      );
    }
  } else if (labels.length < 2 && normalized !== 'localhost') {
    throw new Error(
      'Konfigurasi BETTER_AUTH_RP_ID tidak valid: hostname single-label selain localhost tidak didukung sebagai RP ID.'
    );
  }

  if (isPublicSuffixHostname(normalized)) {
    throw new Error(
      'Konfigurasi tidak aman: BETTER_AUTH_RP_ID tidak boleh berupa public suffix (misalnya co.id, run.app, atau <region>.run.app).'
    );
  }

  const baseHost = new URL(options.baseUrl).hostname.toLowerCase();
  if (!isOriginHostCompatibleWithRpId(baseHost, normalized)) {
    throw new Error(
      'Konfigurasi BETTER_AUTH_RP_ID tidak konsisten dengan BETTER_AUTH_URL: host asal harus sama atau subdomain dari BETTER_AUTH_RP_ID.'
    );
  }

  for (const origin of options.originsToVerify) {
    let originHost = '';
    try {
      originHost = new URL(origin).hostname.toLowerCase();
    } catch {
      continue;
    }
    if (!isOriginHostCompatibleWithRpId(originHost, normalized)) {
      throw new Error(
        'Konfigurasi BETTER_AUTH_RP_ID tidak konsisten dengan BETTER_AUTH_TRUSTED_ORIGINS: seluruh origin terpercaya harus cocok dengan domain RP ID.'
      );
    }
  }

  return normalized;
}

export interface BetterAuthSecurityValidationInput {
  isProd: boolean;
  betterAuthSecret?: string;
  sessionSecret?: string;
  betterAuthUrl?: string;
  trustedOriginsRaw?: string;
  rpId?: string;
}

export function resolveBetterAuthSecret(
  isProd = process.env.NODE_ENV === 'production',
  explicitSecret?: string
): string {
  const baSecret = (explicitSecret ?? process.env.BETTER_AUTH_SECRET ?? '').trim();
  const sessionSecret = (process.env.KSB_SESSION_SECRET ?? '').trim();

  if (isProd) {
    if (baSecret.length < 32) {
      throw new Error(
        'Konfigurasi produksi tidak aman: BETTER_AUTH_SECRET wajib diisi secara independen minimal 32 karakter saat NODE_ENV=production.'
      );
    }
    if (sessionSecret && baSecret === sessionSecret) {
      throw new Error(
        'Konfigurasi produksi tidak aman: BETTER_AUTH_SECRET harus independen dan tidak boleh sama dengan KSB_SESSION_SECRET.'
      );
    }
    return baSecret;
  }

  if (baSecret.length > 0 && baSecret.length < 16) {
    throw new Error(
      'Konfigurasi BETTER_AUTH_SECRET tidak valid: minimal 16 karakter pada lingkungan non-produksi.'
    );
  }
  if (baSecret.length >= 16) {
    return baSecret;
  }

  if (!ephemeralDevAuthSecret) {
    ephemeralDevAuthSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevAuthSecret;
}

export function resolveBetterAuthBaseUrl(
  isProd = process.env.NODE_ENV === 'production',
  explicitBaseUrl?: string
): string {
  const rawBetterAuthUrl = (explicitBaseUrl ?? process.env.BETTER_AUTH_URL ?? '').trim();
  const rawPublicAppUrl = (process.env.PUBLIC_APP_URL ?? '').trim();

  if (isProd) {
    if (!rawBetterAuthUrl) {
      if (rawPublicAppUrl) {
        throw new Error(
          'Konfigurasi produksi tidak aman: PUBLIC_APP_URL tidak lagi didukung sebagai fallback. Setel BETTER_AUTH_URL dengan origin HTTPS kanonis.'
        );
      }
      throw new Error(
        'Konfigurasi produksi tidak aman: BETTER_AUTH_URL wajib diisi dengan origin HTTPS kanonis saat NODE_ENV=production.'
      );
    }
    return parseStrictOriginUrl(rawBetterAuthUrl, 'BETTER_AUTH_URL', {
      requireHttps: true,
      forbidLocalOrPrivate: true,
    });
  }

  if (rawBetterAuthUrl) {
    return parseStrictOriginUrl(rawBetterAuthUrl, 'BETTER_AUTH_URL', {
      requireHttps: false,
      forbidLocalOrPrivate: false,
    });
  }

  if (rawPublicAppUrl && !warnedDeprecatedPublicAppUrl) {
    warnedDeprecatedPublicAppUrl = true;
    logEvent(
      'warn',
      'deprecated_public_app_url',
      {
        message:
          '[KSB Config Warning] PUBLIC_APP_URL sudah tidak digunakan; gunakan BETTER_AUTH_URL sebagai URL kanonis Better Auth.',
      },
      { channel: 'lifecycle' }
    );
  }

  if (process.env.KSB_USE_AI_STUDIO_ORIGIN === '1') {
    return AI_STUDIO_DEV_ORIGIN;
  }
  const port = Number(process.env.PORT) > 0 ? Number(process.env.PORT) : 3000;
  return `http://localhost:${port}`;
}

export function resolveBetterAuthTrustedOrigins(
  isProd = process.env.NODE_ENV === 'production',
  explicitBaseUrl?: string,
  explicitTrustedOriginsRaw?: string
): string[] {
  const origins = new Set<string>();
  origins.add(resolveBetterAuthBaseUrl(isProd, explicitBaseUrl));

  const extraRaw =
    explicitTrustedOriginsRaw ?? process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? '';
  if (extraRaw.trim().length > 0) {
    for (const part of extraRaw.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) {
        throw new Error(
          'Konfigurasi BETTER_AUTH_TRUSTED_ORIGINS tidak valid: ditemukan entri kosong di antara pemisah koma.'
        );
      }
      const normalized = parseStrictOriginUrl(
        trimmed,
        'BETTER_AUTH_TRUSTED_ORIGINS',
        {
          requireHttps: isProd,
          forbidLocalOrPrivate: isProd,
        }
      );
      origins.add(normalized);
    }
  }

  if (!isProd) {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
    origins.add(AI_STUDIO_DEV_ORIGIN);
    origins.add(AI_STUDIO_SHARED_ORIGIN);
    origins.add('http://localhost:*');
    origins.add('http://127.0.0.1:*');
  }

  return Array.from(origins);
}

export function resolveBetterAuthExactOrigins(
  isProd = process.env.NODE_ENV === 'production',
  explicitBaseUrl?: string,
  explicitTrustedOriginsRaw?: string
): string[] {
  return resolveBetterAuthTrustedOrigins(
    isProd,
    explicitBaseUrl,
    explicitTrustedOriginsRaw
  ).filter((origin) => !origin.includes('*'));
}

export function resolvePasskeyRpId(
  baseUrl: string,
  options?: {
    isProd?: boolean;
    explicitRpId?: string;
    exactOrigins?: string[];
  }
): string {
  const isProd = options?.isProd ?? process.env.NODE_ENV === 'production';
  const explicit = (
    options?.explicitRpId ?? process.env.BETTER_AUTH_RP_ID ?? ''
  ).trim();
  const baseHost = new URL(baseUrl).hostname.toLowerCase();
  const candidate = explicit || baseHost;

  const originsToVerify = isProd
    ? (options?.exactOrigins ?? [baseUrl])
    : explicit
      ? (options?.exactOrigins ?? [baseUrl])
      : [];

  return validatePasskeyRpIdCandidate(candidate, {
    isProd,
    baseUrl,
    originsToVerify,
  });
}

export function validateBetterAuthSecurityConfig(
  input: BetterAuthSecurityValidationInput
): void {
  const baSecret = String(input.betterAuthSecret ?? '').trim();
  const sessSecret = String(input.sessionSecret ?? '').trim();

  if (input.isProd) {
    if (baSecret.length < 32) {
      throw new Error(
        'Konfigurasi produksi tidak aman: BETTER_AUTH_SECRET wajib diisi secara independen minimal 32 karakter saat NODE_ENV=production.'
      );
    }
    if (sessSecret && baSecret === sessSecret) {
      throw new Error(
        'Konfigurasi produksi tidak aman: BETTER_AUTH_SECRET harus independen dan tidak boleh sama dengan KSB_SESSION_SECRET.'
      );
    }
  } else if (baSecret.length > 0 && baSecret.length < 16) {
    throw new Error(
      'Konfigurasi BETTER_AUTH_SECRET tidak valid: minimal 16 karakter pada lingkungan non-produksi.'
    );
  }

  const baseUrl = resolveBetterAuthBaseUrl(input.isProd, input.betterAuthUrl);
  const trustedOriginsRaw =
    input.trustedOriginsRaw !== undefined
      ? input.trustedOriginsRaw
      : process.env.BETTER_AUTH_TRUSTED_ORIGINS;
  const trustedExactOrigins = resolveBetterAuthExactOrigins(
    input.isProd,
    baseUrl,
    trustedOriginsRaw
  );

  // In non-production, exclude auto-added preview/local origins when validating user-specified RP ID
  const explicitOriginsToVerify: string[] = [baseUrl];
  if (trustedOriginsRaw && trustedOriginsRaw.trim().length > 0) {
    for (const part of trustedOriginsRaw.split(',')) {
      const trimmed = part.trim();
      if (trimmed) {
        explicitOriginsToVerify.push(
          parseStrictOriginUrl(trimmed, 'BETTER_AUTH_TRUSTED_ORIGINS', {
            requireHttps: input.isProd,
            forbidLocalOrPrivate: input.isProd,
          })
        );
      }
    }
  }

  const rpIdInput =
    input.rpId !== undefined ? input.rpId : process.env.BETTER_AUTH_RP_ID;
  resolvePasskeyRpId(baseUrl, {
    isProd: input.isProd,
    explicitRpId: rpIdInput,
    exactOrigins: input.isProd ? trustedExactOrigins : explicitOriginsToVerify,
  });
}

export interface CreateBetterAuthOptions {
  db: DatabaseSync;
  isProd?: boolean;
  secret?: string;
  baseUrl?: string;
  trustedOrigins?: string[];
  rpId?: string;
}

export function createBetterAuthConfig(options: CreateBetterAuthOptions) {
  const isProd = options.isProd ?? process.env.NODE_ENV === 'production';
  const baseURL = options.baseUrl ?? resolveBetterAuthBaseUrl(isProd);
  const secret = resolveBetterAuthSecret(isProd, options.secret);
  const trustedOrigins =
    options.trustedOrigins ?? resolveBetterAuthTrustedOrigins(isProd, baseURL);
  const passkeyOrigins = (
    options.trustedOrigins ?? resolveBetterAuthExactOrigins(isProd, baseURL)
  ).filter((origin) => !origin.includes('*'));
  const rpID =
    options.rpId ??
    resolvePasskeyRpId(baseURL, {
      isProd,
      exactOrigins: isProd ? passkeyOrigins : [baseURL],
    });

  return {
    appName: 'KITA SIAP BANTU',
    database: options.db,
    secret,
    baseURL,
    basePath: BETTER_AUTH_BASE_PATH,
    trustedOrigins,
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      requireEmailVerification: false,
      autoSignIn: false,
    },
    user: {
      modelName: 'ba_user',
    },
    session: {
      modelName: 'ba_session',
      expiresIn: 60 * 60 * 12, // 12 hours
      updateAge: 60 * 30, // refresh every 30 minutes
      freshAge: 60 * 10, // sensitive operations require fresh session <= 10 minutes
      cookieCache: {
        enabled: false,
      },
    },
    account: {
      modelName: 'ba_account',
      encryptOAuthTokens: true,
    },
    verification: {
      modelName: 'ba_verification',
    },
    rateLimit: {
      enabled: true,
      storage: 'database' as const,
      modelName: 'ba_rate_limit',
      window: 60,
      max: 60,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/two-factor/*': { window: 60, max: 5 },
        '/passkey/*': { window: 60, max: 10 },
        '/change-password': { window: 60, max: 5 },
      },
    },
    advanced: {
      cookiePrefix: BETTER_AUTH_COOKIE_PREFIX,
      useSecureCookies: isProd,
      disableCSRFCheck: false,
      disableOriginCheck: false,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: (isProd ? 'strict' : 'lax') as 'strict' | 'lax',
        secure: isProd,
        path: '/',
      },
      ipAddress: {
        ipAddressHeaders: [BETTER_AUTH_CLIENT_IP_HEADER],
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (
            _user: Record<string, unknown>,
            ctx: { path?: string } | null
          ) => {
            // Defense-in-depth: never permit user creation via public sign-up paths
            if (ctx?.path && ctx.path.startsWith('/sign-up')) {
              return false;
            }
            return undefined;
          },
        },
      },
      session: {
        create: {
          before: async (session: { userId: string } & Record<string, unknown>) => {
            const userRow = options.db
              .prepare('SELECT id, email, "twoFactorEnabled" FROM "ba_user" WHERE id = ?')
              .get(session.userId) as
              | { id: string; email: string; twoFactorEnabled: number }
              | undefined;
            const linkedOp = userRow
              ? resolveLinkedOperatorIdentity(options.db, userRow.id, userRow.email)
              : null;
            const access = evaluateIdentityAccess(userRow, linkedOp);
            if (!access.allowed) {
              logEvent('warn', 'better_auth_session_blocked', {
                userId: session.userId,
                reason: access.code,
              });
              return false;
            }
            return undefined;
          },
          after: async (
            session: { id: string; userId: string } & Record<string, unknown>,
            ctx: { path?: string } | null
          ) => {
            const userRow = options.db
              .prepare('SELECT id, email, "twoFactorEnabled" FROM "ba_user" WHERE id = ?')
              .get(session.userId) as
              | { id: string; email: string; twoFactorEnabled: number }
              | undefined;
            if (!userRow) return;
            const linkedOp = resolveLinkedOperatorIdentity(
              options.db,
              userRow.id,
              userRow.email
            );
            const mfaRequired = isMfaPolicyRequiredForUser(userRow, linkedOp);
            const path = ctx?.path ?? '';

            if (path === '/two-factor/verify-totp') {
              recordSessionAssurance(options.db, {
                sessionId: session.id,
                userId: session.userId,
                authMethod: 'password_totp',
                mfaVerified: true,
                requiresMfaStepUp: false,
              });
              return;
            }
            if (path === '/two-factor/verify-backup-code') {
              recordSessionAssurance(options.db, {
                sessionId: session.id,
                userId: session.userId,
                authMethod: 'password_backup_code',
                mfaVerified: true,
                requiresMfaStepUp: false,
              });
              return;
            }
            if (path === '/passkey/verify-authentication') {
              // WebAuthn userVerification: 'required' does NOT satisfy KSB MFA assurance
              recordSessionAssurance(options.db, {
                sessionId: session.id,
                userId: session.userId,
                authMethod: 'passkey',
                mfaVerified: false,
                requiresMfaStepUp: mfaRequired,
              });
              return;
            }
            recordSessionAssurance(options.db, {
              sessionId: session.id,
              userId: session.userId,
              authMethod: 'password',
              mfaVerified: false,
              requiresMfaStepUp: mfaRequired,
            });
          },
        },
      },
    },
    logger: {
      disabled: false,
      disableColors: true,
      level: 'warn' as const,
      log: (
        level: 'debug' | 'info' | 'warn' | 'error',
        message: string,
        ...args: unknown[]
      ) => {
        const mappedLevel: 'info' | 'warn' | 'error' =
          level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'info';
        // Avoid logging noise on standard invalid login attempts while capturing redacted telemetry
        if (
          mappedLevel === 'warn' &&
          /^(User not found|Invalid password)$/i.test(message.trim())
        ) {
          return;
        }
        logEvent(mappedLevel, 'better_auth_log', {
          message,
          details: redactSensitive(args),
        });
      },
    },
    onAPIError: {
      throw: false,
      onError: async (error: unknown) => {
        const safeMessage =
          error instanceof Error ? error.message : String(error ?? 'unknown');
        logEvent('warn', 'better_auth_api_error', {
          message: redactSensitive(safeMessage),
        });
      },
    },
    plugins: [
      twoFactor({
        issuer: 'KITA SIAP BANTU',
        twoFactorTable: 'ba_two_factor',
        skipVerificationOnEnable: false,
        allowPasswordless: false,
        twoFactorCookieMaxAge: 600,
        trustDeviceMaxAge: 60 * 60 * 24 * 14,
        accountLockout: {
          enabled: true,
          maxFailedAttempts: 5,
          durationSeconds: 900,
        },
      }),
      passkey({
        rpID,
        rpName: 'KITA SIAP BANTU',
        origin: passkeyOrigins.length > 0 ? passkeyOrigins : baseURL,
        authenticatorSelection: {
          userVerification: 'required',
        },
        registration: {
          requireSession: true,
        },
        schema: {
          passkey: {
            modelName: 'ba_passkey',
          },
        },
      }),
    ],
  };
}

export function createBetterAuthInstance(options: CreateBetterAuthOptions) {
  const config = createBetterAuthConfig(options);
  return betterAuth(config);
}

export type KsbBetterAuthInstance = ReturnType<typeof createBetterAuthInstance>;

export function hasBetterAuthTables(db: DatabaseSync): boolean {
  return (
    isBetterAuthSchemaAvailable(db) && isBetterAuthAssuranceSchemaAvailable(db)
  );
}
