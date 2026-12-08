import type { DatabaseSync } from 'node:sqlite';
import {
  appendSentinelAuditTrail,
  getSentinelPolicyValue,
  setSentinelPolicyValue,
} from './sentinelStore.ts';
import type {
  SentinelAllowedActionKey,
  SentinelForbiddenActionKey,
  SentinelSeverity,
} from './sentinelTypes.ts';

export const FORBIDDEN_AI_OPERATIONS: readonly SentinelForbiddenActionKey[] = [
  'drop_database',
  'destructive_migration',
  'alter_financial_balance',
  'modify_payment_status',
  'modify_admin_role',
  'delete_audit_log',
  'rotate_prod_credentials',
  'disable_security_controls',
  'deploy_production',
  'mutate_or_delete_customer_data',
];

export interface RemediationPolicySpec {
  actionKey: SentinelAllowedActionKey;
  label: string;
  allowedSeverities: readonly SentinelSeverity[];
  requiresAdminApproval: boolean;
  timeoutMs: number;
  maxAttemptsPerIncident: number;
  description: string;
}

export const ALLOWLISTED_REMEDIATIONS: Readonly<
  Record<SentinelAllowedActionKey, RemediationPolicySpec>
> = {
  none: {
    actionKey: 'none',
    label: 'Observasi & Eskalasi Saja',
    allowedSeverities: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    requiresAdminApproval: false,
    timeoutMs: 1000,
    maxAttemptsPerIncident: 1,
    description: 'Tidak ada tindakan otomatis; catat bukti dan beri tahu admin bila perlu.',
  },
  retry_sheets_sync: {
    actionKey: 'retry_sheets_sync',
    label: 'Ulangi Sinkronisasi Google Sheets',
    allowedSeverities: ['LOW', 'MEDIUM'],
    requiresAdminApproval: false,
    timeoutMs: 6000,
    maxAttemptsPerIncident: 2,
    description: 'Mengulang antrean mirror Google Sheets yang tertunda/gagal dengan batas percobaan aman.',
  },
  clear_safe_runtime_cache: {
    actionKey: 'clear_safe_runtime_cache',
    label: 'Bersihkan Cache Runtime Aman',
    allowedSeverities: ['LOW', 'MEDIUM'],
    requiresAdminApproval: false,
    timeoutMs: 3000,
    maxAttemptsPerIncident: 2,
    description: 'Membersihkan bucket rate-limiter kedaluwarsa & cache sementara non-kredensial.',
  },
  reconnect_sqlite_check: {
    actionKey: 'reconnect_sqlite_check',
    label: 'Verifikasi Koneksi & Integritas SQLite',
    allowedSeverities: ['LOW', 'MEDIUM'],
    requiresAdminApproval: false,
    timeoutMs: 5000,
    maxAttemptsPerIncident: 2,
    description: 'Memeriksa koneksi SQLite, menjalankan PRAGMA quick_check, dan WAL checkpoint pasif.',
  },
  isolate_sheets_background_job: {
    actionKey: 'isolate_sheets_background_job',
    label: 'Isolasi Worker Google Sheets Sementara',
    allowedSeverities: ['MEDIUM', 'HIGH'],
    requiresAdminApproval: false,
    timeoutMs: 4000,
    maxAttemptsPerIncident: 2,
    description: 'Membuka circuit breaker sinkronisasi Google Sheets agar gangguan eksternal tidak membebani transaksi order.',
  },
  activate_safe_fallback_mode: {
    actionKey: 'activate_safe_fallback_mode',
    label: 'Aktifkan Mode Fallback Aman',
    allowedSeverities: ['MEDIUM', 'HIGH'],
    requiresAdminApproval: false,
    timeoutMs: 3000,
    maxAttemptsPerIncident: 2,
    description: 'Mengaktifkan mode fallback teruji (antrean lokal) sambil menjaga portal booking & kasir tetap berjalan.',
  },
  verify_backup_and_cleanup_snapshots: {
    actionKey: 'verify_backup_and_cleanup_snapshots',
    label: 'Verifikasi Integritas & Bersihkan Snapshot Usang',
    allowedSeverities: ['LOW', 'MEDIUM'],
    requiresAdminApproval: false,
    timeoutMs: 6000,
    maxAttemptsPerIncident: 2,
    description: 'Menjalankan verifikasi readiness cadangan lokal dan membersihkan snapshot pra-restore > 7 hari.',
  },
  drain_retry_queue: {
    actionKey: 'drain_retry_queue',
    label: 'Proses Antrean Retry Terkendali',
    allowedSeverities: ['LOW', 'MEDIUM'],
    requiresAdminApproval: false,
    timeoutMs: 6000,
    maxAttemptsPerIncident: 2,
    description: 'Menjalankan siklus antrean retry Sentinel dengan exponential backoff dan pemindahan ke DLQ bila habis.',
  },
  quarantine_suspicious_actor: {
    actionKey: 'quarantine_suspicious_actor',
    label: 'Karantina Akses Aktor Mencurigakan',
    allowedSeverities: ['HIGH', 'CRITICAL'],
    requiresAdminApproval: true,
    timeoutMs: 4000,
    maxAttemptsPerIncident: 1,
    description: 'Mengisolasi pola permintaan bermasalah dan menandai komponen terdampak (memerlukan persetujuan admin).',
  },
  enable_strict_lockdown_mode: {
    actionKey: 'enable_strict_lockdown_mode',
    label: 'Aktifkan Mode Lockdown Keamanan Ketat',
    allowedSeverities: ['HIGH', 'CRITICAL'],
    requiresAdminApproval: true,
    timeoutMs: 4000,
    maxAttemptsPerIncident: 1,
    description: 'Membatasi operasi non-esensial dan meningkatkan pengawasan RBAC/API saat insiden HIGH/CRITICAL.',
  },
  execute_backup_recovery_drill: {
    actionKey: 'execute_backup_recovery_drill',
    label: 'Simulasi Recovery Terisolasi',
    allowedSeverities: ['MEDIUM', 'HIGH', 'CRITICAL'],
    requiresAdminApproval: true,
    timeoutMs: 10000,
    maxAttemptsPerIncident: 2,
    description: 'Menjalankan simulasi pemulihan cadangan pada direktori sementara terisolasi tanpa menyentuh DB aktif.',
  },
};

