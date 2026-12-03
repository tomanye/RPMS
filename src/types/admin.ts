export type Language = 'en' | 'am';
export type CalendarMode = 'EC' | 'EC_GC' | 'GC';

export type AdminModuleKey =
  | 'BalancedScorecard'
  | 'StrategyMaps'
  | 'Cascading'
  | 'KpiTracking'
  | 'InitiativesRisks'
  | 'PlanImport'
  | 'Appraisals'
  | 'ResultAcceptance'
  | 'ContinuousReview'
  | 'Pip'
  | 'Feedback360'
  | 'CandidatePromotion'
  | 'BscEligibility'
  | 'AnalyticsInsights'
  | 'OrgStructure'
  | 'MiniHrm'
  | 'Branch'
  | 'Department'
  | 'Team'
  | 'JobTitle'
  | 'ApprovalHub'
  | 'EngagementHub'
  | 'Governance'
  | 'Delegation'
  | 'Account'
  | 'PlatformOps'
  | 'Settings'
  | 'Audit';

export type WorkspaceNavKey =
  // Group 1 — Strategy & Planning
  | 'MyObjectives'
  | 'MyKpis'
  | 'MyInitiatives'
  | 'MyStrategyMap'
  | 'MyTargetsThresholds'
  | 'MyWeightings'
  | 'MyAlignment'
  // Group 2 — Execution & Workflow
  | 'MyDeliverables'
  | 'MyApprovals'
  | 'MyReviews'
  | 'MyDelegations'
  | 'MyActionItems'
  | 'MyEvidenceVault'
  // Group 3 — Collaboration & People (Team Users Only)
  | 'TeamObjectives'
  | 'TeamKpis'
  | 'TeamReviews'
  | 'TeamWorkload'
  | 'TeamRecognition'
  | 'TeamDevelopment'
  // Group 4 — Monitoring & Compliance (Team Users Only)
  | 'MyTimeline'
  | 'MyEscalations'
  | 'MyNotifications'
  | 'MyAuditTrail'
  | 'MyComplianceStatus'
  | 'MyRiskRegister'
  // Group 5 — Insights & Analytics (Permission-Gated)
  | 'MyDashboard'
  | 'MyPerformanceTrends'
  | 'MyBenchmarks'
  | 'MyReports'
  | 'MyForecasts';

export type AdminNavKey = 'Overview' | AdminModuleKey | WorkspaceNavKey;

export type PermissionAction =
  | 'Create'
  | 'Read'
  | 'Update'
  | 'Delete'
  | 'Approve'
  | 'Reject'
  | 'Export'
  | 'Print'
  | 'ManageSettings';

export type OrgScopeLevel =
  | 'Self'
  | 'Team'
  | 'Department'
  | 'Directorate'
  | 'Branch'
  | 'MultiBranch'
  | 'OrganizationWide';

export type OrgTierLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface OrgUnit {
  id: string;
  code: string;
  nameEn: string;
  nameAm: string;
  tier: OrgTierLevel;
  tierLabelEn: string;
  tierLabelAm: string;
  parentId: string | null;
  isBranch: boolean;
  branchCode?: string;
  regionEn?: string;
  regionAm?: string;
  headEmployeeId: string | null;
  headEmployeeName?: string;
  active: boolean;
  employeeCount: number;
  directEmployeeCount: number;
  effectiveDateGc: string;
  updatedAtGc: string;
}

export interface OrgHistoryEntry {
  id: string;
  orgUnitId: string;
  changeType: 'Created' | 'Renamed' | 'Restructured' | 'HeadAssigned' | 'Deactivated' | 'EmployeeTransfer' | 'Promotion';
  descriptionEn: string;
  descriptionAm: string;
  actorUsername: string;
  effectiveDateGc: string;
  recordedAtGc: string;
}

export type EligibilityStatus = 'Eligible' | 'Excluded' | 'PendingOverride';

export interface Employee {
  id: string;
  employeeCode: string;
  fullNameEn: string;
  fullNameAm: string;
  email: string;
  phone: string;
  gender: 'Male' | 'Female';
  nationalId: string;
  bankAccount: string;
  jobTitleEn: string;
  jobTitleAm: string;
  jobGrade: string;
  employmentType: 'Permanent' | 'Contract' | 'Probation';
  basicSalaryEtb: number;
  housingAllowanceEtb: number;
  transportAllowanceEtb: number;
  grossSalaryEtb: number;
  latestAppraisalScore: number;
  completedTasksCount: number;
  assignedTasksCount: number;
  orgUnitId: string;
  orgUnitNameEn: string;
  orgUnitNameAm: string;
  branchId: string;
  branchNameEn: string;
  branchNameAm: string;
  directorateId: string;
  directorateNameEn: string;
  departmentId: string;
  departmentNameEn: string;
  supervisorId: string | null;
  supervisorNameEn: string | null;
  matrixSupervisorId: string | null;
  matrixSupervisorNameEn: string | null;
  hireDateGc: string;
  employmentStatus: 'Active' | 'OnLeave' | 'Probation' | 'Secondment' | 'Inactive';
  eligibilityStatus: EligibilityStatus;
  exclusionReason?: string;
  effectiveDateGc: string;
}

