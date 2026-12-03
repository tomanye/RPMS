import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type {
  AdminModuleKey,
  AuditActionType,
  AuditLogEntry,
  OrgScopeLevel,
  PermissionAction,
  PermissionsJsonPayload,
  UserAccount,
} from '../src/types/admin.ts';
import type { EnterpriseDataStore } from './seedData.ts';

export interface AuthenticatedContext {
  user: UserAccount;
  permissions: Record<AdminModuleKey, PermissionAction[]>;
  scopeLevel: OrgScopeLevel;
  scopedOrgUnitIds: string[];
  activeDelegations: PermissionsJsonPayload['activeDelegations'];
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function computeEffectiveAuthContext(
  store: EnterpriseDataStore,
  requestedUserId?: string
): AuthenticatedContext {
  const fallbackUser = store.users[0];
  const foundUser = requestedUserId
    ? store.users.find((u) => u.id === requestedUserId || u.username === requestedUserId)
    : undefined;
  const user = foundUser && foundUser.isActive && !foundUser.isLocked ? foundUser : fallbackUser;

  const modules: AdminModuleKey[] = [
    'BalancedScorecard',
    'StrategyMaps',
    'Cascading',
    'KpiTracking',
    'InitiativesRisks',
    'PlanImport',
    'Appraisals',
    'ResultAcceptance',
    'ContinuousReview',
    'Pip',
    'Feedback360',
    'CandidatePromotion',
    'BscEligibility',
    'AnalyticsInsights',
    'OrgStructure',
    'MiniHrm',
    'Branch',
    'Department',
    'Team',
    'JobTitle',
    'ApprovalHub',
    'EngagementHub',
    'Governance',
    'Delegation',
    'Account',
    'PlatformOps',
    'Settings',
    'Audit',
  ];

  const permissions = modules.reduce((acc, mod) => {
    acc[mod] = [];
    return acc;
  }, {} as Record<AdminModuleKey, PermissionAction[]>);

  const addPerms = (mod: AdminModuleKey, actions: PermissionAction[]) => {
    const existing = new Set(permissions[mod]);
    for (const a of actions) existing.add(a);
    permissions[mod] = Array.from(existing);
  };

  for (const roleName of user.roles) {
    const role = store.roles.find((r) => r.name === roleName);
    if (!role) continue;
    for (const mod of modules) {
      addPerms(mod, role.permissions[mod] ?? []);
    }
  }

  if (user.customPermissions) {
    for (const mod of modules) {
      const custom = user.customPermissions[mod];
      if (custom) addPerms(mod, custom);
    }
  }

  // Merge active, non-expired acting delegations granted to this user
  const todayGc = new Date().toISOString().slice(0, 10);
  const activeDelegations: PermissionsJsonPayload['activeDelegations'] = [];
  const combinedScopes = new Set(user.scopedOrgUnitIds);
  let effectiveScopeLevel: OrgScopeLevel = user.scopeLevel;

  const scopeRank: Record<OrgScopeLevel, number> = {
    Self: 1,
    Team: 2,
    Department: 3,
    Directorate: 4,
    Branch: 5,
    MultiBranch: 6,
    OrganizationWide: 7,
  };

  for (const del of store.delegations) {
    if (
      del.delegateeUserId === user.id &&
      del.status === 'Active' &&
      del.startDateGc <= todayGc &&
      del.endDateGc >= todayGc
    ) {
      activeDelegations.push({
        id: del.id,
        delegatorName: del.delegatorNameEn,
        scopeLevel: del.scopeLevel,
        orgUnitName: del.orgUnitNameEn,
        expiresAtGc: del.endDateGc,
      });
      combinedScopes.add(del.orgUnitId);
      if (scopeRank[del.scopeLevel] > scopeRank[effectiveScopeLevel]) {
        effectiveScopeLevel = del.scopeLevel;
      }
      for (const mod of modules) {
        const delegatedActs = del.delegatedPermissions[mod];
        if (delegatedActs) addPerms(mod, delegatedActs);
      }
    }
  }

  return {
    user: {
      id: user.id,
      username: user.username,
      employeeId: user.employeeId,
      employeeCode: user.employeeCode,
      fullNameEn: user.fullNameEn,
      fullNameAm: user.fullNameAm,
      email: user.email,
      roles: user.roles,
      scopeLevel: effectiveScopeLevel,
      scopedOrgUnitIds: Array.from(combinedScopes),
      scopedOrgUnitNames: user.scopedOrgUnitNames,
      customPermissions: user.customPermissions,
      isActive: user.isActive,
      isLocked: user.isLocked,
      lastLoginGc: user.lastLoginGc,
      branchNameEn: user.branchNameEn,
    },
    permissions,
    scopeLevel: effectiveScopeLevel,
    scopedOrgUnitIds: Array.from(combinedScopes),
    activeDelegations,
  };
}

export function getDescendantOrgIds(store: EnterpriseDataStore, rootIds: string[]): Set<string> {
  const result = new Set<string>(rootIds);
  let added = true;
  while (added) {
    added = false;
    for (const unit of store.orgUnits) {
      if (unit.parentId && result.has(unit.parentId) && !result.has(unit.id)) {
        result.add(unit.id);
        added = true;
      }
    }
  }
  return result;
}

export function isOrgUnitInScope(
  store: EnterpriseDataStore,
  ctx: AuthenticatedContext,
  targetOrgUnitId: string | null | undefined
): boolean {
  if (ctx.scopeLevel === 'OrganizationWide') return true;
  if (!targetOrgUnitId) return false;
  const allowedSet = getDescendantOrgIds(store, ctx.scopedOrgUnitIds);
  return allowedSet.has(targetOrgUnitId);
}

export function isTeamAuthorized(ctx: AuthenticatedContext): boolean {
  const teamRoles = new Set([
    'EnterpriseAdmin',
    'HrGovernanceAdmin',
    'DeputyGeneralDirector',
    'DirectorateDirector',
    'BranchDirector',
    'DepartmentSupervisor',
    'TeamLeader',
    'TeamSpecialist',
  ]);
  if (ctx.user.roles.some((r) => teamRoles.has(r))) return true;
  if (ctx.permissions.Team?.includes('Read')) return true;
  if (ctx.activeDelegations.length > 0 && ctx.scopeLevel !== 'Self') return true;
  return false;
}

export function isMonitoringAuthorized(ctx: AuthenticatedContext): boolean {
  return isTeamAuthorized(ctx) || ctx.user.roles.includes('ComplianceAuditor');
}

export function isAnalyticsAuthorized(ctx: AuthenticatedContext): boolean {
  return ctx.permissions.AnalyticsInsights?.includes('Read') ?? false;
}

export function isEmployeeInScope(
  store: EnterpriseDataStore,
  ctx: AuthenticatedContext,
  employeeId?: string | null,
  employeeOrgUnitId?: string | null
): boolean {
  if (ctx.scopeLevel === 'OrganizationWide') return true;
  if (employeeId && employeeId === ctx.user.employeeId) return true;
  if (ctx.scopeLevel === 'Self') return false;
  const resolvedUnitId =
    employeeOrgUnitId ??
    (employeeId ? store.employees.find((e) => e.id === employeeId)?.orgUnitId : undefined);
  return isOrgUnitInScope(store, ctx, resolvedUnitId);
}

export function bscAccessGuard(
  store: EnterpriseDataStore,
  module: AdminModuleKey,
  action: PermissionAction
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const requestedUserId = req.header('x-active-user-id') || (req.query.activeUserId as string | undefined);
    const ctx = computeEffectiveAuthContext(store, requestedUserId);
    const allowed = ctx.permissions[module]?.includes(action) ?? false;
    if (!allowed) {
      res.status(403).json({
        error: 'Forbidden',
        message: `BscAccessGuard denied ${action} on ${module} for ${ctx.user.username}`,
      });
      return;
    }
    (req as Request & { authCtx?: AuthenticatedContext }).authCtx = ctx;
    next();
  };
}