export function isKillSwitchEnvForced(): boolean {
  return process.env.KSB_SENTINEL_KILL_SWITCH === '1';
}

export function isKillSwitchActive(db?: DatabaseSync): boolean {
  if (isKillSwitchEnvForced()) return true;
  try {
    return getSentinelPolicyValue('kill_switch_active', db) === 'true';
  } catch {
    return false;
  }
}

export function setKillSwitchState(
  active: boolean,
  actor: string,
  reason: string,
  db?: DatabaseSync
): boolean {
  setSentinelPolicyValue('kill_switch_active', active ? 'true' : 'false', actor, db);
  appendSentinelAuditTrail({
    actor,
    eventType: active ? 'SENTINEL_KILL_SWITCH_ENABLED' : 'SENTINEL_KILL_SWITCH_DISABLED',
    targetId: 'kill_switch_active',
    summary: active
      ? `Kill switch KSB Sentinel diaktifkan oleh ${actor}: auto-remediation dihentikan.`
      : `Kill switch KSB Sentinel dinonaktifkan oleh ${actor}: auto-remediation aman diizinkan kembali.`,
    payload: { active, reason },
    alsoWriteCoreAudit: true,
    db,
  });
  return isKillSwitchActive(db);
}

export function isSafeFallbackModeActive(db?: DatabaseSync): boolean {
  try {
    return getSentinelPolicyValue('safe_fallback_mode', db) === 'true';
  } catch {
    return false;
  }
}

export function isStrictLockdownActive(db?: DatabaseSync): boolean {
  try {
    return getSentinelPolicyValue('strict_lockdown_mode', db) === 'true';
  } catch {
    return false;
  }
}

export interface PolicyDecision {
  allowed: boolean;
  requiresAdminApproval: boolean;
  policyCode:
    | 'AUTO_ALLOWED'
    | 'ADMIN_APPROVAL_REQUIRED'
    | 'FORBIDDEN_OPERATION'
    | 'UNKNOWN_ACTION'
    | 'KILL_SWITCH_ACTIVE'
    | 'SEVERITY_DISALLOWED'
    | 'MAX_ATTEMPTS_EXCEEDED'
    | 'INSUFFICIENT_EVIDENCE'
    | 'NO_OP';
  reason: string;
  spec: RemediationPolicySpec | null;
}

