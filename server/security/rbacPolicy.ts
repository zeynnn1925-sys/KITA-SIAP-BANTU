export const RBAC_ENFORCEMENT_MODE = 'CANDIDATE_OWNER_APPROVAL_REQUIRED' as const;

export type RbacRole =
  | 'owner'
  | 'administrator'
  | 'finance'
  | 'customer_service'
  | 'operations'
  | 'technician';

export type RbacPermission =
  | 'orders.read'
  | 'orders.create'
  | 'orders.edit'
  | 'orders.cancel'
  | 'orders.assign_technician'
  | 'orders.view_financials'
  | 'orders.payment_record'
  | 'orders.refund_approve'
  | 'tariffs.manage'
  | 'technicians.manage'
  | 'integrations.manage'
  | 'backups.manage'
  | 'audit.read'
  | 'users.manage_roles'
  | 'tech.task_update';

export interface RbacActorContext {
  userId: string;
  username: string;
  role: RbacRole;
  isActive: boolean;
  tokenSessionVersion: number;
  currentSessionVersion: number;
  assignedOrderId?: string;
}

export class RbacAuthorizationError extends Error {
  readonly statusCode: 401 | 403;
  readonly code: string;

  constructor(message: string, statusCode: 401 | 403, code: string) {
    super(message);
    this.name = 'RbacAuthorizationError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const ALL_RBAC_ROLES: readonly RbacRole[] = [
  'owner',
  'administrator',
  'finance',
  'customer_service',
  'operations',
  'technician',
];

export const ALL_RBAC_PERMISSIONS: readonly RbacPermission[] = [
  'orders.read',
  'orders.create',
  'orders.edit',
  'orders.cancel',
  'orders.assign_technician',
  'orders.view_financials',
  'orders.payment_record',
  'orders.refund_approve',
  'tariffs.manage',
  'technicians.manage',
  'integrations.manage',
  'backups.manage',
  'audit.read',
  'users.manage_roles',
  'tech.task_update',
];

/**
 * Candidate Permission Matrix pending explicit owner sign-off (Phase 3 / OWNER_DECISIONS_REQUIRED.md).
 * Principles:
 * - Least privilege: CS cannot record refunds or manage backups/integrations.
 * - Finance cannot alter technicians/tariffs or cancel jobs unilaterally.
 * - Operations (dispatcher) assigns technicians & updates schedule without viewing/recording refunds.
 * - Technician is strictly isolated to assigned task execution (no financials).
 * - Administrator has broad ops control but cannot promote/demote owner or manage owner-level roles.
 */
export const CANDIDATE_ROLE_PERMISSIONS: Readonly<
  Record<RbacRole, ReadonlySet<RbacPermission>>
> = {
  owner: new Set<RbacPermission>(ALL_RBAC_PERMISSIONS),
  administrator: new Set<RbacPermission>([
    'orders.read',
    'orders.create',
    'orders.edit',
    'orders.cancel',
    'orders.assign_technician',
    'orders.view_financials',
    'orders.payment_record',
    'tariffs.manage',
    'technicians.manage',
    'integrations.manage',
    'audit.read',
    'users.manage_roles',
  ]),
  finance: new Set<RbacPermission>([
    'orders.read',
    'orders.view_financials',
    'orders.payment_record',
    'orders.refund_approve',
    'audit.read',
  ]),
  customer_service: new Set<RbacPermission>([
    'orders.read',
    'orders.create',
    'orders.edit',
    'orders.assign_technician',
  ]),
  operations: new Set<RbacPermission>([
    'orders.read',
    'orders.edit',
    'orders.assign_technician',
    'technicians.manage',
  ]),
  technician: new Set<RbacPermission>(['tech.task_update']),
};

export function isOperatorSessionValid(
  actor: RbacActorContext | null | undefined
): actor is RbacActorContext {
  if (!actor) return false;
  if (!actor.userId || actor.userId.trim() === '') return false;
  if (!actor.isActive) return false;
  if (!ALL_RBAC_ROLES.includes(actor.role)) return false;
  if (
    !Number.isInteger(actor.tokenSessionVersion) ||
    !Number.isInteger(actor.currentSessionVersion) ||
    actor.tokenSessionVersion !== actor.currentSessionVersion
  ) {
    return false;
  }
  return true;
}

export function hasPermission(
  actor: RbacActorContext | null | undefined,
  permission: RbacPermission
): boolean {
  if (!isOperatorSessionValid(actor)) {
    return false;
  }
  const grantSet = CANDIDATE_ROLE_PERMISSIONS[actor.role];
  if (!grantSet) return false;
  return grantSet.has(permission);
}

export function assertAuthorized(
  actor: RbacActorContext | null | undefined,
  permission: RbacPermission,
  options?: { targetOrderId?: string }
): RbacActorContext {
  if (!actor || !actor.userId) {
    throw new RbacAuthorizationError(
      'Autentikasi diperlukan sebelum mengakses sumber daya ini.',
      401,
      'AUTH_REQUIRED'
    );
  }
  if (!actor.isActive) {
    throw new RbacAuthorizationError(
      'Akun operator telah dinonaktifkan.',
      401,
      'ACCOUNT_DISABLED'
    );
  }
  if (actor.tokenSessionVersion !== actor.currentSessionVersion) {
    throw new RbacAuthorizationError(
      'Sesi telah dicabut atau kedaluwarsa. Silakan login ulang.',
      401,
      'SESSION_REVOKED'
    );
  }

  if (!ALL_RBAC_ROLES.includes(actor.role)) {
    throw new RbacAuthorizationError(
      'Role operator tidak dikenal (fail-closed deny).',
      403,
      'UNKNOWN_ROLE'
    );
  }

  if (actor.role === 'technician' && options?.targetOrderId) {
    if (actor.assignedOrderId !== options.targetOrderId) {
      throw new RbacAuthorizationError(
        'Teknisi hanya boleh mengakses order yang ditugaskan kepadanya.',
        403,
        'TECH_ORDER_SCOPE_VIOLATION'
      );
    }
  }

  const allowed = CANDIDATE_ROLE_PERMISSIONS[actor.role].has(permission);
  if (!allowed) {
    throw new RbacAuthorizationError(
      `Akses ditolak: role "${actor.role}" tidak memiliki izin "${permission}".`,
      403,
      'PERMISSION_DENIED'
    );
  }

  return actor;
}

export interface RoleAssignmentRequest {
  actingActor: RbacActorContext | null | undefined;
  targetUserId: string;
  targetCurrentRole: RbacRole;
  nextRole: RbacRole;
}

/**
 * Enforces anti-privilege-escalation rules:
 * 1. Actor must hold `users.manage_roles` (only owner or administrator).
 * 2. Actor cannot modify or elevate their own role.
 * 3. Only `owner` may assign the `owner` role or alter an existing `owner`.
 * 4. Unknown roles are always rejected.
 */
export function assertRoleAssignmentAllowed(req: RoleAssignmentRequest): void {
  const actor = assertAuthorized(req.actingActor, 'users.manage_roles');

  if (!ALL_RBAC_ROLES.includes(req.nextRole)) {
    throw new RbacAuthorizationError(
      `Role target "${req.nextRole}" tidak valid.`,
      403,
      'INVALID_TARGET_ROLE'
    );
  }

  if (actor.userId === req.targetUserId) {
    throw new RbacAuthorizationError(
      'Operator dilarang mengubah atau menaikkan role akunnya sendiri.',
      403,
      'SELF_ROLE_MODIFICATION_FORBIDDEN'
    );
  }

  if (actor.role !== 'owner') {
    if (req.nextRole === 'owner') {
      throw new RbacAuthorizationError(
        'Hanya Owner yang berwenang menetapkan role Owner.',
        403,
        'PRIVILEGE_ESCALATION_BLOCKED'
      );
    }
    if (req.targetCurrentRole === 'owner') {
      throw new RbacAuthorizationError(
        'Hanya Owner yang berwenang mengubah akun dengan role Owner.',
        403,
        'OWNER_PROTECTED'
      );
    }
    if (req.nextRole === 'administrator' && actor.role !== 'administrator') {
      throw new RbacAuthorizationError(
        'Tidak berwenang mengangkat Administrator.',
        403,
        'PRIVILEGE_ESCALATION_BLOCKED'
      );
    }
  }
}

export function buildRbacAuditEvent(params: {
  actor: RbacActorContext;
  action: 'RBAC_ROLE_CHANGED' | 'RBAC_ACCESS_DENIED' | 'RBAC_USER_REVOKED';
  targetId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}) {
  return {
    eventAt: new Date().toISOString(),
    entityType: 'rbac_security',
    entityId: params.targetId,
    action: params.action,
    actor: `${params.actor.username} (${params.actor.role})`,
    summary: params.summary,
    payload: {
      actorUserId: params.actor.userId,
      actorRole: params.actor.role,
      ...params.metadata,
    } as Record<string, unknown>,
  };
}
