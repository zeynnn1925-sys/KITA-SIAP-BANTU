import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { resolveStorageProviderMode } from '../security/startupConfig.ts';

export type AllowedMediaMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type MediaBucket = 'before' | 'after' | 'document';

export const ALLOWED_MEDIA_MIME_TYPES: readonly AllowedMediaMime[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const DEFAULT_MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB binary limit

const MIME_TO_EXTENSIONS: Record<AllowedMediaMime, readonly string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const MIME_TO_CANONICAL_EXT: Record<AllowedMediaMime, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface UploadActorContext {
  actorType: 'admin' | 'technician';
  actorId: string;
  assignedOrderId?: string;
}

export interface ValidateMediaUploadInput {
  orderId: string;
  bucket: MediaBucket;
  mimeType: string;
  originalFilename: string;
  buffer: Buffer;
  maxBytes?: number;
  actor: UploadActorContext | null | undefined;
}

export interface ValidatedMediaUpload {
  orderId: string;
  bucket: MediaBucket;
  mimeType: AllowedMediaMime;
  canonicalExt: string;
  safeOriginalFilename: string;
  byteSize: number;
  sha256: string;
  storageKey: string;
  buffer: Buffer;
}

export interface StoredObjectInfo {
  provider: 'local' | 'gcs';
  storageKey: string;
  byteSize: number;
  sha256: string;
}

export interface StorageProvider {
  readonly providerName: 'local' | 'gcs';
  putObject(params: {
    storageKey: string;
    buffer: Buffer;
    mimeType: AllowedMediaMime;
  }): Promise<StoredObjectInfo>;
  getObject(storageKey: string): Promise<Buffer | null>;
  deleteObject(storageKey: string): Promise<boolean>;
  exists(storageKey: string): Promise<boolean>;
  listKeys(prefix?: string): Promise<string[]>;
}

export class UploadValidationError extends Error {
  readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'UploadValidationError';
    this.statusCode = statusCode;
  }
}

export class CloudStorageUnconfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CloudStorageUnconfiguredError';
  }
}

export function assertUploadAuthorized(
  actor: UploadActorContext | null | undefined,
  orderId: string
): UploadActorContext {
  if (!actor || !actor.actorId || actor.actorId.trim() === '') {
    throw new UploadValidationError(
      'Upload ditolak: autentikasi operator atau teknisi diperlukan.',
      401
    );
  }
  if (actor.actorType === 'technician') {
    if (!actor.assignedOrderId || actor.assignedOrderId !== orderId) {
      throw new UploadValidationError(
        'Upload ditolak: token teknisi hanya diizinkan mengunggah media untuk order yang ditugaskan.',
        403
      );
    }
  } else if (actor.actorType !== 'admin') {
    throw new UploadValidationError('Upload ditolak: jenis aktor tidak valid.', 403);
  }
  return actor;
}

export function sanitizeOrderIdForStorage(orderId: string): string {
  const cleaned = String(orderId ?? '').trim();
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(cleaned)) {
    throw new UploadValidationError('Format orderId untuk penyimpanan media tidak valid.');
  }
  return cleaned;
}

export function assertSafeStorageKey(storageKey: string): string {
  const normalized = String(storageKey ?? '').trim();
  if (
    !normalized ||
    normalized.includes('\0') ||
    normalized.includes('\\') ||
    normalized.startsWith('/') ||
    normalized.includes('..') ||
    !/^orders\/[a-zA-Z0-9_-]{3,80}\/(before|after|document)\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(
      normalized
    )
  ) {
    throw new UploadValidationError('Storage key tidak valid atau melanggar batas direktori aman.');
  }
  return normalized;
}

export function hasSuspiciousTextHeader(buf: Buffer): boolean {
  const head = buf.subarray(0, Math.min(buf.length, 128)).toString('utf8').trimStart().toLowerCase();
  return (
    head.startsWith('<svg') ||
    head.startsWith('<html') ||
    head.startsWith('<!doctype') ||
    head.startsWith('<?xml') ||
    head.startsWith('<?php') ||
    head.startsWith('<script') ||
    head.startsWith('#!')
  );
}

