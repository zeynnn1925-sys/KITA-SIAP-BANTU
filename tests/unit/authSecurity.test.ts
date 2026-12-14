import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  claimInitialAdminPasscode,
  ensureTechTokenForOrder,
  loginAdminWithPasscode,
  resetAuthRuntimeCacheForTest,
  validateAdminProductionStartup,
} from '../../server/auth.ts';
import { getDb } from '../../server/db/database.ts';
import { createPublicOrderTx, upsertTechnicianTx } from '../../server/db/repository.ts';
import { assertProductionSecurityConfig } from '../../server/security/startupConfig.ts';
import { addDaysToDateISO, getJakartaTodayISO } from '../../server/utils/time.ts';
import { setupIsolatedTestEnv, type IsolatedTestEnv } from '../helpers/testEnv.ts';

describe('SEC-02 & SEC-03 Unit: Production startup checks, scrypt env auth, and key storage', () => {
  let envHandle: IsolatedTestEnv;

  beforeEach(() => {
    envHandle = setupIsolatedTestEnv();
  });

  afterEach(() => {
    envHandle.cleanup();
  });

  it('rejects production boot when KSB_SESSION_SECRET is missing or shorter than 32 chars', () => {
    expect(() =>
      assertProductionSecurityConfig({
        isProd: true,
        sessionSecret: '',
        hasStoredAdminHash: true,
      })
    ).toThrow(/KSB_SESSION_SECRET/);

    expect(() =>
      assertProductionSecurityConfig({
        isProd: true,
        sessionSecret: 'short-secret-under-32-chars',
        hasStoredAdminHash: true,
      })
    ).toThrow(/KSB_SESSION_SECRET/);
  });

  it('rejects uninitialized production boot when neither KSB_ADMIN_PASSCODE nor KSB_ADMIN_BOOTSTRAP_TOKEN is configured', () => {
    expect(() =>
      assertProductionSecurityConfig({
        isProd: true,
        sessionSecret: 'a'.repeat(40),
        hasStoredAdminHash: false,
        envAdminPasscode: '',
        bootstrapToken: '',
      })
    ).toThrow(/KSB_ADMIN_BOOTSTRAP_TOKEN/);

    // Short bootstrap token (<16) also fails
    expect(() =>
      assertProductionSecurityConfig({
        isProd: true,
        sessionSecret: 'a'.repeat(40),
        hasStoredAdminHash: false,
        bootstrapToken: 'too-short',
      })
    ).toThrow(/KSB_ADMIN_BOOTSTRAP_TOKEN/);
  });

  it('allows production startup when KSB_SESSION_SECRET >= 32 and bootstrap token or stored hash or env passcode is valid', () => {
    process.env.KSB_SESSION_SECRET = 'prod-session-secret-0123456789abcdef';
    process.env.KSB_ADMIN_BOOTSTRAP_TOKEN = 'bootstrap-token-0123456789';
    expect(() => validateAdminProductionStartup(true)).not.toThrow();

    // Non-production dev workflow remains permitted without prod secrets
    delete process.env.KSB_SESSION_SECRET;
    delete process.env.KSB_ADMIN_BOOTSTRAP_TOKEN;
    expect(() => validateAdminProductionStartup(false)).not.toThrow();
  });

  it('verifies KSB_ADMIN_PASSCODE using scrypt + timingSafeEqual and blocks claimInitialAdminPasscode', () => {
    process.env.KSB_ADMIN_PASSCODE = 'OperatorRahasia#2026';
    resetAuthRuntimeCacheForTest();

    expect(() => loginAdminWithPasscode('wrong-pass')).toThrow(/Passcode salah/);
    const session = loginAdminWithPasscode('OperatorRahasia#2026', false);
    expect(session.token.length).toBeGreaterThan(20);
    expect(session.isPersistent).toBe(false);

    expect(() => claimInitialAdminPasscode('NewPass123')).toThrow(
      /sudah dikonfigurasi/i
    );
  });

  it('never writes tech_token_cipher_key into SQLite app_settings when issuing technician tokens', () => {
    const tech = upsertTechnicianTx({
      name: 'Teknisi Uji',
      phone: '081234500001',
      specialtyCategoryIds: ['cuci_toren'],
    });
    const order = createPublicOrderTx({
      customerName: 'Budi Pelanggan',
      customerPhone: '081234567890',
      categoryId: 'cuci_toren',
      date: addDaysToDateISO(getJakartaTodayISO(), 2),
      time: '09:00',
    });

    const token = ensureTechTokenForOrder(order.id, tech.id);
    expect(token.length).toBeGreaterThan(20);

    const db = getDb();
    const cipherKeyRow = db
      .prepare("SELECT value FROM app_settings WHERE key = 'tech_token_cipher_key'")
      .get();
    expect(cipherKeyRow).toBeUndefined();
  });
});
