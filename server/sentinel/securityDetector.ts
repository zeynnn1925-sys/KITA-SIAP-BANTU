import type { Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { logEvent } from '../security/logger.ts';
import {
  appendSentinelAuditTrail,
  ensureSentinelSchema,
  generateSentinelId,
  insertSecurityAlert,
} from './sentinelStore.ts';
import {
  detectSecretExposure,
  sanitizeEvidenceObject,
  sanitizeTelemetryString,
} from './sanitizer.ts';
import type {
  SentinelSecurityAlertRecord,
  SentinelSecurityCategory,
  SentinelSeverity,
} from './sentinelTypes.ts';

const SQLI_PROBE_PATTERNS: { name: string; regex: RegExp }[] = [
  {
    name: 'union_select',
    regex: /\bUNION\s+(?:ALL\s+)?SELECT\b/i,
  },
  {
    name: 'tautology_or_eq',
    regex: /(?:'|"|%27|%22)\s*(?:OR|AND)\s+(?:'?\d+'?\s*=\s*'?\d+'?|TRUE)\b/i,
  },
  {
    name: 'stacked_ddl_dml',
    regex: /;\s*(?:DROP|ALTER|TRUNCATE|DELETE\s+FROM|INSERT\s+INTO|UPDATE\s+service_orders|UPDATE\s+audit_events)\b/i,
  },
  {
    name: 'time_blind_probe',
    regex: /\b(?:WAITFOR\s+DELAY|PG_SLEEP|SLEEP\s*\(\s*\d+\s*\)|BENCHMARK\s*\()/i,
  },
  {
    name: 'sqlite_master_probe',
    regex: /\bFROM\s+(?:sqlite_master|sqlite_schema|information_schema\.tables|pg_catalog)\b/i,
  },
];

export interface SqlInjectionScanResult {
  detected: boolean;
  patternName: string | null;
  fieldPath: string | null;
}

function scanValueForSqli(
  value: unknown,
  fieldPath: string,
  depth = 0
): SqlInjectionScanResult {
  if (depth > 4 || value === null || value === undefined) {
    return { detected: false, patternName: null, fieldPath: null };
  }
  if (typeof value === 'string') {
    if (value.length > 4000) {
      return { detected: false, patternName: null, fieldPath: null };
    }
    for (const pat of SQLI_PROBE_PATTERNS) {
      if (pat.regex.test(value)) {
        return { detected: true, patternName: pat.name, fieldPath };
      }
    }
    return { detected: false, patternName: null, fieldPath: null };
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < Math.min(value.length, 30); i++) {
      const hit = scanValueForSqli(value[i], `${fieldPath}[${i}]`, depth + 1);
      if (hit.detected) return hit;
    }
    return { detected: false, patternName: null, fieldPath: null };
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const hit = scanValueForSqli(v, `${fieldPath}.${k}`, depth + 1);
      if (hit.detected) return hit;
    }
  }
  return { detected: false, patternName: null, fieldPath: null };
}

export function detectSqlInjectionInRequest(req: Request): SqlInjectionScanResult {
  const queryHit = scanValueForSqli(req.query, 'query');
  if (queryHit.detected) return queryHit;

  // Never scan raw binary or photo arrays beyond small strings
  if (req.body && typeof req.body === 'object') {
    const bodyHit = scanValueForSqli(req.body, 'body');
    if (bodyHit.detected) return bodyHit;
  }

  return { detected: false, patternName: null, fieldPath: null };
}

export function maskIpForAudit(ip: string | undefined | null): string | null {
  const raw = String(ip ?? '').trim();
  if (!raw) return null;
  if (raw.includes('.')) {
    const parts = raw.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.x`;
    }
  }
  if (raw.includes(':')) {
    const parts = raw.split(':');
    return `${parts.slice(0, 3).join(':')}:****`;
  }
  return sanitizeTelemetryString(raw, 40);
}

export function recordSecurityAlert(params: {
  category: SentinelSecurityCategory;
  severity: SentinelSeverity;
  summary: string;
  actorIp?: string | null;
  actorUsername?: string | null;
  path?: string | null;
  incidentId?: string | null;
  evidence?: Record<string, unknown>;
  blocked?: boolean;
  db?: DatabaseSync;
}): SentinelSecurityAlertRecord {
  const db = ensureSentinelSchema(params.db);
  const nowISO = new Date().toISOString();
  const safeSummary = sanitizeTelemetryString(params.summary, 400);
  const secretCheck = detectSecretExposure(safeSummary);
  const finalSummary = secretCheck.exposed
    ? '[REDACTED SUMMARY DUE TO SECRET PATTERN]'
    : safeSummary;

  const alert: SentinelSecurityAlertRecord = {
    id: generateSentinelId('SEC'),
    incidentId: params.incidentId ?? null,
    createdAt: nowISO,
    category: params.category,
    severity: params.severity,
    actorIp: params.actorIp ? maskIpForAudit(params.actorIp) : null,
    actorUsername: params.actorUsername
      ? sanitizeTelemetryString(params.actorUsername, 60)
      : null,
    path: params.path ? sanitizeTelemetryString(params.path, 160) : null,
    summary: finalSummary,
    evidence: sanitizeEvidenceObject(params.evidence ?? {}),
    blocked: params.blocked !== false,
    acknowledged: false,
  };

  insertSecurityAlert(alert, db);
  appendSentinelAuditTrail({
    actor: alert.actorUsername ?? 'sentinel_detector',
    eventType: `SECURITY_ALERT_${alert.category.toUpperCase()}`,
    targetId: alert.id,
    summary: alert.summary,
    payload: {
      severity: alert.severity,
      category: alert.category,
      path: alert.path,
      blocked: alert.blocked,
      incidentId: alert.incidentId,
    },
    alsoWriteCoreAudit: alert.severity === 'HIGH' || alert.severity === 'CRITICAL',
    db,
  });

  logEvent(
    alert.severity === 'LOW' ? 'info' : 'warn',
    'sentinel_security_alert',
    {
      alertId: alert.id,
      category: alert.category,
      severity: alert.severity,
      path: alert.path,
      blocked: alert.blocked,
      summary: finalSummary,
    },
    { channel: 'security' }
  );

  return alert;
}
