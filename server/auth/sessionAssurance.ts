import type { DatabaseSync } from 'node:sqlite';
import {
  isBetterAuthAssuranceSchemaAvailable,
  isBetterAuthSchemaAvailable,
} from '../db/migrations/phase5xAuthSqliteMigrations.ts';

export const REAUTH_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes

export type BetterAuthMethod =
  | 'password'
  | 'password_totp'
  | 'password_backup_code'
  | 'passkey'
  | 'passkey_totp'
  | 'passkey_backup_code'
  | 'unknown';

export interface LinkedOperatorIdentity {
  id: string;
  username: string;
  role: string;
  isActive: boolean;
  mfaRequired: boolean;
}

export interface SessionAssuranceEvaluation {
  authenticated: boolean;
  sessionValid: boolean;
  identityAllowed: boolean;
  identityDenyCode: string | null;
  userId: string;
  email: string | null;
  sessionId: string;
  authMethod: BetterAuthMethod;
  mfaEnabled: boolean;
  mfaRequired: boolean;
  mfaVerified: boolean;
  requiresMfaStepUp: boolean;
  mfaSatisfied: boolean;
  reauthenticatedAt: string | null;
  reauthFresh: boolean;
  linkedOperator: LinkedOperatorIdentity | null;
}

interface BaUserRow {
  id: string;
  email: string;
  twoFactorEnabled: number;
}

interface BaSessionRow {
  id: string;
  userId: string;
  expiresAt: string;
  token: string;
}

interface BaSessionAssuranceRow {
  sessionId: string;
  userId: string;
  authMethod: BetterAuthMethod;
  mfaVerified: number;
  mfaVerifiedAt: string | null;
  reauthenticatedAt: string;
  requiresMfaStepUp: number;
  updatedAt: string;
}

export function resolveLinkedOperatorIdentity(
  db: DatabaseSync,
  userId: string,
  email?: string | null
): LinkedOperatorIdentity | null {
  try {
    const rowByAuth = db
      .prepare(
        `SELECT id, username, role, is_active, mfa_required
         FROM operator_users
         WHERE auth_user_id = ?
         LIMIT 1`
      )
      .get(userId) as
      | {
          id: string;
          username: string;
          role: string;
          is_active: number;
          mfa_required: number;
        }
      | undefined;

    if (rowByAuth) {
      return {
        id: rowByAuth.id,
        username: rowByAuth.username,
        role: rowByAuth.role,
        isActive: rowByAuth.is_active === 1,
        mfaRequired: rowByAuth.mfa_required !== 0,
      };
    }

    if (email && email.trim()) {
      const rowByEmail = db
        .prepare(
          `SELECT id, username, role, is_active, mfa_required
           FROM operator_users
           WHERE lower(email) = lower(?)
           LIMIT 1`
        )
        .get(email.trim()) as
        | {
            id: string;
            username: string;
            role: string;
            is_active: number;
            mfa_required: number;
          }
        | undefined;
      if (rowByEmail) {
        return {
          id: rowByEmail.id,
          username: rowByEmail.username,
          role: rowByEmail.role,
          isActive: rowByEmail.is_active === 1,
          mfaRequired: rowByEmail.mfa_required !== 0,
        };
      }
    }
  } catch {
    // operator_users link columns may not exist prior to 015
  }
  return null;
}

export function evaluateIdentityAccess(
  userRow: BaUserRow | undefined,
  linkedOp: LinkedOperatorIdentity | null
): { allowed: boolean; code: string | null } {
  if (!userRow) {
    return { allowed: false, code: 'USER_NOT_FOUND' };
  }
  if (linkedOp && !linkedOp.isActive) {
    return { allowed: false, code: 'ACCOUNT_DISABLED' };
  }
  if (linkedOp && linkedOp.role === 'technician') {
    return { allowed: false, code: 'TECHNICIAN_ROLE_FORBIDDEN' };
  }
  return { allowed: true, code: null };
}

export function isMfaPolicyRequiredForUser(
  userRow: Pick<BaUserRow, 'twoFactorEnabled'>,
  linkedOp: LinkedOperatorIdentity | null
): boolean {
  if (userRow.twoFactorEnabled === 1) {
    return true;
  }
  return linkedOp ? linkedOp.mfaRequired : true;
}

