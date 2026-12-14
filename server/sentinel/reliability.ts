import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { buildBackupPayload, checkSqliteIntegrity, verifyBackupBundle } from '../db/backup.ts';
import { getDb } from '../db/database.ts';
import { sanitizeEvidenceObject, sanitizeTelemetryString } from './sanitizer.ts';
import {
  appendSentinelAuditTrail,
  ensureSentinelSchema,
  generateSentinelId,
  listRetryJobs,
} from './sentinelStore.ts';
import type {
  CircuitBreakerStatus,
  SentinelDeadLetterRecord,
  SentinelRetryJobRecord,
} from './sentinelTypes.ts';

class CircuitBreakerRegistry {
  private readonly breakers = new Map<string, CircuitBreakerStatus>();

  constructor() {
    this.ensureBreaker('google_sheets_sync', 3, 60_000);
    this.ensureBreaker('gemini_diagnosis', 3, 60_000);
    this.ensureBreaker('database_primary', 2, 30_000);
    this.ensureBreaker('external_notifications', 4, 60_000);
  }

  private ensureBreaker(name: string, failureThreshold = 3, cooldownMs = 60_000): CircuitBreakerStatus {
    let existing = this.breakers.get(name);
    if (!existing) {
      existing = {
        name,
        state: 'CLOSED',
        consecutiveFailures: 0,
        failureThreshold,
        cooldownMs,
        openedAt: null,
        lastFailureAt: null,
        lastError: null,
      };
      this.breakers.set(name, existing);
    }
    return existing;
  }

  private refreshState(breaker: CircuitBreakerStatus): CircuitBreakerStatus {
    if (breaker.state === 'OPEN' && breaker.openedAt) {
      const elapsed = Date.now() - Date.parse(breaker.openedAt);
      if (Number.isFinite(elapsed) && elapsed >= breaker.cooldownMs) {
        breaker.state = 'HALF_OPEN';
      }
    }
    return breaker;
  }

  getStatus(name: string): CircuitBreakerStatus {
    const breaker = this.refreshState(this.ensureBreaker(name));
    return { ...breaker };
  }

  getAllStatuses(): CircuitBreakerStatus[] {
    return Array.from(this.breakers.values()).map((b) => ({ ...this.refreshState(b) }));
  }

  canExecute(name: string): boolean {
    const current = this.refreshState(this.ensureBreaker(name));
    return current.state !== 'OPEN';
  }

  recordSuccess(name: string): CircuitBreakerStatus {
    const breaker = this.ensureBreaker(name);
    breaker.state = 'CLOSED';
    breaker.consecutiveFailures = 0;
    breaker.openedAt = null;
    breaker.lastError = null;
    return { ...breaker };
  }

  recordFailure(name: string, errorMessage: string): CircuitBreakerStatus {
    const breaker = this.ensureBreaker(name);
    const nowISO = new Date().toISOString();
    breaker.consecutiveFailures += 1;
    breaker.lastFailureAt = nowISO;
    breaker.lastError = sanitizeTelemetryString(errorMessage, 240);

    if (breaker.state === 'HALF_OPEN' || breaker.consecutiveFailures >= breaker.failureThreshold) {
      breaker.state = 'OPEN';
      breaker.openedAt = nowISO;
    }
    return { ...breaker };
  }

  forceOpen(name: string, reason: string): CircuitBreakerStatus {
    const breaker = this.ensureBreaker(name);
    const nowISO = new Date().toISOString();
    breaker.state = 'OPEN';
    breaker.openedAt = nowISO;
    breaker.lastFailureAt = nowISO;
    breaker.lastError = sanitizeTelemetryString(reason, 240);
    return { ...breaker };
  }

  reset(name: string): CircuitBreakerStatus {
    const breaker = this.ensureBreaker(name);
    breaker.state = 'CLOSED';
    breaker.consecutiveFailures = 0;
    breaker.openedAt = null;
    breaker.lastError = null;
    return { ...breaker };
  }

  resetAllForTest(): void {
    for (const key of this.breakers.keys()) {
      this.reset(key);
    }
  }
}

export const circuitBreakers = new CircuitBreakerRegistry();

class SentinelMetricsCollector {
  private totalRequests = 0;
  private error4xxCount = 0;
  private error5xxCount = 0;
  private rateLimitHits = 0;
  private authFailureCount = 0;

  recordHttpOutcome(statusCode: number): void {
    this.totalRequests += 1;
    if (statusCode === 429) {
      this.rateLimitHits += 1;
    }
    if (statusCode >= 400 && statusCode < 500) {
      this.error4xxCount += 1;
    } else if (statusCode >= 500) {
      this.error5xxCount += 1;
    }
  }

  recordRateLimitHit(): void {
    this.rateLimitHits += 1;
  }