export type BscPerspective = 'Financial' | 'Customer' | 'InternalProcess' | 'LearningGrowth';

export interface ScorecardObjective {
  id: string;
  periodId: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  perspective: BscPerspective;
  code: string;
  titleEn: string;
  titleAm: string;
  weightPercent: number;
  parentObjectiveId: string | null;
  parentObjectiveCode?: string;
  ownerNameEn: string;
  kpiCode: string;
  kpiNameEn: string;
  kpiNameAm: string;
  measurementType: KpiMeasurementType;
  polarity: KpiPolarity;
  unit: string;
  q1Target: number;
  q1Actual: number;
  q2Target: number;
  q2Actual: number;
  q3Target: number;
  q3Actual: number;
  q4Target: number;
  q4Actual: number;
  scorePercent: number;
  status: 'Draft' | 'Aligned' | 'Approved' | 'AtRisk';
}

export interface CascadeAlignmentLink {
  id: string;
  periodId: string;
  parentObjectiveId: string;
  parentObjectiveCode: string;
  parentObjectiveTitleEn: string;
  parentOrgUnitId: string;
  parentOrgUnitNameEn: string;
  parentTier: OrgTierLevel;
  childOrgUnitId: string;
  childOrgUnitNameEn: string;
  childTier: OrgTierLevel;
  childObjectiveCode: string;
  childObjectiveTitleEn: string;
  perspective: BscPerspective;
  allocatedWeightPercent: number;
  alignmentStatus: 'Aligned' | 'PendingReview' | 'GapDetected';
  createdBy: string;
  createdAtGc: string;
}

export type PromotionWorkflowStage =
  | 'Nominated'
  | 'SupervisorVerification'
  | 'HrCalibration'
  | 'FinalReview'
  | 'Approved'
  | 'Rejected';

export interface PromotionStageHistoryEntry {
  timestampGc: string;
  fromStage: PromotionWorkflowStage | null;
  toStage: PromotionWorkflowStage;
  action: 'Submitted' | 'Advanced' | 'FinalApproved' | 'Rejected';
  actor: string;
  remarks: string;
}

export interface PromotionNotificationEntry {
  id: string;
  candidateId: string;
  employeeCode: string;
  candidateNameEn: string;
  stage: 'FinalReview';
  recipientRoles: string[];
  titleEn: string;
  titleAm: string;
  messageEn: string;
  messageAm: string;
  triggeredBy: string;
  triggeredAtGc: string;
  acknowledged: boolean;
}

export interface PromotionCandidate {
  id: string;
  employeeId: string;
  employeeCode: string;
  fullNameEn: string;
  fullNameAm: string;
  branchNameEn: string;
  orgUnitNameEn: string;
  currentJobTitleEn: string;
  currentGrade: string;
  currentGrossSalaryEtb: number;
  proposedJobTitleEn: string;
  proposedGrade: string;
  proposedGrossSalaryEtb: number;
  appraisalScore: number;
  ratingTierCode: string;
  tasksCompleted: number;
  tasksAssigned: number;
  taskScorePercent: number;
  justification: string;
  status: 'Nominated' | 'UnderReview' | 'FinalReview' | 'Approved' | 'Rejected';
  workflowStage: PromotionWorkflowStage;
  stageHistory: PromotionStageHistoryEntry[];
  notificationsSent: PromotionNotificationEntry[];
  nominatedBy: string;
  nominatedAtGc: string;
  effectiveDateGc: string;
  decisionBy?: string;
  decisionRemarks?: string;
  decisionAtGc?: string;
}

export interface RoleDefinition {
  id: string;
  name: string;
  descriptionEn: string;
  descriptionAm: string;
  isSystem: boolean;
  permissions: Record<AdminModuleKey, PermissionAction[]>;
}

export interface UserAccount {
  id: string;
  username: string;
  employeeId: string;
  employeeCode: string;
  fullNameEn: string;
  fullNameAm: string;
  email: string;
  roles: string[];
  scopeLevel: OrgScopeLevel;
  scopedOrgUnitIds: string[];
  scopedOrgUnitNames: string[];
  customPermissions?: Partial<Record<AdminModuleKey, PermissionAction[]>>;
  isActive: boolean;
  isLocked: boolean;
  lastLoginGc: string | null;
  branchNameEn: string;
}