export function isForbiddenAction(actionKey: string): boolean {
  const normalized = String(actionKey ?? '').trim().toLowerCase();
  if ((FORBIDDEN_AI_OPERATIONS as readonly string[]).includes(normalized)) {
    return true;
  }
  return /(drop_db|drop_database|delete_audit|truncate|destructive|alter_balance|payment_override|modify_role|escalate|disable_auth|disable_security|deploy_prod|delete_customer)/i.test(
    normalized
  );
}

export function evaluateRemediationPolicy(params: {
  actionKey: string;
  severity: SentinelSeverity;
  priorAttempts: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_EVIDENCE';
  isAdminApproved?: boolean;
  db?: DatabaseSync;
}): PolicyDecision {
  const action = String(params.actionKey ?? '').trim();

  if (isForbiddenAction(action)) {
    return {
      allowed: false,
      requiresAdminApproval: false,
      policyCode: 'FORBIDDEN_OPERATION',
      reason: `Tindakan "${action}" termasuk operasi terlarang bagi AI KSB Sentinel (batas keamanan mutlak).`,
      spec: null,
    };
  }

  const spec = (ALLOWLISTED_REMEDIATIONS as Record<string, RemediationPolicySpec>)[action];
  if (!spec) {
    return {
      allowed: false,
      requiresAdminApproval: false,
      policyCode: 'UNKNOWN_ACTION',
      reason: `Tindakan "${action}" tidak terdaftar pada allowlist tindakan aman KSB Sentinel.`,
      spec: null,
    };
  }

  if (spec.actionKey === 'none') {
    return {
      allowed: false,
      requiresAdminApproval: params.severity === 'HIGH' || params.severity === 'CRITICAL',
      policyCode: 'NO_OP',
      reason: 'Tidak ada tindakan otomatis yang dijadwalkan; insiden menunggu tinjauan.',
      spec,
    };
  }

  if (params.priorAttempts >= spec.maxAttemptsPerIncident) {
    return {
      allowed: false,
      requiresAdminApproval: true,
      policyCode: 'MAX_ATTEMPTS_EXCEEDED',
      reason: `Batas percobaan otomatis (${spec.maxAttemptsPerIncident}x) untuk "${spec.actionKey}" sudah tercapai; eskalasi ke admin.`,
      spec,
    };
  }

  if (!spec.allowedSeverities.includes(params.severity) && !params.isAdminApproved) {
    return {
      allowed: false,
      requiresAdminApproval: true,
      policyCode: 'SEVERITY_DISALLOWED',
      reason: `Tindakan "${spec.actionKey}" tidak diizinkan otomatis untuk severity ${params.severity}.`,
      spec,
    };
  }

  // HIGH / CRITICAL never auto-remediate critical state/security actions without explicit admin approval
  if (
    !params.isAdminApproved &&
    (spec.requiresAdminApproval ||
      params.severity === 'HIGH' ||
      params.severity === 'CRITICAL')
  ) {
    return {
      allowed: false,
      requiresAdminApproval: true,
      policyCode: 'ADMIN_APPROVAL_REQUIRED',
      reason: `Severity ${params.severity} atau kategori tindakan "${spec.label}" mewajibkan persetujuan admin sebelum dieksekusi.`,
      spec,
    };
  }

  if (!params.isAdminApproved && isKillSwitchActive(params.db)) {
    return {
      allowed: false,
      requiresAdminApproval: true,
      policyCode: 'KILL_SWITCH_ACTIVE',
      reason: 'Kill switch KSB Sentinel aktif; auto-remediation dihentikan dan menunggu persetujuan admin.',
      spec,
    };
  }

  if (!params.isAdminApproved && params.confidence === 'INSUFFICIENT_EVIDENCE') {
    return {
      allowed: false,
      requiresAdminApproval: true,
      policyCode: 'INSUFFICIENT_EVIDENCE',
      reason: 'Bukti diagnosis belum mencukupi; tindakan otomatis ditahan hingga admin meninjau.',
      spec,
    };
  }

  return {
    allowed: true,
    requiresAdminApproval: false,
    policyCode: 'AUTO_ALLOWED',
    reason: `Tindakan "${spec.label}" lolos policy engine & allowlist untuk eksekusi aman.`,
    spec,
  };
}
