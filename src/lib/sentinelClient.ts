export type SentinelSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type SentinelIncidentStatus =
  | 'OPEN'
  | 'DIAGNOSING'
  | 'AWAITING_APPROVAL'
  | 'REMEDIATING'
  | 'VERIFIED_RESOLVED'
  | 'ROLLBACK_TRIGGERED'
  | 'ESCALATED'
  | 'CLOSED';

export interface SentinelAiDiagnosisView {
  engine: string;
  aiStatus: string;
  rootCause: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_EVIDENCE';
  severityRecommendation: SentinelSeverity;
  businessImpact: string;
  canAutoRemediate: boolean;
  recommendedAction: string;
  reasoningSummary: string;
  evidenceCitations: string[];
  promptInjectionDetected: boolean;
  insufficientEvidenceReason?: string;
  upstreamErrorCode?: string;
}

export interface SentinelIncidentView {
  id: string;
  fingerprint: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  status: SentinelIncidentStatus;
  severity: SentinelSeverity;
  sourceLayer: string;
  affectedModule: string;
  errorCode: string | null;
  errorDescription: string;
  occurrenceCount: number;
  lastSeenAt: string;
  requestId: string | null;
  evidence: Record<string, unknown>;
  rootCause: string;
  businessImpact: string;
  aiDiagnosis: SentinelAiDiagnosisView;
  actionTaken: string;
  verificationResult: 'NOT_RUN' | 'PASSED' | 'FAILED';
  rollbackStatus: 'NOT_NEEDED' | 'SUCCEEDED' | 'FAILED';
  adminActionRequired: boolean;
  approvedBy: string | null;
  approvedAt: string | null;
}

export interface SentinelSecurityAlertView {
  id: string;
  incidentId: string | null;
  createdAt: string;
  category: string;
  severity: SentinelSeverity;
  actorIp: string | null;
  actorUsername: string | null;
  path: string | null;
  summary: string;
  evidence: Record<string, unknown>;
  blocked: boolean;
  acknowledged: boolean;
}

export interface SentinelRemediationView {
  id: string;
  incidentId: string;
  createdAt: string;
  completedAt: string | null;
  actionKey: string;
  severity: SentinelSeverity;
  mode: string;
  requestedBy: string;
  approvedBy: string | null;
  status: string;
  attemptNumber: number;
  timeoutMs: number;
  beforeState: Record<string, unknown>;
  afterState: Record<string, unknown> | null;
  verificationDetail: string | null;
  rollbackDetail: string | null;
  errorMessage: string | null;
}

export interface SentinelNotificationView {
  id: string;
  incidentId: string | null;
  createdAt: string;
  channel: 'in_app' | 'email' | 'telegram' | 'webhook';
  deliveryStatus: string;
  title: string;
  severity: SentinelSeverity;
  affectedModule: string;
  operationalImpact: string;
  aiActionSummary: string;
  resolutionStatus: string;
  incidentLink: string;
  readAt: string | null;
}

export interface SentinelRetryJobView {
  id: string;
  jobType: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  nextRetryAt: string;
  lastError: string | null;
  createdAt: string;
}

export interface SentinelDeadLetterView {
  id: string;
  originalJobId: string;
  jobType: string;
  attempts: number;
  finalError: string;
  movedAt: string;
  requeuedAt: string | null;
}

export interface SentinelAuditTrailView {
  id: number;
  eventAt: string;
  actor: string;
  eventType: string;
  targetId: string;
  summary: string;
  payload: Record<string, unknown>;
}

export interface SentinelCircuitBreakerView {
  name: string;
  state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  consecutiveFailures: number;
  failureThreshold: number;
  cooldownMs: number;
  openedAt: string | null;
  lastFailureAt: string | null;
  lastError: string | null;
}

export interface SentinelDashboardSnapshotView {
  generatedAt: string;
  killSwitchActive: boolean;
  killSwitchEnvForced: boolean;
  safeFallbackModeActive: boolean;
  strictLockdownActive: boolean;
  aiBudget: {
    hourlyCalls: number;
    hourlyLimit: number;
    dailyCalls: number;
    dailyLimit: number;
    geminiKeyConfigured: boolean;
  };
  metrics: {
    totalRequests: number;
    error4xxCount: number;
    error5xxCount: number;
    rateLimitHits: number;
    authFailureCount: number;
    openIncidentsCount: number;
    pendingApprovalCount: number;
    failedRemediationCount: number;
    securityAlertsCount: number;
    unacknowledgedAlertsCount: number;
    retryQueuePending: number;
    deadLetterCount: number;
    errorFrequencyByModule: { module: string; count: number }[];
    severityBreakdown: Record<SentinelSeverity, number>;
  };
  circuitBreakers: SentinelCircuitBreakerView[];
  incidents: SentinelIncidentView[];
  securityAlerts: SentinelSecurityAlertView[];
  remediations: SentinelRemediationView[];
  notifications: SentinelNotificationView[];
  retryQueue: SentinelRetryJobView[];
  deadLetterQueue: SentinelDeadLetterView[];
  auditTrail: SentinelAuditTrailView[];
}

