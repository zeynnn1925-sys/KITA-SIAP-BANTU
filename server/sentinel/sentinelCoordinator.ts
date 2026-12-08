import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getDb } from '../db/database.ts';
import { isProtectedLivePreviewPath } from '../db/migrationEngine.ts';
import { diagnoseIncidentWithSentinel, getAiBudgetStatus } from './aiDiagnosisEngine.ts';
import { dispatchIncidentNotification } from './notificationService.ts';
import {
  isKillSwitchActive,
  isKillSwitchEnvForced,
  isSafeFallbackModeActive,
  isStrictLockdownActive,
} from './policyEngine.ts';
import {
  circuitBreakers,
  enqueueRetryJob,
  sentinelMetrics,
} from './reliability.ts';
import { runRemediationPipeline } from './remediationExecutor.ts';
import {
  inspectAndNeutralizePromptInjection,
  sanitizeEvidenceObject,
  sanitizeTelemetryString,
} from './sanitizer.ts';
import {
  appendSentinelAuditTrail,
  ensureSentinelSchema,
  findRecentOpenIncidentByFingerprint,
  generateSentinelId,
  getIncidentById,
  listDeadLetterJobs,
  listIncidents,
  listNotifications,
  listRemediations,
  listRetryJobs,
  listSecurityAlerts,
  listSentinelAuditTrail,
  updateIncidentFields,
} from './sentinelStore.ts';
import type {
  SentinelDashboardSnapshot,
  SentinelIncidentRecord,
  SentinelNotificationRecord,
  SentinelRemediationActionRecord,
  SentinelSeverity,
  SentinelSourceLayer,
} from './sentinelTypes.ts';

let fallbackMemorySentinelDb: DatabaseSync | null = null;

/**
 * Resolves the writable SQLite instance for KSB Sentinel tables.
 * Guarantees `/app/applet/3000/` live preview DB is NEVER written to.
 */
export function resolveSentinelDb(explicitDb?: DatabaseSync): DatabaseSync {
  if (explicitDb) {
    return ensureSentinelSchema(explicitDb);
  }
  const primary = getDb();
  const dbList = primary.prepare('PRAGMA database_list;').all() as { file?: string }[];
  const touchesProtected = dbList.some(
    (entry) => Boolean(entry.file) && isProtectedLivePreviewPath(path.resolve(String(entry.file)))
  );
  if (!touchesProtected) {
    return ensureSentinelSchema(primary);
  }

  if (!fallbackMemorySentinelDb) {
    fallbackMemorySentinelDb = new DatabaseSync(':memory:');
    ensureSentinelSchema(fallbackMemorySentinelDb);
  }
  return fallbackMemorySentinelDb;
}

const SEVERITY_RANK: Record<SentinelSeverity, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

function maxSeverity(a: SentinelSeverity, b: SentinelSeverity): SentinelSeverity {
  return SEVERITY_RANK[a] >= SEVERITY_RANK[b] ? a : b;
}

export interface ReportIncidentInput {
  sourceLayer: SentinelSourceLayer;
  affectedModule: string;
  errorCode?: string | null;
  errorMessage: string;
  stackSummary?: string | null;
  evidence?: Record<string, unknown>;
  requestedSeverity?: SentinelSeverity;
  requestId?: string | null;
  autoRemediate?: boolean;
  useGemini?: boolean;
  externalChannels?: Array<'email' | 'telegram' | 'webhook'>;
  onBroadcastSse?: (event: string, payload: unknown) => void;
  db?: DatabaseSync;
}