  recordAuthFailure(): void {
    this.authFailureCount += 1;
  }

  getSnapshot() {
    return {
      totalRequests: this.totalRequests,
      error4xxCount: this.error4xxCount,
      error5xxCount: this.error5xxCount,
      rateLimitHits: this.rateLimitHits,
      authFailureCount: this.authFailureCount,
    };
  }

  resetForTest(): void {
    this.totalRequests = 0;
    this.error4xxCount = 0;
    this.error5xxCount = 0;
    this.rateLimitHits = 0;
    this.authFailureCount = 0;
  }
}

export const sentinelMetrics = new SentinelMetricsCollector();

export function enqueueRetryJob(params: {
  jobType: string;
  payload?: Record<string, unknown>;
  maxAttempts?: number;
  delayMs?: number;
  db?: DatabaseSync;
}): SentinelRetryJobRecord {
  const db = ensureSentinelSchema(params.db);
  const nowMs = Date.now();
  const nowISO = new Date(nowMs).toISOString();
  const nextRetryAt = new Date(nowMs + Math.max(0, params.delayMs ?? 0)).toISOString();
  const id = generateSentinelId('JOB');
  const maxAttempts = Math.max(1, Math.min(10, params.maxAttempts ?? 3));
  const payload = sanitizeEvidenceObject(params.payload ?? {});

  db.prepare(
    `INSERT INTO sentinel_retry_queue (
      id, job_type, payload_json, status, attempts, max_attempts, next_retry_at, last_error, created_at, updated_at
    ) VALUES (?, ?, ?, 'pending', 0, ?, ?, NULL, ?, ?)`
  ).run(id, params.jobType, JSON.stringify(payload), maxAttempts, nextRetryAt, nowISO, nowISO);

  return {
    id,
    jobType: params.jobType,
    payload,
    status: 'pending',
    attempts: 0,
    maxAttempts,
    nextRetryAt,
    lastError: null,
    createdAt: nowISO,
    updatedAt: nowISO,
  };
}

async function runDefaultRetryJobHandler(job: SentinelRetryJobRecord, db: DatabaseSync): Promise<void> {
  if (job.payload?.simulateFail === true) {
    throw new Error(
      typeof job.payload.errorMessage === 'string'
        ? job.payload.errorMessage
        : `Simulasi kegagalan job "${job.jobType}".`
    );
  }

  switch (job.jobType) {
    case 'backup_verify':
    case 'sqlite_integrity_probe': {
      const integrity = checkSqliteIntegrity(db);
      if (!integrity.ok) {
        throw new Error(`Integrity check gagal: ${integrity.result}`);
      }
      return;
    }
    case 'cache_cleanup':
    case 'noop_probe':
    case 'sheets_sync_retry':
    default:
      return;
  }
}