export function hasMagicBytesForMime(mimeType: AllowedMediaMime, buf: Buffer): boolean {
  if (hasSuspiciousTextHeader(buf)) {
    return false;
  }
  if (mimeType === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function sanitizeOriginalFilename(rawFilename: string): string {
  const base = path.basename(String(rawFilename ?? 'upload')).replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').trim();
  if (!base) return 'upload';
  return base.slice(0, 120);
}

export function validateMediaUpload(input: ValidateMediaUploadInput): ValidatedMediaUpload {
  assertUploadAuthorized(input.actor, input.orderId);

  const safeOrderId = sanitizeOrderIdForStorage(input.orderId);
  if (input.bucket !== 'before' && input.bucket !== 'after' && input.bucket !== 'document') {
    throw new UploadValidationError('Bucket media tidak diizinkan.');
  }

  const normalizedMime = String(input.mimeType ?? '').trim().toLowerCase() as AllowedMediaMime;
  if (!ALLOWED_MEDIA_MIME_TYPES.includes(normalizedMime)) {
    throw new UploadValidationError(
      `Tipe MIME "${input.mimeType}" ditolak. Hanya JPEG, PNG, dan WebP yang diizinkan.`
    );
  }

  if (!Buffer.isBuffer(input.buffer) || input.buffer.length === 0) {
    throw new UploadValidationError('File upload kosong atau bukan binary buffer.');
  }

  const maxBytes = Math.min(DEFAULT_MAX_UPLOAD_BYTES, Math.max(1024, input.maxBytes ?? DEFAULT_MAX_UPLOAD_BYTES));
  if (input.buffer.length > maxBytes) {
    throw new UploadValidationError(
      `Ukuran file (${input.buffer.length} byte) melebihi batas maksimal ${maxBytes} byte.`
    );
  }

  const safeFilename = sanitizeOriginalFilename(input.originalFilename);
  const ext = path.extname(safeFilename).toLowerCase();
  const allowedExts = MIME_TO_EXTENSIONS[normalizedMime];
  if (!allowedExts.includes(ext)) {
    throw new UploadValidationError(
      `Ekstensi file "${ext || '(kosong)'}" tidak sesuai dengan MIME ${normalizedMime}.`
    );
  }

  if (!hasMagicBytesForMime(normalizedMime, input.buffer)) {
    throw new UploadValidationError(
      `Magic bytes file tidak cocok dengan deklarasi ${normalizedMime} (indikasi spoofing file).`
    );
  }

  const canonicalExt = MIME_TO_CANONICAL_EXT[normalizedMime];
  const uuid = crypto.randomUUID();
  const storageKey = `orders/${safeOrderId}/${input.bucket}/${uuid}.${canonicalExt}`;
  assertSafeStorageKey(storageKey);

  const sha256 = crypto.createHash('sha256').update(input.buffer).digest('hex');

  return {
    orderId: safeOrderId,
    bucket: input.bucket,
    mimeType: normalizedMime,
    canonicalExt,
    safeOriginalFilename: safeFilename,
    byteSize: input.buffer.length,
    sha256,
    storageKey,
    buffer: input.buffer,
  };
}

export class LocalStorageProvider implements StorageProvider {
  readonly providerName = 'local' as const;
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(baseDir);
    if (!fs.existsSync(this.baseDir)) {
      fs.mkdirSync(this.baseDir, { recursive: true, mode: 0o700 });
    }
  }

  private resolveSafePath(storageKey: string): string {
    const cleanKey = assertSafeStorageKey(storageKey);
    const resolved = path.resolve(this.baseDir, cleanKey);
    const boundary = this.baseDir.endsWith(path.sep)
      ? this.baseDir
      : this.baseDir + path.sep;
    if (!resolved.startsWith(boundary)) {
      throw new UploadValidationError('Path traversal terdeteksi dan diblokir.', 400);
    }
    return resolved;
  }

  async putObject(params: {
    storageKey: string;
    buffer: Buffer;
    mimeType: AllowedMediaMime;
  }): Promise<StoredObjectInfo> {
    if (!hasMagicBytesForMime(params.mimeType, params.buffer)) {
      throw new UploadValidationError('Konten buffer gagal verifikasi signature sebelum ditulis.');
    }
    const targetPath = this.resolveSafePath(params.storageKey);
    const dir = path.dirname(targetPath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });

    const tmpPath = path.join(dir, `.tmp-${crypto.randomBytes(6).toString('hex')}`);
    fs.writeFileSync(tmpPath, params.buffer, { mode: 0o600 });
    try {
      fs.chmodSync(tmpPath, 0o600);
    } catch {
      // ignore on filesystems without POSIX chmod
    }
    fs.renameSync(tmpPath, targetPath);

    return {
      provider: 'local',
      storageKey: params.storageKey,
      byteSize: params.buffer.length,
      sha256: crypto.createHash('sha256').update(params.buffer).digest('hex'),
    };
  }

  async getObject(storageKey: string): Promise<Buffer | null> {
    const targetPath = this.resolveSafePath(storageKey);
    if (!fs.existsSync(targetPath)) return null;
    return fs.readFileSync(targetPath);
  }

  async deleteObject(storageKey: string): Promise<boolean> {
    const targetPath = this.resolveSafePath(storageKey);
    if (!fs.existsSync(targetPath)) return false;
    fs.unlinkSync(targetPath);
    return true;
  }

  async exists(storageKey: string): Promise<boolean> {
    const targetPath = this.resolveSafePath(storageKey);
    return fs.existsSync(targetPath);
  }

  async listKeys(prefix = 'orders/'): Promise<string[]> {
    const results: string[] = [];
    const walk = (currentDir: string) => {
      if (!fs.existsSync(currentDir)) return;
      for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
        if (entry.name.startsWith('.tmp-')) continue;
        const full = path.join(currentDir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.isFile()) {
          const rel = path.relative(this.baseDir, full).split(path.sep).join('/');
          if (!prefix || rel.startsWith(prefix)) {
            results.push(rel);
          }
        }
      }
    };
    walk(this.baseDir);
    return results.sort();
  }
}

