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

export type SentinelSourceLayer =
  | 'frontend_react'
  | 'backend_express'
  | 'rest_api'
  | 'auth_session'
  | 'rbac'
  | 'sqlite_db'
  | 'postgres_db'
  | 'db_migration'
  | 'payment_invoice'
  | 'booking_order'
  | 'google_oauth'
  | 'google_sheets'
  | 'backup_dr'
  | 'cloud_run'
  | 'cloud_sql'
  | 'cloud_storage'
  | 'background_job';

export type SentinelSecurityCategory =
  | 'brute_force'
  | 'suspicious_login'
  | 'unauthorized_access'
  | 'privilege_escalation'
  | 'csrf_session_abuse'
  | 'rate_limit_exceeded'
  | 'sql_injection'
  | 'input_validation_failure'
  | 'data_integrity_anomaly'
  | 'suspicious_payment_modification'
  | 'secret_exposure'
  | 'backup_integrity_failure'
  | 'audit_log_tamper_attempt'
  | 'ai_prompt_injection';

export type SentinelAllowedActionKey =
  | 'none'
  | 'retry_sheets_sync'
  | 'clear_safe_runtime_cache'
  | 'reconnect_sqlite_check'
  | 'isolate_sheets_background_job'
  | 'activate_safe_fallback_mode'
  | 'verify_backup_and_cleanup_snapshots'
  | 'drain_retry_queue'
  | 'quarantine_suspicious_actor'
  | 'enable_strict_lockdown_mode'
  | 'execute_backup_recovery_drill';

export type SentinelForbiddenActionKey =
  | 'drop_database'
  | 'destructive_migration'
  | 'alter_financial_balance'
  | 'modify_payment_status'
  | 'modify_admin_role'
  | 'delete_audit_log'
  | 'rotate_prod_credentials'
  | 'disable_security_controls'
  | 'deploy_production'
  | 'mutate_or_delete_customer_data';

export type SentinelConfidenceLevel =
  | 'HIGH'
  | 'MEDIUM'
  | 'LOW'
  | 'INSUFFICIENT_EVIDENCE';

export interface SentinelAiDiagnosis {
  engine: 'forensic-rules' | 'gemini-4-hydrogen';
  aiStatus:
    | 'RULE_BASED_ONLY'
    | 'GEMINI_ENRICHED'
    | 'UNAVAILABLE_NO_KEY'
    | 'RATE_LIMITED'
    | 'BUDGET_EXCEEDED'
    | 'KILL_SWITCH_ACTIVE'
    | 'UPSTREAM_ERROR';
  rootCause: string;
  confidence: SentinelConfidenceLevel;
  severityRecommendation: SentinelSeverity;
  businessImpact: string;
  canAutoRemediate: boolean;
  recommendedAction: SentinelAllowedActionKey;
  reasoningSummary: string;
  evidenceCitations: string[];
  promptInjectionDetected: boolean;
  insufficientEvidenceReason?: string;
  upstreamErrorCode?: string;
}

export interface SentinelIncidentRecord {
  id: string;
  fingerprint: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  status: SentinelIncidentStatus;
  severity: SentinelSeverity;
  sourceLayer: SentinelSourceLayer;
  affectedModule: string;
  errorCode: string | null;
  errorDescription: string;
  occurrenceCount: number;
  lastSeenAt: string;
  requestId: string | null;
  evidence: Record<string, unknown>;
  rootCause: string;
  businessImpact: string;
  aiDiagnosis: SentinelAiDiagnosis;
  actionTaken: string;
  verificationResult: 'NOT_RUN' | 'PASSED' | 'FAILED';
  rollbackStatus: 'NOT_NEEDED' | 'SUCCEEDED' | 'FAILED';
  adminActionRequired: boolean;
  approvedBy: string | null;
  approvedAt: string | null;
}

export interface SentinelSecurityAlertRecord {
  id: string;
  incidentId: string | null;
  createdAt: string;
  category: SentinelSecurityCategory;
  severity: SentinelSeverity;
  actorIp: string | null;
  actorUsername: string | null;
  path: string | null;
  summary: string;
  evidence: Record<string, unknown>;
  blocked: boolean;
  acknowledged: boolean;
}

export interface SentinelRemediationActionRecord {
  id: string;
  incidentId: string;
  createdAt: string;
  completedAt: string | null;
  actionKey: string;
  severity: SentinelSeverity;
  mode:
    | 'AUTO'
    | 'ADMIN_APPROVED'
    | 'REJECTED'
    | 'BLOCKED_BY_POLICY'
    | 'BLOCKED_KILL_SWITCH';
  requestedBy: string;
  approvedBy: string | null;
  status:
    | 'PENDING_APPROVAL'
    | 'EXECUTING'
    | 'VERIFIED'
    | 'ROLLED_BACK'
    | 'FAILED'
    | 'DENIED';
  attemptNumber: number;
  timeoutMs: number;
  beforeState: Record<string, unknown>;
  afterState: Record<string, unknown> | null;
  verificationDetail: string | null;
  rollbackDetail: string | null;
  errorMessage: string | null;
}

export interface SentinelNotificationRecord {
  id: string;
  incidentId: string | null;
  createdAt: string;
  channel: 'in_app' | 'email' | 'telegram' | 'webhook';
  deliveryStatus:
    | 'DELIVERED'
    | 'QUEUED'
    | 'SKIPPED_UNAPPROVED'
    | 'FAILED';
  title: string;
  severity: SentinelSeverity;
  affectedModule: string;
  operationalImpact: string;
  aiActionSummary: string;
  resolutionStatus: string;
  incidentLink: string;
  readAt: string | null;
}

export interface SentinelRetryJobRecord {
  id: string;
  jobType: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'processing' | 'completed' | 'dead_letter';
  attempts: number;
  maxAttempts: number;
  nextRetryAt: string;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SentinelDeadLetterRecord {
  id: string;
  originalJobId: string;
  jobType: string;
  payload: Record<string, unknown>;
  attempts: number;
  finalError: string;
  movedAt: string;
  requeuedAt: string | null;
}

export interface SentinelAuditTrailRecord {
  id: number;
  eventAt: string;
  actor: string;
  eventType: string;
  targetId: string;
  summary: string;
  payload: Record<string, unknown>;
}

export type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerStatus {
  name: string;
  state: CircuitBreakerState;
  consecutiveFailures: number;
  failureThreshold: number;
  cooldownMs: number;
  openedAt: string | null;
  lastFailureAt: string | null;
  lastError: string | null;
}

export interface SentinelDashboardSnapshot {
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
  circuitBreakers: CircuitBreakerStatus[];
  incidents: SentinelIncidentRecord[];
  securityAlerts: SentinelSecurityAlertRecord[];
  remediations: SentinelRemediationActionRecord[];
  notifications: SentinelNotificationRecord[];
  retryQueue: SentinelRetryJobRecord[];
  deadLetterQueue: SentinelDeadLetterRecord[];
  auditTrail: SentinelAuditTrailRecord[];
}