export function recordSessionAssurance(
  db: DatabaseSync,
  params: {
    sessionId: string;
    userId: string;
    authMethod: Exclude<BetterAuthMethod, 'unknown'>;
    mfaVerified: boolean;
    requiresMfaStepUp: boolean;
    reauthenticatedAt?: string;
    mfaVerifiedAt?: string | null;
  }
): void {
  if (!isBetterAuthAssuranceSchemaAvailable(db)) {
    return;
  }
  const nowISO = new Date().toISOString();
  const reauthISO = params.reauthenticatedAt ?? nowISO;
  const mfaAtISO = params.mfaVerified ? (params.mfaVerifiedAt ?? nowISO) : null;

  db.prepare(
    `INSERT INTO "ba_session_assurance" (
      "sessionId", "userId", "authMethod", "mfaVerified", "mfaVerifiedAt",
      "reauthenticatedAt", "requiresMfaStepUp", "updatedAt"
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT("sessionId") DO UPDATE SET
      "userId" = excluded."userId",
      "authMethod" = excluded."authMethod",
      "mfaVerified" = excluded."mfaVerified",
      "mfaVerifiedAt" = excluded."mfaVerifiedAt",
      "reauthenticatedAt" = excluded."reauthenticatedAt",
      "requiresMfaStepUp" = excluded."requiresMfaStepUp",
      "updatedAt" = excluded."updatedAt"`
  ).run(
    params.sessionId,
    params.userId,
    params.authMethod,
    params.mfaVerified ? 1 : 0,
    mfaAtISO,
    reauthISO,
    params.requiresMfaStepUp ? 1 : 0,
    nowISO
  );
}

export function upgradeSessionAssuranceAfterTwoFactor(
  db: DatabaseSync,
  params: {
    sessionId: string;
    userId: string;
    factorKind: 'totp' | 'backup_code';
    previousAuthMethod?: BetterAuthMethod;
  }
): void {
  if (!isBetterAuthAssuranceSchemaAvailable(db)) {
    return;
  }
  const existing = db
    .prepare('SELECT "authMethod" FROM "ba_session_assurance" WHERE "sessionId" = ?')
    .get(params.sessionId) as { authMethod?: string } | undefined;

  const baseMethod = params.previousAuthMethod ?? existing?.authMethod ?? '';
  const isPasskeyOrigin = String(baseMethod).startsWith('passkey');
  const nextMethod: Exclude<BetterAuthMethod, 'unknown'> = isPasskeyOrigin
    ? params.factorKind === 'totp'
      ? 'passkey_totp'
      : 'passkey_backup_code'
    : params.factorKind === 'totp'
      ? 'password_totp'
      : 'password_backup_code';

  const nowISO = new Date().toISOString();
  recordSessionAssurance(db, {
    sessionId: params.sessionId,
    userId: params.userId,
    authMethod: nextMethod,
    mfaVerified: true,
    requiresMfaStepUp: false,
    reauthenticatedAt: nowISO,
    mfaVerifiedAt: nowISO,
  });
  // Keep Better Auth freshSessionMiddleware aligned with explicit 2FA factor verification
  db.prepare(
    'UPDATE "ba_session" SET "createdAt" = ?, "updatedAt" = ? WHERE id = ? AND "userId" = ?'
  ).run(nowISO, nowISO, params.sessionId, params.userId);
}

export function refreshSessionReauthentication(
  db: DatabaseSync,
  params: {
    sessionId: string;
    userId: string;
    elevateMfaVerified?: boolean;
  }
): void {
  if (!isBetterAuthAssuranceSchemaAvailable(db)) {
    return;
  }
  const nowISO = new Date().toISOString();
  const existing = db
    .prepare(
      'SELECT "authMethod", "mfaVerified", "mfaVerifiedAt", "requiresMfaStepUp" FROM "ba_session_assurance" WHERE "sessionId" = ?'
    )
    .get(params.sessionId) as BaSessionAssuranceRow | undefined;

  if (!existing) {
    const userRow = db
      .prepare('SELECT id, email, "twoFactorEnabled" FROM "ba_user" WHERE id = ?')
      .get(params.userId) as BaUserRow | undefined;
    const linked = userRow
      ? resolveLinkedOperatorIdentity(db, userRow.id, userRow.email)
      : null;
    const mfaReq = userRow ? isMfaPolicyRequiredForUser(userRow, linked) : true;
    recordSessionAssurance(db, {
      sessionId: params.sessionId,
      userId: params.userId,
      authMethod: 'password',
      mfaVerified: Boolean(params.elevateMfaVerified),
      requiresMfaStepUp: params.elevateMfaVerified ? false : mfaReq,
      reauthenticatedAt: nowISO,
      mfaVerifiedAt: params.elevateMfaVerified ? nowISO : null,
    });
  } else if (params.elevateMfaVerified) {
    const nextMethod: Exclude<BetterAuthMethod, 'unknown'> = String(
      existing.authMethod
    ).startsWith('passkey')
      ? 'passkey_totp'
      : 'password_totp';
    db.prepare(
      `UPDATE "ba_session_assurance"
       SET "authMethod" = ?,
           "mfaVerified" = 1,
           "mfaVerifiedAt" = COALESCE("mfaVerifiedAt", ?),
           "requiresMfaStepUp" = 0,
           "reauthenticatedAt" = ?,
           "updatedAt" = ?
       WHERE "sessionId" = ?`
    ).run(nextMethod, nowISO, nowISO, nowISO, params.sessionId);
  } else {
    db.prepare(
      `UPDATE "ba_session_assurance"
       SET "reauthenticatedAt" = ?,
           "updatedAt" = ?
       WHERE "sessionId" = ?`
    ).run(nowISO, nowISO, params.sessionId);
  }

  // Keep Better Auth freshSessionMiddleware aligned with explicit password/TOTP reauthentication
  db.prepare(
    'UPDATE "ba_session" SET "createdAt" = ?, "updatedAt" = ? WHERE id = ? AND "userId" = ?'
  ).run(nowISO, nowISO, params.sessionId, params.userId);
}