export interface WorkspaceCapabilities {
  isTeamUser: boolean;
  hasMonitoringAccess: boolean;
  hasAnalyticsAccess: boolean;
  hasAdminAccess: boolean;
  canApproveWorkflows: boolean;
  canDelegate: boolean;
  employeeId: string;
  branchId: string;
  branchNameEn: string;
  orgUnitId: string;
  orgUnitNameEn: string;
}

export interface WorkspaceNotificationBadges {
  pendingApprovals: number;
  overdueItems: number;
  activeEscalations: number;
  unreadNotifications: number;
  pendingReviews: number;
}

export interface PermissionsJsonPayload {
  userId: string;
  username: string;
  fullNameEn: string;
  fullNameAm: string;
  roles: string[];
  scopeLevel: OrgScopeLevel;
  scopedOrgUnitIds: string[];
  permissions: Record<AdminModuleKey, PermissionAction[]>;
  activeDelegations: {
    id: string;
    delegatorName: string;
    scopeLevel: OrgScopeLevel;
    orgUnitName: string;
    expiresAtGc: string;
  }[];
  capabilities?: WorkspaceCapabilities;
  workspaceBadges?: WorkspaceNotificationBadges;
  refreshedAtGc: string;
}

export type DelegationStatus = 'PendingApproval' | 'Active' | 'Expired' | 'Revoked' | 'Rejected';

export interface ActingDelegation {
  id: string;
  delegatorUserId: string;
  delegatorUsername: string;
  delegatorNameEn: string;
  delegateeUserId: string;
  delegateeUsername: string;
  delegateeNameEn: string;
  scopeLevel: OrgScopeLevel;
  orgUnitId: string;
  orgUnitNameEn: string;
  delegatedPermissions: Partial<Record<AdminModuleKey, PermissionAction[]>>;
  startDateGc: string;
  endDateGc: string;
  status: DelegationStatus;
  reason: string;
  approverRemarks?: string;
  approvedBy?: string;
  approvedAtGc?: string;
  revokedBy?: string;
  revokedAtGc?: string;
  createdAtGc: string;
  history: {
    timestampGc: string;
    action: string;
    actor: string;
    remarks: string;
  }[];
}

export interface ReportingPeriod {
  id: string;
  code: string;
  nameEn: string;
  nameAm: string;
  fiscalYearEc: number;
  startDateGc: string;
  endDateGc: string;
  status: 'Draft' | 'Active' | 'Locked' | 'Closed';
  windows: {
    code: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'H1' | 'H2';
    labelEn: string;
    labelAm: string;
    startDateGc: string;
    endDateGc: string;
    submissionDeadlineGc: string;
    lockDateGc: string;
    weightPercent: number;
  }[];
}

export interface PerspectiveWeightConfig {
  id: string;
  perspectiveKey: BscPerspective;
  nameEn: string;
  nameAm: string;
  defaultWeightPercent: number;
  minWeightPercent: number;
  maxWeightPercent: number;
}

export interface AggregationRules {
  rollupMethod: 'WeightedAverage' | 'DirectKpiAggregation' | 'HierarchicalRollup';
  antiDoubleCounting: boolean;
  requirePerspectiveSum100: boolean;
  minimumKpisPerObjective: number;
  maxCascadingDepth: number;
}

export interface RatingScaleTier {
  id: string;
  code: string;
  labelEn: string;
  labelAm: string;
  minScore: number;
  maxScore: number;
  targetDistributionPercent: number;
  colorHex: string;
  requiresPip: boolean;
}

export type KpiMeasurementType =
  | 'Percentage'
  | 'Count'
  | 'Mean'
  | 'Currency'
  | 'Ratio'
  | 'Duration'
  | 'Boolean'
  | 'Milestone'
  | 'CompletionPercent';

export type KpiPolarity = 'Positive' | 'Negative' | 'Inverse';

export interface StandardObjectiveTemplate {
  id: string;
  code: string;
  perspective: BscPerspective;
  titleEn: string;
  titleAm: string;
  defaultWeight: number;
  isActive: boolean;
}

export interface StandardKpiTemplate {
  id: string;
  code: string;
  objectiveTemplateId: string;
  nameEn: string;
  nameAm: string;
  measurementType: KpiMeasurementType;
  polarity: KpiPolarity;
  defaultUnit: string;
  defaultTarget: number;
  isActive: boolean;
}

