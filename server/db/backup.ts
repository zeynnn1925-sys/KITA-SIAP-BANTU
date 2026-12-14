import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { logEvent } from '../security/logger.ts';
import { getJakartaTodayISO } from '../utils/time.ts';
import { getDataDir, getDb } from './database.ts';
import { getAllOrders, getAllTariffs, getAllTechnicians } from './repository.ts';

const DEFAULT_BACKUP_RETENTION_DAYS = 30;
const DEFAULT_PRE_RESTORE_RETENTION_DAYS = 7;
const BACKUP_ENVELOPE_FORMAT = 'ksb-backup-enc-v1';
const BACKUP_AAD = Buffer.from('ksb-backup-v1', 'utf8');
const BACKUP_KEY_SALT = 'ksb-backup-aes-gcm-v1';
const derivedBackupKeyCache = new Map<string, Buffer>();

function resolveRetentionSetting(
  key: string,
  fallback: number,
  min: number,
  max: number
): number {
  try {
    const row = getDb()
      .prepare('SELECT value FROM app_settings WHERE key = ?')
      .get(key) as { value?: string } | undefined;
    const parsed = Number(row?.value);
    if (Number.isFinite(parsed)) {
      return Math.max(min, Math.min(max, Math.round(parsed)));
    }
  } catch {
    // Fallback cleanly if app_settings is not yet initialized
  }
  return fallback;
}

export function resolveBackupRetentionDays(): number {
  return resolveRetentionSetting(
    'backup_retention_days',
    DEFAULT_BACKUP_RETENTION_DAYS,
    7,
    365
  );
}

export function resolvePreRestoreRetentionDays(): number {
  return resolveRetentionSetting(
    'pre_restore_retention_days',
    DEFAULT_PRE_RESTORE_RETENTION_DAYS,
    1,
    90
  );
}

export interface DailyBackupInfo {
  fileName: string;
  dateISO: string;
  sizeBytes: number;
  createdAt: string;
  encrypted: boolean;
}

export interface EncryptedBackupEnvelope {
  format: typeof BACKUP_ENVELOPE_FORMAT;
  alg: 'aes-256-gcm';
  iv: string;
  tag: string;
  ciphertext: string;
  createdAt: string;
}

export interface PreRestoreSnapshotInfo {
  fileName: string;
  filePath: string;
  sizeBytes: number;
  createdAt: string;
}

function getBackupDir(): string {
  return path.join(getDataDir(), 'backups');
}

function getTodayDateISO(): string {
  return getJakartaTodayISO();
}

function resolveBackupEncryptionKey(secretOverride?: string): Buffer | null {
  const raw = (secretOverride ?? process.env.KSB_BACKUP_ENCRYPTION_KEY ?? '').trim();
  if (!raw) return null;
  if (raw.length < 16) {
    throw new Error(
      'KSB_BACKUP_ENCRYPTION_KEY minimal 16 karakter untuk enkripsi AES-256-GCM.'
    );
  }
  const cached = derivedBackupKeyCache.get(raw);
  if (cached) return cached;
  const derived = crypto.scryptSync(raw, BACKUP_KEY_SALT, 32);
  if (derivedBackupKeyCache.size >= 8) {
    derivedBackupKeyCache.clear();
  }
  derivedBackupKeyCache.set(raw, derived);
  return derived;
}

export function isEncryptedBackupConfigured(): boolean {
  return (process.env.KSB_BACKUP_ENCRYPTION_KEY ?? '').trim().length >= 16;
}

export function isEncryptedBackupEnvelope(
  value: unknown
): value is EncryptedBackupEnvelope {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return (
    obj.format === BACKUP_ENVELOPE_FORMAT &&
    obj.alg === 'aes-256-gcm' &&
    typeof obj.iv === 'string' &&
    typeof obj.tag === 'string' &&
    typeof obj.ciphertext === 'string'
  );
}

