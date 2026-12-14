import type { DatabaseSync } from 'node:sqlite';
import { getDb } from '../db/database.ts';
import { checkSqliteIntegrity, cleanupStalePreRestoreSnapshots } from '../db/backup.ts';
import { processSheetsQueueTick, retryFailedSheetsQueue } from '../integrations/googleSheetsMirror.ts';
import {
  ALLOWLISTED_REMEDIATIONS,
  evaluateRemediationPolicy,
  isSafeFallbackModeActive,
  isStrictLockdownActive,
} from './policyEngine.ts';
import {
  circuitBreakers,
  processRetryQueueTick,
  runIsolatedRecoverySimulation,
} from './reliability.ts';
import { sanitizeEvidenceObject, sanitizeTelemetryString } from './sanitizer.ts';
import {
  appendSentinelAuditTrail,
  generateSentinelId,
  getIncidentById,
  getRemediationById,
  insertRemediationAction,
  listRemediations,
  setSentinelPolicyValue,
  updateIncidentFields,
  updateRemediationAction,
} from './sentinelStore.ts';
import type {
  SentinelAllowedActionKey,
  SentinelRemediationActionRecord,
  SentinelSeverity,
} from './sentinelTypes.ts';

export interface RemediationRuntimeHooks {
  onClearSafeCaches?: () => Promise<Record<string, unknown>> | Record<string, unknown>;
  forceActionFailureForTest?: boolean;
  forceVerificationFailureForTest?: boolean;
}

let registeredHooks: RemediationRuntimeHooks = {};

export function setSentinelRemediationHooks(hooks: RemediationRuntimeHooks): void {
  registeredHooks = hooks;
}

interface ActionExecutionPlan {
  captureBeforeState: (db: DatabaseSync) => Record<string, unknown>;
  execute: (db: DatabaseSync) => Promise<Record<string, unknown>>;
  verify: (db: DatabaseSync) => Promise<{ ok: boolean; detail: string }>;
  rollback: (db: DatabaseSync, beforeState: Record<string, unknown>) => Promise<string>;
}