export function evaluateSessionAssurance(
  db: DatabaseSync,
  params: { sessionId: string; userId: string }
): SessionAssuranceEvaluation {
  if (!isBetterAuthSchemaAvailable(db)) {
    return {
      authenticated: false,
      sessionValid: false,
      identityAllowed: false,
      identityDenyCode: 'AUTH_SCHEMA_UNAVAILABLE',
      userId: params.userId,
      email: null,
      sessionId: params.sessionId,
      authMethod: 'unknown',
      mfaEnabled: false,
      mfaRequired: true,
      mfaVerified: false,
      requiresMfaStepUp: true,
      mfaSatisfied: false,
      reauthenticatedAt: null,
      reauthFresh: false,
      linkedOperator: null,
    };
  }

  const sessionRow = db
    .prepare('SELECT id, "userId", "expiresAt", token FROM "ba_session" WHERE id = ?')
    .get(params.sessionId) as BaSessionRow | undefined;

  const expiresMs = sessionRow ? Date.parse(sessionRow.expiresAt) : Number.NaN;
  const sessionValid = Boolean(
    sessionRow &&
      sessionRow.userId === params.userId &&
      Number.isFinite(expiresMs) &&
      expiresMs > Date.now()
  );

  const userRow = db
    .prepare('SELECT id, email, "twoFactorEnabled" FROM "ba_user" WHERE id = ?')
    .get(params.userId) as BaUserRow | undefined;

  const linkedOp = userRow
    ? resolveLinkedOperatorIdentity(db, userRow.id, userRow.email)
    : null;
  const identityCheck = evaluateIdentityAccess(userRow, linkedOp);
  const mfaEnabled = userRow?.twoFactorEnabled === 1;
  const mfaRequired = userRow ? isMfaPolicyRequiredForUser(userRow, linkedOp) : true;

  let assuranceRow: BaSessionAssuranceRow | undefined;
  if (isBetterAuthAssuranceSchemaAvailable(db)) {
    assuranceRow = db
      .prepare(
        `SELECT "sessionId", "userId", "authMethod", "mfaVerified", "mfaVerifiedAt",
                "reauthenticatedAt", "requiresMfaStepUp", "updatedAt"
         FROM "ba_session_assurance"
         WHERE "sessionId" = ? AND "userId" = ?`
      )
      .get(params.sessionId, params.userId) as BaSessionAssuranceRow | undefined;
  }

  const authMethod: BetterAuthMethod = assuranceRow?.authMethod ?? 'unknown';
  const mfaVerified = assuranceRow?.mfaVerified === 1;
  const requiresMfaStepUp = assuranceRow
    ? assuranceRow.requiresMfaStepUp === 1 || (mfaRequired && !mfaVerified)
    : mfaRequired;
  const mfaSatisfied = mfaVerified || !mfaRequired;

  const reauthMs = assuranceRow?.reauthenticatedAt
    ? Date.parse(assuranceRow.reauthenticatedAt)
    : Number.NaN;
  const reauthFresh =
    Number.isFinite(reauthMs) && Date.now() - reauthMs <= REAUTH_MAX_AGE_MS;

  return {
    authenticated: sessionValid && identityCheck.allowed,
    sessionValid,
    identityAllowed: identityCheck.allowed,
    identityDenyCode: identityCheck.code,
    userId: params.userId,
    email: userRow?.email ?? null,
    sessionId: params.sessionId,
    authMethod,
    mfaEnabled,
    mfaRequired,
    mfaVerified,
    requiresMfaStepUp,
    mfaSatisfied,
    reauthenticatedAt: assuranceRow?.reauthenticatedAt ?? null,
    reauthFresh,
    linkedOperator: linkedOp,
  };
}