export function encryptBackupText(
  plainJson: string,
  secretOverride?: string
): string {
  const key = resolveBackupEncryptionKey(secretOverride);
  if (!key) {
    throw new Error(
      'KSB_BACKUP_ENCRYPTION_KEY belum dikonfigurasi untuk enkripsi cadangan.'
    );
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(BACKUP_AAD);
  const encrypted = Buffer.concat([
    cipher.update(plainJson, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const envelope: EncryptedBackupEnvelope = {
    format: BACKUP_ENVELOPE_FORMAT,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
    createdAt: new Date().toISOString(),
  };
  return JSON.stringify(envelope, null, 2);
}

export function decryptBackupText(
  rawEncrypted: string | EncryptedBackupEnvelope,
  secretOverride?: string
): string {
  const key = resolveBackupEncryptionKey(secretOverride);
  if (!key) {
    throw new Error(
      'KSB_BACKUP_ENCRYPTION_KEY wajib dikonfigurasi untuk mendekripsi cadangan.'
    );
  }
  let parsed: unknown = rawEncrypted;
  if (typeof rawEncrypted === 'string') {
    try {
      parsed = JSON.parse(rawEncrypted);
    } catch {
      throw new Error('Format file cadangan terenkripsi tidak valid (bukan JSON).');
    }
  }
  if (!isEncryptedBackupEnvelope(parsed)) {
    throw new Error('Envelope cadangan terenkripsi tidak valid atau tidak didukung.');
  }

  const iv = Buffer.from(parsed.iv, 'base64');
  const tag = Buffer.from(parsed.tag, 'base64');
  const ciphertext = Buffer.from(parsed.ciphertext, 'base64');
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
    throw new Error('Parameter kriptografi cadangan terenkripsi rusak.');
  }

  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(BACKUP_AAD);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    throw new Error(
      'Gagal mendekripsi cadangan: kunci salah atau integritas ciphertext telah berubah.'
    );
  }
}

export function checkSqliteIntegrity(dbToCheck?: DatabaseSync): {
  ok: boolean;
  result: string;
} {
  const db = dbToCheck ?? getDb();
  const row = db.prepare('PRAGMA integrity_check;').get() as
    | { integrity_check?: string }
    | undefined;
  const result = String(row?.integrity_check ?? 'unknown');
  return { ok: result === 'ok', result };
}

export function buildBackupPayload() {
  const orders = getAllOrders({ includeTechTokens: false }).map((order) => {
    const { techPortalToken: _omitted, ...safeOrder } = order;
    return safeOrder;
  });
  return {
    app: 'KITA SIAP BANTU Field Service CRM',
    hotline: '0896 4357 3243',
    exportedAt: new Date().toISOString(),
    version: 4,
    orders,
    tariffs: getAllTariffs(),
    technicians: getAllTechnicians(),
  };
}

export function createPreRestoreSnapshot(): PreRestoreSnapshotInfo {
  const backupDir = getBackupDir();
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const suffix = crypto.randomBytes(4).toString('hex');
  const fileName = `ksb-pre-restore-${stamp}-${suffix}.sqlite`;
  const tmpPath = path.join(backupDir, `.${fileName}.tmp`);
  const targetPath = path.join(backupDir, fileName);

  const db = getDb();
  const escapedTmp = tmpPath.replace(/'/g, "''");
  try {
    db.exec(`VACUUM INTO '${escapedTmp}'`);
    if (!fs.existsSync(tmpPath)) {
      throw new Error('Snapshot pra-restore tidak terbuat.');
    }
    const verifyDb = new DatabaseSync(tmpPath, { readOnly: true });
    try {
      const check = checkSqliteIntegrity(verifyDb);
      if (!check.ok) {
        throw new Error(`Snapshot SQLite gagal PRAGMA integrity_check: ${check.result}`);
      }
    } finally {
      verifyDb.close();
    }
    fs.chmodSync(tmpPath, 0o600);
    fs.renameSync(tmpPath, targetPath);
    const stat = fs.statSync(targetPath);
    if (stat.size <= 0) {
      throw new Error('Snapshot pra-restore kosong.');
    }
    return {
      fileName,
      filePath: targetPath,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
    };
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup error
    }
    throw new Error(
      `Gagal membuat snapshot pra-restore yang aman: ${
        err instanceof Error ? err.message : 'unknown error'
      }`
    );
  }
}

export function runDailyBackupIfNeeded(force = false): DailyBackupInfo | null {
  const backupDir = getBackupDir();
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  } else {
    try {
      fs.chmodSync(backupDir, 0o700);
    } catch {
      // ignore chmod errors on unsupported filesystems
    }
  }

  const todayISO = getTodayDateISO();
  const key = resolveBackupEncryptionKey();
  const useEncryption = key !== null;
  const fileName = useEncryption
    ? `ksb-auto-backup-${todayISO}.json.enc`
    : `ksb-auto-backup-${todayISO}.json`;
  const targetPath = path.join(backupDir, fileName);

  if (!force && fs.existsSync(targetPath)) {
    const stat = fs.statSync(targetPath);
    return {
      fileName,
      dateISO: todayISO,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
      encrypted: useEncryption,
    };
  }

  const payload = buildBackupPayload();
  const json = JSON.stringify(payload, null, 2);
  const contentToWrite = useEncryption ? encryptBackupText(json) : json;
  const tmpPath = path.join(
    backupDir,
    `.${fileName}.${crypto.randomBytes(4).toString('hex')}.tmp`
  );
  fs.writeFileSync(tmpPath, contentToWrite, { encoding: 'utf8', mode: 0o600 });
  fs.chmodSync(tmpPath, 0o600);
  fs.renameSync(tmpPath, targetPath);

  // Prune old backups beyond retention window (both plaintext & encrypted daily files)
  const files = fs
    .readdirSync(backupDir)
    .filter((f) => /^ksb-auto-backup-\d{4}-\d{2}-\d{2}\.json(\.enc)?$/.test(f))
    .sort()
    .reverse();

  const retentionDays = resolveBackupRetentionDays();
  for (const stale of files.slice(retentionDays)) {
    try {
      fs.unlinkSync(path.join(backupDir, stale));
    } catch {
      // ignore unlink error
    }
  }

  const stat = fs.statSync(targetPath);
  return {
    fileName,
    dateISO: todayISO,
    sizeBytes: stat.size,
    createdAt: stat.mtime.toISOString(),
    encrypted: useEncryption,
  };
}

export function listDailyBackups(): DailyBackupInfo[] {
  const backupDir = getBackupDir();
  if (!fs.existsSync(backupDir)) return [];

  return fs
    .readdirSync(backupDir)
    .filter((f) => /^ksb-auto-backup-\d{4}-\d{2}-\d{2}\.json(\.enc)?$/.test(f))
    .sort()
    .reverse()
    .map((fileName) => {
      const fullPath = path.join(backupDir, fileName);
      const stat = fs.statSync(fullPath);
      const match = fileName.match(/(\d{4}-\d{2}-\d{2})/);
      return {
        fileName,
        dateISO: match ? match[1] : '',
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
        encrypted: fileName.endsWith('.json.enc'),
      };
    });
}

let backupTimer: NodeJS.Timeout | null = null;

export function startDailyBackupScheduler() {
  try {
    runDailyBackupIfNeeded(false);
  } catch (err) {
    logEvent(
      'error',
      'daily_backup_failed',
      { stage: 'initial', error: err },
      { channel: 'critical' }
    );
  }

  if (backupTimer) return;
  backupTimer = setInterval(
    () => {
      try {
        runDailyBackupIfNeeded(false);
      } catch (err) {
        logEvent(
          'error',
          'daily_backup_failed',
          { stage: 'periodic', error: err },
          { channel: 'critical' }
        );
      }
    },
    6 * 60 * 60 * 1000
  );
  backupTimer.unref?.();
}

export function stopDailyBackupScheduler(): void {
  if (backupTimer) {
    clearInterval(backupTimer);
    backupTimer = null;
  }
}

export interface VerifiedBackupSummary {
  encrypted: boolean;
  version: number;
  exportedAt: string;
  ordersCount: number;
  tariffsCount: number;
  techniciansCount: number;
  containsTechTokens: boolean;
}

export function verifyEncryptedBackupArtifact(
  rawContent: string,
  secretOverride?: string
): VerifiedBackupSummary {
  const plainJson = decryptBackupText(rawContent, secretOverride);
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(plainJson) as Record<string, unknown>;
  } catch {
    throw new Error('Payload hasil dekripsi bukan JSON yang valid.');
  }
  const version = Number(parsed?.version);
  if (!Number.isFinite(version) || version < 4) {
    throw new Error('Versi payload cadangan tidak valid.');
  }
  if (!Array.isArray(parsed.orders) || !Array.isArray(parsed.tariffs) || !Array.isArray(parsed.technicians)) {
    throw new Error('Struktur koleksi orders/tariffs/technicians pada cadangan tidak lengkap.');
  }
  const containsTechTokens = (parsed.orders as Record<string, unknown>[]).some(
    (o) => typeof o?.techPortalToken === 'string' && o.techPortalToken.trim() !== ''
  );
  if (containsTechTokens) {
    throw new Error('Pelanggaran keamanan backup: token akses teknisi terdeteksi di payload.');
  }
  return {
    encrypted: true,
    version,
    exportedAt: String(parsed.exportedAt ?? ''),
    ordersCount: parsed.orders.length,
    tariffsCount: parsed.tariffs.length,
    techniciansCount: parsed.technicians.length,
    containsTechTokens: false,
  };
}

