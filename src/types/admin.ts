export type Language = 'en' | 'am';
export type CalendarMode = 'EC' | 'EC_GC' | 'GC';

export type AdminModuleKey =
  | 'BalancedScorecard'
  | 'ResultAcceptance'
  | 'Cascading'
  | 'OrgStructure'
  | 'MiniHrm'
  | 'JobTitle'
  | 'Department'
  | 'Team'
  | 'Branch'
  | 'CandidatePromotion'
  | 'Delegation'
  | 'Governance'
  | 'Settings'
  | 'BscEligibility'
  | 'PlanImport'
  | 'Account'
  | 'Audit';

export type AdminNavKey = 'Overview' | AdminModuleKey;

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
