import express from 'express';
import crypto from 'node:crypto';
import type {
  ActionItemRecord,
  AdminModuleKey,
  AdminNavKey,
  ApiClientItem,
  ApprovalTaskItem,
  AuditLogEntry,
  BranchQuarterlyTrendSeries,
  BranchRegion,
  BranchZone,
  BscComplaintTimelineEntry,
  BscConsolidationSummary,
  BscEmployeeResult,
  BscPerspective,
  CalibrationSession,
  CascadeAlignmentLink,
  CauseEffectLink,
  ComplianceCheckItem,
  DashboardRoleView,
  DeliverableItem,
  DiscussionThread,
  EligibilityRecord,
  EligibilityStatus,
  Employee,
  EmployeeAppraisal,
  EpdmsMonthlyCheckIn,
  EvidenceDocument,
  ExecutiveDashboardPayload,
  Feedback360Cycle,
  Feedback360Response,
  IndividualDevelopmentPlan,
  JobTitleDefinition,
  KpiMeasurementType,
  KpiPolarity,
  KpiTrackingSubmission,
  NotificationCenterItem,
  NotificationPreference,
  NotificationTemplate,
  OneOnOneCheckIn,
  OrgTierLevel,
  OrgUnit,
  PeerRecognition,
  PermissionAction,
  PipPlan,
  PlanImportBatch,
  PlanImportParsedRow,
  PolicyResultCard,
  PolicySearchCategory,
  PromotionCandidate,
  PromotionNotificationEntry,
  PromotionWorkflowStage,
  RoleDefinition,
  SavedReportTemplate,
  ScorecardObjective,
  StrategicInitiative,
  StrategicRisk,
  StrategyMap,
  TeamWorkloadMember,
  TenantItem,
  TimelineEventItem,
  UserAccount,
} from '../src/types/admin.ts';
import { searchEthiopianPoliciesWithGrounding } from './geminiPolicyService.ts';
import { realtimeHub } from './realtime.ts';
import { createSeedStore, type EnterpriseDataStore } from './seedData.ts';
import {
  type AuthenticatedContext,
  bscAccessGuard,
  computeEffectiveAuthContext,
  getDescendantOrgIds,
  hashPasswordScrypt,
  isAnalyticsAuthorized,
  isEmployeeInScope,
  isMonitoringAuthorized,
  isOrgUnitInScope,
  isTeamAuthorized,
  monitoringAccessGuard,
  recordAuditEntry,
  teamAccessGuard,
} from './security.ts';
import { addWorkingDays, getRemainingWorkingDays } from '../src/utils/workingDays.ts';

function sanitizeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(sanitizeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(sanitizeCsvCell).join(','));
  }
  return '\uFEFF' + lines.join('\r\n');
}

