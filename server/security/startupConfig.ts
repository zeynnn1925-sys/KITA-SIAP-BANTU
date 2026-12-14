import { logEvent } from './logger.ts';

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

export const ALLOWED_REQUEST_LOG_LEVELS = [
  'info',
  'warn',
  'error',
  'silent',
] as const;
export type RequestLogLevel = (typeof ALLOWED_REQUEST_LOG_LEVELS)[number];

export const ALLOWED_STORAGE_PROVIDERS = ['local', 'gcs'] as const;
export type StorageProviderMode = (typeof ALLOWED_STORAGE_PROVIDERS)[number];

const warnedInvalidEnumKeys = new Set<string>();
let insideWarnOnce = false;

export function resetStartupConfigWarningsForTest(): void {
  warnedInvalidEnumKeys.clear();
}

function warnOnceInDev(dedupeKey: string, message: string): void {
  if (warnedInvalidEnumKeys.has(dedupeKey) || insideWarnOnce) {
    return;
  }
  warnedInvalidEnumKeys.add(dedupeKey);
  insideWarnOnce = true;
  try {
    logEvent(
      'warn',
      'startup_config_warning',
      { dedupeKey, message },
      { channel: 'lifecycle' }
    );
  } finally {
    insideWarnOnce = false;
  }
}

export function resolveRequestLogLevelConfig(
  isProd = process.env.NODE_ENV === 'production',
  rawValue = process.env.KSB_REQUEST_LOG_LEVEL
): { level: RequestLogLevel; explicit: boolean } {
  const normalized = String(rawValue ?? '').trim().toLowerCase();
  if (!normalized) {
    return { level: 'info', explicit: false };
  }
  if ((ALLOWED_REQUEST_LOG_LEVELS as readonly string[]).includes(normalized)) {
    return { level: normalized as RequestLogLevel, explicit: true };
  }
  if (isProd) {
    throw new Error(
      'Konfigurasi produksi tidak aman: KSB_REQUEST_LOG_LEVEL tidak valid. Nilai yang diizinkan: info, warn, error, silent.'
    );
  }
  warnOnceInDev(
    `KSB_REQUEST_LOG_LEVEL:${normalized}`,
    '[KSB Config Warning] Nilai KSB_REQUEST_LOG_LEVEL tidak dikenali; fallback ke "info". Nilai yang diizinkan: info, warn, error, silent.'
  );
  return { level: 'info', explicit: false };
}

export function resolveStorageProviderMode(
  isProd = process.env.NODE_ENV === 'production',
  rawValue = process.env.KSB_STORAGE_PROVIDER
): StorageProviderMode {
  const normalized = String(rawValue ?? '').trim().toLowerCase();
  if (!normalized) {
    return 'local';
  }
  if ((ALLOWED_STORAGE_PROVIDERS as readonly string[]).includes(normalized)) {
    return normalized as StorageProviderMode;
  }
  if (isProd) {
    throw new Error(
      'Konfigurasi produksi tidak aman: KSB_STORAGE_PROVIDER tidak valid. Nilai yang diizinkan: local, gcs.'
    );
  }
  warnOnceInDev(
    `KSB_STORAGE_PROVIDER:${normalized}`,
    '[KSB Config Warning] Nilai KSB_STORAGE_PROVIDER tidak dikenali; fallback ke "local". Nilai yang diizinkan: local, gcs.'
  );
  return 'local';
}

export function validateStartupEnumConfig(
  isProd = process.env.NODE_ENV === 'production'
): void {
  resolveRequestLogLevelConfig(isProd, process.env.KSB_REQUEST_LOG_LEVEL);
  resolveStorageProviderMode(isProd, process.env.KSB_STORAGE_PROVIDER);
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

  const bootstrapToken = String(input.bootstrapToken ?? '').trim();
  if (bootstrapToken && bootstrapToken.length < 16) {
    throw new Error(
      'Konfigurasi produksi tidak aman: KSB_ADMIN_BOOTSTRAP_TOKEN jika diisi harus minimal 16 karakter.'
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

  if (bootstrapToken.length < 16) {
    throw new Error(
      'Konfigurasi produksi tidak aman: Admin belum diinisialisasi. Setel KSB_ADMIN_PASSCODE atau KSB_ADMIN_BOOTSTRAP_TOKEN (min. 16 karakter) sebelum menjalankan produksi.'
    );
  }
}