export interface ApprovalWorkflowRule {
  id: string;
  entityType: 'StrategicPlan' | 'Objective' | 'KpiActual' | 'Appraisal' | 'PIP';
  nameEn: string;
  nameAm: string;
  steps: {
    order: number;
    roleName: string;
    labelEn: string;
    labelAm: string;
    slaHours: number;
    escalateToRole?: string;
  }[];
  pipAcknowledgmentSlaDays: number;
  hangfireEscalationEnabled: boolean;
}

export interface EthiopianHoliday {
  id: string;
  nameEn: string;
  nameAm: string;
  ecMonth: number;
  ecDay: number;
  isRecurring: boolean;
  fixedGcDate?: string;
  branchScope: 'All' | string;
  branchScopeName: string;
  isActive: boolean;
}

export interface EnterpriseSystemSettings {
  calendarMode: CalendarMode;
  defaultLanguage: Language;
  sessionTimeoutMinutes: number;
  maxAttachmentSizeMb: number;
  allowedAttachmentTypes: string[];
  enforceDualApprovalForOverrides: boolean;
  autoLockAfterDeadlineDays: number;
}

export interface EligibilityRecord {
  id: string;
  periodId: string;
  periodNameEn: string;
  employeeId: string;
  employeeCode: string;
  fullNameEn: string;
  fullNameAm: string;
  branchId: string;
  branchNameEn: string;
  directorateNameEn: string;
  jobGrade: string;
  status: EligibilityStatus;
  exclusionReason?: string;
  effectiveDateGc: string;
  requestedBy?: string;
  approvedBy?: string;
  history: {
    dateGc: string;
    previousStatus: EligibilityStatus;
    newStatus: EligibilityStatus;
    reason: string;
    actor: string;
  }[];
}

export interface PlanImportBatch {
  id: string;
  batchCode: string;
  fileName: string;
  templateFormat: '2019_Historical' | 'Standard_BSC_2026';
  periodId: string;
  periodNameEn: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  perspectiveWeightSummary: {
    Financial: number;
    Customer: number;
    InternalProcess: number;
    LearningGrowth: number;
  };
  status: 'PendingApproval' | 'Approved' | 'Processing' | 'Completed' | 'RolledBack' | 'Rejected';
  uploadedBy: string;
  uploadedAtGc: string;
  approvedBy?: string;
  approvedAtGc?: string;
  previewRows?: PlanImportParsedRow[];
}

export interface PlanImportParsedRow {
  rowNumber: number;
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
  errors: string[];
  isDuplicate: boolean;
}

export type AuditActionType =
  | 'Create'
  | 'Update'
  | 'Delete'
  | 'Approve'
  | 'Reject'
  | 'Export'
  | 'Print';

export interface AuditLogEntry {
  id: string;
  correlationId: string;
  timestampGc: string;
  userId: string;
  username: string;
  orgUnitId: string;
  orgUnitName: string;
  entityType: string;
  recordId: string;
  actionType: AuditActionType;
  previousValues: Record<string, unknown> | null;
  updatedValues: Record<string, unknown> | null;
  summary: string;
  ipAddress: string;
}

export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface RealtimeJobEvent {
  jobId: string;
  jobType:
    | 'BulkEmployeeImport'
    | 'PlanImportBatch'
    | 'EligibilityRecalculation'
    | 'DelegationExpiryCheck'
    | 'PermissionsCacheRefresh'
    | 'PromotionFinalReview'
    | 'BscComplaintAlert';
  titleEn: string;
  titleAm: string;
  progress: number;
  status: 'Queued' | 'Running' | 'Completed' | 'Failed';
  messageEn: string;
  messageAm: string;
  timestampGc: string;
}

export type PolicySearchCategory =
  | 'All'
  | 'FederalPolicies'
  | 'PublicEnterprises'
  | 'CivilServiceHR'
  | 'DelegationAuthority'
  | 'OrgGovernance'
  | 'PerformanceBsc'
  | 'ProcurementFinance'
  | 'DigitalSecurity'
  | 'RecordsDataProtection'
  | 'ProclamationsDirectives';

export interface PolicyCitation {
  title: string;
  url: string;
  publisher: string;
  isOfficialEthiopianSource: boolean;
}

export interface PolicyEpdmsRelevance {
  area: string;
  explanation: string;
}

export interface PolicyResultCard {
  id: string;
  title: string;
  documentType: string;
  issuingAuthority: string;
  proclamationNumber?: string;
  publicationDate?: string;
  effectiveDate?: string;
  retrievalDate: string;
  relevantArticles: string[];
  summary: string;
  epdmsRelevance: PolicyEpdmsRelevance[];
  sourceUrl?: string;
  verificationStatus: 'VerifiedOfficial' | 'VerifiedSecondary' | 'PartialOrUnverified';
  conflictOrSupersededNote?: string;
  savedAtGc?: string;
}