export function teamAccessGuard(store: EnterpriseDataStore) {
  return (req: Request, res: Response, next: NextFunction) => {
    const requestedUserId = req.header('x-active-user-id') || (req.query.activeUserId as string | undefined);
    const ctx = computeEffectiveAuthContext(store, requestedUserId);
    if (!isTeamAuthorized(ctx)) {
      res.status(403).json({
        error: 'Forbidden',
        message: `Team access required for ${ctx.user.username}`,
      });
      return;
    }
    (req as Request & { authCtx?: AuthenticatedContext }).authCtx = ctx;
    next();
  };
}

export function monitoringAccessGuard(store: EnterpriseDataStore) {
  return (req: Request, res: Response, next: NextFunction) => {
    const requestedUserId = req.header('x-active-user-id') || (req.query.activeUserId as string | undefined);
    const ctx = computeEffectiveAuthContext(store, requestedUserId);
    if (!isMonitoringAuthorized(ctx)) {
      res.status(403).json({
        error: 'Forbidden',
        message: `Monitoring & compliance access required for ${ctx.user.username}`,
      });
      return;
    }
    (req as Request & { authCtx?: AuthenticatedContext }).authCtx = ctx;
    next();
  };
}

export function recordAuditEntry(
  store: EnterpriseDataStore,
  req: Request,
  params: {
    actionType: AuditActionType;
    entityType: string;
    recordId: string;
    orgUnitId?: string;
    orgUnitName?: string;
    previousValues: Record<string, unknown> | null;
    updatedValues: Record<string, unknown> | null;
    summary: string;
  }
): AuditLogEntry {
  const ctx =
    (req as Request & { authCtx?: AuthenticatedContext }).authCtx ??
    computeEffectiveAuthContext(store, req.header('x-active-user-id'));

  const correlationId = req.header('x-correlation-id') || crypto.randomUUID();
  const entry: AuditLogEntry = {
    id: `AUD-${String(10001 + store.auditLogs.length)}`,
    correlationId,
    timestampGc: new Date().toISOString(),
    userId: ctx.user.id,
    username: ctx.user.username,
    orgUnitId: params.orgUnitId || ctx.scopedOrgUnitIds[0] || 'ORG-GD',
    orgUnitName: params.orgUnitName || ctx.user.scopedOrgUnitNames[0] || 'Office of the General Director',
    entityType: params.entityType,
    recordId: params.recordId,
    actionType: params.actionType,
    previousValues: params.previousValues,
    updatedValues: params.updatedValues,
    summary: params.summary,
    ipAddress: req.ip || '127.0.0.1',
  };

  store.auditLogs.unshift(entry);
  return entry;
}