export interface OffSiteBackupSink {
  uploadEncryptedBackup(params: {
    fileName: string;
    encryptedPayload: string;
    sha256: string;
  }): Promise<{ remoteUri: string }>;
}

export class UnconfiguredOffSiteBackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnconfiguredOffSiteBackupError';
  }
}

export async function uploadDailyBackupOffSite(params: {
  fileName: string;
  encryptedPayload: string;
  sink?: OffSiteBackupSink;
}): Promise<{ ok: true; remoteUri: string; sha256: string }> {
  let parsedEnvelope: unknown;
  try {
    parsedEnvelope = JSON.parse(params.encryptedPayload);
  } catch {
    throw new Error('Off-site upload ditolak: payload cadangan harus berupa JSON envelope terenkripsi.');
  }
  if (!isEncryptedBackupEnvelope(parsedEnvelope)) {
    throw new Error('Off-site upload ditolak: hanya cadangan terenkripsi ksb-backup-enc-v1 yang boleh dikirim.');
  }

  const sha256 = crypto
    .createHash('sha256')
    .update(params.encryptedPayload, 'utf8')
    .digest('hex');

  if (!params.sink) {
    const bucket = (process.env.KSB_OFFSITE_BACKUP_BUCKET ?? '').trim();
    const kmsKey = (process.env.KSB_BACKUP_KMS_KEY ?? '').trim();
    if (!bucket || !kmsKey) {
      throw new UnconfiguredOffSiteBackupError(
        'BLOCKED (GAP-06): KSB_OFFSITE_BACKUP_BUCKET dan KSB_BACKUP_KMS_KEY belum dikonfigurasi.'
      );
    }
    throw new UnconfiguredOffSiteBackupError(
      `BLOCKED (GAP-06): Integrasi SDK cloud bucket "${bucket}" belum diaktifkan pada Phase 3.`
    );
  }

  const uploaded = await params.sink.uploadEncryptedBackup({
    fileName: params.fileName,
    encryptedPayload: params.encryptedPayload,
    sha256,
  });
  return {
    ok: true,
    remoteUri: uploaded.remoteUri,
    sha256,
  };
}