export interface PolicySearchResponse {
  query: string;
  category: PolicySearchCategory;
  overviewAnswer: string;
  results: PolicyResultCard[];
  groundingCitations: PolicyCitation[];
  limitationNotice?: string;
  retrievedAtGc: string;
}

export type DashboardRoleView = 'Executive' | 'Directorate' | 'Branch' | 'Team' | 'Employee';

export interface ExecutiveKpiCardData {
  key: string;
  labelEn: string;
  labelAm: string;
  value: number;
  previousValue: number;
  changePercent: number;
  statusTone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  targetModule: AdminNavKey;
  subtitleEn: string;
  subtitleAm: string;
}

export interface ExecutiveDashboardPayload {
  roleView: DashboardRoleView;
  scopeSummaryEn: string;
  scopeSummaryAm: string;
  kpis: ExecutiveKpiCardData[];
  delegationsTimeline: {
    period: string;
    active: number;
    pending: number;
    expired: number;
    revoked: number;
  }[];
  pendingApprovalsByLevel: {
    level: string;
    orgUnitId?: string;
    branchId?: string;
    pending: number;
    overdue: number;
    approverRole: string;
    targetModule: AdminNavKey;
  }[];
  hierarchyHeadcount: {
    id: string;
    nameEn: string;
    nameAm: string;
    code: string;
    tier: OrgTierLevel;
    parentId: string | null;
    employeeCount: number;
    percentage: number;
    hasChildren: boolean;
  }[];
  branchComparison: {
    branchId: string;
    branchCode: string;
    branchNameEn: string;
    branchNameAm: string;
    kpiScore: number;
    pendingApprovals: number;
    activeDelegations: number;
    headcount: number;
  }[];
  approvalWorkflowTrend: {
    period: string;
    submitted: number;
    approved: number;
    rejected: number;
    pending: number;
  }[];
  personalSummary?: {
    employeeCode: string;
    fullNameEn: string;
    jobTitleEn: string;
    jobGrade: string;
    appraisalScore: number;
    tasksCompleted: number;
    tasksAssigned: number;
    activeObjectives: ScorecardObjective[];
    activeDelegationsCount: number;
    hasPip: boolean;
  };
  bscWorkspaceMetrics?: {
    totalAssignedObjectives: number;
    overallObjectiveAchievement: number;
    kpiAchievementPercent: number;
    activeInitiatives: number;
    pendingDeliverables: number;
    overdueActionItems: number;
    pendingApprovals: number;
    upcomingReviews: number;
    alignmentStatusPercent: number;
    performanceTrendSeries: { quarter: string; actualScore: number; targetScore: number }[];
    teamPerformanceSummary?: {
      teamNameEn: string;
      memberCount: number;
      avgAppraisalScore: number;
      avgObjectiveAchievement: number;
      onTrackCount: number;
      atRiskCount: number;
      pendingTeamApprovals: number;
    };
  };
  filterOptions: {
    branches: { id: string; code: string; nameEn: string; nameAm: string }[];
    orgUnits: { id: string; code: string; nameEn: string; nameAm: string; tier: OrgTierLevel }[];
    periods: { id: string; code: string; nameEn: string; nameAm: string }[];
  };
  generatedAtGc: string;
}

export interface BscConsolidationSummary {
  gdReportedScore: number;
  bottomUpConsolidatedScore: number;
  implementationGap: number;
  q1Score: number;
  q2Score: number;
  h1Score: number;
  q3Score: number;
  q4Score: number;
  h2Score: number;
  annualScore: number;
  tierBreakdown: {
    tier: OrgTierLevel;
    labelEn: string;
    avgScore: number;
    objectiveCount: number;
    atRiskCount: number;
  }[];
}

export interface BranchQuarterlyTrendSeries {
  branchId: string;
  branchCode: string;
  branchNameEn: string;
  branchNameAm: string;
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  overallScore: number;
  fulfillmentRate: number;
  fulfilledCount: number;
  totalObjectives: number;
  atRiskCount: number;
}

export type BscResultStatus =
  | 'Pending'
  | 'Accepted'
  | 'AutoAccepted'
  | 'Rejected'
  | 'Escalated';

export type BscComplaintStage =
  | 'None'
  | 'WithSupervisor'
  | 'Escalated'
  | 'FinalDecision';

export type BscFinalOutcome =
  | 'AgreedWithEmployee'
  | 'UpheldOriginalResult';

export interface BscComplaintTimelineEntry {
  id: string;
  timestampGc: string;
  stage: BscComplaintStage | 'Published' | 'AutoAccepted';
  actorName: string;
  actorRole: string;
  actionLabelEn: string;
  actionLabelAm: string;
  comment?: string;
}

