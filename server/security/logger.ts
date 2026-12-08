import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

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

const SENSITIVE_KEY_PATTERN =
  /(passcode|password|token|secret|authorization|cookie|private_key|service_account|credential)/i;

export function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.length > 500) {
      return `${value.slice(0, 180)}…[len:${value.length}]`;
    }
    return value;
  }
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redactSensitive(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactSensitive(v, depth + 1);
    }
  }
  return out;
}

export function logEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta?: Record<string, unknown>
): void {
  const configuredLevel = String(process.env.KSB_REQUEST_LOG_LEVEL ?? '').trim().toLowerCase();
  if (configuredLevel === 'silent') return;
  if (configuredLevel === 'error' && level !== 'error') return;
  if (configuredLevel === 'warn' && level === 'info') return;
  if (process.env.VITEST === 'true' && level === 'info' && !configuredLevel) return;

  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ? (redactSensitive(meta) as Record<string, unknown>) : {}),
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
      logEvent(level, 'http_request', {
        requestId,
        method: req.method,
        path: req.path,
        status,
        durationMs,
        ip: req.ip || req.socket?.remoteAddress || 'unknown',
      });
    }
  });

  next();
}