export interface BackupVerificationReport {
  valid: boolean;
  encrypted: boolean;
  version: number;
  exportedAt: string;
  ordersCount: number;
  nonTestOrdersCount: number;
  tariffsCount: number;
  techniciansCount: number;
  secretLeakDetected: boolean;
  issues: string[];
}

export function verifyBackupBundle(
  rawInput: unknown,
  secretOverride?: string
): BackupVerificationReport {
  const issues: string[] = [];
  let encrypted = false;
  let parsed: Record<string, unknown>;

  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      throw new Error('Isi cadangan kosong.');
    }
    let decoded: unknown;
    try {
      decoded = JSON.parse(trimmed);
    } catch {
      throw new Error('File cadangan bukan JSON yang valid.');
    }
    if (isEncryptedBackupEnvelope(decoded)) {
      encrypted = true;
      parsed = JSON.parse(decryptBackupText(decoded, secretOverride)) as Record<string, unknown>;
    } else if (decoded && typeof decoded === 'object' && !Array.isArray(decoded)) {
      parsed = decoded as Record<string, unknown>;
    } else {
      throw new Error('Struktur JSON cadangan tidak valid.');
    }
  } else if (isEncryptedBackupEnvelope(rawInput)) {
    encrypted = true;
    parsed = JSON.parse(decryptBackupText(rawInput, secretOverride)) as Record<string, unknown>;
  } else if (rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput)) {
    parsed = rawInput as Record<string, unknown>;
  } else {
    throw new Error('Format cadangan tidak dikenali.');
  }

  const version = Number(parsed.version ?? 0);
  if (!Number.isFinite(version) || version < 4) {
    issues.push(`Versi skema cadangan tidak valid (${String(parsed.version ?? 'kosong')}).`);
  }

  const orders = Array.isArray(parsed.orders)
    ? (parsed.orders as Record<string, unknown>[])
    : null;
  const tariffs = Array.isArray(parsed.tariffs)
    ? (parsed.tariffs as Record<string, unknown>[])
    : null;
  const technicians = Array.isArray(parsed.technicians)
    ? (parsed.technicians as Record<string, unknown>[])
    : null;

  if (!orders || !tariffs || !technicians) {
    issues.push('Koleksi orders, tariffs, atau technicians wajib berupa array.');
  }

  let secretLeakDetected = false;
  const forbiddenTopKeys = [
    'admin_passcode_hash',
    'adminPasscodeHash',
    'operatorUsers',
    'operator_users',
    'adminSessions',
    'admin_sessions',
    'ba_user',
    'ba_session',
    'ba_account',
    'ba_verification',
    'ba_two_factor',
    'ba_passkey',
    'ba_rate_limit',
    'ba_session_assurance',
  ];
  for (const key of forbiddenTopKeys) {
    if (key in parsed) {
      secretLeakDetected = true;
      issues.push(`Kebocoran kredensial terdeteksi pada properti top-level "${key}".`);
    }
  }

  let nonTestOrdersCount = 0;
  if (orders) {
    for (let i = 0; i < orders.length; i += 1) {
      const ord = orders[i] ?? {};
      if (
        (typeof ord.techPortalToken === 'string' && ord.techPortalToken.trim() !== '') ||
        'passwordHash' in ord ||
        'password_hash' in ord
      ) {
        secretLeakDetected = true;
        issues.push(`Kebocoran token/hash terdeteksi pada order index ${i}.`);
      }

      const isTest = Boolean(ord.isTest);
      if (!isTest) nonTestOrdersCount += 1;

      const basePrice = Number(ord.basePrice ?? 0);
      const conditionCost = Number(ord.conditionCost ?? 0);
      const discount = Number(ord.discount ?? 0);
      const totalPrice = Number(ord.totalPrice ?? 0);
      const paidAmount = Number(ord.paidAmount ?? 0);

      if (
        basePrice < 0 ||
        conditionCost < 0 ||
        discount < 0 ||
        totalPrice < 0 ||
        paidAmount < 0
      ) {
        issues.push(`Nominal negatif ditemukan pada order ${String(ord.id ?? i)}.`);
      }
      const expectedTotal = Math.max(0, basePrice + conditionCost - discount);
      if (totalPrice !== expectedTotal) {
        issues.push(
          `Inkonsistensi totalPrice pada order ${String(ord.id ?? i)}: tercatat ${totalPrice}, seharusnya ${expectedTotal}.`
        );
      }
      if (paidAmount > totalPrice) {
        issues.push(
          `Overpayment tidak valid pada order ${String(ord.id ?? i)}: paidAmount ${paidAmount} > totalPrice ${totalPrice}.`
        );
      }
    }
  }

  const tariffIds = new Set<string>();
  for (const t of tariffs ?? []) {
    const id = String(t?.id ?? '').trim();
    if (!id) {
      issues.push('Entri tarif tanpa id ditemukan.');
    } else if (tariffIds.has(id)) {
      issues.push(`Duplikasi ID tarif "${id}" dalam backup.`);
    } else {
      tariffIds.add(id);
    }
  }

  const techIds = new Set<string>();
  for (const tech of technicians ?? []) {
    const id = String(tech?.id ?? '').trim();
    if (!id) {
      issues.push('Entri teknisi tanpa id ditemukan.');
    } else if (techIds.has(id)) {
      issues.push(`Duplikasi ID teknisi "${id}" dalam backup.`);
    } else {
      techIds.add(id);
    }
  }

  return {
    valid: issues.length === 0 && !secretLeakDetected,
    encrypted,
    version,
    exportedAt: String(parsed.exportedAt ?? ''),
    ordersCount: orders?.length ?? 0,
    nonTestOrdersCount,
    tariffsCount: tariffs?.length ?? 0,
    techniciansCount: technicians?.length ?? 0,
    secretLeakDetected,
    issues,
  };
}