export interface BscPerspectiveScoreSummary {
  perspective: BscPerspective;
  labelEn: string;
  labelAm: string;
  weightPercent: number;
  scorePercent: number;
}

export interface BscEmployeeResult {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeNameEn: string;
  employeeNameAm: string;
  jobTitleEn: string;
  jobGrade: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  branchId: string;
  branchNameEn: string;
  periodId: string;
  periodCode: string;
  periodNameEn: string;
  periodNameAm: string;
  overallScore: number;
  revisedScore?: number;
  ratingTierCode: string;
  perspectiveBreakdown: BscPerspectiveScoreSummary[];
  supervisorId: string;
  supervisorNameEn: string;
  higherSupervisorId: string;
  higherSupervisorNameEn: string;
  publishedAtGc: string;
  responseDeadlineGc: string;
  respondedAtGc?: string;
  status: BscResultStatus;
  automaticallyAccepted: boolean;
  complaintStage: BscComplaintStage;
  rejectionReason?: string;
  rejectedAtGc?: string;
  complaintResolutionDeadlineGc?: string;
  supervisorDecision?: 'AgreedWithEmployee' | 'UpheldOriginalResult' | 'Escalated';
  supervisorComment?: string;
  supervisorActionBy?: string;
  supervisorActionAtGc?: string;
  escalatedAtGc?: string;
  escalationReason?: string;
  finalDecision?: BscFinalOutcome;
  finalDecisionComment?: string;
  finalDecisionBy?: string;
  finalDecisionAtGc?: string;
  supervisorNotified: boolean;
  timeline: BscComplaintTimelineEntry[];
}

export interface JobTitleDefinition {
  id: string;
  code: string;
  titleEn: string;
  titleAm: string;
  jobGrade: string;
  categoryEn: string;
  categoryAm: string;
  minSalaryEtb: number;
  maxSalaryEtb: number;
  incumbentCount: number;
  active: boolean;
  descriptionEn?: string;
  updatedAtGc: string;
}

export type NotificationCategory =
  | 'PromotionAlert'
  | 'BscEscalationWarning'
  | 'BackgroundJob';

export interface NotificationCenterItem {
  id: string;
  category: NotificationCategory;
  severity: 'info' | 'warning' | 'danger' | 'success';
  titleEn: string;
  titleAm: string;
  messageEn: string;
  messageAm: string;
  timestampGc: string;
  targetModule: AdminNavKey;
  recordId?: string;
  read: boolean;
  metaLabel?: string;
}

// =========================================================================
// Repository-Aligned BSC, Evaluation, Continuous Review, Analytics & Ops
// =========================================================================

export interface StrategyMap {
  id: string;
  code: string;
  titleEn: string;
  titleAm: string;
  periodId: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  descriptionEn: string;
  status: 'Draft' | 'Active' | 'Archived';
  perspectiveWeights: Record<BscPerspective, number>;
  updatedAtGc: string;
}

export interface CauseEffectLink {
  id: string;
  strategyMapId: string;
  sourceObjectiveId: string;
  sourceObjectiveCode: string;
  sourcePerspective: BscPerspective;
  targetObjectiveId: string;
  targetObjectiveCode: string;
  targetPerspective: BscPerspective;
  hypothesisEn: string;
}

export interface KpiTrackingSubmission {
  id: string;
  objectiveId: string;
  kpiCode: string;
  kpiNameEn: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  targetValue: number;
  actualValue: number;
  achievementPercent: number;
  ratingScore: number;
  status: 'Submitted' | 'Approved' | 'Rejected';
  evidenceFileName?: string;
  submittedBy: string;
  submittedAtGc: string;
  reviewedBy?: string;
  reviewRemarks?: string;
}

export interface InitiativeActionPlan {
  id: string;
  titleEn: string;
  ownerNameEn: string;
  dueDateGc: string;
  status: 'Planned' | 'InProgress' | 'Completed';
}

export interface StrategicInitiative {
  id: string;
  code: string;
  titleEn: string;
  titleAm: string;
  objectiveId: string;
  objectiveCode: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  ownerNameEn: string;
  budgetEtb: number;
  progressPercent: number;
  startDateGc: string;
  endDateGc: string;
  approvalStatus: 'PendingApproval' | 'Approved' | 'Rejected';
  actionPlans: InitiativeActionPlan[];
}

export interface StrategicRisk {
  id: string;
  code: string;
  titleEn: string;
  objectiveId: string;
  objectiveCode: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  likelihood: 1 | 2 | 3 | 4 | 5;
  impact: 1 | 2 | 3 | 4 | 5;
  riskScore: number;
  mitigationPlanEn: string;
  ownerNameEn: string;
  status: 'Open' | 'Mitigating' | 'Closed';
  updatedAtGc: string;
}