export function createAdminRouter(): { router: express.Router; store: EnterpriseDataStore } {
  const store = createSeedStore();
  const router = express.Router();

  // GlobalUI Audit Action Filter tag middleware for correlation
  router.use((req, res, next) => {
    const corr = req.header('x-correlation-id') || crypto.randomUUID();
    res.setHeader('x-correlation-id', corr);
    next();
  });

  const isRecordUnitInScope = (ctx: AuthenticatedContext, targetOrgUnitId?: string | null): boolean => {
    if (ctx.scopeLevel === 'OrganizationWide') return true;
    const emp = store.employees.find((e) => e.id === ctx.user.employeeId);
    if (ctx.scopeLevel === 'Self') {
      return Boolean(emp && (targetOrgUnitId === emp.orgUnitId || targetOrgUnitId === emp.branchId));
    }
    if (isOrgUnitInScope(store, ctx, targetOrgUnitId)) return true;
    return false;
  };

  // =========================================================================
  // Auth / RBAC Personas & PermissionsJson
  // =========================================================================
  router.get('/Account/Account/PermissionsJson', (req, res) => {
    const requestedUserId = req.header('x-active-user-id') || (req.query.activeUserId as string | undefined);
    const ctx = computeEffectiveAuthContext(store, requestedUserId);
    const emp = store.employees.find((e) => e.id === ctx.user.employeeId);

    const isTeamUser = isTeamAuthorized(ctx);
    const hasMonitoringAccess = isMonitoringAuthorized(ctx);
    const hasAnalyticsAccess = isAnalyticsAuthorized(ctx);
    const hasAdminAccess = (
      ['OrgStructure', 'MiniHrm', 'Branch', 'Department', 'Team', 'JobTitle', 'PlanImport', 'Governance', 'Account', 'PlatformOps', 'Settings'] as AdminModuleKey[]
    ).some((m) => ctx.permissions[m]?.includes('Read'));

    const todayGc = new Date().toISOString().slice(0, 10);
    const pendingApprovals =
      store.approvalTasks.filter(
        (t) => t.status === 'Pending' && (ctx.scopeLevel === 'OrganizationWide' || t.requestedBy === ctx.user.fullNameEn || isTeamUser)
      ).length +
      store.delegations.filter(
        (d) =>
          d.status === 'PendingApproval' &&
          (ctx.scopeLevel === 'OrganizationWide' || isRecordUnitInScope(ctx, d.orgUnitId))
      ).length;

    const overdueItems =
      store.deliverables.filter(
        (d) =>
          (d.status === 'Overdue' || (d.dueDateGc < todayGc && d.status !== 'Approved')) &&
          isEmployeeInScope(store, ctx, d.ownerEmployeeId, d.orgUnitId)
      ).length +
      store.actionItems.filter(
        (a) =>
          (a.status === 'Overdue' || (a.dueDateGc < todayGc && a.status !== 'Completed')) &&
          isEmployeeInScope(store, ctx, a.ownerEmployeeId, a.orgUnitId)
      ).length;

    const activeEscalations = store.bscEmployeeResults.filter(
      (r) =>
        (r.complaintStage === 'Escalated' || r.complaintStage === 'WithSupervisor') &&
        (ctx.scopeLevel === 'OrganizationWide' ||
          r.employeeId === ctx.user.employeeId ||
          r.supervisorId === ctx.user.employeeId ||
          r.higherSupervisorId === ctx.user.employeeId ||
          isRecordUnitInScope(ctx, r.orgUnitId))
    ).length;

    const pendingReviews = store.bscEmployeeResults.filter(
      (r) => r.status === 'Pending' && (r.employeeId === ctx.user.employeeId || (isTeamUser && isRecordUnitInScope(ctx, r.orgUnitId)))
    ).length;

    res.json({
      userId: ctx.user.id,
      username: ctx.user.username,
      fullNameEn: ctx.user.fullNameEn,
      fullNameAm: ctx.user.fullNameAm,
      roles: ctx.user.roles,
      scopeLevel: ctx.scopeLevel,
      scopedOrgUnitIds: ctx.scopedOrgUnitIds,
      permissions: ctx.permissions,
      activeDelegations: ctx.activeDelegations,
      capabilities: {
        isTeamUser,
        hasMonitoringAccess,
        hasAnalyticsAccess,
        hasAdminAccess,
        canApproveWorkflows: (ctx.permissions.ApprovalHub?.includes('Approve') ?? false) || isTeamUser,
        canDelegate: ctx.permissions.Delegation?.includes('Create') ?? false,
        employeeId: ctx.user.employeeId,
        branchId: emp?.branchId || 'ORG-BR-01',
        branchNameEn: emp?.branchNameEn || ctx.user.branchNameEn,
        orgUnitId: emp?.orgUnitId || ctx.scopedOrgUnitIds[0] || 'ORG-GD',
        orgUnitNameEn: emp?.orgUnitNameEn || ctx.user.scopedOrgUnitNames[0] || 'Office of the General Director',
      },
      workspaceBadges: {
        pendingApprovals,
        overdueItems,
        activeEscalations,
        unreadNotifications: Math.max(0, activeEscalations + (ctx.permissions.CandidatePromotion?.includes('Approve') ? store.promotionNotifications.filter((n) => !n.acknowledged).length : 0)),
        pendingReviews,
      },
      refreshedAtGc: new Date().toISOString(),
    });
  });

  router.get('/api/auth/personas', (_req, res) => {
    // General Director, HR Admin, Deputy GD, Directorate Director, Dept Head, Team Leader, Branch Directors (BR-01, BR-02), Junior Officer, Team Specialist (No Analytics), Delegated Officer, Compliance Auditor
    const sampleIndices = [0, 1, 22, 23, 24, 25, 2, 3, 26, 27, 14, 96];
    const personas = sampleIndices
      .map((idx) => store.users[idx])
      .filter(Boolean)
      .map((u) => ({
        id: u.id,
        username: u.username,
        fullNameEn: u.fullNameEn,
        fullNameAm: u.fullNameAm,
        roles: u.roles,
        scopeLevel: u.scopeLevel,
        branchNameEn: u.branchNameEn,
      }));
    res.json(personas);
  });

  // =========================================================================
  // SignalR-compatible Real-Time Hub (/hubs/bsc-realtime)
  // =========================================================================
  router.post('/hubs/bsc-realtime/negotiate', (_req, res) => {
    res.json({
      connectionId: crypto.randomUUID(),
      availableTransports: [{ transport: 'ServerSentEvents', transferFormats: ['Text'] }],
    });
  });

  router.get('/hubs/bsc-realtime/stream', (req, res) => {
    realtimeHub.registerClient(req, res);
  });

  // =========================================================================
  // Module 1: Organizational Structure & 10,000+ Employee Directory
  // =========================================================================
  router.get('/api/admin/org-units', bscAccessGuard(store, 'OrgStructure', 'Read'), (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    let units = store.orgUnits;
    if (search) {
      units = units.filter(
        (u) =>
          u.code.toLowerCase().includes(search) ||
          u.nameEn.toLowerCase().includes(search) ||
          u.nameAm.toLowerCase().includes(search) ||
          (u.regionEn && u.regionEn.toLowerCase().includes(search))
      );
    }
    res.json({
      units,
      history: store.orgHistory.slice(0, 100),
      totalBranches: store.orgUnits.filter((u) => u.isBranch && u.active).length,
      totalEmployees: store.employees.length,
    });
  });

  router.post('/api/admin/org-units', bscAccessGuard(store, 'OrgStructure', 'Create'), (req, res) => {
    const body = req.body as Partial<OrgUnit>;
    if (!body.code?.trim() || !body.nameEn?.trim() || !body.nameAm?.trim() || !body.tier) {
      res.status(400).json({ error: 'Code, English name, Amharic name, and tier (1-8) are required.' });
      return;
    }
    if (store.orgUnits.some((u) => u.code.toLowerCase() === body.code!.trim().toLowerCase())) {
      res.status(409).json({ error: `Unit code ${body.code} already exists.` });
      return;
    }
    const tierLabels: Record<number, [string, string]> = {
      1: ['General Director', 'ዋና ዳይሬክተር'],
      2: ['Deputy General Director', 'ምክትል ዋና ዳይሬክተር'],
      3: ['Executive Management', 'የስራ አመራር'],
      4: ['Directorate', 'ዳይሬክቶሬት'],
      5: ['Department', 'የሥራ ክፍል'],
      6: ['Team / Unit', 'ቡድን / ክፍል'],
      7: ['Branch Office', 'ቅርንጫፍ ጽ/ቤት'],
      8: ['Individual Role', 'ግለሰብ'],
    };
    const tier = Number(body.tier) as OrgUnit['tier'];
    const headEmp = body.headEmployeeId ? store.employees.find((e) => e.id === body.headEmployeeId) : undefined;
    const newUnit: OrgUnit = {
      id: `ORG-${body.code.trim().toUpperCase()}`,
      code: body.code.trim().toUpperCase(),
      nameEn: body.nameEn.trim(),
      nameAm: body.nameAm.trim(),
      tier,
      tierLabelEn: tierLabels[tier]?.[0] ?? 'Unit',
      tierLabelAm: tierLabels[tier]?.[1] ?? 'ክፍል',
      parentId: body.parentId ?? 'ORG-GD',
      isBranch: Boolean(body.isBranch || tier === 7),
      branchCode: body.isBranch || tier === 7 ? body.code.trim().toUpperCase() : undefined,
      regionEn: body.regionEn?.trim(),
      regionAm: body.regionAm?.trim(),
      headEmployeeId: headEmp?.id ?? null,
      headEmployeeName: headEmp?.fullNameEn,
      active: body.active ?? true,
      employeeCount: 0,
      directEmployeeCount: 0,
      effectiveDateGc: body.effectiveDateGc || new Date().toISOString().slice(0, 10),
      updatedAtGc: new Date().toISOString(),
    };
    store.orgUnits.push(newUnit);
    store.orgHistory.unshift({
      id: `OH-${Date.now()}`,
      orgUnitId: newUnit.id,
      changeType: 'Created',
      descriptionEn: `Created ${newUnit.tierLabelEn}: ${newUnit.nameEn} (${newUnit.code})`,
      descriptionAm: `አዲስ ክፍል ተፈጥሯል፡ ${newUnit.nameAm} (${newUnit.code})`,
      actorUsername: computeEffectiveAuthContext(store, req.header('x-active-user-id')).user.username,
      effectiveDateGc: newUnit.effectiveDateGc,
      recordedAtGc: new Date().toISOString(),
    });
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'OrgUnit',
      recordId: newUnit.id,
      orgUnitId: newUnit.id,
      orgUnitName: newUnit.nameEn,
      previousValues: null,
      updatedValues: newUnit as unknown as Record<string, unknown>,
      summary: `Created organizational unit ${newUnit.code} — ${newUnit.nameEn}`,
    });
    res.status(201).json(newUnit);
  });

  router.put('/api/admin/org-units/:id', bscAccessGuard(store, 'OrgStructure', 'Update'), (req, res) => {
    const unit = store.orgUnits.find((u) => u.id === req.params.id);
    if (!unit) {
      res.status(404).json({ error: 'Organizational unit not found' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!isOrgUnitInScope(store, ctx, unit.id)) {
      res.status(403).json({ error: 'IOrgScopeAccessService denied mutation outside authorized unit scope' });
      return;
    }
    const prev = { ...unit };
    const body = req.body as Partial<OrgUnit>;
    if (body.nameEn) unit.nameEn = body.nameEn.trim();
    if (body.nameAm) unit.nameAm = body.nameAm.trim();
    if (body.parentId !== undefined && body.parentId !== unit.id) unit.parentId = body.parentId;
    if (body.tier) unit.tier = Number(body.tier) as OrgUnit['tier'];
    if (body.isBranch !== undefined) unit.isBranch = Boolean(body.isBranch);
    if (body.regionEn !== undefined) unit.regionEn = body.regionEn;
    if (body.regionAm !== undefined) unit.regionAm = body.regionAm;
    if (body.active !== undefined) unit.active = Boolean(body.active);
    if (body.effectiveDateGc) unit.effectiveDateGc = body.effectiveDateGc;
    if (body.headEmployeeId !== undefined) {
      const emp = store.employees.find((e) => e.id === body.headEmployeeId);
      unit.headEmployeeId = emp?.id ?? null;
      unit.headEmployeeName = emp?.fullNameEn;
    }
    unit.updatedAtGc = new Date().toISOString();

    store.orgHistory.unshift({
      id: `OH-${Date.now()}`,
      orgUnitId: unit.id,
      changeType: prev.active !== unit.active && !unit.active ? 'Deactivated' : 'Restructured',
      descriptionEn: `Updated unit ${unit.code} (${unit.nameEn})`,
      descriptionAm: `ክፍል ${unit.code} (${unit.nameAm}) ተሻሽሏል`,
      actorUsername: ctx.user.username,
      effectiveDateGc: unit.effectiveDateGc,
      recordedAtGc: new Date().toISOString(),
    });
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'OrgUnit',
      recordId: unit.id,
      orgUnitId: unit.id,
      orgUnitName: unit.nameEn,
      previousValues: prev as unknown as Record<string, unknown>,
      updatedValues: unit as unknown as Record<string, unknown>,
      summary: `Updated organizational unit ${unit.code} (${unit.nameEn})`,
    });
    res.json(unit);
  });

  function filterEmployees(req: express.Request): Employee[] {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const allowedOrgSet =
      ctx.scopeLevel === 'OrganizationWide' ? null : getDescendantOrgIds(store, ctx.scopedOrgUnitIds);

    const search = String(req.query.search || '').trim().toLowerCase();
    const orgUnitId = String(req.query.orgUnitId || '').trim();
    const branchId = String(req.query.branchId || '').trim();
    const directorateId = String(req.query.directorateId || '').trim();
    const departmentId = String(req.query.departmentId || '').trim();
    const jobGrade = String(req.query.jobGrade || '').trim();
    const eligibilityStatus = String(req.query.eligibilityStatus || '').trim();

    const subtreeSet = orgUnitId ? getDescendantOrgIds(store, [orgUnitId]) : null;

    return store.employees.filter((e) => {
      if (allowedOrgSet && !allowedOrgSet.has(e.orgUnitId) && !allowedOrgSet.has(e.branchId)) {
        if (ctx.scopeLevel === 'Self' && e.id !== ctx.user.employeeId) return false;
        if (ctx.scopeLevel !== 'Self') return false;
      }
      if (subtreeSet && !subtreeSet.has(e.orgUnitId) && !subtreeSet.has(e.branchId)) return false;
      if (branchId && e.branchId !== branchId) return false;
      if (directorateId && e.directorateId !== directorateId) return false;
      if (departmentId && e.departmentId !== departmentId) return false;
      if (jobGrade && e.jobGrade !== jobGrade) return false;
      if (eligibilityStatus && e.eligibilityStatus !== eligibilityStatus) return false;
      if (search) {
        const hay = `${e.employeeCode} ${e.fullNameEn} ${e.fullNameAm} ${e.email} ${e.jobTitleEn} ${e.branchNameEn}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
  }

  router.get('/api/admin/employees', bscAccessGuard(store, 'OrgStructure', 'Read'), (req, res) => {
    const filtered = filterEmployees(req);
    const sortField = String(req.query.sortField || 'employeeCode');
    const sortDir = String(req.query.sortDir || 'asc') === 'desc' ? -1 : 1;
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(200, Math.max(5, Number(req.query.pageSize || 25)));

    const sorted = [...filtered].sort((a, b) => {
      const av = String((a as unknown as Record<string, unknown>)[sortField] ?? '');
      const bv = String((b as unknown as Record<string, unknown>)[sortField] ?? '');
      return av.localeCompare(bv) * sortDir;
    });

    const start = (page - 1) * pageSize;
    res.json({
      items: sorted.slice(start, start + pageSize),
      totalCount: filtered.length,
      page,
      pageSize,
    });
  });

  router.get('/api/admin/employees/export', bscAccessGuard(store, 'OrgStructure', 'Export'), (req, res) => {
    const filtered = filterEmployees(req);
    const csv = buildCsv(
      ['EmployeeCode', 'FullNameEn', 'FullNameAm', 'Email', 'JobTitle', 'JobGrade', 'Branch', 'Directorate', 'Unit', 'EligibilityStatus'],
      filtered.slice(0, 10500).map((e) => [
        e.employeeCode,
        e.fullNameEn,
        e.fullNameAm,
        e.email,
        e.jobTitleEn,
        e.jobGrade,
        e.branchNameEn,
        e.directorateNameEn,
        e.orgUnitNameEn,
        e.eligibilityStatus,
      ])
    );
    recordAuditEntry(store, req, {
      actionType: 'Export',
      entityType: 'EmployeeDirectory',
      recordId: 'BULK-CSV',
      previousValues: null,
      updatedValues: { exportedRowCount: filtered.length },
      summary: `Exported ${filtered.length} employee directory records to CSV`,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="employee_directory.csv"');
    res.send(csv);
  });

  router.post('/api/admin/employees/transfer', bscAccessGuard(store, 'OrgStructure', 'Update'), (req, res) => {
    const { employeeId, targetOrgUnitId, supervisorId, matrixSupervisorId, effectiveDateGc, remarks } = req.body as {
      employeeId?: string;
      targetOrgUnitId?: string;
      supervisorId?: string | null;
      matrixSupervisorId?: string | null;
      effectiveDateGc?: string;
      remarks?: string;
    };
    const emp = store.employees.find((e) => e.id === employeeId);
    const targetUnit = store.orgUnits.find((u) => u.id === targetOrgUnitId);
    if (!emp || !targetUnit) {
      res.status(400).json({ error: 'Valid employeeId and targetOrgUnitId are required.' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!isOrgUnitInScope(store, ctx, emp.orgUnitId) && !isOrgUnitInScope(store, ctx, targetUnit.id)) {
      res.status(403).json({ error: 'IOrgScopeAccessService denied employee transfer outside authorized scope.' });
      return;
    }

    const prev = {
      orgUnitId: emp.orgUnitId,
      orgUnitNameEn: emp.orgUnitNameEn,
      branchId: emp.branchId,
      branchNameEn: emp.branchNameEn,
      supervisorId: emp.supervisorId,
      matrixSupervisorId: emp.matrixSupervisorId,
      effectiveDateGc: emp.effectiveDateGc,
    };

    const oldUnit = store.orgUnits.find((u) => u.id === emp.orgUnitId);
    if (oldUnit) {
      oldUnit.directEmployeeCount = Math.max(0, oldUnit.directEmployeeCount - 1);
      oldUnit.employeeCount = Math.max(0, oldUnit.employeeCount - 1);
    }
    targetUnit.directEmployeeCount += 1;
    targetUnit.employeeCount += 1;

    // Resolve branch if target unit is a branch or child of a branch
    let resolvedBranch = targetUnit.isBranch ? targetUnit : undefined;
    if (!resolvedBranch && targetUnit.parentId) {
      resolvedBranch = store.orgUnits.find((u) => u.id === targetUnit.parentId && u.isBranch);
    }
    emp.orgUnitId = targetUnit.id;
    emp.orgUnitNameEn = targetUnit.nameEn;
    emp.orgUnitNameAm = targetUnit.nameAm;
    if (resolvedBranch) {
      emp.branchId = resolvedBranch.id;
      emp.branchNameEn = resolvedBranch.nameEn;
      emp.branchNameAm = resolvedBranch.nameAm;
    }
    if (supervisorId !== undefined) {
      const sup = store.employees.find((e) => e.id === supervisorId);
      emp.supervisorId = sup?.id ?? null;
      emp.supervisorNameEn = sup?.fullNameEn ?? null;
    }
    if (matrixSupervisorId !== undefined) {
      const mat = store.employees.find((e) => e.id === matrixSupervisorId);
      emp.matrixSupervisorId = mat?.id ?? null;
      emp.matrixSupervisorNameEn = mat?.fullNameEn ?? null;
    }
    emp.effectiveDateGc = effectiveDateGc || new Date().toISOString().slice(0, 10);

    store.orgHistory.unshift({
      id: `OH-${Date.now()}`,
      orgUnitId: targetUnit.id,
      changeType: 'EmployeeTransfer',
      descriptionEn: `Transferred ${emp.fullNameEn} (${emp.employeeCode}) from ${prev.orgUnitNameEn} to ${targetUnit.nameEn}. ${remarks || ''}`,
      descriptionAm: `${emp.fullNameAm} (${emp.employeeCode}) ወደ ${targetUnit.nameAm} ተዛውረዋል።`,
      actorUsername: ctx.user.username,
      effectiveDateGc: emp.effectiveDateGc,
      recordedAtGc: new Date().toISOString(),
    });

    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'EmployeeAssignment',
      recordId: emp.employeeCode,
      orgUnitId: targetUnit.id,
      orgUnitName: targetUnit.nameEn,
      previousValues: prev,
      updatedValues: {
        orgUnitId: emp.orgUnitId,
        orgUnitNameEn: emp.orgUnitNameEn,
        branchId: emp.branchId,
        supervisorId: emp.supervisorId,
        matrixSupervisorId: emp.matrixSupervisorId,
        effectiveDateGc: emp.effectiveDateGc,
        remarks,
      },
      summary: `Transferred ${emp.employeeCode} (${emp.fullNameEn}) to ${targetUnit.nameEn}`,
    });
    res.json(emp);
  });

  router.post('/api/admin/employees/bulk-import', bscAccessGuard(store, 'OrgStructure', 'Create'), (req, res) => {
    const { rows, dryRun } = req.body as {
      rows: {
        employeeCode: string;
        fullNameEn: string;
        fullNameAm: string;
        email: string;
        jobTitleEn: string;
        jobGrade: string;
        unitCode: string;
      }[];
      dryRun?: boolean;
    };
    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ error: 'No CSV rows supplied.' });
      return;
    }

    const existingCodes = new Set(store.employees.map((e) => e.employeeCode.toUpperCase()));
    const unitByCode = new Map(store.orgUnits.map((u) => [u.code.toUpperCase(), u]));

    const validated = rows.map((r, index) => {
      const errors: string[] = [];
      const code = String(r.employeeCode || '').trim().toUpperCase();
      if (!code) errors.push('Missing employeeCode');
      if (existingCodes.has(code)) errors.push(`Duplicate employeeCode ${code}`);
      if (!r.fullNameEn?.trim()) errors.push('Missing fullNameEn');
      const unit = unitByCode.get(String(r.unitCode || '').trim().toUpperCase());
      if (!unit) errors.push(`Unknown Org Unit Code: ${r.unitCode}`);
      return { rowNumber: index + 1, ...r, employeeCode: code, unit, errors };
    });

    const validRows = validated.filter((v) => v.errors.length === 0);
    const errorRows = validated.filter((v) => v.errors.length > 0);

    if (dryRun) {
      res.json({
        dryRun: true,
        totalRows: validated.length,
        validCount: validRows.length,
        errorCount: errorRows.length,
        errors: errorRows.map((e) => ({ rowNumber: e.rowNumber, employeeCode: e.employeeCode, messages: e.errors })),
      });
      return;
    }

    const jobId = realtimeHub.runBackgroundJob({
      jobType: 'BulkEmployeeImport',
      titleEn: `Bulk Employee Import (${validRows.length} records)`,
      titleAm: `የሰራተኞች ጅምላ ማስገቢያ (${validRows.length} መዝገቦች)`,
      completeMessageEn: `Committed ${validRows.length} new employees into Directory & RBAC`,
      completeMessageAm: `${validRows.length} አዲስ ሰራተኞች በተሳካ ሁኔታ ወደ ማውጫ ገብተዋል`,
      onComplete: () => {
        for (const item of validRows) {
          const id = `emp-${store.employees.length + 1}`;
          const targetUnit = item.unit!;
          const basic = 14500;
          const housing = 2500;
          const transport = 1500;
          const emp: Employee = {
            id,
            employeeCode: item.employeeCode,
            fullNameEn: item.fullNameEn.trim(),
            fullNameAm: item.fullNameAm?.trim() || item.fullNameEn.trim(),
            email: item.email?.trim() || `${item.employeeCode.toLowerCase()}@epss.gov.et`,
            phone: '+251-911-000000',
            gender: store.employees.length % 2 === 0 ? 'Male' : 'Female',
            nationalId: `FAYDA-${String(10000000 + store.employees.length)}`,
            bankAccount: `1000${String(20000000 + store.employees.length)}`,
            jobTitleEn: item.jobTitleEn?.trim() || 'Performance Specialist',
            jobTitleAm: 'የአፈጻጸም ባለሙያ',
            jobGrade: item.jobGrade?.trim() || 'G-10',
            employmentType: 'Permanent',
            basicSalaryEtb: basic,
            housingAllowanceEtb: housing,
            transportAllowanceEtb: transport,
            grossSalaryEtb: basic + housing + transport,
            latestAppraisalScore: 82.0,
            completedTasksCount: 10,
            assignedTasksCount: 12,
            orgUnitId: targetUnit.id,
            orgUnitNameEn: targetUnit.nameEn,
            orgUnitNameAm: targetUnit.nameAm,
            branchId: targetUnit.isBranch ? targetUnit.id : targetUnit.parentId || 'ORG-BR-01',
            branchNameEn: targetUnit.nameEn,
            branchNameAm: targetUnit.nameAm,
            directorateId: 'ORG-DIR-HR',
            directorateNameEn: 'Human Capital & EPDMS Directorate',
            departmentId: 'ORG-DEP-PERF',
            departmentNameEn: 'Performance Appraisal & Calibration Department',
            supervisorId: 'emp-1',
            supervisorNameEn: 'Shimelis Wagaw',
            matrixSupervisorId: null,
            matrixSupervisorNameEn: null,
            hireDateGc: new Date().toISOString().slice(0, 10),
            employmentStatus: 'Active',
            eligibilityStatus: 'Eligible',
            effectiveDateGc: new Date().toISOString().slice(0, 10),
          };
          store.employees.unshift(emp);
          targetUnit.directEmployeeCount += 1;
          targetUnit.employeeCount += 1;
        }
      },
    });

    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'BulkEmployeeImport',
      recordId: jobId,
      previousValues: null,
      updatedValues: { validCount: validRows.length, skippedErrors: errorRows.length },
      summary: `Triggered Hangfire bulk CSV employee import (${validRows.length} valid rows)`,
    });

    res.status(202).json({ jobId, committedCount: validRows.length, errorCount: errorRows.length });
  });

  // =========================================================================
  // Module 2: User Provisioning, RBAC & Scope Administration (Account)
  // =========================================================================
  router.get('/api/admin/users', bscAccessGuard(store, 'Account', 'Read'), (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const roleFilter = String(req.query.role || '').trim();
    const lockFilter = String(req.query.lockStatus || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(200, Math.max(5, Number(req.query.pageSize || 25)));

    const filtered = store.users.filter((u) => {
      if (roleFilter && !u.roles.includes(roleFilter)) return false;
      if (lockFilter === 'Locked' && !u.isLocked) return false;
      if (lockFilter === 'Unlocked' && u.isLocked) return false;
      if (search) {
        const hay = `${u.username} ${u.employeeCode} ${u.fullNameEn} ${u.fullNameAm} ${u.branchNameEn} ${u.roles.join(' ')}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const start = (page - 1) * pageSize;
    const safeItems = filtered.slice(start, start + pageSize).map(({ passwordHash: _pw, ...rest }) => rest);
    res.json({
      items: safeItems,
      totalCount: filtered.length,
      page,
      pageSize,
    });
  });

  router.post('/api/admin/users', bscAccessGuard(store, 'Account', 'Create'), (req, res) => {
    const body = req.body as Partial<UserAccount> & { temporaryPassword?: string };
    if (!body.username?.trim() || !body.fullNameEn?.trim() || !Array.isArray(body.roles) || body.roles.length === 0) {
      res.status(400).json({ error: 'Username, full name, and at least one role are required.' });
      return;
    }
    if (store.users.some((u) => u.username.toLowerCase() === body.username!.trim().toLowerCase())) {
      res.status(409).json({ error: `Username ${body.username} already exists.` });
      return;
    }
    const newId = `usr-${store.users.length + 1}`;
    const scopedIds = body.scopedOrgUnitIds?.length ? body.scopedOrgUnitIds : ['ORG-BR-01'];
    const scopedNames = scopedIds.map((id) => store.orgUnits.find((o) => o.id === id)?.nameEn || id);
    const created: UserAccount & { passwordHash?: string } = {
      id: newId,
      username: body.username.trim(),
      employeeId: body.employeeId || `emp-${store.employees.length}`,
      employeeCode: body.employeeCode || `EMP-${String(store.users.length + 1).padStart(5, '0')}`,
      fullNameEn: body.fullNameEn.trim(),
      fullNameAm: body.fullNameAm?.trim() || body.fullNameEn.trim(),
      email: body.email?.trim() || `${body.username.trim()}@epss.gov.et`,
      roles: body.roles,
      scopeLevel: body.scopeLevel || 'Branch',
      scopedOrgUnitIds: scopedIds,
      scopedOrgUnitNames: scopedNames,
      customPermissions: body.customPermissions,
      isActive: body.isActive ?? true,
      isLocked: false,
      lastLoginGc: null,
      branchNameEn: scopedNames[0] || 'Addis Ababa Central Branch',
      passwordHash: body.temporaryPassword ? hashPasswordScrypt(body.temporaryPassword) : undefined,
    };
    store.users.unshift(created);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'UserAccount',
      recordId: created.username,
      previousValues: null,
      updatedValues: { username: created.username, roles: created.roles, scopeLevel: created.scopeLevel, scopedOrgUnitIds: created.scopedOrgUnitIds },
      summary: `Provisioned user account ${created.username} with roles [${created.roles.join(', ')}]`,
    });
    const { passwordHash: _pw, ...safe } = created;
    res.status(201).json(safe);
  });

  router.put('/api/admin/users/:id', bscAccessGuard(store, 'Account', 'Update'), (req, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User account not found' });
      return;
    }
    const prev = {
      roles: [...user.roles],
      scopeLevel: user.scopeLevel,
      scopedOrgUnitIds: [...user.scopedOrgUnitIds],
      isActive: user.isActive,
      isLocked: user.isLocked,
    };
    const body = req.body as Partial<UserAccount> & { resetPassword?: string };
    if (Array.isArray(body.roles) && body.roles.length > 0) user.roles = body.roles;
    if (body.scopeLevel) user.scopeLevel = body.scopeLevel;
    if (Array.isArray(body.scopedOrgUnitIds)) {
      user.scopedOrgUnitIds = body.scopedOrgUnitIds;
      user.scopedOrgUnitNames = body.scopedOrgUnitIds.map(
        (id) => store.orgUnits.find((o) => o.id === id)?.nameEn || id
      );
    }
    if (body.customPermissions !== undefined) user.customPermissions = body.customPermissions;
    if (body.isActive !== undefined) user.isActive = Boolean(body.isActive);
    if (body.isLocked !== undefined) user.isLocked = Boolean(body.isLocked);
    if (body.resetPassword && body.resetPassword.length >= 8) {
      user.passwordHash = hashPasswordScrypt(body.resetPassword);
    }

    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'UserAccount',
      recordId: user.username,
      previousValues: prev,
      updatedValues: {
        roles: user.roles,
        scopeLevel: user.scopeLevel,
        scopedOrgUnitIds: user.scopedOrgUnitIds,
        isActive: user.isActive,
        isLocked: user.isLocked,
        passwordReset: Boolean(body.resetPassword),
      },
      summary: `Updated RBAC roles/scope for ${user.username}`,
    });
    const { passwordHash: _pw, ...safe } = user;
    res.json(safe);
  });

  router.get('/api/admin/roles', bscAccessGuard(store, 'Account', 'Read'), (_req, res) => {
    res.json(store.roles);
  });

  router.put('/api/admin/roles/:id/permissions', bscAccessGuard(store, 'Account', 'Update'), (req, res) => {
    const role = store.roles.find((r) => r.id === req.params.id);
    if (!role) {
      res.status(404).json({ error: 'Role not found' });
      return;
    }
    const prev = JSON.parse(JSON.stringify(role.permissions));
    const { permissions } = req.body as { permissions: Record<AdminModuleKey, PermissionAction[]> };
    if (!permissions) {
      res.status(400).json({ error: 'Permissions payload is required' });
      return;
    }
    role.permissions = permissions;

    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'RolePermissionMatrix',
      recordId: role.name,
      previousValues: prev,
      updatedValues: role.permissions,
      summary: `Updated permission matrix for role ${role.name}`,
    });

    realtimeHub.broadcast({
      jobId: `PERM-${Date.now()}`,
      jobType: 'PermissionsCacheRefresh',
      titleEn: 'RBAC Permission Cache Refreshed',
      titleAm: 'የRBAC ፈቃድ መሸጎጫ ታድሷል',
      progress: 100,
      status: 'Completed',
      messageEn: `Updated ${role.name} matrix synced with /Account/Account/PermissionsJson`,
      messageAm: `የ${role.name} ፈቃዶች ከአገልጋዩ ጋር ተመሳስለዋል`,
      timestampGc: new Date().toISOString(),
    });

    res.json(role);
  });

  // =========================================================================
  // Module 3: Acting Delegations (Delegation)
  // =========================================================================
  router.get('/api/admin/delegations', bscAccessGuard(store, 'Delegation', 'Read'), (req, res) => {
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();
    const list = store.delegations.filter((d) => {
      if (status && d.status !== status) return false;
      if (search) {
        const hay = `${d.id} ${d.delegatorNameEn} ${d.delegateeNameEn} ${d.orgUnitNameEn} ${d.reason}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
    res.json(list);
  });

  router.post('/api/admin/delegations', bscAccessGuard(store, 'Delegation', 'Create'), (req, res) => {
    const body = req.body as {
      delegatorUserId: string;
      delegateeUserId: string;
      orgUnitId: string;
      scopeLevel: UserAccount['scopeLevel'];
      delegatedPermissions: Partial<Record<AdminModuleKey, PermissionAction[]>>;
      startDateGc: string;
      endDateGc: string;
      reason: string;
    };

    const delegator = store.users.find((u) => u.id === body.delegatorUserId);
    const delegatee = store.users.find((u) => u.id === body.delegateeUserId);
    const orgUnit = store.orgUnits.find((o) => o.id === body.orgUnitId);
    if (!delegator || !delegatee || !orgUnit) {
      res.status(400).json({ error: 'Valid delegator, delegatee, and organizational unit are required.' });
      return;
    }
    if (delegator.id === delegatee.id) {
      res.status(400).json({ error: 'Delegator and acting delegatee cannot be the same user.' });
      return;
    }
    if (!body.startDateGc || !body.endDateGc || body.endDateGc < body.startDateGc) {
      res.status(400).json({ error: 'End date must be on or after start date.' });
      return;
    }

    // Strict server-side check: delegated permissions CANNOT exceed delegator's own active permissions
    const delegatorCtx = computeEffectiveAuthContext(store, delegator.id);
    for (const [mod, actions] of Object.entries(body.delegatedPermissions || {}) as [AdminModuleKey, PermissionAction[]][]) {
      const allowedForDelegator = new Set(delegatorCtx.permissions[mod] ?? []);
      for (const act of actions) {
        if (!allowedForDelegator.has(act)) {
          res.status(400).json({
            error: `Delegated permission ${mod}:${act} exceeds delegator (${delegator.username}) active permissions.`,
          });
          return;
        }
      }
    }

    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const newDel = {
      id: `DEL-${1001 + store.delegations.length}`,
      delegatorUserId: delegator.id,
      delegatorUsername: delegator.username,
      delegatorNameEn: delegator.fullNameEn,
      delegateeUserId: delegatee.id,
      delegateeUsername: delegatee.username,
      delegateeNameEn: delegatee.fullNameEn,
      scopeLevel: body.scopeLevel || 'Branch',
      orgUnitId: orgUnit.id,
      orgUnitNameEn: orgUnit.nameEn,
      delegatedPermissions: body.delegatedPermissions || {},
      startDateGc: body.startDateGc,
      endDateGc: body.endDateGc,
      status: 'PendingApproval' as const,
      reason: body.reason || 'Acting coverage',
      createdAtGc: new Date().toISOString(),
      history: [
        {
          timestampGc: new Date().toISOString(),
          action: 'Submitted',
          actor: ctx.user.username,
          remarks: body.reason || 'Submitted for approval',
        },
      ],
    };

    store.delegations.unshift(newDel);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'ActingDelegation',
      recordId: newDel.id,
      orgUnitId: orgUnit.id,
      orgUnitName: orgUnit.nameEn,
      previousValues: null,
      updatedValues: newDel as unknown as Record<string, unknown>,
      summary: `Created acting delegation ${newDel.id}: ${delegator.fullNameEn} -> ${delegatee.fullNameEn}`,
    });
    res.status(201).json(newDel);
  });

  router.post('/api/admin/delegations/:id/:decision', (req, res) => {
    const decision = req.params.decision;
    if (!['approve', 'reject', 'revoke'].includes(decision)) {
      res.status(404).json({ error: 'Unknown delegation action' });
      return;
    }
    const requiredAction: PermissionAction = decision === 'approve' ? 'Approve' : 'Reject';
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!ctx.permissions.Delegation?.includes(requiredAction)) {
      res.status(403).json({ error: `BscAccessGuard denied ${requiredAction} on Delegation` });
      return;
    }
    const del = store.delegations.find((d) => d.id === req.params.id);
    if (!del) {
      res.status(404).json({ error: 'Delegation not found' });
      return;
    }
    const { remarks } = req.body as { remarks?: string };
    if (!remarks?.trim()) {
      res.status(400).json({ error: 'Mandatory remarks are required for approval, rejection, or revocation.' });
      return;
    }

    const prevStatus = del.status;
    const now = new Date().toISOString();
    if (decision === 'approve') {
      del.status = 'Active';
      del.approvedBy = ctx.user.username;
      del.approvedAtGc = now;
      del.approverRemarks = remarks.trim();
    } else if (decision === 'reject') {
      del.status = 'Rejected';
      del.approverRemarks = remarks.trim();
    } else {
      del.status = 'Revoked';
      del.revokedBy = ctx.user.username;
      del.revokedAtGc = now;
      del.approverRemarks = remarks.trim();
    }
    del.history.push({
      timestampGc: now,
      action: decision === 'approve' ? 'Approved' : decision === 'reject' ? 'Rejected' : 'Immediately Revoked',
      actor: ctx.user.username,
      remarks: remarks.trim(),
    });

    recordAuditEntry(store, req, {
      actionType: decision === 'approve' ? 'Approve' : 'Reject',
      entityType: 'ActingDelegation',
      recordId: del.id,
      orgUnitId: del.orgUnitId,
      orgUnitName: del.orgUnitNameEn,
      previousValues: { status: prevStatus },
      updatedValues: { status: del.status, remarks: remarks.trim() },
      summary: `${decision.toUpperCase()} acting delegation ${del.id} (${del.delegateeNameEn})`,
    });
    res.json(del);
  });

  // =========================================================================
  // Module 4: Governance & Enterprise Settings
  // =========================================================================
  router.get('/api/admin/governance', bscAccessGuard(store, 'Governance', 'Read'), (_req, res) => {
    res.json({
      periods: store.periods,
      perspectiveWeights: store.perspectiveWeights,
      aggregationRules: store.aggregationRules,
      ratingScales: store.ratingScales,
      objectiveTemplates: store.objectiveTemplates,
      kpiTemplates: store.kpiTemplates,
      workflows: store.workflows,
      holidays: store.holidays,
      settings: store.settings,
    });
  });

  router.post('/api/admin/governance/periods', bscAccessGuard(store, 'Governance', 'Create'), (req, res) => {
    const period = req.body as typeof store.periods[number];
    if (!period.code?.trim() || !period.nameEn?.trim() || !period.startDateGc || !period.endDateGc) {
      res.status(400).json({ error: 'Period code, name, start date, and end date are required.' });
      return;
    }
    if (period.endDateGc < period.startDateGc) {
      res.status(400).json({ error: 'End date must be on or after start date.' });
      return;
    }
    const created = { ...period, id: `PER-${Date.now()}` };
    store.periods.unshift(created);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'ReportingPeriod',
      recordId: created.code,
      previousValues: null,
      updatedValues: created as unknown as Record<string, unknown>,
      summary: `Created performance cycle ${created.code}`,
    });
    res.status(201).json(created);
  });

  router.put('/api/admin/governance/periods/:id', bscAccessGuard(store, 'Governance', 'Update'), (req, res) => {
    const idx = store.periods.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Period not found' });
      return;
    }
    const prev = store.periods[idx];
    const updated = { ...prev, ...req.body, id: prev.id };
    const qWeightSum = updated.windows
      .filter((w: { code: string }) => ['Q1', 'Q2', 'Q3', 'Q4'].includes(w.code))
      .reduce((acc: number, w: { weightPercent: number }) => acc + Number(w.weightPercent || 0), 0);
    if (qWeightSum !== 100) {
      res.status(400).json({ error: `Quarterly weights (Q1–Q4) must sum to 100% (currently ${qWeightSum}%).` });
      return;
    }
    store.periods[idx] = updated;
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'ReportingPeriod',
      recordId: updated.code,
      previousValues: { status: prev.status, windowsCount: prev.windows.length },
      updatedValues: { status: updated.status, qWeightSum },
      summary: `Updated reporting period ${updated.code}`,
    });
    res.json(updated);
  });

  router.put('/api/admin/governance/weights', bscAccessGuard(store, 'Governance', 'Update'), (req, res) => {
    const { perspectiveWeights, aggregationRules } = req.body as {
      perspectiveWeights: typeof store.perspectiveWeights;
      aggregationRules: typeof store.aggregationRules;
    };
    const total = (perspectiveWeights || []).reduce((sum, p) => sum + Number(p.defaultWeightPercent || 0), 0);
    if (Math.abs(total - 100) > 0.001) {
      res.status(400).json({ error: `Perspective weights must total exactly 100% (currently ${total}%).` });
      return;
    }
    const prev = { perspectiveWeights: store.perspectiveWeights, aggregationRules: store.aggregationRules };
    store.perspectiveWeights = perspectiveWeights;
    if (aggregationRules) store.aggregationRules = aggregationRules;
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'PerspectiveWeights',
      recordId: 'GLOBAL-WEIGHTS',
      previousValues: prev as unknown as Record<string, unknown>,
      updatedValues: { perspectiveWeights, aggregationRules } as unknown as Record<string, unknown>,
      summary: 'Updated BSC perspective weights (100%) and aggregation rules',
    });
    res.json({ perspectiveWeights: store.perspectiveWeights, aggregationRules: store.aggregationRules });
  });

  router.put('/api/admin/governance/rating-scales', bscAccessGuard(store, 'Governance', 'Update'), (req, res) => {
    const { ratingScales } = req.body as { ratingScales: typeof store.ratingScales };
    if (!Array.isArray(ratingScales) || ratingScales.length === 0) {
      res.status(400).json({ error: 'Rating scales array is required.' });
      return;
    }
    const distSum = ratingScales.reduce((s, r) => s + Number(r.targetDistributionPercent || 0), 0);
    if (Math.abs(distSum - 100) > 0.01) {
      res.status(400).json({ error: `20-70-10 calibration distribution must sum to 100% (currently ${distSum}%).` });
      return;
    }
    const prev = store.ratingScales;
    store.ratingScales = ratingScales;
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'RatingScales',
      recordId: '20-70-10-CALIBRATION',
      previousValues: { count: prev.length },
      updatedValues: { ratingScales },
      summary: 'Updated performance rating scales and 20-70-10 calibration targets',
    });
    res.json(store.ratingScales);
  });

  router.post('/api/admin/governance/objective-templates', bscAccessGuard(store, 'Governance', 'Create'), (req, res) => {
    const obj = req.body as typeof store.objectiveTemplates[number];
    if (!obj.code?.trim() || !obj.titleEn?.trim()) {
      res.status(400).json({ error: 'Code and English title are required' });
      return;
    }
    const created = { ...obj, id: `OBJ-T${Date.now()}` };
    store.objectiveTemplates.push(created);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'ObjectiveTemplate',
      recordId: created.code,
      previousValues: null,
      updatedValues: created as unknown as Record<string, unknown>,
      summary: `Added standard objective template ${created.code}`,
    });
    res.status(201).json(created);
  });

  router.post('/api/admin/governance/kpi-templates', bscAccessGuard(store, 'Governance', 'Create'), (req, res) => {
    const kpi = req.body as typeof store.kpiTemplates[number];
    if (!kpi.code?.trim() || !kpi.nameEn?.trim()) {
      res.status(400).json({ error: 'KPI code and name are required' });
      return;
    }
    const created = { ...kpi, id: `KPI-T${Date.now()}` };
    store.kpiTemplates.push(created);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'KpiTemplate',
      recordId: created.code,
      previousValues: null,
      updatedValues: created as unknown as Record<string, unknown>,
      summary: `Added standard KPI template ${created.code} (${created.measurementType})`,
    });
    res.status(201).json(created);
  });

  router.put('/api/admin/governance/workflows/:id', bscAccessGuard(store, 'Governance', 'Update'), (req, res) => {
    const idx = store.workflows.findIndex((w) => w.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Workflow rule not found' });
      return;
    }
    const prev = store.workflows[idx];
    const updated = { ...prev, ...req.body, id: prev.id };
    if (updated.pipAcknowledgmentSlaDays < 1) {
      res.status(400).json({ error: 'PIP acknowledgment SLA must be at least 1 day.' });
      return;
    }
    store.workflows[idx] = updated;
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'ApprovalWorkflowRule',
      recordId: updated.id,
      previousValues: prev as unknown as Record<string, unknown>,
      updatedValues: updated as unknown as Record<string, unknown>,
      summary: `Updated workflow SLA rules for ${updated.entityType}`,
    });
    res.json(updated);
  });

  router.post('/api/admin/governance/holidays', bscAccessGuard(store, 'Settings', 'Update'), (req, res) => {
    const hol = req.body as typeof store.holidays[number];
    if (!hol.nameEn?.trim() || !hol.nameAm?.trim()) {
      res.status(400).json({ error: 'Holiday English and Amharic names are required.' });
      return;
    }
    const branch = hol.branchScope && hol.branchScope !== 'All'
      ? store.orgUnits.find((o) => o.id === hol.branchScope)
      : null;
    const created = {
      ...hol,
      id: `HOL-${Date.now()}`,
      branchScopeName: branch ? branch.nameEn : 'All 19 Branches',
    };
    store.holidays.push(created);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'EthiopianHoliday',
      recordId: created.id,
      previousValues: null,
      updatedValues: created as unknown as Record<string, unknown>,
      summary: `Added Ethiopian holiday ${created.nameEn} (EC ${created.ecMonth}/${created.ecDay})`,
    });
    res.status(201).json(created);
  });

  router.delete('/api/admin/governance/holidays/:id', bscAccessGuard(store, 'Settings', 'Delete'), (req, res) => {
    const idx = store.holidays.findIndex((h) => h.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Holiday not found' });
      return;
    }
    const [removed] = store.holidays.splice(idx, 1);
    recordAuditEntry(store, req, {
      actionType: 'Delete',
      entityType: 'EthiopianHoliday',
      recordId: removed.id,
      previousValues: removed as unknown as Record<string, unknown>,
      updatedValues: null,
      summary: `Removed Ethiopian holiday ${removed.nameEn}`,
    });
    res.json({ deleted: true });
  });

  router.put('/api/admin/settings', bscAccessGuard(store, 'Settings', 'ManageSettings'), (req, res) => {
    const prev = { ...store.settings };
    const next = { ...store.settings, ...req.body };
    store.settings = next;
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'EnterpriseSettings',
      recordId: 'GLOBAL-SETTINGS',
      previousValues: prev as unknown as Record<string, unknown>,
      updatedValues: next as unknown as Record<string, unknown>,
      summary: `Updated enterprise settings (Calendar: ${next.calendarMode}, Lang: ${next.defaultLanguage})`,
    });
    res.json(store.settings);
  });

  // =========================================================================
  // Module 5: BSC Eligibility & Exclusions
  // =========================================================================
  router.get('/api/admin/eligibility', bscAccessGuard(store, 'BscEligibility', 'Read'), (req, res) => {
    const periodId = String(req.query.periodId || store.periods[0].id);
    const period = store.periods.find((p) => p.id === periodId) || store.periods[0];
    const branchId = String(req.query.branchId || '').trim();
    const directorateId = String(req.query.directorateId || '').trim();
    const statusFilter = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(200, Math.max(5, Number(req.query.pageSize || 25)));

    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const allowedOrgSet =
      ctx.scopeLevel === 'OrganizationWide' ? null : getDescendantOrgIds(store, ctx.scopedOrgUnitIds);

    const matchingEmployees = store.employees.filter((e) => {
      if (allowedOrgSet && !allowedOrgSet.has(e.orgUnitId) && !allowedOrgSet.has(e.branchId)) return false;
      if (branchId && e.branchId !== branchId) return false;
      if (directorateId && e.directorateId !== directorateId) return false;
      const override = store.eligibilityOverrides.get(`${period.id}:${e.id}`);
      const effStatus = override?.status ?? e.eligibilityStatus;
      if (statusFilter && effStatus !== statusFilter) return false;
      if (search) {
        const hay = `${e.employeeCode} ${e.fullNameEn} ${e.fullNameAm} ${e.branchNameEn} ${override?.exclusionReason || e.exclusionReason || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const start = (page - 1) * pageSize;
    const slice = matchingEmployees.slice(start, start + pageSize).map((e): EligibilityRecord => {
      const key = `${period.id}:${e.id}`;
      const existing = store.eligibilityOverrides.get(key);
      if (existing) return existing;
      return {
        id: key,
        periodId: period.id,
        periodNameEn: period.nameEn,
        employeeId: e.id,
        employeeCode: e.employeeCode,
        fullNameEn: e.fullNameEn,
        fullNameAm: e.fullNameAm,
        branchId: e.branchId,
        branchNameEn: e.branchNameEn,
        directorateNameEn: e.directorateNameEn,
        jobGrade: e.jobGrade,
        status: e.eligibilityStatus,
        exclusionReason: e.exclusionReason,
        effectiveDateGc: e.effectiveDateGc,
        history: [],
      };
    });

    res.json({
      items: slice,
      totalCount: matchingEmployees.length,
      page,
      pageSize,
    });
  });

  router.post('/api/admin/eligibility/bulk-update', bscAccessGuard(store, 'BscEligibility', 'Update'), (req, res) => {
    const { periodId, employeeIds, newStatus, exclusionReason, effectiveDateGc, submitForApproval } = req.body as {
      periodId: string;
      employeeIds: string[];
      newStatus: EligibilityStatus;
      exclusionReason?: string;
      effectiveDateGc: string;
      submitForApproval?: boolean;
    };
    if (!Array.isArray(employeeIds) || employeeIds.length === 0) {
      res.status(400).json({ error: 'Select at least one employee.' });
      return;
    }
    const period = store.periods.find((p) => p.id === periodId) || store.periods[0];
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const targetStatus: EligibilityStatus = submitForApproval ? 'PendingOverride' : newStatus;

    const updatedIds: string[] = [];
    for (const empId of employeeIds) {
      const emp = store.employees.find((e) => e.id === empId);
      if (!emp) continue;
      if (!isOrgUnitInScope(store, ctx, emp.orgUnitId) && !isOrgUnitInScope(store, ctx, emp.branchId)) continue;
      const key = `${period.id}:${emp.id}`;
      const prevRec = store.eligibilityOverrides.get(key);
      const prevStatus = prevRec?.status ?? emp.eligibilityStatus;
      const record: EligibilityRecord = {
        id: key,
        periodId: period.id,
        periodNameEn: period.nameEn,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullNameEn: emp.fullNameEn,
        fullNameAm: emp.fullNameAm,
        branchId: emp.branchId,
        branchNameEn: emp.branchNameEn,
        directorateNameEn: emp.directorateNameEn,
        jobGrade: emp.jobGrade,
        status: targetStatus,
        exclusionReason: targetStatus === 'Eligible' ? undefined : exclusionReason || 'Administrative Exclusion',
        effectiveDateGc: effectiveDateGc || new Date().toISOString().slice(0, 10),
        requestedBy: ctx.user.username,
        history: [
          ...(prevRec?.history ?? []),
          {
            dateGc: new Date().toISOString(),
            previousStatus: prevStatus,
            newStatus: targetStatus,
            reason: exclusionReason || 'Period eligibility update',
            actor: ctx.user.username,
          },
        ],
      };
      store.eligibilityOverrides.set(key, record);
      emp.eligibilityStatus = targetStatus;
      emp.exclusionReason = record.exclusionReason;
      emp.effectiveDateGc = record.effectiveDateGc;
      updatedIds.push(emp.employeeCode);
    }

    if (updatedIds.length >= 5) {
      realtimeHub.runBackgroundJob({
        jobType: 'EligibilityRecalculation',
        titleEn: `Eligibility Recalculation (${updatedIds.length} staff)`,
        titleAm: `የBSC ብቁነት ድጋሚ ስሌት (${updatedIds.length} ሰራተኞች)`,
        completeMessageEn: `Updated ${updatedIds.length} employee eligibility records for ${period.code}`,
        completeMessageAm: `${updatedIds.length} የሰራተኞች ብቁነት መዝገቦች ታድሰዋል`,
      });
    }

    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'BscEligibility',
      recordId: updatedIds.length === 1 ? updatedIds[0] : `BULK-${updatedIds.length}`,
      previousValues: null,
      updatedValues: { periodId: period.id, targetStatus, exclusionReason, count: updatedIds.length },
      summary: `Updated BSC eligibility to ${targetStatus} for ${updatedIds.length} employee(s)`,
    });
    res.json({ updatedCount: updatedIds.length, targetStatus });
  });

  router.post('/api/admin/eligibility/:employeeId/decision', bscAccessGuard(store, 'BscEligibility', 'Approve'), (req, res) => {
    const { periodId, approve, remarks } = req.body as { periodId: string; approve: boolean; remarks?: string };
    const emp = store.employees.find((e) => e.id === req.params.employeeId);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found' });
      return;
    }
    const period = store.periods.find((p) => p.id === periodId) || store.periods[0];
    const key = `${period.id}:${emp.id}`;
    const existing = store.eligibilityOverrides.get(key);
    const prevStatus = existing?.status ?? emp.eligibilityStatus;
    const finalStatus: EligibilityStatus = approve ? 'Excluded' : 'Eligible';
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));

    const updated: EligibilityRecord = {
      id: key,
      periodId: period.id,
      periodNameEn: period.nameEn,
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      fullNameEn: emp.fullNameEn,
      fullNameAm: emp.fullNameAm,
      branchId: emp.branchId,
      branchNameEn: emp.branchNameEn,
      directorateNameEn: emp.directorateNameEn,
      jobGrade: emp.jobGrade,
      status: finalStatus,
      exclusionReason: approve ? existing?.exclusionReason || 'Approved Override' : undefined,
      effectiveDateGc: existing?.effectiveDateGc || new Date().toISOString().slice(0, 10),
      approvedBy: ctx.user.username,
      history: [
        ...(existing?.history ?? []),
        {
          dateGc: new Date().toISOString(),
          previousStatus: prevStatus,
          newStatus: finalStatus,
          reason: remarks || (approve ? 'Override approved' : 'Override rejected'),
          actor: ctx.user.username,
        },
      ],
    };
    store.eligibilityOverrides.set(key, updated);
    emp.eligibilityStatus = finalStatus;
    emp.exclusionReason = updated.exclusionReason;

    recordAuditEntry(store, req, {
      actionType: approve ? 'Approve' : 'Reject',
      entityType: 'BscEligibilityOverride',
      recordId: emp.employeeCode,
      previousValues: { status: prevStatus },
      updatedValues: { status: finalStatus, remarks },
      summary: `${approve ? 'Approved' : 'Rejected'} eligibility override for ${emp.employeeCode}`,
    });
    res.json(updated);
  });

  // =========================================================================
  // Module 6: Bulk Strategic Plan Import (PlanImport)
  // =========================================================================
  router.get('/api/admin/plan-imports', bscAccessGuard(store, 'PlanImport', 'Read'), (_req, res) => {
    res.json(store.planBatches);
  });

  router.post('/api/admin/plan-imports/validate', bscAccessGuard(store, 'PlanImport', 'Create'), (req, res) => {
    const { rows } = req.body as {
      rows: {
        perspective: string;
        objectiveCode: string;
        objectiveTitle: string;
        objectiveWeight: number;
        kpiCode: string;
        kpiName: string;
        measurementType: string;
        polarity: string;
        q1Target: number;
        q2Target: number;
        q3Target: number;
        q4Target: number;
        parentAlignmentCode: string;
      }[];
    };
    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ error: 'No plan rows supplied for validation.' });
      return;
    }

    const seenKpis = new Set<string>();
    const perspectiveWeights: Record<string, number> = {
      Financial: 0,
      Customer: 0,
      InternalProcess: 0,
      LearningGrowth: 0,
    };
    const seenObjectives = new Set<string>();

    const parsedRows: PlanImportParsedRow[] = rows.map((r, idx) => {
      const errors: string[] = [];
      const pKey = String(r.perspective || '').trim();
      if (!['Financial', 'Customer', 'InternalProcess', 'LearningGrowth'].includes(pKey)) {
        errors.push(`Invalid perspective "${pKey}"`);
      }
      if (!r.objectiveCode?.trim() || !r.objectiveTitle?.trim()) {
        errors.push('Objective code and title are required');
      }
      if (!r.kpiCode?.trim() || !r.kpiName?.trim()) {
        errors.push('KPI code and name are required');
      }
      const weight = Number(r.objectiveWeight || 0);
      if (weight <= 0 || weight > 100) {
        errors.push('Objective weight must be between 1 and 100');
      }
      const kpiKey = `${r.objectiveCode}::${r.kpiCode}`.toUpperCase();
      const isDuplicate = seenKpis.has(kpiKey);
      if (isDuplicate) errors.push(`Duplicate KPI code ${r.kpiCode} under ${r.objectiveCode}`);
      seenKpis.add(kpiKey);

      if (!r.parentAlignmentCode?.trim()) {
        errors.push('Missing parent strategic alignment code');
      }

      const objKey = `${pKey}::${r.objectiveCode}`.toUpperCase();
      if (!seenObjectives.has(objKey) && pKey in perspectiveWeights) {
        seenObjectives.add(objKey);
        perspectiveWeights[pKey] += weight;
      }

      return {
        rowNumber: idx + 1,
        perspective: pKey,
        objectiveCode: r.objectiveCode,
        objectiveTitle: r.objectiveTitle,
        objectiveWeight: weight,
        kpiCode: r.kpiCode,
        kpiName: r.kpiName,
        measurementType: r.measurementType || 'Percentage',
        polarity: r.polarity || 'Positive',
        q1Target: Number(r.q1Target || 0),
        q2Target: Number(r.q2Target || 0),
        q3Target: Number(r.q3Target || 0),
        q4Target: Number(r.q4Target || 0),
        parentAlignmentCode: r.parentAlignmentCode || '',
        errors,
        isDuplicate,
      };
    });

    const totalPerspectiveWeight = Object.values(perspectiveWeights).reduce((a, b) => a + b, 0);
    res.json({
      rows: parsedRows,
      totalRows: parsedRows.length,
      validRows: parsedRows.filter((r) => r.errors.length === 0).length,
      errorRows: parsedRows.filter((r) => r.errors.length > 0).length,
      perspectiveWeightSummary: perspectiveWeights,
      totalPerspectiveWeight,
    });
  });

  router.post('/api/admin/plan-imports/commit', bscAccessGuard(store, 'PlanImport', 'Create'), (req, res) => {
    const {
      fileName,
      templateFormat,
      periodId,
      orgUnitId,
      rows,
      perspectiveWeightSummary,
    } = req.body as {
      fileName: string;
      templateFormat: PlanImportBatch['templateFormat'];
      periodId: string;
      orgUnitId: string;
      rows: PlanImportParsedRow[];
      perspectiveWeightSummary: PlanImportBatch['perspectiveWeightSummary'];
    };

    const sum =
      (perspectiveWeightSummary?.Financial || 0) +
      (perspectiveWeightSummary?.Customer || 0) +
      (perspectiveWeightSummary?.InternalProcess || 0) +
      (perspectiveWeightSummary?.LearningGrowth || 0);

    if (Math.abs(sum - 100) > 0.01) {
      res.status(400).json({ error: `Perspective weights must sum to 100% before submitting (currently ${sum}%).` });
      return;
    }

    const period = store.periods.find((p) => p.id === periodId) || store.periods[0];
    const orgUnit = store.orgUnits.find((o) => o.id === orgUnitId) || store.orgUnits[0];
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));

    const batch: PlanImportBatch = {
      id: `IMP-${Date.now()}`,
      batchCode: `BSC-${period.fiscalYearEc}-${orgUnit.code}-${store.planBatches.length + 1}`,
      fileName: fileName || 'uploaded_plan.csv',
      templateFormat: templateFormat || 'Standard_BSC_2026',
      periodId: period.id,
      periodNameEn: period.nameEn,
      orgUnitId: orgUnit.id,
      orgUnitNameEn: orgUnit.nameEn,
      totalRows: rows.length,
      validRows: rows.filter((r) => r.errors.length === 0).length,
      errorRows: rows.filter((r) => r.errors.length > 0).length,
      perspectiveWeightSummary,
      status: 'PendingApproval',
      uploadedBy: ctx.user.username,
      uploadedAtGc: new Date().toISOString(),
      previewRows: rows.slice(0, 50),
    };

    store.planBatches.unshift(batch);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'PlanImportBatch',
      recordId: batch.batchCode,
      orgUnitId: orgUnit.id,
      orgUnitName: orgUnit.nameEn,
      previousValues: null,
      updatedValues: { fileName: batch.fileName, totalRows: batch.totalRows, perspectiveWeightSummary },
      summary: `Submitted strategic plan import batch ${batch.batchCode} (${batch.totalRows} rows) for approval`,
    });
    res.status(201).json(batch);
  });

  router.post('/api/admin/plan-imports/:id/:action', (req, res) => {
    const action = req.params.action;
    if (!['approve', 'reject', 'rollback'].includes(action)) {
      res.status(404).json({ error: 'Unknown batch action' });
      return;
    }
    const perm: PermissionAction = action === 'approve' ? 'Approve' : 'Reject';
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!ctx.permissions.PlanImport?.includes(perm)) {
      res.status(403).json({ error: `BscAccessGuard denied ${perm} on PlanImport` });
      return;
    }
    const batch = store.planBatches.find((b) => b.id === req.params.id);
    if (!batch) {
      res.status(404).json({ error: 'Import batch not found' });
      return;
    }
    const prevStatus = batch.status;
    if (action === 'approve') {
      batch.status = 'Processing';
      batch.approvedBy = ctx.user.username;
      batch.approvedAtGc = new Date().toISOString();
      realtimeHub.runBackgroundJob({
        jobType: 'PlanImportBatch',
        titleEn: `Strategic Plan Ingestion (${batch.batchCode})`,
        titleAm: `የስትራቴጂክ ዕቅድ ማስገቢያ (${batch.batchCode})`,
        completeMessageEn: `Batch ${batch.batchCode} (${batch.validRows} KPI rows) activated in BSC hierarchy`,
        completeMessageAm: `ዕቅድ ${batch.batchCode} በተሳካ ሁኔታ ወደ BSC መዋቅር ገብቷል`,
        onComplete: () => {
          batch.status = 'Completed';
        },
      });
    } else if (action === 'reject') {
      batch.status = 'Rejected';
    } else {
      batch.status = 'RolledBack';
    }

    recordAuditEntry(store, req, {
      actionType: action === 'approve' ? 'Approve' : 'Reject',
      entityType: 'PlanImportBatch',
      recordId: batch.batchCode,
      orgUnitId: batch.orgUnitId,
      orgUnitName: batch.orgUnitNameEn,
      previousValues: { status: prevStatus },
      updatedValues: { status: batch.status },
      summary: `${action.toUpperCase()} strategic plan import batch ${batch.batchCode}`,
    });
    res.json(batch);
  });

  // =========================================================================
  // Balanced Scorecard Module (BalancedScorecard)
  // =========================================================================
  function computeObjectiveScore(obj: Pick<ScorecardObjective, 'polarity' | 'q1Target' | 'q1Actual' | 'q2Target' | 'q2Actual' | 'q3Target' | 'q3Actual' | 'q4Target' | 'q4Actual'>): number {
    const quarters: [number, number][] = [
      [obj.q1Target, obj.q1Actual],
      [obj.q2Target, obj.q2Actual],
      [obj.q3Target, obj.q3Actual],
      [obj.q4Target, obj.q4Actual],
    ];
    const active = quarters.filter(([t, a]) => t > 0 && a > 0);
    if (active.length === 0) return 0;
    const sum = active.reduce((acc, [target, actual]) => {
      let ratio = 100;
      if (obj.polarity === 'Negative' || obj.polarity === 'Inverse') {
        ratio = actual <= 0 ? 100 : (target / actual) * 100;
      } else {
        ratio = target <= 0 ? 100 : (actual / target) * 100;
      }
      return acc + Math.min(120, Math.max(0, ratio));
    }, 0);
    return Number((sum / active.length).toFixed(1));
  }

  router.get('/api/bsc/scorecards', bscAccessGuard(store, 'BalancedScorecard', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const periodId = String(req.query.periodId || store.periods[0].id);
    const orgUnitId = String(req.query.orgUnitId || '').trim();
    const perspective = String(req.query.perspective || '').trim();
    const scopeMode = String(req.query.scopeMode || '').trim();

    if (orgUnitId && ctx.scopeLevel !== 'OrganizationWide' && !isRecordUnitInScope(ctx, orgUnitId)) {
      res.status(403).json({
        error: 'Forbidden',
        message: `Organizational unit ${orgUnitId} is outside active user scope (${ctx.scopeLevel}).`,
      });
      return;
    }

    const emp = store.employees.find((e) => e.id === ctx.user.employeeId);
    const scoped = store.scorecardObjectives.filter((o) => {
      if (o.periodId !== periodId) return false;
      if (orgUnitId && o.orgUnitId !== orgUnitId) return false;
      if (perspective && o.perspective !== perspective) return false;
      if (!isRecordUnitInScope(ctx, o.orgUnitId)) return false;
      if (scopeMode === 'personal' && emp) {
        const isPersonalMatch =
          o.orgUnitId === emp.orgUnitId ||
          o.ownerNameEn === emp.fullNameEn ||
          (ctx.scopeLevel === 'OrganizationWide' && o.orgUnitId === 'ORG-GD') ||
          o.orgUnitId === emp.branchId;
        if (!isPersonalMatch) return false;
      }
      return true;
    });

    const perspectives: BscPerspective[] = ['Financial', 'Customer', 'InternalProcess', 'LearningGrowth'];
    const perspectiveBreakdown = perspectives.map((pKey) => {
      const config = store.perspectiveWeights.find((w) => w.perspectiveKey === pKey);
      const items = scoped.filter((o) => o.perspective === pKey);
      const weightSum = items.reduce((s, o) => s + o.weightPercent, 0);
      const avgScore =
        items.length > 0
          ? Number((items.reduce((s, o) => s + o.scorePercent, 0) / items.length).toFixed(1))
          : 0;
      return {
        perspective: pKey,
        nameEn: config?.nameEn || pKey,
        nameAm: config?.nameAm || pKey,
        configuredWeight: config?.defaultWeightPercent ?? 25,
        allocatedWeight: weightSum,
        objectiveCount: items.length,
        avgScore,
      };
    });

    const totalWeight = scoped.reduce((s, o) => s + (o.scorePercent > 0 ? o.weightPercent : 0), 0);
    const overallScore =
      totalWeight > 0
        ? Number(
            (
              scoped.reduce((s, o) => s + (o.scorePercent > 0 ? o.scorePercent * o.weightPercent : 0), 0) /
              totalWeight
            ).toFixed(1)
          )
        : 0;

    const periodObjectives = store.scorecardObjectives.filter((o) => o.periodId === periodId && isRecordUnitInScope(ctx, o.orgUnitId));
    const calcQScore = (items: ScorecardObjective[], q: 1 | 2 | 3 | 4): number => {
      const valid: { score: number; weight: number }[] = [];
      for (const o of items) {
        const t = o[`q${q}Target` as keyof ScorecardObjective] as number;
        const a = o[`q${q}Actual` as keyof ScorecardObjective] as number;
        if (t > 0 && a > 0) {
          const ratio =
            o.polarity === 'Negative' || o.polarity === 'Inverse' ? (t / a) * 100 : (a / t) * 100;
          valid.push({ score: Math.min(120, Math.max(0, ratio)), weight: o.weightPercent });
        }
      }
      const wSum = valid.reduce((s, v) => s + v.weight, 0);
      if (wSum === 0) return 0;
      return Number((valid.reduce((s, v) => s + v.score * v.weight, 0) / wSum).toFixed(1));
    };

    const branchQuarterlyTrends: BranchQuarterlyTrendSeries[] = store.orgUnits
      .filter((u) => u.isBranch && u.active && isRecordUnitInScope(ctx, u.id))
      .map((branch) => {
        const bObjs = periodObjectives.filter(
          (o) => o.orgUnitId === branch.id && (!perspective || o.perspective === perspective)
        );
        if (bObjs.length === 0) return null;
        const active = bObjs.filter((o) => o.scorePercent > 0);
        const wSum = active.reduce((s, o) => s + o.weightPercent, 0);
        const bOverall =
          wSum > 0
            ? Number((active.reduce((s, o) => s + o.scorePercent * o.weightPercent, 0) / wSum).toFixed(1))
            : 0;
        const fulfilledCount = bObjs.filter((o) => o.scorePercent >= 90 || o.status === 'Approved').length;
        const atRiskCount = bObjs.filter(
          (o) => o.status === 'AtRisk' || (o.scorePercent > 0 && o.scorePercent < 90)
        ).length;
        return {
          branchId: branch.id,
          branchCode: branch.code,
          branchNameEn: branch.nameEn.replace(' Branch', ''),
          branchNameAm: branch.nameAm,
          q1: calcQScore(bObjs, 1),
          q2: calcQScore(bObjs, 2),
          q3: calcQScore(bObjs, 3),
          q4: calcQScore(bObjs, 4),
          overallScore: bOverall,
          fulfillmentRate: Number(((fulfilledCount / bObjs.length) * 100).toFixed(1)),
          fulfilledCount,
          totalObjectives: bObjs.length,
          atRiskCount,
        };
      })
      .filter((item): item is BranchQuarterlyTrendSeries => item !== null);

    res.json({
      objectives: scoped,
      perspectiveBreakdown,
      overallScore,
      periods: store.periods,
      orgUnits: store.orgUnits.filter((u) => isRecordUnitInScope(ctx, u.id)),
      branchQuarterlyTrends,
    });
  });

  router.post('/api/bsc/scorecards/objectives', bscAccessGuard(store, 'BalancedScorecard', 'Create'), (req, res) => {
    const body = req.body as Partial<ScorecardObjective>;
    if (!body.code?.trim() || !body.titleEn?.trim() || !body.kpiNameEn?.trim() || !body.orgUnitId) {
      res.status(400).json({ error: 'Objective code, title, KPI name, and organizational unit are required.' });
      return;
    }
    const weight = Number(body.weightPercent || 0);
    if (weight <= 0 || weight > 100) {
      res.status(400).json({ error: 'Objective weight must be between 1% and 100%.' });
      return;
    }
    const unit = store.orgUnits.find((u) => u.id === body.orgUnitId);
    if (!unit) {
      res.status(400).json({ error: 'Valid organizational unit is required.' });
      return;
    }
    const parentObj = body.parentObjectiveId
      ? store.scorecardObjectives.find((o) => o.id === body.parentObjectiveId)
      : undefined;

    const draft: ScorecardObjective = {
      id: `BSC-OBJ-${Date.now()}`,
      periodId: body.periodId || store.periods[0].id,
      orgUnitId: unit.id,
      orgUnitNameEn: unit.nameEn,
      perspective: (body.perspective as BscPerspective) || 'InternalProcess',
      code: body.code.trim().toUpperCase(),
      titleEn: body.titleEn.trim(),
      titleAm: body.titleAm?.trim() || body.titleEn.trim(),
      weightPercent: weight,
      parentObjectiveId: parentObj?.id ?? null,
      parentObjectiveCode: parentObj?.code,
      ownerNameEn: body.ownerNameEn?.trim() || unit.headEmployeeName || 'Unit Head',
      kpiCode: body.kpiCode?.trim().toUpperCase() || `KPI-${store.scorecardObjectives.length + 101}`,
      kpiNameEn: body.kpiNameEn.trim(),
      kpiNameAm: body.kpiNameAm?.trim() || body.kpiNameEn.trim(),
      measurementType: (body.measurementType as KpiMeasurementType) || 'Percentage',
      polarity: (body.polarity as KpiPolarity) || 'Positive',
      unit: body.unit?.trim() || '%',
      q1Target: Number(body.q1Target || 0),
      q1Actual: Number(body.q1Actual || 0),
      q2Target: Number(body.q2Target || 0),
      q2Actual: Number(body.q2Actual || 0),
      q3Target: Number(body.q3Target || 0),
      q3Actual: Number(body.q3Actual || 0),
      q4Target: Number(body.q4Target || 0),
      q4Actual: Number(body.q4Actual || 0),
      scorePercent: 0,
      status: parentObj ? 'Aligned' : 'Draft',
    };
    draft.scorePercent = computeObjectiveScore(draft);
    store.scorecardObjectives.unshift(draft);

    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'ScorecardObjective',
      recordId: draft.code,
      orgUnitId: unit.id,
      orgUnitName: unit.nameEn,
      previousValues: null,
      updatedValues: draft as unknown as Record<string, unknown>,
      summary: `Created BSC objective ${draft.code} (${draft.perspective}, ${draft.weightPercent}%) for ${unit.nameEn}`,
    });
    res.status(201).json(draft);
  });

  router.put('/api/bsc/scorecards/objectives/:id', bscAccessGuard(store, 'BalancedScorecard', 'Update'), (req, res) => {
    const obj = store.scorecardObjectives.find((o) => o.id === req.params.id);
    if (!obj) {
      res.status(404).json({ error: 'Scorecard objective not found' });
      return;
    }
    const prev = { ...obj };
    const body = req.body as Partial<ScorecardObjective>;
    if (body.q1Target !== undefined) obj.q1Target = Number(body.q1Target);
    if (body.q1Actual !== undefined) obj.q1Actual = Number(body.q1Actual);
    if (body.q2Target !== undefined) obj.q2Target = Number(body.q2Target);
    if (body.q2Actual !== undefined) obj.q2Actual = Number(body.q2Actual);
    if (body.q3Target !== undefined) obj.q3Target = Number(body.q3Target);
    if (body.q3Actual !== undefined) obj.q3Actual = Number(body.q3Actual);
    if (body.q4Target !== undefined) obj.q4Target = Number(body.q4Target);
    if (body.q4Actual !== undefined) obj.q4Actual = Number(body.q4Actual);
    if (body.weightPercent !== undefined) obj.weightPercent = Number(body.weightPercent);
    if (body.status) obj.status = body.status;
    if (body.ownerNameEn) obj.ownerNameEn = body.ownerNameEn.trim();
    obj.scorePercent = computeObjectiveScore(obj);

    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'ScorecardObjective',
      recordId: obj.code,
      orgUnitId: obj.orgUnitId,
      orgUnitName: obj.orgUnitNameEn,
      previousValues: {
        q1Actual: prev.q1Actual,
        q2Actual: prev.q2Actual,
        q3Actual: prev.q3Actual,
        q4Actual: prev.q4Actual,
        scorePercent: prev.scorePercent,
        status: prev.status,
      },
      updatedValues: {
        q1Actual: obj.q1Actual,
        q2Actual: obj.q2Actual,
        q3Actual: obj.q3Actual,
        q4Actual: obj.q4Actual,
        scorePercent: obj.scorePercent,
        status: obj.status,
      },
      summary: `Updated Q1–Q4 actuals for BSC objective ${obj.code} (Score: ${obj.scorePercent}%)`,
    });
    res.json(obj);
  });

  // =========================================================================
  // Cascading Module (Cascading)
  // =========================================================================
  router.get('/api/bsc/cascading', bscAccessGuard(store, 'Cascading', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const periodId = String(req.query.periodId || store.periods[0].id);
    const perspective = String(req.query.perspective || '').trim();

    const links = store.cascadeLinks.filter((l) => {
      if (l.periodId !== periodId) return false;
      if (perspective && l.perspective !== perspective) return false;
      if (ctx.scopeLevel !== 'OrganizationWide') {
        return isRecordUnitInScope(ctx, l.childOrgUnitId) || isRecordUnitInScope(ctx, l.parentOrgUnitId);
      }
      return true;
    });

    const parentObjectives = store.scorecardObjectives.filter(
      (o) => o.periodId === periodId && (ctx.scopeLevel === 'OrganizationWide' || isRecordUnitInScope(ctx, o.orgUnitId) || o.orgUnitId === 'ORG-GD')
    );
    const scopedOrgUnits = store.orgUnits.filter((u) => isRecordUnitInScope(ctx, u.id));
    const alignedChildIds = new Set(links.map((l) => l.childOrgUnitId));
    const branches = scopedOrgUnits.filter((u) => u.isBranch);
    const alignedBranchesCount = branches.filter((b) => alignedChildIds.has(b.id)).length;

    res.json({
      links,
      parentObjectives,
      orgUnits: scopedOrgUnits,
      coverageStats: {
        totalLinks: links.length,
        totalOrgUnits: Math.max(1, scopedOrgUnits.length),
        alignedUnitsCount: alignedChildIds.size,
        alignedBranchesCount,
        totalBranches: branches.length,
        coveragePercent: Number(((alignedChildIds.size / Math.max(1, scopedOrgUnits.length)) * 100).toFixed(1)),
      },
    });
  });

  router.post('/api/bsc/cascading/cascade', bscAccessGuard(store, 'Cascading', 'Create'), (req, res) => {
    const {
      periodId,
      parentObjectiveId,
      childOrgUnitIds,
      childObjectiveTitleEn,
      allocatedWeightPercent,
    } = req.body as {
      periodId?: string;
      parentObjectiveId?: string;
      childOrgUnitIds?: string[];
      childObjectiveTitleEn?: string;
      allocatedWeightPercent?: number;
    };

    const parentObj = store.scorecardObjectives.find((o) => o.id === parentObjectiveId);
    if (!parentObj || !Array.isArray(childOrgUnitIds) || childOrgUnitIds.length === 0) {
      res.status(400).json({ error: 'Parent objective and at least one child organizational unit are required.' });
      return;
    }
    const parentUnit = store.orgUnits.find((u) => u.id === parentObj.orgUnitId) || store.orgUnits[0];
    const weight = Number(allocatedWeightPercent || parentObj.weightPercent);
    if (weight <= 0 || weight > 100) {
      res.status(400).json({ error: 'Allocated weight percent must be between 1 and 100.' });
      return;
    }

    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const createdLinks: CascadeAlignmentLink[] = [];

    for (const childId of childOrgUnitIds) {
      const childUnit = store.orgUnits.find((u) => u.id === childId);
      if (!childUnit) continue;

      const childCode = `${childUnit.code.replace(/[^A-Z0-9]/gi, '').slice(0, 6)}-${parentObj.perspective.slice(0, 3).toUpperCase()}-${store.cascadeLinks.length + 1}`;
      const titleEn = childObjectiveTitleEn?.trim()
        ? `${childObjectiveTitleEn.trim()} (${childUnit.code})`
        : `${parentObj.titleEn} — ${childUnit.nameEn}`;

      const link: CascadeAlignmentLink = {
        id: `CAS-${Date.now()}-${store.cascadeLinks.length + 1}`,
        periodId: periodId || parentObj.periodId,
        parentObjectiveId: parentObj.id,
        parentObjectiveCode: parentObj.code,
        parentObjectiveTitleEn: parentObj.titleEn,
        parentOrgUnitId: parentUnit.id,
        parentOrgUnitNameEn: parentUnit.nameEn,
        parentTier: parentUnit.tier,
        childOrgUnitId: childUnit.id,
        childOrgUnitNameEn: childUnit.nameEn,
        childTier: childUnit.tier,
        childObjectiveCode: childCode,
        childObjectiveTitleEn: titleEn,
        perspective: parentObj.perspective,
        allocatedWeightPercent: weight,
        alignmentStatus: 'Aligned',
        createdBy: ctx.user.username,
        createdAtGc: new Date().toISOString(),
      };
      store.cascadeLinks.unshift(link);
      createdLinks.push(link);

      // Materialize aligned child objective in the target unit's scorecard
      store.scorecardObjectives.unshift({
        id: `BSC-OBJ-${Date.now()}-${store.scorecardObjectives.length + 1}`,
        periodId: link.periodId,
        orgUnitId: childUnit.id,
        orgUnitNameEn: childUnit.nameEn,
        perspective: parentObj.perspective,
        code: childCode,
        titleEn,
        titleAm: `${parentObj.titleAm} (${childUnit.nameAm})`,
        weightPercent: weight,
        parentObjectiveId: parentObj.id,
        parentObjectiveCode: parentObj.code,
        ownerNameEn: childUnit.headEmployeeName || ctx.user.fullNameEn,
        kpiCode: parentObj.kpiCode,
        kpiNameEn: parentObj.kpiNameEn,
        kpiNameAm: parentObj.kpiNameAm,
        measurementType: parentObj.measurementType,
        polarity: parentObj.polarity,
        unit: parentObj.unit,
        q1Target: parentObj.q1Target,
        q1Actual: 0,
        q2Target: parentObj.q2Target,
        q2Actual: 0,
        q3Target: parentObj.q3Target,
        q3Actual: 0,
        q4Target: parentObj.q4Target,
        q4Actual: 0,
        scorePercent: 0,
        status: 'Aligned',
      });
    }

    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'CascadeAlignmentLink',
      recordId: parentObj.code,
      orgUnitId: parentUnit.id,
      orgUnitName: parentUnit.nameEn,
      previousValues: null,
      updatedValues: {
        parentObjectiveCode: parentObj.code,
        cascadedToCount: createdLinks.length,
        childUnitIds: createdLinks.map((l) => l.childOrgUnitId),
      },
      summary: `Cascaded ${parentObj.code} downward to ${createdLinks.length} organizational unit(s)`,
    });

    res.status(201).json({ createdLinks });
  });

  // =========================================================================
  // Mini HRM & Employee Salary Registry (MiniHrm)
  // =========================================================================
  router.get('/api/hrm/employees', bscAccessGuard(store, 'MiniHrm', 'Read'), (req, res) => {
    const base = filterEmployees(req);
    const employmentType = String(req.query.employmentType || '').trim();
    const filtered = employmentType ? base.filter((e) => e.employmentType === employmentType) : base;

    const totalPayrollEtb = filtered.reduce((sum, e) => sum + (e.grossSalaryEtb || 0), 0);
    const avgGrossSalaryEtb = filtered.length > 0 ? Math.round(totalPayrollEtb / filtered.length) : 0;
    const permanentCount = filtered.filter((e) => e.employmentType === 'Permanent').length;
    const probationOrContractCount = filtered.length - permanentCount;

    const sortField = String(req.query.sortField || 'employeeCode');
    const sortDir = String(req.query.sortDir || 'asc') === 'desc' ? -1 : 1;
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(200, Math.max(5, Number(req.query.pageSize || 25)));

    const sorted = [...filtered].sort((a, b) => {
      const rawA = (a as unknown as Record<string, unknown>)[sortField];
      const rawB = (b as unknown as Record<string, unknown>)[sortField];
      if (typeof rawA === 'number' && typeof rawB === 'number') {
        return (rawA - rawB) * sortDir;
      }
      return String(rawA ?? '').localeCompare(String(rawB ?? '')) * sortDir;
    });

    const start = (page - 1) * pageSize;
    res.json({
      items: sorted.slice(start, start + pageSize),
      totalCount: filtered.length,
      page,
      pageSize,
      summary: {
        totalPayrollEtb,
        avgGrossSalaryEtb,
        permanentCount,
        probationOrContractCount,
      },
    });
  });

  router.post('/api/hrm/employees', bscAccessGuard(store, 'MiniHrm', 'Create'), (req, res) => {
    const body = req.body as Partial<Employee>;
    if (!body.fullNameEn?.trim() || !body.orgUnitId || !body.jobTitleEn?.trim()) {
      res.status(400).json({ error: 'Full name (English), job title, and organizational unit are required.' });
      return;
    }
    const basicSalary = Number(body.basicSalaryEtb || 0);
    const housingAllowance = Number(body.housingAllowanceEtb || 0);
    const transportAllowance = Number(body.transportAllowanceEtb || 0);
    if (basicSalary <= 0) {
      res.status(400).json({ error: 'Basic monthly salary (ETB) must be greater than zero.' });
      return;
    }

    const targetUnit = store.orgUnits.find((u) => u.id === body.orgUnitId);
    if (!targetUnit) {
      res.status(400).json({ error: 'Selected organizational unit does not exist.' });
      return;
    }

    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!isOrgUnitInScope(store, ctx, targetUnit.id)) {
      res.status(403).json({ error: 'IOrgScopeAccessService denied registering employee outside authorized unit scope.' });
      return;
    }

    const seq = store.employees.length + 1;
    const code = (body.employeeCode?.trim() || `EMP-${String(seq).padStart(5, '0')}`).toUpperCase();
    if (store.employees.some((e) => e.employeeCode.toUpperCase() === code)) {
      res.status(409).json({ error: `Employee code ${code} already exists.` });
      return;
    }

    let resolvedBranch = targetUnit.isBranch ? targetUnit : undefined;
    if (!resolvedBranch && targetUnit.parentId) {
      resolvedBranch = store.orgUnits.find((u) => u.id === targetUnit.parentId && u.isBranch);
    }
    const branch = resolvedBranch || store.orgUnits.find((u) => u.id === 'ORG-BR-01')!;
    const grossSalary = basicSalary + housingAllowance + transportAllowance;
    const todayGc = new Date().toISOString().slice(0, 10);

    const emp: Employee = {
      id: `emp-${seq}`,
      employeeCode: code,
      fullNameEn: body.fullNameEn.trim(),
      fullNameAm: body.fullNameAm?.trim() || body.fullNameEn.trim(),
      email: body.email?.trim() || `${code.toLowerCase()}@epss.gov.et`,
      phone: body.phone?.trim() || '+251-911-000000',
      gender: body.gender === 'Female' ? 'Female' : 'Male',
      nationalId: body.nationalId?.trim() || `FAYDA-${10000000 + seq}`,
      bankAccount: body.bankAccount?.trim() || `1000${20000000 + seq}`,
      jobTitleEn: body.jobTitleEn.trim(),
      jobTitleAm: body.jobTitleAm?.trim() || body.jobTitleEn.trim(),
      jobGrade: body.jobGrade?.trim() || 'G-11',
      employmentType: body.employmentType || 'Permanent',
      basicSalaryEtb: basicSalary,
      housingAllowanceEtb: housingAllowance,
      transportAllowanceEtb: transportAllowance,
      grossSalaryEtb: grossSalary,
      latestAppraisalScore: Number(body.latestAppraisalScore || 85),
      completedTasksCount: Number(body.completedTasksCount || 10),
      assignedTasksCount: Number(body.assignedTasksCount || 10),
      orgUnitId: targetUnit.id,
      orgUnitNameEn: targetUnit.nameEn,
      orgUnitNameAm: targetUnit.nameAm,
      branchId: branch.id,
      branchNameEn: branch.nameEn,
      branchNameAm: branch.nameAm,
      directorateId: targetUnit.tier === 4 ? targetUnit.id : 'ORG-DIR-OPS',
      directorateNameEn: targetUnit.tier === 4 ? targetUnit.nameEn : 'Regional Operations Coordination',
      departmentId: targetUnit.id,
      departmentNameEn: targetUnit.nameEn,
      supervisorId: 'emp-1',
      supervisorNameEn: 'Shimelis Wagaw',
      matrixSupervisorId: null,
      matrixSupervisorNameEn: null,
      hireDateGc: body.hireDateGc || todayGc,
      employmentStatus: body.employmentType === 'Probation' ? 'Probation' : 'Active',
      eligibilityStatus: body.employmentType === 'Probation' ? 'Excluded' : 'Eligible',
      exclusionReason: body.employmentType === 'Probation' ? 'Probation (< 6 months)' : undefined,
      effectiveDateGc: body.effectiveDateGc || todayGc,
    };

    store.employees.unshift(emp);
    targetUnit.directEmployeeCount += 1;
    targetUnit.employeeCount += 1;

    // Also add corresponding standard user account entry
    const username = emp.email.split('@')[0] || code.toLowerCase();
    if (!store.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      store.users.unshift({
        id: `usr-${store.users.length + 1}`,
        username,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullNameEn: emp.fullNameEn,
        fullNameAm: emp.fullNameAm,
        email: emp.email,
        roles: ['StandardEmployee'],
        scopeLevel: 'Self',
        scopedOrgUnitIds: [targetUnit.id],
        scopedOrgUnitNames: [targetUnit.nameEn],
        isActive: true,
        isLocked: false,
        lastLoginGc: null,
        branchNameEn: branch.nameEn,
      });
    }

    store.orgHistory.unshift({
      id: `OH-${Date.now()}`,
      orgUnitId: targetUnit.id,
      changeType: 'Created',
      descriptionEn: `Registered HRM personnel ${emp.fullNameEn} (${emp.employeeCode}, ${emp.jobGrade}, Gross ETB ${grossSalary.toLocaleString()})`,
      descriptionAm: `አዲስ ሰራተኛ ${emp.fullNameAm} (${emp.employeeCode}) በደመወዝ ETB ${grossSalary.toLocaleString()} ተመዝግቧል`,
      actorUsername: ctx.user.username,
      effectiveDateGc: emp.effectiveDateGc,
      recordedAtGc: new Date().toISOString(),
    });

    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'HrmEmployee',
      recordId: emp.employeeCode,
      orgUnitId: targetUnit.id,
      orgUnitName: targetUnit.nameEn,
      previousValues: null,
      updatedValues: {
        employeeCode: emp.employeeCode,
        fullNameEn: emp.fullNameEn,
        jobGrade: emp.jobGrade,
        employmentType: emp.employmentType,
        basicSalaryEtb: emp.basicSalaryEtb,
        grossSalaryEtb: emp.grossSalaryEtb,
      },
      summary: `Registered HRM employee ${emp.employeeCode} (${emp.fullNameEn}) with gross salary ETB ${grossSalary.toLocaleString()}`,
    });

    res.status(201).json(emp);
  });

  router.put('/api/hrm/employees/:id', bscAccessGuard(store, 'MiniHrm', 'Update'), (req, res) => {
    const emp = store.employees.find((e) => e.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: 'Employee record not found' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!isOrgUnitInScope(store, ctx, emp.orgUnitId)) {
      res.status(403).json({ error: 'IOrgScopeAccessService denied HRM update outside authorized unit scope.' });
      return;
    }

    const prev = {
      fullNameEn: emp.fullNameEn,
      jobTitleEn: emp.jobTitleEn,
      jobGrade: emp.jobGrade,
      employmentType: emp.employmentType,
      basicSalaryEtb: emp.basicSalaryEtb,
      housingAllowanceEtb: emp.housingAllowanceEtb,
      transportAllowanceEtb: emp.transportAllowanceEtb,
      grossSalaryEtb: emp.grossSalaryEtb,
    };

    const body = req.body as Partial<Employee>;
    if (body.fullNameEn?.trim()) emp.fullNameEn = body.fullNameEn.trim();
    if (body.fullNameAm?.trim()) emp.fullNameAm = body.fullNameAm.trim();
    if (body.phone?.trim()) emp.phone = body.phone.trim();
    if (body.email?.trim()) emp.email = body.email.trim();
    if (body.gender) emp.gender = body.gender;
    if (body.nationalId?.trim()) emp.nationalId = body.nationalId.trim();
    if (body.bankAccount?.trim()) emp.bankAccount = body.bankAccount.trim();
    if (body.jobTitleEn?.trim()) emp.jobTitleEn = body.jobTitleEn.trim();
    if (body.jobTitleAm?.trim()) emp.jobTitleAm = body.jobTitleAm.trim();
    if (body.jobGrade?.trim()) emp.jobGrade = body.jobGrade.trim();
    if (body.employmentType) emp.employmentType = body.employmentType;
    if (body.basicSalaryEtb !== undefined) emp.basicSalaryEtb = Math.max(0, Number(body.basicSalaryEtb));
    if (body.housingAllowanceEtb !== undefined) emp.housingAllowanceEtb = Math.max(0, Number(body.housingAllowanceEtb));
    if (body.transportAllowanceEtb !== undefined) emp.transportAllowanceEtb = Math.max(0, Number(body.transportAllowanceEtb));
    emp.grossSalaryEtb = emp.basicSalaryEtb + emp.housingAllowanceEtb + emp.transportAllowanceEtb;

    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'HrmEmployee',
      recordId: emp.employeeCode,
      orgUnitId: emp.orgUnitId,
      orgUnitName: emp.orgUnitNameEn,
      previousValues: prev,
      updatedValues: {
        fullNameEn: emp.fullNameEn,
        jobTitleEn: emp.jobTitleEn,
        jobGrade: emp.jobGrade,
        employmentType: emp.employmentType,
        basicSalaryEtb: emp.basicSalaryEtb,
        housingAllowanceEtb: emp.housingAllowanceEtb,
        transportAllowanceEtb: emp.transportAllowanceEtb,
        grossSalaryEtb: emp.grossSalaryEtb,
      },
      summary: `Updated HRM profile & salary for ${emp.employeeCode} (Gross ETB ${emp.grossSalaryEtb.toLocaleString()})`,
    });

    res.json(emp);
  });

  router.get('/api/hrm/employees/export', bscAccessGuard(store, 'MiniHrm', 'Export'), (req, res) => {
    const filtered = filterEmployees(req);
    const csv = buildCsv(
      ['EmployeeCode', 'FullNameEn', 'FullNameAm', 'Phone', 'NationalId', 'BankAccount', 'JobTitle', 'Grade', 'Type', 'BasicSalaryETB', 'AllowancesETB', 'GrossSalaryETB', 'Branch'],
      filtered.slice(0, 10500).map((e) => [
        e.employeeCode,
        e.fullNameEn,
        e.fullNameAm,
        e.phone,
        e.nationalId,
        e.bankAccount,
        e.jobTitleEn,
        e.jobGrade,
        e.employmentType,
        e.basicSalaryEtb,
        e.housingAllowanceEtb + e.transportAllowanceEtb,
        e.grossSalaryEtb,
        e.branchNameEn,
      ])
    );
    recordAuditEntry(store, req, {
      actionType: 'Export',
      entityType: 'HrmPayrollRegistry',
      recordId: 'HRM-SALARY-CSV',
      previousValues: null,
      updatedValues: { exportedRowCount: filtered.length },
      summary: `Exported ${filtered.length} HRM employee & salary records to CSV`,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="hrm_employee_salary_registry.csv"');
    res.send(csv);
  });

  // =========================================================================
  // Candidate Promotion Based on Performance Task (CandidatePromotion)
  // =========================================================================
  router.get('/api/promotions', bscAccessGuard(store, 'CandidatePromotion', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const allowedOrgSet =
      ctx.scopeLevel === 'OrganizationWide' ? null : getDescendantOrgIds(store, ctx.scopedOrgUnitIds);
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();

    const candidates = store.promotionCandidates.filter((c) => {
      const emp = store.employees.find((e) => e.id === c.employeeId);
      if (allowedOrgSet && (!emp || (!allowedOrgSet.has(emp.orgUnitId) && !allowedOrgSet.has(emp.branchId)))) {
        if (c.employeeId !== ctx.user.employeeId) return false;
      }
      if (status && c.status !== status) return false;
      if (search) {
        const hay = `${c.employeeCode} ${c.fullNameEn} ${c.fullNameAm} ${c.branchNameEn} ${c.proposedJobTitleEn}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const activePromotedOrPending = new Set(
      store.promotionCandidates
        .filter((c) => c.status !== 'Rejected')
        .map((c) => c.employeeId)
    );

    const eligiblePerformers = store.employees
      .filter((e) => {
        if (allowedOrgSet && !allowedOrgSet.has(e.orgUnitId) && !allowedOrgSet.has(e.branchId)) return false;
        if (e.employmentStatus !== 'Active' || activePromotedOrPending.has(e.id)) return false;
        const taskPct = e.assignedTasksCount > 0 ? (e.completedTasksCount / e.assignedTasksCount) * 100 : 0;
        return e.latestAppraisalScore >= 88 && taskPct >= 90;
      })
      .sort((a, b) => b.latestAppraisalScore - a.latestAppraisalScore)
      .slice(0, 25);

    res.json({
      candidates,
      eligiblePerformers,
      notifications: store.promotionNotifications,
    });
  });

  router.post('/api/promotions', bscAccessGuard(store, 'CandidatePromotion', 'Create'), (req, res) => {
    const {
      employeeId,
      proposedJobTitleEn,
      proposedGrade,
      proposedGrossSalaryEtb,
      effectiveDateGc,
      justification,
    } = req.body as {
      employeeId?: string;
      proposedJobTitleEn?: string;
      proposedGrade?: string;
      proposedGrossSalaryEtb?: number;
      effectiveDateGc?: string;
      justification?: string;
    };

    const emp = store.employees.find((e) => e.id === employeeId);
    if (!emp || !proposedJobTitleEn?.trim() || !proposedGrade?.trim()) {
      res.status(400).json({ error: 'Employee, proposed job title, and proposed grade are required.' });
      return;
    }
    const proposedSalary = Number(proposedGrossSalaryEtb || emp.grossSalaryEtb);
    if (proposedSalary < emp.grossSalaryEtb) {
      res.status(400).json({ error: 'Proposed promotion gross salary must be greater than or equal to current salary.' });
      return;
    }

    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!isOrgUnitInScope(store, ctx, emp.orgUnitId)) {
      res.status(403).json({ error: 'IOrgScopeAccessService denied nominating employee outside authorized unit scope.' });
      return;
    }

    const taskPct =
      emp.assignedTasksCount > 0
        ? Math.round((emp.completedTasksCount / emp.assignedTasksCount) * 100)
        : 100;
    const ratingTier =
      store.ratingScales.find(
        (r) => emp.latestAppraisalScore >= r.minScore && emp.latestAppraisalScore <= r.maxScore
      )?.code || 'A';

    const nowGc = new Date().toISOString();
    const candidate: PromotionCandidate = {
      id: `PROM-${1001 + store.promotionCandidates.length}`,
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      fullNameEn: emp.fullNameEn,
      fullNameAm: emp.fullNameAm,
      branchNameEn: emp.branchNameEn,
      orgUnitNameEn: emp.orgUnitNameEn,
      currentJobTitleEn: emp.jobTitleEn,
      currentGrade: emp.jobGrade,
      currentGrossSalaryEtb: emp.grossSalaryEtb,
      proposedJobTitleEn: proposedJobTitleEn.trim(),
      proposedGrade: proposedGrade.trim().toUpperCase(),
      proposedGrossSalaryEtb: proposedSalary,
      appraisalScore: emp.latestAppraisalScore,
      ratingTierCode: ratingTier,
      tasksCompleted: emp.completedTasksCount,
      tasksAssigned: emp.assignedTasksCount,
      taskScorePercent: taskPct,
      justification: justification?.trim() || 'High appraisal score and verified performance task execution.',
      status: 'Nominated',
      workflowStage: 'Nominated',
      stageHistory: [
        {
          timestampGc: nowGc,
          fromStage: null,
          toStage: 'Nominated',
          action: 'Submitted',
          actor: ctx.user.username,
          remarks: justification?.trim() || 'Submitted initial promotion nomination.',
        },
      ],
      notificationsSent: [],
      nominatedBy: ctx.user.fullNameEn,
      nominatedAtGc: nowGc,
      effectiveDateGc: effectiveDateGc || nowGc.slice(0, 10),
    };

    store.promotionCandidates.unshift(candidate);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'CandidatePromotion',
      recordId: candidate.id,
      orgUnitId: emp.orgUnitId,
      orgUnitName: emp.orgUnitNameEn,
      previousValues: null,
      updatedValues: {
        proposedGrade: candidate.proposedGrade,
        proposedGrossSalaryEtb: candidate.proposedGrossSalaryEtb,
        appraisalScore: candidate.appraisalScore,
        taskScorePercent: candidate.taskScorePercent,
        workflowStage: candidate.workflowStage,
      },
      summary: `Nominated ${emp.employeeCode} (${emp.fullNameEn}) for promotion to ${candidate.proposedGrade} based on ${candidate.appraisalScore}% score & ${candidate.tasksCompleted}/${candidate.tasksAssigned} tasks`,
    });

    res.status(201).json(candidate);
  });

  router.post('/api/promotions/notifications/:notifId/acknowledge', bscAccessGuard(store, 'CandidatePromotion', 'Read'), (req, res) => {
    const notif = store.promotionNotifications.find((n) => n.id === req.params.notifId);
    if (!notif) {
      res.status(404).json({ error: 'Promotion notification not found' });
      return;
    }
    notif.acknowledged = true;
    res.json(notif);
  });

  router.post('/api/promotions/:id/advance', (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const canAdvance =
      ctx.permissions.CandidatePromotion?.includes('Approve') ||
      ctx.permissions.CandidatePromotion?.includes('Update');
    if (!canAdvance) {
      res.status(403).json({ error: 'BscAccessGuard denied workflow stage advancement on CandidatePromotion' });
      return;
    }

    const cand = store.promotionCandidates.find((c) => c.id === req.params.id);
    if (!cand) {
      res.status(404).json({ error: 'Promotion candidate not found' });
      return;
    }

    const STAGE_ORDER: PromotionWorkflowStage[] = [
      'Nominated',
      'SupervisorVerification',
      'HrCalibration',
      'FinalReview',
    ];
    const currentIdx = STAGE_ORDER.indexOf(cand.workflowStage);
    if (currentIdx === -1 || currentIdx >= STAGE_ORDER.length - 1) {
      res.status(400).json({
        error: `Candidate at stage ${cand.workflowStage} cannot be advanced further; use Final Approve or Reject.`,
      });
      return;
    }

    const { remarks } = req.body as { remarks?: string };
    if (!remarks?.trim()) {
      res.status(400).json({ error: 'Stage verification remarks are required to advance workflow.' });
      return;
    }

    const prevStage = cand.workflowStage;
    const nextStage = STAGE_ORDER[currentIdx + 1];
    const nowGc = new Date().toISOString();

    cand.workflowStage = nextStage;
    cand.status = nextStage === 'FinalReview' ? 'FinalReview' : 'UnderReview';
    cand.stageHistory.push({
      timestampGc: nowGc,
      fromStage: prevStage,
      toStage: nextStage,
      action: 'Advanced',
      actor: ctx.user.username,
      remarks: remarks.trim(),
    });

    let dispatchedNotification: PromotionNotificationEntry | null = null;
    if (nextStage === 'FinalReview') {
      dispatchedNotification = {
        id: `PNF-${Date.now()}`,
        candidateId: cand.id,
        employeeCode: cand.employeeCode,
        candidateNameEn: cand.fullNameEn,
        stage: 'FinalReview',
        recipientRoles: ['EnterpriseAdmin', 'HrGovernanceAdmin'],
        titleEn: 'Promotion Reached Final Review',
        titleAm: 'የዕድገት ጥያቄ የመጨረሻ ግምገማ ደረጃ ላይ ደርሷል',
        messageEn: `${cand.fullNameEn} (${cand.employeeCode}) cleared HR Calibration and entered Final Review (${cand.currentGrade} → ${cand.proposedGrade}, ETB ${cand.proposedGrossSalaryEtb.toLocaleString()}).`,
        messageAm: `${cand.fullNameAm} (${cand.employeeCode}) የHR ማጣሪያን አልፈው ወደ መጨረሻ ግምገማ ገብተዋል (${cand.currentGrade} → ${cand.proposedGrade})።`,
        triggeredBy: ctx.user.username,
        triggeredAtGc: nowGc,
        acknowledged: false,
      };
      cand.notificationsSent.unshift(dispatchedNotification);
      store.promotionNotifications.unshift(dispatchedNotification);

      // Automated SignalR/SSE broadcast to executive & HR approvers
      realtimeHub.broadcast({
        jobId: dispatchedNotification.id,
        jobType: 'PromotionFinalReview',
        titleEn: dispatchedNotification.titleEn,
        titleAm: dispatchedNotification.titleAm,
        progress: 100,
        status: 'Completed',
        messageEn: dispatchedNotification.messageEn,
        messageAm: dispatchedNotification.messageAm,
        timestampGc: nowGc,
      });

      recordAuditEntry(store, req, {
        actionType: 'Update',
        entityType: 'PromotionFinalReviewNotification',
        recordId: dispatchedNotification.id,
        orgUnitId: 'ORG-GD',
        orgUnitName: cand.orgUnitNameEn,
        previousValues: null,
        updatedValues: {
          candidateId: cand.id,
          recipientRoles: dispatchedNotification.recipientRoles,
          stage: 'FinalReview',
        },
        summary: `Automated Final Review notification dispatched for ${cand.employeeCode} (${cand.fullNameEn})`,
      });
    }

    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'CandidatePromotionWorkflow',
      recordId: cand.id,
      orgUnitId: 'ORG-GD',
      orgUnitName: cand.orgUnitNameEn,
      previousValues: { workflowStage: prevStage },
      updatedValues: { workflowStage: nextStage, remarks: remarks.trim() },
      summary: `Advanced promotion ${cand.id} (${cand.employeeCode}) from ${prevStage} to ${nextStage}`,
    });

    res.json({ candidate: cand, notification: dispatchedNotification });
  });

  router.post('/api/promotions/:id/:decision', (req, res) => {
    const decision = req.params.decision;
    if (!['approve', 'reject'].includes(decision)) {
      res.status(404).json({ error: 'Unknown promotion decision' });
      return;
    }
    const perm: PermissionAction = decision === 'approve' ? 'Approve' : 'Reject';
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!ctx.permissions.CandidatePromotion?.includes(perm)) {
      res.status(403).json({ error: `BscAccessGuard denied ${perm} on CandidatePromotion` });
      return;
    }
    const cand = store.promotionCandidates.find((c) => c.id === req.params.id);
    if (!cand) {
      res.status(404).json({ error: 'Promotion candidate not found' });
      return;
    }
    const { remarks } = req.body as { remarks?: string };
    if (!remarks?.trim()) {
      res.status(400).json({ error: 'Mandatory evaluation remarks are required.' });
      return;
    }

    const prevStatus = cand.status;
    const prevStage = cand.workflowStage;
    const nowGc = new Date().toISOString();
    cand.status = decision === 'approve' ? 'Approved' : 'Rejected';
    cand.workflowStage = decision === 'approve' ? 'Approved' : 'Rejected';
    cand.decisionBy = ctx.user.username;
    cand.decisionRemarks = remarks.trim();
    cand.decisionAtGc = nowGc;
    cand.stageHistory.push({
      timestampGc: nowGc,
      fromStage: prevStage,
      toStage: cand.workflowStage,
      action: decision === 'approve' ? 'FinalApproved' : 'Rejected',
      actor: ctx.user.username,
      remarks: remarks.trim(),
    });

    // Mark any pending Final Review notifications for this candidate as acknowledged
    for (const notif of store.promotionNotifications) {
      if (notif.candidateId === cand.id) notif.acknowledged = true;
    }

    const emp = store.employees.find((e) => e.id === cand.employeeId);
    if (decision === 'approve' && emp) {
      const salaryDelta = Math.max(0, cand.proposedGrossSalaryEtb - emp.grossSalaryEtb);
      emp.jobTitleEn = cand.proposedJobTitleEn;
      emp.jobGrade = cand.proposedGrade;
      emp.basicSalaryEtb += salaryDelta;
      emp.grossSalaryEtb = emp.basicSalaryEtb + emp.housingAllowanceEtb + emp.transportAllowanceEtb;
      emp.effectiveDateGc = cand.effectiveDateGc;

      store.orgHistory.unshift({
        id: `OH-${Date.now()}`,
        orgUnitId: emp.orgUnitId,
        changeType: 'Promotion',
        descriptionEn: `Promoted ${emp.fullNameEn} (${emp.employeeCode}) from ${cand.currentGrade} to ${cand.proposedGrade} (${cand.proposedJobTitleEn}) · Gross ETB ${emp.grossSalaryEtb.toLocaleString()}`,
        descriptionAm: `${emp.fullNameAm} (${emp.employeeCode}) ከ${cand.currentGrade} ወደ ${cand.proposedGrade} አድገዋል`,
        actorUsername: ctx.user.username,
        effectiveDateGc: cand.effectiveDateGc,
        recordedAtGc: nowGc,
      });
    }

    recordAuditEntry(store, req, {
      actionType: decision === 'approve' ? 'Approve' : 'Reject',
      entityType: 'CandidatePromotion',
      recordId: cand.id,
      orgUnitId: emp?.orgUnitId || 'ORG-GD',
      orgUnitName: cand.orgUnitNameEn,
      previousValues: { status: prevStatus, workflowStage: prevStage, grade: cand.currentGrade, grossSalaryEtb: cand.currentGrossSalaryEtb },
      updatedValues: { status: cand.status, workflowStage: cand.workflowStage, grade: cand.proposedGrade, grossSalaryEtb: cand.proposedGrossSalaryEtb, remarks: remarks.trim() },
      summary: `${decision.toUpperCase()} promotion ${cand.id} for ${cand.employeeCode} (${cand.fullNameEn})`,
    });

    res.json(cand);
  });

  // =========================================================================
  // Module 7: Immutable Compliance Audit Log (Audit)
  // =========================================================================
  function filterAuditLogs(req: express.Request): AuditLogEntry[] {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const isFullAuditScope = ctx.scopeLevel === 'OrganizationWide' || ctx.user.roles.includes('ComplianceAuditor');

    const search = String(req.query.search || '').trim().toLowerCase();
    const userId = String(req.query.userId || '').trim().toLowerCase();
    const orgUnitId = String(req.query.orgUnitId || '').trim();
    const entityType = String(req.query.entityType || '').trim();
    const recordId = String(req.query.recordId || '').trim().toLowerCase();
    const actionType = String(req.query.actionType || '').trim();
    const correlationId = String(req.query.correlationId || '').trim().toLowerCase();
    const startDateGc = String(req.query.startDateGc || '').trim();
    const endDateGc = String(req.query.endDateGc || '').trim();

    return store.auditLogs.filter((a) => {
      if (!isFullAuditScope && a.userId !== ctx.user.id && !isOrgUnitInScope(store, ctx, a.orgUnitId)) {
        return false;
      }
      if (userId && !a.username.toLowerCase().includes(userId) && a.userId.toLowerCase() !== userId) return false;
      if (orgUnitId && a.orgUnitId !== orgUnitId) return false;
      if (entityType && a.entityType !== entityType) return false;
      if (recordId && !a.recordId.toLowerCase().includes(recordId)) return false;
      if (actionType && a.actionType !== actionType) return false;
      if (correlationId && !a.correlationId.toLowerCase().includes(correlationId)) return false;
      const day = a.timestampGc.slice(0, 10);
      if (startDateGc && day < startDateGc) return false;
      if (endDateGc && day > endDateGc) return false;
      if (search) {
        const hay = `${a.id} ${a.username} ${a.entityType} ${a.recordId} ${a.summary} ${a.orgUnitName} ${a.correlationId}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
  }

  router.get('/api/admin/audit', bscAccessGuard(store, 'Audit', 'Read'), (req, res) => {
    const filtered = filterAuditLogs(req);
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(200, Math.max(5, Number(req.query.pageSize || 25)));
    const start = (page - 1) * pageSize;
    res.json({
      items: filtered.slice(start, start + pageSize),
      totalCount: filtered.length,
      page,
      pageSize,
    });
  });

  router.get('/api/admin/audit/export', bscAccessGuard(store, 'Audit', 'Export'), (req, res) => {
    const filtered = filterAuditLogs(req);
    const csv = buildCsv(
      ['AuditId', 'TimestampGC', 'CorrelationId', 'Username', 'OrgUnit', 'EntityType', 'RecordId', 'ActionType', 'Summary'],
      filtered.map((a) => [
        a.id,
        a.timestampGc,
        a.correlationId,
        a.username,
        a.orgUnitName,
        a.entityType,
        a.recordId,
        a.actionType,
        a.summary,
      ])
    );
    recordAuditEntry(store, req, {
      actionType: 'Export',
      entityType: 'ComplianceAuditLog',
      recordId: 'AUDIT-CSV-EXPORT',
      previousValues: null,
      updatedValues: { exportedRowCount: filtered.length },
      summary: `Exported ${filtered.length} immutable compliance audit entries to CSV`,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="compliance_audit_log.csv"');
    res.send(csv);
  });

  // Explicitly block any mutation on the immutable audit log
  router.all('/api/admin/audit*', (_req, res) => {
    res.status(405).json({
      error: 'Method Not Allowed',
      message: 'Compliance Audit Log is immutable and append-only. Edits and deletions are prohibited.',
    });
  });

  // =========================================================================
  // Section 12: Intelligent Policy & Legal Framework Search + Reference Library
  // =========================================================================
  router.post('/api/policies/search', async (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const { query, category } = req.body as {
      query?: string;
      category?: PolicySearchCategory;
    };
    const trimmed = String(query || '').trim();
    if (trimmed.length < 3) {
      res.status(400).json({ error: 'Search query must be at least 3 characters.' });
      return;
    }
    const safeCategory: PolicySearchCategory = category || 'All';

    try {
      const response = await searchEthiopianPoliciesWithGrounding(trimmed, safeCategory);
      recordAuditEntry(store, req, {
        actionType: 'Read' as unknown as 'Export',
        entityType: 'PolicySearchQuery',
        recordId: safeCategory,
        orgUnitId: ctx.scopedOrgUnitIds[0] || 'ORG-GD',
        orgUnitName: ctx.user.scopedOrgUnitNames[0] || 'Enterprise',
        previousValues: null,
        updatedValues: {
          query: trimmed,
          category: safeCategory,
          resultsCount: response.results.length,
          citationsCount: response.groundingCitations.length,
        },
        summary: `Policy Search (${safeCategory}): "${trimmed}" (${response.results.length} findings)`,
      });
      res.json(response);
    } catch (err) {
      const status = (err as Error & { statusCode?: number }).statusCode || 502;
      res.status(status).json({
        error: (err as Error).message || 'Unable to execute policy search with Google Search Grounding.',
      });
    }
  });

  router.get('/api/policies/saved', (_req, res) => {
    res.json(store.savedPolicies);
  });

  router.post('/api/policies/saved', (req, res) => {
    const card = req.body as PolicyResultCard;
    if (!card || !card.title?.trim() || !card.summary?.trim()) {
      res.status(400).json({ error: 'Valid policy result card with title and summary is required.' });
      return;
    }
    const existing = store.savedPolicies.find(
      (p) =>
        (card.sourceUrl && p.sourceUrl === card.sourceUrl) ||
        p.title.toLowerCase() === card.title.trim().toLowerCase()
    );
    if (existing) {
      res.json(existing);
      return;
    }
    const saved: PolicyResultCard = {
      ...card,
      id: card.id || `POL-SAVED-${Date.now()}`,
      savedAtGc: new Date().toISOString(),
    };
    store.savedPolicies.unshift(saved);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'PolicyReferenceLibrary',
      recordId: saved.id,
      previousValues: null,
      updatedValues: {
        title: saved.title,
        proclamationNumber: saved.proclamationNumber,
        sourceUrl: saved.sourceUrl,
      },
      summary: `Saved policy reference "${saved.title}" to Reference Library`,
    });
    res.status(201).json(saved);
  });

  router.delete('/api/policies/saved/:id', (req, res) => {
    const idx = store.savedPolicies.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Saved policy reference not found.' });
      return;
    }
    const [removed] = store.savedPolicies.splice(idx, 1);
    recordAuditEntry(store, req, {
      actionType: 'Delete',
      entityType: 'PolicyReferenceLibrary',
      recordId: removed.id,
      previousValues: { title: removed.title },
      updatedValues: null,
      summary: `Removed policy reference "${removed.title}" from Reference Library`,
    });
    res.json({ deleted: true });
  });

  // =========================================================================
  // Section 13: Executive & Role-Personalized Dashboard Aggregation API
  // =========================================================================
  router.get('/api/dashboard/executive', (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const periodId = String(req.query.periodId || store.periods[0]?.id || 'PER-2019-EC');
    const branchFilter = String(req.query.branchId || '').trim();
    const orgUnitFilter = String(req.query.orgUnitId || '').trim();
    const granularity = (String(req.query.granularity || 'monthly') as 'monthly' | 'quarterly' | 'annual');
    const drillParentId = String(req.query.drillParentId || '').trim();
    const startDate = String(req.query.startDate || '').trim();
    const endDate = String(req.query.endDate || '').trim();

    if (branchFilter && ctx.scopeLevel !== 'OrganizationWide' && !isRecordUnitInScope(ctx, branchFilter)) {
      res.status(403).json({ error: 'Forbidden', message: `Branch ${branchFilter} is outside active user scope (${ctx.scopeLevel}).` });
      return;
    }
    if (orgUnitFilter && ctx.scopeLevel !== 'OrganizationWide' && !isRecordUnitInScope(ctx, orgUnitFilter)) {
      res.status(403).json({ error: 'Forbidden', message: `Organizational unit ${orgUnitFilter} is outside active user scope (${ctx.scopeLevel}).` });
      return;
    }

    // Determine role view from effective auth context
    let roleView: DashboardRoleView = 'Employee';
    if (ctx.scopeLevel === 'OrganizationWide') {
      roleView = 'Executive';
    } else if (ctx.scopeLevel === 'Directorate') {
      roleView = 'Directorate';
    } else if (ctx.scopeLevel === 'Branch' || ctx.scopeLevel === 'MultiBranch') {
      roleView = 'Branch';
    } else if (ctx.scopeLevel === 'Department' || ctx.scopeLevel === 'Team') {
      roleView = 'Team';
    } else {
      roleView = 'Employee';
    }

    const allowedOrgSet =
      ctx.scopeLevel === 'OrganizationWide' ? null : getDescendantOrgIds(store, ctx.scopedOrgUnitIds);
    const filterSubtreeSet = orgUnitFilter ? getDescendantOrgIds(store, [orgUnitFilter]) : null;

    const scopedOrgUnits = store.orgUnits.filter((u) => {
      if (allowedOrgSet && !allowedOrgSet.has(u.id)) return false;
      if (branchFilter && u.id !== branchFilter && u.parentId !== branchFilter) return false;
      if (filterSubtreeSet && !filterSubtreeSet.has(u.id)) return false;
      return true;
    });

    const scopedEmployees = store.employees.filter((e) => {
      if (ctx.scopeLevel === 'Self' && e.id !== ctx.user.employeeId) return false;
      if (allowedOrgSet && ctx.scopeLevel !== 'Self' && !allowedOrgSet.has(e.orgUnitId)) {
        return false;
      }
      if (branchFilter && e.branchId !== branchFilter && e.orgUnitId !== branchFilter) return false;
      if (filterSubtreeSet && !filterSubtreeSet.has(e.orgUnitId)) return false;
      return true;
    });

    const scopedDelegations = store.delegations.filter((d) => {
      if (ctx.scopeLevel === 'Self') {
        return d.delegatorUserId === ctx.user.id || d.delegateeUserId === ctx.user.id;
      }
      if (allowedOrgSet && !allowedOrgSet.has(d.orgUnitId)) return false;
      if (branchFilter && d.orgUnitId !== branchFilter) return false;
      if (filterSubtreeSet && !filterSubtreeSet.has(d.orgUnitId)) return false;
      if (startDate && d.endDateGc < startDate) return false;
      if (endDate && d.startDateGc > endDate) return false;
      return true;
    });

    const scopedPlanBatches = store.planBatches.filter((b) => {
      if (allowedOrgSet && ctx.scopeLevel !== 'Self' && !allowedOrgSet.has(b.orgUnitId)) return false;
      if (branchFilter && b.orgUnitId !== branchFilter) return false;
      if (filterSubtreeSet && !filterSubtreeSet.has(b.orgUnitId)) return false;
      return b.periodId === periodId || !periodId;
    });

    const scopedPromotions = store.promotionCandidates.filter((p) => {
      if (ctx.scopeLevel === 'Self') return p.employeeId === ctx.user.employeeId;
      if (branchFilter) {
        const branchObj = store.orgUnits.find((u) => u.id === branchFilter);
        if (branchObj && p.branchNameEn !== branchObj.nameEn) return false;
      }
      return true;
    });

    const activeDelCount = scopedDelegations.filter((d) => d.status === 'Active').length;
    const pendingDelCount = scopedDelegations.filter((d) => d.status === 'PendingApproval').length;
    const approvedDelCount = scopedDelegations.filter((d) => Boolean(d.approvedBy)).length;
    const expiredDelCount = scopedDelegations.filter((d) => d.status === 'Expired').length;

    const pendingPlanApprovals = scopedPlanBatches.filter((b) => b.status === 'PendingApproval').length;
    const pendingPromoApprovals = scopedPromotions.filter((c) => c.status === 'Nominated' || c.status === 'UnderReview').length;
    const pendingEligibilityOverrides = Array.from(store.eligibilityOverrides.values()).filter(
      (r) => r.status === 'PendingOverride'
    ).length;

    const totalPendingApprovals = pendingDelCount + pendingPlanApprovals + pendingPromoApprovals;
    const totalPendingAdminActions = totalPendingApprovals + pendingEligibilityOverrides;
    const activeDeptsCount = scopedOrgUnits.filter((u) => u.active && (u.tier === 4 || u.tier === 5 || u.tier === 6)).length;

    const pctDelta = (cur: number, prev: number) =>
      prev === 0 ? (cur > 0 ? 100 : 0) : Number((((cur - prev) / prev) * 100).toFixed(1));

    const prevEmployees = Math.max(1, Math.round(scopedEmployees.length * 0.96));
    const prevUnits = Math.max(1, scopedOrgUnits.length - (scopedOrgUnits.length > 5 ? 2 : 0));

    const payload: ExecutiveDashboardPayload = {
      roleView,
      scopeSummaryEn:
        roleView === 'Executive'
          ? 'Enterprise-Wide View · 8-Tier Hierarchy & 19 Branches'
          : `${roleView} View · ${ctx.user.scopedOrgUnitNames.join(', ') || ctx.user.branchNameEn}`,
      scopeSummaryAm:
        roleView === 'Executive'
          ? 'ጠቅላላ ድርጅታዊ እይታ · ባለ 8-ደረጃ መዋቅር እና 19 ቅርንጫፎች'
          : `የ${roleView} ወሰን · ${ctx.user.branchNameEn}`,
      kpis: [
        {
          key: 'activeDelegations',
          labelEn: 'Active Delegations',
          labelAm: 'ንቁ ውክልናዎች',
          value: activeDelCount,
          previousValue: Math.max(1, activeDelCount),
          changePercent: pctDelta(activeDelCount, Math.max(1, activeDelCount)),
          statusTone: 'success',
          targetModule: 'Delegation',
          subtitleEn: 'Currently enforced in RBAC',
          subtitleAm: 'በRBAC ተፈጻሚ የሆኑ',
        },
        {
          key: 'pendingApprovals',
          labelEn: 'Pending Approvals',
          labelAm: 'ማጽደቅ የሚጠባበቁ',
          value: totalPendingApprovals,
          previousValue: totalPendingApprovals + 1,
          changePercent: pctDelta(totalPendingApprovals, totalPendingApprovals + 1),
          statusTone: totalPendingApprovals > 0 ? 'warning' : 'success',
          targetModule: 'Delegation',
          subtitleEn: 'Delegations, Plans & Promotions',
          subtitleAm: 'ውክልና፣ ዕቅድ እና ዕድገት',
        },
        {
          key: 'approvedDelegations',
          labelEn: 'Approved Delegations',
          labelAm: 'የጸደቁ ውክልናዎች',
          value: approvedDelCount,
          previousValue: Math.max(1, approvedDelCount - 1),
          changePercent: pctDelta(approvedDelCount, Math.max(1, approvedDelCount - 1)),
          statusTone: 'info',
          targetModule: 'Delegation',
          subtitleEn: 'Verified acting authorities',
          subtitleAm: 'የተረጋገጡ ውክልናዎች',
        },
        {
          key: 'expiredDelegations',
          labelEn: 'Expired Delegations',
          labelAm: 'ጊዜያቸው ያለፈ ውክልናዎች',
          value: expiredDelCount,
          previousValue: expiredDelCount,
          changePercent: 0,
          statusTone: 'neutral',
          targetModule: 'Delegation',
          subtitleEn: 'Auto-closed by expiry job',
          subtitleAm: 'በራስ-ሰር የተዘጉ',
        },
        {
          key: 'totalOrgUnits',
          labelEn: 'Total Organizational Units',
          labelAm: 'ጠቅላላ ድርጅታዊ ክፍሎች',
          value: scopedOrgUnits.length,
          previousValue: prevUnits,
          changePercent: pctDelta(scopedOrgUnits.length, prevUnits),
          statusTone: 'info',
          targetModule: 'OrgStructure',
          subtitleEn: '8-tier structure nodes',
          subtitleAm: 'ባለ 8-ደረጃ ክፍሎች',
        },
        {
          key: 'totalEmployees',
          labelEn: 'Total Employees',
          labelAm: 'ጠቅላላ ሰራተኞች',
          value: scopedEmployees.length,
          previousValue: prevEmployees,
          changePercent: pctDelta(scopedEmployees.length, prevEmployees),
          statusTone: 'success',
          targetModule: 'MiniHrm',
          subtitleEn: 'Authorized scope directory',
          subtitleAm: 'በወሰን ውስጥ ያሉ ሰራተኞች',
        },
        {
          key: 'activeDepartments',
          labelEn: 'Active Departments & Directorates',
          labelAm: 'ንቁ ክፍሎች እና ዳይሬክቶሬቶች',
          value: activeDeptsCount,
          previousValue: Math.max(0, activeDeptsCount - 1),
          changePercent: pctDelta(activeDeptsCount, Math.max(1, activeDeptsCount - 1)),
          statusTone: 'success',
          targetModule: 'OrgStructure',
          subtitleEn: 'Tiers 4–6 operational units',
          subtitleAm: 'ደረጃ 4–6 ንቁ ክፍሎች',
        },
        {
          key: 'pendingAdminActions',
          labelEn: 'Pending Administrative Actions',
          labelAm: 'የሚጠባበቁ የአስተዳደር ተግባራት',
          value: totalPendingAdminActions,
          previousValue: totalPendingAdminActions + 2,
          changePercent: pctDelta(totalPendingAdminActions, totalPendingAdminActions + 2),
          statusTone: totalPendingAdminActions > 2 ? 'danger' : 'warning',
          targetModule: 'PlanImport',
          subtitleEn: 'Imports, Overrides & Approvals',
          subtitleAm: 'ማስገቢያ፣ ማስተካከያ እና ማጽደቅ',
        },
      ],
      delegationsTimeline:
        granularity === 'quarterly'
          ? [
              { period: 'Q1 (Ham–Mes)', active: Math.max(1, activeDelCount), pending: 1, expired: 1, revoked: 0 },
              { period: 'Q2 (Tik–Tah)', active: Math.max(2, activeDelCount + 1), pending: pendingDelCount, expired: expiredDelCount, revoked: 0 },
              { period: 'Q3 (Tir–Meg)', active: activeDelCount + 1, pending: 1, expired: 1, revoked: 1 },
              { period: 'Q4 (Mia–Sen)', active: activeDelCount, pending: pendingDelCount, expired: expiredDelCount, revoked: 0 },
            ]
          : granularity === 'annual'
          ? [
              { period: 'FY 2017 EC', active: 6, pending: 0, expired: 5, revoked: 1 },
              { period: 'FY 2018 EC', active: 9, pending: 0, expired: 8, revoked: 1 },
              { period: 'FY 2019 EC', active: Math.max(2, activeDelCount + 2), pending: pendingDelCount, expired: expiredDelCount, revoked: 0 },
            ]
          : [
              { period: 'Hamle', active: 1, pending: 0, expired: 0, revoked: 0 },
              { period: 'Nehase', active: 2, pending: 1, expired: 0, revoked: 0 },
              { period: 'Meskerem', active: 2, pending: 1, expired: 1, revoked: 0 },
              { period: 'Tikimt', active: Math.max(2, activeDelCount), pending: 1, expired: 1, revoked: 0 },
              { period: 'Hidar', active: Math.max(2, activeDelCount), pending: pendingDelCount, expired: expiredDelCount, revoked: 0 },
              { period: 'Tahsas', active: activeDelCount, pending: pendingDelCount, expired: expiredDelCount, revoked: 0 },
            ],
      pendingApprovalsByLevel: [
        {
          level: 'Executive / General Director',
          orgUnitId: 'ORG-GD',
          pending: pendingPlanApprovals,
          overdue: pendingPlanApprovals > 0 ? 1 : 0,
          approverRole: 'EnterpriseAdmin / GD',
          targetModule: 'PlanImport',
        },
        {
          level: 'HR Governance & Calibration',
          orgUnitId: 'ORG-DIR-HR',
          pending: pendingPromoApprovals + pendingEligibilityOverrides,
          overdue: pendingPromoApprovals > 1 ? 1 : 0,
          approverRole: 'HrGovernanceAdmin',
          targetModule: 'CandidatePromotion',
        },
        {
          level: 'Regional Branches (19 Units)',
          orgUnitId: branchFilter || 'ORG-BR-01',
          branchId: branchFilter || 'ORG-BR-01',
          pending: pendingDelCount,
          overdue: pendingDelCount > 0 ? 1 : 0,
          approverRole: 'BranchDirector',
          targetModule: 'Delegation',
        },
        {
          level: 'Directorates & Departments',
          orgUnitId: 'ORG-DIR-OPS',
          pending: scopedPromotions.filter((p) => p.status === 'Nominated').length,
          overdue: 0,
          approverRole: 'DepartmentSupervisor',
          targetModule: 'BalancedScorecard',
        },
      ],
      hierarchyHeadcount: (() => {
        const rootId =
          drillParentId ||
          (ctx.scopeLevel === 'OrganizationWide' ? 'ORG-GD' : ctx.scopedOrgUnitIds[0] || 'ORG-GD');
        let children = store.orgUnits.filter((u) => u.parentId === rootId && (!allowedOrgSet || allowedOrgSet.has(u.id)));
        if (children.length === 0) {
          const selfUnit = store.orgUnits.find((u) => u.id === rootId);
          children = selfUnit ? [selfUnit] : [];
        }
        const total = Math.max(
          1,
          children.reduce((s, u) => s + u.employeeCount, 0)
        );
        return children.map((u) => ({
          id: u.id,
          nameEn: u.nameEn,
          nameAm: u.nameAm,
          code: u.code,
          tier: u.tier,
          parentId: u.parentId,
          employeeCount: u.employeeCount,
          percentage: Number(((u.employeeCount / total) * 100).toFixed(1)),
          hasChildren: store.orgUnits.some((c) => c.parentId === u.id),
        }));
      })(),
      branchComparison: store.orgUnits
        .filter((u) => u.isBranch && u.active)
        .filter((b) => (!allowedOrgSet || allowedOrgSet.has(b.id)) && (!branchFilter || b.id === branchFilter))
        .slice(0, 12)
        .map((b, idx) => {
          const branchObjs = store.scorecardObjectives.filter(
            (o) => o.orgUnitId === b.id && o.periodId === periodId && o.scorePercent > 0
          );
          const avgObjScore =
            branchObjs.length > 0
              ? Number((branchObjs.reduce((s, o) => s + o.scorePercent, 0) / branchObjs.length).toFixed(1))
              : Number((84 + ((idx * 3.1) % 11)).toFixed(1));
          const delCount = store.delegations.filter((d) => d.orgUnitId === b.id && d.status === 'Active').length;
          const branchEmps = store.employees.filter((e) => e.branchId === b.id).length;
          const pendingForBranch =
            store.delegations.filter((d) => d.orgUnitId === b.id && d.status === 'PendingApproval').length +
            store.planBatches.filter((p) => p.orgUnitId === b.id && p.status === 'PendingApproval').length;
          return {
            branchId: b.id,
            branchCode: b.code,
            branchNameEn: b.nameEn.replace(' Branch', ''),
            branchNameAm: b.nameAm,
            kpiScore: avgObjScore,
            pendingApprovals: pendingForBranch,
            activeDelegations: delCount,
            headcount: branchEmps || b.employeeCount,
          };
        }),
      approvalWorkflowTrend:
        granularity === 'quarterly'
          ? [
              { period: 'Q1', submitted: 28, approved: 24, rejected: 2, pending: 2 },
              { period: 'Q2', submitted: 34, approved: 30, rejected: 1, pending: Math.max(1, totalPendingApprovals) },
              { period: 'Q3', submitted: 19, approved: 16, rejected: 1, pending: 2 },
              { period: 'Q4', submitted: 12, approved: 10, rejected: 0, pending: 2 },
            ]
          : [
              { period: 'Hamle', submitted: 14, approved: 13, rejected: 1, pending: 0 },
              { period: 'Nehase', submitted: 18, approved: 16, rejected: 1, pending: 1 },
              { period: 'Meskerem', submitted: 24, approved: 21, rejected: 1, pending: 2 },
              { period: 'Tikimt', submitted: 29, approved: 26, rejected: 1, pending: 2 },
              { period: 'Hidar', submitted: 31, approved: 27, rejected: 1, pending: Math.max(1, totalPendingApprovals) },
              { period: 'Tahsas', submitted: 22, approved: 19, rejected: 0, pending: Math.max(1, totalPendingApprovals) },
            ],
      filterOptions: {
        branches: store.orgUnits
          .filter((u) => u.isBranch && (!allowedOrgSet || allowedOrgSet.has(u.id)))
          .map((u) => ({ id: u.id, code: u.code, nameEn: u.nameEn, nameAm: u.nameAm })),
        orgUnits: store.orgUnits
          .filter((u) => !allowedOrgSet || allowedOrgSet.has(u.id))
          .slice(0, 60)
          .map((u) => ({ id: u.id, code: u.code, nameEn: u.nameEn, nameAm: u.nameAm, tier: u.tier })),
        periods: store.periods.map((p) => ({ id: p.id, code: p.code, nameEn: p.nameEn, nameAm: p.nameAm })),
      },
      generatedAtGc: new Date().toISOString(),
    };

    if (roleView === 'Employee' || ctx.user.employeeId) {
      const emp = store.employees.find((e) => e.id === ctx.user.employeeId);
      if (emp) {
        const myObjs = store.scorecardObjectives
          .filter((o) => o.periodId === periodId && (o.orgUnitId === emp.orgUnitId || o.orgUnitId === emp.branchId))
          .slice(0, 4);
        payload.personalSummary = {
          employeeCode: emp.employeeCode,
          fullNameEn: emp.fullNameEn,
          jobTitleEn: emp.jobTitleEn,
          jobGrade: emp.jobGrade,
          appraisalScore: emp.latestAppraisalScore,
          tasksCompleted: emp.completedTasksCount,
          tasksAssigned: emp.assignedTasksCount,
          activeObjectives: myObjs,
          activeDelegationsCount: ctx.activeDelegations.length,
          hasPip: emp.latestAppraisalScore < 60,
        };
      }
    }

    // Real calculated BSC Workspace Metrics (Strategy, Execution, Compliance, Trends)
    const todayIso = new Date().toISOString().slice(0, 10);
    const activeUserEmp = store.employees.find((e) => e.id === ctx.user.employeeId);
    const scopedObjectives = store.scorecardObjectives.filter((o) => {
      if (o.periodId !== periodId) return false;
      if (ctx.scopeLevel === 'Self' && activeUserEmp) {
        return o.orgUnitId === activeUserEmp.orgUnitId || o.ownerNameEn === activeUserEmp.fullNameEn;
      }
      return isRecordUnitInScope(ctx, o.orgUnitId);
    });
    const weightedObjs = scopedObjectives.filter((o) => o.scorePercent > 0);
    const objWeightSum = weightedObjs.reduce((s, o) => s + o.weightPercent, 0);
    const overallObjectiveAchievement =
      objWeightSum > 0
        ? Number((weightedObjs.reduce((s, o) => s + o.scorePercent * o.weightPercent, 0) / objWeightSum).toFixed(1))
        : scopedObjectives.length > 0
        ? Number((scopedObjectives.reduce((s, o) => s + o.scorePercent, 0) / scopedObjectives.length).toFixed(1))
        : 0;

    const scopedSubmissions = store.kpiTrackingSubmissions.filter(
      (s) => ctx.scopeLevel === 'OrganizationWide' || isRecordUnitInScope(ctx, s.orgUnitId)
    );
    const kpiAchievementPercent =
      scopedSubmissions.length > 0
        ? Number((scopedSubmissions.reduce((s, k) => s + k.achievementPercent, 0) / scopedSubmissions.length).toFixed(1))
        : overallObjectiveAchievement;

    const activeInitiatives = store.initiatives.filter(
      (i) => i.approvalStatus !== 'Rejected' && (ctx.scopeLevel === 'OrganizationWide' || isRecordUnitInScope(ctx, i.orgUnitId))
    ).length;

    const scopedDeliverables = store.deliverables.filter((d) =>
      isEmployeeInScope(store, ctx, d.ownerEmployeeId, d.orgUnitId)
    );
    const pendingDeliverables = scopedDeliverables.filter(
      (d) => d.status === 'Planned' || d.status === 'InProgress' || d.status === 'Submitted' || d.status === 'Overdue'
    ).length;

    const scopedActionItems = store.actionItems.filter((a) =>
      isEmployeeInScope(store, ctx, a.ownerEmployeeId, a.orgUnitId)
    );
    const overdueActionItems =
      scopedActionItems.filter((a) => a.status === 'Overdue' || (a.dueDateGc < todayIso && a.status !== 'Completed')).length +
      scopedDeliverables.filter((d) => d.status === 'Overdue' || (d.dueDateGc < todayIso && d.status !== 'Approved')).length;

    const upcomingReviews = store.bscEmployeeResults.filter(
      (r) =>
        (r.status === 'Pending' || r.complaintStage === 'WithSupervisor' || r.complaintStage === 'Escalated') &&
        (ctx.scopeLevel === 'OrganizationWide' ||
          r.employeeId === ctx.user.employeeId ||
          r.supervisorId === ctx.user.employeeId ||
          isRecordUnitInScope(ctx, r.orgUnitId))
    ).length;

    const alignedCount = scopedObjectives.filter(
      (o) => o.parentObjectiveId !== null || o.status === 'Aligned' || o.status === 'Approved'
    ).length;
    const alignmentStatusPercent =
      scopedObjectives.length > 0 ? Number(((alignedCount / scopedObjectives.length) * 100).toFixed(1)) : 100;

    const qAvg = (qKey: 'q1' | 'q2' | 'q3' | 'q4') => {
      const targetKey = `${qKey}Target` as keyof ScorecardObjective;
      const actualKey = `${qKey}Actual` as keyof ScorecardObjective;
      const vals = scopedObjectives
        .map((o) => {
          const t = Number(o[targetKey] || 0);
          const a = Number(o[actualKey] || 0);
          if (t <= 0 || a <= 0) return null;
          const r = o.polarity === 'Negative' || o.polarity === 'Inverse' ? (t / a) * 100 : (a / t) * 100;
          return Math.min(120, Math.max(0, r));
        })
        .filter((v): v is number => v !== null);
      if (vals.length === 0) return overallObjectiveAchievement;
      return Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1));
    };

    const canSeeTeamSummary = isTeamAuthorized(ctx);
    const teamMembers = canSeeTeamSummary
      ? scopedEmployees.filter((e) => e.id !== ctx.user.employeeId || ctx.scopeLevel === 'OrganizationWide')
      : [];

    const userUnitName =
      activeUserEmp?.orgUnitNameEn ||
      ctx.user.scopedOrgUnitNames[0] ||
      'Reporting Unit';

    payload.bscWorkspaceMetrics = {
      totalAssignedObjectives: scopedObjectives.length,
      overallObjectiveAchievement,
      kpiAchievementPercent,
      activeInitiatives,
      pendingDeliverables,
      overdueActionItems,
      pendingApprovals: totalPendingApprovals,
      upcomingReviews,
      alignmentStatusPercent,
      performanceTrendSeries: [
        { quarter: 'Q1', actualScore: qAvg('q1'), targetScore: 88 },
        { quarter: 'Q2', actualScore: qAvg('q2'), targetScore: 90 },
        { quarter: 'Q3', actualScore: qAvg('q3') || qAvg('q2'), targetScore: 92 },
        { quarter: 'Q4', actualScore: qAvg('q4') || overallObjectiveAchievement, targetScore: 95 },
      ],
      ...(canSeeTeamSummary
        ? {
            teamPerformanceSummary: {
              teamNameEn: userUnitName,
              memberCount: teamMembers.length,
              avgAppraisalScore:
                teamMembers.length > 0
                  ? Number((teamMembers.reduce((s, m) => s + m.latestAppraisalScore, 0) / teamMembers.length).toFixed(1))
                  : overallObjectiveAchievement,
              avgObjectiveAchievement: overallObjectiveAchievement,
              onTrackCount: teamMembers.filter((m) => m.latestAppraisalScore >= 85).length,
              atRiskCount: teamMembers.filter((m) => m.latestAppraisalScore < 75).length,
              pendingTeamApprovals: totalPendingApprovals,
            },
          }
        : {}),
    };

    res.json(payload);
  });

  // =========================================================================
  // Bottom-Up BSC Performance Consolidation & Q1/Q2/H1/Q3/Q4/H2/Annual Engine
  // =========================================================================
  router.get('/api/bsc/consolidation', bscAccessGuard(store, 'BalancedScorecard', 'Read'), (req, res) => {
    const periodId = String(req.query.periodId || store.periods[0]?.id || 'PER-2019-EC');
    const unitById = new Map(store.orgUnits.map((u) => [u.id, u]));
    const objs = store.scorecardObjectives.filter((o) => o.periodId === periodId);

    const calcQuarterScore = (
      items: ScorecardObjective[],
      q: 1 | 2 | 3 | 4
    ): number => {
      const valid: { score: number; weight: number }[] = [];
      for (const o of items) {
        const t = o[`q${q}Target` as keyof ScorecardObjective] as number;
        const a = o[`q${q}Actual` as keyof ScorecardObjective] as number;
        if (t > 0 && a > 0) {
          const ratio =
            o.polarity === 'Negative' || o.polarity === 'Inverse'
              ? (t / a) * 100
              : (a / t) * 100;
          valid.push({ score: Math.min(120, Math.max(0, ratio)), weight: o.weightPercent });
        }
      }
      const wSum = valid.reduce((s, v) => s + v.weight, 0);
      if (wSum === 0) return 0;
      return Number((valid.reduce((s, v) => s + v.score * v.weight, 0) / wSum).toFixed(1));
    };

    const weightedOverall = (items: ScorecardObjective[]): number => {
      const active = items.filter((o) => o.scorePercent > 0);
      const wSum = active.reduce((s, o) => s + o.weightPercent, 0);
      if (wSum === 0) return 0;
      return Number((active.reduce((s, o) => s + o.scorePercent * o.weightPercent, 0) / wSum).toFixed(1));
    };

    // Distinguish General Director (Tier 1) top-level reported objectives vs subordinate Tier 2-8 bottom-up objectives
    const gdObjectives = objs.filter((o) => (unitById.get(o.orgUnitId)?.tier ?? 1) === 1);
    const subordinateObjectives = objs.filter((o) => (unitById.get(o.orgUnitId)?.tier ?? 1) > 1);

    const gdReportedScore = weightedOverall(gdObjectives);
    const bottomUpConsolidatedScore =
      subordinateObjectives.length > 0 ? weightedOverall(subordinateObjectives) : gdReportedScore;
    const implementationGap = Number((gdReportedScore - bottomUpConsolidatedScore).toFixed(1));

    const sourceForQuarters = subordinateObjectives.length > 0 ? subordinateObjectives : objs;
    const q1Score = calcQuarterScore(sourceForQuarters, 1) || calcQuarterScore(objs, 1);
    const q2Score = calcQuarterScore(sourceForQuarters, 2) || calcQuarterScore(objs, 2);
    const q3Score = calcQuarterScore(sourceForQuarters, 3) || calcQuarterScore(objs, 3);
    const q4Score = calcQuarterScore(sourceForQuarters, 4) || calcQuarterScore(objs, 4);

    const avgNonZero = (vals: number[]) => {
      const active = vals.filter((v) => v > 0);
      if (active.length === 0) return 0;
      return Number((active.reduce((s, v) => s + v, 0) / active.length).toFixed(1));
    };

    const h1Score = avgNonZero([q1Score, q2Score]);
    const h2Score = avgNonZero([q3Score, q4Score]);
    const annualScore = avgNonZero([q1Score, q2Score, q3Score, q4Score]);

    const tierLabels: Record<OrgTierLevel, string> = {
      1: 'General Director (Tier 1)',
      2: 'Deputy General Directors (Tier 2)',
      3: 'Executive Management (Tier 3)',
      4: 'Directorates (Tier 4)',
      5: 'Departments (Tier 5)',
      6: 'Teams / Units (Tier 6)',
      7: '19 Branch Offices (Tier 7)',
      8: 'Individual Scorecards (Tier 8)',
    };

    const tiersPresent = Array.from(
      new Set(objs.map((o) => unitById.get(o.orgUnitId)?.tier ?? 1))
    ).sort((a, b) => a - b) as OrgTierLevel[];

    const tierBreakdown = tiersPresent.map((tier) => {
      const tierObjs = objs.filter((o) => (unitById.get(o.orgUnitId)?.tier ?? 1) === tier);
      return {
        tier,
        labelEn: tierLabels[tier],
        avgScore: weightedOverall(tierObjs),
        objectiveCount: tierObjs.length,
        atRiskCount: tierObjs.filter((o) => o.status === 'AtRisk' || (o.scorePercent > 0 && o.scorePercent < 75)).length,
      };
    });

    const summary: BscConsolidationSummary = {
      gdReportedScore,
      bottomUpConsolidatedScore,
      implementationGap,
      q1Score,
      q2Score,
      h1Score,
      q3Score,
      q4Score,
      h2Score,
      annualScore,
      tierBreakdown,
    };

    res.json(summary);
  });

  // =========================================================================
  // BSC Employee Result Acceptance, Rejection & 2-Working-Day Escalation Engine
  // =========================================================================
  const sweepBscResultDeadlines = () => {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    for (const item of store.bscEmployeeResults) {
      // Rule: If the employee does nothing within the time period -> automatically accepted
      if (item.status === 'Pending') {
        const deadlineMs = new Date(item.responseDeadlineGc).getTime();
        if (!Number.isNaN(deadlineMs) && deadlineMs <= nowMs) {
          item.status = 'AutoAccepted';
          item.automaticallyAccepted = true;
          item.respondedAtGc = nowIso;
          const tl: BscComplaintTimelineEntry = {
            id: `TL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestampGc: nowIso,
            stage: 'AutoAccepted',
            actorName: 'EPDMS Policy Scheduler',
            actorRole: 'System Automation',
            actionLabelEn: 'Automatically Accepted upon response window expiration',
            actionLabelAm: 'የመልስ ጊዜ በማለፉ በራስ-ሰር ተቀባይነት አግኝቷል',
            comment: 'Employee did not respond within the allowed acceptance period; score locked as Automatically Accepted.',
          };
          item.timeline.push(tl);
          store.auditLogs.unshift({
            id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            correlationId: crypto.randomUUID(),
            timestampGc: nowIso,
            userId: 'system-scheduler',
            username: 'epdms.scheduler',
            orgUnitId: item.orgUnitId,
            orgUnitName: item.orgUnitNameEn,
            entityType: 'BscEmployeeResult',
            recordId: item.id,
            actionType: 'Update',
            previousValues: { status: 'Pending', automaticallyAccepted: false },
            updatedValues: { status: 'AutoAccepted', automaticallyAccepted: true },
            summary: `Automatically accepted BSC result ${item.id} for ${item.employeeNameEn} after deadline expiration`,
            ipAddress: '127.0.0.1',
          });
        }
      }

      // Rule: If not resolved within 2 working days -> escalate to Higher Supervisor
      if (item.status === 'Rejected' && item.complaintStage === 'WithSupervisor' && item.complaintResolutionDeadlineGc) {
        const slaMs = new Date(item.complaintResolutionDeadlineGc).getTime();
        if (!Number.isNaN(slaMs) && slaMs <= nowMs) {
          item.status = 'Escalated';
          item.complaintStage = 'Escalated';
          item.escalatedAtGc = nowIso;
          item.escalationReason = '2 working days SLA elapsed without supervisor resolution';
          const tl: BscComplaintTimelineEntry = {
            id: `TL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestampGc: nowIso,
            stage: 'Escalated',
            actorName: 'EPDMS Escalation Engine',
            actorRole: 'System SLA Automation',
            actionLabelEn: `Automatically Escalated to Higher Supervisor (${item.higherSupervisorNameEn})`,
            actionLabelAm: `በ2 የሥራ ቀናት ባለመፈታቱ ወደ ከፍተኛ ተቆጣጣሪ (${item.higherSupervisorNameEn}) ተላልፏል`,
            comment: '2 working days maximum resolution period elapsed without Supervisor closure.',
          };
          item.timeline.push(tl);
          store.auditLogs.unshift({
            id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            correlationId: crypto.randomUUID(),
            timestampGc: nowIso,
            userId: 'system-scheduler',
            username: 'epdms.scheduler',
            orgUnitId: item.orgUnitId,
            orgUnitName: item.orgUnitNameEn,
            entityType: 'BscEmployeeResult',
            recordId: item.id,
            actionType: 'Update',
            previousValues: { status: 'Rejected', complaintStage: 'WithSupervisor' },
            updatedValues: { status: 'Escalated', complaintStage: 'Escalated' },
            summary: `Auto-escalated BSC complaint ${item.id} (${item.employeeNameEn}) to Higher Supervisor after 2 working days`,
            ipAddress: '127.0.0.1',
          });
          realtimeHub.broadcast({
            jobId: `BSC-ESC-${item.id}`,
            jobType: 'BscComplaintAlert',
            titleEn: 'BSC Complaint Auto-Escalated (2 Working Days SLA)',
            titleAm: 'የBSC ቅሬታ በራስ-ሰር ወደ ከፍተኛ ተቆጣጣሪ ተላልፏል',
            progress: 100,
            status: 'Completed',
            messageEn: `${item.employeeNameEn}'s BSC complaint (${item.id}) exceeded 2 working days and escalated to ${item.higherSupervisorNameEn}.`,
            messageAm: `የ${item.employeeNameAm} የBSC ቅሬታ (${item.id}) ከ2 የሥራ ቀናት በላይ ስለቆየ ወደ ${item.higherSupervisorNameEn} ተላልፏል።`,
            timestampGc: nowIso,
          });
        }
      }
    }
  };

  router.get('/api/bsc/result-reviews', bscAccessGuard(store, 'ResultAcceptance', 'Read'), (req, res) => {
    sweepBscResultDeadlines();

    const authCtx = computeEffectiveAuthContext(
      store,
      req.header('x-active-user-id') || (req.query.activeUserId as string | undefined)
    );
    const activeEmployeeId = authCtx.user.employeeId;
    const isAdminOrHr =
      authCtx.user.roles.includes('EnterpriseAdmin') || authCtx.user.roles.includes('HrGovernanceAdmin');
    const isSupervisorRole = isTeamAuthorized(authCtx);
    const isHigherSupervisorRole =
      isAdminOrHr ||
      authCtx.scopeLevel === 'OrganizationWide' ||
      authCtx.scopeLevel === 'MultiBranch' ||
      authCtx.scopeLevel === 'Directorate' ||
      authCtx.scopeLevel === 'Branch';

    const scopedResults = store.bscEmployeeResults.filter((item) => {
      if (isAdminOrHr || authCtx.scopeLevel === 'OrganizationWide') return true;
      if (
        activeEmployeeId &&
        (item.employeeId === activeEmployeeId ||
          item.supervisorId === activeEmployeeId ||
          item.higherSupervisorId === activeEmployeeId)
      ) {
        return true;
      }
      if (authCtx.scopeLevel === 'Self') return false;
      return isRecordUnitInScope(authCtx, item.orgUnitId);
    });

    const myResult =
      scopedResults.find((r) => r.employeeId === activeEmployeeId) ??
      scopedResults[0] ??
      null;

    const supervisorQueue = isSupervisorRole
      ? scopedResults.filter((r) => r.status === 'Rejected' && r.complaintStage === 'WithSupervisor')
      : [];

    const higherSupervisorQueue = isHigherSupervisorRole
      ? scopedResults.filter(
          (r) =>
            r.complaintStage === 'Escalated' ||
            (r.status === 'Escalated' && r.complaintStage === 'FinalDecision')
        )
      : [];

    const summary = {
      totalCount: scopedResults.length,
      pendingCount: scopedResults.filter((r) => r.status === 'Pending').length,
      acceptedCount: scopedResults.filter((r) => r.status === 'Accepted').length,
      autoAcceptedCount: scopedResults.filter((r) => r.status === 'AutoAccepted').length,
      withSupervisorCount: scopedResults.filter((r) => r.complaintStage === 'WithSupervisor').length,
      escalatedCount: scopedResults.filter((r) => r.complaintStage === 'Escalated').length,
      finalizedCount: scopedResults.filter((r) => r.complaintStage === 'FinalDecision').length,
    };

    res.json({
      results: scopedResults,
      myResult,
      supervisorQueue,
      higherSupervisorQueue,
      summary,
      capabilities: {
        canSupervisorAct: isSupervisorRole,
        canFinalDecide: isHigherSupervisorRole && (authCtx.permissions.ResultAcceptance?.includes('Approve') ?? false),
      },
    });
  });

  router.post('/api/bsc/result-reviews/:id/accept', bscAccessGuard(store, 'ResultAcceptance', 'Update'), (req, res) => {
    sweepBscResultDeadlines();

    const item = store.bscEmployeeResults.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'BSC result record not found.' });
      return;
    }
    const authCtx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!isEmployeeInScope(store, authCtx, item.employeeId, item.orgUnitId)) {
      res.status(403).json({ error: 'Forbidden: cannot accept BSC result outside authorized scope.' });
      return;
    }
    if (item.status !== 'Pending') {
      res.status(400).json({ error: `Result cannot be accepted from status "${item.status}".` });
      return;
    }

    const nowIso = new Date().toISOString();
    const prev = { status: item.status, automaticallyAccepted: item.automaticallyAccepted };

    item.status = 'Accepted';
    item.automaticallyAccepted = false;
    item.respondedAtGc = nowIso;
    item.timeline.push({
      id: `TL-${Date.now()}`,
      timestampGc: nowIso,
      stage: 'Published',
      actorName: item.employeeNameEn,
      actorRole: 'Employee',
      actionLabelEn: 'Employee Accepted BSC Evaluation Result',
      actionLabelAm: 'ሰራተኛው የBSC ውጤቱን ተቀብሏል',
      comment: `Confirmed and signed off by ${authCtx.user.fullNameEn}.`,
    });

    recordAuditEntry(store, req, {
      actionType: 'Approve',
      entityType: 'BscEmployeeResult',
      recordId: item.id,
      orgUnitId: item.orgUnitId,
      orgUnitName: item.orgUnitNameEn,
      previousValues: prev,
      updatedValues: { status: item.status, respondedAtGc: nowIso },
      summary: `Employee ${item.employeeNameEn} accepted BSC result ${item.id} (${item.overallScore}%)`,
    });

    res.json(item);
  });

  router.post('/api/bsc/result-reviews/:id/reject', bscAccessGuard(store, 'ResultAcceptance', 'Update'), (req, res) => {
    sweepBscResultDeadlines();

    const item = store.bscEmployeeResults.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'BSC result record not found.' });
      return;
    }
    const authCtx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!isEmployeeInScope(store, authCtx, item.employeeId, item.orgUnitId)) {
      res.status(403).json({ error: 'Forbidden: cannot reject BSC result outside authorized scope.' });
      return;
    }
    if (item.status !== 'Pending') {
      res.status(400).json({ error: `Result cannot be rejected from status "${item.status}".` });
      return;
    }

    const { reason } = (req.body || {}) as { reason?: string };
    const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
    if (!trimmedReason) {
      res.status(400).json({ error: 'A written rejection reason is mandatory when rejecting a BSC result.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const resolutionDeadline = addWorkingDays(nowIso, 2);
    const prev = { status: item.status, complaintStage: item.complaintStage };

    item.status = 'Rejected';
    item.automaticallyAccepted = false;
    item.respondedAtGc = nowIso;
    item.rejectedAtGc = nowIso;
    item.rejectionReason = trimmedReason;
    item.complaintStage = 'WithSupervisor';
    item.complaintResolutionDeadlineGc = resolutionDeadline;
    item.supervisorNotified = true;

    item.timeline.push({
      id: `TL-${Date.now()}`,
      timestampGc: nowIso,
      stage: 'WithSupervisor',
      actorName: item.employeeNameEn,
      actorRole: 'Employee',
      actionLabelEn: `Rejected Result & Notified Supervisor (${item.supervisorNameEn})`,
      actionLabelAm: `ውጤቱን አልተቀበለም እና ለተቆጣጣሪ (${item.supervisorNameEn}) ማሳወቂያ ተልኳል`,
      comment: trimmedReason,
    });

    recordAuditEntry(store, req, {
      actionType: 'Reject',
      entityType: 'BscEmployeeResult',
      recordId: item.id,
      orgUnitId: item.orgUnitId,
      orgUnitName: item.orgUnitNameEn,
      previousValues: prev,
      updatedValues: {
        status: item.status,
        complaintStage: item.complaintStage,
        complaintResolutionDeadlineGc: resolutionDeadline,
        supervisorNotified: true,
      },
      summary: `Employee ${item.employeeNameEn} rejected BSC result ${item.id}; complaint routed to supervisor ${item.supervisorNameEn} (2-working-day SLA)`,
    });

    realtimeHub.broadcast({
      jobId: `BSC-CMP-${Date.now()}`,
      jobType: 'BscComplaintAlert',
      titleEn: 'New BSC Result Complaint — Supervisor Action Required',
      titleAm: 'አዲስ የBSC ውጤት ቅሬታ — የተቆጣጣሪ ምላሽ ያስፈልጋል',
      progress: 100,
      status: 'Completed',
      messageEn: `${item.employeeNameEn} rejected BSC result ${item.id} (${item.overallScore}%). Supervisor ${item.supervisorNameEn} has 2 working days to resolve.`,
      messageAm: `${item.employeeNameAm} የBSC ውጤት ${item.id}ን (${item.overallScore}%) አልተቀበለም። ተቆጣጣሪ ${item.supervisorNameEn} በ2 የሥራ ቀናት ውስጥ መፍታት አለባቸው።`,
      timestampGc: nowIso,
    });

    res.json(item);
  });

  router.post(
    '/api/bsc/result-reviews/:id/supervisor-action',
    bscAccessGuard(store, 'ResultAcceptance', 'Update'),
    (req, res) => {
      sweepBscResultDeadlines();

      const authCtx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
      const isSupervisorCapable = authCtx.user.roles.some((r) => r !== 'StandardEmployee');
      if (!isSupervisorCapable) {
        res.status(403).json({ error: 'Only Supervisors, Branch Directors, or Administrators may resolve complaints.' });
        return;
      }

      const item = store.bscEmployeeResults.find((r) => r.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'BSC result record not found.' });
        return;
      }
      if (item.complaintStage !== 'WithSupervisor') {
        res.status(400).json({ error: `Complaint is currently at stage "${item.complaintStage}" and cannot accept supervisor action.` });
        return;
      }

      const { decision, comment, revisedScore } = (req.body || {}) as {
        decision?: 'AgreeWithEmployee' | 'UpholdOriginalResult' | 'Escalate';
        comment?: string;
        revisedScore?: number;
      };

      if (!decision || !['AgreeWithEmployee', 'UpholdOriginalResult', 'Escalate'].includes(decision)) {
        res.status(400).json({ error: 'Decision must be AgreeWithEmployee, UpholdOriginalResult, or Escalate.' });
        return;
      }

      const trimmedComment = typeof comment === 'string' ? comment.trim() : '';
      if (!trimmedComment) {
        res.status(400).json({ error: 'Supervisor review comment is required.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const prev = {
        status: item.status,
        complaintStage: item.complaintStage,
        overallScore: item.overallScore,
        revisedScore: item.revisedScore,
      };

      item.supervisorComment = trimmedComment;
      item.supervisorActionBy = authCtx.user.fullNameEn;
      item.supervisorActionAtGc = nowIso;

      if (decision === 'Escalate') {
        item.supervisorDecision = 'Escalated';
        item.status = 'Escalated';
        item.complaintStage = 'Escalated';
        item.escalatedAtGc = nowIso;
        item.escalationReason = trimmedComment;
        item.timeline.push({
          id: `TL-${Date.now()}`,
          timestampGc: nowIso,
          stage: 'Escalated',
          actorName: authCtx.user.fullNameEn,
          actorRole: 'Supervisor',
          actionLabelEn: `Supervisor Escalated Case to Higher Supervisor (${item.higherSupervisorNameEn})`,
          actionLabelAm: `ተቆጣጣሪው ጉዳዩን ወደ ከፍተኛ ተቆጣጣሪ (${item.higherSupervisorNameEn}) አሳልፏል`,
          comment: trimmedComment,
        });

        realtimeHub.broadcast({
          jobId: `BSC-SUP-ESC-${Date.now()}`,
          jobType: 'BscComplaintAlert',
          titleEn: 'Complaint Escalated to Higher Supervisor',
          titleAm: 'ቅሬታ ወደ ከፍተኛ ተቆጣጣሪ ተላልፏል',
          progress: 100,
          status: 'Completed',
          messageEn: `${authCtx.user.fullNameEn} escalated ${item.employeeNameEn}'s BSC complaint (${item.id}) to ${item.higherSupervisorNameEn}.`,
          messageAm: `${authCtx.user.fullNameAm} የ${item.employeeNameAm}ን ቅሬታ (${item.id}) ወደ ${item.higherSupervisorNameEn} አሳልፈዋል።`,
          timestampGc: nowIso,
        });
      } else {
        const outcome = decision === 'AgreeWithEmployee' ? 'AgreedWithEmployee' : 'UpheldOriginalResult';
        item.supervisorDecision = outcome;
        item.complaintStage = 'FinalDecision';
        item.finalDecision = outcome;
        item.finalDecisionBy = authCtx.user.fullNameEn;
        item.finalDecisionAtGc = nowIso;
        item.finalDecisionComment = trimmedComment;
        if (decision === 'AgreeWithEmployee') {
          const parsedScore = Number(revisedScore);
          item.revisedScore =
            Number.isFinite(parsedScore) && parsedScore > 0 && parsedScore <= 120
              ? Number(parsedScore.toFixed(1))
              : Number(Math.min(100, item.overallScore + 5).toFixed(1));
        }

        item.timeline.push({
          id: `TL-${Date.now()}`,
          timestampGc: nowIso,
          stage: 'FinalDecision',
          actorName: authCtx.user.fullNameEn,
          actorRole: 'Supervisor',
          actionLabelEn:
            decision === 'AgreeWithEmployee'
              ? `Supervisor Agreed with Employee (Adjusted Score: ${item.revisedScore}%)`
              : `Supervisor Upheld Original Result (${item.overallScore}%)`,
          actionLabelAm:
            decision === 'AgreeWithEmployee'
              ? `ተቆጣጣሪው ከሰራተኛው ጋር ተስማምቷል (የተሻሻለ ውጤት፡ ${item.revisedScore}%)`
              : `ተቆጣጣሪው የመጀመሪያውን ውጤት (${item.overallScore}%) አጽንቷል`,
          comment: trimmedComment,
        });
      }

      recordAuditEntry(store, req, {
        actionType: decision === 'Escalate' ? 'Update' : 'Approve',
        entityType: 'BscEmployeeResult',
        recordId: item.id,
        orgUnitId: item.orgUnitId,
        orgUnitName: item.orgUnitNameEn,
        previousValues: prev,
        updatedValues: {
          status: item.status,
          complaintStage: item.complaintStage,
          supervisorDecision: item.supervisorDecision,
          revisedScore: item.revisedScore,
        },
        summary: `Supervisor ${authCtx.user.fullNameEn} recorded ${decision} on BSC complaint ${item.id}`,
      });

      res.json(item);
    }
  );

  router.post(
    '/api/bsc/result-reviews/:id/final-decision',
    bscAccessGuard(store, 'ResultAcceptance', 'Approve'),
    (req, res) => {
      sweepBscResultDeadlines();

      const item = store.bscEmployeeResults.find((r) => r.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'BSC result record not found.' });
        return;
      }
      if (item.complaintStage !== 'Escalated') {
        res.status(400).json({ error: `Only escalated complaints can receive a Higher Supervisor final decision.` });
        return;
      }

      const { decision, comment, revisedScore } = (req.body || {}) as {
        decision?: 'AgreeWithEmployee' | 'UpholdOriginalResult';
        comment?: string;
        revisedScore?: number;
      };

      if (!decision || !['AgreeWithEmployee', 'UpholdOriginalResult'].includes(decision)) {
        res.status(400).json({ error: 'Final decision must be AgreeWithEmployee or UpholdOriginalResult.' });
        return;
      }

      const trimmedComment = typeof comment === 'string' ? comment.trim() : '';
      if (!trimmedComment) {
        res.status(400).json({ error: 'A formal decision comment is mandatory for the Higher Supervisor final decision.' });
        return;
      }

      const authCtx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
      const nowIso = new Date().toISOString();
      const prev = {
        status: item.status,
        complaintStage: item.complaintStage,
        finalDecision: item.finalDecision,
        revisedScore: item.revisedScore,
      };

      const outcome = decision === 'AgreeWithEmployee' ? 'AgreedWithEmployee' : 'UpheldOriginalResult';
      item.complaintStage = 'FinalDecision';
      item.finalDecision = outcome;
      item.finalDecisionComment = trimmedComment;
      item.finalDecisionBy = authCtx.user.fullNameEn;
      item.finalDecisionAtGc = nowIso;

      if (decision === 'AgreeWithEmployee') {
        const parsedScore = Number(revisedScore);
        item.revisedScore =
          Number.isFinite(parsedScore) && parsedScore > 0 && parsedScore <= 120
            ? Number(parsedScore.toFixed(1))
            : Number(Math.min(100, item.overallScore + 6).toFixed(1));
      }

      item.timeline.push({
        id: `TL-${Date.now()}`,
        timestampGc: nowIso,
        stage: 'FinalDecision',
        actorName: authCtx.user.fullNameEn,
        actorRole: 'Higher Supervisor',
        actionLabelEn:
          decision === 'AgreeWithEmployee'
            ? `Final Decision: Agreed with Employee (Revised Score: ${item.revisedScore}%)`
            : `Final Decision: Upheld Original Result (${item.overallScore}%)`,
        actionLabelAm:
          decision === 'AgreeWithEmployee'
            ? `የመጨረሻ ውሳኔ፡ ከሰራተኛው ጋር ተስማምቷል (${item.revisedScore}%)`
            : `የመጨረሻ ውሳኔ፡ የመጀመሪያው ውጤት (${item.overallScore}%) ጸንቷል`,
        comment: trimmedComment,
      });

      recordAuditEntry(store, req, {
        actionType: 'Approve',
        entityType: 'BscEmployeeResult',
        recordId: item.id,
        orgUnitId: item.orgUnitId,
        orgUnitName: item.orgUnitNameEn,
        previousValues: prev,
        updatedValues: {
          complaintStage: item.complaintStage,
          finalDecision: item.finalDecision,
          revisedScore: item.revisedScore,
          finalDecisionBy: item.finalDecisionBy,
        },
        summary: `Higher Supervisor ${authCtx.user.fullNameEn} issued binding final decision (${outcome}) on ${item.id}`,
      });

      realtimeHub.broadcast({
        jobId: `BSC-FINAL-${Date.now()}`,
        jobType: 'BscComplaintAlert',
        titleEn: 'Final BSC Complaint Decision Issued',
        titleAm: 'የBSC ቅሬታ የመጨረሻ ውሳኔ ተሰጥቷል',
        progress: 100,
        status: 'Completed',
        messageEn: `${authCtx.user.fullNameEn} closed escalated case ${item.id} for ${item.employeeNameEn}.`,
        messageAm: `${authCtx.user.fullNameAm} የ${item.employeeNameAm}ን ቅሬታ (${item.id}) በመጨረሻ ውሳኔ ዘግተዋል።`,
        timestampGc: nowIso,
      });

      res.json(item);
    }
  );

  // =========================================================================
  // HRM Organization Extensions: Job Titles, Departments, Teams, Branches
  // =========================================================================
  router.get('/api/hrm/job-titles', bscAccessGuard(store, 'JobTitle', 'Read'), (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const grade = String(req.query.grade || '').trim();
    const category = String(req.query.category || '').trim();

    const enriched = store.jobTitles.map((jt) => ({
      ...jt,
      incumbentCount: store.employees.filter((e) => e.jobTitleEn === jt.titleEn).length,
    }));

    const filtered = enriched.filter((jt) => {
      if (grade && jt.jobGrade !== grade) return false;
      if (category && jt.categoryEn !== category) return false;
      if (search) {
        const hay = `${jt.code} ${jt.titleEn} ${jt.titleAm} ${jt.jobGrade} ${jt.categoryEn}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const totalIncumbents = enriched.reduce((s, jt) => s + jt.incumbentCount, 0);
    const categories = Array.from(new Set(enriched.map((j) => j.categoryEn)));
    const grades = Array.from(new Set(enriched.map((j) => j.jobGrade))).sort();

    res.json({
      items: filtered,
      totalCount: filtered.length,
      categories,
      grades,
      summary: {
        totalTitles: enriched.length,
        activeTitles: enriched.filter((j) => j.active).length,
        totalIncumbents,
        avgMinSalaryEtb:
          enriched.length > 0
            ? Math.round(enriched.reduce((s, j) => s + j.minSalaryEtb, 0) / enriched.length)
            : 0,
      },
    });
  });

  router.post('/api/hrm/job-titles', bscAccessGuard(store, 'JobTitle', 'Create'), (req, res) => {
    const body = req.body as Partial<JobTitleDefinition>;
    if (!body.titleEn?.trim() || !body.jobGrade?.trim()) {
      res.status(400).json({ error: 'Job title (English) and job grade are required.' });
      return;
    }
    const minSal = Number(body.minSalaryEtb || 0);
    const maxSal = Number(body.maxSalaryEtb || 0);
    if (minSal <= 0 || maxSal < minSal) {
      res.status(400).json({ error: 'Valid salary band required (Max ETB >= Min ETB > 0).' });
      return;
    }

    const code = (body.code?.trim() || `JT-${String(store.jobTitles.length + 1).padStart(3, '0')}`).toUpperCase();
    if (store.jobTitles.some((j) => j.code.toUpperCase() === code)) {
      res.status(409).json({ error: `Job title code ${code} already exists.` });
      return;
    }

    const created: JobTitleDefinition = {
      id: code,
      code,
      titleEn: body.titleEn.trim(),
      titleAm: body.titleAm?.trim() || body.titleEn.trim(),
      jobGrade: body.jobGrade.trim().toUpperCase(),
      categoryEn: body.categoryEn?.trim() || 'Operations & Support',
      categoryAm: body.categoryAm?.trim() || 'ኦፕሬሽን እና ድጋፍ',
      minSalaryEtb: minSal,
      maxSalaryEtb: maxSal,
      incumbentCount: store.employees.filter((e) => e.jobTitleEn === body.titleEn!.trim()).length,
      active: body.active ?? true,
      descriptionEn: body.descriptionEn?.trim() || '',
      updatedAtGc: new Date().toISOString(),
    };
    store.jobTitles.unshift(created);

    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'JobTitleDefinition',
      recordId: created.id,
      previousValues: null,
      updatedValues: created as unknown as Record<string, unknown>,
      summary: `Created job title ${created.code} (${created.titleEn}, ${created.jobGrade})`,
    });

    res.status(201).json(created);
  });

  router.put('/api/hrm/job-titles/:id', bscAccessGuard(store, 'JobTitle', 'Update'), (req, res) => {
    const existing = store.jobTitles.find((j) => j.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Job title not found.' });
      return;
    }
    const body = req.body as Partial<JobTitleDefinition>;
    const minSal = body.minSalaryEtb !== undefined ? Number(body.minSalaryEtb) : existing.minSalaryEtb;
    const maxSal = body.maxSalaryEtb !== undefined ? Number(body.maxSalaryEtb) : existing.maxSalaryEtb;
    if (minSal <= 0 || maxSal < minSal) {
      res.status(400).json({ error: 'Valid salary band required (Max ETB >= Min ETB > 0).' });
      return;
    }

    const prev = { ...existing };
    if (body.titleEn?.trim()) existing.titleEn = body.titleEn.trim();
    if (body.titleAm?.trim()) existing.titleAm = body.titleAm.trim();
    if (body.jobGrade?.trim()) existing.jobGrade = body.jobGrade.trim().toUpperCase();
    if (body.categoryEn?.trim()) existing.categoryEn = body.categoryEn.trim();
    if (body.categoryAm?.trim()) existing.categoryAm = body.categoryAm.trim();
    if (body.descriptionEn !== undefined) existing.descriptionEn = body.descriptionEn.trim();
    if (body.active !== undefined) existing.active = Boolean(body.active);
    existing.minSalaryEtb = minSal;
    existing.maxSalaryEtb = maxSal;
    existing.updatedAtGc = new Date().toISOString();
    existing.incumbentCount = store.employees.filter((e) => e.jobTitleEn === existing.titleEn).length;

    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'JobTitleDefinition',
      recordId: existing.id,
      previousValues: prev as unknown as Record<string, unknown>,
      updatedValues: existing as unknown as Record<string, unknown>,
      summary: `Updated job title ${existing.code} (${existing.titleEn})`,
    });

    res.json(existing);
  });

  const ORG_DIR_CONFIG: Record<
    'department' | 'team' | 'branch',
    { moduleKey: AdminModuleKey; tier: OrgTierLevel; parentTiers: OrgTierLevel[]; labelEn: string; labelAm: string }
  > = {
    department: {
      moduleKey: 'Department',
      tier: 5,
      parentTiers: [4, 3],
      labelEn: 'Department',
      labelAm: 'የሥራ ክፍል',
    },
    team: {
      moduleKey: 'Team',
      tier: 6,
      parentTiers: [5, 7],
      labelEn: 'Team / Unit',
      labelAm: 'ቡድን / ክፍል',
    },
    branch: {
      moduleKey: 'Branch',
      tier: 7,
      parentTiers: [3, 2, 1],
      labelEn: 'Branch Office',
      labelAm: 'ቅርንጫፍ ጽ/ቤት',
    },
  };

  router.get('/api/hrm/org-directory/:kind', (req, res, next) => {
    const kind = String(req.params.kind) as 'department' | 'team' | 'branch';
    const cfg = ORG_DIR_CONFIG[kind];
    if (!cfg) {
      res.status(404).json({ error: 'Unknown directory kind.' });
      return;
    }
    bscAccessGuard(store, cfg.moduleKey, 'Read')(req, res, () => {
      const search = String(req.query.search || '').trim().toLowerCase();
      const parentFilter = String(req.query.parentId || '').trim();
      const unitMap = new Map(store.orgUnits.map((u) => [u.id, u]));

      const allMatching = store.orgUnits.filter((u) =>
        kind === 'branch' ? u.isBranch || u.tier === 7 : u.tier === cfg.tier
      );

      const enriched = allMatching.map((u) => {
        const parent = u.parentId ? unitMap.get(u.parentId) : undefined;
        const unitObjs = store.scorecardObjectives.filter(
          (o) => o.orgUnitId === u.id || (kind === 'branch' && o.orgUnitId === u.id)
        );
        const avgBscScore =
          unitObjs.length > 0
            ? Number(
                (unitObjs.reduce((s, o) => s + (o.scorePercent || 0), 0) / unitObjs.length).toFixed(1)
              )
            : 0;
        const childTeamsCount = store.orgUnits.filter((c) => c.parentId === u.id).length;
        return {
          ...u,
          parentNameEn: parent?.nameEn ?? 'Enterprise Root',
          parentNameAm: parent?.nameAm ?? 'ዋና መሥሪያ ቤት',
          avgBscScore,
          childTeamsCount,
        };
      });

      const filtered = enriched.filter((u) => {
        if (parentFilter && u.parentId !== parentFilter) return false;
        if (search) {
          const hay = `${u.code} ${u.nameEn} ${u.nameAm} ${u.parentNameEn} ${u.regionEn || ''} ${u.headEmployeeName || ''}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      const parentOptions = store.orgUnits
        .filter((u) => cfg.parentTiers.includes(u.tier) && u.active)
        .map((u) => ({ id: u.id, code: u.code, nameEn: u.nameEn, nameAm: u.nameAm, tier: u.tier }));

      const headCandidates = store.employees.slice(0, 60).map((e) => ({
        id: e.id,
        employeeCode: e.employeeCode,
        fullNameEn: e.fullNameEn,
        jobTitleEn: e.jobTitleEn,
      }));

      res.json({
        items: filtered,
        totalCount: filtered.length,
        parentOptions,
        headCandidates,
        summary: {
          totalUnits: enriched.length,
          activeUnits: enriched.filter((u) => u.active).length,
          totalStaff: enriched.reduce((s, u) => s + u.employeeCount, 0),
          assignedHeads: enriched.filter((u) => Boolean(u.headEmployeeId)).length,
        },
      });
    });
    void next;
  });

  router.post('/api/hrm/org-directory/:kind', (req, res, next) => {
    const kind = String(req.params.kind) as 'department' | 'team' | 'branch';
    const cfg = ORG_DIR_CONFIG[kind];
    if (!cfg) {
      res.status(404).json({ error: 'Unknown directory kind.' });
      return;
    }
    bscAccessGuard(store, cfg.moduleKey, 'Create')(req, res, () => {
      const body = req.body as Partial<OrgUnit>;
      if (!body.code?.trim() || !body.nameEn?.trim()) {
        res.status(400).json({ error: 'Unit code and English name are required.' });
        return;
      }
      const code = body.code.trim().toUpperCase();
      if (store.orgUnits.some((u) => u.code.toUpperCase() === code)) {
        res.status(409).json({ error: `Unit code ${code} already exists.` });
        return;
      }
      const headEmp = body.headEmployeeId
        ? store.employees.find((e) => e.id === body.headEmployeeId)
        : undefined;
      const newUnit: OrgUnit = {
        id: `ORG-${code}`,
        code,
        nameEn: body.nameEn.trim(),
        nameAm: body.nameAm?.trim() || body.nameEn.trim(),
        tier: cfg.tier,
        tierLabelEn: cfg.labelEn,
        tierLabelAm: cfg.labelAm,
        parentId: body.parentId || (kind === 'branch' ? 'ORG-EXEC-REG' : 'ORG-GD'),
        isBranch: kind === 'branch',
        branchCode: kind === 'branch' ? code : undefined,
        regionEn: body.regionEn?.trim(),
        regionAm: body.regionAm?.trim(),
        headEmployeeId: headEmp?.id ?? null,
        headEmployeeName: headEmp?.fullNameEn,
        active: body.active ?? true,
        employeeCount: 0,
        directEmployeeCount: 0,
        effectiveDateGc: body.effectiveDateGc || new Date().toISOString().slice(0, 10),
        updatedAtGc: new Date().toISOString(),
      };
      store.orgUnits.push(newUnit);
      store.orgHistory.unshift({
        id: `OH-${Date.now()}`,
        orgUnitId: newUnit.id,
        changeType: 'Created',
        descriptionEn: `Created ${cfg.labelEn}: ${newUnit.nameEn} (${newUnit.code})`,
        descriptionAm: `አዲስ ${cfg.labelAm} ተፈጥሯል፡ ${newUnit.nameAm} (${newUnit.code})`,
        actorUsername: computeEffectiveAuthContext(store, req.header('x-active-user-id')).user.username,
        effectiveDateGc: newUnit.effectiveDateGc,
        recordedAtGc: new Date().toISOString(),
      });

      recordAuditEntry(store, req, {
        actionType: 'Create',
        entityType: `OrgDirectory:${cfg.moduleKey}`,
        recordId: newUnit.id,
        orgUnitId: newUnit.id,
        orgUnitName: newUnit.nameEn,
        previousValues: null,
        updatedValues: newUnit as unknown as Record<string, unknown>,
        summary: `Created ${cfg.labelEn} ${newUnit.code} — ${newUnit.nameEn}`,
      });

      res.status(201).json(newUnit);
    });
    void next;
  });

  router.put('/api/hrm/org-directory/:kind/:id', (req, res, next) => {
    const kind = String(req.params.kind) as 'department' | 'team' | 'branch';
    const cfg = ORG_DIR_CONFIG[kind];
    if (!cfg) {
      res.status(404).json({ error: 'Unknown directory kind.' });
      return;
    }
    bscAccessGuard(store, cfg.moduleKey, 'Update')(req, res, () => {
      const unit = store.orgUnits.find((u) => u.id === req.params.id);
      if (!unit) {
        res.status(404).json({ error: `${cfg.labelEn} not found.` });
        return;
      }
      const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
      if (!isOrgUnitInScope(store, ctx, unit.id)) {
        res.status(403).json({ error: 'IOrgScopeAccessService denied mutation outside authorized scope.' });
        return;
      }
      const prev = { ...unit };
      const body = req.body as Partial<OrgUnit>;
      if (body.nameEn?.trim()) unit.nameEn = body.nameEn.trim();
      if (body.nameAm?.trim()) unit.nameAm = body.nameAm.trim();
      if (body.parentId !== undefined && body.parentId !== unit.id) unit.parentId = body.parentId;
      if (body.regionEn !== undefined) unit.regionEn = body.regionEn.trim();
      if (body.regionAm !== undefined) unit.regionAm = body.regionAm.trim();
      if (body.active !== undefined) unit.active = Boolean(body.active);
      if (body.headEmployeeId !== undefined) {
        const emp = store.employees.find((e) => e.id === body.headEmployeeId);
        unit.headEmployeeId = emp?.id ?? null;
        unit.headEmployeeName = emp?.fullNameEn;
      }
      unit.updatedAtGc = new Date().toISOString();

      recordAuditEntry(store, req, {
        actionType: 'Update',
        entityType: `OrgDirectory:${cfg.moduleKey}`,
        recordId: unit.id,
        orgUnitId: unit.id,
        orgUnitName: unit.nameEn,
        previousValues: prev as unknown as Record<string, unknown>,
        updatedValues: unit as unknown as Record<string, unknown>,
        summary: `Updated ${cfg.labelEn} ${unit.code} — ${unit.nameEn}`,
      });

      res.json(unit);
    });
    void next;
  });

  // =========================================================================
  // Unified Balanced Scorecard Trend Report Export Audit Endpoint
  // =========================================================================
  router.post('/api/bsc/scorecards/export-trends', (req, res) => {
    const body = (req.body || {}) as {
      format?: 'Excel' | 'Print';
      periodId?: string;
      orgUnitId?: string;
      perspective?: string;
      branchCount?: number;
      objectiveCount?: number;
    };
    const format = body.format === 'Print' ? 'Print' : 'Excel';
    const requiredAction: PermissionAction = format === 'Print' ? 'Print' : 'Export';
    bscAccessGuard(store, 'BalancedScorecard', requiredAction)(req, res, () => {
      const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
      const correlationId = String(res.getHeader('x-correlation-id') || crypto.randomUUID());
      const exportedAtGc = new Date().toISOString();
      const period = store.periods.find((p) => p.id === body.periodId) ?? store.periods[0];
      const unit = body.orgUnitId ? store.orgUnits.find((u) => u.id === body.orgUnitId) : null;

      recordAuditEntry(store, req, {
        actionType: format === 'Print' ? 'Print' : 'Export',
        entityType: 'BscPerformanceTrendReport',
        recordId: period?.id || 'PER-2019-EC',
        orgUnitId: unit?.id || 'ORG-GD',
        orgUnitName: unit?.nameEn || 'All Organizational Units',
        previousValues: null,
        updatedValues: {
          format,
          periodId: period?.id,
          orgUnitId: body.orgUnitId || 'ALL',
          perspective: body.perspective || 'ALL',
          branchCount: body.branchCount ?? 0,
          objectiveCount: body.objectiveCount ?? 0,
          exportedAtGc,
        },
        summary: `${format}ed BSC Performance Trend Report (${period?.code || 'FY-2019-EC'}) for ${unit?.nameEn || 'All Units'}`,
      });

      res.json({
        correlationId,
        exportedAtGc,
        exportedBy: ctx.user.username,
        exportedByNameEn: ctx.user.fullNameEn,
        exportedByNameAm: ctx.user.fullNameAm,
        periodCode: period?.code || 'FY-2019-EC',
        periodNameEn: period?.nameEn || 'FY 2019 EC',
        periodNameAm: period?.nameAm || 'የ2019 ዓ.ም',
        orgUnitScope: unit ? `${unit.code} — ${unit.nameEn}` : 'Enterprise-Wide (All 19 Branches & HQ)',
      });
    });
  });

  // =========================================================================
  // Real-Time Notification Center Feed (Promotions, BSC Escalations, Jobs)
  // =========================================================================
  router.get('/api/notifications/center', (req, res) => {
    sweepBscResultDeadlines();

    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const ackSet = store.acknowledgedNotifications;
    const items: NotificationCenterItem[] = [];

    // 1. Pending Promotion Final Review Alerts
    const finalReviewCandidates = store.promotionCandidates.filter((c) => {
      if (c.workflowStage !== 'FinalReview') return false;
      if (ctx.scopeLevel === 'OrganizationWide') return true;
      const emp = store.employees.find((e) => e.id === c.employeeId);
      return emp ? isOrgUnitInScope(store, ctx, emp.orgUnitId) || isOrgUnitInScope(store, ctx, emp.branchId) : false;
    });
    for (const cand of finalReviewCandidates) {
      const notifId = `PROMO-FR-${cand.id}`;
      const existingNotif = store.promotionNotifications.find((n) => n.candidateId === cand.id);
      const isRead = ackSet.has(notifId) || Boolean(existingNotif?.acknowledged);
      items.push({
        id: notifId,
        category: 'PromotionAlert',
        severity: 'warning',
        titleEn: `Promotion Final Review: ${cand.fullNameEn}`,
        titleAm: `የዕድገት የመጨረሻ ግምገማ፡ ${cand.fullNameAm}`,
        messageEn: `${cand.employeeCode} (${cand.currentGrade} → ${cand.proposedGrade}, ${cand.appraisalScore}% score) is awaiting Final Review decision.`,
        messageAm: `${cand.employeeCode} (${cand.currentGrade} → ${cand.proposedGrade}፣ ${cand.appraisalScore}%) የመጨረሻ ውሳኔ በመጠባበቅ ላይ ነው።`,
        timestampGc: existingNotif?.triggeredAtGc || cand.nominatedAtGc,
        targetModule: 'CandidatePromotion',
        recordId: cand.id,
        read: isRead,
        metaLabel: `${cand.branchNameEn} · ${cand.proposedGrade}`,
      });
    }

    // 2. Escalation Warnings for Rejected BSC Results (Escalated + Active 2-Day SLA Warnings)
    for (const r of store.bscEmployeeResults) {
      const inScope =
        ctx.scopeLevel === 'OrganizationWide' ||
        ctx.user.employeeId === r.employeeId ||
        ctx.user.employeeId === r.supervisorId ||
        ctx.user.employeeId === r.higherSupervisorId ||
        isOrgUnitInScope(store, ctx, r.orgUnitId) ||
        isOrgUnitInScope(store, ctx, r.branchId);
      if (!inScope) continue;

      if (r.complaintStage === 'Escalated') {
        const nid = `BSC-ESC-${r.id}`;
        items.push({
          id: nid,
          category: 'BscEscalationWarning',
          severity: 'danger',
          titleEn: `Escalated BSC Complaint: ${r.employeeNameEn}`,
          titleAm: `ወደ ከፍተኛ ተቆጣጣሪ የቀረበ ቅሬታ፡ ${r.employeeNameAm}`,
          messageEn: `${r.id} (${r.overallScore.toFixed(1)}%) escalated to ${r.higherSupervisorNameEn} for mandatory Higher Supervisor final decision.`,
          messageAm: `${r.id} (${r.overallScore.toFixed(1)}%) ለከፍተኛ ተቆጣጣሪ (${r.higherSupervisorNameEn}) የመጨረሻ ውሳኔ ተላልፏል።`,
          timestampGc: r.escalatedAtGc || r.rejectedAtGc || r.publishedAtGc,
          targetModule: 'ResultAcceptance',
          recordId: r.id,
          read: ackSet.has(nid),
          metaLabel: `${r.branchNameEn} · Escalated`,
        });
      } else if (r.status === 'Rejected' && r.complaintStage === 'WithSupervisor') {
        const remDays = r.complaintResolutionDeadlineGc
          ? getRemainingWorkingDays(r.complaintResolutionDeadlineGc)
          : 0;
        const nid = `BSC-SLA-${r.id}`;
        items.push({
          id: nid,
          category: 'BscEscalationWarning',
          severity: remDays <= 1 ? 'warning' : 'info',
          titleEn: `Rejected BSC Result SLA (${remDays.toFixed(1)}d left): ${r.employeeNameEn}`,
          titleAm: `የተቃወመው የBSC ውጤት ገደብ (${remDays.toFixed(1)} ቀን ቀረው)፡ ${r.employeeNameAm}`,
          messageEn: `Supervisor ${r.supervisorNameEn} must resolve ${r.id} within 2 working days or it will auto-escalate to ${r.higherSupervisorNameEn}.`,
          messageAm: `ተቆጣጣሪ ${r.supervisorNameEn} ቅሬታ ${r.id}ን በ2 የሥራ ቀናት ካልፈቱ በራስ-ሰር ያልፋል።`,
          timestampGc: r.rejectedAtGc || r.publishedAtGc,
          targetModule: 'ResultAcceptance',
          recordId: r.id,
          read: ackSet.has(nid),
          metaLabel: `${remDays.toFixed(1)} / 2.0 working days`,
        });
      }
    }

    // 3. Real-time Background Process Completions (from RealtimeHub + PlanImport batches)
    for (const evt of realtimeHub.getRecentEvents()) {
      const nid = `JOB-${evt.jobId}`;
      const targetMod: AdminNavKey =
        evt.jobType === 'PlanImportBatch'
          ? 'PlanImport'
          : evt.jobType === 'BulkEmployeeImport'
          ? 'OrgStructure'
          : evt.jobType === 'EligibilityRecalculation'
          ? 'BscEligibility'
          : evt.jobType === 'PromotionFinalReview'
          ? 'CandidatePromotion'
          : evt.jobType === 'BscComplaintAlert'
          ? 'ResultAcceptance'
          : 'Account';
      items.push({
        id: nid,
        category: 'BackgroundJob',
        severity: evt.status === 'Failed' ? 'danger' : evt.status === 'Completed' ? 'success' : 'info',
        titleEn: evt.titleEn,
        titleAm: evt.titleAm,
        messageEn: evt.messageEn,
        messageAm: evt.messageAm,
        timestampGc: evt.timestampGc,
        targetModule: targetMod,
        recordId: evt.jobId,
        read: ackSet.has(nid),
        metaLabel: `${evt.status} · ${evt.progress}%`,
      });
    }

    for (const batch of store.planBatches.slice(0, 3)) {
      const nid = `BATCH-${batch.id}`;
      items.push({
        id: nid,
        category: 'BackgroundJob',
        severity: batch.status === 'Completed' ? 'success' : batch.status === 'PendingApproval' ? 'warning' : 'info',
        titleEn: `Plan Batch ${batch.batchCode}: ${batch.status}`,
        titleAm: `የዕቅድ ማስገቢያ ${batch.batchCode}: ${batch.status}`,
        messageEn: `${batch.fileName} (${batch.validRows}/${batch.totalRows} valid rows) for ${batch.orgUnitNameEn}.`,
        messageAm: `${batch.fileName} (${batch.validRows}/${batch.totalRows} ትክክለኛ ረድፎች) ለ${batch.orgUnitNameEn}።`,
        timestampGc: batch.approvedAtGc || batch.uploadedAtGc,
        targetModule: 'PlanImport',
        recordId: batch.id,
        read: ackSet.has(nid),
        metaLabel: batch.periodNameEn,
      });
    }

    items.sort((a, b) => new Date(b.timestampGc).getTime() - new Date(a.timestampGc).getTime());

    res.json({
      items: items.slice(0, 30),
      unreadCount: items.filter((i) => !i.read).length,
      countsByCategory: {
        PromotionAlert: items.filter((i) => i.category === 'PromotionAlert').length,
        BscEscalationWarning: items.filter((i) => i.category === 'BscEscalationWarning').length,
        BackgroundJob: items.filter((i) => i.category === 'BackgroundJob').length,
      },
      syncedAtGc: new Date().toISOString(),
    });
  });

  router.post('/api/notifications/center/acknowledge', (req, res) => {
    const { id, ids, all } = (req.body || {}) as { id?: string; ids?: string[]; all?: boolean };
    if (id) {
      store.acknowledgedNotifications.add(id);
      if (id.startsWith('PROMO-FR-')) {
        const candId = id.replace('PROMO-FR-', '');
        for (const n of store.promotionNotifications) {
          if (n.candidateId === candId) n.acknowledged = true;
        }
      }
    }
    if (Array.isArray(ids)) {
      for (const itemId of ids) {
        store.acknowledgedNotifications.add(itemId);
        if (itemId.startsWith('PROMO-FR-')) {
          const candId = itemId.replace('PROMO-FR-', '');
          for (const n of store.promotionNotifications) {
            if (n.candidateId === candId) n.acknowledged = true;
          }
        }
      }
    }
    if (all) {
      for (const n of store.promotionNotifications) n.acknowledged = true;
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // Account Role CRUD & Password Reset Enhancements
  // =========================================================================
  router.post('/api/admin/roles', bscAccessGuard(store, 'Account', 'Create'), (req, res) => {
    const body = req.body as Partial<RoleDefinition>;
    if (!body.name?.trim()) {
      res.status(400).json({ error: 'Role name is required.' });
      return;
    }
    if (store.roles.some((r) => r.name.toLowerCase() === body.name!.trim().toLowerCase())) {
      res.status(409).json({ error: `Role ${body.name} already exists.` });
      return;
    }
    const emptyPerms = {} as RoleDefinition['permissions'];
    const newRole: RoleDefinition = {
      id: `role-${Date.now()}`,
      name: body.name.trim(),
      descriptionEn: body.descriptionEn?.trim() || 'Custom enterprise RBAC role',
      descriptionAm: body.descriptionAm?.trim() || body.descriptionEn?.trim() || 'ብጁ ሚና',
      isSystem: false,
      permissions: body.permissions || { ...emptyPerms, BalancedScorecard: ['Read'], OrgStructure: ['Read'] },
    };
    store.roles.push(newRole);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'RoleDefinition',
      recordId: newRole.name,
      previousValues: null,
      updatedValues: { name: newRole.name },
      summary: `Created custom RBAC role ${newRole.name}`,
    });
    res.status(201).json(newRole);
  });

  router.delete('/api/admin/roles/:id', bscAccessGuard(store, 'Account', 'Delete'), (req, res) => {
    const idx = store.roles.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Role not found' });
      return;
    }
    if (store.roles[idx].isSystem) {
      res.status(400).json({ error: 'Built-in system roles cannot be deleted.' });
      return;
    }
    const [removed] = store.roles.splice(idx, 1);
    recordAuditEntry(store, req, {
      actionType: 'Delete',
      entityType: 'RoleDefinition',
      recordId: removed.name,
      previousValues: { name: removed.name },
      updatedValues: null,
      summary: `Deleted custom RBAC role ${removed.name}`,
    });
    res.json({ ok: true });
  });

  router.post('/api/admin/users/:id/reset-password', bscAccessGuard(store, 'Account', 'Update'), (req, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const tempPassword = `Epss#${crypto.randomInt(100000, 999999)}`;
    user.passwordHash = hashPasswordScrypt(tempPassword);
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'UserPasswordReset',
      recordId: user.username,
      previousValues: null,
      updatedValues: { resetAtGc: new Date().toISOString() },
      summary: `Issued scrypt password reset for user @${user.username}`,
    });
    res.json({ username: user.username, tempPassword });
  });

  // =========================================================================
  // Strategy Maps & Cause-Effect Designer (StrategyMaps)
  // =========================================================================
  router.get('/api/bsc/strategy-maps', bscAccessGuard(store, 'StrategyMaps', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const scopedMaps = store.strategyMaps.filter(
      (m) => ctx.scopeLevel === 'OrganizationWide' || isRecordUnitInScope(ctx, m.orgUnitId) || m.orgUnitId === 'ORG-GD'
    );
    const scopedObjectives = store.scorecardObjectives.filter(
      (o) => ctx.scopeLevel === 'OrganizationWide' || isRecordUnitInScope(ctx, o.orgUnitId) || o.orgUnitId === 'ORG-GD'
    );
    res.json({
      maps: scopedMaps,
      causeLinks: store.causeEffectLinks,
      objectives: scopedObjectives,
      orgUnits: store.orgUnits.filter((u) => isRecordUnitInScope(ctx, u.id)),
      periods: store.periods,
    });
  });

  router.post('/api/bsc/strategy-maps', bscAccessGuard(store, 'StrategyMaps', 'Create'), (req, res) => {
    const body = req.body as Partial<StrategyMap>;
    if (!body.code?.trim() || !body.titleEn?.trim() || !body.orgUnitId) {
      res.status(400).json({ error: 'Code, title, and organizational unit are required.' });
      return;
    }
    const unit = store.orgUnits.find((u) => u.id === body.orgUnitId);
    if (!unit) {
      res.status(400).json({ error: 'Invalid organizational unit.' });
      return;
    }
    const w = body.perspectiveWeights || { Financial: 20, Customer: 30, InternalProcess: 35, LearningGrowth: 15 };
    const total = w.Financial + w.Customer + w.InternalProcess + w.LearningGrowth;
    if (Math.abs(total - 100) > 0.01) {
      res.status(400).json({ error: `Perspective weights must sum to 100% (currently ${total}%).` });
      return;
    }
    const map: StrategyMap = {
      id: `SM-${Date.now()}`,
      code: body.code.trim().toUpperCase(),
      titleEn: body.titleEn.trim(),
      titleAm: body.titleAm?.trim() || body.titleEn.trim(),
      periodId: body.periodId || store.periods[0].id,
      orgUnitId: unit.id,
      orgUnitNameEn: unit.nameEn,
      descriptionEn: body.descriptionEn?.trim() || 'Balanced Scorecard strategy map.',
      status: 'Active',
      perspectiveWeights: w,
      updatedAtGc: new Date().toISOString(),
    };
    store.strategyMaps.unshift(map);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'StrategyMap',
      recordId: map.code,
      orgUnitId: unit.id,
      orgUnitName: unit.nameEn,
      previousValues: null,
      updatedValues: { titleEn: map.titleEn, perspectiveWeights: map.perspectiveWeights },
      summary: `Created strategy map ${map.code} for ${unit.nameEn}`,
    });
    res.status(201).json(map);
  });

  router.post('/api/bsc/strategy-maps/cause-links', bscAccessGuard(store, 'StrategyMaps', 'Update'), (req, res) => {
    const body = req.body as Partial<CauseEffectLink>;
    const src = store.scorecardObjectives.find((o) => o.id === body.sourceObjectiveId);
    const tgt = store.scorecardObjectives.find((o) => o.id === body.targetObjectiveId);
    if (!src || !tgt || !body.strategyMapId) {
      res.status(400).json({ error: 'Strategy map, source objective, and target objective are required.' });
      return;
    }
    const link: CauseEffectLink = {
      id: `CE-${Date.now()}`,
      strategyMapId: body.strategyMapId,
      sourceObjectiveId: src.id,
      sourceObjectiveCode: src.code,
      sourcePerspective: src.perspective,
      targetObjectiveId: tgt.id,
      targetObjectiveCode: tgt.code,
      targetPerspective: tgt.perspective,
      hypothesisEn: body.hypothesisEn?.trim() || `${src.code} drives achievement of ${tgt.code}`,
    };
    store.causeEffectLinks.unshift(link);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'CauseEffectLink',
      recordId: link.id,
      previousValues: null,
      updatedValues: { source: src.code, target: tgt.code },
      summary: `Linked cause-and-effect hypothesis ${src.code} -> ${tgt.code}`,
    });
    res.status(201).json(link);
  });

  // =========================================================================
  // KPI Catalog, Formula Preview & Quarterly Tracking (KpiTracking)
  // =========================================================================
  router.get('/api/bsc/kpi-tracking', bscAccessGuard(store, 'KpiTracking', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const requestedUnitId = String(req.query.orgUnitId || '').trim();
    if (requestedUnitId && ctx.scopeLevel !== 'OrganizationWide' && !isRecordUnitInScope(ctx, requestedUnitId)) {
      res.status(403).json({ error: `Organizational unit ${requestedUnitId} is outside active user scope (${ctx.scopeLevel}).` });
      return;
    }
    const scopedObjectives = store.scorecardObjectives.filter(
      (o) => (!requestedUnitId || o.orgUnitId === requestedUnitId) && isRecordUnitInScope(ctx, o.orgUnitId)
    );
    const scopedSubmissions = store.kpiTrackingSubmissions.filter(
      (s) => (!requestedUnitId || s.orgUnitId === requestedUnitId) && isRecordUnitInScope(ctx, s.orgUnitId)
    );
    res.json({
      objectives: scopedObjectives,
      submissions: scopedSubmissions,
      orgUnits: store.orgUnits.filter((u) => isRecordUnitInScope(ctx, u.id)),
      kpiTemplates: store.kpiTemplates,
    });
  });

  router.post('/api/bsc/kpi-tracking/submit', bscAccessGuard(store, 'KpiTracking', 'Create'), (req, res) => {
    const { objectiveId, quarter, actualValue, evidenceFileName } = req.body as {
      objectiveId?: string;
      quarter?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
      actualValue?: number;
      evidenceFileName?: string;
    };
    const obj = store.scorecardObjectives.find((o) => o.id === objectiveId);
    if (!obj || !quarter || actualValue === undefined || Number.isNaN(Number(actualValue))) {
      res.status(400).json({ error: 'Objective, quarter, and numeric actual value are required.' });
      return;
    }
    const ctxSubmit = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!isRecordUnitInScope(ctxSubmit, obj.orgUnitId)) {
      res.status(403).json({ error: 'Forbidden: cannot submit KPI actuals outside authorized scope.' });
      return;
    }
    const val = Number(actualValue);
    const target = Number(obj[`${quarter.toLowerCase()}Target` as keyof ScorecardObjective] || obj.q1Target || 100);
    const ratio = obj.polarity === 'Negative' || obj.polarity === 'Inverse'
      ? (val <= 0 ? 100 : (target / val) * 100)
      : (target <= 0 ? 100 : (val / target) * 100);
    const achievementPercent = Number(Math.min(120, Math.max(0, ratio)).toFixed(1));
    const ratingScore = achievementPercent >= 95 ? 5 : achievementPercent >= 85 ? 4 : achievementPercent >= 75 ? 3 : achievementPercent >= 60 ? 2 : 1;

    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const sub: KpiTrackingSubmission = {
      id: `KTR-${Date.now()}`,
      objectiveId: obj.id,
      kpiCode: obj.kpiCode,
      kpiNameEn: obj.kpiNameEn,
      orgUnitId: obj.orgUnitId,
      orgUnitNameEn: obj.orgUnitNameEn,
      quarter,
      targetValue: target,
      actualValue: val,
      achievementPercent,
      ratingScore,
      status: 'Submitted',
      evidenceFileName: evidenceFileName?.trim() || undefined,
      submittedBy: ctx.user.fullNameEn,
      submittedAtGc: new Date().toISOString(),
    };
    store.kpiTrackingSubmissions.unshift(sub);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'KpiTrackingSubmission',
      recordId: sub.kpiCode,
      orgUnitId: obj.orgUnitId,
      orgUnitName: obj.orgUnitNameEn,
      previousValues: null,
      updatedValues: { quarter, targetValue: target, actualValue: val, achievementPercent },
      summary: `Submitted ${quarter} actual (${val}) for ${obj.kpiCode} (${achievementPercent}%)`,
    });
    res.status(201).json(sub);
  });

  router.post('/api/bsc/kpi-tracking/:id/review', (req, res) => {
    const { decision, remarks } = req.body as { decision?: 'Approve' | 'Reject'; remarks?: string };
    const perm: PermissionAction = decision === 'Approve' ? 'Approve' : 'Reject';
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!ctx.permissions.KpiTracking?.includes(perm)) {
      res.status(403).json({ error: `BscAccessGuard denied ${perm} on KpiTracking` });
      return;
    }
    const sub = store.kpiTrackingSubmissions.find((s) => s.id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: 'KPI submission not found' });
      return;
    }
    sub.status = decision === 'Approve' ? 'Approved' : 'Rejected';
    sub.reviewedBy = ctx.user.username;
    sub.reviewRemarks = remarks?.trim() || `${decision}d by supervisor`;
    if (decision === 'Approve') {
      const obj = store.scorecardObjectives.find((o) => o.id === sub.objectiveId);
      if (obj) {
        const key = `${sub.quarter.toLowerCase()}Actual` as 'q1Actual' | 'q2Actual' | 'q3Actual' | 'q4Actual';
        obj[key] = sub.actualValue;
        obj.scorePercent = computeObjectiveScore(obj);
      }
    }
    recordAuditEntry(store, req, {
      actionType: decision === 'Approve' ? 'Approve' : 'Reject',
      entityType: 'KpiTrackingSubmission',
      recordId: sub.kpiCode,
      orgUnitId: sub.orgUnitId,
      orgUnitName: sub.orgUnitNameEn,
      previousValues: { status: 'Submitted' },
      updatedValues: { status: sub.status, reviewRemarks: sub.reviewRemarks },
      summary: `${decision}d ${sub.quarter} actual for ${sub.kpiCode}`,
    });
    res.json(sub);
  });

  // =========================================================================
  // Strategic Initiatives & Risks (InitiativesRisks)
  // =========================================================================
  router.get('/api/bsc/initiatives-risks', bscAccessGuard(store, 'InitiativesRisks', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    res.json({
      initiatives: store.initiatives.filter((i) => isRecordUnitInScope(ctx, i.orgUnitId)),
      risks: store.strategicRisks.filter((r) => isRecordUnitInScope(ctx, r.orgUnitId)),
      objectives: store.scorecardObjectives.filter((o) => isRecordUnitInScope(ctx, o.orgUnitId)),
      orgUnits: store.orgUnits.filter((u) => isRecordUnitInScope(ctx, u.id)),
    });
  });

  router.post('/api/bsc/initiatives', bscAccessGuard(store, 'InitiativesRisks', 'Create'), (req, res) => {
    const body = req.body as Partial<StrategicInitiative>;
    const obj = store.scorecardObjectives.find((o) => o.id === body.objectiveId) || store.scorecardObjectives[0];
    if (!body.code?.trim() || !body.titleEn?.trim()) {
      res.status(400).json({ error: 'Initiative code and title are required.' });
      return;
    }
    const item: StrategicInitiative = {
      id: `INIT-${Date.now()}`,
      code: body.code.trim().toUpperCase(),
      titleEn: body.titleEn.trim(),
      titleAm: body.titleAm?.trim() || body.titleEn.trim(),
      objectiveId: obj.id,
      objectiveCode: obj.code,
      orgUnitId: obj.orgUnitId,
      orgUnitNameEn: obj.orgUnitNameEn,
      ownerNameEn: body.ownerNameEn?.trim() || obj.ownerNameEn,
      budgetEtb: Number(body.budgetEtb || 0),
      progressPercent: Math.min(100, Math.max(0, Number(body.progressPercent || 0))),
      startDateGc: body.startDateGc || new Date().toISOString().slice(0, 10),
      endDateGc: body.endDateGc || '2027-06-30',
      approvalStatus: 'PendingApproval',
      actionPlans: [],
    };
    store.initiatives.unshift(item);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'StrategicInitiative',
      recordId: item.code,
      orgUnitId: item.orgUnitId,
      orgUnitName: item.orgUnitNameEn,
      previousValues: null,
      updatedValues: { titleEn: item.titleEn, budgetEtb: item.budgetEtb },
      summary: `Created strategic initiative ${item.code} linked to ${item.objectiveCode}`,
    });
    res.status(201).json(item);
  });

  router.post('/api/bsc/initiatives/:id/action-plans', bscAccessGuard(store, 'InitiativesRisks', 'Update'), (req, res) => {
    const initItem = store.initiatives.find((i) => i.id === req.params.id);
    if (!initItem) {
      res.status(404).json({ error: 'Initiative not found' });
      return;
    }
    const { titleEn, ownerNameEn, dueDateGc } = req.body as { titleEn?: string; ownerNameEn?: string; dueDateGc?: string };
    if (!titleEn?.trim()) {
      res.status(400).json({ error: 'Action plan title is required.' });
      return;
    }
    initItem.actionPlans.push({
      id: `AP-${Date.now()}`,
      titleEn: titleEn.trim(),
      ownerNameEn: ownerNameEn?.trim() || initItem.ownerNameEn,
      dueDateGc: dueDateGc || '2027-03-30',
      status: 'Planned',
    });
    res.json(initItem);
  });

  router.post('/api/bsc/initiatives/:id/review', (req, res) => {
    const { decision } = req.body as { decision?: 'Approve' | 'Reject' };
    const perm: PermissionAction = decision === 'Approve' ? 'Approve' : 'Reject';
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!ctx.permissions.InitiativesRisks?.includes(perm)) {
      res.status(403).json({ error: `BscAccessGuard denied ${perm} on InitiativesRisks` });
      return;
    }
    const initItem = store.initiatives.find((i) => i.id === req.params.id);
    if (!initItem) {
      res.status(404).json({ error: 'Initiative not found' });
      return;
    }
    initItem.approvalStatus = decision === 'Approve' ? 'Approved' : 'Rejected';
    recordAuditEntry(store, req, {
      actionType: decision === 'Approve' ? 'Approve' : 'Reject',
      entityType: 'StrategicInitiative',
      recordId: initItem.code,
      orgUnitId: initItem.orgUnitId,
      orgUnitName: initItem.orgUnitNameEn,
      previousValues: null,
      updatedValues: { approvalStatus: initItem.approvalStatus },
      summary: `${decision}d strategic initiative ${initItem.code}`,
    });
    res.json(initItem);
  });

  router.post('/api/bsc/risks', bscAccessGuard(store, 'InitiativesRisks', 'Create'), (req, res) => {
    const body = req.body as Partial<StrategicRisk>;
    const obj = store.scorecardObjectives.find((o) => o.id === body.objectiveId) || store.scorecardObjectives[0];
    if (!body.code?.trim() || !body.titleEn?.trim() || !body.mitigationPlanEn?.trim()) {
      res.status(400).json({ error: 'Risk code, title, and mitigation plan are required.' });
      return;
    }
    const likelihood = Math.min(5, Math.max(1, Number(body.likelihood || 3))) as 1 | 2 | 3 | 4 | 5;
    const impact = Math.min(5, Math.max(1, Number(body.impact || 4))) as 1 | 2 | 3 | 4 | 5;
    const risk: StrategicRisk = {
      id: `RSK-${Date.now()}`,
      code: body.code.trim().toUpperCase(),
      titleEn: body.titleEn.trim(),
      objectiveId: obj.id,
      objectiveCode: obj.code,
      orgUnitId: obj.orgUnitId,
      orgUnitNameEn: obj.orgUnitNameEn,
      likelihood,
      impact,
      riskScore: likelihood * impact,
      mitigationPlanEn: body.mitigationPlanEn.trim(),
      ownerNameEn: body.ownerNameEn?.trim() || obj.ownerNameEn,
      status: 'Open',
      updatedAtGc: new Date().toISOString(),
    };
    store.strategicRisks.unshift(risk);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'StrategicRisk',
      recordId: risk.code,
      orgUnitId: risk.orgUnitId,
      orgUnitName: risk.orgUnitNameEn,
      previousValues: null,
      updatedValues: { riskScore: risk.riskScore, mitigationPlanEn: risk.mitigationPlanEn },
      summary: `Logged strategic risk ${risk.code} (Score ${risk.riskScore}/25)`,
    });
    res.status(201).json(risk);
  });

  // =========================================================================
  // Cascading Review Action (Approve/Reject Alignment Links)
  // =========================================================================
  router.post('/api/bsc/cascading/:id/review', (req, res) => {
    const { decision } = req.body as { decision?: 'Approve' | 'Reject' };
    const perm: PermissionAction = decision === 'Approve' ? 'Approve' : 'Reject';
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    if (!ctx.permissions.Cascading?.includes(perm)) {
      res.status(403).json({ error: `BscAccessGuard denied ${perm} on Cascading` });
      return;
    }
    const link = store.cascadeLinks.find((l) => l.id === req.params.id);
    if (!link) {
      res.status(404).json({ error: 'Cascade link not found' });
      return;
    }
    link.alignmentStatus = decision === 'Approve' ? 'Aligned' : 'PendingReview';
    recordAuditEntry(store, req, {
      actionType: decision === 'Approve' ? 'Approve' : 'Reject',
      entityType: 'CascadeAlignmentLink',
      recordId: link.childObjectiveCode,
      orgUnitId: link.childOrgUnitId,
      orgUnitName: link.childOrgUnitNameEn,
      previousValues: null,
      updatedValues: { alignmentStatus: link.alignmentStatus },
      summary: `${decision}d cascading alignment ${link.parentObjectiveCode} -> ${link.childObjectiveCode}`,
    });
    res.json(link);
  });

  // =========================================================================
  // Branch Regions, Zones, League Table & Bulk Targets (Branch)
  // =========================================================================
  router.get('/api/org/branches/extras', bscAccessGuard(store, 'Branch', 'Read'), (_req, res) => {
    const branches = store.orgUnits.filter((u) => u.isBranch && u.active);
    const ranked = branches
      .map((b) => {
        const objs = store.scorecardObjectives.filter((o) => o.orgUnitId === b.id);
        const avg = objs.length > 0
          ? Number((objs.reduce((s, o) => s + o.scorePercent, 0) / objs.length).toFixed(1))
          : Number((84 + ((b.code.charCodeAt(b.code.length - 1) || 1) % 12)).toFixed(1));
        return {
          branchId: b.id,
          code: b.code,
          nameEn: b.nameEn,
          nameAm: b.nameAm,
          regionEn: b.regionEn || 'National',
          headEmployeeName: b.headEmployeeName || 'Branch Director',
          employeeCount: b.employeeCount,
          compositeScore: avg,
        };
      })
      .sort((a, b) => b.compositeScore - a.compositeScore)
      .map((b, idx) => ({ ...b, rank: idx + 1 }));

    const enterpriseAverage = ranked.length > 0
      ? Number((ranked.reduce((s, r) => s + r.compositeScore, 0) / ranked.length).toFixed(1))
      : 0;

    res.json({
      regions: store.branchRegions,
      zones: store.branchZones,
      leagueTable: ranked,
      enterpriseAverage,
      kpiTemplates: store.kpiTemplates,
    });
  });

  router.post('/api/org/branches/bulk-targets', bscAccessGuard(store, 'Branch', 'Update'), (req, res) => {
    const { branchIds, kpiTemplateId, q1Target, q2Target, q3Target, q4Target } = req.body as {
      branchIds?: string[];
      kpiTemplateId?: string;
      q1Target?: number;
      q2Target?: number;
      q3Target?: number;
      q4Target?: number;
    };
    if (!Array.isArray(branchIds) || branchIds.length === 0) {
      res.status(400).json({ error: 'Select at least one target branch.' });
      return;
    }
    const tpl = store.kpiTemplates.find((k) => k.id === kpiTemplateId) || store.kpiTemplates[0];
    let created = 0;
    for (const brId of branchIds) {
      const br = store.orgUnits.find((u) => u.id === brId && u.isBranch);
      if (!br) continue;
      store.scorecardObjectives.unshift({
        id: `BSC-OBJ-BULK-${Date.now()}-${created}`,
        periodId: store.periods[0].id,
        orgUnitId: br.id,
        orgUnitNameEn: br.nameEn,
        perspective: 'InternalProcess',
        code: `${br.code}-${tpl.code}`,
        titleEn: `${tpl.nameEn} (${br.nameEn})`,
        titleAm: tpl.nameAm,
        weightPercent: 20,
        parentObjectiveId: null,
        ownerNameEn: br.headEmployeeName || 'Branch Director',
        kpiCode: tpl.code,
        kpiNameEn: tpl.nameEn,
        kpiNameAm: tpl.nameAm,
        measurementType: tpl.measurementType,
        polarity: tpl.polarity,
        unit: tpl.defaultUnit,
        q1Target: Number(q1Target || tpl.defaultTarget),
        q1Actual: 0,
        q2Target: Number(q2Target || tpl.defaultTarget),
        q2Actual: 0,
        q3Target: Number(q3Target || tpl.defaultTarget),
        q3Actual: 0,
        q4Target: Number(q4Target || tpl.defaultTarget),
        q4Actual: 0,
        scorePercent: 0,
        status: 'Aligned',
      });
      created += 1;
    }
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'BulkBranchTargets',
      recordId: tpl.code,
      previousValues: null,
      updatedValues: { branchCount: created, q1Target, q2Target, q3Target, q4Target },
      summary: `Rolled out KPI template ${tpl.code} targets across ${created} branch(es)`,
    });
    res.status(201).json({ createdCount: created });
  });

  // =========================================================================
  // Performance Appraisals (Appraisals)
  // =========================================================================
  router.get('/api/performance/appraisals', bscAccessGuard(store, 'Appraisals', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const scopedItems = store.appraisals.filter((a) =>
      isEmployeeInScope(store, ctx, a.employeeId, a.orgUnitId)
    );
    const scopedEmps = store.employees
      .filter((e) => isEmployeeInScope(store, ctx, e.id, e.orgUnitId))
      .slice(0, 40);
    res.json({
      items: scopedItems,
      employees: scopedEmps,
      periods: store.periods,
    });
  });

  router.post('/api/performance/appraisals/evaluate', bscAccessGuard(store, 'Appraisals', 'Create'), (req, res) => {
    const { employeeId, kpiScorePercent, competencyScorePercent, supervisorRemarks } = req.body as {
      employeeId?: string;
      kpiScorePercent?: number;
      competencyScorePercent?: number;
      supervisorRemarks?: string;
    };
    const emp = store.employees.find((e) => e.id === employeeId);
    if (!emp || kpiScorePercent === undefined || competencyScorePercent === undefined) {
      res.status(400).json({ error: 'Employee, KPI score, and competency score are required.' });
      return;
    }
    const kpi = Math.min(100, Math.max(0, Number(kpiScorePercent)));
    const comp = Math.min(100, Math.max(0, Number(competencyScorePercent)));
    const finalScore = Number((kpi * 0.7 + comp * 0.3).toFixed(1));
    const ratingBand: EmployeeAppraisal['ratingBand'] = finalScore >= 90 ? 'Top20' : finalScore >= 75 ? 'Core70' : 'Bottom10';
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const record: EmployeeAppraisal = {
      id: `APR-2019-${Date.now()}`,
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      employeeNameEn: emp.fullNameEn,
      employeeNameAm: emp.fullNameAm,
      orgUnitId: emp.orgUnitId,
      orgUnitNameEn: emp.orgUnitNameEn,
      periodId: store.periods[0].id,
      periodCode: store.periods[0].code,
      kpiScorePercent: kpi,
      competencyScorePercent: comp,
      finalScorePercent: finalScore,
      ratingBand,
      supervisorRemarks: supervisorRemarks?.trim() || 'Completed period KPI and competency appraisal.',
      evaluatorName: ctx.user.fullNameEn,
      status: 'Evaluated',
      evaluatedAtGc: new Date().toISOString(),
    };
    store.appraisals.unshift(record);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'EmployeeAppraisal',
      recordId: emp.employeeCode,
      orgUnitId: emp.orgUnitId,
      orgUnitName: emp.orgUnitNameEn,
      previousValues: null,
      updatedValues: { finalScorePercent: finalScore, ratingBand },
      summary: `Evaluated appraisal for ${emp.employeeCode} (${finalScore}% · ${ratingBand})`,
    });
    res.status(201).json(record);
  });

  router.post('/api/performance/appraisals/:id/second-line', bscAccessGuard(store, 'Appraisals', 'Approve'), (req, res) => {
    const item = store.appraisals.find((a) => a.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Appraisal not found' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    item.status = 'SecondLineApproved';
    item.secondLineApproverName = ctx.user.fullNameEn;
    recordAuditEntry(store, req, {
      actionType: 'Approve',
      entityType: 'EmployeeAppraisal',
      recordId: item.employeeCode,
      orgUnitId: item.orgUnitId,
      orgUnitName: item.orgUnitNameEn,
      previousValues: { status: 'Evaluated' },
      updatedValues: { status: 'SecondLineApproved' },
      summary: `Second-line approved appraisal ${item.id} for ${item.employeeCode}`,
    });
    res.json(item);
  });

  router.post('/api/performance/appraisals/:id/revert', bscAccessGuard(store, 'Appraisals', 'Reject'), (req, res) => {
    const item = store.appraisals.find((a) => a.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Appraisal not found' });
      return;
    }
    item.status = 'RevertedByHr';
    recordAuditEntry(store, req, {
      actionType: 'Reject',
      entityType: 'EmployeeAppraisal',
      recordId: item.employeeCode,
      orgUnitId: item.orgUnitId,
      orgUnitName: item.orgUnitNameEn,
      previousValues: null,
      updatedValues: { status: 'RevertedByHr' },
      summary: `HR reverted appraisal ${item.id} for ${item.employeeCode}`,
    });
    res.json(item);
  });

  // =========================================================================
  // PIP Governance — 4-Working-Day SLA (Pip)
  // =========================================================================
  router.get('/api/performance/pip', bscAccessGuard(store, 'Pip', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    res.json({
      items: store.pipPlans.filter((p) => isEmployeeInScope(store, ctx, p.employeeId, p.orgUnitId)),
      employees: store.employees.filter((e) => isEmployeeInScope(store, ctx, e.id, e.orgUnitId)).slice(0, 40),
    });
  });

  router.post('/api/performance/pip', bscAccessGuard(store, 'Pip', 'Create'), (req, res) => {
    const { employeeId, deficiencySummary, coachingObjective } = req.body as {
      employeeId?: string;
      deficiencySummary?: string;
      coachingObjective?: string;
    };
    const emp = store.employees.find((e) => e.id === employeeId);
    if (!emp || !deficiencySummary?.trim() || !coachingObjective?.trim()) {
      res.status(400).json({ error: 'Employee, deficiency summary, and 90-day coaching objective are required.' });
      return;
    }
    const createdAtGc = new Date().toISOString();
    const slaDeadlineGc = addWorkingDays(createdAtGc, 4);
    const plan: PipPlan = {
      id: `PIP-2019-${Date.now().toString().slice(-4)}`,
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      employeeNameEn: emp.fullNameEn,
      orgUnitId: emp.orgUnitId,
      orgUnitNameEn: emp.orgUnitNameEn,
      supervisorNameEn: emp.supervisorNameEn || 'Unit Supervisor',
      periodLabel: 'FY 2019 EC · H1',
      deficiencySummary: deficiencySummary.trim(),
      coachingObjective: coachingObjective.trim(),
      slaDeadlineGc,
      status: 'PendingAcknowledgement',
      createdAtGc,
    };
    store.pipPlans.unshift(plan);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'PipPlan',
      recordId: plan.id,
      orgUnitId: emp.orgUnitId,
      orgUnitName: emp.orgUnitNameEn,
      previousValues: null,
      updatedValues: { slaDeadlineGc },
      summary: `Initiated 4-day SLA PIP ${plan.id} for ${emp.employeeCode}`,
    });
    res.status(201).json(plan);
  });

  router.post('/api/performance/pip/:id/acknowledge', bscAccessGuard(store, 'Pip', 'Update'), (req, res) => {
    const plan = store.pipPlans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'PIP record not found' });
      return;
    }
    plan.status = 'Acknowledged';
    plan.acknowledgedAtGc = new Date().toISOString();
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'PipPlan',
      recordId: plan.id,
      orgUnitId: plan.orgUnitId,
      orgUnitName: plan.orgUnitNameEn,
      previousValues: { status: 'PendingAcknowledgement' },
      updatedValues: { status: 'Acknowledged', acknowledgedAtGc: plan.acknowledgedAtGc },
      summary: `Employee acknowledged PIP ${plan.id}`,
    });
    res.json(plan);
  });

  // =========================================================================
  // 360° Confidential Feedback (Feedback360)
  // =========================================================================
  router.get('/api/performance/feedback360', bscAccessGuard(store, 'Feedback360', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const scopedCycles = store.feedback360Cycles.filter((c) => {
      const emp = store.employees.find((e) => e.id === c.subjectEmployeeId);
      return isEmployeeInScope(store, ctx, c.subjectEmployeeId, emp?.orgUnitId);
    });
    const cycleIds = new Set(scopedCycles.map((c) => c.id));
    res.json({
      cycles: scopedCycles,
      responses: store.feedback360Responses.filter((r) => cycleIds.has(r.cycleId)),
      employees: store.employees.filter((e) => isEmployeeInScope(store, ctx, e.id, e.orgUnitId)).slice(0, 40),
    });
  });

  router.post('/api/performance/feedback360/cycles', bscAccessGuard(store, 'Feedback360', 'Create'), (req, res) => {
    const { titleEn, subjectEmployeeId, dueDateGc } = req.body as {
      titleEn?: string;
      subjectEmployeeId?: string;
      dueDateGc?: string;
    };
    const emp = store.employees.find((e) => e.id === subjectEmployeeId);
    if (!titleEn?.trim() || !emp) {
      res.status(400).json({ error: 'Cycle title and subject employee are required.' });
      return;
    }
    const cycle: Feedback360Cycle = {
      id: `F360-${Date.now()}`,
      titleEn: titleEn.trim(),
      periodCode: 'FY-2019-EC',
      subjectEmployeeId: emp.id,
      subjectEmployeeNameEn: emp.fullNameEn,
      orgUnitNameEn: emp.orgUnitNameEn,
      dueDateGc: dueDateGc || '2026-12-30',
      status: 'Active',
      responsesCount: 0,
      avgRating: 0,
    };
    store.feedback360Cycles.unshift(cycle);
    res.status(201).json(cycle);
  });

  router.post('/api/performance/feedback360/cycles/:id/respond', bscAccessGuard(store, 'Feedback360', 'Update'), (req, res) => {
    const cycle = store.feedback360Cycles.find((c) => c.id === req.params.id);
    if (!cycle) {
      res.status(404).json({ error: '360 cycle not found' });
      return;
    }
    const body = req.body as Partial<Feedback360Response>;
    const resp: Feedback360Response = {
      id: `F360R-${Date.now()}`,
      cycleId: cycle.id,
      raterRole: body.raterRole || 'Peer',
      leadershipScore: Number(body.leadershipScore || 4),
      collaborationScore: Number(body.collaborationScore || 4),
      executionScore: Number(body.executionScore || 4),
      strengthsComment: body.strengthsComment?.trim() || 'Strong team execution.',
      improvementComment: body.improvementComment?.trim() || 'Continue cross-branch sharing.',
      submittedAtGc: new Date().toISOString(),
    };
    store.feedback360Responses.unshift(resp);
    const cycleResps = store.feedback360Responses.filter((r) => r.cycleId === cycle.id);
    cycle.responsesCount = cycleResps.length;
    cycle.avgRating = Number(
      (
        cycleResps.reduce((s, r) => s + (r.leadershipScore + r.collaborationScore + r.executionScore) / 3, 0) /
        Math.max(1, cycleResps.length)
      ).toFixed(2)
    );
    res.status(201).json(resp);
  });

  // =========================================================================
  // Continuous Review, EPDMS, IDPs, Competencies & Calibration (ContinuousReview)
  // =========================================================================
  router.get('/api/performance/continuous', bscAccessGuard(store, 'ContinuousReview', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const inEmpScope = (empId: string) => {
      const emp = store.employees.find((e) => e.id === empId);
      return isEmployeeInScope(store, ctx, empId, emp?.orgUnitId);
    };
    res.json({
      epdmsCheckIns: store.epdmsCheckIns.filter((e) => inEmpScope(e.employeeId)),
      oneOnOnes: store.oneOnOneCheckIns.filter((o) => inEmpScope(o.employeeId)),
      idps: store.idps.filter((i) => inEmpScope(i.employeeId)),
      competencies: store.competencies,
      recognitions: store.peerRecognitions,
      calibrations: isTeamAuthorized(ctx) ? store.calibrationSessions : [],
      employees: store.employees.filter((e) => isEmployeeInScope(store, ctx, e.id, e.orgUnitId)).slice(0, 40),
    });
  });

  router.post('/api/performance/continuous/epdms', bscAccessGuard(store, 'ContinuousReview', 'Create'), (req, res) => {
    const { employeeId, monthLabel, keyDeliverablesEn, coachingFeedbackEn, progressPercent } = req.body as {
      employeeId?: string;
      monthLabel?: string;
      keyDeliverablesEn?: string;
      coachingFeedbackEn?: string;
      progressPercent?: number;
    };
    const emp = store.employees.find((e) => e.id === employeeId) || store.employees[5];
    if (!keyDeliverablesEn?.trim()) {
      res.status(400).json({ error: 'Monthly key deliverables are required.' });
      return;
    }
    const item: EpdmsMonthlyCheckIn = {
      id: `EPDMS-${Date.now()}`,
      employeeId: emp.id,
      employeeNameEn: emp.fullNameEn,
      orgUnitNameEn: emp.orgUnitNameEn,
      monthLabel: monthLabel?.trim() || 'Tahsas 2019 EC',
      keyDeliverablesEn: keyDeliverablesEn.trim(),
      coachingFeedbackEn: coachingFeedbackEn?.trim() || 'On track for quarterly milestone.',
      progressPercent: Math.min(100, Math.max(0, Number(progressPercent || 85))),
      signedByEmployee: false,
      signedBySupervisor: false,
      recordedAtGc: new Date().toISOString(),
    };
    store.epdmsCheckIns.unshift(item);
    res.status(201).json(item);
  });

  router.post('/api/performance/continuous/epdms/:id/sign', bscAccessGuard(store, 'ContinuousReview', 'Update'), (req, res) => {
    const item = store.epdmsCheckIns.find((e) => e.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'EPDMS check-in not found' });
      return;
    }
    const { role } = req.body as { role?: 'Employee' | 'Supervisor' };
    if (role === 'Supervisor') item.signedBySupervisor = true;
    else item.signedByEmployee = true;
    res.json(item);
  });

  router.post('/api/performance/continuous/idps', bscAccessGuard(store, 'ContinuousReview', 'Create'), (req, res) => {
    const { employeeId, competencyTargetEn, actionPlanEn, targetDateGc } = req.body as {
      employeeId?: string;
      competencyTargetEn?: string;
      actionPlanEn?: string;
      targetDateGc?: string;
    };
    const emp = store.employees.find((e) => e.id === employeeId) || store.employees[5];
    if (!competencyTargetEn?.trim() || !actionPlanEn?.trim()) {
      res.status(400).json({ error: 'Competency target and action plan are required.' });
      return;
    }
    const idp: IndividualDevelopmentPlan = {
      id: `IDP-${Date.now()}`,
      employeeId: emp.id,
      employeeNameEn: emp.fullNameEn,
      competencyTargetEn: competencyTargetEn.trim(),
      actionPlanEn: actionPlanEn.trim(),
      targetDateGc: targetDateGc || '2027-05-30',
      progressPercent: 10,
      status: 'Active',
    };
    store.idps.unshift(idp);
    res.status(201).json(idp);
  });

  router.post('/api/performance/continuous/recognition', bscAccessGuard(store, 'ContinuousReview', 'Create'), (req, res) => {
    const { recipientEmployeeId, badgeValue, messageEn } = req.body as {
      recipientEmployeeId?: string;
      badgeValue?: string;
      messageEn?: string;
    };
    const emp = store.employees.find((e) => e.id === recipientEmployeeId) || store.employees[6];
    if (!badgeValue?.trim() || !messageEn?.trim()) {
      res.status(400).json({ error: 'Badge and recognition message are required.' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const rec: PeerRecognition = {
      id: `REC-${Date.now()}`,
      recipientEmployeeId: emp.id,
      recipientNameEn: emp.fullNameEn,
      senderNameEn: ctx.user.fullNameEn,
      badgeValue: badgeValue.trim(),
      messageEn: messageEn.trim(),
      givenAtGc: new Date().toISOString(),
    };
    store.peerRecognitions.unshift(rec);
    res.status(201).json(rec);
  });

  // =========================================================================
  // Analytics, 20-70-10 Calibration, Reports & Deterministic AI Insights
  // =========================================================================
  router.get('/api/analytics/workspace', bscAccessGuard(store, 'AnalyticsInsights', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const scopedAppraisals = store.appraisals.filter((a) =>
      isEmployeeInScope(store, ctx, a.employeeId, a.orgUnitId)
    );
    const totalAppraisals = Math.max(1, scopedAppraisals.length);
    const topCount = scopedAppraisals.filter((a) => a.ratingBand === 'Top20').length;
    const coreCount = scopedAppraisals.filter((a) => a.ratingBand === 'Core70').length;
    const bottomCount = scopedAppraisals.filter((a) => a.ratingBand === 'Bottom10').length;

    const calibrationBuckets = [
      { band: 'Top 20% (Exceeds)', targetPercent: 20, actualPercent: Number(((topCount / totalAppraisals) * 100).toFixed(1)), count: topCount },
      { band: 'Core 70% (Meets)', targetPercent: 70, actualPercent: Number(((coreCount / totalAppraisals) * 100).toFixed(1)), count: coreCount },
      { band: 'Bottom 10% (Needs PIP)', targetPercent: 10, actualPercent: Number(((bottomCount / totalAppraisals) * 100).toFixed(1)), count: bottomCount },
    ];

    const scopedObjectives = store.scorecardObjectives.filter((o) => isRecordUnitInScope(ctx, o.orgUnitId));
    const scores = scopedObjectives.filter((o) => o.scorePercent > 0).map((o) => o.scorePercent);
    const mean = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 88;
    const std = Math.max(1, Math.sqrt(scores.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / Math.max(1, scores.length)));

    const anomalies = scopedObjectives
      .filter((o) => o.scorePercent > 0)
      .map((o) => {
        const zScore = Number(((o.scorePercent - mean) / std).toFixed(2));
        const flagged = Math.abs(zScore) >= 1.4 || o.scorePercent < 75;
        return {
          objectiveCode: o.code,
          kpiCode: o.kpiCode,
          orgUnitNameEn: o.orgUnitNameEn,
          scorePercent: o.scorePercent,
          zScore,
          riskLevel: o.scorePercent < 75 ? 'Critical' : Math.abs(zScore) >= 1.4 ? 'Outlier' : 'Normal',
          flagged,
        };
      })
      .filter((a) => a.flagged);

    const forecasts = scopedObjectives.slice(0, 6).map((o) => {
      const q1 = o.q1Target > 0 ? (o.q1Actual / o.q1Target) * 100 : 88;
      const q2 = o.q2Target > 0 ? (o.q2Actual / o.q2Target) * 100 : q1 + 1.5;
      const slope = q2 - q1;
      const predictedNextQ = Number(Math.min(115, Math.max(55, q2 + slope * 0.65)).toFixed(1));
      return {
        kpiCode: o.kpiCode,
        kpiNameEn: o.kpiNameEn,
        orgUnitNameEn: o.orgUnitNameEn,
        currentScore: Number(q2.toFixed(1)),
        predictedNextQuarter: predictedNextQ,
        trendDirection: slope >= 0 ? 'Upward' : 'Declining',
      };
    });

    res.json({
      calibrationBuckets,
      reportTemplates: store.savedReportTemplates,
      anomalies,
      forecasts,
      enterpriseMeanScore: Number(mean.toFixed(1)),
    });
  });

  router.post('/api/analytics/reports/templates', bscAccessGuard(store, 'AnalyticsInsights', 'Export'), (req, res) => {
    const { nameEn, reportType, scheduleFrequency } = req.body as Partial<SavedReportTemplate>;
    if (!nameEn?.trim()) {
      res.status(400).json({ error: 'Report template name is required.' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const tpl: SavedReportTemplate = {
      id: `RPT-${Date.now()}`,
      nameEn: nameEn.trim(),
      reportType: reportType || 'EnterpriseScorecard',
      scopeLabel: 'Enterprise-Wide',
      scheduleFrequency: scheduleFrequency || 'Monthly',
      lastRunAtGc: new Date().toISOString(),
      createdBy: ctx.user.username,
    };
    store.savedReportTemplates.unshift(tpl);
    res.status(201).json(tpl);
  });

  // =========================================================================
  // Approval Inbox & Evidence Document Control (ApprovalHub)
  // =========================================================================
  router.get('/api/governance/approval-hub', bscAccessGuard(store, 'ApprovalHub', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const emp = store.employees.find((e) => e.id === ctx.user.employeeId);
    const unitNamesInScope = new Set(
      store.orgUnits.filter((u) => isRecordUnitInScope(ctx, u.id)).map((u) => u.nameEn)
    );
    const scopedTasks = store.approvalTasks.filter((t) => {
      if (ctx.scopeLevel === 'OrganizationWide') return true;
      if (ctx.scopeLevel === 'Self') return t.requestedBy === ctx.user.fullNameEn;
      return unitNamesInScope.has(t.orgUnitNameEn) || t.requestedBy === ctx.user.fullNameEn;
    });
    const scopedDocuments = store.evidenceDocuments.filter((d) => {
      if (ctx.scopeLevel === 'OrganizationWide') return true;
      if (ctx.scopeLevel === 'Self') return d.uploadedBy === ctx.user.fullNameEn || (emp ? d.orgUnitNameEn === emp.branchNameEn : false);
      return unitNamesInScope.has(d.orgUnitNameEn) || d.uploadedBy === ctx.user.fullNameEn;
    });
    const sodConflicts = ctx.scopeLevel === 'OrganizationWide' || ctx.user.roles.includes('ComplianceAuditor')
      ? store.users
          .filter((u) => u.roles.includes('BranchDirector') && u.roles.includes('ComplianceAuditor'))
          .map((u) => ({ username: u.username, reason: 'Simultaneous operational & audit privilege' }))
      : [];

    res.json({
      tasks: scopedTasks,
      documents: scopedDocuments,
      accessReviews: ctx.scopeLevel === 'OrganizationWide' || ctx.user.roles.includes('ComplianceAuditor') ? store.accessReviews : [],
      sodConflicts,
    });
  });

  router.post('/api/governance/approvals/:id/act', (req, res) => {
    const { decision, remarks } = req.body as { decision?: 'Approved' | 'Rejected' | 'Cancelled'; remarks?: string };
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const perm: PermissionAction = decision === 'Rejected' ? 'Reject' : 'Approve';
    if (!ctx.permissions.ApprovalHub?.includes(perm)) {
      res.status(403).json({ error: `BscAccessGuard denied ${perm} on ApprovalHub` });
      return;
    }
    const task = store.approvalTasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Approval task not found' });
      return;
    }
    task.status = decision || 'Approved';
    task.remarks = remarks?.trim() || `${task.status} by ${ctx.user.username}`;
    recordAuditEntry(store, req, {
      actionType: decision === 'Rejected' ? 'Reject' : 'Approve',
      entityType: 'ApprovalTask',
      recordId: task.referenceCode,
      previousValues: { status: 'Pending' },
      updatedValues: { status: task.status, remarks: task.remarks },
      summary: `${task.status} ${task.entityType} task ${task.referenceCode}`,
    });
    res.json(task);
  });

  router.post('/api/governance/documents', bscAccessGuard(store, 'ApprovalHub', 'Create'), (req, res) => {
    const { titleEn, kpiCode, retentionYears } = req.body as {
      titleEn?: string;
      kpiCode?: string;
      retentionYears?: number;
    };
    if (!titleEn?.trim() || !kpiCode?.trim()) {
      res.status(400).json({ error: 'Document title and KPI code are required.' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const doc: EvidenceDocument = {
      id: `DOC-${Date.now()}`,
      documentCode: `EVD-2019-${String(store.evidenceDocuments.length + 1).padStart(3, '0')}`,
      titleEn: titleEn.trim(),
      kpiCode: kpiCode.trim().toUpperCase(),
      orgUnitNameEn: ctx.user.branchNameEn || 'HQ',
      versionNumber: 1,
      uploadedBy: ctx.user.fullNameEn,
      uploadedAtGc: new Date().toISOString(),
      checkedOutBy: null,
      legalHold: false,
      retentionYears: Number(retentionYears || 7),
      status: 'Active',
    };
    store.evidenceDocuments.unshift(doc);
    res.status(201).json(doc);
  });

  router.post('/api/governance/documents/:id/action', bscAccessGuard(store, 'ApprovalHub', 'Update'), (req, res) => {
    const doc = store.evidenceDocuments.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'Evidence document not found' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const { action } = req.body as { action?: 'CheckOut' | 'CheckIn' | 'NewVersion' | 'LegalHold' };
    if (action === 'CheckOut') {
      doc.checkedOutBy = ctx.user.username;
      doc.status = 'CheckedOut';
    } else if (action === 'CheckIn') {
      doc.checkedOutBy = null;
      doc.status = doc.legalHold ? 'LegalHold' : 'Active';
    } else if (action === 'NewVersion') {
      doc.versionNumber += 1;
      doc.uploadedAtGc = new Date().toISOString();
    } else if (action === 'LegalHold') {
      doc.legalHold = !doc.legalHold;
      doc.status = doc.legalHold ? 'LegalHold' : 'Active';
    }
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'EvidenceDocument',
      recordId: doc.documentCode,
      previousValues: null,
      updatedValues: { action, versionNumber: doc.versionNumber, status: doc.status },
      summary: `Applied ${action} to evidence document ${doc.documentCode}`,
    });
    res.json(doc);
  });

  // =========================================================================
  // Engagement, Discussion Threads & Notification Templates (EngagementHub)
  // =========================================================================
  router.get('/api/engagement/workspace', bscAccessGuard(store, 'EngagementHub', 'Read'), (_req, res) => {
    res.json({
      threads: store.discussionThreads,
      preferences: store.notificationPreferences,
      templates: store.notificationTemplates,
    });
  });

  router.post('/api/engagement/threads', bscAccessGuard(store, 'EngagementHub', 'Create'), (req, res) => {
    const { subjectType, subjectCode, subjectTitleEn, initialComment } = req.body as {
      subjectType?: DiscussionThread['subjectType'];
      subjectCode?: string;
      subjectTitleEn?: string;
      initialComment?: string;
    };
    if (!subjectCode?.trim() || !subjectTitleEn?.trim() || !initialComment?.trim()) {
      res.status(400).json({ error: 'Subject code, title, and initial comment are required.' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const thr: DiscussionThread = {
      id: `THR-${Date.now()}`,
      subjectType: subjectType || 'Objective',
      subjectCode: subjectCode.trim().toUpperCase(),
      subjectTitleEn: subjectTitleEn.trim(),
      locked: false,
      comments: [
        {
          id: `CMT-${Date.now()}`,
          authorName: ctx.user.fullNameEn,
          authorRole: ctx.user.roles[0] || 'Staff',
          body: initialComment.trim(),
          timestampGc: new Date().toISOString(),
        },
      ],
    };
    store.discussionThreads.unshift(thr);
    res.status(201).json(thr);
  });

  router.post('/api/engagement/threads/:id/comment', bscAccessGuard(store, 'EngagementHub', 'Update'), (req, res) => {
    const thr = store.discussionThreads.find((t) => t.id === req.params.id);
    if (!thr) {
      res.status(404).json({ error: 'Thread not found' });
      return;
    }
    if (thr.locked) {
      res.status(400).json({ error: 'Thread is locked by governance admin.' });
      return;
    }
    const { body } = req.body as { body?: string };
    if (!body?.trim()) {
      res.status(400).json({ error: 'Comment text is required.' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    thr.comments.push({
      id: `CMT-${Date.now()}`,
      authorName: ctx.user.fullNameEn,
      authorRole: ctx.user.roles[0] || 'Staff',
      body: body.trim(),
      timestampGc: new Date().toISOString(),
    });
    res.json(thr);
  });

  router.put('/api/engagement/preferences', bscAccessGuard(store, 'EngagementHub', 'Update'), (req, res) => {
    const { eventKey, inAppEnabled, emailEnabled, digestMode } = req.body as Partial<NotificationPreference>;
    const pref = store.notificationPreferences.find((p) => p.eventKey === eventKey);
    if (!pref) {
      res.status(404).json({ error: 'Preference event not found' });
      return;
    }
    if (inAppEnabled !== undefined) pref.inAppEnabled = inAppEnabled;
    if (emailEnabled !== undefined) pref.emailEnabled = emailEnabled;
    if (digestMode) pref.digestMode = digestMode;
    res.json(pref);
  });

  // =========================================================================
  // Platform Operations & Multi-Tenancy (PlatformOps)
  // =========================================================================
  router.get('/api/platform/workspace', bscAccessGuard(store, 'PlatformOps', 'Read'), (_req, res) => {
    res.json({
      flags: store.featureFlags,
      apiClients: store.apiClients,
      outbox: store.outboxMessages,
      tenants: store.tenants,
    });
  });

  router.post('/api/platform/flags/:key/toggle', bscAccessGuard(store, 'PlatformOps', 'ManageSettings'), (req, res) => {
    const flag = store.featureFlags.find((f) => f.key === req.params.key);
    if (!flag) {
      res.status(404).json({ error: 'Feature flag not found' });
      return;
    }
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    flag.enabled = !flag.enabled;
    flag.updatedBy = ctx.user.username;
    flag.updatedAtGc = new Date().toISOString();
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'FeatureFlag',
      recordId: flag.key,
      previousValues: { enabled: !flag.enabled },
      updatedValues: { enabled: flag.enabled },
      summary: `Toggled feature flag ${flag.key} -> ${flag.enabled}`,
    });
    res.json(flag);
  });

  router.post('/api/platform/api-clients', bscAccessGuard(store, 'PlatformOps', 'Create'), (req, res) => {
    const { clientName, scopes } = req.body as { clientName?: string; scopes?: string[] };
    if (!clientName?.trim()) {
      res.status(400).json({ error: 'API client name is required.' });
      return;
    }
    const secret = `epss_${crypto.randomBytes(12).toString('hex')}`;
    const item: ApiClientItem = {
      id: `API-${Date.now()}`,
      clientName: clientName.trim(),
      clientKeyPrefix: secret.slice(0, 18),
      scopes: Array.isArray(scopes) && scopes.length > 0 ? scopes : ['org:read', 'kpi:read'],
      active: true,
      createdAtGc: new Date().toISOString(),
    };
    store.apiClients.unshift(item);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'ApiClient',
      recordId: item.clientKeyPrefix,
      previousValues: null,
      updatedValues: { clientName: item.clientName, scopes: item.scopes },
      summary: `Issued API client credentials for ${item.clientName}`,
    });
    res.status(201).json({ client: item, generatedSecretOnce: secret });
  });

  router.post('/api/platform/outbox/sweep', bscAccessGuard(store, 'PlatformOps', 'Update'), (req, res) => {
    let processed = 0;
    for (const msg of store.outboxMessages) {
      if (msg.status !== 'Processed') {
        msg.status = 'Processed';
        msg.attempts += 1;
        processed += 1;
      }
    }
    realtimeHub.runBackgroundJob({
      jobType: 'PermissionsCacheRefresh',
      titleEn: 'Transactional Outbox & HRIS Sync Sweep',
      titleAm: 'የውጭ መልእክት እና HRIS ማመሳሰል',
      completeMessageEn: `Dispatched ${processed} pending outbox integration event(s).`,
      completeMessageAm: `${processed} በመጠባበቅ ላይ ያሉ መልእክቶች ተልከዋል።`,
    });
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'TransactionalOutbox',
      recordId: 'OUTBOX-SWEEP',
      previousValues: null,
      updatedValues: { processed },
      summary: `Executed transactional outbox sweep (${processed} processed)`,
    });
    res.json({ processed, outbox: store.outboxMessages });
  });

  router.post('/api/platform/tenants', bscAccessGuard(store, 'PlatformOps', 'Create'), (req, res) => {
    const { code, nameEn, hostDomain } = req.body as Partial<TenantItem>;
    if (!code?.trim() || !nameEn?.trim() || !hostDomain?.trim()) {
      res.status(400).json({ error: 'Tenant code, name, and host domain are required.' });
      return;
    }
    const tenant: TenantItem = {
      id: `TEN-${Date.now()}`,
      code: code.trim().toUpperCase(),
      nameEn: nameEn.trim(),
      nameAm: ((req.body?.nameAm as string) || nameEn).trim(),
      hostDomain: hostDomain.trim().toLowerCase(),
      activeUsers: 1,
      status: 'Active',
      createdAtGc: new Date().toISOString(),
    };
    store.tenants.unshift(tenant);
    res.status(201).json(tenant);
  });

  // =========================================================================
  // Workspace Deliverables, Action Items, Team Summary, Timeline & Compliance
  // =========================================================================
  router.get('/api/workspace/deliverables', bscAccessGuard(store, 'BalancedScorecard', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const scope = String(req.query.scope || 'personal').trim();
    if (scope === 'team' && !isTeamAuthorized(ctx)) {
      res.status(403).json({ error: 'Forbidden: Team deliverables view requires Team Leader or managerial authorization.' });
      return;
    }
    const items = store.deliverables.filter((d) => {
      if (scope === 'personal' && ctx.scopeLevel !== 'OrganizationWide') {
        return d.ownerEmployeeId === ctx.user.employeeId || isRecordUnitInScope(ctx, d.orgUnitId);
      }
      return isEmployeeInScope(store, ctx, d.ownerEmployeeId, d.orgUnitId);
    });
    res.json({ items, objectives: store.scorecardObjectives.filter((o) => isRecordUnitInScope(ctx, o.orgUnitId)) });
  });

  router.post('/api/workspace/deliverables', bscAccessGuard(store, 'BalancedScorecard', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const emp = store.employees.find((e) => e.id === ctx.user.employeeId) || store.employees[0];
    const body = (req.body || {}) as Partial<DeliverableItem>;
    if (!body.titleEn?.trim() || !body.dueDateGc) {
      res.status(400).json({ error: 'Deliverable title and due date are required.' });
      return;
    }
    const obj = body.objectiveId
      ? store.scorecardObjectives.find((o) => o.id === body.objectiveId)
      : store.scorecardObjectives.find((o) => isRecordUnitInScope(ctx, o.orgUnitId));
    const unit = store.orgUnits.find((u) => u.id === (body.orgUnitId || emp.orgUnitId)) || store.orgUnits[0];
    if (!isRecordUnitInScope(ctx, unit.id)) {
      res.status(403).json({ error: 'Forbidden: target organizational unit is outside your authorized scope.' });
      return;
    }
    const item: DeliverableItem = {
      id: `DELIV-${Date.now()}`,
      code: body.code?.trim() || `DLV-${String(store.deliverables.length + 101)}`,
      titleEn: body.titleEn.trim(),
      titleAm: body.titleAm?.trim() || body.titleEn.trim(),
      objectiveId: obj?.id || 'BSC-OBJ-01',
      objectiveCode: obj?.code || 'FIN-01',
      ownerEmployeeId: body.ownerEmployeeId || emp.id,
      ownerNameEn: body.ownerNameEn?.trim() || emp.fullNameEn,
      orgUnitId: unit.id,
      orgUnitNameEn: unit.nameEn,
      branchId: unit.isBranch ? unit.id : emp.branchId,
      quarter: body.quarter || 'Q2',
      dueDateGc: body.dueDateGc,
      progressPercent: Math.min(100, Math.max(0, Number(body.progressPercent || 0))),
      status: body.status || 'InProgress',
      evidenceRef: body.evidenceRef?.trim() || undefined,
      updatedAtGc: new Date().toISOString(),
    };
    store.deliverables.unshift(item);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'DeliverableItem',
      recordId: item.id,
      orgUnitId: item.orgUnitId,
      orgUnitName: item.orgUnitNameEn,
      previousValues: null,
      updatedValues: { titleEn: item.titleEn, status: item.status },
      summary: `Created deliverable "${item.titleEn}" (${item.objectiveCode})`,
    });
    res.status(201).json(item);
  });

  router.put('/api/workspace/deliverables/:id', bscAccessGuard(store, 'BalancedScorecard', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const item = store.deliverables.find((d) => d.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Deliverable not found.' });
      return;
    }
    if (!isEmployeeInScope(store, ctx, item.ownerEmployeeId, item.orgUnitId)) {
      res.status(403).json({ error: 'Forbidden: cannot modify deliverable outside authorized scope.' });
      return;
    }
    const body = (req.body || {}) as Partial<DeliverableItem>;
    const prevStatus = item.status;
    if (body.progressPercent !== undefined) item.progressPercent = Math.min(100, Math.max(0, Number(body.progressPercent)));
    if (body.status) item.status = body.status;
    if (body.evidenceRef !== undefined) item.evidenceRef = body.evidenceRef.trim() || undefined;
    item.updatedAtGc = new Date().toISOString();
    recordAuditEntry(store, req, {
      actionType: 'Update',
      entityType: 'DeliverableItem',
      recordId: item.id,
      orgUnitId: item.orgUnitId,
      orgUnitName: item.orgUnitNameEn,
      previousValues: { status: prevStatus },
      updatedValues: { status: item.status, progressPercent: item.progressPercent },
      summary: `Updated deliverable ${item.id} -> ${item.status} (${item.progressPercent}%)`,
    });
    res.json(item);
  });

  router.get('/api/workspace/action-items', bscAccessGuard(store, 'BalancedScorecard', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const scope = String(req.query.scope || 'personal').trim();
    if (scope === 'team' && !isTeamAuthorized(ctx)) {
      res.status(403).json({ error: 'Forbidden: Team action items view requires Team authorization.' });
      return;
    }
    const items = store.actionItems.filter((a) => isEmployeeInScope(store, ctx, a.ownerEmployeeId, a.orgUnitId));
    res.json({ items });
  });

  router.post('/api/workspace/action-items', bscAccessGuard(store, 'BalancedScorecard', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const emp = store.employees.find((e) => e.id === ctx.user.employeeId) || store.employees[0];
    const body = (req.body || {}) as Partial<ActionItemRecord>;
    if (!body.titleEn?.trim() || !body.dueDateGc) {
      res.status(400).json({ error: 'Action item title and due date are required.' });
      return;
    }
    const item: ActionItemRecord = {
      id: `ACT-${Date.now()}`,
      code: body.code?.trim() || `ACT-${String(store.actionItems.length + 101)}`,
      titleEn: body.titleEn.trim(),
      sourceType: body.sourceType || 'Objective',
      sourceRefCode: body.sourceRefCode?.trim() || 'BSC-OP-01',
      ownerEmployeeId: emp.id,
      ownerNameEn: emp.fullNameEn,
      orgUnitId: emp.orgUnitId,
      orgUnitNameEn: emp.orgUnitNameEn,
      branchId: emp.branchId,
      priority: body.priority || 'Medium',
      dueDateGc: body.dueDateGc,
      status: body.status || 'Open',
      updatedAtGc: new Date().toISOString(),
    };
    store.actionItems.unshift(item);
    recordAuditEntry(store, req, {
      actionType: 'Create',
      entityType: 'ActionItemRecord',
      recordId: item.id,
      orgUnitId: item.orgUnitId,
      previousValues: null,
      updatedValues: { titleEn: item.titleEn, priority: item.priority },
      summary: `Created action item "${item.titleEn}" (${item.priority})`,
    });
    res.status(201).json(item);
  });

  router.put('/api/workspace/action-items/:id', bscAccessGuard(store, 'BalancedScorecard', 'Read'), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const item = store.actionItems.find((a) => a.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Action item not found.' });
      return;
    }
    if (!isEmployeeInScope(store, ctx, item.ownerEmployeeId, item.orgUnitId)) {
      res.status(403).json({ error: 'Forbidden: cannot modify action item outside authorized scope.' });
      return;
    }
    const body = (req.body || {}) as Partial<ActionItemRecord>;
    if (body.status) item.status = body.status;
    if (body.priority) item.priority = body.priority;
    item.updatedAtGc = new Date().toISOString();
    res.json(item);
  });

  router.get('/api/workspace/team-summary', teamAccessGuard(store), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const teamEmployees = store.employees
      .filter((e) => isEmployeeInScope(store, ctx, e.id, e.orgUnitId))
      .slice(0, 60);

    const members: TeamWorkloadMember[] = teamEmployees.map((emp) => {
      const empDeliverables = store.deliverables.filter((d) => d.ownerEmployeeId === emp.id);
      const empActionItems = store.actionItems.filter((a) => a.ownerEmployeeId === emp.id);
      const assignedDeliverables = empDeliverables.length;
      const openActionItems = empActionItems.filter((a) => a.status !== 'Completed').length;
      const overdueCount =
        empDeliverables.filter((d) => d.status === 'Overdue').length +
        empActionItems.filter((a) => a.status === 'Overdue').length;
      const completedRatio =
        emp.assignedTasksCount > 0
          ? Number(((emp.completedTasksCount / emp.assignedTasksCount) * 100).toFixed(1))
          : 92;
      const load = Math.min(115, Math.round(completedRatio * 0.72 + assignedDeliverables * 12 + openActionItems * 8));
      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullNameEn: emp.fullNameEn,
        fullNameAm: emp.fullNameAm,
        jobTitleEn: emp.jobTitleEn,
        jobGrade: emp.jobGrade,
        orgUnitNameEn: emp.orgUnitNameEn,
        activeObjectivesCount: Math.max(1, store.scorecardObjectives.filter((o) => o.orgUnitId === emp.orgUnitId).length),
        deliverablesCount: assignedDeliverables,
        openActionItemsCount: openActionItems,
        overdueCount,
        tasksCompleted: emp.completedTasksCount,
        tasksAssigned: emp.assignedTasksCount,
        workloadUtilizationPercent: load,
        latestAppraisalScore: emp.latestAppraisalScore,
      };
    });

    res.json({
      members,
      summary: {
        teamSize: members.length,
        avgAppraisalScore:
          members.length > 0
            ? Number((members.reduce((s, m) => s + m.latestAppraisalScore, 0) / members.length).toFixed(1))
            : 0,
        avgWorkloadPercent:
          members.length > 0
            ? Number((members.reduce((s, m) => s + m.workloadUtilizationPercent, 0) / members.length).toFixed(1))
            : 0,
        overloadedCount: members.filter((m) => m.workloadUtilizationPercent >= 98).length,
      },
    });
  });

  router.get('/api/workspace/timeline', monitoringAccessGuard(store), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const events: TimelineEventItem[] = [];

    for (const deliv of store.deliverables) {
      if (isEmployeeInScope(store, ctx, deliv.ownerEmployeeId, deliv.orgUnitId)) {
        events.push({
          id: `TL-D-${deliv.id}`,
          dateGc: deliv.dueDateGc,
          category: 'Deliverable',
          titleEn: `${deliv.titleEn} (${deliv.progressPercent}%)`,
          titleAm: `${deliv.titleAm} (${deliv.progressPercent}%)`,
          subtitleEn: `Owner: ${deliv.ownerNameEn} · Objective ${deliv.objectiveCode}`,
          orgUnitNameEn: deliv.orgUnitNameEn,
          statusTone: deliv.status === 'Overdue' ? 'danger' : deliv.status === 'Approved' ? 'success' : 'info',
          targetNav: 'MyDeliverables',
        });
      }
    }

    for (const resItem of store.bscEmployeeResults) {
      if (ctx.scopeLevel === 'OrganizationWide' || isRecordUnitInScope(ctx, resItem.orgUnitId)) {
        events.push({
          id: `TL-R-${resItem.id}`,
          dateGc: (resItem.complaintResolutionDeadlineGc || resItem.responseDeadlineGc).slice(0, 10),
          category: 'Escalation',
          titleEn: `${resItem.employeeNameEn} — ${resItem.complaintStage} (${resItem.overallScore}%)`,
          titleAm: `${resItem.employeeNameAm} — ${resItem.complaintStage} (${resItem.overallScore}%)`,
          subtitleEn: `Supervisor: ${resItem.supervisorNameEn} · 2-Working-Day SLA`,
          orgUnitNameEn: resItem.orgUnitNameEn,
          statusTone: resItem.complaintStage === 'Escalated' ? 'danger' : resItem.complaintStage === 'WithSupervisor' ? 'warning' : 'success',
          targetNav: 'MyEscalations',
        });
      }
    }

    for (const pip of store.pipPlans) {
      if (isEmployeeInScope(store, ctx, pip.employeeId, pip.orgUnitId)) {
        events.push({
          id: `TL-P-${pip.id}`,
          dateGc: pip.slaDeadlineGc.slice(0, 10),
          category: 'Review',
          titleEn: `PIP 4-Day SLA: ${pip.employeeNameEn} (${pip.status})`,
          titleAm: `የPIP 4-ቀን ገደብ: ${pip.employeeNameEn} (${pip.status})`,
          subtitleEn: `Coach: ${pip.supervisorNameEn} · ${pip.coachingObjective}`,
          orgUnitNameEn: pip.orgUnitNameEn,
          statusTone: pip.status === 'PendingAcknowledgement' ? 'warning' : 'success',
          targetNav: 'TeamReviews',
        });
      }
    }

    for (const del of store.delegations) {
      if (ctx.scopeLevel === 'OrganizationWide' || isRecordUnitInScope(ctx, del.orgUnitId)) {
        events.push({
          id: `TL-DL-${del.id}`,
          dateGc: del.endDateGc,
          category: 'Deadline',
          titleEn: `Acting Delegation: ${del.delegatorNameEn} -> ${del.delegateeNameEn} (${del.status})`,
          titleAm: `የውክልና ሥልጣን: ${del.delegatorNameEn} -> ${del.delegateeNameEn}`,
          subtitleEn: `Delegator: ${del.delegatorNameEn} · Scope: ${del.orgUnitNameEn}`,
          orgUnitNameEn: del.orgUnitNameEn,
          statusTone: del.status === 'PendingApproval' ? 'warning' : del.status === 'Active' ? 'info' : 'success',
          targetNav: 'MyDelegations',
        });
      }
    }

    events.sort((a, b) => a.dateGc.localeCompare(b.dateGc));
    res.json({ events });
  });

  router.get('/api/workspace/compliance', monitoringAccessGuard(store), (req, res) => {
    const ctx = computeEffectiveAuthContext(store, req.header('x-active-user-id'));
    const unitName = ctx.user.scopedOrgUnitNames[0] || ctx.user.branchNameEn || 'Scoped Organizational Unit';
    const scopedObjs = store.scorecardObjectives.filter((o) => isRecordUnitInScope(ctx, o.orgUnitId));
    const scopedSubs = store.kpiTrackingSubmissions.filter((s) => isRecordUnitInScope(ctx, s.orgUnitId));
    const withEvidence = scopedSubs.filter((s) => Boolean(s.evidenceFileName)).length;
    const evidenceCoverage = scopedSubs.length > 0 ? Math.round((withEvidence / scopedSubs.length) * 100) : 100;

    const totalWeightSum = store.perspectiveWeights.reduce((s, p) => s + p.defaultWeightPercent, 0);
    const scopedPips = store.pipPlans.filter((p) => isEmployeeInScope(store, ctx, p.employeeId, p.orgUnitId));
    const overduePips = scopedPips.filter((p) => p.status === 'PendingAcknowledgement' && new Date(p.slaDeadlineGc).getTime() < Date.now()).length;

    const scopedResults = store.bscEmployeeResults.filter((r) => ctx.scopeLevel === 'OrganizationWide' || isRecordUnitInScope(ctx, r.orgUnitId));
    const escalatedBsc = scopedResults.filter((r) => r.complaintStage === 'Escalated').length;

    const scopedDelivs = store.deliverables.filter((d) => isEmployeeInScope(store, ctx, d.ownerEmployeeId, d.orgUnitId));
    const onTimeDelivs = scopedDelivs.filter((d) => d.status !== 'Overdue').length;
    const delivOnTimePct = scopedDelivs.length > 0 ? Math.round((onTimeDelivs / scopedDelivs.length) * 100) : 100;

    const dueSoon = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    const checks: ComplianceCheckItem[] = [
      {
        id: 'CMP-01',
        controlCode: 'BSC-WGT-100',
        domainEn: 'Strategy',
        requirementEn: '4-Perspective BSC Weight Integrity (20/30/35/15 = 100%)',
        orgUnitNameEn: unitName,
        compliancePercent: Math.abs(totalWeightSum - 100) < 0.01 ? 100 : 0,
        status: Math.abs(totalWeightSum - 100) < 0.01 ? 'Compliant' : 'NonCompliant',
        dueDateGc: dueSoon,
        remediationEn: `Configured enterprise perspective total is ${totalWeightSum}% across ${scopedObjs.length} scoped objectives.`,
        targetNav: 'MyWeightings',
      },
      {
        id: 'CMP-02',
        controlCode: 'KPI-EVD-80',
        domainEn: 'Evidence',
        requirementEn: 'KPI Quarterly Evidence Vault Coverage',
        orgUnitNameEn: unitName,
        compliancePercent: evidenceCoverage,
        status: evidenceCoverage >= 80 ? 'Compliant' : 'AttentionRequired',
        dueDateGc: dueSoon,
        remediationEn: `${withEvidence} of ${scopedSubs.length} KPI actual submissions include verified supporting artifacts.`,
        targetNav: 'MyEvidenceVault',
      },
      {
        id: 'CMP-03',
        controlCode: 'BSC-SLA-2D',
        domainEn: 'SLA Governance',
        requirementEn: '2-Working-Day BSC Result Complaint SLA',
        orgUnitNameEn: unitName,
        compliancePercent: escalatedBsc === 0 ? 100 : Math.max(60, 100 - escalatedBsc * 15),
        status: escalatedBsc === 0 ? 'Compliant' : 'AttentionRequired',
        dueDateGc: dueSoon,
        remediationEn: `${escalatedBsc} case(s) escalated beyond supervisor window across ${scopedResults.length} scoped result evaluations.`,
        targetNav: 'MyEscalations',
      },
      {
        id: 'CMP-04',
        controlCode: 'PIP-SLA-4D',
        domainEn: 'SLA Governance',
        requirementEn: '4-Working-Day PIP Acknowledgment SLA',
        orgUnitNameEn: unitName,
        compliancePercent: overduePips === 0 ? 100 : 65,
        status: overduePips === 0 ? 'Compliant' : 'NonCompliant',
        dueDateGc: dueSoon,
        remediationEn: `${overduePips} overdue PIP acknowledgment(s) across ${scopedPips.length} scoped coaching plans.`,
        targetNav: 'MyTimeline',
      },
      {
        id: 'CMP-05',
        controlCode: 'DLV-OTD-80',
        domainEn: 'Execution',
        requirementEn: 'Execution Deliverables On-Time Adherence',
        orgUnitNameEn: unitName,
        compliancePercent: delivOnTimePct,
        status: delivOnTimePct >= 80 ? 'Compliant' : 'AttentionRequired',
        dueDateGc: dueSoon,
        remediationEn: `${onTimeDelivs} of ${scopedDelivs.length} assigned deliverables are on schedule or completed.`,
        targetNav: 'MyDeliverables',
      },
    ];

    const overallScore = Math.round(checks.reduce((s, c) => s + c.compliancePercent, 0) / checks.length);
    res.json({ checks, overallScore });
  });

  return { router, store };
}