export interface GcsStorageConfig {
  bucketName?: string;
  credentialsJson?: string;
}

/**
 * Google Cloud Storage adapter for Phase 4 Cloud Run deployment.
 * Intentionally fails closed (CloudStorageUnconfiguredError) when bucket or credentials are missing
 * so Phase 3 never fabricates cloud uploads.
 */
export class GoogleCloudStorageProvider implements StorageProvider {
  readonly providerName = 'gcs' as const;
  private readonly bucketName: string;
  private readonly hasCredentials: boolean;

  constructor(config?: GcsStorageConfig) {
    this.bucketName = String(
      config?.bucketName ?? process.env.KSB_GCS_MEDIA_BUCKET ?? ''
    ).trim();
    this.hasCredentials = Boolean(
      (config?.credentialsJson ?? process.env.KSB_GCS_CREDENTIALS_JSON ?? process.env.GOOGLE_APPLICATION_CREDENTIALS ?? '').trim()
    );
  }

  private assertConfigured(): void {
    if (!this.bucketName || !this.hasCredentials) {
      throw new CloudStorageUnconfiguredError(
        'BLOCKED: Google Cloud Storage belum dikonfigurasi (KSB_GCS_MEDIA_BUCKET dan kredensial service account belum tersedia).'
      );
    }
    throw new CloudStorageUnconfiguredError(
      `BLOCKED: Koneksi runtime ke bucket GCS "${this.bucketName}" belum diaktifkan pada Phase 3 (menunggu provisioning Phase 4).`
    );
  }

  async putObject(params: {
    storageKey: string;
    buffer: Buffer;
    mimeType: AllowedMediaMime;
  }): Promise<StoredObjectInfo> {
    assertSafeStorageKey(params.storageKey);
    this.assertConfigured();
    throw new CloudStorageUnconfiguredError('GCS unreachable');
  }

  async getObject(storageKey: string): Promise<Buffer | null> {
    assertSafeStorageKey(storageKey);
    this.assertConfigured();
    return null;
  }

  async deleteObject(storageKey: string): Promise<boolean> {
    assertSafeStorageKey(storageKey);
    this.assertConfigured();
    return false;
  }

  async exists(storageKey: string): Promise<boolean> {
    assertSafeStorageKey(storageKey);
    this.assertConfigured();
    return false;
  }

  async listKeys(): Promise<string[]> {
    this.assertConfigured();
    return [];
  }
}

export interface StoredMediaMetadata {
  id: string;
  orderId: string;
  bucket: MediaBucket;
  storageProvider: 'local' | 'gcs';
  storageKey: string;
  mimeType: AllowedMediaMime;
  byteSize: number;
  sha256: string;
  originalFilename: string;
  createdBy: string;
  createdAt: string;
}