export interface EmployeeAppraisal {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeNameEn: string;
  employeeNameAm: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  periodId: string;
  periodCode: string;
  kpiScorePercent: number;
  competencyScorePercent: number;
  finalScorePercent: number;
  ratingBand: 'Top20' | 'Core70' | 'Bottom10';
  supervisorRemarks: string;
  evaluatorName: string;
  secondLineApproverName?: string;
  status: 'Evaluated' | 'SecondLineApproved' | 'RevertedByHr';
  evaluatedAtGc: string;
}

export interface PipPlan {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeNameEn: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  supervisorNameEn: string;
  periodLabel: string;
  deficiencySummary: string;
  coachingObjective: string;
  slaDeadlineGc: string;
  acknowledgedAtGc?: string;
  status: 'PendingAcknowledgement' | 'Acknowledged' | 'Completed' | 'Escalated';
  createdAtGc: string;
}

export interface Feedback360Cycle {
  id: string;
  titleEn: string;
  periodCode: string;
  subjectEmployeeId: string;
  subjectEmployeeNameEn: string;
  orgUnitNameEn: string;
  dueDateGc: string;
  status: 'Active' | 'Closed';
  responsesCount: number;
  avgRating: number;
}

export interface Feedback360Response {
  id: string;
  cycleId: string;
  raterRole: 'Self' | 'Supervisor' | 'Peer' | 'Subordinate';
  leadershipScore: number;
  collaborationScore: number;
  executionScore: number;
  strengthsComment: string;
  improvementComment: string;
  submittedAtGc: string;
}

export interface EpdmsMonthlyCheckIn {
  id: string;
  employeeId: string;
  employeeNameEn: string;
  orgUnitNameEn: string;
  monthLabel: string;
  keyDeliverablesEn: string;
  coachingFeedbackEn: string;
  progressPercent: number;
  signedByEmployee: boolean;
  signedBySupervisor: boolean;
  recordedAtGc: string;
}

export interface OneOnOneCheckIn {
  id: string;
  employeeId: string;
  employeeNameEn: string;
  managerNameEn: string;
  topicEn: string;
  employeeNotes: string;
  managerResponse?: string;
  status: 'Open' | 'Responded' | 'Closed';
  scheduledDateGc: string;
}

export interface IndividualDevelopmentPlan {
  id: string;
  employeeId: string;
  employeeNameEn: string;
  competencyTargetEn: string;
  actionPlanEn: string;
  targetDateGc: string;
  progressPercent: number;
  status: 'Draft' | 'Active' | 'Completed' | 'Cancelled';
}

export interface CompetencyDefinition {
  id: string;
  code: string;
  nameEn: string;
  nameAm: string;
  category: 'Core' | 'Leadership' | 'Technical';
  requiredLevel: number;
  avgEmployeeLevel: number;
}

export interface PeerRecognition {
  id: string;
  recipientEmployeeId: string;
  recipientNameEn: string;
  senderNameEn: string;
  badgeValue: string;
  messageEn: string;
  givenAtGc: string;
}

export interface CalibrationSession {
  id: string;
  titleEn: string;
  orgUnitNameEn: string;
  periodCode: string;
  facilitatorName: string;
  participantsCount: number;
  adjustmentsCount: number;
  status: 'Planned' | 'InProgress' | 'Completed';
  scheduledDateGc: string;
}

export interface SavedReportTemplate {
  id: string;
  nameEn: string;
  reportType: 'EnterpriseScorecard' | 'BranchLeague' | 'CalibrationDistribution' | 'AppraisalSummary';
  scopeLabel: string;
  scheduleFrequency: 'OnDemand' | 'Weekly' | 'Monthly' | 'Quarterly';
  lastRunAtGc: string;
  createdBy: string;
}

export interface BranchRegion {
  id: string;
  code: string;
  nameEn: string;
  nameAm: string;
  coordinatorName: string;
  branchCount: number;
}

export interface BranchZone {
  id: string;
  regionId: string;
  regionNameEn: string;
  code: string;
  nameEn: string;
  zoneManagerName: string;
}

export interface ApprovalTaskItem {
  id: string;
  entityType: 'StrategicPlan' | 'Objective' | 'KpiActual' | 'Initiative' | 'Appraisal' | 'Delegation';
  referenceCode: string;
  titleEn: string;
  orgUnitNameEn: string;
  requestedBy: string;
  assignedToRole: string;
  submittedAtGc: string;
  slaDueAtGc: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Delegated' | 'Cancelled';
  remarks?: string;
}

