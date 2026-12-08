import { describe, expect, it } from 'vitest';
import {
  ALL_RBAC_PERMISSIONS,
  assertAuthorized,
  assertRoleAssignmentAllowed,
  buildRbacAuditEvent,
  hasPermission,
  isOperatorSessionValid,
  RBAC_ENFORCEMENT_MODE,
  RbacAuthorizationError,
  type RbacActorContext,
} from '../../server/security/rbacPolicy.ts';

function makeActor(overrides: Partial<RbacActorContext>): RbacActorContext {
  return {
    userId: 'usr-1',
    username: 'operator',
    role: 'customer_service',
    isActive: true,
    tokenSessionVersion: 1,
    currentSessionVersion: 1,
    ...overrides,
  };
}

describe('Phase 3 Multi-Operator RBAC Policy Module (GAP-10 — Candidate Policy)', () => {
  it('remains in candidate owner-approval mode without altering active single-passcode routes', () => {
    expect(RBAC_ENFORCEMENT_MODE).toBe('CANDIDATE_OWNER_APPROVAL_REQUIRED');
  });

  it('enforces permission matrix across Owner, Administrator, Finance, CS, Operations, and Technician', () => {
    const owner = makeActor({ userId: 'u-owner', role: 'owner' });
    const admin = makeActor({ userId: 'u-admin', role: 'administrator' });
    const finance = makeActor({ userId: 'u-fin', role: 'finance' });
    const cs = makeActor({ userId: 'u-cs', role: 'customer_service' });
    const ops = makeActor({ userId: 'u-ops', role: 'operations' });
    const tech = makeActor({
      userId: 'u-tech',
      role: 'technician',
      assignedOrderId: 'ord-100',
    });

    // Owner has all 15 permissions
    for (const perm of ALL_RBAC_PERMISSIONS) {
      expect(hasPermission(owner, perm)).toBe(true);
    }

    // Finance can approve refunds and record payments, but cannot manage tariffs or backups
    expect(hasPermission(finance, 'orders.refund_approve')).toBe(true);
    expect(hasPermission(finance, 'orders.payment_record')).toBe(true);
    expect(hasPermission(finance, 'tariffs.manage')).toBe(false);
    expect(hasPermission(finance, 'backups.manage')).toBe(false);

    // CS can create/edit/assign orders, but cannot approve refunds, cancel, manage tariffs, or backups
    expect(hasPermission(cs, 'orders.create')).toBe(true);
    expect(hasPermission(cs, 'orders.assign_technician')).toBe(true);
    expect(hasPermission(cs, 'orders.refund_approve')).toBe(false);
    expect(hasPermission(cs, 'orders.cancel')).toBe(false);
    expect(hasPermission(cs, 'backups.manage')).toBe(false);
    expect(() => assertAuthorized(cs, 'orders.refund_approve')).toThrow(
      RbacAuthorizationError
    );

    // Operations (dispatcher) can assign technicians and manage technician roster, not refund/cancel/backups
    expect(hasPermission(ops, 'technicians.manage')).toBe(true);
    expect(hasPermission(ops, 'orders.assign_technician')).toBe(true);
    expect(hasPermission(ops, 'orders.refund_approve')).toBe(false);

    // Administrator cannot approve refunds or export backups without owner elevation
    expect(hasPermission(admin, 'orders.cancel')).toBe(true);
    expect(hasPermission(admin, 'backups.manage')).toBe(false);
    expect(hasPermission(admin, 'orders.refund_approve')).toBe(false);

    // Technician is scoped to own assigned order only
    expect(
      assertAuthorized(tech, 'tech.task_update', { targetOrderId: 'ord-100' }).userId
    ).toBe('u-tech');
    expect(() =>
      assertAuthorized(tech, 'tech.task_update', { targetOrderId: 'ord-999' })
    ).toThrow(/hanya boleh mengakses order yang ditugaskan/);
    expect(hasPermission(tech, 'orders.view_financials')).toBe(false);
  });

  it('denies disabled accounts, revoked session versions, missing actors, and unknown roles (fail-closed)', () => {
    expect(() => assertAuthorized(null, 'orders.read')).toThrow(
      RbacAuthorizationError
    );

    const disabled = makeActor({ role: 'owner', isActive: false });
    expect(isOperatorSessionValid(disabled)).toBe(false);
    expect(() => assertAuthorized(disabled, 'orders.read')).toThrow(/dinonaktifkan/);

    const revoked = makeActor({
      role: 'owner',
      tokenSessionVersion: 1,
      currentSessionVersion: 2,
    });
    expect(isOperatorSessionValid(revoked)).toBe(false);
    expect(() => assertAuthorized(revoked, 'orders.read')).toThrow(/Sesi telah dicabut/);

    const unknownRole = makeActor({ role: 'super_root' as never });
    expect(hasPermission(unknownRole, 'orders.read')).toBe(false);
    expect(() => assertAuthorized(unknownRole, 'orders.read')).toThrow(/fail-closed/);
  });

  it('blocks privilege escalation: self-promotion, administrator promoting to owner, and non-owner altering owner', () => {
    const admin = makeActor({ userId: 'u-admin', role: 'administrator' });
    const owner = makeActor({ userId: 'u-owner', role: 'owner' });
    const cs = makeActor({ userId: 'u-cs', role: 'customer_service' });

    // Admin cannot elevate self
    expect(() =>
      assertRoleAssignmentAllowed({
        actingActor: admin,
        targetUserId: 'u-admin',
        targetCurrentRole: 'administrator',
        nextRole: 'owner',
      })
    ).toThrow(/sendiri/);

    // Admin cannot promote another user to owner
    expect(() =>
      assertRoleAssignmentAllowed({
        actingActor: admin,
        targetUserId: 'u-cs',
        targetCurrentRole: 'customer_service',
        nextRole: 'owner',
      })
    ).toThrow(/Hanya Owner/);

    // Admin cannot demote an existing owner
    expect(() =>
      assertRoleAssignmentAllowed({
        actingActor: admin,
        targetUserId: 'u-owner',
        targetCurrentRole: 'owner',
        nextRole: 'customer_service',
      })
    ).toThrow(/mengubah akun dengan role Owner/);

    // CS cannot manage roles at all
    expect(() =>
      assertRoleAssignmentAllowed({
        actingActor: cs,
        targetUserId: 'u-ops',
        targetCurrentRole: 'operations',
        nextRole: 'administrator',
      })
    ).toThrow(/tidak memiliki izin/);

    // Valid admin role assignment (CS -> Operations) succeeds and builds audit payload
    expect(() =>
      assertRoleAssignmentAllowed({
        actingActor: admin,
        targetUserId: 'u-cs',
        targetCurrentRole: 'customer_service',
        nextRole: 'operations',
      })
    ).not.toThrow();

    // Owner can assign administrator
    expect(() =>
      assertRoleAssignmentAllowed({
        actingActor: owner,
        targetUserId: 'u-cs',
        targetCurrentRole: 'customer_service',
        nextRole: 'administrator',
      })
    ).not.toThrow();

    const auditEvt = buildRbacAuditEvent({
      actor: owner,
      action: 'RBAC_ROLE_CHANGED',
      targetId: 'u-cs',
      summary: 'Ubah role u-cs menjadi administrator',
      metadata: { from: 'customer_service', to: 'administrator' },
    });
    expect(auditEvt.entityType).toBe('rbac_security');
    expect(auditEvt.action).toBe('RBAC_ROLE_CHANGED');
    expect(auditEvt.payload.to).toBe('administrator');
  });
});