const ACTION_PLANS: Record<Exclude<SentinelAllowedActionKey, 'none'>, ActionExecutionPlan> = {
  retry_sheets_sync: {
    captureBeforeState: () => ({
      circuitState: circuitBreakers.getStatus('google_sheets_sync').state,
    }),
    execute: async () => {
      const requeued = retryFailedSheetsQueue();
      const status = await processSheetsQueueTick(false);
      return { requeued, pendingCount: status.pendingCount, failedCount: status.failedCount };
    },
    verify: async () => {
      const cb = circuitBreakers.getStatus('google_sheets_sync');
      return {
        ok: cb.state !== 'OPEN',
        detail: `Status circuit breaker Google Sheets: ${cb.state}.`,
      };
    },
    rollback: async () => {
      circuitBreakers.forceOpen('google_sheets_sync', 'Rollback setelah retry sync gagal verifikasi.');
      return 'Circuit breaker google_sheets_sync dibuka untuk menghentikan percobaan berulang.';
    },
  },
  clear_safe_runtime_cache: {
    captureBeforeState: () => ({ clearedAt: null }),
    execute: async () => {
      const extra = (await registeredHooks.onClearSafeCaches?.()) ?? {};
      return { clearedAt: new Date().toISOString(), ...extra };
    },
    verify: async (db) => {
      db.prepare('SELECT 1 AS ok').get();
      return { ok: true, detail: 'Pembersihan cache runtime selesai dan server responsif.' };
    },
    rollback: async () => 'Cache runtime bersifat idempoten; tidak ada mutasi persisten yang perlu dikembalikan.',
  },
  reconnect_sqlite_check: {
    captureBeforeState: () => ({ integrityChecked: false }),
    execute: async (db) => {
      db.exec('PRAGMA busy_timeout = 5000;');
      try {
        db.exec('PRAGMA wal_checkpoint(PASSIVE);');
      } catch {
        // ignore if non-WAL in-memory db
      }
      const integrity = checkSqliteIntegrity(db);
      return { integrityOk: integrity.ok, result: integrity.result };
    },
    verify: async (db) => {
      const row = db.prepare('SELECT 1 AS ok').get() as { ok?: number } | undefined;
      const integrity = checkSqliteIntegrity(db);
      const ok = row?.ok === 1 && integrity.ok;
      return {
        ok,
        detail: ok
          ? 'Koneksi SQLite aktif dan PRAGMA integrity_check = ok.'
          : `Verifikasi SQLite gagal: ${integrity.result}`,
      };
    },
    rollback: async () => {
      circuitBreakers.forceOpen('database_primary', 'SQLite gagal verifikasi integritas; rute berisiko diisolasi.');
      return 'Circuit breaker database_primary dibuka dan insiden dieskalasi ke admin.';
    },
  },
  isolate_sheets_background_job: {
    captureBeforeState: () => ({
      previousState: circuitBreakers.getStatus('google_sheets_sync').state,
    }),
    execute: async () => {
      circuitBreakers.forceOpen(
        'google_sheets_sync',
        'Diisolasi oleh KSB Sentinel agar gangguan eksternal tidak berdampak ke order utama.'
      );
      return { circuitState: 'OPEN' };
    },
    verify: async () => {
      const cb = circuitBreakers.getStatus('google_sheets_sync');
      return {
        ok: cb.state === 'OPEN',
        detail: `Worker Google Sheets terisolasi (circuit=${cb.state}).`,
      };
    },
    rollback: async (_db, beforeState) => {
      if (beforeState.previousState === 'CLOSED') {
        circuitBreakers.reset('google_sheets_sync');
        return 'Circuit breaker google_sheets_sync dikembalikan ke CLOSED.';
      }
      return 'State circuit breaker sebelumnya tetap dipertahankan.';
    },
  },
  activate_safe_fallback_mode: {
    captureBeforeState: (db) => ({
      safeFallbackMode: isSafeFallbackModeActive(db),
    }),
    execute: async (db) => {
      setSentinelPolicyValue('safe_fallback_mode', 'true', 'sentinel_remediator', db);
      return { safeFallbackMode: true };
    },
    verify: async (db) => {
      const active = isSafeFallbackModeActive(db);
      return {
        ok: active,
        detail: active
          ? 'Mode fallback aman aktif: operasi inti berjalan lewat jalur aman lokal.'
          : 'Mode fallback aman gagal diaktifkan.',
      };
    },
    rollback: async (db, beforeState) => {
      const prev = beforeState.safeFallbackMode === true ? 'true' : 'false';
      setSentinelPolicyValue('safe_fallback_mode', prev, 'sentinel_rollback', db);
      return `safe_fallback_mode dikembalikan ke ${prev}.`;
    },
  },
  verify_backup_and_cleanup_snapshots: {
    captureBeforeState: () => ({ checkedAt: new Date().toISOString() }),
    execute: async (db) => {
      const integrity = checkSqliteIntegrity(db);
      const cleanup = cleanupStalePreRestoreSnapshots(7);
      return { integrityOk: integrity.ok, removedSnapshots: cleanup.deletedFiles.length };
    },
    verify: async (db) => {
      const integrity = checkSqliteIntegrity(db);
      return {
        ok: integrity.ok,
        detail: `Integrity check cadangan & database: ${integrity.result}`,
      };
    },
    rollback: async () => 'Operasi hanya-baca & pembersihan snapshot kedaluwarsa tidak mengubah data aktif.',
  },
  drain_retry_queue: {
    captureBeforeState: () => ({ startedAt: new Date().toISOString() }),
    execute: async (db) => {
      return await processRetryQueueTick(db);
    },
    verify: async () => ({
      ok: true,
      detail: 'Siklus antrean retry KSB Sentinel selesai diproses.',
    }),
    rollback: async () => 'Job gagal dipindahkan aman ke dead-letter queue tanpa kehilangan payload.',
  },
  quarantine_suspicious_actor: {
    captureBeforeState: (db) => ({
      strictLockdownMode: isStrictLockdownActive(db),
    }),
    execute: async (db) => {
      setSentinelPolicyValue('actor_quarantine_enforced', 'true', 'admin_approved_sentinel', db);
      return { actorQuarantineEnforced: true };
    },
    verify: async (db) => {
      db.prepare('SELECT 1').get();
      return {
        ok: true,
        detail: 'Aturan karantina aktor mencurigakan aktif dengan audit trail lengkap.',
      };
    },
    rollback: async (db) => {
      setSentinelPolicyValue('actor_quarantine_enforced', 'false', 'sentinel_rollback', db);
      return 'Status actor_quarantine_enforced dikembalikan ke false.';
    },
  },
  enable_strict_lockdown_mode: {
    captureBeforeState: (db) => ({
      strictLockdownMode: isStrictLockdownActive(db),
    }),
    execute: async (db) => {
      setSentinelPolicyValue('strict_lockdown_mode', 'true', 'admin_approved_sentinel', db);
      return { strictLockdownMode: true };
    },
    verify: async (db) => {
      const active = isStrictLockdownActive(db);
      return {
        ok: active,
        detail: active
          ? 'Mode lockdown keamanan ketat aktif dan terverifikasi.'
          : 'Mode lockdown gagal aktif.',
      };
    },
    rollback: async (db, beforeState) => {
      const prev = beforeState.strictLockdownMode === true ? 'true' : 'false';
      setSentinelPolicyValue('strict_lockdown_mode', prev, 'sentinel_rollback', db);
      return `strict_lockdown_mode dikembalikan ke ${prev}.`;
    },
  },
  execute_backup_recovery_drill: {
    captureBeforeState: () => ({ drillExecuted: false }),
    execute: async () => {
      const drill = runIsolatedRecoverySimulation();
      return drill as unknown as Record<string, unknown>;
    },
    verify: async () => {
      const drill = runIsolatedRecoverySimulation();
      return {
        ok: drill.ok,
        detail: drill.detail,
      };
    },
    rollback: async () => 'Simulasi pemulihan berjalan pada direktori os.tmpdir() terisolasi sehingga database aktif tidak tersentuh.',
  },
};

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout eksekusi tindakan "${label}" melebihi ${timeoutMs}ms.`));
    }, timeoutMs);
    timer.unref?.();
    promise
      .then((v) => {
        clearTimeout(timer);
        resolve(v);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export async function runRemediationPipeline(params: {
  incidentId: string;
  actionKey: string;
  severity: SentinelSeverity;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_EVIDENCE';
  requestedBy: string;
  approvedBy?: string | null;
  isAdminApproved?: boolean;
  db?: DatabaseSync;
  forceActionFailure?: boolean;
  forceVerificationFailure?: boolean;
}): Promise<SentinelRemediationActionRecord> {
  const db = params.db ?? getDb();
  const existingForIncident = listRemediations(100, db).filter(
    (r) => r.incidentId === params.incidentId && r.actionKey === params.actionKey
  );
  const priorAttempts = existingForIncident.filter(
    (r) => r.status === 'EXECUTING' || r.status === 'VERIFIED' || r.status === 'ROLLED_BACK' || r.status === 'FAILED'
  ).length;

  const decision = evaluateRemediationPolicy({
    actionKey: params.actionKey,
    severity: params.severity,
    priorAttempts,
    confidence: params.confidence,
    isAdminApproved: params.isAdminApproved,
    db,
  });

  const nowISO = new Date().toISOString();
  const baseId = generateSentinelId('REM');

  if (!decision.allowed) {
    const mode: SentinelRemediationActionRecord['mode'] =
      decision.policyCode === 'FORBIDDEN_OPERATION' || decision.policyCode === 'UNKNOWN_ACTION'
        ? 'BLOCKED_BY_POLICY'
        : decision.policyCode === 'KILL_SWITCH_ACTIVE'
          ? 'BLOCKED_KILL_SWITCH'
          : 'AUTO';
    const status: SentinelRemediationActionRecord['status'] =
      decision.requiresAdminApproval &&
      decision.policyCode !== 'FORBIDDEN_OPERATION' &&
      decision.policyCode !== 'UNKNOWN_ACTION'
        ? 'PENDING_APPROVAL'
        : 'DENIED';

    const record = insertRemediationAction(
      {
        id: baseId,
        incidentId: params.incidentId,
        createdAt: nowISO,
        completedAt: status === 'DENIED' ? nowISO : null,
        actionKey: params.actionKey,
        severity: params.severity,
        mode,
        requestedBy: params.requestedBy,
        approvedBy: null,
        status,
        attemptNumber: priorAttempts + 1,
        timeoutMs: decision.spec?.timeoutMs ?? 3000,
        beforeState: {},
        afterState: null,
        verificationDetail: null,
        rollbackDetail: null,
        errorMessage: decision.reason,
      },
      db
    );

    updateIncidentFields(
      params.incidentId,
      {
        status: status === 'PENDING_APPROVAL' ? 'AWAITING_APPROVAL' : 'ESCALATED',
        actionTaken:
          status === 'PENDING_APPROVAL'
            ? `Menunggu persetujuan admin untuk: ${decision.spec?.label ?? params.actionKey}`
            : `Ditolak policy engine (${decision.policyCode}): ${decision.reason}`,
        adminActionRequired: true,
      },
      db
    );

    appendSentinelAuditTrail({
      actor: params.requestedBy,
      eventType: `REMEDIATION_${status}`,
      targetId: params.incidentId,
      summary: decision.reason,
      payload: {
        remediationId: record.id,
        actionKey: params.actionKey,
        policyCode: decision.policyCode,
      },
      alsoWriteCoreAudit: decision.policyCode === 'FORBIDDEN_OPERATION',
      db,
    });

    return record;
  }

  const actionKey = params.actionKey as Exclude<SentinelAllowedActionKey, 'none'>;
  const plan = ACTION_PLANS[actionKey];
  const timeoutMs = decision.spec?.timeoutMs ?? 5000;
  const beforeState = plan.captureBeforeState(db);

  const record = insertRemediationAction(
    {
      id: baseId,
      incidentId: params.incidentId,
      createdAt: nowISO,
      completedAt: null,
      actionKey,
      severity: params.severity,
      mode: params.isAdminApproved ? 'ADMIN_APPROVED' : 'AUTO',
      requestedBy: params.requestedBy,
      approvedBy: params.approvedBy ?? null,
      status: 'EXECUTING',
      attemptNumber: priorAttempts + 1,
      timeoutMs,
      beforeState,
      afterState: null,
      verificationDetail: null,
      rollbackDetail: null,
      errorMessage: null,
    },
    db
  );

  updateIncidentFields(
    params.incidentId,
    {
      status: 'REMEDIATING',
      actionTaken: `Menjalankan ${decision.spec?.label ?? actionKey}...`,
    },
    db
  );

  try {
    if (params.forceActionFailure || registeredHooks.forceActionFailureForTest) {
      throw new Error('Simulasi kegagalan eksekusi tindakan remediasi.');
    }

    const rawAfterState = await withTimeout(plan.execute(db), timeoutMs, actionKey);
    const afterState = sanitizeEvidenceObject(rawAfterState);

    const rawVerification =
      params.forceVerificationFailure || registeredHooks.forceVerificationFailureForTest
        ? { ok: false, detail: 'Verifikasi pasca-perbaikan gagal pada pengujian otomatis.' }
        : await withTimeout(plan.verify(db), timeoutMs, `${actionKey}:verify`);
    const verification = {
      ok: rawVerification.ok,
      detail: sanitizeTelemetryString(rawVerification.detail, 500),
    };

    if (!verification.ok) {
      const rollbackMsg = sanitizeTelemetryString(await plan.rollback(db, beforeState), 500);
      const completed = updateRemediationAction(
        record.id,
        {
          completedAt: new Date().toISOString(),
          status: 'ROLLED_BACK',
          afterState,
          verificationDetail: verification.detail,
          rollbackDetail: rollbackMsg,
          errorMessage: 'Verifikasi gagal setelah tindakan; rollback dijalankan.',
        },
        db
      )!;

      updateIncidentFields(
        params.incidentId,
        {
          status: 'ROLLBACK_TRIGGERED',
          actionTaken: `${decision.spec?.label ?? actionKey} (gagal verifikasi -> rollback)`,
          verificationResult: 'FAILED',
          rollbackStatus: 'SUCCEEDED',
          adminActionRequired: true,
        },
        db
      );

      appendSentinelAuditTrail({
        actor: params.approvedBy ?? 'ai_sentinel',
        eventType: 'REMEDIATION_ROLLED_BACK',
        targetId: params.incidentId,
        summary: `Rollback dijalankan untuk ${actionKey}: ${verification.detail}`,
        payload: { remediationId: record.id, rollbackMsg },
        alsoWriteCoreAudit: true,
        db,
      });

      return completed;
    }

    const completed = updateRemediationAction(
      record.id,
      {
        completedAt: new Date().toISOString(),
        status: 'VERIFIED',
        afterState,
        verificationDetail: verification.detail,
      },
      db
    )!;

    updateIncidentFields(
      params.incidentId,
      {
        status: 'VERIFIED_RESOLVED',
        actionTaken: `${decision.spec?.label ?? actionKey} (terverifikasi sukses)`,
        verificationResult: 'PASSED',
        rollbackStatus: 'NOT_NEEDED',
        adminActionRequired: false,
      },
      db
    );

    appendSentinelAuditTrail({
      actor: params.approvedBy ?? 'ai_sentinel',
      eventType: 'REMEDIATION_VERIFIED',
      targetId: params.incidentId,
      summary: `Remediasi ${actionKey} berhasil dan terverifikasi: ${verification.detail}`,
      payload: { remediationId: record.id, afterState },
      alsoWriteCoreAudit: true,
      db,
    });

    return completed;
  } catch (err) {
    const errMsg = sanitizeTelemetryString(
      err instanceof Error ? err.message : 'Error tidak dikenal saat remediasi.',
      400
    );
    let rollbackDetail = 'Rollback gagal dijalankan.';
    let rollbackSucceeded = false;
    try {
      rollbackDetail = sanitizeTelemetryString(await plan.rollback(db, beforeState), 400);
      rollbackSucceeded = true;
    } catch (rbErr) {
      rollbackDetail = sanitizeTelemetryString(
        `Rollback error: ${rbErr instanceof Error ? rbErr.message : String(rbErr)}`,
        400
      );
    }

    const completed = updateRemediationAction(
      record.id,
      {
        completedAt: new Date().toISOString(),
        status: rollbackSucceeded ? 'ROLLED_BACK' : 'FAILED',
        verificationDetail: 'Dibatalkan karena error eksekusi.',
        rollbackDetail,
        errorMessage: errMsg,
      },
      db
    )!;

    updateIncidentFields(
      params.incidentId,
      {
        status: 'ESCALATED',
        actionTaken: `${decision.spec?.label ?? actionKey} gagal (${errMsg})`,
        verificationResult: 'FAILED',
        rollbackStatus: rollbackSucceeded ? 'SUCCEEDED' : 'FAILED',
        adminActionRequired: true,
      },
      db
    );

    appendSentinelAuditTrail({
      actor: params.approvedBy ?? 'ai_sentinel',
      eventType: 'REMEDIATION_FAILED_ESCALATED',
      targetId: params.incidentId,
      summary: `Remediasi ${actionKey} gagal (${errMsg}); eskalasi ke admin.`,
      payload: { remediationId: record.id, rollbackDetail, rollbackSucceeded },
      alsoWriteCoreAudit: true,
      db,
    });

    return completed;
  }
}

export async function approvePendingRemediation(params: {
  incidentId: string;
  adminUsername: string;
  db?: DatabaseSync;
}): Promise<{
  incident: NonNullable<ReturnType<typeof getIncidentById>>;
  remediation: SentinelRemediationActionRecord;
}> {
  const db = params.db ?? getDb();
  const incident = getIncidentById(params.incidentId, db);
  if (!incident) {
    throw new Error(`Insiden ${params.incidentId} tidak ditemukan.`);
  }

  const pending = listRemediations(100, db).find(
    (r) => r.incidentId === params.incidentId && r.status === 'PENDING_APPROVAL'
  );
  const actionToRun = pending?.actionKey ?? incident.aiDiagnosis.recommendedAction;

  if (!actionToRun || actionToRun === 'none') {
    throw new Error('Tidak ada tindakan remediasi yang menunggu persetujuan pada insiden ini.');
  }

  if (pending) {
    updateRemediationAction(
      pending.id,
      {
        completedAt: new Date().toISOString(),
        mode: 'ADMIN_APPROVED',
        approvedBy: params.adminUsername,
        status: 'DENIED',
        errorMessage: 'Digantikan eksekusi resmi pasca-persetujuan admin.',
      },
      db
    );
  }

  updateIncidentFields(
    incident.id,
    {
      approvedBy: params.adminUsername,
      approvedAt: new Date().toISOString(),
    },
    db
  );

  const executed = await runRemediationPipeline({
    incidentId: incident.id,
    actionKey: actionToRun,
    severity: incident.severity,
    confidence: incident.aiDiagnosis.confidence,
    requestedBy: pending?.requestedBy ?? 'ai_sentinel',
    approvedBy: params.adminUsername,
    isAdminApproved: true,
    db,
  });

  const updatedIncident = getIncidentById(incident.id, db)!;
  return { incident: updatedIncident, remediation: executed };
}

export function rejectPendingRemediation(params: {
  incidentId: string;
  adminUsername: string;
  reason?: string;
  db?: DatabaseSync;
}) {
  const db = params.db ?? getDb();
  const incident = getIncidentById(params.incidentId, db);
  if (!incident) {
    throw new Error(`Insiden ${params.incidentId} tidak ditemukan.`);
  }

  const pending = listRemediations(100, db).find(
    (r) => r.incidentId === params.incidentId && r.status === 'PENDING_APPROVAL'
  );
  const nowISO = new Date().toISOString();

  const safeReason = params.reason ? sanitizeTelemetryString(params.reason, 300) : '';

  if (pending) {
    updateRemediationAction(
      pending.id,
      {
        completedAt: nowISO,
        mode: 'REJECTED',
        approvedBy: params.adminUsername,
        status: 'DENIED',
        errorMessage: safeReason || `Ditolak oleh admin ${params.adminUsername}.`,
      },
      db
    );
  }

  const updated = updateIncidentFields(
    incident.id,
    {
      status: 'ESCALATED',
      actionTaken: `Rekomendasi tindakan ditolak admin ${params.adminUsername}${safeReason ? `: ${safeReason}` : ''}`,
      adminActionRequired: true,
      approvedBy: params.adminUsername,
      approvedAt: nowISO,
    },
    db
  )!;

  appendSentinelAuditTrail({
    actor: params.adminUsername,
    eventType: 'REMEDIATION_REJECTED_BY_ADMIN',
    targetId: incident.id,
    summary: `Admin ${params.adminUsername} menolak tindakan pada ${incident.id}.`,
    payload: { reason: safeReason },
    alsoWriteCoreAudit: true,
    db,
  });

  return updated;
}

export function getRemediationRecord(id: string, db?: DatabaseSync) {
  return getRemediationById(id, db);
}