export interface EvidenceDocument {
  id: string;
  documentCode: string;
  titleEn: string;
  kpiCode: string;
  orgUnitNameEn: string;
  versionNumber: number;
  uploadedBy: string;
  uploadedAtGc: string;
  checkedOutBy: string | null;
  legalHold: boolean;
  retentionYears: number;
  status: 'Active' | 'CheckedOut' | 'LegalHold' | 'Disposed';
}

export interface AccessReviewCampaign {
  id: string;
  campaignName: string;
  scopeLabel: string;
  reviewerName: string;
  reviewedCount: number;
  totalAccounts: number;
  status: 'Open' | 'Completed';
  dueDateGc: string;
}

export interface DiscussionThread {
  id: string;
  subjectType: 'Objective' | 'KPI' | 'Appraisal' | 'Initiative';
  subjectCode: string;
  subjectTitleEn: string;
  locked: boolean;
  comments: {
    id: string;
    authorName: string;
    authorRole: string;
    body: string;
    timestampGc: string;
  }[];
}

export interface NotificationPreference {
  eventKey: string;
  labelEn: string;
  inAppEnabled: boolean;
  emailEnabled: boolean;
  digestMode: 'Immediate' | 'Daily' | 'Weekly';
}

export interface NotificationTemplate {
  id: string;
  code: string;
  channel: 'InApp' | 'Email';
  subjectEn: string;
  bodyTemplateEn: string;
  updatedAtGc: string;
}

export interface FeatureFlagItem {
  key: string;
  labelEn: string;
  descriptionEn: string;
  enabled: boolean;
  updatedBy: string;
  updatedAtGc: string;
}

export interface ApiClientItem {
  id: string;
  clientName: string;
  clientKeyPrefix: string;
  scopes: string[];
  active: boolean;
  createdAtGc: string;
}

export interface OutboxMessageItem {
  id: string;
  eventType: string;
  aggregateId: string;
  status: 'Processed' | 'Pending' | 'Failed';
  attempts: number;
  createdAtGc: string;
}

export interface TenantItem {
  id: string;
  code: string;
  nameEn: string;
  nameAm: string;
  hostDomain: string;
  activeUsers: number;
  status: 'Active' | 'Archived';
  createdAtGc: string;
}

// =========================================================================
// 5-Group Enterprise BSC Workspace Execution, Workload & Compliance Types
// =========================================================================

export interface DeliverableItem {
  id: string;
  code: string;
  titleEn: string;
  titleAm: string;
  objectiveId: string;
  objectiveCode: string;
  ownerEmployeeId: string;
  ownerNameEn: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  branchId: string;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  dueDateGc: string;
  progressPercent: number;
  status: 'Planned' | 'InProgress' | 'Submitted' | 'Approved' | 'Overdue';
  evidenceRef?: string;
  updatedAtGc: string;
}

export interface ActionItemRecord {
  id: string;
  code: string;
  titleEn: string;
  sourceType: 'Objective' | 'Initiative' | 'Review' | 'PIP' | 'Compliance';
  sourceRefCode: string;
  ownerEmployeeId: string;
  ownerNameEn: string;
  orgUnitId: string;
  orgUnitNameEn: string;
  branchId: string;
  priority: 'High' | 'Medium' | 'Low';
  dueDateGc: string;
  status: 'Open' | 'InProgress' | 'Completed' | 'Overdue';
  notes?: string;
  updatedAtGc: string;
}

export interface TimelineEventItem {
  id: string;
  dateGc: string;
  category: 'Milestone' | 'Deadline' | 'Review' | 'Escalation' | 'Deliverable';
  titleEn: string;
  titleAm: string;
  subtitleEn: string;
  orgUnitNameEn: string;
  statusTone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  targetNav: AdminNavKey;
}

export interface ComplianceCheckItem {
  id: string;
  controlCode: string;
  domainEn: string;
  requirementEn: string;
  orgUnitNameEn: string;
  compliancePercent: number;
  status: 'Compliant' | 'AttentionRequired' | 'NonCompliant';
  dueDateGc: string;
  remediationEn: string;
  targetNav: AdminNavKey;
}

export interface TeamWorkloadMember {
  employeeId: string;
  employeeCode: string;
  fullNameEn: string;
  fullNameAm: string;
  jobTitleEn: string;
  jobGrade: string;
  orgUnitNameEn: string;
  activeObjectivesCount: number;
  deliverablesCount: number;
  openActionItemsCount: number;
  overdueCount: number;
  tasksCompleted: number;
  tasksAssigned: number;
  workloadUtilizationPercent: number;
  latestAppraisalScore: number;
}