export async function reportAndHandleIncident(params: ReportIncidentInput): Promise<{
  incident: SentinelIncidentRecord;
  deduplicated: boolean;
  remediation: SentinelRemediationActionRecord | null;
  notifications: SentinelNotificationRecord[];
}> {
  const db = resolveSentinelDb(params.db);
  const sanitizedMessage = inspectAndNeutralizePromptInjection(
    sanitizeTelemetryString(params.errorMessage, 500)
  ).sanitizedText;
  const sanitizedModule = sanitizeTelemetryString(params.affectedModule, 100);
  const sanitizedCode = params.errorCode ? sanitizeTelemetryString(params.errorCode, 60) : null;
  const sanitizedEvidence = sanitizeEvidenceObject(params.evidence ?? {});

  const fingerprintRaw = `${params.sourceLayer}:${sanitizedModule}:${sanitizedCode ?? ''}:${sanitizedMessage.slice(0, 100)}`;
  const fingerprint = crypto.createHash('sha256').update(fingerprintRaw, 'utf8').digest('hex').slice(0, 16);

  const existing = findRecentOpenIncidentByFingerprint(fingerprint, db);
  if (existing) {
    const nowISO = new Date().toISOString();
    const updated =
      updateIncidentFields(
        existing.id,
        {
          occurrenceCount: existing.occurrenceCount + 1,
          lastSeenAt: nowISO,
          evidence: {
            ...existing.evidence,
            ...sanitizedEvidence,
            latestOccurrenceAt: nowISO,
          },
        },
        db
      ) ?? existing;

    appendSentinelAuditTrail({
      actor: 'sentinel_coordinator',
      eventType: 'SENTINEL_INCIDENT_DEDUPLICATED',
      targetId: updated.id,
      summary: `Kejadian berulang #${updated.occurrenceCount} pada ${updated.affectedModule}.`,
      payload: { fingerprint, occurrenceCount: updated.occurrenceCount },
      db,
    });

    params.onBroadcastSse?.('sentinel_incident', updated);
    return { incident: updated, deduplicated: true, remediation: null, notifications: [] };
  }

  const incidentId = generateSentinelId('INC');
  const nowISO = new Date().toISOString();

  const diagnosis = await diagnoseIncidentWithSentinel({
    incidentId,
    sourceLayer: params.sourceLayer,
    affectedModule: sanitizedModule,
    errorCode: sanitizedCode,
    errorMessage: params.errorMessage,
    stackSummary: params.stackSummary,
    evidence: sanitizedEvidence,
    requestedSeverity: params.requestedSeverity,
    useGemini: params.useGemini ?? true,
    db,
  });

  let severity = maxSeverity(
    params.requestedSeverity ?? 'LOW',
    diagnosis.severityRecommendation
  );
  if (diagnosis.promptInjectionDetected && SEVERITY_RANK[severity] < SEVERITY_RANK.HIGH) {
    severity = 'HIGH';
  }

  const requiresHumanAttention =
    severity === 'HIGH' ||
    severity === 'CRITICAL' ||
    diagnosis.confidence === 'INSUFFICIENT_EVIDENCE' ||
    diagnosis.promptInjectionDetected;

  const initialRecord: SentinelIncidentRecord = {
    id: incidentId,
    fingerprint,
    createdAt: nowISO,
    updatedAt: nowISO,
    closedAt: null,
    status: 'DIAGNOSING',
    severity,
    sourceLayer: params.sourceLayer,
    affectedModule: sanitizedModule,
    errorCode: sanitizedCode,
    errorDescription: sanitizedMessage,
    occurrenceCount: 1,
    lastSeenAt: nowISO,
    requestId: params.requestId ?? null,
    evidence: sanitizedEvidence,
    rootCause: diagnosis.rootCause,
    businessImpact: diagnosis.businessImpact,
    aiDiagnosis: diagnosis,
    actionTaken: 'Diagnosis selesai; mengevaluasi kebijakan remediasi...',
    verificationResult: 'NOT_RUN',
    rollbackStatus: 'NOT_NEEDED',
    adminActionRequired: requiresHumanAttention,
    approvedBy: null,
    approvedAt: null,
  };

  // Persist initial incident record before running policy/remediation
  const inserted = db.prepare(
    `INSERT INTO sentinel_incidents (
      id, fingerprint, created_at, updated_at, closed_at, status, severity,
      source_layer, affected_module, error_code, error_description,
      occurrence_count, last_seen_at, request_id, evidence_json,
      root_cause, business_impact, ai_diagnosis_json, action_taken,
      verification_result, rollback_status, admin_action_required, approved_by, approved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  inserted.run(
    initialRecord.id,
    initialRecord.fingerprint,
    initialRecord.createdAt,
    initialRecord.updatedAt,
    initialRecord.closedAt,
    initialRecord.status,
    initialRecord.severity,
    initialRecord.sourceLayer,
    initialRecord.affectedModule,
    initialRecord.errorCode,
    initialRecord.errorDescription,
    initialRecord.occurrenceCount,
    initialRecord.lastSeenAt,
    initialRecord.requestId,
    JSON.stringify(initialRecord.evidence),
    initialRecord.rootCause,
    initialRecord.businessImpact,
    JSON.stringify(initialRecord.aiDiagnosis),
    initialRecord.actionTaken,
    initialRecord.verificationResult,
    initialRecord.rollbackStatus,
    initialRecord.adminActionRequired ? 1 : 0,
    initialRecord.approvedBy,
    initialRecord.approvedAt
  );

  if (diagnosis.promptInjectionDetected) {
    try {
      db.prepare(
        `UPDATE sentinel_security_alerts
         SET incident_id = ?
         WHERE incident_id IS NULL AND category = 'ai_prompt_injection' AND path = ?`
      ).run(incidentId, sanitizedModule);
    } catch {
      // non-fatal
    }
  }

  appendSentinelAuditTrail({
    actor: 'sentinel_coordinator',
    eventType: 'SENTINEL_INCIDENT_CREATED',
    targetId: incidentId,
    summary: `Insiden baru [${severity}] pada ${sanitizedModule}: ${sanitizedMessage.slice(0, 140)}`,
    payload: {
      sourceLayer: params.sourceLayer,
      errorCode: sanitizedCode,
      confidence: diagnosis.confidence,
      recommendedAction: diagnosis.recommendedAction,
      requestId: params.requestId ?? null,
    },
    alsoWriteCoreAudit: severity === 'HIGH' || severity === 'CRITICAL',
    db,
  });

  if (params.sourceLayer === 'google_sheets') {
    circuitBreakers.recordFailure('google_sheets_sync', sanitizedMessage);
    enqueueRetryJob({
      jobType: 'sheets_sync_retry',
      payload: { incidentId, affectedModule: sanitizedModule },
      maxAttempts: 3,
      delayMs: 5000,
      db,
    });
  } else if (params.sourceLayer === 'sqlite_db' || params.sourceLayer === 'postgres_db') {
    circuitBreakers.recordFailure('database_primary', sanitizedMessage);
  }

  let remediation: SentinelRemediationActionRecord | null = null;
  if (params.autoRemediate !== false && diagnosis.recommendedAction !== 'none') {
    remediation = await runRemediationPipeline({
      incidentId,
      actionKey: diagnosis.recommendedAction,
      severity,
      confidence: diagnosis.confidence,
      requestedBy: 'ai_sentinel',
      db,
    });
  } else {
    updateIncidentFields(
      incidentId,
      {
        status: requiresHumanAttention ? 'ESCALATED' : 'OPEN',
        actionTaken:
          diagnosis.confidence === 'INSUFFICIENT_EVIDENCE'
            ? 'Bukti tidak mencukupi — ditahan untuk tinjauan admin.'
            : requiresHumanAttention
              ? 'Insiden dieskalasikan ke administrator tanpa mutasi otomatis.'
              : 'Dicatat untuk observasi.',
        adminActionRequired: requiresHumanAttention,
      },
      db
    );
  }

  const finalIncident = getIncidentById(incidentId, db) ?? initialRecord;

  const shouldNotify =
    severity !== 'LOW' ||
    finalIncident.adminActionRequired ||
    remediation !== null ||
    finalIncident.status === 'ROLLBACK_TRIGGERED' ||
    finalIncident.status === 'ESCALATED';

  let notifications: SentinelNotificationRecord[] = [];
  if (shouldNotify) {
    const channels: Array<'in_app' | 'email' | 'telegram' | 'webhook'> = ['in_app'];
    if (params.externalChannels && params.externalChannels.length > 0) {
      for (const ch of params.externalChannels) {
        if (!channels.includes(ch)) channels.push(ch);
      }
    } else if (severity === 'CRITICAL') {
      channels.push('telegram', 'email');
    }

    notifications = await dispatchIncidentNotification({
      incident: finalIncident,
      remediation,
      channels,
      actor: 'sentinel_coordinator',
      db,
      onBroadcastSse: params.onBroadcastSse,
    });
  }

  params.onBroadcastSse?.('sentinel_incident', finalIncident);
  return {
    incident: finalIncident,
    deduplicated: false,
    remediation,
    notifications,
  };
}

export function closeIncidentByAdmin(params: {
  incidentId: string;
  adminUsername: string;
  note?: string;
  db?: DatabaseSync;
  onBroadcastSse?: (event: string, payload: unknown) => void;
}): SentinelIncidentRecord {
  const db = resolveSentinelDb(params.db);
  const existing = getIncidentById(params.incidentId, db);
  if (!existing) {
    throw new Error(`Insiden ${params.incidentId} tidak ditemukan.`);
  }
  const nowISO = new Date().toISOString();
  const updated = updateIncidentFields(
    existing.id,
    {
      status: 'CLOSED',
      closedAt: nowISO,
      adminActionRequired: false,
      actionTaken: params.note
        ? `${existing.actionTaken} | Ditutup oleh ${params.adminUsername}: ${sanitizeTelemetryString(params.note, 180)}`
        : `${existing.actionTaken} | Ditutup oleh ${params.adminUsername}.`,
    },
    db
  )!;

  appendSentinelAuditTrail({
    actor: params.adminUsername,
    eventType: 'SENTINEL_INCIDENT_CLOSED',
    targetId: existing.id,
    summary: `Admin ${params.adminUsername} menutup insiden ${existing.id}.`,
    payload: { note: params.note ?? '' },
    alsoWriteCoreAudit: true,
    db,
  });

  params.onBroadcastSse?.('sentinel_incident', updated);
  return updated;
}

export function getSentinelDashboardSnapshot(dbArg?: DatabaseSync): SentinelDashboardSnapshot {
  const db = resolveSentinelDb(dbArg);
  const incidents = listIncidents(100, db);
  const securityAlerts = listSecurityAlerts(100, db);
  const remediations = listRemediations(100, db);
  const notifications = listNotifications(100, db);
  const retryQueue = listRetryJobs(60, db);
  const deadLetterQueue = listDeadLetterJobs(60, db);
  const auditTrail = listSentinelAuditTrail(120, db);

  const severityBreakdown: Record<SentinelSeverity, number> = {
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    CRITICAL: 0,
  };
  const moduleCounts = new Map<string, number>();

  let openIncidentsCount = 0;
  let pendingApprovalCount = 0;
  for (const inc of incidents) {
    severityBreakdown[inc.severity] = (severityBreakdown[inc.severity] ?? 0) + 1;
    moduleCounts.set(inc.affectedModule, (moduleCounts.get(inc.affectedModule) ?? 0) + inc.occurrenceCount);
    if (inc.status !== 'CLOSED' && inc.status !== 'VERIFIED_RESOLVED') {
      openIncidentsCount += 1;
    }
    if (inc.status === 'AWAITING_APPROVAL') {
      pendingApprovalCount += 1;
    }
  }

  const failedRemediationCount = remediations.filter(
    (r) => r.status === 'FAILED' || r.status === 'ROLLED_BACK'
  ).length;
  const unacknowledgedAlertsCount = securityAlerts.filter((a) => !a.acknowledged).length;
  const retryQueuePending = retryQueue.filter(
    (j) => j.status === 'pending' || j.status === 'processing'
  ).length;
  const httpMetrics = sentinelMetrics.getSnapshot();
  const aiBudget = getAiBudgetStatus(db);

  return {
    generatedAt: new Date().toISOString(),
    killSwitchActive: isKillSwitchActive(db),
    killSwitchEnvForced: isKillSwitchEnvForced(),
    safeFallbackModeActive: isSafeFallbackModeActive(db),
    strictLockdownActive: isStrictLockdownActive(db),
    aiBudget: {
      hourlyCalls: aiBudget.hourlyCalls,
      hourlyLimit: aiBudget.hourlyLimit,
      dailyCalls: aiBudget.dailyCalls,
      dailyLimit: aiBudget.dailyLimit,
      geminiKeyConfigured: aiBudget.geminiKeyConfigured,
    },
    metrics: {
      totalRequests: httpMetrics.totalRequests,
      error4xxCount: httpMetrics.error4xxCount,
      error5xxCount: httpMetrics.error5xxCount,
      rateLimitHits: httpMetrics.rateLimitHits,
      authFailureCount: httpMetrics.authFailureCount,
      openIncidentsCount,
      pendingApprovalCount,
      failedRemediationCount,
      securityAlertsCount: securityAlerts.length,
      unacknowledgedAlertsCount,
      retryQueuePending,
      deadLetterCount: deadLetterQueue.length,
      errorFrequencyByModule: Array.from(moduleCounts.entries())
        .map(([module, count]) => ({ module, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 12),
      severityBreakdown,
    },
    circuitBreakers: circuitBreakers.getAllStatuses(),
    incidents,
    securityAlerts,
    remediations,
    notifications,
    retryQueue,
    deadLetterQueue,
    auditTrail,
  };
}