export async function storeValidatedOrderMedia(params: {
  db: DatabaseSync;
  provider: StorageProvider;
  upload: ValidateMediaUploadInput;
}): Promise<StoredMediaMetadata> {
  if (!hasOrderMediaTable(params.db)) {
    throw new UploadValidationError(
      'Skema order_media belum aktif pada database ini.',
      409
    );
  }
  const validated = validateMediaUpload(params.upload);
  const stored = await params.provider.putObject({
    storageKey: validated.storageKey,
    buffer: validated.buffer,
    mimeType: validated.mimeType,
  });

  const mediaId = `med-${crypto.randomUUID()}`;
  const nowISO = new Date().toISOString();
  const actorLabel = `${params.upload.actor!.actorType}:${params.upload.actor!.actorId}`;

  try {
    params.db
      .prepare(
        `INSERT INTO order_media (
          id, order_id, bucket, storage_provider, storage_key, mime_type,
          byte_size, sha256, original_filename, created_by, created_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
      )
      .run(
        mediaId,
        validated.orderId,
        validated.bucket,
        stored.provider,
        validated.storageKey,
        validated.mimeType,
        stored.byteSize,
        stored.sha256,
        validated.safeOriginalFilename,
        actorLabel,
        nowISO
      );
  } catch (err) {
    // Compensating delete so failed DB insert does not leave orphaned binary object
    await params.provider.deleteObject(validated.storageKey).catch(() => false);
    throw err;
  }

  return {
    id: mediaId,
    orderId: validated.orderId,
    bucket: validated.bucket,
    storageProvider: stored.provider,
    storageKey: validated.storageKey,
    mimeType: validated.mimeType,
    byteSize: stored.byteSize,
    sha256: stored.sha256,
    originalFilename: validated.safeOriginalFilename,
    createdBy: actorLabel,
    createdAt: nowISO,
  };
}

export async function cleanupOrphanedMediaFiles(params: {
  db: DatabaseSync;
  provider: StorageProvider;
}): Promise<{
  scannedKeys: number;
  activeKeysCount: number;
  deletedKeys: string[];
}> {
  const activeRows = params.db
    .prepare(
      `SELECT storage_key
       FROM order_media
       WHERE deleted_at IS NULL AND storage_provider = ?`
    )
    .all(params.provider.providerName) as { storage_key: string }[];

  const activeSet = new Set(activeRows.map((r) => r.storage_key));
  const allStoredKeys = await params.provider.listKeys('orders/');
  const deletedKeys: string[] = [];

  for (const key of allStoredKeys) {
    if (!activeSet.has(key)) {
      const removed = await params.provider.deleteObject(key);
      if (removed) deletedKeys.push(key);
    }
  }

  return {
    scannedKeys: allStoredKeys.length,
    activeKeysCount: activeSet.size,
    deletedKeys,
  };
}

interface RawOrderMediaRow {
  id: string;
  order_id: string;
  bucket: MediaBucket;
  storage_provider: 'local' | 'gcs';
  storage_key: string;
  mime_type: AllowedMediaMime;
  byte_size: number;
  sha256: string;
  original_filename: string;
  created_by: string;
  created_at: string;
}

function hasOrderMediaTable(db: DatabaseSync): boolean {
  const row = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='order_media'"
    )
    .get() as { name?: string } | undefined;
  return Boolean(row?.name);
}

function mapMediaRow(row: RawOrderMediaRow): StoredMediaMetadata {
  return {
    id: row.id,
    orderId: row.order_id,
    bucket: row.bucket,
    storageProvider: row.storage_provider,
    storageKey: row.storage_key,
    mimeType: row.mime_type,
    byteSize: Number(row.byte_size ?? 0),
    sha256: row.sha256,
    originalFilename: row.original_filename,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export function resolveActiveStorageProvider(
  dataDir: string,
  isProd = process.env.NODE_ENV === 'production'
): StorageProvider {
  const mode = resolveStorageProviderMode(isProd, process.env.KSB_STORAGE_PROVIDER);
  if (mode === 'gcs') {
    return new GoogleCloudStorageProvider();
  }
  return new LocalStorageProvider(path.join(dataDir, 'media'));
}

export function listOrderMediaMetadata(
  db: DatabaseSync,
  orderId: string
): StoredMediaMetadata[] {
  if (!hasOrderMediaTable(db)) {
    return [];
  }
  const cleanOrderId = sanitizeOrderIdForStorage(orderId);
  const rows = db
    .prepare(
      `SELECT id, order_id, bucket, storage_provider, storage_key, mime_type,
              byte_size, sha256, original_filename, created_by, created_at
       FROM order_media
       WHERE order_id = ? AND deleted_at IS NULL
       ORDER BY created_at ASC`
    )
    .all(cleanOrderId) as unknown as RawOrderMediaRow[];
  return rows.map(mapMediaRow);
}

export function getOrderMediaById(
  db: DatabaseSync,
  mediaId: string
): StoredMediaMetadata | null {
  if (!hasOrderMediaTable(db)) {
    return null;
  }
  const cleanId = String(mediaId ?? '').trim();
  if (!cleanId) return null;
  const row = db
    .prepare(
      `SELECT id, order_id, bucket, storage_provider, storage_key, mime_type,
              byte_size, sha256, original_filename, created_by, created_at
       FROM order_media
       WHERE id = ? AND deleted_at IS NULL`
    )
    .get(cleanId) as RawOrderMediaRow | undefined;
  return row ? mapMediaRow(row) : null;
}

export async function softDeleteOrderMedia(params: {
  db: DatabaseSync;
  provider: StorageProvider;
  mediaId: string;
}): Promise<StoredMediaMetadata | null> {
  if (!hasOrderMediaTable(params.db)) {
    return null;
  }
  const existing = getOrderMediaById(params.db, params.mediaId);
  if (!existing) {
    return null;
  }

  const nowISO = new Date().toISOString();
  params.db
    .prepare('UPDATE order_media SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL')
    .run(nowISO, existing.id);

  await params.provider.deleteObject(existing.storageKey).catch(() => false);
  return existing;
}
