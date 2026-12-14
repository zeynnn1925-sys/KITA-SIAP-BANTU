import crypto from 'node:crypto';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { getDb } from '../db/database.ts';
import { isProtectedLivePreviewPath } from '../db/migrationEngine.ts';
import { sanitizeEvidenceObject, sanitizeTelemetryString } from './sanitizer.ts';
import type {
  SentinelAiDiagnosis,
  SentinelAuditTrailRecord,
  SentinelDeadLetterRecord,
  SentinelIncidentRecord,
  SentinelIncidentStatus,
  SentinelNotificationRecord,
  SentinelRemediationActionRecord,
  SentinelRetryJobRecord,
  SentinelSecurityAlertRecord,
  SentinelSecurityCategory,
  SentinelSeverity,
  SentinelSourceLayer,
} from './sentinelTypes.ts';

function assertDbWritableForSentinel(db: DatabaseSync): boolean {
  const dbList = db.prepare('PRAGMA database_list;').all() as {
    name?: string;
    file?: string;
  }[];
  for (const entry of dbList) {
    if (!entry.file) continue;
    const resolved = path.resolve(entry.file);
    if (isProtectedLivePreviewPath(resolved)) {
      return false;
    }
  }
  return true;
}

const initializedDbs = new WeakSet<DatabaseSync>();

