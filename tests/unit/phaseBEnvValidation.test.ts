import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server.ts';
import {
  resolveBetterAuthBaseUrl,
  resolveBetterAuthSecret,
  resolveBetterAuthTrustedOrigins,
  resolvePasskeyRpId,
  validateBetterAuthSecurityConfig,
} from '../../server/auth/betterAuth.ts';
import { getDb } from '../../server/db/database.ts';
import { getSystemSettings } from '../../server/db/repository.ts';
import { logEvent } from '../../server/security/logger.ts';
import {
  assertProductionSecurityConfig,
  resolveRequestLogLevelConfig,
  resolveStorageProviderMode,
  validateStartupEnumConfig,
} from '../../server/security/startupConfig.ts';
import { resolveActiveStorageProvider } from '../../server/storage/storageProvider.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('Phase B: Secret Separation, Canonical URL, Trusted Origins, RP ID & Enum Validation', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    envHandle.cleanup();
  });

  describe('1. Independent BETTER_AUTH_SECRET & Non-Exposure of Secret Values', () => {
    it('requires independent BETTER_AUTH_SECRET in production and never derives from KSB_SESSION_SECRET', () => {
      process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
      delete process.env.BETTER_AUTH_SECRET;

      expect(() => resolveBetterAuthSecret(true)).toThrow(/BETTER_AUTH_SECRET/);
      expect(() =>
        validateBetterAuthSecurityConfig({
          isProd: true,
          betterAuthSecret: '',
          sessionSecret: process.env.KSB_SESSION_SECRET,
          betterAuthUrl: 'https://admin.kitasiapbantu.id',
        })
      ).toThrow(/BETTER_AUTH_SECRET/);
    });

    it('rejects BETTER_AUTH_SECRET identical to KSB_SESSION_SECRET in production and never exposes secret values in errors', () => {
      const sentinelSecret = 'SUPER_SECRET_DO_NOT_LEAK_0123456789abcdef';
      process.env.KSB_SESSION_SECRET = sentinelSecret;
      process.env.BETTER_AUTH_SECRET = sentinelSecret;
      process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';

      let caughtMessage = '';
      try {
        resolveBetterAuthSecret(true);
      } catch (err) {
        caughtMessage = err instanceof Error ? err.message : String(err);
      }
      expect(caughtMessage).toMatch(/BETTER_AUTH_SECRET/);
      expect(caughtMessage).not.toContain(sentinelSecret);

      let configMessage = '';
      try {
        validateBetterAuthSecurityConfig({
          isProd: true,
          betterAuthSecret: sentinelSecret,
          sessionSecret: sentinelSecret,
          betterAuthUrl: 'https://admin.kitasiapbantu.id',
        });
      } catch (err) {
        configMessage = err instanceof Error ? err.message : String(err);
      }
      expect(configMessage).toMatch(/independen/i);
      expect(configMessage).not.toContain(sentinelSecret);
    });

    it('validates KSB_ADMIN_PASSCODE, KSB_ADMIN_BOOTSTRAP_TOKEN, and KSB_WEBHOOK_SECRET without printing secret values', () => {
      const weakPass = 'weak123';
      const weakToken = 'tiny-tok';
      const weakWebhook = 'wh-short';

      const captureError = (fn: () => void): string => {
        try {
          fn();
        } catch (err) {
          return err instanceof Error ? err.message : String(err);
        }
        return '';
      };

      const msgPass = captureError(() =>
        assertProductionSecurityConfig({
          isProd: true,
          sessionSecret: 'a'.repeat(40),
          hasStoredAdminHash: false,
          envAdminPasscode: weakPass,
        })
      );
      expect(msgPass).toMatch(/KSB_ADMIN_PASSCODE/);
      expect(msgPass).not.toContain(weakPass);

      const msgToken = captureError(() =>
        assertProductionSecurityConfig({
          isProd: true,
          sessionSecret: 'a'.repeat(40),
          hasStoredAdminHash: true,
          envAdminPasscode: 'ValidPass#2026',
          bootstrapToken: weakToken,
        })
      );
      expect(msgToken).toMatch(/KSB_ADMIN_BOOTSTRAP_TOKEN/);
      expect(msgToken).not.toContain(weakToken);

      const msgWebhook = captureError(() =>
        assertProductionSecurityConfig({
          isProd: true,
          sessionSecret: 'a'.repeat(40),
          hasStoredAdminHash: true,
          webhookSecret: weakWebhook,
        })
      );
      expect(msgWebhook).toMatch(/KSB_WEBHOOK_SECRET/);
      expect(msgWebhook).not.toContain(weakWebhook);
    });

    it('keeps ephemeral non-prod secret completely independent of KSB_SESSION_SECRET', () => {
      process.env.KSB_SESSION_SECRET = 'dev-session-secret-0123456789abcdef';
      delete process.env.BETTER_AUTH_SECRET;
      const devSecretA = resolveBetterAuthSecret(false);
      const devSecretB = resolveBetterAuthSecret(false);
      expect(devSecretA).toBe(devSecretB);
      expect(devSecretA).toHaveLength(64);
      expect(devSecretA).not.toBe(process.env.KSB_SESSION_SECRET);
    });
  });

  describe('2. Canonical URL Resolution (BETTER_AUTH_URL vs PUBLIC_APP_URL vs PUBLIC_BASE_URL)', () => {
    it('removes PUBLIC_APP_URL fallback and requires explicit HTTPS BETTER_AUTH_URL in production', () => {
      process.env.PUBLIC_APP_URL = 'https://legacy-ignored.example.com';
      delete process.env.BETTER_AUTH_URL;

      expect(() => resolveBetterAuthBaseUrl(true)).toThrow(/PUBLIC_APP_URL/);
      delete process.env.PUBLIC_APP_URL;
      expect(() => resolveBetterAuthBaseUrl(true)).toThrow(/BETTER_AUTH_URL/);

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      process.env.PUBLIC_APP_URL = 'https://legacy-ignored.example.com';
      const devFallback = resolveBetterAuthBaseUrl(false);
      expect(devFallback).toBe('http://localhost:3000');
      expect(warnSpy).toHaveBeenCalledTimes(1);
    });

    it('keeps PUBLIC_BASE_URL dedicated solely to customer links while BETTER_AUTH_URL governs auth', () => {
      process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
      process.env.PUBLIC_BASE_URL = 'https://pesan.kitasiapbantu.id';

      expect(resolveBetterAuthBaseUrl(true)).toBe('https://admin.kitasiapbantu.id');
      expect(getSystemSettings().publicBaseUrl).toBe('https://pesan.kitasiapbantu.id');
    });

    it('rejects http, localhost, private/loopback IPs, .local/.internal, userinfo, and paths in production BETTER_AUTH_URL', () => {
      const invalidProdUrls = [
        'http://admin.kitasiapbantu.id',
        'https://localhost:3000',
        'https://localhost',
        'https://127.0.0.1:3000',
        'https://[::1]:3000',
        'https://0.0.0.0:3000',
        'https://10.0.0.5',
        'https://172.16.5.4',
        'https://192.168.1.10',
        'https://169.254.169.254',
        'https://admin.local',
        'https://auth.internal',
        'https://service.localhost',
        'https://user:pass@admin.kitasiapbantu.id',
        'https://admin.kitasiapbantu.id/api/auth',
        'https://admin.kitasiapbantu.id?foo=bar',
        'https://admin.kitasiapbantu.id#frag',
        'not-a-valid-url',
      ];

      for (const badUrl of invalidProdUrls) {
        process.env.BETTER_AUTH_URL = badUrl;
        expect(() => resolveBetterAuthBaseUrl(true), `Expected rejection for ${badUrl}`).toThrow();
      }

      process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id/';
      expect(resolveBetterAuthBaseUrl(true)).toBe('https://admin.kitasiapbantu.id');
    });
  });

  describe('3. BETTER_AUTH_TRUSTED_ORIGINS Parsing & VITEST Non-Bypass', () => {
    it('does not inject localhost origins in production even when process.env.VITEST === "true"', () => {
      expect(process.env.VITEST).toBe('true');
      process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
      process.env.BETTER_AUTH_TRUSTED_ORIGINS = 'https://ops.kitasiapbantu.id';

      const origins = resolveBetterAuthTrustedOrigins(true);
      expect(origins).toEqual([
        'https://admin.kitasiapbantu.id',
        'https://ops.kitasiapbantu.id',
      ]);
      expect(origins.some((o) => o.includes('localhost') || o.includes('127.0.0.1') || o.includes('*'))).toBe(
        false
      );
    });

    it('rejects malformed, wildcard, empty-token, HTTP, or local entries in BETTER_AUTH_TRUSTED_ORIGINS', () => {
      process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';

      const badOriginLists = [
        'https://ops.kitasiapbantu.id,,https://finance.kitasiapbantu.id',
        'https://ops.kitasiapbantu.id,',
        'https://*.kitasiapbantu.id',
        '*',
        'not-a-url',
        'http://ops.kitasiapbantu.id',
        'https://localhost:3000',
        'https://127.0.0.1',
        'https://ops.kitasiapbantu.id/subpath',
        'https://user:pass@ops.kitasiapbantu.id',
      ];

      for (const badList of badOriginLists) {
        process.env.BETTER_AUTH_TRUSTED_ORIGINS = badList;
        expect(
          () => resolveBetterAuthTrustedOrigins(true),
          `Expected rejection for BETTER_AUTH_TRUSTED_ORIGINS="${badList}"`
        ).toThrow();
      }
    });

    it('retains local development trusted origins when isProd=false', () => {
      delete process.env.BETTER_AUTH_URL;
      delete process.env.BETTER_AUTH_TRUSTED_ORIGINS;
      const devOrigins = resolveBetterAuthTrustedOrigins(false);
      expect(devOrigins).toContain('http://localhost:3000');
      expect(devOrigins).toContain('http://127.0.0.1:3000');
      expect(devOrigins).toContain('http://localhost:*');
    });
  });

  describe('4. BETTER_AUTH_RP_ID Format, Public Suffix List & Origin Consistency', () => {
    const prodBaseUrl = 'https://admin.kitasiapbantu.id';

    it('rejects schemes, ports, paths, IPs, wildcards, single-labels, and public suffixes including Cloud Run shared suffixes', () => {
      const invalidRpIds = [
        'https://admin.kitasiapbantu.id',
        'admin.kitasiapbantu.id:443',
        'admin.kitasiapbantu.id/auth',
        'user@kitasiapbantu.id',
        '*.kitasiapbantu.id',
        'localhost',
        '127.0.0.1',
        '10.0.0.1',
        'com',
        'id',
        'co.id',
        'or.id',
        'go.id',
        'web.id',
        'run.app',
        'a.run.app',
        'asia-southeast2.run.app',
        'us-central1.run.app',
        'vercel.app',
        'github.io',
      ];

      for (const rpId of invalidRpIds) {
        expect(
          () =>
            resolvePasskeyRpId(prodBaseUrl, {
              isProd: true,
              explicitRpId: rpId,
              exactOrigins: [prodBaseUrl],
            }),
          `Expected RP ID rejection for "${rpId}"`
        ).toThrow();
      }
    });

    it('rejects origin mismatches against BETTER_AUTH_URL and BETTER_AUTH_TRUSTED_ORIGINS and accepts valid domain/subdomain matches', () => {
      // Mismatched BETTER_AUTH_URL
      expect(() =>
        resolvePasskeyRpId('https://admin.otherdomain.id', {
          isProd: true,
          explicitRpId: 'kitasiapbantu.id',
          exactOrigins: ['https://admin.otherdomain.id'],
        })
      ).toThrow(/BETTER_AUTH_URL/);

      // Mismatched extra trusted origin
      expect(() =>
        resolvePasskeyRpId(prodBaseUrl, {
          isProd: true,
          explicitRpId: 'kitasiapbantu.id',
          exactOrigins: [prodBaseUrl, 'https://external-partner.example.com'],
        })
      ).toThrow(/BETTER_AUTH_TRUSTED_ORIGINS/);

      // Registrable parent domain matches subdomain origins
      expect(
        resolvePasskeyRpId(prodBaseUrl, {
          isProd: true,
          explicitRpId: 'kitasiapbantu.id',
          exactOrigins: [prodBaseUrl, 'https://ops.kitasiapbantu.id'],
        })
      ).toBe('kitasiapbantu.id');

      // Exact full Cloud Run service hostname is allowed when matching origin
      expect(
        resolvePasskeyRpId('https://ksb-crm-svc-abc.asia-southeast2.run.app', {
          isProd: true,
          exactOrigins: ['https://ksb-crm-svc-abc.asia-southeast2.run.app'],
        })
      ).toBe('ksb-crm-svc-abc.asia-southeast2.run.app');
    });
  });

  describe('5. Strict Enum Validation (KSB_REQUEST_LOG_LEVEL & KSB_STORAGE_PROVIDER)', () => {
    it('accepts valid allowlist values and rejects unknown values in production on createApp()', () => {
      process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
      process.env.KSB_ADMIN_PASSCODE = 'AdminPasscode#2026';
      process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
      process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';

      process.env.KSB_REQUEST_LOG_LEVEL = 'verbose';
      expect(() => createApp({ isProd: true, trustProxy: false })).toThrow(/KSB_REQUEST_LOG_LEVEL/);
      const prevNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        expect(() => logEvent('warn', 'test_event')).toThrow(/KSB_REQUEST_LOG_LEVEL/);
      } finally {
        process.env.NODE_ENV = prevNodeEnv;
      }

      process.env.KSB_REQUEST_LOG_LEVEL = 'warn';
      process.env.KSB_STORAGE_PROVIDER = 's3';
      expect(() => createApp({ isProd: true, trustProxy: false })).toThrow(/KSB_STORAGE_PROVIDER/);
      expect(() => resolveActiveStorageProvider(envHandle.tempDir, true)).toThrow(
        /KSB_STORAGE_PROVIDER/
      );

      process.env.KSB_STORAGE_PROVIDER = 'gcs';
      expect(() => validateStartupEnumConfig(true)).not.toThrow();
      expect(() => createApp({ isProd: true, trustProxy: false })).not.toThrow();
    });

    it('emits a single visible warning and falls back cleanly in non-production for unknown enum values', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      process.env.KSB_REQUEST_LOG_LEVEL = 'debug';
      process.env.KSB_STORAGE_PROVIDER = 'azure';

      expect(resolveRequestLogLevelConfig(false)).toEqual({ level: 'info', explicit: false });
      expect(resolveRequestLogLevelConfig(false)).toEqual({ level: 'info', explicit: false });
      expect(resolveStorageProviderMode(false)).toBe('local');

      expect(warnSpy).toHaveBeenCalledTimes(2);
      expect(String(warnSpy.mock.calls[0][0])).toContain('KSB_REQUEST_LOG_LEVEL');
      expect(String(warnSpy.mock.calls[1][0])).toContain('KSB_STORAGE_PROVIDER');
    });

    it('never throws on invalid NODE_ENV-false boot and resolves cleanly with synthetic prod config', () => {
      process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
      process.env.KSB_ADMIN_PASSCODE = 'AdminPasscode#2026';
      process.env.BETTER_AUTH_SECRET = 'prod-better-auth-secret-0123456789abcdef';
      process.env.BETTER_AUTH_URL = 'https://admin.kitasiapbantu.id';
      process.env.BETTER_AUTH_TRUSTED_ORIGINS = 'https://ops.kitasiapbantu.id';
      process.env.BETTER_AUTH_RP_ID = 'kitasiapbantu.id';
      process.env.KSB_REQUEST_LOG_LEVEL = 'info';
      process.env.KSB_STORAGE_PROVIDER = 'local';

      getDb();
      expect(() => createApp({ isProd: true, trustProxy: false })).not.toThrow();
    });
  });
});
