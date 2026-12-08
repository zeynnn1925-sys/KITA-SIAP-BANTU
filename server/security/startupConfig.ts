export type TrustProxyValue = boolean | number | string;

export function resolveTrustProxyConfig(
  override?: TrustProxyValue
): TrustProxyValue {
  if (override !== undefined) {
    return override;
  }
  const raw = process.env.KSB_TRUST_PROXY?.trim();
  if (raw) {
    const lower = raw.toLowerCase();
    if (lower === 'false' || lower === '0' || lower === 'off') return false;
    if (lower === 'true') return true;
    if (/^\d+$/.test(raw)) return Number(raw);
    return raw;
  }
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) {
    return false;
  }
  return 1;
}

export interface ProductionConfigInput {
  isProd: boolean;
  sessionSecret?: string;
  envAdminPasscode?: string;
  hasStoredAdminHash: boolean;
  bootstrapToken?: string;
  backupEncryptionKey?: string;
  webhookSecret?: string;
}

export function assertProductionSecurityConfig(
  input: ProductionConfigInput
): void {
  if (!input.isProd) {
    return;
  }

  const sessionSecret = String(input.sessionSecret ?? '').trim();
  if (sessionSecret.length < 32) {
    throw new Error(
      'Konfigurasi produksi tidak aman: KSB_SESSION_SECRET wajib diisi minimal 32 karakter saat NODE_ENV=production.'
    );
  }

  const backupKey = String(input.backupEncryptionKey ?? '').trim();
  if (backupKey && backupKey.length < 16) {
    throw new Error(
      'Konfigurasi produksi tidak aman: KSB_BACKUP_ENCRYPTION_KEY jika diisi harus minimal 16 karakter.'
    );
  }

  const webhookSecret = String(input.webhookSecret ?? '').trim();
  if (webhookSecret && webhookSecret.length < 16) {
    throw new Error(
      'Konfigurasi produksi tidak aman: KSB_WEBHOOK_SECRET jika diisi harus minimal 16 karakter.'
    );
  }

  const envPass = String(input.envAdminPasscode ?? '').trim();
  if (envPass) {
    if (envPass.length < 8) {
      throw new Error(
        'Konfigurasi produksi tidak aman: KSB_ADMIN_PASSCODE minimal 8 karakter.'
      );
    }
    return;
  }

  if (input.hasStoredAdminHash) {
    return;
  }

  const bootstrapToken = String(input.bootstrapToken ?? '').trim();
  if (bootstrapToken.length < 16) {
    throw new Error(
      'Konfigurasi produksi tidak aman: Admin belum diinisialisasi. Setel KSB_ADMIN_PASSCODE atau KSB_ADMIN_BOOTSTRAP_TOKEN (min. 16 karakter) sebelum menjalankan produksi.'
    );
  }
}