let lastReportedKey = '';
let lastReportedAt = 0;

export function reportFrontendClientError(input: {
  message: string;
  stack?: string;
  source: 'ErrorBoundary' | 'window.onerror' | 'unhandledrejection';
  route?: string;
}): void {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
  const cleanMessage = String(input.message ?? '').trim().slice(0, 800);
  if (!cleanMessage) return;

  const dedupKey = `${input.source}:${cleanMessage.slice(0, 120)}`;
  const now = Date.now();
  if (dedupKey === lastReportedKey && now - lastReportedAt < 10_000) {
    return;
  }
  lastReportedKey = dedupKey;
  lastReportedAt = now;

  const route =
    input.route ?? `${window.location.pathname || '/'}${window.location.search || ''}`;

  void fetch('/api/public/telemetry/client-error', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: cleanMessage,
      stack: input.stack ? String(input.stack).slice(0, 2500) : undefined,
      source: input.source,
      route: route.slice(0, 160),
    }),
    keepalive: true,
  }).catch(() => undefined);
}

let globalTelemetryInstalled = false;

export function installGlobalErrorTelemetry(portalName: string): void {
  if (typeof window === 'undefined' || globalTelemetryInstalled) return;
  globalTelemetryInstalled = true;

  window.addEventListener('error', (event) => {
    const msg = event.message || event.error?.message || 'Unhandled window error';
    reportFrontendClientError({
      message: msg,
      stack: event.error?.stack,
      source: 'window.onerror',
      route: `/${portalName}${window.location.pathname}`,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : 'Unhandled promise rejection';
    reportFrontendClientError({
      message: msg,
      stack: reason instanceof Error ? reason.stack : undefined,
      source: 'unhandledrejection',
      route: `/${portalName}${window.location.pathname}`,
    });
  });
}

async function sentinelAdminFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'KSB-CRM',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status}).`);
  }
  return data;
}

export function fetchSentinelDashboard(): Promise<{ ok: true; snapshot: SentinelDashboardSnapshotView }> {
  return sentinelAdminFetch('/api/admin/sentinel/dashboard');
}

export function approveSentinelIncident(incidentId: string) {
  return sentinelAdminFetch<{ ok: true; incident: SentinelIncidentView; snapshot: SentinelDashboardSnapshotView }>(
    `/api/admin/sentinel/incidents/${encodeURIComponent(incidentId)}/approve`,
    { method: 'POST', body: '{}' }
  );
}

export function rejectSentinelIncident(incidentId: string, reason: string) {
  return sentinelAdminFetch<{ ok: true; incident: SentinelIncidentView; snapshot: SentinelDashboardSnapshotView }>(
    `/api/admin/sentinel/incidents/${encodeURIComponent(incidentId)}/reject`,
    { method: 'POST', body: JSON.stringify({ reason }) }
  );
}

export function closeSentinelIncident(incidentId: string, note: string) {
  return sentinelAdminFetch<{ ok: true; incident: SentinelIncidentView; snapshot: SentinelDashboardSnapshotView }>(
    `/api/admin/sentinel/incidents/${encodeURIComponent(incidentId)}/close`,
    { method: 'POST', body: JSON.stringify({ note }) }
  );
}

export function toggleSentinelKillSwitch(active: boolean, reason: string) {
  return sentinelAdminFetch<{ ok: true; killSwitchActive: boolean; snapshot: SentinelDashboardSnapshotView }>(
    '/api/admin/sentinel/kill-switch',
    { method: 'POST', body: JSON.stringify({ active, reason }) }
  );
}

export function runSentinelRecoverySimulation() {
  return sentinelAdminFetch<{
    ok: true;
    drill: { ok: boolean; durationMs: number; detail: string; verifiedOrdersCount: number };
    snapshot: SentinelDashboardSnapshotView;
  }>('/api/admin/sentinel/recovery-simulation', { method: 'POST', body: '{}' });
}

export function acknowledgeSentinelAlert(alertId: string) {
  return sentinelAdminFetch<{ ok: true; snapshot: SentinelDashboardSnapshotView }>(
    `/api/admin/sentinel/alerts/${encodeURIComponent(alertId)}/ack`,
    { method: 'POST', body: '{}' }
  );
}

export function markSentinelNotificationRead(notifId: string) {
  return sentinelAdminFetch<{ ok: true; snapshot: SentinelDashboardSnapshotView }>(
    `/api/admin/sentinel/notifications/${encodeURIComponent(notifId)}/read`,
    { method: 'POST', body: '{}' }
  );
}

export function processSentinelRetryQueue() {
  return sentinelAdminFetch<{
    ok: true;
    result: { processed: number; completed: number; movedToDlq: number };
    snapshot: SentinelDashboardSnapshotView;
  }>('/api/admin/sentinel/retry-queue/process', { method: 'POST', body: '{}' });
}

export function requeueSentinelDlqJob(dlqId: string) {
  return sentinelAdminFetch<{ ok: true; snapshot: SentinelDashboardSnapshotView }>(
    `/api/admin/sentinel/dlq/${encodeURIComponent(dlqId)}/requeue`,
    { method: 'POST', body: '{}' }
  );
}