export function cleanupStalePreRestoreSnapshots(retentionDays?: number): {
  scannedCount: number;
  deletedFiles: string[];
  retainedCount: number;
} {
  const backupDir = getBackupDir();
  if (!fs.existsSync(backupDir)) {
    return { scannedCount: 0, deletedFiles: [], retainedCount: 0 };
  }

  const effectiveRetention = retentionDays ?? resolvePreRestoreRetentionDays();
  const cutoffMs = Date.now() - Math.max(1, effectiveRetention) * 24 * 60 * 60 * 1000;
  const snapshots = fs
    .readdirSync(backupDir)
    .filter((f) => /^ksb-pre-restore-.*\.sqlite$/.test(f))
    .sort();

  const deletedFiles: string[] = [];
  let retainedCount = 0;

  for (const fileName of snapshots) {
    const fullPath = path.join(backupDir, fileName);
    const stat = fs.statSync(fullPath);
    if (stat.mtimeMs < cutoffMs) {
      fs.unlinkSync(fullPath);
      deletedFiles.push(fileName);
    } else {
      retainedCount += 1;
    }
  }

  return {
    scannedCount: snapshots.length,
    deletedFiles,
    retainedCount,
  };
}

export function getOffSiteBackupConfigStatus(): {
  configured: boolean;
  status: 'BLOCKED' | 'READY';
  bucketConfigured: boolean;
  kmsKeyConfigured: boolean;
  reason: string;
} {
  const bucketConfigured = Boolean((process.env.KSB_OFFSITE_BACKUP_BUCKET ?? '').trim());
  const kmsKeyConfigured = Boolean((process.env.KSB_BACKUP_KMS_KEY ?? '').trim());

  if (!bucketConfigured || !kmsKeyConfigured) {
    return {
      configured: false,
      status: 'BLOCKED',
      bucketConfigured,
      kmsKeyConfigured,
      reason:
        'BLOCKED: KSB_OFFSITE_BACKUP_BUCKET dan KSB_BACKUP_KMS_KEY belum dikonfigurasi pada environment saat ini.',
    };
  }

  return {
    configured: false,
    status: 'BLOCKED',
    bucketConfigured,
    kmsKeyConfigured,
    reason:
      'BLOCKED: Eksekusi upload otomatis ke GCS + Cloud KMS menunggu provisioning IAM Service Account & runtime Cloud Run.',
  };
}

