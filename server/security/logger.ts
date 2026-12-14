import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { redactSecretsInString, redactSensitiveValue } from './redaction.ts';
import { resolveRequestLogLevelConfig } from './startupConfig.ts';

export class HttpError extends Error {
  readonly statusCode: number;
  readonly exposeInProd: boolean;

  constructor(statusCode: number, message: string, exposeInProd = statusCode < 500) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.exposeInProd = exposeInProd;
  }
}

export interface CorrelatedRequest extends Request {
  requestId?: string;
}

export type LogTelemetryChannel = 'request' | 'lifecycle' | 'security' | 'critical';

export interface LogEventOptions {
  channel?: LogTelemetryChannel;
}

const CRITICAL_SECURITY_EVENTS = new Set<string>([
  'sentinel_security_alert',
  'security_audit_event',
  'better_auth_session_blocked',
  'better_auth_api_error',
  'unhandled_express_error',
  'server_startup_failed',
  'backup_encryption_unconfigured',
  'daily_backup_failed',
  'secret_exposure_blocked',
]);

export function redactSensitive(value: unknown): unknown {
  return redactSensitiveValue(value);
}

function resolveTelemetryChannel(
  level: 'info' | 'warn' | 'error',
  event: string,
  explicitChannel?: LogTelemetryChannel
): LogTelemetryChannel {
  if (explicitChannel) return explicitChannel;
  if (event === 'http_request') return 'request';
  if (CRITICAL_SECURITY_EVENTS.has(event)) {
    return event === 'server_startup_failed' ||
      event === 'unhandled_express_error' ||
      event === 'backup_encryption_unconfigured' ||
      event === 'daily_backup_failed'
      ? 'critical'
      : 'security';
  }
  if (event === 'better_auth_log' && level !== 'info') {
    return 'security';
  }
  return 'lifecycle';
}

export function logEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta?: Record<string, unknown>,
  options?: LogEventOptions
): void {
  const { level: configuredLevel, explicit } = resolveRequestLogLevelConfig(
    process.env.NODE_ENV === 'production',
    process.env.KSB_REQUEST_LOG_LEVEL
  );

  const channel = resolveTelemetryChannel(level, event, options?.channel);
  const isCriticalOrSecurity = channel === 'security' || channel === 'critical';

  // Ordinary request and lifecycle logs respect KSB_REQUEST_LOG_LEVEL and VITEST suppression;
  // critical/security telemetry remains observable even when KSB_REQUEST_LOG_LEVEL=silent.
  if (!isCriticalOrSecurity) {
    if (configuredLevel === 'silent') return;
    if (configuredLevel === 'error' && level !== 'error') return;
    if (configuredLevel === 'warn' && level === 'info') return;
    if (process.env.VITEST === 'true' && level === 'info' && !explicit) return;
  }

  const safeEvent = redactSecretsInString(event, { maxLength: 160 });
  const redactedMeta = meta
    ? (redactSensitiveValue(meta) as Record<string, unknown>)
    : undefined;
  const entry: Record<string, unknown> = {
    ...(redactedMeta && typeof redactedMeta === 'object' && !Array.isArray(redactedMeta)
      ? redactedMeta
      : {}),
    ts: new Date().toISOString(),
    level,
    channel,
    event: safeEvent,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

function sanitizeIncomingRequestId(raw: string | undefined): string {
  const trimmed = String(raw ?? '').trim();
  if (/^[A-Za-z0-9._-]{8,64}$/.test(trimmed)) {
    return trimmed;
  }
  return crypto.randomUUID();
}

export function requestCorrelationMiddleware(
  req: CorrelatedRequest,
  res: Response,
  next: NextFunction
): void {
  const requestId = sanitizeIncomingRequestId(req.header('x-request-id'));
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - startedAt;
    const status = res.statusCode;
    const level: 'info' | 'warn' | 'error' =
      status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
    if (req.path.startsWith('/api')) {
      logEvent(
        level,
        'http_request',
        {
          requestId,
          method: req.method,
          path: req.path,
          status,
          durationMs,
          ip: req.ip || req.socket?.remoteAddress || 'unknown',
        },
        { channel: 'request' }
      );
    }
  });

  next();
}