export function ensureSentinelSchema(dbArg?: DatabaseSync): DatabaseSync {
  const db = dbArg ?? getDb();
  if (initializedDbs.has(db)) {
    return db;
  }
  if (!assertDbWritableForSentinel(db)) {
    throw new Error(
      'SENTINEL BLOCKED: Dilarang memodifikasi schema pada database preview aktif di direktori 3000/.'
    );
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS sentinel_policy_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_by TEXT NOT NULL DEFAULT 'system',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sentinel_incidents (
      id TEXT PRIMARY KEY,
      fingerprint TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      closed_at TEXT,
      status TEXT NOT NULL CHECK (
        status IN (
          'OPEN', 'DIAGNOSING', 'AWAITING_APPROVAL', 'REMEDIATING',
          'VERIFIED_RESOLVED', 'ROLLBACK_TRIGGERED', 'ESCALATED', 'CLOSED'
        )
      ),
      severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
      source_layer TEXT NOT NULL,
      affected_module TEXT NOT NULL,
      error_code TEXT,
      error_description TEXT NOT NULL,
      occurrence_count INTEGER NOT NULL DEFAULT 1 CHECK (occurrence_count >= 1),
      last_seen_at TEXT NOT NULL,
      request_id TEXT,
      evidence_json TEXT NOT NULL DEFAULT '{}',
      root_cause TEXT NOT NULL,
      business_impact TEXT NOT NULL,
      ai_diagnosis_json TEXT NOT NULL DEFAULT '{}',
      action_taken TEXT NOT NULL DEFAULT 'Belum ada tindakan',
      verification_result TEXT NOT NULL DEFAULT 'NOT_RUN' CHECK (verification_result IN ('NOT_RUN', 'PASSED', 'FAILED')),
      rollback_status TEXT NOT NULL DEFAULT 'NOT_NEEDED' CHECK (rollback_status IN ('NOT_NEEDED', 'SUCCEEDED', 'FAILED')),
      admin_action_required INTEGER NOT NULL DEFAULT 0 CHECK (admin_action_required IN (0, 1)),
      approved_by TEXT,
      approved_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sentinel_inc_status_sev ON sentinel_incidents(status, severity, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sentinel_inc_fingerprint ON sentinel_incidents(fingerprint, status);
    CREATE INDEX IF NOT EXISTS idx_sentinel_inc_module ON sentinel_incidents(affected_module, created_at DESC);

    CREATE TABLE IF NOT EXISTS sentinel_security_alerts (
      id TEXT PRIMARY KEY,
      incident_id TEXT REFERENCES sentinel_incidents(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
      actor_ip TEXT,
      actor_username TEXT,
      path TEXT,
      summary TEXT NOT NULL,
      evidence_json TEXT NOT NULL DEFAULT '{}',
      blocked INTEGER NOT NULL DEFAULT 1 CHECK (blocked IN (0, 1)),
      acknowledged INTEGER NOT NULL DEFAULT 0 CHECK (acknowledged IN (0, 1))
    );
    CREATE INDEX IF NOT EXISTS idx_sentinel_sec_cat_time ON sentinel_security_alerts(category, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sentinel_sec_ack ON sentinel_security_alerts(acknowledged, created_at DESC);

    CREATE TABLE IF NOT EXISTS sentinel_remediation_actions (
      id TEXT PRIMARY KEY,
      incident_id TEXT NOT NULL REFERENCES sentinel_incidents(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      completed_at TEXT,
      action_key TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
      mode TEXT NOT NULL CHECK (mode IN ('AUTO', 'ADMIN_APPROVED', 'REJECTED', 'BLOCKED_BY_POLICY', 'BLOCKED_KILL_SWITCH')),
      requested_by TEXT NOT NULL,
      approved_by TEXT,
      status TEXT NOT NULL CHECK (status IN ('PENDING_APPROVAL', 'EXECUTING', 'VERIFIED', 'ROLLED_BACK', 'FAILED', 'DENIED')),
      attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number >= 1),
      timeout_ms INTEGER NOT NULL DEFAULT 5000 CHECK (timeout_ms >= 100),
      before_state_json TEXT NOT NULL DEFAULT '{}',
      after_state_json TEXT,
      verification_detail TEXT,
      rollback_detail TEXT,
      error_message TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sentinel_rem_inc ON sentinel_remediation_actions(incident_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sentinel_rem_status ON sentinel_remediation_actions(status, created_at DESC);

    CREATE TABLE IF NOT EXISTS sentinel_notifications (
      id TEXT PRIMARY KEY,
      incident_id TEXT REFERENCES sentinel_incidents(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('in_app', 'email', 'telegram', 'webhook')),
      delivery_status TEXT NOT NULL CHECK (delivery_status IN ('DELIVERED', 'QUEUED', 'SKIPPED_UNAPPROVED', 'FAILED')),
      title TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
      affected_module TEXT NOT NULL,
      operational_impact TEXT NOT NULL,
      ai_action_summary TEXT NOT NULL,
      resolution_status TEXT NOT NULL,
      incident_link TEXT NOT NULL,
      read_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sentinel_notif_time ON sentinel_notifications(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sentinel_notif_unread ON sentinel_notifications(channel, read_at);

    CREATE TABLE IF NOT EXISTS sentinel_retry_queue (
      id TEXT PRIMARY KEY,
      job_type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'dead_letter')),
      attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
      max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts >= 1),
      next_retry_at TEXT NOT NULL,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sentinel_retry_due ON sentinel_retry_queue(status, next_retry_at);

    CREATE TABLE IF NOT EXISTS sentinel_dead_letter_queue (
      id TEXT PRIMARY KEY,
      original_job_id TEXT NOT NULL,
      job_type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      attempts INTEGER NOT NULL,
      final_error TEXT NOT NULL,
      moved_at TEXT NOT NULL,
      requeued_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sentinel_dlq_time ON sentinel_dead_letter_queue(moved_at DESC);

    CREATE TABLE IF NOT EXISTS sentinel_audit_trail (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_at TEXT NOT NULL,
      actor TEXT NOT NULL,
      event_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_sentinel_audit_time ON sentinel_audit_trail(event_at DESC, id DESC);

    CREATE TRIGGER IF NOT EXISTS trg_sentinel_audit_prevent_update
    BEFORE UPDATE ON sentinel_audit_trail
    BEGIN
      SELECT RAISE(ABORT, 'SENTINEL: sentinel_audit_trail bersifat append-only dan tidak dapat diubah.');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_sentinel_audit_prevent_delete
    BEFORE DELETE ON sentinel_audit_trail
    BEGIN
      SELECT RAISE(ABORT, 'SENTINEL: sentinel_audit_trail bersifat append-only dan tidak dapat dihapus.');
    END;
  `);

  initializedDbs.add(db);
  return db;
}

export function generateSentinelId(prefix: 'INC' | 'SEC' | 'REM' | 'NTF' | 'JOB' | 'DLQ'): string {
  const now = new Date();
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${yy}${mm}${dd}-${rand}`;
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getSentinelPolicyValue(key: string, dbArg?: DatabaseSync): string | null {
  const db = ensureSentinelSchema(dbArg);
  const row = db
    .prepare('SELECT value FROM sentinel_policy_state WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setSentinelPolicyValue(
  key: string,
  value: string,
  updatedBy: string,
  dbArg?: DatabaseSync
): void {
  const db = ensureSentinelSchema(dbArg);
  const nowISO = new Date().toISOString();
  db.prepare(
    `INSERT INTO sentinel_policy_state (key, value, updated_by, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`
  ).run(key, value, updatedBy, nowISO);
}

export function appendSentinelAuditTrail(params: {
  actor: string;
  eventType: string;
  targetId: string;
  summary: string;
  payload?: Record<string, unknown>;
  alsoWriteCoreAudit?: boolean;
  db?: DatabaseSync;
}): SentinelAuditTrailRecord {
  const db = ensureSentinelSchema(params.db);
  const nowISO = new Date().toISOString();
  const safeActor = sanitizeTelemetryString(params.actor, 120);
  const safeTargetId = sanitizeTelemetryString(params.targetId, 120);
  const safeSummary = sanitizeTelemetryString(params.summary, 600);
  const safePayload = sanitizeEvidenceObject(params.payload ?? {});
  const payloadJson = JSON.stringify(safePayload);
  const res = db
    .prepare(
      `INSERT INTO sentinel_audit_trail (event_at, actor, event_type, target_id, summary, payload_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(nowISO, safeActor, params.eventType, safeTargetId, safeSummary, payloadJson);

  if (params.alsoWriteCoreAudit) {
    try {
      db.prepare(
        `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
         VALUES (?, 'system', ?, ?, ?, ?, ?)`
      ).run(
        nowISO,
        safeTargetId,
        params.eventType,
        safeActor,
        safeSummary,
        payloadJson
      );
    } catch {
      // ignore if core audit_events unavailable in minimal unit test DB
    }
  }

  return {
    id: Number(res.lastInsertRowid),
    eventAt: nowISO,
    actor: safeActor,
    eventType: params.eventType,
    targetId: safeTargetId,
    summary: safeSummary,
    payload: safePayload,
  };
}

function mapIncidentRow(row: Record<string, unknown>): SentinelIncidentRecord {
  return {
    id: String(row.id),
    fingerprint: String(row.fingerprint),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    closedAt: row.closed_at ? String(row.closed_at) : null,
    status: String(row.status) as SentinelIncidentStatus,
    severity: String(row.severity) as SentinelSeverity,
    sourceLayer: String(row.source_layer) as SentinelSourceLayer,
    affectedModule: String(row.affected_module),
    errorCode: row.error_code ? String(row.error_code) : null,
    errorDescription: String(row.error_description),
    occurrenceCount: Number(row.occurrence_count ?? 1),
    lastSeenAt: String(row.last_seen_at),
    requestId: row.request_id ? String(row.request_id) : null,
    evidence: safeParseJson<Record<string, unknown>>(String(row.evidence_json ?? '{}'), {}),
    rootCause: String(row.root_cause),
    businessImpact: String(row.business_impact),
    aiDiagnosis: safeParseJson<SentinelAiDiagnosis>(String(row.ai_diagnosis_json ?? '{}'), {
      engine: 'forensic-rules',
      aiStatus: 'RULE_BASED_ONLY',
      rootCause: String(row.root_cause),
      confidence: 'LOW',
      severityRecommendation: String(row.severity) as SentinelSeverity,
      businessImpact: String(row.business_impact),
      canAutoRemediate: false,
      recommendedAction: 'none',
      reasoningSummary: 'Tidak ada catatan diagnosis AI tersimpan.',
      evidenceCitations: [],
      promptInjectionDetected: false,
    }),
    actionTaken: String(row.action_taken),
    verificationResult: String(row.verification_result) as SentinelIncidentRecord['verificationResult'],
    rollbackStatus: String(row.rollback_status) as SentinelIncidentRecord['rollbackStatus'],
    adminActionRequired: Number(row.admin_action_required) === 1,
    approvedBy: row.approved_by ? String(row.approved_by) : null,
    approvedAt: row.approved_at ? String(row.approved_at) : null,
  };
}

export function getIncidentById(id: string, dbArg?: DatabaseSync): SentinelIncidentRecord | null {
  const db = ensureSentinelSchema(dbArg);
  const row = db
    .prepare('SELECT * FROM sentinel_incidents WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapIncidentRow(row) : null;
}

export function findRecentOpenIncidentByFingerprint(
  fingerprint: string,
  dbArg?: DatabaseSync
): SentinelIncidentRecord | null {
  const db = ensureSentinelSchema(dbArg);
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const row = db
    .prepare(
      `SELECT * FROM sentinel_incidents
       WHERE fingerprint = ?
         AND status IN ('OPEN', 'DIAGNOSING', 'AWAITING_APPROVAL', 'ESCALATED')
         AND last_seen_at >= ?
       ORDER BY created_at DESC
       LIMIT 1`
    )
    .get(fingerprint, cutoff) as Record<string, unknown> | undefined;
  return row ? mapIncidentRow(row) : null;
}

export function insertIncident(record: SentinelIncidentRecord, dbArg?: DatabaseSync): SentinelIncidentRecord {
  const db = ensureSentinelSchema(dbArg);
  const sanitizedRecord: SentinelIncidentRecord = {
    ...record,
    affectedModule: sanitizeTelemetryString(record.affectedModule, 120),
    errorCode: record.errorCode ? sanitizeTelemetryString(record.errorCode, 80) : null,
    errorDescription: sanitizeTelemetryString(record.errorDescription, 1200),
    evidence: sanitizeEvidenceObject(record.evidence ?? {}),
    rootCause: sanitizeTelemetryString(record.rootCause, 800),
    businessImpact: sanitizeTelemetryString(record.businessImpact, 600),
    aiDiagnosis: sanitizeEvidenceObject(record.aiDiagnosis) as unknown as SentinelAiDiagnosis,
    actionTaken: sanitizeTelemetryString(record.actionTaken, 800),
  };
  db.prepare(
    `INSERT INTO sentinel_incidents (
      id, fingerprint, created_at, updated_at, closed_at, status, severity,
      source_layer, affected_module, error_code, error_description,
      occurrence_count, last_seen_at, request_id, evidence_json,
      root_cause, business_impact, ai_diagnosis_json, action_taken,
      verification_result, rollback_status, admin_action_required, approved_by, approved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sanitizedRecord.id,
    sanitizedRecord.fingerprint,
    sanitizedRecord.createdAt,
    sanitizedRecord.updatedAt,
    sanitizedRecord.closedAt,
    sanitizedRecord.status,
    sanitizedRecord.severity,
    sanitizedRecord.sourceLayer,
    sanitizedRecord.affectedModule,
    sanitizedRecord.errorCode,
    sanitizedRecord.errorDescription,
    sanitizedRecord.occurrenceCount,
    sanitizedRecord.lastSeenAt,
    sanitizedRecord.requestId,
    JSON.stringify(sanitizedRecord.evidence),
    sanitizedRecord.rootCause,
    sanitizedRecord.businessImpact,
    JSON.stringify(sanitizedRecord.aiDiagnosis),
    sanitizedRecord.actionTaken,
    sanitizedRecord.verificationResult,
    sanitizedRecord.rollbackStatus,
    sanitizedRecord.adminActionRequired ? 1 : 0,
    sanitizedRecord.approvedBy,
    sanitizedRecord.approvedAt
  );
  return sanitizedRecord;
}

export function updateIncidentFields(
  id: string,
  patch: Partial<{
    status: SentinelIncidentStatus;
    severity: SentinelSeverity;
    closedAt: string | null;
    occurrenceCount: number;
    lastSeenAt: string;
    evidence: Record<string, unknown>;
    rootCause: string;
    businessImpact: string;
    aiDiagnosis: SentinelAiDiagnosis;
    actionTaken: string;
    verificationResult: SentinelIncidentRecord['verificationResult'];
    rollbackStatus: SentinelIncidentRecord['rollbackStatus'];
    adminActionRequired: boolean;
    approvedBy: string | null;
    approvedAt: string | null;
  }>,
  dbArg?: DatabaseSync
): SentinelIncidentRecord | null {
  const db = ensureSentinelSchema(dbArg);
  const current = getIncidentById(id, db);
  if (!current) return null;

  const updatedAt = new Date().toISOString();
  const safePatch = { ...patch };
  if (safePatch.evidence !== undefined) {
    safePatch.evidence = sanitizeEvidenceObject(safePatch.evidence);
  }
  if (safePatch.rootCause !== undefined) {
    safePatch.rootCause = sanitizeTelemetryString(safePatch.rootCause, 800);
  }
  if (safePatch.businessImpact !== undefined) {
    safePatch.businessImpact = sanitizeTelemetryString(safePatch.businessImpact, 600);
  }
  if (safePatch.actionTaken !== undefined) {
    safePatch.actionTaken = sanitizeTelemetryString(safePatch.actionTaken, 800);
  }
  if (safePatch.aiDiagnosis !== undefined) {
    safePatch.aiDiagnosis = sanitizeEvidenceObject(safePatch.aiDiagnosis) as unknown as SentinelAiDiagnosis;
  }

  const next: SentinelIncidentRecord = {
    ...current,
    ...safePatch,
    updatedAt,
  };

  db.prepare(
    `UPDATE sentinel_incidents SET
      updated_at = ?,
      closed_at = ?,
      status = ?,
      severity = ?,
      occurrence_count = ?,
      last_seen_at = ?,
      evidence_json = ?,
      root_cause = ?,
      business_impact = ?,
      ai_diagnosis_json = ?,
      action_taken = ?,
      verification_result = ?,
      rollback_status = ?,
      admin_action_required = ?,
      approved_by = ?,
      approved_at = ?
     WHERE id = ?`
  ).run(
    next.updatedAt,
    next.closedAt,
    next.status,
    next.severity,
    next.occurrenceCount,
    next.lastSeenAt,
    JSON.stringify(next.evidence),
    next.rootCause,
    next.businessImpact,
    JSON.stringify(next.aiDiagnosis),
    next.actionTaken,
    next.verificationResult,
    next.rollbackStatus,
    next.adminActionRequired ? 1 : 0,
    next.approvedBy,
    next.approvedAt,
    id
  );
  return next;
}

export function listIncidents(limit = 100, dbArg?: DatabaseSync): SentinelIncidentRecord[] {
  const db = ensureSentinelSchema(dbArg);
  const rows = db
    .prepare('SELECT * FROM sentinel_incidents ORDER BY updated_at DESC, created_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map(mapIncidentRow);
}

export function insertSecurityAlert(
  alert: SentinelSecurityAlertRecord,
  dbArg?: DatabaseSync
): SentinelSecurityAlertRecord {
  const db = ensureSentinelSchema(dbArg);
  const sanitizedAlert: SentinelSecurityAlertRecord = {
    ...alert,
    actorUsername: alert.actorUsername ? sanitizeTelemetryString(alert.actorUsername, 60) : null,
    path: alert.path ? sanitizeTelemetryString(alert.path, 160) : null,
    summary: sanitizeTelemetryString(alert.summary, 400),
    evidence: sanitizeEvidenceObject(alert.evidence ?? {}),
  };
  db.prepare(
    `INSERT INTO sentinel_security_alerts (
      id, incident_id, created_at, category, severity, actor_ip, actor_username,
      path, summary, evidence_json, blocked, acknowledged
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sanitizedAlert.id,
    sanitizedAlert.incidentId,
    sanitizedAlert.createdAt,
    sanitizedAlert.category,
    sanitizedAlert.severity,
    sanitizedAlert.actorIp,
    sanitizedAlert.actorUsername,
    sanitizedAlert.path,
    sanitizedAlert.summary,
    JSON.stringify(sanitizedAlert.evidence),
    sanitizedAlert.blocked ? 1 : 0,
    sanitizedAlert.acknowledged ? 1 : 0
  );
  return sanitizedAlert;
}

export function listSecurityAlerts(
  limit = 100,
  dbArg?: DatabaseSync
): SentinelSecurityAlertRecord[] {
  const db = ensureSentinelSchema(dbArg);
  const rows = db
    .prepare('SELECT * FROM sentinel_security_alerts ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    incidentId: r.incident_id ? String(r.incident_id) : null,
    createdAt: String(r.created_at),
    category: String(r.category) as SentinelSecurityCategory,
    severity: String(r.severity) as SentinelSeverity,
    actorIp: r.actor_ip ? String(r.actor_ip) : null,
    actorUsername: r.actor_username ? String(r.actor_username) : null,
    path: r.path ? String(r.path) : null,
    summary: String(r.summary),
    evidence: safeParseJson<Record<string, unknown>>(String(r.evidence_json ?? '{}'), {}),
    blocked: Number(r.blocked) === 1,
    acknowledged: Number(r.acknowledged) === 1,
  }));
}

export function acknowledgeSecurityAlert(
  alertId: string,
  actor: string,
  dbArg?: DatabaseSync
): boolean {
  const db = ensureSentinelSchema(dbArg);
  const res = db
    .prepare('UPDATE sentinel_security_alerts SET acknowledged = 1 WHERE id = ?')
    .run(alertId);
  if (Number(res.changes ?? 0) > 0) {
    appendSentinelAuditTrail({
      actor,
      eventType: 'SECURITY_ALERT_ACKNOWLEDGED',
      targetId: alertId,
      summary: `Admin ${actor} menandai peringatan keamanan ${alertId} telah ditinjau.`,
      db,
    });
    return true;
  }
  return false;
}

export function insertRemediationAction(
  action: SentinelRemediationActionRecord,
  dbArg?: DatabaseSync
): SentinelRemediationActionRecord {
  const db = ensureSentinelSchema(dbArg);
  const sanitizedAction: SentinelRemediationActionRecord = {
    ...action,
    beforeState: sanitizeEvidenceObject(action.beforeState ?? {}),
    afterState: action.afterState ? sanitizeEvidenceObject(action.afterState) : null,
    verificationDetail: action.verificationDetail
      ? sanitizeTelemetryString(action.verificationDetail, 500)
      : null,
    rollbackDetail: action.rollbackDetail
      ? sanitizeTelemetryString(action.rollbackDetail, 500)
      : null,
    errorMessage: action.errorMessage ? sanitizeTelemetryString(action.errorMessage, 500) : null,
  };
  db.prepare(
    `INSERT INTO sentinel_remediation_actions (
      id, incident_id, created_at, completed_at, action_key, severity, mode,
      requested_by, approved_by, status, attempt_number, timeout_ms,
      before_state_json, after_state_json, verification_detail, rollback_detail, error_message
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sanitizedAction.id,
    sanitizedAction.incidentId,
    sanitizedAction.createdAt,
    sanitizedAction.completedAt,
    sanitizedAction.actionKey,
    sanitizedAction.severity,
    sanitizedAction.mode,
    sanitizedAction.requestedBy,
    sanitizedAction.approvedBy,
    sanitizedAction.status,
    sanitizedAction.attemptNumber,
    sanitizedAction.timeoutMs,
    JSON.stringify(sanitizedAction.beforeState),
    sanitizedAction.afterState ? JSON.stringify(sanitizedAction.afterState) : null,
    sanitizedAction.verificationDetail,
    sanitizedAction.rollbackDetail,
    sanitizedAction.errorMessage
  );
  return sanitizedAction;
}

export function updateRemediationAction(
  id: string,
  patch: Partial<{
    completedAt: string | null;
    mode: SentinelRemediationActionRecord['mode'];
    approvedBy: string | null;
    status: SentinelRemediationActionRecord['status'];
    afterState: Record<string, unknown> | null;
    verificationDetail: string | null;
    rollbackDetail: string | null;
    errorMessage: string | null;
  }>,
  dbArg?: DatabaseSync
): SentinelRemediationActionRecord | null {
  const db = ensureSentinelSchema(dbArg);
  const existing = getRemediationById(id, db);
  if (!existing) return null;
  const safePatch = { ...patch };
  if (safePatch.afterState !== undefined) {
    safePatch.afterState = safePatch.afterState
      ? sanitizeEvidenceObject(safePatch.afterState)
      : null;
  }
  if (safePatch.verificationDetail !== undefined) {
    safePatch.verificationDetail = safePatch.verificationDetail
      ? sanitizeTelemetryString(safePatch.verificationDetail, 500)
      : null;
  }
  if (safePatch.rollbackDetail !== undefined) {
    safePatch.rollbackDetail = safePatch.rollbackDetail
      ? sanitizeTelemetryString(safePatch.rollbackDetail, 500)
      : null;
  }
  if (safePatch.errorMessage !== undefined) {
    safePatch.errorMessage = safePatch.errorMessage
      ? sanitizeTelemetryString(safePatch.errorMessage, 500)
      : null;
  }
  const next: SentinelRemediationActionRecord = { ...existing, ...safePatch };
  db.prepare(
    `UPDATE sentinel_remediation_actions SET
      completed_at = ?,
      mode = ?,
      approved_by = ?,
      status = ?,
      after_state_json = ?,
      verification_detail = ?,
      rollback_detail = ?,
      error_message = ?
     WHERE id = ?`
  ).run(
    next.completedAt,
    next.mode,
    next.approvedBy,
    next.status,
    next.afterState ? JSON.stringify(next.afterState) : null,
    next.verificationDetail,
    next.rollbackDetail,
    next.errorMessage,
    id
  );
  return next;
}

function mapRemediationRow(row: Record<string, unknown>): SentinelRemediationActionRecord {
  return {
    id: String(row.id),
    incidentId: String(row.incident_id),
    createdAt: String(row.created_at),
    completedAt: row.completed_at ? String(row.completed_at) : null,
    actionKey: String(row.action_key),
    severity: String(row.severity) as SentinelSeverity,
    mode: String(row.mode) as SentinelRemediationActionRecord['mode'],
    requestedBy: String(row.requested_by),
    approvedBy: row.approved_by ? String(row.approved_by) : null,
    status: String(row.status) as SentinelRemediationActionRecord['status'],
    attemptNumber: Number(row.attempt_number ?? 1),
    timeoutMs: Number(row.timeout_ms ?? 5000),
    beforeState: safeParseJson<Record<string, unknown>>(String(row.before_state_json ?? '{}'), {}),
    afterState: row.after_state_json
      ? safeParseJson<Record<string, unknown>>(String(row.after_state_json), {})
      : null,
    verificationDetail: row.verification_detail ? String(row.verification_detail) : null,
    rollbackDetail: row.rollback_detail ? String(row.rollback_detail) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
  };
}

export function getRemediationById(
  id: string,
  dbArg?: DatabaseSync
): SentinelRemediationActionRecord | null {
  const db = ensureSentinelSchema(dbArg);
  const row = db
    .prepare('SELECT * FROM sentinel_remediation_actions WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapRemediationRow(row) : null;
}

export function listRemediations(
  limit = 100,
  dbArg?: DatabaseSync
): SentinelRemediationActionRecord[] {
  const db = ensureSentinelSchema(dbArg);
  const rows = db
    .prepare('SELECT * FROM sentinel_remediation_actions ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map(mapRemediationRow);
}

export function insertNotification(
  notif: SentinelNotificationRecord,
  dbArg?: DatabaseSync
): SentinelNotificationRecord {
  const db = ensureSentinelSchema(dbArg);
  const sanitizedNotif: SentinelNotificationRecord = {
    ...notif,
    title: sanitizeTelemetryString(notif.title, 220),
    affectedModule: sanitizeTelemetryString(notif.affectedModule, 120),
    operationalImpact: sanitizeTelemetryString(notif.operationalImpact, 360),
    aiActionSummary: sanitizeTelemetryString(notif.aiActionSummary, 360),
    incidentLink: sanitizeTelemetryString(notif.incidentLink, 240),
  };
  db.prepare(
    `INSERT INTO sentinel_notifications (
      id, incident_id, created_at, channel, delivery_status, title, severity,
      affected_module, operational_impact, ai_action_summary, resolution_status, incident_link, read_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sanitizedNotif.id,
    sanitizedNotif.incidentId,
    sanitizedNotif.createdAt,
    sanitizedNotif.channel,
    sanitizedNotif.deliveryStatus,
    sanitizedNotif.title,
    sanitizedNotif.severity,
    sanitizedNotif.affectedModule,
    sanitizedNotif.operationalImpact,
    sanitizedNotif.aiActionSummary,
    sanitizedNotif.resolutionStatus,
    sanitizedNotif.incidentLink,
    sanitizedNotif.readAt
  );
  return sanitizedNotif;
}

export function listNotifications(
  limit = 100,
  dbArg?: DatabaseSync
): SentinelNotificationRecord[] {
  const db = ensureSentinelSchema(dbArg);
  const rows = db
    .prepare('SELECT * FROM sentinel_notifications ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    incidentId: r.incident_id ? String(r.incident_id) : null,
    createdAt: String(r.created_at),
    channel: String(r.channel) as SentinelNotificationRecord['channel'],
    deliveryStatus: String(r.delivery_status) as SentinelNotificationRecord['deliveryStatus'],
    title: String(r.title),
    severity: String(r.severity) as SentinelSeverity,
    affectedModule: String(r.affected_module),
    operationalImpact: String(r.operational_impact),
    aiActionSummary: String(r.ai_action_summary),
    resolutionStatus: String(r.resolution_status),
    incidentLink: String(r.incident_link),
    readAt: r.read_at ? String(r.read_at) : null,
  }));
}

export function markNotificationRead(id: string, dbArg?: DatabaseSync): boolean {
  const db = ensureSentinelSchema(dbArg);
  const res = db
    .prepare('UPDATE sentinel_notifications SET read_at = ? WHERE id = ? AND read_at IS NULL')
    .run(new Date().toISOString(), id);
  return Number(res.changes ?? 0) > 0;
}

export function listRetryJobs(limit = 50, dbArg?: DatabaseSync): SentinelRetryJobRecord[] {
  const db = ensureSentinelSchema(dbArg);
  const rows = db
    .prepare('SELECT * FROM sentinel_retry_queue ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    jobType: String(r.job_type),
    payload: safeParseJson<Record<string, unknown>>(String(r.payload_json ?? '{}'), {}),
    status: String(r.status) as SentinelRetryJobRecord['status'],
    attempts: Number(r.attempts ?? 0),
    maxAttempts: Number(r.max_attempts ?? 3),
    nextRetryAt: String(r.next_retry_at),
    lastError: r.last_error ? String(r.last_error) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function listDeadLetterJobs(limit = 50, dbArg?: DatabaseSync): SentinelDeadLetterRecord[] {
  const db = ensureSentinelSchema(dbArg);
  const rows = db
    .prepare('SELECT * FROM sentinel_dead_letter_queue ORDER BY moved_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    originalJobId: String(r.original_job_id),
    jobType: String(r.job_type),
    payload: safeParseJson<Record<string, unknown>>(String(r.payload_json ?? '{}'), {}),
    attempts: Number(r.attempts ?? 0),
    finalError: String(r.final_error),
    movedAt: String(r.moved_at),
    requeuedAt: r.requeued_at ? String(r.requeued_at) : null,
  }));
}

export function listSentinelAuditTrail(
  limit = 100,
  dbArg?: DatabaseSync
): SentinelAuditTrailRecord[] {
  const db = ensureSentinelSchema(dbArg);
  const rows = db
    .prepare('SELECT * FROM sentinel_audit_trail ORDER BY id DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    eventAt: String(r.event_at),
    actor: String(r.actor),
    eventType: String(r.event_type),
    targetId: String(r.target_id),
    summary: String(r.summary),
    payload: safeParseJson<Record<string, unknown>>(String(r.payload_json ?? '{}'), {}),
  }));
}