export async function processRetryQueueTick(
  dbArg?: DatabaseSync,
  handlerOverride?: (job: SentinelRetryJobRecord) => Promise<void>
): Promise<{ processed: number; completed: number; movedToDlq: number }> {
  const db = ensureSentinelSchema(dbArg);
  const nowISO = new Date().toISOString();
  const dueJobs = listRetryJobs(100, db).filter(
    (j) => j.status === 'pending' && j.nextRetryAt <= nowISO
  );

  let processed = 0;
  let completed = 0;
  let movedToDlq = 0;

  for (const job of dueJobs) {
    processed += 1;
    db.prepare(`UPDATE sentinel_retry_queue SET status = 'processing', updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      job.id
    );

    try {
      if (handlerOverride) {
        await handlerOverride(job);
      } else {
        await runDefaultRetryJobHandler(job, db);
      }

      const doneISO = new Date().toISOString();
      db.prepare(
        `UPDATE sentinel_retry_queue
         SET status = 'completed', attempts = attempts + 1, last_error = NULL, updated_at = ?
         WHERE id = ?`
      ).run(doneISO, job.id);
      completed += 1;
    } catch (err) {
      const errMsg = sanitizeTelemetryString(
        err instanceof Error ? err.message : String(err),
        500
      );
      const safePayload = sanitizeEvidenceObject(job.payload ?? {});
      const nextAttempts = job.attempts + 1;
      const failISO = new Date().toISOString();

      if (nextAttempts >= job.maxAttempts) {
        const dlqId = generateSentinelId('DLQ');
        db.prepare(
          `UPDATE sentinel_retry_queue
           SET status = 'dead_letter', attempts = ?, last_error = ?, updated_at = ?
           WHERE id = ?`
        ).run(nextAttempts, errMsg, failISO, job.id);

        db.prepare(
          `INSERT INTO sentinel_dead_letter_queue (
            id, original_job_id, job_type, payload_json, attempts, final_error, moved_at, requeued_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`
        ).run(
          dlqId,
          job.id,
          job.jobType,
          JSON.stringify(safePayload),
          nextAttempts,
          errMsg,
          failISO
        );

        appendSentinelAuditTrail({
          actor: 'sentinel_retry_worker',
          eventType: 'JOB_MOVED_TO_DLQ',
          targetId: dlqId,
          summary: `Job ${job.id} (${job.jobType}) gagal ${nextAttempts} kali dan dipindahkan ke Dead-Letter Queue.`,
          payload: { originalJobId: job.id, error: errMsg.slice(0, 240) },
          db,
        });
        movedToDlq += 1;
      } else {
        const backoffMs = Math.min(300_000, 1000 * Math.pow(2, nextAttempts));
        const nextRetryAt = new Date(Date.now() + backoffMs).toISOString();
        db.prepare(
          `UPDATE sentinel_retry_queue
           SET status = 'pending', attempts = ?, next_retry_at = ?, last_error = ?, updated_at = ?
           WHERE id = ?`
        ).run(nextAttempts, nextRetryAt, errMsg, failISO, job.id);
      }
    }
  }

  return { processed, completed, movedToDlq };
}

export function requeueDeadLetterJob(
  dlqId: string,
  actor: string,
  dbArg?: DatabaseSync
): SentinelRetryJobRecord | null {
  const db = ensureSentinelSchema(dbArg);
  const row = db
    .prepare('SELECT * FROM sentinel_dead_letter_queue WHERE id = ?')
    .get(dlqId) as Record<string, unknown> | undefined;
  if (!row) return null;

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(String(row.payload_json ?? '{}')) as Record<string, unknown>;
  } catch {
    payload = {};
  }
  if ('simulateFail' in payload) {
    delete payload.simulateFail;
  }

  const nowISO = new Date().toISOString();
  db.prepare('UPDATE sentinel_dead_letter_queue SET requeued_at = ? WHERE id = ?').run(nowISO, dlqId);

  const newJob = enqueueRetryJob({
    jobType: String(row.job_type),
    payload,
    maxAttempts: 3,
    db,
  });

  appendSentinelAuditTrail({
    actor,
    eventType: 'DLQ_JOB_REQUEUED',
    targetId: dlqId,
    summary: `Admin ${actor} memasukkan ulang job DLQ ${dlqId} ke retry queue (${newJob.id}).`,
    payload: { newJobId: newJob.id, jobType: newJob.jobType },
    db,
  });

  return newJob;
}

export function runIsolatedRecoverySimulation(dbArg?: DatabaseSync): {
  ok: boolean;
  durationMs: number;
  detail: string;
  verifiedOrdersCount: number;
  integrityResult: string;
} {
  const startedMs = Date.now();
  const db = dbArg ?? getDb();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksb-sentinel-drill-'));
  const snapshotPath = path.join(tmpDir, `drill-${crypto.randomBytes(4).toString('hex')}.sqlite`);

  try {
    const escapedPath = snapshotPath.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escapedPath}'`);
    const isolatedDb = new DatabaseSync(snapshotPath, { readOnly: true });
    let integrityResult = 'unknown';
    let isolatedOk = false;
    let verifiedOrdersCount = 0;

    try {
      const check = checkSqliteIntegrity(isolatedDb);
      integrityResult = check.result;
      isolatedOk = check.ok;
      try {
        const cntRow = isolatedDb
          .prepare('SELECT COUNT(*) AS cnt FROM service_orders')
          .get() as { cnt?: number } | undefined;
        verifiedOrdersCount = Number(cntRow?.cnt ?? 0);
      } catch {
        verifiedOrdersCount = 0;
      }
    } finally {
      isolatedDb.close();
    }

    let bundleValid = true;
    let bundleIssueText = '';
    if (!dbArg) {
      const payload = buildBackupPayload();
      const report = verifyBackupBundle(payload);
      bundleValid = report.valid;
      bundleIssueText = report.issues.join('; ');
      verifiedOrdersCount = report.ordersCount;
    }

    const ok = isolatedOk && bundleValid;
    const durationMs = Date.now() - startedMs;
    const detail = ok
      ? `Simulasi restore terisolasi sukses di ${path.basename(tmpDir)}: integrity=${integrityResult}, orders=${verifiedOrdersCount}.`
      : `Simulasi restore mendeteksi masalah: integrity=${integrityResult}${bundleIssueText ? `; bundle=${bundleIssueText}` : ''}.`;

    return {
      ok,
      durationMs,
      detail,
      verifiedOrdersCount,
      integrityResult,
    };
  } catch (err) {
    return {
      ok: false,
      durationMs: Date.now() - startedMs,
      detail: `Simulasi pemulihan gagal: ${err instanceof Error ? err.message : String(err)}`,
      verifiedOrdersCount: 0,
      integrityResult: 'error',
    };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup errors
    }
  }
}

export type { SentinelDeadLetterRecord };