export function getBackupReadinessSummary() {
  const integrity = checkSqliteIntegrity(getDb());
  const backups = listDailyBackups();
  const encryptedEnabled = isEncryptedBackupConfigured();
  const backupDir = getBackupDir();
  const preRestoreSnapshots = fs.existsSync(backupDir)
    ? fs
        .readdirSync(backupDir)
        .filter((f) => /^ksb-pre-restore-.*\.sqlite$/.test(f))
    : [];
  const offSite = getOffSiteBackupConfigStatus();

  return {
    dataDir: getDataDir(),
    sqliteIntegrityOk: integrity.ok,
    sqliteIntegrityResult: integrity.result,
    encryptionEnabled: encryptedEnabled,
    localDailyBackupsCount: backups.length,
    latestLocalBackup: backups[0] ?? null,
    retentionDays: resolveBackupRetentionDays(),
    preRestoreRetentionDays: resolvePreRestoreRetentionDays(),
    preRestoreSnapshotsCount: preRestoreSnapshots.length,
    offSite,
    rpoLocalHours: 24,
    notes: [
      encryptedEnabled
        ? 'Backup JSON harian terenkripsi AES-256-GCM (0o600).'
        : 'KSB_BACKUP_ENCRYPTION_KEY belum aktif; cadangan JSON lokal ditulis tanpa enkripsi.',
      'Pre-restore snapshot (ksb-pre-restore-*.sqlite) berizin 0o600 namun berbentuk biner SQLite terstruktur tanpa enkripsi layer tambahan.',
    ],
  };
}