export interface SensitiveAuthEndpointPolicy {
  requireMfaAssurance: boolean;
  requireFreshReauth: boolean;
  forbidDisableWhenMfaRequired?: boolean;
}

export function resolveSensitiveAuthPolicy(
  method: string,
  subPath: string,
  mfaAlreadyEnabled: boolean
): SensitiveAuthEndpointPolicy | null {
  const normalizedMethod = method.toUpperCase();
  const normalizedPath = subPath.toLowerCase();

  if (
    normalizedMethod === 'GET' &&
    (normalizedPath === '/passkey/list-user-passkeys' ||
      normalizedPath === '/list-sessions' ||
      normalizedPath === '/list-accounts')
  ) {
    return { requireMfaAssurance: true, requireFreshReauth: false };
  }

  if (
    (normalizedMethod === 'GET' && normalizedPath === '/passkey/generate-register-options') ||
    (normalizedMethod === 'POST' &&
      (normalizedPath === '/passkey/verify-registration' ||
        normalizedPath === '/passkey/delete-passkey' ||
        normalizedPath === '/passkey/update-passkey' ||
        normalizedPath === '/change-password' ||
        normalizedPath === '/change-email' ||
        normalizedPath === '/update-user' ||
        normalizedPath === '/delete-user' ||
        normalizedPath === '/unlink-account' ||
        normalizedPath === '/link-social' ||
        normalizedPath === '/revoke-session' ||
        normalizedPath === '/revoke-sessions' ||
        normalizedPath === '/revoke-other-sessions' ||
        normalizedPath === '/two-factor/generate-backup-codes'))
  ) {
    return { requireMfaAssurance: true, requireFreshReauth: true };
  }

  if (normalizedMethod === 'POST' && normalizedPath === '/two-factor/disable') {
    return {
      requireMfaAssurance: true,
      requireFreshReauth: true,
      forbidDisableWhenMfaRequired: true,
    };
  }

  if (
    normalizedMethod === 'POST' &&
    (normalizedPath === '/two-factor/enable' ||
      normalizedPath === '/two-factor/get-totp-uri')
  ) {
    return {
      requireMfaAssurance: mfaAlreadyEnabled,
      requireFreshReauth: true,
    };
  }

  return null;
}

export function checkSensitiveEndpointPolicy(
  evalResult: SessionAssuranceEvaluation,
  policy: SensitiveAuthEndpointPolicy
): { allowed: true } | { allowed: false; status: 401 | 403; code: string; error: string } {
  if (!evalResult.sessionValid) {
    return {
      allowed: false,
      status: 401,
      code: 'SESSION_INVALID',
      error: 'Sesi autentikasi tidak valid atau telah kedaluwarsa.',
    };
  }
  if (!evalResult.identityAllowed) {
    return {
      allowed: false,
      status: 403,
      code: evalResult.identityDenyCode ?? 'ACCOUNT_FORBIDDEN',
      error: 'Akun tidak memenuhi syarat akses autentikasi admin.',
    };
  }
  if (policy.forbidDisableWhenMfaRequired && evalResult.mfaRequired) {
    return {
      allowed: false,
      status: 403,
      code: 'MFA_POLICY_MANDATORY',
      error: 'Kebijakan keamanan KSB mewajibkan MFA tetap aktif pada akun ini.',
    };
  }
  if (policy.requireMfaAssurance && !evalResult.mfaSatisfied) {
    return {
      allowed: false,
      status: 403,
      code: 'MFA_ASSURANCE_REQUIRED',
      error:
        'Verifikasi MFA (TOTP atau recovery code) wajib diselesaikan sebelum melanjutkan.',
    };
  }
  if (policy.requireFreshReauth && !evalResult.reauthFresh) {
    return {
      allowed: false,
      status: 403,
      code: 'REAUTHENTICATION_REQUIRED',
      error:
        'Reautentikasi terbaru diperlukan sebelum melakukan perubahan keamanan sensitif.',
    };
  }
  return { allowed: true };
}
