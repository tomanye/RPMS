import crypto from 'node:crypto';
import type {
  AccessReviewCampaign,
  ActingDelegation,
  ActionItemRecord,
  AdminModuleKey,
  AggregationRules,
  ApiClientItem,
  ApprovalTaskItem,
  ApprovalWorkflowRule,
  AuditActionType,
  AuditLogEntry,
  BranchRegion,
  BranchZone,
  BscEmployeeResult,
  CalibrationSession,
  CascadeAlignmentLink,
  CauseEffectLink,
  CompetencyDefinition,
  DeliverableItem,
  DiscussionThread,
  EligibilityRecord,
  Employee,
  EmployeeAppraisal,
  EnterpriseSystemSettings,
  EpdmsMonthlyCheckIn,
  EthiopianHoliday,
  EvidenceDocument,
  FeatureFlagItem,
  Feedback360Cycle,
  Feedback360Response,
  IndividualDevelopmentPlan,
  JobTitleDefinition,
  KpiTrackingSubmission,
  NotificationPreference,
  NotificationTemplate,
  OneOnOneCheckIn,
  OrgHistoryEntry,
  OrgUnit,
  OutboxMessageItem,
  PeerRecognition,
  PerspectiveWeightConfig,
  PipPlan,
  PlanImportBatch,
  PolicyResultCard,
  PromotionCandidate,
  PromotionNotificationEntry,
  RatingScaleTier,
  ReportingPeriod,
  RoleDefinition,
  SavedReportTemplate,
  ScorecardObjective,
  StandardKpiTemplate,
  StandardObjectiveTemplate,
  StrategicInitiative,
  StrategicRisk,
  StrategyMap,
  TenantItem,
  UserAccount,
} from '../src/types/admin.ts';

export interface EnterpriseDataStore {
  orgUnits: OrgUnit[];
  orgHistory: OrgHistoryEntry[];
  employees: Employee[];
  scorecardObjectives: ScorecardObjective[];
  cascadeLinks: CascadeAlignmentLink[];
  promotionCandidates: PromotionCandidate[];
  roles: RoleDefinition[];
  users: (UserAccount & { passwordHash?: string })[];
  delegations: ActingDelegation[];
  periods: ReportingPeriod[];
  perspectiveWeights: PerspectiveWeightConfig[];
  aggregationRules: AggregationRules;
  ratingScales: RatingScaleTier[];
  objectiveTemplates: StandardObjectiveTemplate[];
  kpiTemplates: StandardKpiTemplate[];
  workflows: ApprovalWorkflowRule[];
  holidays: EthiopianHoliday[];
  settings: EnterpriseSystemSettings;
  eligibilityOverrides: Map<string, EligibilityRecord>;
  planBatches: PlanImportBatch[];
  auditLogs: AuditLogEntry[];
  savedPolicies: PolicyResultCard[];
  promotionNotifications: PromotionNotificationEntry[];
  bscEmployeeResults: BscEmployeeResult[];
  jobTitles: JobTitleDefinition[];
  acknowledgedNotifications: Set<string>;
  // Repository-aligned BSC, Continuous Review, Analytics, Governance & Platform collections
  strategyMaps: StrategyMap[];
  causeEffectLinks: CauseEffectLink[];
  kpiTrackingSubmissions: KpiTrackingSubmission[];
  initiatives: StrategicInitiative[];
  strategicRisks: StrategicRisk[];
  appraisals: EmployeeAppraisal[];
  pipPlans: PipPlan[];
  feedback360Cycles: Feedback360Cycle[];
  feedback360Responses: Feedback360Response[];
  epdmsCheckIns: EpdmsMonthlyCheckIn[];
  oneOnOneCheckIns: OneOnOneCheckIn[];
  idps: IndividualDevelopmentPlan[];
  competencies: CompetencyDefinition[];
  peerRecognitions: PeerRecognition[];
  calibrationSessions: CalibrationSession[];
  savedReportTemplates: SavedReportTemplate[];
  branchRegions: BranchRegion[];
  branchZones: BranchZone[];
  approvalTasks: ApprovalTaskItem[];
  evidenceDocuments: EvidenceDocument[];
  accessReviews: AccessReviewCampaign[];
  discussionThreads: DiscussionThread[];
  notificationPreferences: NotificationPreference[];
  notificationTemplates: NotificationTemplate[];
  featureFlags: FeatureFlagItem[];
  apiClients: ApiClientItem[];
  outboxMessages: OutboxMessageItem[];
  tenants: TenantItem[];
  deliverables: DeliverableItem[];
  actionItems: ActionItemRecord[];
}

const BRANCHES: { code: string; nameEn: string; nameAm: string; regionEn: string; regionAm: string }[] = [
  { code: 'BR-01', nameEn: 'Addis Ababa Central Branch', nameAm: 'አዲስ አበባ ማዕከላዊ ቅርንጫፍ', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ' },
  { code: 'BR-02', nameEn: 'Adama Branch', nameAm: 'አዳማ ቅርንጫፍ', regionEn: 'Oromia', regionAm: 'ኦሮሚያ' },
  { code: 'BR-03', nameEn: 'Hawassa Branch', nameAm: 'ሐዋሳ ቅርንጫፍ', regionEn: 'Sidama', regionAm: 'ሲዳማ' },
  { code: 'BR-04', nameEn: 'Bahir Dar Branch', nameAm: 'ባሕር ዳር ቅርንጫፍ', regionEn: 'Amhara', regionAm: 'አማራ' },
  { code: 'BR-05', nameEn: 'Mekelle Branch', nameAm: 'መቐለ ቅርንጫፍ', regionEn: 'Tigray', regionAm: 'ትግራይ' },
  { code: 'BR-06', nameEn: 'Dire Dawa Branch', nameAm: 'ድሬዳዋ ቅርንጫፍ', regionEn: 'Dire Dawa', regionAm: 'ድሬዳዋ' },
  { code: 'BR-07', nameEn: 'Jimma Branch', nameAm: 'ጅማ ቅርንጫፍ', regionEn: 'Oromia', regionAm: 'ኦሮሚያ' },
  { code: 'BR-08', nameEn: 'Gondar Branch', nameAm: 'ጎንደር ቅርንጫፍ', regionEn: 'Amhara', regionAm: 'አማራ' },
  { code: 'BR-09', nameEn: 'Dessie Branch', nameAm: 'ደሴ ቅርንጫፍ', regionEn: 'Amhara', regionAm: 'አማራ' },
  { code: 'BR-10', nameEn: 'Nekemte Branch', nameAm: 'ነቀምቴ ቅርንጫፍ', regionEn: 'Oromia', regionAm: 'ኦሮሚያ' },
  { code: 'BR-11', nameEn: 'Arba Minch Branch', nameAm: 'አርባ ምንጭ ቅርንጫፍ', regionEn: 'South Ethiopia', regionAm: 'ደቡብ ኢትዮጵያ' },
  { code: 'BR-12', nameEn: 'Jigjiga Branch', nameAm: 'ጅግጅጋ ቅርንጫፍ', regionEn: 'Somali', regionAm: 'ሶማሌ' },
  { code: 'BR-13', nameEn: 'Semera Branch', nameAm: 'ሰመራ ቅርንጫፍ', regionEn: 'Afar', regionAm: 'አፋር' },
  { code: 'BR-14', nameEn: 'Gambella Branch', nameAm: 'ጋምቤላ ቅርንጫፍ', regionEn: 'Gambella', regionAm: 'ጋምቤላ' },
  { code: 'BR-15', nameEn: 'Assosa Branch', nameAm: 'አሶሳ ቅርንጫፍ', regionEn: 'Benishangul-Gumuz', regionAm: 'ቤኒሻንጉል ጉሙዝ' },
  { code: 'BR-16', nameEn: 'Harar Branch', nameAm: 'ሐረር ቅርንጫፍ', regionEn: 'Harari', regionAm: 'ሐረሪ' },
  { code: 'BR-17', nameEn: 'Wolaita Sodo Branch', nameAm: 'ወላይታ ሶዶ ቅርንጫፍ', regionEn: 'South Ethiopia', regionAm: 'ደቡብ ኢትዮጵያ' },
  { code: 'BR-18', nameEn: 'Shashamane Branch', nameAm: 'ሻሸመኔ ቅርንጫፍ', regionEn: 'Oromia', regionAm: 'ኦሮሚያ' },
  { code: 'BR-19', nameEn: 'Debre Birhan Branch', nameAm: 'ደብረ ብርሃን ቅርንጫፍ', regionEn: 'Amhara', regionAm: 'አማራ' },
];

const FIRST_NAMES: [string, string][] = [
  ['Abebe', 'አበበ'], ['Tigist', 'ትግስት'], ['Dawit', 'ዳዊት'], ['Mekdes', 'መቅደስ'],
  ['Yohannes', 'ዮሐንስ'], ['Hanna', 'ሐና'], ['Bereket', 'በረከት'], ['Selamawit', 'ሰላማዊት'],
  ['Solomon', 'ሰለሞን'], ['Rahel', 'ራሔል'], ['Samuel', 'ሳሙኤል'], ['Bethlehem', 'ቤተልሔም'],
  ['Tewodros', 'ቴዎድሮስ'], ['Mahlet', 'ማህሌት'], ['Girma', 'ግርማ'], ['Kidist', 'ቅድስት'],
  ['Elias', 'ኤልያስ'], ['Meron', 'ሜሮን'], ['Kassahun', 'ካሳሁን'], ['Eden', 'ኤደን'],
  ['Fikadu', 'ፍቃዱ'], ['Tsion', 'ጽዮን'], ['Mulugeta', 'ሙሉጌታ'], ['Saron', 'ሳሮን'],
];

const LAST_NAMES: [string, string][] = [
  ['Kebede', 'ከበደ'], ['Tadesse', 'ታደሰ'], ['Bekele', 'በቀለ'], ['Tesfaye', 'ተስፋዬ'],
  ['Alemayehu', 'ዓለማየሁ'], ['Hailu', 'ኃይሉ'], ['Worku', 'ወርቁ'], ['Mekonnen', 'መኮንን'],
  ['Assefa', 'አሰፋ'], ['Gebremariam', 'ገብረማርያም'], ['Desta', 'ደስታ'], ['Negash', 'ነጋሽ'],
  ['Gashaw', 'ጋሻው'], ['Lemma', 'ለማ'], ['Ayalew', 'አያሌው'], ['Shiferaw', 'ሽፈራው'],
];

const JOB_TITLES: [string, string, string][] = [
  ['Supply Chain Officer', 'የአቅርቦት ሰንሰለት ባለሙያ', 'G-10'],
  ['Senior Performance Analyst', 'ከፍተኛ የአፈጻጸም ተንታኝ', 'G-12'],
  ['Branch Operations Coordinator', 'የቅርንጫፍ ሥራዎች አስተባባሪ', 'G-13'],
  ['HR & Talent Specialist', 'የሰው ሀብት ባለሙያ', 'G-11'],
  ['Finance & Budget Officer', 'የፋይናንስ እና በጀት ባለሙያ', 'G-10'],
  ['Warehouse & Distribution Lead', 'የመጋዘን እና ስርጭት መሪ', 'G-12'],
  ['Quality Assurance Pharmacist', 'የጥራት ቁጥጥር ፋርማሲስት', 'G-11'],
  ['ICT Systems Administrator', 'የአይሲቲ ሲስተም አስተዳዳሪ', 'G-12'],
  ['Procurement Specialist', 'የግዥ ባለሙያ', 'G-11'],
  ['Planning & M&E Officer', 'የዕቅድ እና ግምገማ ባለሙያ', 'G-10'],
];

const TIER_LABELS: Record<number, [string, string]> = {
  1: ['General Director', 'ዋና ዳይሬክተር'],
  2: ['Deputy General Director', 'ምክትል ዋና ዳይሬክተር'],
  3: ['Executive Management', 'የስራ አመራር'],
  4: ['Directorate', 'ዳይሬክቶሬት'],
  5: ['Department', 'የሥራ ክፍል'],
  6: ['Team / Unit', 'ቡድን / ክፍል'],
  7: ['Branch Office', 'ቅርንጫፍ ጽ/ቤት'],
  8: ['Individual Role', 'ግለሰብ'],
};

const ALL_MODULES: AdminModuleKey[] = [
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

export function createSeedStore(): EnterpriseDataStore {
  const nowIso = '2026-12-01T10:30:00.000Z';

  // 1. Build 8-tier Organizational Hierarchy (HQ + 19 Branches + Branch Units)
  const orgUnits: OrgUnit[] = [];
  const addUnit = (
    id: string,
    code: string,
    nameEn: string,
    nameAm: string,
    tier: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
    parentId: string | null,
    isBranch = false,
    branchCode?: string,
    regionEn?: string,
    regionAm?: string
  ) => {
    orgUnits.push({
      id,
      code,
      nameEn,
      nameAm,
      tier,
      tierLabelEn: TIER_LABELS[tier][0],
      tierLabelAm: TIER_LABELS[tier][1],
      parentId,
      isBranch,
      branchCode,
      regionEn,
      regionAm,
      headEmployeeId: null,
      active: true,
      employeeCount: 0,
      directEmployeeCount: 0,
      effectiveDateGc: '2025-07-08',
      updatedAtGc: nowIso,
    });
  };

  // Tier 1
  addUnit('ORG-GD', 'GD-001', 'Office of the General Director', 'የዋና ዳይሬክተር ጽ/ቤት', 1, null);
  // Tier 2
  addUnit('ORG-DGD-OPS', 'DGD-01', 'Deputy General Director — Operations & Branches', 'ምክትል ዋና ዳይሬክተር — ኦፕሬሽን እና ቅርንጫፎች', 2, 'ORG-GD');
  addUnit('ORG-DGD-CORP', 'DGD-02', 'Deputy General Director — Corporate Services', 'ምክትል ዋና ዳይሬክተር — ኮርፖሬት አገልግሎቶች', 2, 'ORG-GD');
  addUnit('ORG-DGD-STRAT', 'DGD-03', 'Deputy General Director — Strategy & Transformation', 'ምክትል ዋና ዳይሬክተር — ስትራቴጂ እና ትራንስፎርሜሽን', 2, 'ORG-GD');
  // Tier 3
  addUnit('ORG-EXEC-GOV', 'EXEC-01', 'Executive Governance & Internal Audit Office', 'የስራ አመራር አስተዳደር እና የውስጥ ኦዲት ጽ/ቤት', 3, 'ORG-GD');
  addUnit('ORG-EXEC-REG', 'EXEC-02', 'Regional Operations Coordination Executive', 'የክልል ቅርንጫፎች ማስተባበሪያ ስራ አመራር', 3, 'ORG-DGD-OPS');
  // Tier 4 Directorates
  addUnit('ORG-DIR-STRAT', 'DIR-01', 'Strategic Planning, BSC & M&E Directorate', 'የስትራቴጂክ ዕቅድ፣ BSC እና ግምገማ ዳይሬክቶሬት', 4, 'ORG-DGD-STRAT');
  addUnit('ORG-DIR-ICT', 'DIR-02', 'ICT & Digital Performance Systems Directorate', 'የአይሲቲ እና ዲጂታል አፈጻጸም ሲስተሞች ዳይሬክቶሬት', 4, 'ORG-DGD-STRAT');
  addUnit('ORG-DIR-HR', 'DIR-03', 'Human Capital & EPDMS Directorate', 'የሰው ሀብት እና EPDMS ዳይሬክቶሬት', 4, 'ORG-DGD-CORP');
  addUnit('ORG-DIR-FIN', 'DIR-04', 'Finance, Budget & Treasury Directorate', 'የፋይናንስ፣ በጀት እና ግምጃ ቤት ዳይሬክቶሬት', 4, 'ORG-DGD-CORP');
  addUnit('ORG-DIR-SCM', 'DIR-05', 'Supply Chain & Quantification Directorate', 'የአቅርቦት ሰንሰለት እና መጠን ትንበያ ዳይሬክቶሬት', 4, 'ORG-DGD-OPS');
  addUnit('ORG-DIR-QA', 'DIR-06', 'Quality Assurance & Regulatory Compliance Directorate', 'የጥራት ማረጋገጫ እና የቁጥጥር ተገዢነት ዳይሬክቶሬት', 4, 'ORG-DGD-OPS');

  // Tier 5 Departments
  const hqDepartments: [string, string, string, string, string][] = [
    ['ORG-DEP-BSC', 'DEP-01', 'Balanced Scorecard Governance Department', 'የBSC አስተዳደር ክፍል', 'ORG-DIR-STRAT'],
    ['ORG-DEP-ME', 'DEP-02', 'Monitoring & Evaluation Department', 'የክትትል እና ግምገማ ክፍል', 'ORG-DIR-STRAT'],
    ['ORG-DEP-DEV', 'DEP-03', 'Enterprise Software & Integration Department', 'የኢንተርፕራይዝ ሶፍትዌር ክፍል', 'ORG-DIR-ICT'],
    ['ORG-DEP-INFRA', 'DEP-04', 'Cloud Infrastructure & Security Department', 'የመሰረተ ልማት እና ደህንነት ክፍል', 'ORG-DIR-ICT'],
    ['ORG-DEP-PERF', 'DEP-05', 'Performance Appraisal & Calibration Department', 'የአፈጻጸም ግምገማ ክፍል', 'ORG-DIR-HR'],
    ['ORG-DEP-COMP', 'DEP-06', 'Compensation, Benefits & Eligibility Department', 'የጥቅማጥቅም እና ብቁነት ክፍል', 'ORG-DIR-HR'],
    ['ORG-DEP-ACCT', 'DEP-07', 'Central Accounting & Disbursement Department', 'የማዕከላዊ ሂሳብ ክፍል', 'ORG-DIR-FIN'],
    ['ORG-DEP-PROC', 'DEP-08', 'International & Local Procurement Department', 'የግዥ ክፍል', 'ORG-DIR-SCM'],
    ['ORG-DEP-DIST', 'DEP-09', 'National Distribution & Fleet Department', 'የብሔራዊ ስርጭት ክፍል', 'ORG-DIR-SCM'],
    ['ORG-DEP-QCL', 'DEP-10', 'Quality Control Laboratory Department', 'የጥራት ቁጥጥር ላብራቶሪ ክፍል', 'ORG-DIR-QA'],
  ];
  for (const [id, code, nameEn, nameAm, parentId] of hqDepartments) {
    addUnit(id, code, nameEn, nameAm, 5, parentId);
  }

  // Tier 6 HQ Teams
  addUnit('ORG-TM-BSC-1', 'TM-01', 'BSC Cascading & Alignment Team', 'የBSC ቅብብሎሽ እና ማጣጣም ቡድን', 6, 'ORG-DEP-BSC');
  addUnit('ORG-TM-HR-1', 'TM-02', 'EPDMS Appraisal & PIP Administration Team', 'የEPDMS ግምገማ እና PIP አስተዳደር ቡድን', 6, 'ORG-DEP-PERF');
  addUnit('ORG-TM-ICT-1', 'TM-03', 'Enterprise RBAC & Audit Systems Team', 'የRBAC እና ኦዲት ሲስተሞች ቡድን', 6, 'ORG-DEP-DEV');

  // Tier 7: All 19 Branches + Tier 6 sub-teams inside each branch
  const branchLeafUnits: { unitId: string; unitNameEn: string; unitNameAm: string; branchId: string; branchNameEn: string; branchNameAm: string; dirId: string; dirNameEn: string; depId: string; depNameEn: string }[] = [];

  for (const br of BRANCHES) {
    const brId = `ORG-${br.code}`;
    addUnit(brId, br.code, br.nameEn, br.nameAm, 7, 'ORG-EXEC-REG', true, br.code, br.regionEn, br.regionAm);

    const opsTeamId = `${brId}-OPS`;
    const hrFinTeamId = `${brId}-HRF`;
    const distTeamId = `${brId}-DST`;
    addUnit(opsTeamId, `${br.code}-T1`, `${br.nameEn} — Operations Team`, `${br.nameAm} — የኦፕሬሽን ቡድን`, 6, brId);
    addUnit(hrFinTeamId, `${br.code}-T2`, `${br.nameEn} — HR & Finance Team`, `${br.nameAm} — የሰው ሀብት እና ፋይናንስ ቡድን`, 6, brId);
    addUnit(distTeamId, `${br.code}-T3`, `${br.nameEn} — Warehouse & Fleet Team`, `${br.nameAm} — የመጋዘን እና ትራንስፖርት ቡድን`, 6, brId);

    branchLeafUnits.push(
      {
        unitId: opsTeamId,
        unitNameEn: `${br.nameEn} — Operations Team`,
        unitNameAm: `${br.nameAm} — የኦፕሬሽን ቡድን`,
        branchId: brId,
        branchNameEn: br.nameEn,
        branchNameAm: br.nameAm,
        dirId: 'ORG-DIR-SCM',
        dirNameEn: 'Supply Chain & Quantification Directorate',
        depId: 'ORG-DEP-DIST',
        depNameEn: 'National Distribution & Fleet Department',
      },
      {
        unitId: hrFinTeamId,
        unitNameEn: `${br.nameEn} — HR & Finance Team`,
        unitNameAm: `${br.nameAm} — የሰው ሀብት እና ፋይናንስ ቡድን`,
        branchId: brId,
        branchNameEn: br.nameEn,
        branchNameAm: br.nameAm,
        dirId: 'ORG-DIR-HR',
        dirNameEn: 'Human Capital & EPDMS Directorate',
        depId: 'ORG-DEP-PERF',
        depNameEn: 'Performance Appraisal & Calibration Department',
      },
      {
        unitId: distTeamId,
        unitNameEn: `${br.nameEn} — Warehouse & Fleet Team`,
        unitNameAm: `${br.nameAm} — የመጋዘን እና ትራንስፖርት ቡድን`,
        branchId: brId,
        branchNameEn: br.nameEn,
        branchNameAm: br.nameAm,
        dirId: 'ORG-DIR-SCM',
        dirNameEn: 'Supply Chain & Quantification Directorate',
        depId: 'ORG-DEP-PROC',
        depNameEn: 'International & Local Procurement Department',
      }
    );
  }

  // Add HQ leaf buckets too
  const hqLeafUnits = [
    {
      unitId: 'ORG-TM-BSC-1',
      unitNameEn: 'BSC Cascading & Alignment Team',
      unitNameAm: 'የBSC ቅብብሎሽ እና ማጣጣም ቡድን',
      branchId: 'ORG-BR-01',
      branchNameEn: 'Addis Ababa Central Branch',
      branchNameAm: 'አዲስ አበባ ማዕከላዊ ቅርንጫፍ',
      dirId: 'ORG-DIR-STRAT',
      dirNameEn: 'Strategic Planning, BSC & M&E Directorate',
      depId: 'ORG-DEP-BSC',
      depNameEn: 'Balanced Scorecard Governance Department',
    },
    {
      unitId: 'ORG-TM-HR-1',
      unitNameEn: 'EPDMS Appraisal & PIP Administration Team',
      unitNameAm: 'የEPDMS ግምገማ እና PIP አስተዳደር ቡድን',
      branchId: 'ORG-BR-01',
      branchNameEn: 'Addis Ababa Central Branch',
      branchNameAm: 'አዲስ አበባ ማዕከላዊ ቅርንጫፍ',
      dirId: 'ORG-DIR-HR',
      dirNameEn: 'Human Capital & EPDMS Directorate',
      depId: 'ORG-DEP-PERF',
      depNameEn: 'Performance Appraisal & Calibration Department',
    },
    {
      unitId: 'ORG-TM-ICT-1',
      unitNameEn: 'Enterprise RBAC & Audit Systems Team',
      unitNameAm: 'የRBAC እና ኦዲት ሲስተሞች ቡድን',
      branchId: 'ORG-BR-01',
      branchNameEn: 'Addis Ababa Central Branch',
      branchNameAm: 'አዲስ አበባ ማዕከላዊ ቅርንጫፍ',
      dirId: 'ORG-DIR-ICT',
      dirNameEn: 'ICT & Digital Performance Systems Directorate',
      depId: 'ORG-DEP-DEV',
      depNameEn: 'Enterprise Software & Integration Department',
    },
  ];

  const allPlacementUnits = [...hqLeafUnits, ...branchLeafUnits];

  // 2. Deterministically generate 10,420 employees & user accounts
  const TOTAL_EMPLOYEES = 10420;
  const employees: Employee[] = new Array(TOTAL_EMPLOYEES);
  const users: (UserAccount & { passwordHash?: string })[] = new Array(TOTAL_EMPLOYEES);

  const unitDirectCounts = new Map<string, number>();

  for (let i = 0; i < TOTAL_EMPLOYEES; i++) {
    const num = i + 1;
    const empCode = `EMP-${String(num).padStart(5, '0')}`;
    const id = `emp-${num}`;

    // First employee is Shimelis Wagaw (Enterprise Admin)
    const isAdminUser = i === 0;
    const isSecondExec = i === 1;
    const isBranchDir = i >= 2 && i <= 20;

    const first = isAdminUser
      ? (['Shimelis', 'ሽመልስ'] as [string, string])
      : FIRST_NAMES[(i * 7 + 3) % FIRST_NAMES.length];
    const last = isAdminUser
      ? (['Wagaw', 'ዋጋው'] as [string, string])
      : LAST_NAMES[(i * 11 + 5) % LAST_NAMES.length];

    const fullNameEn = `${first[0]} ${last[0]}`;
    const fullNameAm = `${first[1]} ${last[1]}`;

    const placement = isAdminUser
      ? hqLeafUnits[2]
      : isSecondExec
      ? hqLeafUnits[0]
      : allPlacementUnits[i % allPlacementUnits.length];

    const job = isAdminUser
      ? (['Principal Enterprise System Architect', 'ዋና የሲስተም አርክቴክት', 'G-17'] as [string, string, string])
      : isBranchDir
      ? (['Branch Director', 'የቅርንጫፍ ዳይሬክተር', 'G-16'] as [string, string, string])
      : JOB_TITLES[(i * 3 + 1) % JOB_TITLES.length];

    const eligRoll = i % 29;
    const eligibilityStatus =
      isAdminUser || isSecondExec || isBranchDir
        ? 'Eligible'
        : eligRoll === 0
        ? 'Excluded'
        : eligRoll === 14
        ? 'PendingOverride'
        : 'Eligible';

    const exclusionReason =
      eligibilityStatus === 'Excluded'
        ? i % 2 === 0
          ? 'Probation Period (< 90 Days)'
          : 'Extended Study / Medical Leave'
        : eligibilityStatus === 'PendingOverride'
        ? 'Secondment Assignment Review'
        : undefined;

    const employmentStatus =
      eligibilityStatus === 'Excluded'
        ? i % 2 === 0
          ? 'Probation'
          : 'OnLeave'
        : 'Active';

    const hireYear = 2014 + (i % 12);
    const hireMonth = String(((i * 5) % 12) + 1).padStart(2, '0');
    const hireDay = String(((i * 3) % 28) + 1).padStart(2, '0');
    const hireDateGc = `${hireYear}-${hireMonth}-${hireDay}`;

    const supervisorIdx = i < 25 ? (i === 0 ? null : 0) : ((i % 19) + 2);
    const supervisorCode = supervisorIdx !== null ? `EMP-${String(supervisorIdx + 1).padStart(5, '0')}` : null;
    const supervisorId = supervisorIdx !== null ? `emp-${supervisorIdx + 1}` : null;

    const unitId = isAdminUser ? 'ORG-TM-ICT-1' : isBranchDir ? `ORG-BR-${String(i - 1).padStart(2, '0')}` : placement.unitId;
    const orgUnitObj = orgUnits.find((u) => u.id === unitId);

    unitDirectCounts.set(unitId, (unitDirectCounts.get(unitId) ?? 0) + 1);

    const gradeNum = Number(job[2].replace('G-', '')) || 10;
    const basicSalaryEtb = 11500 + (gradeNum - 10) * 3200 + (i % 5) * 450;
    const housingAllowanceEtb = gradeNum >= 13 ? 4500 : 2200;
    const transportAllowanceEtb = gradeNum >= 13 ? 2500 : 1400;
    const grossSalaryEtb = basicSalaryEtb + housingAllowanceEtb + transportAllowanceEtb;
    const assignedTasksCount = 10 + (i % 6);
    const appraisalScore = isAdminUser
      ? 96.4
      : isSecondExec
      ? 94.8
      : isBranchDir
      ? 89 + (i % 8)
      : Number((72 + ((i * 13) % 27) + ((i % 9) * 0.1)).toFixed(1));
    const completedTasksCount =
      appraisalScore >= 90
        ? assignedTasksCount
        : Math.max(6, Math.round((appraisalScore / 100) * assignedTasksCount));

    employees[i] = {
      id,
      employeeCode: empCode,
      fullNameEn,
      fullNameAm,
      email: isAdminUser ? 'shimelis.wagaw@epss.gov.et' : `${first[0].toLowerCase()}.${last[0].toLowerCase()}.${num}@epss.gov.et`,
      phone: `+251-9${String(11000000 + ((i * 7919) % 88000000)).padStart(8, '0')}`,
      gender: i % 2 === 0 ? 'Male' : 'Female',
      nationalId: `FAYDA-${String(10000000 + num * 17)}`,
      bankAccount: `CBE-1000${String(21000000 + num * 13)}`,
      jobTitleEn: job[0],
      jobTitleAm: job[1],
      jobGrade: job[2],
      employmentType: eligibilityStatus === 'Excluded' && i % 2 === 0 ? 'Probation' : i % 11 === 0 ? 'Contract' : 'Permanent',
      basicSalaryEtb,
      housingAllowanceEtb,
      transportAllowanceEtb,
      grossSalaryEtb,
      latestAppraisalScore: appraisalScore,
      completedTasksCount,
      assignedTasksCount,
      orgUnitId: unitId,
      orgUnitNameEn: orgUnitObj?.nameEn ?? placement.unitNameEn,
      orgUnitNameAm: orgUnitObj?.nameAm ?? placement.unitNameAm,
      branchId: placement.branchId,
      branchNameEn: placement.branchNameEn,
      branchNameAm: placement.branchNameAm,
      directorateId: placement.dirId,
      directorateNameEn: placement.dirNameEn,
      departmentId: placement.depId,
      departmentNameEn: placement.depNameEn,
      supervisorId,
      supervisorNameEn: supervisorCode ? (supervisorIdx === 0 ? 'Shimelis Wagaw' : `Director ${supervisorCode}`) : null,
      matrixSupervisorId: i % 5 === 0 && i > 20 ? 'emp-2' : null,
      matrixSupervisorNameEn: i % 5 === 0 && i > 20 ? `${FIRST_NAMES[7][0]} ${LAST_NAMES[11][0]}` : null,
      hireDateGc,
      employmentStatus,
      eligibilityStatus,
      exclusionReason,
      effectiveDateGc: '2026-07-08',
    };

    const roleName = isAdminUser
      ? ['EnterpriseAdmin']
      : isSecondExec
      ? ['HrGovernanceAdmin']
      : isBranchDir
      ? ['BranchDirector']
      : i === 22
      ? ['DeputyGeneralDirector']
      : i === 23
      ? ['DirectorateDirector']
      : i === 24
      ? ['DepartmentSupervisor']
      : i === 25
      ? ['TeamLeader']
      : i === 26
      ? ['StandardEmployee']
      : i === 27
      ? ['TeamSpecialist']
      : i % 15 === 0
      ? ['DepartmentSupervisor']
      : i % 97 === 0
      ? ['ComplianceAuditor']
      : ['StandardEmployee'];

    const scopeLevel = isAdminUser || isSecondExec
      ? 'OrganizationWide'
      : isBranchDir
      ? 'Branch'
      : i === 22
      ? 'MultiBranch'
      : i === 23
      ? 'Directorate'
      : i === 24
      ? 'Department'
      : i === 25
      ? 'Team'
      : i === 26
      ? 'Self'
      : i === 27
      ? 'Team'
      : i % 15 === 0
      ? 'Department'
      : i % 97 === 0
      ? 'OrganizationWide'
      : 'Self';

    const scopedOrgIds =
      isAdminUser || isSecondExec || i % 97 === 0
        ? ['ORG-GD']
        : i === 22
        ? ['ORG-DGD-OPS']
        : i === 23
        ? ['ORG-DIR-STRAT']
        : i === 24
        ? ['ORG-DEP-BSC']
        : i === 25
        ? ['ORG-TM-BSC-1']
        : i === 27
        ? ['ORG-TM-ICT-1']
        : [isBranchDir ? placement.branchId : unitId];

    const scopedOrgNames =
      isAdminUser || isSecondExec || i % 97 === 0
        ? ['Office of the General Director (All 19 Branches)']
        : i === 22
        ? ['Deputy General Director — Operations & Branches (19 Branches)']
        : i === 23
        ? ['Strategic Planning, BSC & M&E Directorate']
        : i === 24
        ? ['Balanced Scorecard Governance Department']
        : i === 25
        ? ['BSC Cascading & Alignment Team']
        : i === 27
        ? ['Enterprise RBAC & Audit Systems Team']
        : [isBranchDir ? placement.branchNameEn : placement.unitNameEn];

    users[i] = {
      id: `usr-${num}`,
      username: isAdminUser ? 'shimelis.wagaw' : `${first[0].toLowerCase()}.${last[0].toLowerCase()}${num}`,
      employeeId: id,
      employeeCode: empCode,
      fullNameEn,
      fullNameAm,
      email: employees[i].email,
      roles: roleName,
      scopeLevel,
      scopedOrgUnitIds: scopedOrgIds,
      scopedOrgUnitNames: scopedOrgNames,
      isActive: true,
      isLocked: i % 180 === 179,
      lastLoginGc: i < 500 ? '2026-12-01T08:15:00.000Z' : '2026-11-28T14:22:00.000Z',
      branchNameEn: placement.branchNameEn,
    };
  }

  // Align key hierarchy demo employees' placements with their scoped org units
  employees[22].orgUnitId = 'ORG-DGD-OPS';
  employees[22].orgUnitNameEn = 'Deputy General Director — Operations & Branches';
  employees[22].jobTitleEn = 'Deputy General Director (Operations)';
  employees[22].jobGrade = 'G-17';

  employees[23].orgUnitId = 'ORG-DIR-STRAT';
  employees[23].orgUnitNameEn = 'Strategic Planning, BSC & M&E Directorate';
  employees[23].directorateId = 'ORG-DIR-STRAT';
  employees[23].jobTitleEn = 'Directorate Director — Strategic Planning';
  employees[23].jobGrade = 'G-16';

  employees[24].orgUnitId = 'ORG-DEP-BSC';
  employees[24].orgUnitNameEn = 'Balanced Scorecard Governance Department';
  employees[24].directorateId = 'ORG-DIR-STRAT';
  employees[24].departmentId = 'ORG-DEP-BSC';
  employees[24].jobTitleEn = 'Department Head — BSC Governance';
  employees[24].jobGrade = 'G-15';

  employees[25].orgUnitId = 'ORG-TM-BSC-1';
  employees[25].orgUnitNameEn = 'BSC Cascading & Alignment Team';
  employees[25].directorateId = 'ORG-DIR-STRAT';
  employees[25].departmentId = 'ORG-DEP-BSC';
  employees[25].jobTitleEn = 'Team Leader — BSC Cascading';
  employees[25].jobGrade = 'G-13';

  employees[26].orgUnitId = 'ORG-BR-01-OPS';
  employees[26].orgUnitNameEn = 'Addis Ababa Central Branch — Operations Team';
  employees[26].branchId = 'ORG-BR-01';
  employees[26].branchNameEn = 'Addis Ababa Central Branch';
  employees[26].jobTitleEn = 'Junior Operations Officer';
  employees[26].jobGrade = 'G-09';

  employees[27].orgUnitId = 'ORG-TM-ICT-1';
  employees[27].orgUnitNameEn = 'Enterprise RBAC & Audit Systems Team';
  employees[27].directorateId = 'ORG-DIR-ICT';
  employees[27].departmentId = 'ORG-DEP-DEV';
  employees[27].jobTitleEn = 'Systems Integration Specialist (Team)';
  employees[27].jobGrade = 'G-11';

  // Assign branch directors as unit heads and roll up counts
  orgUnits[0].headEmployeeId = 'emp-2';
  orgUnits[0].headEmployeeName = employees[1].fullNameEn;
  for (let b = 0; b < BRANCHES.length; b++) {
    const brUnit = orgUnits.find((u) => u.id === `ORG-${BRANCHES[b].code}`);
    if (brUnit) {
      brUnit.headEmployeeId = employees[b + 2].id;
      brUnit.headEmployeeName = employees[b + 2].fullNameEn;
    }
  }

  // Compute direct & recursive headcounts bottom-up
  const childrenByParent = new Map<string, OrgUnit[]>();
  for (const u of orgUnits) {
    u.directEmployeeCount = unitDirectCounts.get(u.id) ?? 0;
    if (u.parentId) {
      const list = childrenByParent.get(u.parentId) ?? [];
      list.push(u);
      childrenByParent.set(u.parentId, list);
    }
  }
  const computeTotalCount = (unit: OrgUnit): number => {
    const kids = childrenByParent.get(unit.id) ?? [];
    let total = unit.directEmployeeCount;
    for (const k of kids) {
      total += computeTotalCount(k);
    }
    unit.employeeCount = total;
    return total;
  };
  for (const root of orgUnits.filter((u) => !u.parentId)) {
    computeTotalCount(root);
  }

  // 3. Roles & RBAC Matrix
  const allPerms = ALL_MODULES.reduce((acc, m) => {
    acc[m] = ['Create', 'Read', 'Update', 'Delete', 'Approve', 'Reject', 'Export', 'Print', 'ManageSettings'];
    return acc;
  }, {} as Record<AdminModuleKey, RoleDefinition['permissions'][AdminModuleKey]>);

  const roles: RoleDefinition[] = [
    {
      id: 'role-admin',
      name: 'EnterpriseAdmin',
      descriptionEn: 'Full organization-wide administrative authority across all 19 branches and governance modules',
      descriptionAm: 'በሁሉም 19 ቅርንጫፎች እና የአስተዳደር ክፍሎች ላይ ሙሉ ድርጅታዊ ሥልጣን',
      isSystem: true,
      permissions: allPerms,
    },
    {
      id: 'role-hr-gov',
      name: 'HrGovernanceAdmin',
      descriptionEn: 'Manages BSC governance, eligibility overrides, plan imports, and acting delegations',
      descriptionAm: 'የBSC ደንቦችን፣ ብቁነትን፣ የዕቅድ ማስገቢያን እና ውክልናዎችን ያስተዳድራል',
      isSystem: true,
      permissions: {
        BalancedScorecard: ['Create', 'Read', 'Update', 'Approve', 'Export', 'Print'],
        StrategyMaps: ['Create', 'Read', 'Update', 'Approve', 'Export'],
        Cascading: ['Create', 'Read', 'Update', 'Approve', 'Export'],
        KpiTracking: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export'],
        InitiativesRisks: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export'],
        PlanImport: ['Create', 'Read', 'Approve', 'Reject', 'Export'],
        Appraisals: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export', 'Print'],
        ResultAcceptance: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export'],
        ContinuousReview: ['Create', 'Read', 'Update', 'Approve', 'Export'],
        Pip: ['Create', 'Read', 'Update', 'Approve'],
        Feedback360: ['Create', 'Read', 'Update', 'Approve'],
        CandidatePromotion: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export'],
        BscEligibility: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export'],
        AnalyticsInsights: ['Read', 'Export', 'Print'],
        OrgStructure: ['Create', 'Read', 'Update', 'Export', 'Print'],
        MiniHrm: ['Create', 'Read', 'Update', 'Export', 'Print'],
        Branch: ['Create', 'Read', 'Update', 'Export', 'Print'],
        Department: ['Create', 'Read', 'Update', 'Export', 'Print'],
        Team: ['Create', 'Read', 'Update', 'Export', 'Print'],
        JobTitle: ['Create', 'Read', 'Update', 'Export', 'Print'],
        ApprovalHub: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'ManageSettings'],
        EngagementHub: ['Create', 'Read', 'Update', 'ManageSettings'],
        Governance: ['Create', 'Read', 'Update', 'Approve', 'ManageSettings'],
        Delegation: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export'],
        Account: ['Read', 'Update'],
        PlatformOps: ['Read'],
        Settings: ['Read', 'Update', 'ManageSettings'],
        Audit: ['Read', 'Export', 'Print'],
      },
    },
    {
      id: 'role-branch-dir',
      name: 'BranchDirector',
      descriptionEn: 'Scoped to assigned branch(es): manages branch staff transfers, eligibility requests, and branch delegations',
      descriptionAm: 'ለተመደበው ቅርንጫፍ የሰራተኛ ዝውውር፣ ብቁነት እና ውክልና ያስተዳድራል',
      isSystem: true,
      permissions: {
        BalancedScorecard: ['Create', 'Read', 'Update', 'Approve', 'Export'],
        StrategyMaps: ['Read', 'Create', 'Update'],
        Cascading: ['Create', 'Read', 'Update', 'Approve', 'Export'],
        KpiTracking: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export'],
        InitiativesRisks: ['Create', 'Read', 'Update', 'Approve', 'Export'],
        PlanImport: ['Create', 'Read', 'Export'],
        Appraisals: ['Create', 'Read', 'Update', 'Approve', 'Export'],
        ResultAcceptance: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export'],
        ContinuousReview: ['Create', 'Read', 'Update'],
        Pip: ['Create', 'Read', 'Update'],
        Feedback360: ['Create', 'Read', 'Update'],
        CandidatePromotion: ['Create', 'Read', 'Export'],
        BscEligibility: ['Create', 'Read', 'Update', 'Export'],
        AnalyticsInsights: ['Read', 'Export'],
        OrgStructure: ['Read', 'Update', 'Export', 'Print'],
        MiniHrm: ['Create', 'Read', 'Update', 'Export'],
        Branch: ['Read', 'Update', 'Export'],
        Department: ['Read', 'Update', 'Export'],
        Team: ['Create', 'Read', 'Update', 'Export'],
        JobTitle: ['Read'],
        ApprovalHub: ['Create', 'Read', 'Approve', 'Reject'],
        EngagementHub: ['Create', 'Read', 'Update'],
        Governance: ['Read'],
        Delegation: ['Create', 'Read', 'Approve', 'Reject'],
        Account: ['Read'],
        PlatformOps: [],
        Settings: ['Read'],
        Audit: ['Read'],
      },
    },
      {
        id: 'role-dgd',
        name: 'DeputyGeneralDirector',
        descriptionEn: 'Multi-branch executive oversight across assigned operations directorates and 19 branches',
        descriptionAm: 'በኦፕሬሽን ዳይሬክቶሬቶች እና በ19 ቅርንጫፎች ላይ ከፍተኛ የአመራር ቁጥጥር',
        isSystem: true,
        permissions: {
          BalancedScorecard: ['Create', 'Read', 'Update', 'Approve', 'Export', 'Print'],
          StrategyMaps: ['Create', 'Read', 'Update', 'Approve', 'Export'],
          Cascading: ['Create', 'Read', 'Update', 'Approve', 'Export'],
          KpiTracking: ['Read', 'Approve', 'Reject', 'Export'],
          InitiativesRisks: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export'],
          PlanImport: ['Read', 'Approve', 'Reject', 'Export'],
          Appraisals: ['Read', 'Approve', 'Export'],
          ResultAcceptance: ['Read', 'Approve', 'Reject', 'Export'],
          ContinuousReview: ['Read', 'Approve'],
          Pip: ['Read', 'Approve'],
          Feedback360: ['Read'],
          CandidatePromotion: ['Read', 'Approve', 'Reject', 'Export'],
          BscEligibility: ['Read', 'Approve'],
          AnalyticsInsights: ['Read', 'Export', 'Print'],
          OrgStructure: ['Read', 'Export', 'Print'],
          MiniHrm: ['Read', 'Export'],
          Branch: ['Read', 'Update', 'Export'],
          Department: ['Read', 'Export'],
          Team: ['Read', 'Export'],
          JobTitle: ['Read'],
          ApprovalHub: ['Read', 'Approve', 'Reject'],
          EngagementHub: ['Create', 'Read', 'Update'],
          Governance: ['Read'],
          Delegation: ['Create', 'Read', 'Approve', 'Reject'],
          Account: [],
          PlatformOps: [],
          Settings: [],
          Audit: ['Read', 'Export'],
        },
      },
      {
        id: 'role-dir-director',
        name: 'DirectorateDirector',
        descriptionEn: 'Directorate-scoped BSC, cascading, approvals, and team oversight',
        descriptionAm: 'በዳይሬክቶሬት ወሰን የBSC፣ ቅብብሎሽ እና የቡድን አስተዳደር',
        isSystem: true,
        permissions: {
          BalancedScorecard: ['Create', 'Read', 'Update', 'Approve', 'Export'],
          StrategyMaps: ['Create', 'Read', 'Update', 'Export'],
          Cascading: ['Create', 'Read', 'Update', 'Approve', 'Export'],
          KpiTracking: ['Create', 'Read', 'Update', 'Approve', 'Reject', 'Export'],
          InitiativesRisks: ['Create', 'Read', 'Update', 'Approve', 'Export'],
          PlanImport: ['Read', 'Export'],
          Appraisals: ['Create', 'Read', 'Update', 'Approve', 'Export'],
          ResultAcceptance: ['Create', 'Read', 'Update', 'Approve', 'Reject'],
          ContinuousReview: ['Create', 'Read', 'Update'],
          Pip: ['Create', 'Read', 'Update'],
          Feedback360: ['Create', 'Read', 'Update'],
          CandidatePromotion: ['Create', 'Read'],
          BscEligibility: ['Read', 'Update'],
          AnalyticsInsights: ['Read', 'Export'],
          OrgStructure: ['Read'],
          MiniHrm: ['Read'],
          Branch: ['Read'],
          Department: ['Read', 'Update'],
          Team: ['Create', 'Read', 'Update'],
          JobTitle: ['Read'],
          ApprovalHub: ['Create', 'Read', 'Approve', 'Reject'],
          EngagementHub: ['Create', 'Read', 'Update'],
          Governance: ['Read'],
          Delegation: ['Create', 'Read', 'Approve'],
          Account: [],
          PlatformOps: [],
          Settings: [],
          Audit: ['Read'],
        },
      },
      {
      id: 'role-dept-sup',
      name: 'DepartmentSupervisor',
      descriptionEn: 'Scoped to department/team: views team directory, submits eligibility overrides and acting delegations',
      descriptionAm: 'ለሥራ ክፍል የተወሰነ፡ የቡድን ማውጫ፣ ብቁነት እና ውክልና ያቀርባል',
      isSystem: true,
      permissions: {
        BalancedScorecard: ['Read', 'Update'],
        StrategyMaps: ['Read'],
        Cascading: ['Read', 'Create'],
        KpiTracking: ['Create', 'Read', 'Update', 'Approve'],
        InitiativesRisks: ['Create', 'Read', 'Update'],
        PlanImport: ['Read'],
        Appraisals: ['Create', 'Read', 'Update'],
        ResultAcceptance: ['Create', 'Read', 'Update'],
        ContinuousReview: ['Create', 'Read', 'Update'],
        Pip: ['Create', 'Read'],
        Feedback360: ['Create', 'Read', 'Update'],
        CandidatePromotion: ['Create', 'Read'],
        BscEligibility: ['Read', 'Update'],
        AnalyticsInsights: ['Read'],
        OrgStructure: ['Read'],
        MiniHrm: ['Read'],
        Branch: ['Read'],
        Department: ['Read'],
        Team: ['Read', 'Update'],
        JobTitle: ['Read'],
        ApprovalHub: ['Create', 'Read', 'Approve'],
        EngagementHub: ['Create', 'Read', 'Update'],
        Governance: ['Read'],
        Delegation: ['Create', 'Read'],
        Account: [],
        PlatformOps: [],
        Settings: ['Read'],
        Audit: ['Read'],
      },
    },
    {
      id: 'role-team-leader',
      name: 'TeamLeader',
      descriptionEn: 'Team-scoped leader: manages team objectives, KPI reviews, workload, recognition, and monitoring',
      descriptionAm: 'የቡድን መሪ፡ የቡድን ዓላማዎችን፣ KPI ግምገማ እና ክትትልን ያስተዳድራል',
      isSystem: true,
      permissions: {
        BalancedScorecard: ['Read', 'Update'],
        StrategyMaps: ['Read'],
        Cascading: ['Read'],
        KpiTracking: ['Create', 'Read', 'Update', 'Approve'],
        InitiativesRisks: ['Create', 'Read', 'Update'],
        PlanImport: [],
        Appraisals: ['Create', 'Read', 'Update'],
        ResultAcceptance: ['Create', 'Read', 'Update'],
        ContinuousReview: ['Create', 'Read', 'Update'],
        Pip: ['Create', 'Read'],
        Feedback360: ['Read', 'Update'],
        CandidatePromotion: ['Read'],
        BscEligibility: [],
        AnalyticsInsights: ['Read'],
        OrgStructure: ['Read'],
        MiniHrm: [],
        Branch: ['Read'],
        Department: [],
        Team: ['Read', 'Update'],
        JobTitle: ['Read'],
        ApprovalHub: ['Create', 'Read', 'Approve'],
        EngagementHub: ['Create', 'Read', 'Update'],
        Governance: [],
        Delegation: ['Create', 'Read'],
        Account: [],
        PlatformOps: [],
        Settings: [],
        Audit: ['Read'],
      },
    },
    {
      id: 'role-team-specialist',
      name: 'TeamSpecialist',
      descriptionEn: 'Team member with team collaboration & compliance monitoring access, without analytics module permissions',
      descriptionAm: 'የቡድን አባል (ያለ ትንተና ፈቃድ)',
      isSystem: true,
      permissions: {
        BalancedScorecard: ['Read'],
        StrategyMaps: ['Read'],
        Cascading: ['Read'],
        KpiTracking: ['Create', 'Read'],
        InitiativesRisks: ['Read'],
        PlanImport: [],
        Appraisals: ['Read'],
        ResultAcceptance: ['Create', 'Read', 'Update'],
        ContinuousReview: ['Create', 'Read', 'Update'],
        Pip: ['Read', 'Update'],
        Feedback360: ['Read', 'Update'],
        CandidatePromotion: [],
        BscEligibility: [],
        AnalyticsInsights: [],
        OrgStructure: ['Read'],
        MiniHrm: [],
        Branch: ['Read'],
        Department: [],
        Team: ['Read'],
        JobTitle: ['Read'],
        ApprovalHub: ['Create', 'Read'],
        EngagementHub: ['Create', 'Read', 'Update'],
        Governance: [],
        Delegation: ['Read'],
        Account: [],
        PlatformOps: [],
        Settings: [],
        Audit: ['Read'],
      },
    },
    {
      id: 'role-auditor',
      name: 'ComplianceAuditor',
      descriptionEn: 'Read-only access to immutable compliance audit logs, organizational history, and export trails',
      descriptionAm: 'የማይለወጥ የኦዲት መዝገብ እና የድርጅት ታሪክ የማንበብ እና የማውጣት መብት',
      isSystem: true,
      permissions: {
        BalancedScorecard: ['Read', 'Export'],
        StrategyMaps: ['Read', 'Export'],
        Cascading: ['Read', 'Export'],
        KpiTracking: ['Read', 'Export'],
        InitiativesRisks: ['Read', 'Export'],
        PlanImport: ['Read'],
        Appraisals: ['Read', 'Export'],
        ResultAcceptance: ['Read', 'Export'],
        ContinuousReview: ['Read', 'Export'],
        Pip: ['Read'],
        Feedback360: ['Read'],
        CandidatePromotion: ['Read', 'Export'],
        BscEligibility: ['Read', 'Export'],
        AnalyticsInsights: ['Read', 'Export', 'Print'],
        OrgStructure: ['Read', 'Export'],
        MiniHrm: ['Read', 'Export'],
        Branch: ['Read', 'Export'],
        Department: ['Read', 'Export'],
        Team: ['Read', 'Export'],
        JobTitle: ['Read', 'Export'],
        ApprovalHub: ['Read', 'Export'],
        EngagementHub: ['Read'],
        Governance: ['Read'],
        Delegation: ['Read', 'Export'],
        Account: ['Read'],
        PlatformOps: ['Read'],
        Settings: ['Read'],
        Audit: ['Read', 'Export', 'Print'],
      },
    },
    {
      id: 'role-emp',
      name: 'StandardEmployee',
      descriptionEn: 'Self-service personal BSC & workflow scope only (no team, monitoring, analytics, or admin permissions)',
      descriptionAm: 'የግል አገልግሎት ወሰን ብቻ',
      isSystem: true,
      permissions: {
        BalancedScorecard: ['Read'],
        StrategyMaps: ['Read'],
        Cascading: ['Read'],
        KpiTracking: ['Create', 'Read'],
        InitiativesRisks: ['Read'],
        PlanImport: [],
        Appraisals: ['Read'],
        ResultAcceptance: ['Create', 'Read', 'Update'],
        ContinuousReview: ['Create', 'Read', 'Update'],
        Pip: ['Read', 'Update'],
        Feedback360: ['Read', 'Update'],
        CandidatePromotion: [],
        BscEligibility: [],
        AnalyticsInsights: [],
        OrgStructure: [],
        MiniHrm: [],
        Branch: [],
        Department: [],
        Team: [],
        JobTitle: [],
        ApprovalHub: ['Create', 'Read'],
        EngagementHub: ['Create', 'Read', 'Update'],
        Governance: [],
        Delegation: ['Read'],
        Account: [],
        PlatformOps: [],
        Settings: [],
        Audit: [],
      },
    },
  ];

  // 4. Initial Delegations
  const delegations: ActingDelegation[] = [
    {
      id: 'DEL-1001',
      delegatorUserId: 'usr-3',
      delegatorUsername: users[2].username,
      delegatorNameEn: users[2].fullNameEn,
      delegateeUserId: 'usr-15',
      delegateeUsername: users[14].username,
      delegateeNameEn: users[14].fullNameEn,
      scopeLevel: 'Branch',
      orgUnitId: 'ORG-BR-01',
      orgUnitNameEn: 'Addis Ababa Central Branch',
      delegatedPermissions: {
        BalancedScorecard: ['Read', 'Update'],
        KpiTracking: ['Read', 'Approve'],
        ApprovalHub: ['Read', 'Approve'],
        Team: ['Read'],
        Audit: ['Read'],
        OrgStructure: ['Read', 'Update'],
        BscEligibility: ['Read', 'Update'],
        PlanImport: ['Read'],
      },
      startDateGc: '2026-11-25',
      endDateGc: '2026-12-20',
      status: 'Active',
      reason: 'Official regional supply chain conference travel — Memo Ref EPSS/HR/418/19',
      approverRemarks: 'Verified within BranchDirector authority bounds',
      approvedBy: 'shimelis.wagaw',
      approvedAtGc: '2026-11-24T13:00:00.000Z',
      createdAtGc: '2026-11-24T09:30:00.000Z',
      history: [
        { timestampGc: '2026-11-24T09:30:00.000Z', action: 'Submitted', actor: users[2].username, remarks: 'Delegation request submitted' },
        { timestampGc: '2026-11-24T13:00:00.000Z', action: 'Approved', actor: 'shimelis.wagaw', remarks: 'Verified within BranchDirector authority bounds' },
      ],
    },
    {
      id: 'DEL-1002',
      delegatorUserId: 'usr-4',
      delegatorUsername: users[3].username,
      delegatorNameEn: users[3].fullNameEn,
      delegateeUserId: 'usr-22',
      delegateeUsername: users[21].username,
      delegateeNameEn: users[21].fullNameEn,
      scopeLevel: 'Branch',
      orgUnitId: 'ORG-BR-02',
      orgUnitNameEn: 'Adama Branch',
      delegatedPermissions: {
        OrgStructure: ['Read', 'Export'],
        Delegation: ['Read'],
        BscEligibility: ['Create', 'Read', 'Update'],
      },
      startDateGc: '2026-12-05',
      endDateGc: '2026-12-28',
      status: 'PendingApproval',
      reason: 'Annual leave coverage for Adama Branch Q2 monitoring sign-off',
      createdAtGc: '2026-12-01T07:45:00.000Z',
      history: [
        { timestampGc: '2026-12-01T07:45:00.000Z', action: 'Submitted', actor: users[3].username, remarks: 'Awaiting HR Governance approval' },
      ],
    },
    {
      id: 'DEL-1003',
      delegatorUserId: 'usr-5',
      delegatorUsername: users[4].username,
      delegatorNameEn: users[4].fullNameEn,
      delegateeUserId: 'usr-31',
      delegateeUsername: users[30].username,
      delegateeNameEn: users[30].fullNameEn,
      scopeLevel: 'Branch',
      orgUnitId: 'ORG-BR-03',
      orgUnitNameEn: 'Hawassa Branch',
      delegatedPermissions: {
        OrgStructure: ['Read'],
        BscEligibility: ['Read'],
      },
      startDateGc: '2026-10-01',
      endDateGc: '2026-10-15',
      status: 'Expired',
      reason: 'Q1 closeout coverage',
      approvedBy: 'shimelis.wagaw',
      approvedAtGc: '2026-09-29T11:20:00.000Z',
      createdAtGc: '2026-09-28T16:10:00.000Z',
      history: [
        { timestampGc: '2026-09-28T16:10:00.000Z', action: 'Submitted', actor: users[4].username, remarks: 'Q1 closeout' },
        { timestampGc: '2026-09-29T11:20:00.000Z', action: 'Approved', actor: 'shimelis.wagaw', remarks: 'Approved' },
        { timestampGc: '2026-10-16T00:01:00.000Z', action: 'Expired', actor: 'HangfireScheduler', remarks: 'End date reached automatically' },
      ],
    },
  ];

  // 5. Reporting & Evaluation Periods
  const periods: ReportingPeriod[] = [
    {
      id: 'PER-2019-EC',
      code: 'FY-2019-EC',
      nameEn: 'FY 2019 EC (2026/2027 GC) Performance Cycle',
      nameAm: 'የ2019 ዓ.ም የሥራ አፈጻጸም ዘመን',
      fiscalYearEc: 2019,
      startDateGc: '2026-07-08',
      endDateGc: '2027-07-07',
      status: 'Active',
      windows: [
        { code: 'Q1', labelEn: 'Quarter 1 (Hamle – Meskerem)', labelAm: '1ኛ ሩብ ዓመት (ሐምሌ – መስከረም)', startDateGc: '2026-07-08', endDateGc: '2026-10-10', submissionDeadlineGc: '2026-10-20', lockDateGc: '2026-10-25', weightPercent: 25 },
        { code: 'Q2', labelEn: 'Quarter 2 (Tikimt – Tahsas)', labelAm: '2ኛ ሩብ ዓመት (ጥቅምት – ታኅሣሥ)', startDateGc: '2026-10-11', endDateGc: '2027-01-08', submissionDeadlineGc: '2027-01-18', lockDateGc: '2027-01-25', weightPercent: 25 },
        { code: 'H1', labelEn: 'First Semi-Annual Evaluation (Q1–Q2)', labelAm: 'የመጀመሪያ መንፈቅ ዓመት ግምገማ (Q1–Q2)', startDateGc: '2026-07-08', endDateGc: '2027-01-08', submissionDeadlineGc: '2027-01-22', lockDateGc: '2027-01-31', weightPercent: 50 },
        { code: 'Q3', labelEn: 'Quarter 3 (Tir – Megabit)', labelAm: '3ኛ ሩብ ዓመት (ጥር – መጋቢት)', startDateGc: '2027-01-09', endDateGc: '2027-04-08', submissionDeadlineGc: '2027-04-18', lockDateGc: '2027-04-25', weightPercent: 25 },
        { code: 'Q4', labelEn: 'Quarter 4 (Miazia – Sene)', labelAm: '4ኛ ሩብ ዓመት (ሚያዝያ – ሰኔ)', startDateGc: '2027-04-09', endDateGc: '2027-07-07', submissionDeadlineGc: '2027-07-17', lockDateGc: '2027-07-25', weightPercent: 25 },
        { code: 'H2', labelEn: 'Second Semi-Annual Evaluation (Q3–Q4)', labelAm: 'ሁለተኛ መንፈቅ ዓመት ግምገማ (Q3–Q4)', startDateGc: '2027-01-09', endDateGc: '2027-07-07', submissionDeadlineGc: '2027-07-22', lockDateGc: '2027-07-31', weightPercent: 50 },
      ],
    },
    {
      id: 'PER-2018-EC',
      code: 'FY-2018-EC',
      nameEn: 'FY 2018 EC (2025/2026 GC) Performance Cycle',
      nameAm: 'የ2018 ዓ.ም የሥራ አፈጻጸም ዘመን',
      fiscalYearEc: 2018,
      startDateGc: '2025-07-08',
      endDateGc: '2026-07-07',
      status: 'Closed',
      windows: [
        { code: 'Q1', labelEn: 'Quarter 1', labelAm: '1ኛ ሩብ ዓመት', startDateGc: '2025-07-08', endDateGc: '2025-10-10', submissionDeadlineGc: '2025-10-20', lockDateGc: '2025-10-25', weightPercent: 25 },
        { code: 'Q2', labelEn: 'Quarter 2', labelAm: '2ኛ ሩብ ዓመት', startDateGc: '2025-10-11', endDateGc: '2026-01-08', submissionDeadlineGc: '2026-01-18', lockDateGc: '2026-01-25', weightPercent: 25 },
        { code: 'H1', labelEn: 'First Semi-Annual (Q1–Q2)', labelAm: 'የመጀመሪያ መንፈቅ (Q1–Q2)', startDateGc: '2025-07-08', endDateGc: '2026-01-08', submissionDeadlineGc: '2026-01-22', lockDateGc: '2026-01-31', weightPercent: 50 },
        { code: 'Q3', labelEn: 'Quarter 3', labelAm: '3ኛ ሩብ ዓመት', startDateGc: '2026-01-09', endDateGc: '2026-04-08', submissionDeadlineGc: '2026-04-18', lockDateGc: '2026-04-25', weightPercent: 25 },
        { code: 'Q4', labelEn: 'Quarter 4', labelAm: '4ኛ ሩብ ዓመት', startDateGc: '2026-04-09', endDateGc: '2026-07-07', submissionDeadlineGc: '2026-07-17', lockDateGc: '2026-07-25', weightPercent: 25 },
        { code: 'H2', labelEn: 'Second Semi-Annual (Q3–Q4)', labelAm: 'ሁለተኛ መንፈቅ (Q3–Q4)', startDateGc: '2026-01-09', endDateGc: '2026-07-07', submissionDeadlineGc: '2026-07-22', lockDateGc: '2026-07-31', weightPercent: 50 },
      ],
    },
  ];

  // 6. Perspective Weights & Aggregation
  const perspectiveWeights: PerspectiveWeightConfig[] = [
    { id: 'PW-FIN', perspectiveKey: 'Financial', nameEn: 'Financial / Stewardship', nameAm: 'ፋይናንስ እና ሀብት አጠቃቀም', defaultWeightPercent: 20, minWeightPercent: 10, maxWeightPercent: 40 },
    { id: 'PW-CUS', perspectiveKey: 'Customer', nameEn: 'Customer & Stakeholder', nameAm: 'ደንበኛ እና ባለድርሻ አካላት', defaultWeightPercent: 30, minWeightPercent: 15, maxWeightPercent: 45 },
    { id: 'PW-INT', perspectiveKey: 'InternalProcess', nameEn: 'Internal Business Process', nameAm: 'የውስጥ የሥራ ሂደት', defaultWeightPercent: 35, minWeightPercent: 20, maxWeightPercent: 50 },
    { id: 'PW-LRN', perspectiveKey: 'LearningGrowth', nameEn: 'Learning & Growth', nameAm: 'መማር እና ዕድገት', defaultWeightPercent: 15, minWeightPercent: 10, maxWeightPercent: 30 },
  ];

  const aggregationRules: AggregationRules = {
    rollupMethod: 'WeightedAverage',
    antiDoubleCounting: true,
    requirePerspectiveSum100: true,
    minimumKpisPerObjective: 2,
    maxCascadingDepth: 8,
  };

  // 7. Rating Scales & 20-70-10 Calibration
  const ratingScales: RatingScaleTier[] = [
    { id: 'RS-5', code: 'A+', labelEn: 'Outstanding (Top 20%)', labelAm: 'እጅግ በጣም ከፍተኛ', minScore: 90, maxScore: 100, targetDistributionPercent: 20, colorHex: '#15803D', requiresPip: false },
    { id: 'RS-4', code: 'A', labelEn: 'Exceeds Expectations', labelAm: 'ከሚጠበቀው በላይ', minScore: 80, maxScore: 89.99, targetDistributionPercent: 30, colorHex: '#1D4ED8', requiresPip: false },
    { id: 'RS-3', code: 'B', labelEn: 'Meets Expectations', labelAm: 'የሚጠበቀውን የሚያሟላ', minScore: 65, maxScore: 79.99, targetDistributionPercent: 40, colorHex: '#0F766E', requiresPip: false },
    { id: 'RS-2', code: 'C', labelEn: 'Needs Improvement (Bottom 10%)', labelAm: 'መሻሻል የሚያስፈልገው', minScore: 50, maxScore: 64.99, targetDistributionPercent: 7, colorHex: '#D97706', requiresPip: true },
    { id: 'RS-1', code: 'D', labelEn: 'Unsatisfactory (PIP Mandatory)', labelAm: 'አጥጋቢ ያልሆነ (PIP አስገዳጅ)', minScore: 0, maxScore: 49.99, targetDistributionPercent: 3, colorHex: '#DC2626', requiresPip: true },
  ];

  // 8. Standard Objective & KPI Catalogs
  const objectiveTemplates: StandardObjectiveTemplate[] = [
    { id: 'OBJ-T1', code: 'SO-FIN-01', perspective: 'Financial', titleEn: 'Optimize Budget Utilization & Cost Efficiency', titleAm: 'የበጀት አጠቃቀምን እና ወጪ ቆጣቢነትን ማሳደግ', defaultWeight: 10, isActive: true },
    { id: 'OBJ-T2', code: 'SO-FIN-02', perspective: 'Financial', titleEn: 'Increase Revolving Fund Collection & Liquidity', titleAm: 'የተዘዋዋሪ ፈንድ ስብሰባን ማሳደግ', defaultWeight: 10, isActive: true },
    { id: 'OBJ-T3', code: 'SO-CUS-01', perspective: 'Customer', titleEn: 'Ensure Uninterrupted Essential Commodity Availability', titleAm: 'የመሰረታዊ ግብዓቶችን ቀጣይነት ያለው አቅርቦት ማረጋገጥ', defaultWeight: 15, isActive: true },
    { id: 'OBJ-T4', code: 'SO-CUS-02', perspective: 'Customer', titleEn: 'Enhance Health Facility & Branch Satisfaction', titleAm: 'የጤና ተቋማት እና የቅርንጫፍ እርካታን ማሳደግ', defaultWeight: 15, isActive: true },
    { id: 'OBJ-T5', code: 'SO-INT-01', perspective: 'InternalProcess', titleEn: 'Reduce Procurement & Order Fulfillment Lead Time', titleAm: 'የግዥ እና የትዕዛዝ ማድረሻ ጊዜን መቀነስ', defaultWeight: 20, isActive: true },
    { id: 'OBJ-T6', code: 'SO-INT-02', perspective: 'InternalProcess', titleEn: 'Strengthen Warehouse Cold-Chain & Quality Compliance', titleAm: 'የመጋዘን ቀዝቃዛ ሰንሰለት እና ጥራት ቁጥጥርን ማጠናከር', defaultWeight: 15, isActive: true },
    { id: 'OBJ-T7', code: 'SO-LRN-01', perspective: 'LearningGrowth', titleEn: 'Accelerate Digital ERP & EPDMS Adoption Across 19 Branches', titleAm: 'በ19 ቅርንጫፎች የዲጂታል ERP እና EPDMS አጠቃቀምን ማሳደግ', defaultWeight: 15, isActive: true },
  ];

  const kpiTemplates: StandardKpiTemplate[] = [
    { id: 'KPI-T1', code: 'KPI-001', objectiveTemplateId: 'OBJ-T1', nameEn: 'Program Budget Utilization Rate', nameAm: 'የፕሮግራም በጀት አጠቃቀም መጠን', measurementType: 'Percentage', polarity: 'Positive', defaultUnit: '%', defaultTarget: 95, isActive: true },
    { id: 'KPI-T2', code: 'KPI-002', objectiveTemplateId: 'OBJ-T2', nameEn: 'Receivables Collection Turnover', nameAm: 'የተሰብሳቢ ሂሳብ ስብሰባ', measurementType: 'Currency', polarity: 'Positive', defaultUnit: 'ETB (M)', defaultTarget: 450, isActive: true },
    { id: 'KPI-T3', code: 'KPI-003', objectiveTemplateId: 'OBJ-T3', nameEn: 'Vital Items Line-Fill Rate', nameAm: 'የአስፈላጊ እቃዎች አቅርቦት መጠን', measurementType: 'Percentage', polarity: 'Positive', defaultUnit: '%', defaultTarget: 92, isActive: true },
    { id: 'KPI-T4', code: 'KPI-004', objectiveTemplateId: 'OBJ-T4', nameEn: 'Stakeholder Satisfaction Index', nameAm: 'የባለድርሻ አካላት እርካታ መለኪያ', measurementType: 'Mean', polarity: 'Positive', defaultUnit: 'Score / 5', defaultTarget: 4.3, isActive: true },
    { id: 'KPI-T5', code: 'KPI-005', objectiveTemplateId: 'OBJ-T5', nameEn: 'Average Order Dispatch Cycle Time', nameAm: 'አማካይ የትዕዛዝ ማድረሻ ጊዜ', measurementType: 'Duration', polarity: 'Negative', defaultUnit: 'Days', defaultTarget: 5, isActive: true },
    { id: 'KPI-T6', code: 'KPI-006', objectiveTemplateId: 'OBJ-T6', nameEn: 'Product Expiry & Wastage Rate', nameAm: 'የምርት ብክነት መጠን', measurementType: 'Ratio', polarity: 'Inverse', defaultUnit: '%', defaultTarget: 1.5, isActive: true },
    { id: 'KPI-T7', code: 'KPI-007', objectiveTemplateId: 'OBJ-T7', nameEn: 'Branches Completing Quarterly Scorecard Sync', nameAm: 'የሩብ ዓመት ውጤት ካርድ ያጠናቀቁ ቅርንጫፎች', measurementType: 'Count', polarity: 'Positive', defaultUnit: 'Branches', defaultTarget: 19, isActive: true },
    { id: 'KPI-T8', code: 'KPI-008', objectiveTemplateId: 'OBJ-T7', nameEn: 'Annual Audit Readiness Certification', nameAm: 'ዓመታዊ የኦዲት ዝግጁነት ማረጋገጫ', measurementType: 'Boolean', polarity: 'Positive', defaultUnit: 'Yes/No', defaultTarget: 1, isActive: true },
    { id: 'KPI-T9', code: 'KPI-009', objectiveTemplateId: 'OBJ-T7', nameEn: 'Warehouse Automation Rollout Milestones', nameAm: 'የመጋዘን አውቶሜሽን ምዕራፎች', measurementType: 'Milestone', polarity: 'Positive', defaultUnit: 'Milestones', defaultTarget: 4, isActive: true },
    { id: 'KPI-T10', code: 'KPI-010', objectiveTemplateId: 'OBJ-T7', nameEn: 'Staff Digital Competency Training Completion', nameAm: 'የሰራተኞች ዲጂታል ስልጠና ማጠናቀቂያ', measurementType: 'CompletionPercent', polarity: 'Positive', defaultUnit: '%', defaultTarget: 100, isActive: true },
  ];

  // 9. Approval Workflows & SLA Rules
  const workflows: ApprovalWorkflowRule[] = [
    {
      id: 'WF-PLAN',
      entityType: 'StrategicPlan',
      nameEn: 'Strategic Plan & Bulk Import Approval',
      nameAm: 'የስትራቴጂክ ዕቅድ እና ጅምላ ማስገቢያ ማጽደቅ',
      steps: [
        { order: 1, roleName: 'BranchDirector', labelEn: 'Branch / Directorate Head Review', labelAm: 'የቅርንጫፍ / ዳይሬክቶሬት ኃላፊ ግምገማ', slaHours: 48, escalateToRole: 'HrGovernanceAdmin' },
        { order: 2, roleName: 'HrGovernanceAdmin', labelEn: 'Strategic Planning & BSC Verification', labelAm: 'የስትራቴጂክ ዕቅድ እና BSC ማረጋገጫ', slaHours: 48, escalateToRole: 'EnterpriseAdmin' },
      ],
      pipAcknowledgmentSlaDays: 4,
      hangfireEscalationEnabled: true,
    },
    {
      id: 'WF-KPI',
      entityType: 'KpiActual',
      nameEn: 'Quarterly KPI Actuals & Evidence Approval',
      nameAm: 'የሩብ ዓመት የKPI አፈጻጸም ማጽደቅ',
      steps: [
        { order: 1, roleName: 'DepartmentSupervisor', labelEn: '1st Line Supervisor Verification', labelAm: 'የ1ኛ ደረጃ ተቆጣጣሪ ማረጋገጫ', slaHours: 72, escalateToRole: 'BranchDirector' },
        { order: 2, roleName: 'BranchDirector', labelEn: 'Directorate / Branch Sign-Off', labelAm: 'የዳይሬክቶሬት / ቅርንጫፍ ማጽደቅ', slaHours: 48 },
      ],
      pipAcknowledgmentSlaDays: 4,
      hangfireEscalationEnabled: true,
    },
    {
      id: 'WF-APPRAISAL',
      entityType: 'Appraisal',
      nameEn: 'Semi-Annual Employee Appraisal Chain',
      nameAm: 'የመንፈቅ ዓመት የሰራተኞች አፈጻጸም ግምገማ ሰንሰለት',
      steps: [
        { order: 1, roleName: 'StandardEmployee', labelEn: 'Self-Assessment Submission', labelAm: 'የራስ ግምገማ ማቅረብ', slaHours: 72 },
        { order: 2, roleName: 'DepartmentSupervisor', labelEn: '1st Supervisor Rating', labelAm: 'የ1ኛ ተቆጣጣሪ ውጤት', slaHours: 96, escalateToRole: 'BranchDirector' },
        { order: 3, roleName: 'BranchDirector', labelEn: '2nd Line Manager Moderation', labelAm: 'የ2ኛ ደረጃ ኃላፊ ማመጣጠን', slaHours: 72, escalateToRole: 'HrGovernanceAdmin' },
        { order: 4, roleName: 'HrGovernanceAdmin', labelEn: 'HR Calibration & Reversion Check', labelAm: 'የሰው ሀብት ካሊብሬሽን እና ማረጋገጫ', slaHours: 48 },
      ],
      pipAcknowledgmentSlaDays: 4,
      hangfireEscalationEnabled: true,
    },
    {
      id: 'WF-PIP',
      entityType: 'PIP',
      nameEn: 'Performance Improvement Plan (PIP) & 4-Day Acknowledgment SLA',
      nameAm: 'የአፈጻጸም ማሻሻያ ዕቅድ (PIP) እና የ4-ቀን ማረጋገጫ SLA',
      steps: [
        { order: 1, roleName: 'DepartmentSupervisor', labelEn: 'Supervisor PIP Issuance', labelAm: 'በተቆጣጣሪ PIP መስጠት', slaHours: 24 },
        { order: 2, roleName: 'StandardEmployee', labelEn: 'Mandatory Employee Acknowledgment (4-Day SLA)', labelAm: 'የሰራተኛ ማረጋገጫ (የ4-ቀን SLA)', slaHours: 96, escalateToRole: 'HrGovernanceAdmin' },
        { order: 3, roleName: 'HrGovernanceAdmin', labelEn: 'HR Governance Escalation & Final Lock', labelAm: 'የሰው ሀብት ክትትል እና መዝጋት', slaHours: 48 },
      ],
      pipAcknowledgmentSlaDays: 4,
      hangfireEscalationEnabled: true,
    },
  ];

  // 10. Ethiopian Holidays Catalog
  const holidays: EthiopianHoliday[] = [
    { id: 'HOL-01', nameEn: 'Enkutatash (Ethiopian New Year)', nameAm: 'እንቁጣጣሽ (አዲስ ዓመት)', ecMonth: 1, ecDay: 1, isRecurring: true, branchScope: 'All', branchScopeName: 'All 19 Branches', isActive: true },
    { id: 'HOL-02', nameEn: 'Meskel (Finding of the True Cross)', nameAm: 'መስቀል', ecMonth: 1, ecDay: 17, isRecurring: true, branchScope: 'All', branchScopeName: 'All 19 Branches', isActive: true },
    { id: 'HOL-03', nameEn: 'Ethiopian Christmas (Genna)', nameAm: 'ገና', ecMonth: 4, ecDay: 29, isRecurring: true, branchScope: 'All', branchScopeName: 'All 19 Branches', isActive: true },
    { id: 'HOL-04', nameEn: 'Timket (Ethiopian Epiphany)', nameAm: 'ጥምቀት', ecMonth: 5, ecDay: 11, isRecurring: true, branchScope: 'All', branchScopeName: 'All 19 Branches', isActive: true },
    { id: 'HOL-05', nameEn: 'Victory of Adwa Commemoration Day', nameAm: 'የአድዋ ድል መታሰቢያ', ecMonth: 6, ecDay: 23, isRecurring: true, branchScope: 'All', branchScopeName: 'All 19 Branches', isActive: true },
    { id: 'HOL-06', nameEn: 'International Labour Day', nameAm: 'የዓለም የሠራተኞች ቀን', ecMonth: 8, ecDay: 23, isRecurring: true, branchScope: 'All', branchScopeName: 'All 19 Branches', isActive: true },
    { id: 'HOL-07', nameEn: 'Ethiopian Patriots’ Victory Day', nameAm: 'የአርበኞች ድል ቀን', ecMonth: 8, ecDay: 27, isRecurring: true, branchScope: 'All', branchScopeName: 'All 19 Branches', isActive: true },
    { id: 'HOL-08', nameEn: 'Derg Downfall Day (Ginbot 20)', nameAm: 'ግንቦት 20', ecMonth: 9, ecDay: 20, isRecurring: true, branchScope: 'All', branchScopeName: 'All 19 Branches', isActive: true },
    { id: 'HOL-09', nameEn: 'Fichee-Chambalaalla (Sidama New Year)', nameAm: 'ፊቼ ጫምባላላ', ecMonth: 10, ecDay: 2, isRecurring: false, fixedGcDate: '2026-06-09', branchScope: 'ORG-BR-03', branchScopeName: 'Hawassa Branch', isActive: true },
  ];

  // 11. System Settings
  const settings: EnterpriseSystemSettings = {
    calendarMode: 'EC_GC',
    defaultLanguage: 'en',
    sessionTimeoutMinutes: 60,
    maxAttachmentSizeMb: 25,
    allowedAttachmentTypes: ['.pdf', '.xlsx', '.csv', '.docx', '.png', '.jpg'],
    enforceDualApprovalForOverrides: true,
    autoLockAfterDeadlineDays: 5,
  };

  // 12. Org History
  const orgHistory: OrgHistoryEntry[] = [
    {
      id: 'OH-001',
      orgUnitId: 'ORG-GD',
      changeType: 'Restructured',
      descriptionEn: 'Activated 8-tier enterprise structure across 19 regional & central branches for FY 2019 EC',
      descriptionAm: 'ለ2019 ዓ.ም 19 ቅርንጫፎችን ያካተተ ባለ 8-ደረጃ መዋቅር ጸድቋል',
      actorUsername: 'shimelis.wagaw',
      effectiveDateGc: '2026-07-08',
      recordedAtGc: '2026-07-08T08:00:00.000Z',
    },
    {
      id: 'OH-002',
      orgUnitId: 'ORG-BR-19',
      changeType: 'Created',
      descriptionEn: 'Provisioned Debre Birhan Branch (BR-19) with Operations, HR/Finance, and Warehouse teams',
      descriptionAm: 'የደብረ ብርሃን ቅርንጫፍ (BR-19) ከቡድኖቹ ጋር ተፈጥሯል',
      actorUsername: 'shimelis.wagaw',
      effectiveDateGc: '2026-07-15',
      recordedAtGc: '2026-07-15T10:15:00.000Z',
    },
  ];

  // 13. Plan Import Batches
  const planBatches: PlanImportBatch[] = [
    {
      id: 'IMP-2026-001',
      batchCode: 'BSC-2019-HQ-01',
      fileName: 'FY2019_Corporate_BSC_Cascade.csv',
      templateFormat: 'Standard_BSC_2026',
      periodId: 'PER-2019-EC',
      periodNameEn: 'FY 2019 EC (2026/2027 GC) Performance Cycle',
      orgUnitId: 'ORG-GD',
      orgUnitNameEn: 'Office of the General Director',
      totalRows: 42,
      validRows: 42,
      errorRows: 0,
      perspectiveWeightSummary: { Financial: 20, Customer: 30, InternalProcess: 35, LearningGrowth: 15 },
      status: 'Completed',
      uploadedBy: 'shimelis.wagaw',
      uploadedAtGc: '2026-09-12T09:10:00.000Z',
      approvedBy: 'shimelis.wagaw',
      approvedAtGc: '2026-09-12T11:30:00.000Z',
    },
    {
      id: 'IMP-2019-HIST',
      batchCode: 'BSC-HIST-2019-BR01',
      fileName: '2019_Historical_AddisAbabaCentral_Template.csv',
      templateFormat: '2019_Historical',
      periodId: 'PER-2019-EC',
      periodNameEn: 'FY 2019 EC (2026/2027 GC) Performance Cycle',
      orgUnitId: 'ORG-BR-01',
      orgUnitNameEn: 'Addis Ababa Central Branch',
      totalRows: 28,
      validRows: 28,
      errorRows: 0,
      perspectiveWeightSummary: { Financial: 25, Customer: 25, InternalProcess: 30, LearningGrowth: 20 },
      status: 'PendingApproval',
      uploadedBy: users[2].username,
      uploadedAtGc: '2026-11-30T15:20:00.000Z',
    },
  ];

  // 14. Initial Immutable Audit Log Entries
  const makeAudit = (
    idx: number,
    actionType: AuditActionType,
    entityType: string,
    recordId: string,
    orgUnitId: string,
    orgUnitName: string,
    summary: string,
    previousValues: Record<string, unknown> | null,
    updatedValues: Record<string, unknown> | null,
    timestampGc: string
  ): AuditLogEntry => ({
    id: `AUD-${String(10000 + idx)}`,
    correlationId: crypto.createHash('sha1').update(`${idx}-${recordId}`).digest('hex').slice(0, 16),
    timestampGc,
    userId: 'usr-1',
    username: 'shimelis.wagaw',
    orgUnitId,
    orgUnitName,
    entityType,
    recordId,
    actionType,
    previousValues,
    updatedValues,
    summary,
    ipAddress: '10.14.22.8',
  });

  const auditLogs: AuditLogEntry[] = [
    makeAudit(
      1,
      'Approve',
      'PlanImportBatch',
      'IMP-2026-001',
      'ORG-GD',
      'Office of the General Director',
      'Approved corporate BSC strategic plan import batch BSC-2019-HQ-01 (42 rows)',
      { status: 'PendingApproval' },
      { status: 'Completed', perspectiveSum: 100 },
      '2026-09-12T11:30:00.000Z'
    ),
    makeAudit(
      2,
      'Approve',
      'ActingDelegation',
      'DEL-1001',
      'ORG-BR-01',
      'Addis Ababa Central Branch',
      'Approved acting delegation DEL-1001 for Addis Ababa Central Branch',
      { status: 'PendingApproval' },
      { status: 'Active', endDateGc: '2026-12-20' },
      '2026-11-24T13:00:00.000Z'
    ),
    makeAudit(
      3,
      'Update',
      'GovernanceWeights',
      'FY-2019-EC',
      'ORG-DIR-STRAT',
      'Strategic Planning, BSC & M&E Directorate',
      'Configured enterprise BSC perspective weights (20/30/35/15 = 100%)',
      { Financial: 25, Customer: 25, InternalProcess: 35, LearningGrowth: 15 },
      { Financial: 20, Customer: 30, InternalProcess: 35, LearningGrowth: 15 },
      '2026-11-28T16:05:00.000Z'
    ),
    makeAudit(
      4,
      'Update',
      'EnterpriseSettings',
      'GLOBAL-SETTINGS',
      'ORG-DIR-ICT',
      'ICT & Digital Performance Systems Directorate',
      'Set system calendar display mode to EC + GC dual calendar',
      { calendarMode: 'EC' },
      { calendarMode: 'EC_GC', sessionTimeoutMinutes: 60 },
      '2026-12-01T08:00:00.000Z'
    ),
  ];

  // 15. Balanced Scorecard Objectives, Cascading Alignments & Candidate Promotions
  const scorecardObjectives: ScorecardObjective[] = [
    {
      id: 'BSC-OBJ-1',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-GD',
      orgUnitNameEn: 'Office of the General Director',
      perspective: 'Financial',
      code: 'GD-FIN-01',
      titleEn: 'Optimize Enterprise Budget Utilization & Cost Efficiency',
      titleAm: 'የድርጅቱን በጀት አጠቃቀም እና ወጪ ቆጣቢነት ማሳደግ',
      weightPercent: 20,
      parentObjectiveId: null,
      ownerNameEn: employees[1].fullNameEn,
      kpiCode: 'KPI-001',
      kpiNameEn: 'Program Budget Utilization Rate',
      kpiNameAm: 'የፕሮግራም በጀት አጠቃቀም መጠን',
      measurementType: 'Percentage',
      polarity: 'Positive',
      unit: '%',
      q1Target: 92,
      q1Actual: 90.5,
      q2Target: 94,
      q2Actual: 93.2,
      q3Target: 95,
      q3Actual: 0,
      q4Target: 96,
      q4Actual: 0,
      scorePercent: 98.7,
      status: 'Approved',
    },
    {
      id: 'BSC-OBJ-2',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-GD',
      orgUnitNameEn: 'Office of the General Director',
      perspective: 'Customer',
      code: 'GD-CUS-01',
      titleEn: 'Ensure Uninterrupted Vital Commodity Availability Across 19 Branches',
      titleAm: 'በ19 ቅርንጫፎች የመሰረታዊ ግብዓቶችን ቀጣይነት ያለው አቅርቦት ማረጋገጥ',
      weightPercent: 30,
      parentObjectiveId: null,
      ownerNameEn: employees[2].fullNameEn,
      kpiCode: 'KPI-003',
      kpiNameEn: 'Vital Items Line-Fill Rate',
      kpiNameAm: 'የአስፈላጊ እቃዎች አቅርቦት መጠን',
      measurementType: 'Percentage',
      polarity: 'Positive',
      unit: '%',
      q1Target: 90,
      q1Actual: 88.4,
      q2Target: 92,
      q2Actual: 91.6,
      q3Target: 93,
      q3Actual: 0,
      q4Target: 95,
      q4Actual: 0,
      scorePercent: 97.9,
      status: 'Approved',
    },
    {
      id: 'BSC-OBJ-3',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-GD',
      orgUnitNameEn: 'Office of the General Director',
      perspective: 'InternalProcess',
      code: 'GD-INT-01',
      titleEn: 'Reduce Procurement & Order Fulfillment Lead Time',
      titleAm: 'የግዥ እና የትዕዛዝ ማድረሻ ጊዜን መቀነስ',
      weightPercent: 35,
      parentObjectiveId: null,
      ownerNameEn: employees[3].fullNameEn,
      kpiCode: 'KPI-005',
      kpiNameEn: 'Average Order Dispatch Cycle Time',
      kpiNameAm: 'አማካይ የትዕዛዝ ማድረሻ ጊዜ',
      measurementType: 'Duration',
      polarity: 'Negative',
      unit: 'Days',
      q1Target: 7,
      q1Actual: 6.4,
      q2Target: 6,
      q2Actual: 5.8,
      q3Target: 5,
      q3Actual: 0,
      q4Target: 5,
      q4Actual: 0,
      scorePercent: 95.2,
      status: 'Aligned',
    },
    {
      id: 'BSC-OBJ-4',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-GD',
      orgUnitNameEn: 'Office of the General Director',
      perspective: 'LearningGrowth',
      code: 'GD-LRN-01',
      titleEn: 'Accelerate Digital ERP & EPDMS Adoption Across 19 Branches',
      titleAm: 'በ19 ቅርንጫፎች የዲጂታል ERP እና EPDMS አጠቃቀምን ማሳደግ',
      weightPercent: 15,
      parentObjectiveId: null,
      ownerNameEn: employees[0].fullNameEn,
      kpiCode: 'KPI-010',
      kpiNameEn: 'Staff Digital Competency Training Completion',
      kpiNameAm: 'የሰራተኞች ዲጂታል ስልጠና ማጠናቀቂያ',
      measurementType: 'CompletionPercent',
      polarity: 'Positive',
      unit: '%',
      q1Target: 60,
      q1Actual: 58,
      q2Target: 80,
      q2Actual: 82,
      q3Target: 95,
      q3Actual: 0,
      q4Target: 100,
      q4Actual: 0,
      scorePercent: 100.0,
      status: 'Approved',
    },
    {
      id: 'BSC-OBJ-5',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-BR-01',
      orgUnitNameEn: 'Addis Ababa Central Branch',
      perspective: 'Customer',
      code: 'BR01-CUS-01',
      titleEn: 'Addis Ababa Regional Facility Line-Fill Excellence',
      titleAm: 'የአዲስ አበባ ማዕከላዊ ቅርንጫፍ የአቅርቦት ጥራት',
      weightPercent: 30,
      parentObjectiveId: 'BSC-OBJ-2',
      parentObjectiveCode: 'GD-CUS-01',
      ownerNameEn: employees[2].fullNameEn,
      kpiCode: 'KPI-003',
      kpiNameEn: 'Branch Vital Line-Fill Rate',
      kpiNameAm: 'የቅርንጫፍ አስፈላጊ እቃዎች አቅርቦት መጠን',
      measurementType: 'Percentage',
      polarity: 'Positive',
      unit: '%',
      q1Target: 91,
      q1Actual: 89.2,
      q2Target: 93,
      q2Actual: 92.4,
      q3Target: 94,
      q3Actual: 0,
      q4Target: 96,
      q4Actual: 0,
      scorePercent: 98.1,
      status: 'Aligned',
    },
    {
      id: 'BSC-OBJ-6',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-BR-02',
      orgUnitNameEn: 'Adama Branch',
      perspective: 'InternalProcess',
      code: 'BR02-INT-01',
      titleEn: 'Adama Hub Dispatch Turnaround Optimization',
      titleAm: 'የአዳማ ቅርንጫፍ የትዕዛዝ ማድረሻ ጊዜ ማሻሻያ',
      weightPercent: 35,
      parentObjectiveId: 'BSC-OBJ-3',
      parentObjectiveCode: 'GD-INT-01',
      ownerNameEn: employees[6].fullNameEn,
      kpiCode: 'KPI-005',
      kpiNameEn: 'Average Order Dispatch Cycle Time',
      kpiNameAm: 'አማካይ የትዕዛዝ ማድረሻ ጊዜ',
      measurementType: 'Duration',
      polarity: 'Negative',
      unit: 'Days',
      q1Target: 6.5,
      q1Actual: 6.2,
      q2Target: 6.0,
      q2Actual: 5.7,
      q3Target: 5.5,
      q3Actual: 5.3,
      q4Target: 5.0,
      q4Actual: 0,
      scorePercent: 103.5,
      status: 'Approved',
    },
    {
      id: 'BSC-OBJ-7',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-BR-03',
      orgUnitNameEn: 'Hawassa Branch',
      perspective: 'Financial',
      code: 'BR03-FIN-01',
      titleEn: 'Hawassa Branch Budget Utilization & Cost Recovery',
      titleAm: 'የሐዋሳ ቅርንጫፍ የበጀት አጠቃቀም እና ወጪ መመለስ',
      weightPercent: 25,
      parentObjectiveId: 'BSC-OBJ-1',
      parentObjectiveCode: 'GD-FIN-01',
      ownerNameEn: employees[10].fullNameEn,
      kpiCode: 'KPI-001',
      kpiNameEn: 'Budget Execution Efficiency Ratio',
      kpiNameAm: 'የበጀት አጠቃቀም ብቃት',
      measurementType: 'Percentage',
      polarity: 'Positive',
      unit: '%',
      q1Target: 88,
      q1Actual: 82,
      q2Target: 90,
      q2Actual: 86,
      q3Target: 92,
      q3Actual: 89,
      q4Target: 95,
      q4Actual: 0,
      scorePercent: 95.1,
      status: 'Aligned',
    },
    {
      id: 'BSC-OBJ-8',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-BR-04',
      orgUnitNameEn: 'Bahir Dar Branch',
      perspective: 'Customer',
      code: 'BR04-CUS-01',
      titleEn: 'Bahir Dar Regional Stock Continuity Rate',
      titleAm: 'የባሕር ዳር ቅርንጫፍ የአቅርቦት ቀጣይነት',
      weightPercent: 30,
      parentObjectiveId: 'BSC-OBJ-2',
      parentObjectiveCode: 'GD-CUS-01',
      ownerNameEn: employees[14].fullNameEn,
      kpiCode: 'KPI-003',
      kpiNameEn: 'Branch Vital Line-Fill Rate',
      kpiNameAm: 'የቅርንጫፍ አስፈላጊ እቃዎች አቅርቦት መጠን',
      measurementType: 'Percentage',
      polarity: 'Positive',
      unit: '%',
      q1Target: 90,
      q1Actual: 78,
      q2Target: 92,
      q2Actual: 83,
      q3Target: 94,
      q3Actual: 85,
      q4Target: 95,
      q4Actual: 0,
      scorePercent: 89.1,
      status: 'AtRisk',
    },
    {
      id: 'BSC-OBJ-9',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-BR-05',
      orgUnitNameEn: 'Mekelle Branch',
      perspective: 'LearningGrowth',
      code: 'BR05-LRN-01',
      titleEn: 'Mekelle Branch Digital EPDMS & Cold-Chain Competency',
      titleAm: 'የመቐለ ቅርንጫፍ ዲጂታል የEPDMS እና የቀዝቃዛ ሰንሰለት ብቃት',
      weightPercent: 20,
      parentObjectiveId: 'BSC-OBJ-4',
      parentObjectiveCode: 'GD-LRN-01',
      ownerNameEn: employees[18].fullNameEn,
      kpiCode: 'KPI-010',
      kpiNameEn: 'Digital Competency Completion',
      kpiNameAm: 'የዲጂታል ስልጠና ማጠናቀቂያ',
      measurementType: 'Percentage',
      polarity: 'Positive',
      unit: '%',
      q1Target: 75,
      q1Actual: 72,
      q2Target: 85,
      q2Actual: 81,
      q3Target: 90,
      q3Actual: 88,
      q4Target: 95,
      q4Actual: 0,
      scorePercent: 96.3,
      status: 'Aligned',
    },
    {
      id: 'BSC-OBJ-10',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-BR-06',
      orgUnitNameEn: 'Dire Dawa Branch',
      perspective: 'Customer',
      code: 'BR06-CUS-01',
      titleEn: 'Dire Dawa Eastern Corridor Fulfillment SLA',
      titleAm: 'የድሬዳዋ ምሥራቅ ኮሪደር የአቅርቦት አፈጻጸም',
      weightPercent: 30,
      parentObjectiveId: 'BSC-OBJ-2',
      parentObjectiveCode: 'GD-CUS-01',
      ownerNameEn: employees[22].fullNameEn,
      kpiCode: 'KPI-003',
      kpiNameEn: 'Eastern Corridor Line-Fill Rate',
      kpiNameAm: 'የምሥራቅ ኮሪደር አቅርቦት መጠን',
      measurementType: 'Percentage',
      polarity: 'Positive',
      unit: '%',
      q1Target: 90,
      q1Actual: 89,
      q2Target: 92,
      q2Actual: 93,
      q3Target: 94,
      q3Actual: 95,
      q4Target: 96,
      q4Actual: 0,
      scorePercent: 100.3,
      status: 'Approved',
    },
    {
      id: 'BSC-OBJ-11',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-BR-01',
      orgUnitNameEn: 'Addis Ababa Central Branch',
      perspective: 'Financial',
      code: 'BR01-FIN-01',
      titleEn: 'Addis Ababa Central Working Capital Turnover',
      titleAm: 'የአዲስ አበባ ማዕከላዊ ቅርንጫፍ የካፒታል ቅልጥፍና',
      weightPercent: 25,
      parentObjectiveId: 'BSC-OBJ-1',
      parentObjectiveCode: 'GD-FIN-01',
      ownerNameEn: employees[2].fullNameEn,
      kpiCode: 'KPI-001',
      kpiNameEn: 'Working Capital Utilization',
      kpiNameAm: 'የሥራ ካፒታል አጠቃቀም',
      measurementType: 'Percentage',
      polarity: 'Positive',
      unit: '%',
      q1Target: 90,
      q1Actual: 88,
      q2Target: 92,
      q2Actual: 91,
      q3Target: 94,
      q3Actual: 93,
      q4Target: 96,
      q4Actual: 0,
      scorePercent: 98.5,
      status: 'Approved',
    },
  ];

  const cascadeLinks: CascadeAlignmentLink[] = [
    {
      id: 'CAS-001',
      periodId: 'PER-2019-EC',
      parentObjectiveId: 'BSC-OBJ-2',
      parentObjectiveCode: 'GD-CUS-01',
      parentObjectiveTitleEn: 'Ensure Uninterrupted Vital Commodity Availability Across 19 Branches',
      parentOrgUnitId: 'ORG-GD',
      parentOrgUnitNameEn: 'Office of the General Director',
      parentTier: 1,
      childOrgUnitId: 'ORG-DGD-OPS',
      childOrgUnitNameEn: 'Deputy General Director — Operations & Branches',
      childTier: 2,
      childObjectiveCode: 'DGD-CUS-01',
      childObjectiveTitleEn: 'Regional Branch Stock Continuity & Cold-Chain Distribution',
      perspective: 'Customer',
      allocatedWeightPercent: 30,
      alignmentStatus: 'Aligned',
      createdBy: 'shimelis.wagaw',
      createdAtGc: '2026-08-15T09:00:00.000Z',
    },
    {
      id: 'CAS-002',
      periodId: 'PER-2019-EC',
      parentObjectiveId: 'BSC-OBJ-2',
      parentObjectiveCode: 'GD-CUS-01',
      parentObjectiveTitleEn: 'Ensure Uninterrupted Vital Commodity Availability Across 19 Branches',
      parentOrgUnitId: 'ORG-EXEC-REG',
      parentOrgUnitNameEn: 'Regional Operations Coordination Executive',
      parentTier: 3,
      childOrgUnitId: 'ORG-BR-01',
      childOrgUnitNameEn: 'Addis Ababa Central Branch',
      childTier: 7,
      childObjectiveCode: 'BR01-CUS-01',
      childObjectiveTitleEn: 'Addis Ababa Regional Facility Line-Fill Excellence',
      perspective: 'Customer',
      allocatedWeightPercent: 30,
      alignmentStatus: 'Aligned',
      createdBy: 'shimelis.wagaw',
      createdAtGc: '2026-08-16T10:30:00.000Z',
    },
    {
      id: 'CAS-003',
      periodId: 'PER-2019-EC',
      parentObjectiveId: 'BSC-OBJ-3',
      parentObjectiveCode: 'GD-INT-01',
      parentObjectiveTitleEn: 'Reduce Procurement & Order Fulfillment Lead Time',
      parentOrgUnitId: 'ORG-DIR-SCM',
      parentOrgUnitNameEn: 'Supply Chain & Quantification Directorate',
      parentTier: 4,
      childOrgUnitId: 'ORG-BR-02',
      childOrgUnitNameEn: 'Adama Branch',
      childTier: 7,
      childObjectiveCode: 'BR02-INT-01',
      childObjectiveTitleEn: 'Adama Hub Dispatch Turnaround < 5 Days',
      perspective: 'InternalProcess',
      allocatedWeightPercent: 35,
      alignmentStatus: 'Aligned',
      createdBy: 'shimelis.wagaw',
      createdAtGc: '2026-08-18T11:15:00.000Z',
    },
    {
      id: 'CAS-004',
      periodId: 'PER-2019-EC',
      parentObjectiveId: 'BSC-OBJ-4',
      parentObjectiveCode: 'GD-LRN-01',
      parentObjectiveTitleEn: 'Accelerate Digital ERP & EPDMS Adoption Across 19 Branches',
      parentOrgUnitId: 'ORG-DIR-ICT',
      parentOrgUnitNameEn: 'ICT & Digital Performance Systems Directorate',
      parentTier: 4,
      childOrgUnitId: 'ORG-TM-ICT-1',
      childOrgUnitNameEn: 'Enterprise RBAC & Audit Systems Team',
      childTier: 6,
      childObjectiveCode: 'TM03-LRN-01',
      childObjectiveTitleEn: 'Zero-Downtime EPDMS Portal & Role Audit Rollout',
      perspective: 'LearningGrowth',
      allocatedWeightPercent: 15,
      alignmentStatus: 'Aligned',
      createdBy: 'shimelis.wagaw',
      createdAtGc: '2026-08-20T14:00:00.000Z',
    },
  ];

  const promotionNotifications: PromotionNotificationEntry[] = [
    {
      id: 'PNF-1001',
      candidateId: 'PROM-1004',
      employeeCode: employees[52].employeeCode,
      candidateNameEn: employees[52].fullNameEn,
      stage: 'FinalReview',
      recipientRoles: ['EnterpriseAdmin', 'HrGovernanceAdmin'],
      titleEn: 'Promotion Reached Final Review',
      titleAm: 'የዕድገት ጥያቄ የመጨረሻ ግምገማ ደረጃ ላይ ደርሷል',
      messageEn: `${employees[52].fullNameEn} (${employees[52].employeeCode}) advanced from HR Calibration to Final Review for ${employees[52].jobGrade} → G-15.`,
      messageAm: `${employees[52].fullNameAm} (${employees[52].employeeCode}) ወደ መጨረሻ የአመራር ግምገማ ደረጃ ገብተዋል።`,
      triggeredBy: 'abebe.bikila',
      triggeredAtGc: '2026-12-01T11:30:00.000Z',
      acknowledged: false,
    },
  ];

  const promotionCandidates: PromotionCandidate[] = [
    {
      id: 'PROM-1004',
      employeeId: employees[52].id,
      employeeCode: employees[52].employeeCode,
      fullNameEn: employees[52].fullNameEn,
      fullNameAm: employees[52].fullNameAm,
      branchNameEn: employees[52].branchNameEn,
      orgUnitNameEn: employees[52].orgUnitNameEn,
      currentJobTitleEn: employees[52].jobTitleEn,
      currentGrade: employees[52].jobGrade,
      currentGrossSalaryEtb: employees[52].grossSalaryEtb,
      proposedJobTitleEn: 'Lead Quality & Cold-Chain Specialist',
      proposedGrade: 'G-15',
      proposedGrossSalaryEtb: employees[52].grossSalaryEtb + 7500,
      appraisalScore: 95.8,
      ratingTierCode: 'A+',
      tasksCompleted: 16,
      tasksAssigned: 16,
      taskScorePercent: 100,
      justification: 'Achieved 100% cold-chain audit compliance across 16 tasks and led regional QA SOP standardization.',
      status: 'FinalReview',
      workflowStage: 'FinalReview',
      stageHistory: [
        {
          timestampGc: '2026-11-20T08:30:00.000Z',
          fromStage: null,
          toStage: 'Nominated',
          action: 'Submitted',
          actor: employees[5].fullNameEn,
          remarks: 'Nominated based on Q1–Q2 appraisal score and verified task completion.',
        },
        {
          timestampGc: '2026-11-24T10:15:00.000Z',
          fromStage: 'Nominated',
          toStage: 'SupervisorVerification',
          action: 'Advanced',
          actor: 'tigist.mekonnen',
          remarks: 'Branch supervisor verified all 16 cold-chain deliverables.',
        },
        {
          timestampGc: '2026-11-28T14:00:00.000Z',
          fromStage: 'SupervisorVerification',
          toStage: 'HrCalibration',
          action: 'Advanced',
          actor: 'abebe.bikila',
          remarks: 'Validated under Top 20% A+ calibration pool.',
        },
        {
          timestampGc: '2026-12-01T11:30:00.000Z',
          fromStage: 'HrCalibration',
          toStage: 'FinalReview',
          action: 'Advanced',
          actor: 'abebe.bikila',
          remarks: 'Salary grade G-15 budget confirmed; routed to General Director Final Review.',
        },
      ],
      notificationsSent: [promotionNotifications[0]],
      nominatedBy: employees[5].fullNameEn,
      nominatedAtGc: '2026-11-20T08:30:00.000Z',
      effectiveDateGc: '2027-01-01',
    },
    {
      id: 'PROM-1001',
      employeeId: employees[25].id,
      employeeCode: employees[25].employeeCode,
      fullNameEn: employees[25].fullNameEn,
      fullNameAm: employees[25].fullNameAm,
      branchNameEn: employees[25].branchNameEn,
      orgUnitNameEn: employees[25].orgUnitNameEn,
      currentJobTitleEn: employees[25].jobTitleEn,
      currentGrade: employees[25].jobGrade,
      currentGrossSalaryEtb: employees[25].grossSalaryEtb,
      proposedJobTitleEn: 'Senior Supply Chain Lead',
      proposedGrade: 'G-14',
      proposedGrossSalaryEtb: employees[25].grossSalaryEtb + 6500,
      appraisalScore: 95.4,
      ratingTierCode: 'A+',
      tasksCompleted: 14,
      tasksAssigned: 14,
      taskScorePercent: 100,
      justification: 'Completed 100% of assigned Q1-Q2 cold-chain optimization tasks ahead of SLA with Top 20% A+ calibration.',
      status: 'UnderReview',
      workflowStage: 'HrCalibration',
      stageHistory: [
        {
          timestampGc: '2026-11-26T09:15:00.000Z',
          fromStage: null,
          toStage: 'Nominated',
          action: 'Submitted',
          actor: employees[2].fullNameEn,
          remarks: 'Submitted branch merit nomination.',
        },
        {
          timestampGc: '2026-11-28T09:45:00.000Z',
          fromStage: 'Nominated',
          toStage: 'SupervisorVerification',
          action: 'Advanced',
          actor: 'tigist.mekonnen',
          remarks: 'Task outcomes confirmed by branch head.',
        },
        {
          timestampGc: '2026-11-30T13:20:00.000Z',
          fromStage: 'SupervisorVerification',
          toStage: 'HrCalibration',
          action: 'Advanced',
          actor: 'abebe.bikila',
          remarks: 'In HR Calibration review before Final Review dispatch.',
        },
      ],
      notificationsSent: [],
      nominatedBy: employees[2].fullNameEn,
      nominatedAtGc: '2026-11-26T09:15:00.000Z',
      effectiveDateGc: '2027-01-01',
    },
    {
      id: 'PROM-1002',
      employeeId: employees[34].id,
      employeeCode: employees[34].employeeCode,
      fullNameEn: employees[34].fullNameEn,
      fullNameAm: employees[34].fullNameAm,
      branchNameEn: employees[34].branchNameEn,
      orgUnitNameEn: employees[34].orgUnitNameEn,
      currentJobTitleEn: employees[34].jobTitleEn,
      currentGrade: employees[34].jobGrade,
      currentGrossSalaryEtb: employees[34].grossSalaryEtb,
      proposedJobTitleEn: 'Principal Performance & M&E Specialist',
      proposedGrade: 'G-15',
      proposedGrossSalaryEtb: employees[34].grossSalaryEtb + 7200,
      appraisalScore: 93.8,
      ratingTierCode: 'A+',
      tasksCompleted: 12,
      tasksAssigned: 12,
      taskScorePercent: 100,
      justification: 'Delivered zero-error regional BSC cascade across 3 branch sub-teams and mentored 8 junior officers.',
      status: 'Nominated',
      workflowStage: 'Nominated',
      stageHistory: [
        {
          timestampGc: '2026-11-29T14:20:00.000Z',
          fromStage: null,
          toStage: 'Nominated',
          action: 'Submitted',
          actor: employees[3].fullNameEn,
          remarks: 'Initial nomination awaiting Supervisor Verification.',
        },
      ],
      notificationsSent: [],
      nominatedBy: employees[3].fullNameEn,
      nominatedAtGc: '2026-11-29T14:20:00.000Z',
      effectiveDateGc: '2027-01-01',
    },
    {
      id: 'PROM-1003',
      employeeId: employees[42].id,
      employeeCode: employees[42].employeeCode,
      fullNameEn: employees[42].fullNameEn,
      fullNameAm: employees[42].fullNameAm,
      branchNameEn: employees[42].branchNameEn,
      orgUnitNameEn: employees[42].orgUnitNameEn,
      currentJobTitleEn: employees[42].jobTitleEn,
      currentGrade: employees[42].jobGrade,
      currentGrossSalaryEtb: employees[42].grossSalaryEtb,
      proposedJobTitleEn: 'Regional Branch Operations Manager',
      proposedGrade: 'G-15',
      proposedGrossSalaryEtb: employees[42].grossSalaryEtb + 8000,
      appraisalScore: 96.2,
      ratingTierCode: 'A+',
      tasksCompleted: 15,
      tasksAssigned: 15,
      taskScorePercent: 100,
      justification: 'Reduced branch dispatch turnaround from 7.2 days to 4.1 days across 15 consecutive performance tasks.',
      status: 'Approved',
      workflowStage: 'Approved',
      stageHistory: [
        {
          timestampGc: '2026-11-18T10:00:00.000Z',
          fromStage: null,
          toStage: 'Nominated',
          action: 'Submitted',
          actor: employees[4].fullNameEn,
          remarks: 'Submitted regional manager promotion case.',
        },
        {
          timestampGc: '2026-11-19T12:00:00.000Z',
          fromStage: 'Nominated',
          toStage: 'SupervisorVerification',
          action: 'Advanced',
          actor: 'tigist.mekonnen',
          remarks: 'Verified 15/15 dispatch KPIs.',
        },
        {
          timestampGc: '2026-11-20T14:00:00.000Z',
          fromStage: 'SupervisorVerification',
          toStage: 'HrCalibration',
          action: 'Advanced',
          actor: 'abebe.bikila',
          remarks: 'HR Calibration cleared Top 20% slot.',
        },
        {
          timestampGc: '2026-11-21T09:00:00.000Z',
          fromStage: 'HrCalibration',
          toStage: 'FinalReview',
          action: 'Advanced',
          actor: 'abebe.bikila',
          remarks: 'Escalated for General Director final approval.',
        },
        {
          timestampGc: '2026-11-22T15:40:00.000Z',
          fromStage: 'FinalReview',
          toStage: 'Approved',
          action: 'FinalApproved',
          actor: 'shimelis.wagaw',
          remarks: 'Approved by HR Calibration Committee under 20-70-10 Top 20% merit advancement.',
        },
      ],
      notificationsSent: [],
      nominatedBy: employees[4].fullNameEn,
      nominatedAtGc: '2026-11-18T10:00:00.000Z',
      effectiveDateGc: '2026-12-01',
      decisionBy: 'shimelis.wagaw',
      decisionRemarks: 'Approved by HR Calibration Committee under 20-70-10 Top 20% merit advancement.',
      decisionAtGc: '2026-11-22T15:40:00.000Z',
    },
  ];

  // 10. BSC Employee Result Acceptance & Complaint Resolution Cases
  const nowMs = Date.now();
  const hoursFromNow = (hrs: number) => new Date(nowMs + hrs * 3600 * 1000).toISOString();
  const hoursAgo = (hrs: number) => new Date(nowMs - hrs * 3600 * 1000).toISOString();

  const bscEmployeeResults: BscEmployeeResult[] = [
    {
      id: 'RES-2019-EMP97',
      employeeId: employees[96].id,
      employeeCode: employees[96].employeeCode,
      employeeNameEn: employees[96].fullNameEn,
      employeeNameAm: employees[96].fullNameAm,
      jobTitleEn: employees[96].jobTitleEn,
      jobGrade: employees[96].jobGrade,
      orgUnitId: employees[96].orgUnitId,
      orgUnitNameEn: employees[96].orgUnitNameEn,
      branchId: employees[96].branchId,
      branchNameEn: employees[96].branchNameEn,
      periodId: 'PER-2019-EC',
      periodCode: 'FY-2019-EC',
      periodNameEn: 'FY 2019 EC — H1 Appraisal Cycle',
      periodNameAm: 'የ2019 ዓ.ም — የመጀመሪያ መንፈቅ ዓመት ግምገማ',
      overallScore: 86.4,
      ratingTierCode: 'B+',
      perspectiveBreakdown: [
        { perspective: 'Financial', labelEn: 'Financial', labelAm: 'ፋይናንስ', weightPercent: 20, scorePercent: 89.0 },
        { perspective: 'Customer', labelEn: 'Customer', labelAm: 'ደንበኛ', weightPercent: 25, scorePercent: 84.5 },
        { perspective: 'InternalProcess', labelEn: 'Internal Process', labelAm: 'የውስጥ ሂደት', weightPercent: 35, scorePercent: 85.2 },
        { perspective: 'LearningGrowth', labelEn: 'Learning & Growth', labelAm: 'መማር እና ዕድገት', weightPercent: 20, scorePercent: 88.5 },
      ],
      supervisorId: employees[14].id,
      supervisorNameEn: employees[14].fullNameEn,
      higherSupervisorId: employees[0].id,
      higherSupervisorNameEn: employees[0].fullNameEn,
      publishedAtGc: hoursAgo(12),
      responseDeadlineGc: hoursFromNow(36),
      status: 'Pending',
      automaticallyAccepted: false,
      complaintStage: 'None',
      supervisorNotified: false,
      timeline: [
        {
          id: 'TL-101',
          timestampGc: hoursAgo(12),
          stage: 'Published',
          actorName: employees[14].fullNameEn,
          actorRole: 'Department Supervisor',
          actionLabelEn: 'Published FY 2019 EC H1 BSC Evaluation Result (86.4%)',
          actionLabelAm: 'የ2019 ዓ.ም የመጀመሪያ መንፈቅ ዓመት የBSC ውጤት (86.4%) ተለቋል',
          comment: 'Awaiting employee acceptance or formal complaint within the 48-hour response window.',
        },
      ],
    },
    {
      id: 'RES-2019-EMP01',
      employeeId: employees[0].id,
      employeeCode: employees[0].employeeCode,
      employeeNameEn: employees[0].fullNameEn,
      employeeNameAm: employees[0].fullNameAm,
      jobTitleEn: employees[0].jobTitleEn,
      jobGrade: employees[0].jobGrade,
      orgUnitId: employees[0].orgUnitId,
      orgUnitNameEn: employees[0].orgUnitNameEn,
      branchId: employees[0].branchId,
      branchNameEn: employees[0].branchNameEn,
      periodId: 'PER-2019-EC',
      periodCode: 'FY-2019-EC',
      periodNameEn: 'FY 2019 EC — H1 Appraisal Cycle',
      periodNameAm: 'የ2019 ዓ.ም — የመጀመሪያ መንፈቅ ዓመት ግምገማ',
      overallScore: 91.8,
      ratingTierCode: 'A',
      perspectiveBreakdown: [
        { perspective: 'Financial', labelEn: 'Financial', labelAm: 'ፋይናንስ', weightPercent: 20, scorePercent: 93.4 },
        { perspective: 'Customer', labelEn: 'Customer', labelAm: 'ደንበኛ', weightPercent: 25, scorePercent: 90.2 },
        { perspective: 'InternalProcess', labelEn: 'Internal Process', labelAm: 'የውስጥ ሂደት', weightPercent: 35, scorePercent: 92.5 },
        { perspective: 'LearningGrowth', labelEn: 'Learning & Growth', labelAm: 'መማር እና ዕድገት', weightPercent: 20, scorePercent: 91.0 },
      ],
      supervisorId: employees[1].id,
      supervisorNameEn: employees[1].fullNameEn,
      higherSupervisorId: employees[0].id,
      higherSupervisorNameEn: employees[0].fullNameEn,
      publishedAtGc: hoursAgo(6),
      responseDeadlineGc: hoursFromNow(42),
      status: 'Pending',
      automaticallyAccepted: false,
      complaintStage: 'None',
      supervisorNotified: false,
      timeline: [
        {
          id: 'TL-102',
          timestampGc: hoursAgo(6),
          stage: 'Published',
          actorName: 'Executive Calibration Board',
          actorRole: 'HR Governance',
          actionLabelEn: 'Published FY 2019 EC H1 BSC Evaluation Result (91.8%)',
          actionLabelAm: 'የ2019 ዓ.ም የBSC ውጤት (91.8%) ተለቋል',
        },
      ],
    },
    {
      id: 'RES-2019-EMP18',
      employeeId: employees[18].id,
      employeeCode: employees[18].employeeCode,
      employeeNameEn: employees[18].fullNameEn,
      employeeNameAm: employees[18].fullNameAm,
      jobTitleEn: employees[18].jobTitleEn,
      jobGrade: employees[18].jobGrade,
      orgUnitId: employees[18].orgUnitId,
      orgUnitNameEn: employees[18].orgUnitNameEn,
      branchId: employees[18].branchId,
      branchNameEn: employees[18].branchNameEn,
      periodId: 'PER-2019-EC',
      periodCode: 'FY-2019-EC',
      periodNameEn: 'FY 2019 EC — H1 Appraisal Cycle',
      periodNameAm: 'የ2019 ዓ.ም — የመጀመሪያ መንፈቅ ዓመት ግምገማ',
      overallScore: 76.2,
      ratingTierCode: 'B',
      perspectiveBreakdown: [
        { perspective: 'Financial', labelEn: 'Financial', labelAm: 'ፋይናንስ', weightPercent: 20, scorePercent: 81.0 },
        { perspective: 'Customer', labelEn: 'Customer', labelAm: 'ደንበኛ', weightPercent: 25, scorePercent: 78.0 },
        { perspective: 'InternalProcess', labelEn: 'Internal Process', labelAm: 'የውስጥ ሂደት', weightPercent: 35, scorePercent: 71.5 },
        { perspective: 'LearningGrowth', labelEn: 'Learning & Growth', labelAm: 'መማር እና ዕድገት', weightPercent: 20, scorePercent: 77.5 },
      ],
      supervisorId: employees[2].id,
      supervisorNameEn: employees[2].fullNameEn,
      higherSupervisorId: employees[0].id,
      higherSupervisorNameEn: employees[0].fullNameEn,
      publishedAtGc: hoursAgo(26),
      responseDeadlineGc: hoursFromNow(22),
      respondedAtGc: hoursAgo(14),
      status: 'Rejected',
      automaticallyAccepted: false,
      complaintStage: 'WithSupervisor',
      rejectionReason:
        'Internal Process KPI-005 (Dispatch Cycle Time) omitted 4 approved emergency cold-chain exemption vouchers from Q2, pulling my score down from 87% to 71.5%. Supporting voucher IDs VCH-441 to VCH-444 are logged in the distribution register.',
      rejectedAtGc: hoursAgo(14),
      complaintResolutionDeadlineGc: hoursFromNow(34),
      supervisorNotified: true,
      timeline: [
        {
          id: 'TL-201',
          timestampGc: hoursAgo(26),
          stage: 'Published',
          actorName: employees[2].fullNameEn,
          actorRole: 'Branch Director',
          actionLabelEn: 'Published FY 2019 EC H1 BSC Evaluation Result (76.2%)',
          actionLabelAm: 'የBSC ውጤት (76.2%) ተለቋል',
        },
        {
          id: 'TL-202',
          timestampGc: hoursAgo(14),
          stage: 'WithSupervisor',
          actorName: employees[18].fullNameEn,
          actorRole: 'Employee',
          actionLabelEn: 'Rejected Result & Submitted Complaint (Supervisor Notified)',
          actionLabelAm: 'ውጤቱን አልተቀበለም እና ቅሬታ አቅርቧል',
          comment:
            'Internal Process KPI-005 (Dispatch Cycle Time) omitted 4 approved emergency cold-chain exemption vouchers from Q2, pulling my score down from 87% to 71.5%.',
        },
      ],
    },
    {
      id: 'RES-2019-EMP25',
      employeeId: employees[25].id,
      employeeCode: employees[25].employeeCode,
      employeeNameEn: employees[25].fullNameEn,
      employeeNameAm: employees[25].fullNameAm,
      jobTitleEn: employees[25].jobTitleEn,
      jobGrade: employees[25].jobGrade,
      orgUnitId: employees[25].orgUnitId,
      orgUnitNameEn: employees[25].orgUnitNameEn,
      branchId: employees[25].branchId,
      branchNameEn: employees[25].branchNameEn,
      periodId: 'PER-2019-EC',
      periodCode: 'FY-2019-EC',
      periodNameEn: 'FY 2019 EC — H1 Appraisal Cycle',
      periodNameAm: 'የ2019 ዓ.ም — የመጀመሪያ መንፈቅ ዓመት ግምገማ',
      overallScore: 73.5,
      ratingTierCode: 'C+',
      perspectiveBreakdown: [
        { perspective: 'Financial', labelEn: 'Financial', labelAm: 'ፋይናንስ', weightPercent: 20, scorePercent: 79.0 },
        { perspective: 'Customer', labelEn: 'Customer', labelAm: 'ደንበኛ', weightPercent: 25, scorePercent: 68.0 },
        { perspective: 'InternalProcess', labelEn: 'Internal Process', labelAm: 'የውስጥ ሂደት', weightPercent: 35, scorePercent: 72.0 },
        { perspective: 'LearningGrowth', labelEn: 'Learning & Growth', labelAm: 'መማር እና ዕድገት', weightPercent: 20, scorePercent: 77.5 },
      ],
      supervisorId: employees[3].id,
      supervisorNameEn: employees[3].fullNameEn,
      higherSupervisorId: employees[0].id,
      higherSupervisorNameEn: employees[0].fullNameEn,
      publishedAtGc: hoursAgo(80),
      responseDeadlineGc: hoursAgo(32),
      respondedAtGc: hoursAgo(62),
      status: 'Rejected',
      automaticallyAccepted: false,
      complaintStage: 'WithSupervisor',
      rejectionReason:
        'Customer perspective line-fill target did not account for national supplier shipment delay on 6 essential items during Meskerem–Tikimt, which affected all Adama distribution teams.',
      rejectedAtGc: hoursAgo(62),
      // Set SLA deadline in the past so automatic 2-working-day escalation is demonstrably enforced
      complaintResolutionDeadlineGc: hoursAgo(4),
      supervisorNotified: true,
      timeline: [
        {
          id: 'TL-301',
          timestampGc: hoursAgo(80),
          stage: 'Published',
          actorName: employees[3].fullNameEn,
          actorRole: 'Branch Director',
          actionLabelEn: 'Published FY 2019 EC H1 BSC Evaluation Result (73.5%)',
          actionLabelAm: 'የBSC ውጤት (73.5%) ተለቋል',
        },
        {
          id: 'TL-302',
          timestampGc: hoursAgo(62),
          stage: 'WithSupervisor',
          actorName: employees[25].fullNameEn,
          actorRole: 'Employee',
          actionLabelEn: 'Rejected Result & Submitted Complaint',
          actionLabelAm: 'ውጤቱን አልተቀበለም እና ቅሬታ አቅርቧል',
          comment:
            'Customer perspective line-fill target did not account for national supplier shipment delay on 6 essential items during Meskerem–Tikimt.',
        },
      ],
    },
    {
      id: 'RES-2019-EMP33',
      employeeId: employees[33].id,
      employeeCode: employees[33].employeeCode,
      employeeNameEn: employees[33].fullNameEn,
      employeeNameAm: employees[33].fullNameAm,
      jobTitleEn: employees[33].jobTitleEn,
      jobGrade: employees[33].jobGrade,
      orgUnitId: employees[33].orgUnitId,
      orgUnitNameEn: employees[33].orgUnitNameEn,
      branchId: employees[33].branchId,
      branchNameEn: employees[33].branchNameEn,
      periodId: 'PER-2018-EC',
      periodCode: 'FY-2018-EC',
      periodNameEn: 'FY 2018 EC — Annual Appraisal Cycle',
      periodNameAm: 'የ2018 ዓ.ም — ዓመታዊ የአፈጻጸም ግምገማ',
      overallScore: 88.9,
      ratingTierCode: 'A',
      perspectiveBreakdown: [
        { perspective: 'Financial', labelEn: 'Financial', labelAm: 'ፋይናንስ', weightPercent: 20, scorePercent: 90.0 },
        { perspective: 'Customer', labelEn: 'Customer', labelAm: 'ደንበኛ', weightPercent: 25, scorePercent: 89.2 },
        { perspective: 'InternalProcess', labelEn: 'Internal Process', labelAm: 'የውስጥ ሂደት', weightPercent: 35, scorePercent: 87.8 },
        { perspective: 'LearningGrowth', labelEn: 'Learning & Growth', labelAm: 'መማር እና ዕድገት', weightPercent: 20, scorePercent: 89.5 },
      ],
      supervisorId: employees[4].id,
      supervisorNameEn: employees[4].fullNameEn,
      higherSupervisorId: employees[0].id,
      higherSupervisorNameEn: employees[0].fullNameEn,
      publishedAtGc: hoursAgo(96),
      responseDeadlineGc: hoursAgo(24),
      status: 'Pending',
      automaticallyAccepted: false,
      complaintStage: 'None',
      supervisorNotified: false,
      timeline: [
        {
          id: 'TL-401',
          timestampGc: hoursAgo(96),
          stage: 'Published',
          actorName: employees[4].fullNameEn,
          actorRole: 'Branch Director',
          actionLabelEn: 'Published FY 2018 EC Annual BSC Evaluation Result (88.9%)',
          actionLabelAm: 'የ2018 ዓ.ም ዓመታዊ የBSC ውጤት (88.9%) ተለቋል',
        },
      ],
    },
    {
      id: 'RES-2018-EMP40',
      employeeId: employees[40].id,
      employeeCode: employees[40].employeeCode,
      employeeNameEn: employees[40].fullNameEn,
      employeeNameAm: employees[40].fullNameAm,
      jobTitleEn: employees[40].jobTitleEn,
      jobGrade: employees[40].jobGrade,
      orgUnitId: employees[40].orgUnitId,
      orgUnitNameEn: employees[40].orgUnitNameEn,
      branchId: employees[40].branchId,
      branchNameEn: employees[40].branchNameEn,
      periodId: 'PER-2018-EC',
      periodCode: 'FY-2018-EC',
      periodNameEn: 'FY 2018 EC — Annual Appraisal Cycle',
      periodNameAm: 'የ2018 ዓ.ም — ዓመታዊ የአፈጻጸም ግምገማ',
      overallScore: 79.4,
      revisedScore: 86.0,
      ratingTierCode: 'B+',
      perspectiveBreakdown: [
        { perspective: 'Financial', labelEn: 'Financial', labelAm: 'ፋይናንስ', weightPercent: 20, scorePercent: 82.0 },
        { perspective: 'Customer', labelEn: 'Customer', labelAm: 'ደንበኛ', weightPercent: 25, scorePercent: 78.5 },
        { perspective: 'InternalProcess', labelEn: 'Internal Process', labelAm: 'የውስጥ ሂደት', weightPercent: 35, scorePercent: 78.0 },
        { perspective: 'LearningGrowth', labelEn: 'Learning & Growth', labelAm: 'መማር እና ዕድገት', weightPercent: 20, scorePercent: 80.5 },
      ],
      supervisorId: employees[5].id,
      supervisorNameEn: employees[5].fullNameEn,
      higherSupervisorId: employees[0].id,
      higherSupervisorNameEn: employees[0].fullNameEn,
      publishedAtGc: hoursAgo(160),
      responseDeadlineGc: hoursAgo(112),
      respondedAtGc: hoursAgo(140),
      status: 'Escalated',
      automaticallyAccepted: false,
      complaintStage: 'FinalDecision',
      rejectionReason: 'Training completion credits from EPHI workshop were excluded prior to lock date.',
      rejectedAtGc: hoursAgo(140),
      complaintResolutionDeadlineGc: hoursAgo(92),
      supervisorDecision: 'Escalated',
      supervisorComment: 'Verified EPHI attendance certificate; escalating to General Director for final score recalibration approval.',
      supervisorActionBy: employees[5].fullNameEn,
      supervisorActionAtGc: hoursAgo(105),
      escalatedAtGc: hoursAgo(105),
      escalationReason: 'Supervisor requested Higher Supervisor authorization for post-lock score adjustment.',
      finalDecision: 'AgreedWithEmployee',
      finalDecisionComment: 'Verified EPHI training certificate and adjusted Learning & Growth KPI score; final composite score set to 86.0% (B+).',
      finalDecisionBy: employees[0].fullNameEn,
      finalDecisionAtGc: hoursAgo(80),
      supervisorNotified: true,
      timeline: [
        {
          id: 'TL-501',
          timestampGc: hoursAgo(160),
          stage: 'Published',
          actorName: employees[5].fullNameEn,
          actorRole: 'Branch Director',
          actionLabelEn: 'Published FY 2018 EC Annual BSC Result (79.4%)',
          actionLabelAm: 'የ2018 ዓ.ም የBSC ውጤት (79.4%) ተለቋል',
        },
        {
          id: 'TL-502',
          timestampGc: hoursAgo(140),
          stage: 'WithSupervisor',
          actorName: employees[40].fullNameEn,
          actorRole: 'Employee',
          actionLabelEn: 'Rejected Result & Submitted Complaint',
          actionLabelAm: 'ውጤቱን አልተቀበለም እና ቅሬታ አቅርቧል',
          comment: 'Training completion credits from EPHI workshop were excluded prior to lock date.',
        },
        {
          id: 'TL-503',
          timestampGc: hoursAgo(105),
          stage: 'Escalated',
          actorName: employees[5].fullNameEn,
          actorRole: 'Supervisor',
          actionLabelEn: 'Escalated to Higher Supervisor',
          actionLabelAm: 'ወደ ከፍተኛ ተቆጣጣሪ ተላልፏል',
          comment: 'Verified EPHI attendance certificate; escalating to General Director for final score recalibration approval.',
        },
        {
          id: 'TL-504',
          timestampGc: hoursAgo(80),
          stage: 'FinalDecision',
          actorName: employees[0].fullNameEn,
          actorRole: 'Higher Supervisor',
          actionLabelEn: 'Final Decision: Agreed with Employee (Adjusted Score 86.0%)',
          actionLabelAm: 'የመጨረሻ ውሳኔ፡ ከሰራተኛው ጋር ተስማምቷል (86.0%)',
          comment: 'Verified EPHI training certificate and adjusted Learning & Growth KPI score; final composite score set to 86.0% (B+).',
        },
      ],
    },
  ];

  const jobTitleSeeds: {
    code: string;
    titleEn: string;
    titleAm: string;
    grade: string;
    categoryEn: string;
    categoryAm: string;
    descriptionEn: string;
  }[] = [
    {
      code: 'JT-001',
      titleEn: 'Principal Enterprise System Architect',
      titleAm: 'ዋና የሲስተም አርክቴክት',
      grade: 'G-17',
      categoryEn: 'ICT & Digital Systems',
      categoryAm: 'አይሲቲ እና ዲጂታል ሲስተሞች',
      descriptionEn: 'Designs enterprise ERP/EPDMS architecture, RBAC controls, and national integrations.',
    },
    {
      code: 'JT-002',
      titleEn: 'Branch Director',
      titleAm: 'የቅርንጫፍ ዳይሬክተር',
      grade: 'G-16',
      categoryEn: 'Executive & Branch Leadership',
      categoryAm: 'የአመራር እና ቅርንጫፍ አስተዳደር',
      descriptionEn: 'Leads one of 19 regional/central branches with full operational and BSC accountability.',
    },
    ...JOB_TITLES.map((jt, idx) => {
      const cat: [string, string] =
        jt[0].includes('Supply') || jt[0].includes('Warehouse') || jt[0].includes('Procurement') || jt[0].includes('Branch')
          ? ['Supply Chain & Operations', 'አቅርቦት ሰንሰለት እና ኦፕሬሽን']
          : jt[0].includes('HR') || jt[0].includes('Performance') || jt[0].includes('Planning')
          ? ['Strategy, HR & Performance', 'ስትራቴጂ፣ ሰው ሀብት እና አፈጻጸም']
          : jt[0].includes('Finance')
          ? ['Finance & Treasury', 'ፋይናንስ እና ግምጃ ቤት']
          : jt[0].includes('Quality')
          ? ['Quality Assurance & Lab', 'ጥራት ማረጋገጫ']
          : ['ICT & Digital Systems', 'አይሲቲ እና ዲጂታል ሲስተሞች'];
      return {
        code: `JT-${String(idx + 3).padStart(3, '0')}`,
        titleEn: jt[0],
        titleAm: jt[1],
        grade: jt[2],
        categoryEn: cat[0],
        categoryAm: cat[1],
        descriptionEn: `Standardized civil-service role for ${jt[0]} (${jt[2]}).`,
      };
    }),
  ];

  const jobTitles: JobTitleDefinition[] = jobTitleSeeds.map((seed) => {
    const gradeNum = Number(seed.grade.replace(/\D/g, '')) || 10;
    const minSalaryEtb = 11500 + (gradeNum - 10) * 3200;
    const maxSalaryEtb = minSalaryEtb + 4200;
    const incumbentCount = employees.filter((e) => e.jobTitleEn === seed.titleEn).length;
    return {
      id: seed.code,
      code: seed.code,
      titleEn: seed.titleEn,
      titleAm: seed.titleAm,
      jobGrade: seed.grade,
      categoryEn: seed.categoryEn,
      categoryAm: seed.categoryAm,
      minSalaryEtb,
      maxSalaryEtb,
      incumbentCount,
      active: true,
      descriptionEn: seed.descriptionEn,
      updatedAtGc: nowIso,
    };
  });

  // =========================================================================
  // 14. Repository-Aligned Collections (Strategy Maps, KPIs, Appraisals, PIP, 360, Experience, Analytics, Ops)
  // =========================================================================
  const strategyMaps: StrategyMap[] = [
    {
      id: 'SM-2019-HQ',
      code: 'SM-EPSS-2019',
      titleEn: 'EPSS National Health Supply Strategy Map (2019 EC)',
      titleAm: 'የኢትዮጵያ መድኃኒት አቅርቦት አገልግሎት ስትራቴጂ ካርታ',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-GD',
      orgUnitNameEn: 'Office of the General Director',
      descriptionEn: 'Enterprise-wide cause-and-effect BSC map governing all 19 branches and HQ directorates.',
      status: 'Active',
      perspectiveWeights: { Financial: 20, Customer: 30, InternalProcess: 35, LearningGrowth: 15 },
      updatedAtGc: nowIso,
    },
    {
      id: 'SM-2019-BR01',
      code: 'SM-BR01-2019',
      titleEn: 'Addis Ababa Central Branch Operational Map',
      titleAm: 'የአዲስ አበባ ማዕከላዊ ቅርንጫፍ ስትራቴጂ ካርታ',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-BR-01',
      orgUnitNameEn: 'Addis Ababa Central Branch',
      descriptionEn: 'Regional fulfillment, cold-chain uptime, and customer satisfaction alignment map.',
      status: 'Active',
      perspectiveWeights: { Financial: 20, Customer: 30, InternalProcess: 35, LearningGrowth: 15 },
      updatedAtGc: nowIso,
    },
  ];

  const causeEffectLinks: CauseEffectLink[] = [
    {
      id: 'CE-01',
      strategyMapId: 'SM-2019-HQ',
      sourceObjectiveId: scorecardObjectives[3]?.id || 'BSC-OBJ-4',
      sourceObjectiveCode: scorecardObjectives[3]?.code || 'OBJ-LG-01',
      sourcePerspective: 'LearningGrowth',
      targetObjectiveId: scorecardObjectives[2]?.id || 'BSC-OBJ-3',
      targetObjectiveCode: scorecardObjectives[2]?.code || 'OBJ-IP-01',
      targetPerspective: 'InternalProcess',
      hypothesisEn: 'Digital ERP literacy & staff capability drives cold-chain SLA adherence and cycle-time speed.',
    },
    {
      id: 'CE-02',
      strategyMapId: 'SM-2019-HQ',
      sourceObjectiveId: scorecardObjectives[2]?.id || 'BSC-OBJ-3',
      sourceObjectiveCode: scorecardObjectives[2]?.code || 'OBJ-IP-01',
      sourcePerspective: 'InternalProcess',
      targetObjectiveId: scorecardObjectives[1]?.id || 'BSC-OBJ-2',
      targetObjectiveCode: scorecardObjectives[1]?.code || 'OBJ-CU-01',
      targetPerspective: 'Customer',
      hypothesisEn: 'Higher warehouse fulfillment efficiency increases health-facility essential medicine availability.',
    },
    {
      id: 'CE-03',
      strategyMapId: 'SM-2019-HQ',
      sourceObjectiveId: scorecardObjectives[1]?.id || 'BSC-OBJ-2',
      sourceObjectiveCode: scorecardObjectives[1]?.code || 'OBJ-CU-01',
      sourcePerspective: 'Customer',
      targetObjectiveId: scorecardObjectives[0]?.id || 'BSC-OBJ-1',
      targetObjectiveCode: scorecardObjectives[0]?.code || 'OBJ-FIN-01',
      targetPerspective: 'Financial',
      hypothesisEn: 'Reliable delivery reduces emergency procurement waste and optimizes budget utilization.',
    },
  ];

  const kpiTrackingSubmissions: KpiTrackingSubmission[] = scorecardObjectives.slice(0, 6).map((obj, idx) => ({
    id: `KTR-${1001 + idx}`,
    objectiveId: obj.id,
    kpiCode: obj.kpiCode,
    kpiNameEn: obj.kpiNameEn,
    orgUnitId: obj.orgUnitId,
    orgUnitNameEn: obj.orgUnitNameEn,
    quarter: idx % 2 === 0 ? 'Q1' : 'Q2',
    targetValue: idx % 2 === 0 ? obj.q1Target : obj.q2Target,
    actualValue: idx % 2 === 0 ? obj.q1Actual : obj.q2Actual,
    achievementPercent: obj.scorePercent || 91.5,
    ratingScore: (obj.scorePercent || 91.5) >= 92 ? 5 : 4,
    status: idx < 2 ? 'Approved' : idx === 2 ? 'Submitted' : 'Approved',
    evidenceFileName: `evidence_${obj.kpiCode.toLowerCase()}_q${idx % 2 === 0 ? 1 : 2}.pdf`,
    submittedBy: employees[(idx + 2) % employees.length].fullNameEn,
    submittedAtGc: '2026-11-28T09:15:00.000Z',
    reviewedBy: idx === 2 ? undefined : 'shimelis.wagaw',
    reviewRemarks: idx === 2 ? undefined : 'Verified against branch warehouse telemetry.',
  }));

  const initiatives: StrategicInitiative[] = [
    {
      id: 'INIT-01',
      code: 'STR-INIT-01',
      titleEn: 'National Cold-Chain IoT Telemetry Rollout',
      titleAm: 'ብሔራዊ የቀዝቃዛ ሰንሰለት IoT ክትትል ፕሮጀክት',
      objectiveId: scorecardObjectives[2]?.id || 'BSC-OBJ-3',
      objectiveCode: scorecardObjectives[2]?.code || 'OBJ-IP-01',
      orgUnitId: 'ORG-DIR-OPS',
      orgUnitNameEn: 'Regional Operations Coordination',
      ownerNameEn: employees[1].fullNameEn,
      budgetEtb: 14500000,
      progressPercent: 72,
      startDateGc: '2026-07-15',
      endDateGc: '2027-04-30',
      approvalStatus: 'Approved',
      actionPlans: [
        { id: 'AP-01', titleEn: 'Install temperature sensors across 19 hubs', ownerNameEn: 'ICT & Facilities Team', dueDateGc: '2026-12-30', status: 'Completed' },
        { id: 'AP-02', titleEn: 'Integrate real-time alert thresholds with EPDMS', ownerNameEn: 'Systems Architecture', dueDateGc: '2027-02-28', status: 'InProgress' },
      ],
    },
    {
      id: 'INIT-02',
      code: 'STR-INIT-02',
      titleEn: 'Last-Mile Branch Fleet Dispatch Optimization',
      titleAm: 'የቅርንጫፍ ስርጭት ተሽከርካሪዎች ማሻሻያ',
      objectiveId: scorecardObjectives[1]?.id || 'BSC-OBJ-2',
      objectiveCode: scorecardObjectives[1]?.code || 'OBJ-CU-01',
      orgUnitId: 'ORG-BR-01',
      orgUnitNameEn: 'Addis Ababa Central Branch',
      ownerNameEn: employees[2].fullNameEn,
      budgetEtb: 8200000,
      progressPercent: 48,
      startDateGc: '2026-09-01',
      endDateGc: '2027-06-15',
      approvalStatus: 'PendingApproval',
      actionPlans: [
        { id: 'AP-03', titleEn: 'Route optimization baseline audit for 6 regional corridors', ownerNameEn: 'Logistics Unit', dueDateGc: '2027-01-15', status: 'InProgress' },
      ],
    },
  ];

  const strategicRisks: StrategicRisk[] = [
    {
      id: 'RSK-01',
      code: 'RISK-SC-01',
      titleEn: 'Port Clearance Delays for Essential Pharmaceuticals',
      objectiveId: scorecardObjectives[1]?.id || 'BSC-OBJ-2',
      objectiveCode: scorecardObjectives[1]?.code || 'OBJ-CU-01',
      orgUnitId: 'ORG-DIR-OPS',
      orgUnitNameEn: 'Regional Operations Coordination',
      likelihood: 4,
      impact: 5,
      riskScore: 20,
      mitigationPlanEn: 'Maintain 45-day buffer stock across Addis, Adama, and Dire Dawa hubs and pre-clear customs manifests.',
      ownerNameEn: employees[1].fullNameEn,
      status: 'Mitigating',
      updatedAtGc: nowIso,
    },
    {
      id: 'RSK-02',
      code: 'RISK-HR-02',
      titleEn: 'High Turnover of Cold-Chain Biomedical Technicians',
      objectiveId: scorecardObjectives[3]?.id || 'BSC-OBJ-4',
      objectiveCode: scorecardObjectives[3]?.code || 'OBJ-LG-01',
      orgUnitId: 'ORG-DIR-HR',
      orgUnitNameEn: 'Human Capital & Performance Management',
      likelihood: 3,
      impact: 4,
      riskScore: 12,
      mitigationPlanEn: 'Link technical certification milestones to fast-track Candidate Promotion & retention allowances.',
      ownerNameEn: employees[3].fullNameEn,
      status: 'Open',
      updatedAtGc: nowIso,
    },
  ];

  const appraisals: EmployeeAppraisal[] = employees.slice(4, 14).map((emp, idx) => {
    const kpiScore = Number((emp.latestAppraisalScore || 86).toFixed(1));
    const compScore = Number((Math.min(99, kpiScore - 2 + (idx % 5))).toFixed(1));
    const finalScore = Number((kpiScore * 0.7 + compScore * 0.3).toFixed(1));
    const band: EmployeeAppraisal['ratingBand'] = finalScore >= 90 ? 'Top20' : finalScore >= 75 ? 'Core70' : 'Bottom10';
    return {
      id: `APR-2019-${idx + 1}`,
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      employeeNameEn: emp.fullNameEn,
      employeeNameAm: emp.fullNameAm,
      orgUnitId: emp.orgUnitId,
      orgUnitNameEn: emp.orgUnitNameEn,
      periodId: 'PER-2019-EC',
      periodCode: 'FY-2019-EC',
      kpiScorePercent: kpiScore,
      competencyScorePercent: compScore,
      finalScorePercent: finalScore,
      ratingBand: band,
      supervisorRemarks: 'Demonstrated strong quarterly delivery and adherence to service turnaround SLAs.',
      evaluatorName: emp.supervisorNameEn || 'Unit Supervisor',
      secondLineApproverName: idx < 5 ? 'Dr. Abdulkadir Gelgelo' : undefined,
      status: idx < 5 ? 'SecondLineApproved' : 'Evaluated',
      evaluatedAtGc: '2026-11-30T14:00:00.000Z',
    };
  });

  const pipPlans: PipPlan[] = [
    {
      id: 'PIP-2019-01',
      employeeId: employees[18].id,
      employeeCode: employees[18].employeeCode,
      employeeNameEn: employees[18].fullNameEn,
      orgUnitId: employees[18].orgUnitId,
      orgUnitNameEn: employees[18].orgUnitNameEn,
      supervisorNameEn: employees[18].supervisorNameEn || 'Unit Supervisor',
      periodLabel: 'FY 2019 EC · H1',
      deficiencySummary: 'Q1 warehouse dispatch accuracy dropped to 68.4% against 92% branch SLA.',
      coachingObjective: 'Complete cold-chain SOP retraining and maintain >= 90% dispatch accuracy over 90 days.',
      slaDeadlineGc: new Date(Date.now() + 2.5 * 86400000).toISOString(),
      status: 'PendingAcknowledgement',
      createdAtGc: new Date(Date.now() - 1.5 * 86400000).toISOString(),
    },
    {
      id: 'PIP-2019-02',
      employeeId: employees[22].id,
      employeeCode: employees[22].employeeCode,
      employeeNameEn: employees[22].fullNameEn,
      orgUnitId: employees[22].orgUnitId,
      orgUnitNameEn: employees[22].orgUnitNameEn,
      supervisorNameEn: employees[22].supervisorNameEn || 'Unit Supervisor',
      periodLabel: 'FY 2019 EC · H1',
      deficiencySummary: 'Delayed monthly inventory reconciliation submissions in Q1.',
      coachingObjective: 'Submit verified stock reconciliations within 3 working days of month-end for 3 consecutive months.',
      slaDeadlineGc: '2026-11-28T17:00:00.000Z',
      acknowledgedAtGc: '2026-11-26T10:20:00.000Z',
      status: 'Acknowledged',
      createdAtGc: '2026-11-24T09:00:00.000Z',
    },
  ];

  const feedback360Cycles: Feedback360Cycle[] = [
    {
      id: 'F360-01',
      titleEn: 'FY 2019 Branch Leadership 360° Review',
      periodCode: 'FY-2019-EC',
      subjectEmployeeId: employees[2].id,
      subjectEmployeeNameEn: employees[2].fullNameEn,
      orgUnitNameEn: 'Addis Ababa Central Branch',
      dueDateGc: '2026-12-20',
      status: 'Active',
      responsesCount: 3,
      avgRating: 4.4,
    },
    {
      id: 'F360-02',
      titleEn: 'FY 2019 Directorate Peer & Team Feedback',
      periodCode: 'FY-2019-EC',
      subjectEmployeeId: employees[3].id,
      subjectEmployeeNameEn: employees[3].fullNameEn,
      orgUnitNameEn: 'Human Capital & Performance Management',
      dueDateGc: '2026-12-22',
      status: 'Active',
      responsesCount: 2,
      avgRating: 4.2,
    },
  ];

  const feedback360Responses: Feedback360Response[] = [
    {
      id: 'F360R-01',
      cycleId: 'F360-01',
      raterRole: 'Peer',
      leadershipScore: 4.5,
      collaborationScore: 4.6,
      executionScore: 4.3,
      strengthsComment: 'Proactive coordination across regional branches during emergency vaccine dispatch.',
      improvementComment: 'Share weekly dispatch bottleneck dashboards earlier with procurement teams.',
      submittedAtGc: '2026-11-29T11:30:00.000Z',
    },
    {
      id: 'F360R-02',
      cycleId: 'F360-01',
      raterRole: 'Subordinate',
      leadershipScore: 4.4,
      collaborationScore: 4.5,
      executionScore: 4.2,
      strengthsComment: 'Provides clear BSC quarterly priorities and supportive coaching.',
      improvementComment: 'Allocate additional time for monthly 1:1 career development reviews.',
      submittedAtGc: '2026-11-30T15:10:00.000Z',
    },
  ];

  const epdmsCheckIns: EpdmsMonthlyCheckIn[] = [
    {
      id: 'EPDMS-01',
      employeeId: employees[5].id,
      employeeNameEn: employees[5].fullNameEn,
      orgUnitNameEn: employees[5].orgUnitNameEn,
      monthLabel: 'Hidar 2019 EC',
      keyDeliverablesEn: 'Completed Q2 cold-chain calibration audit across 14 regional storage units.',
      coachingFeedbackEn: 'Strong technical execution; prioritize documenting preventive maintenance SOPs.',
      progressPercent: 92,
      signedByEmployee: true,
      signedBySupervisor: true,
      recordedAtGc: '2026-11-29T08:40:00.000Z',
    },
    {
      id: 'EPDMS-02',
      employeeId: employees[6].id,
      employeeNameEn: employees[6].fullNameEn,
      orgUnitNameEn: employees[6].orgUnitNameEn,
      monthLabel: 'Hidar 2019 EC',
      keyDeliverablesEn: 'Streamlined hospital requisition verification turnaround from 48h to 26h.',
      coachingFeedbackEn: 'Awaiting supervisor sign-off after Q2 target calibration.',
      progressPercent: 86,
      signedByEmployee: true,
      signedBySupervisor: false,
      recordedAtGc: '2026-12-01T09:15:00.000Z',
    },
  ];

  const oneOnOneCheckIns: OneOnOneCheckIn[] = [
    {
      id: '1ON1-01',
      employeeId: employees[7].id,
      employeeNameEn: employees[7].fullNameEn,
      managerNameEn: employees[2].fullNameEn,
      topicEn: 'Q2 Workload Balancing & Cold-Chain Overtime Allocation',
      employeeNotes: 'Peak seasonal deliveries require staggered shift scheduling across Dock B.',
      managerResponse: 'Approved rotating weekend shift allowance effective Tahsas 1.',
      status: 'Responded',
      scheduledDateGc: '2026-12-04',
    },
  ];

  const idps: IndividualDevelopmentPlan[] = [
    {
      id: 'IDP-01',
      employeeId: employees[8].id,
      employeeNameEn: employees[8].fullNameEn,
      competencyTargetEn: 'WHO Good Distribution Practice (GDP) Lead Auditor Certification',
      actionPlanEn: 'Complete 40-hour GDP module and shadow 2 regional branch inspections.',
      targetDateGc: '2027-03-30',
      progressPercent: 65,
      status: 'Active',
    },
  ];

  const competencies: CompetencyDefinition[] = [
    { id: 'COMP-01', code: 'CMP-STR', nameEn: 'Strategic Supply Chain Planning', nameAm: 'ስትራቴጂካዊ የአቅርቦት ዕቅድ', category: 'Leadership', requiredLevel: 4, avgEmployeeLevel: 3.7 },
    { id: 'COMP-02', code: 'CMP-GDP', nameEn: 'Pharmaceutical Cold-Chain Compliance', nameAm: 'የቀዝቃዛ ሰንሰለት ጥራት ተገዢነት', category: 'Technical', requiredLevel: 4, avgEmployeeLevel: 3.9 },
    { id: 'COMP-03', code: 'CMP-DAT', nameEn: 'BSC KPI Analytics & Evidence Governance', nameAm: 'የKPI ትንተና እና ማስረጃ አስተዳደር', category: 'Core', requiredLevel: 3, avgEmployeeLevel: 3.4 },
    { id: 'COMP-04', code: 'CMP-ETH', nameEn: 'Public Service Integrity & Accountability', nameAm: 'የመንግሥት አገልግሎት ታማኝነት እና ተጠያቂነት', category: 'Core', requiredLevel: 5, avgEmployeeLevel: 4.5 },
  ];

  const peerRecognitions: PeerRecognition[] = [
    {
      id: 'REC-01',
      recipientEmployeeId: employees[9].id,
      recipientNameEn: employees[9].fullNameEn,
      senderNameEn: employees[2].fullNameEn,
      badgeValue: 'Zero Stockout Champion',
      messageEn: 'Maintained 99.4% emergency maternal-health medicine availability throughout Q1.',
      givenAtGc: '2026-11-27T16:00:00.000Z',
    },
  ];

  const calibrationSessions: CalibrationSession[] = [
    {
      id: 'CAL-2019-Q2',
      titleEn: 'FY 2019 EC H1 Enterprise 20-70-10 Calibration Committee',
      orgUnitNameEn: 'Enterprise-Wide (19 Branches & HQ)',
      periodCode: 'FY-2019-EC',
      facilitatorName: 'Shimelis Wagaw',
      participantsCount: 24,
      adjustmentsCount: 7,
      status: 'InProgress',
      scheduledDateGc: '2026-12-12',
    },
  ];

  const savedReportTemplates: SavedReportTemplate[] = [
    {
      id: 'RPT-01',
      nameEn: 'Executive 19-Branch Quarterly Achievement Pack',
      reportType: 'BranchLeague',
      scopeLabel: 'Enterprise-Wide (All 19 Branches)',
      scheduleFrequency: 'Quarterly',
      lastRunAtGc: '2026-12-01T08:00:00.000Z',
      createdBy: 'shimelis.wagaw',
    },
    {
      id: 'RPT-02',
      nameEn: '20-70-10 Forced Distribution Compliance Audit',
      reportType: 'CalibrationDistribution',
      scopeLabel: 'HQ Directorates & Branches',
      scheduleFrequency: 'Monthly',
      lastRunAtGc: '2026-11-30T17:30:00.000Z',
      createdBy: 'hr.admin',
    },
  ];

  const branchRegions: BranchRegion[] = [
    { id: 'REG-01', code: 'REG-CEN', nameEn: 'Central & Addis Ababa Cluster', nameAm: 'ማዕከላዊ እና አዲስ አበባ ክላስተር', coordinatorName: employees[2].fullNameEn, branchCount: 4 },
    { id: 'REG-02', code: 'REG-NOR', nameEn: 'Northern & Amhara/Tigray Cluster', nameAm: 'ሰሜን ክላስተር', coordinatorName: employees[4].fullNameEn, branchCount: 5 },
    { id: 'REG-03', code: 'REG-SOU', nameEn: 'Southern & Oromia Corridor', nameAm: 'ደቡብ እና ኦሮሚያ ክላስተር', coordinatorName: employees[5].fullNameEn, branchCount: 6 },
    { id: 'REG-04', code: 'REG-EAS', nameEn: 'Eastern & Emerging Regions', nameAm: 'ምሥራቅ እና ታዳጊ ክልሎች', coordinatorName: employees[6].fullNameEn, branchCount: 4 },
  ];

  const branchZones: BranchZone[] = [
    { id: 'ZN-01', regionId: 'REG-01', regionNameEn: 'Central & Addis Ababa Cluster', code: 'ZN-AA-01', nameEn: 'Addis Metropolitan Zone', zoneManagerName: employees[2].fullNameEn },
    { id: 'ZN-02', regionId: 'REG-02', regionNameEn: 'Northern & Amhara/Tigray Cluster', code: 'ZN-BD-01', nameEn: 'Lake Tana & Blue Nile Zone', zoneManagerName: employees[4].fullNameEn },
    { id: 'ZN-03', regionId: 'REG-03', regionNameEn: 'Southern & Oromia Corridor', code: 'ZN-HW-01', nameEn: 'Rift Valley Logistics Zone', zoneManagerName: employees[5].fullNameEn },
  ];

  const approvalTasks: ApprovalTaskItem[] = [
    {
      id: 'APR-TASK-01',
      entityType: 'Initiative',
      referenceCode: 'STR-INIT-02',
      titleEn: 'Approve Last-Mile Branch Fleet Dispatch Optimization (ETB 8.2M)',
      orgUnitNameEn: 'Addis Ababa Central Branch',
      requestedBy: employees[2].fullNameEn,
      assignedToRole: 'EnterpriseAdmin',
      submittedAtGc: '2026-11-30T10:15:00.000Z',
      slaDueAtGc: '2026-12-04T17:00:00.000Z',
      status: 'Pending',
    },
    {
      id: 'APR-TASK-02',
      entityType: 'KpiActual',
      referenceCode: 'KTR-1003',
      titleEn: 'Verify Q1 Actual Submission for Cold-Chain Uptime KPI',
      orgUnitNameEn: 'Regional Operations Coordination',
      requestedBy: employees[4].fullNameEn,
      assignedToRole: 'BranchDirector',
      submittedAtGc: '2026-11-29T14:20:00.000Z',
      slaDueAtGc: '2026-12-03T17:00:00.000Z',
      status: 'Pending',
    },
    {
      id: 'APR-TASK-03',
      entityType: 'Delegation',
      referenceCode: 'DEL-1002',
      titleEn: 'Acting Delegation Approval — Adama Branch Q2 Sign-off',
      orgUnitNameEn: 'Adama Branch',
      requestedBy: users[3].fullNameEn,
      assignedToRole: 'HrGovernanceAdmin',
      submittedAtGc: '2026-12-01T07:45:00.000Z',
      slaDueAtGc: '2026-12-03T17:00:00.000Z',
      status: 'Pending',
    },
  ];

  const evidenceDocuments: EvidenceDocument[] = [
    {
      id: 'DOC-01',
      documentCode: 'EVD-2019-001',
      titleEn: 'Q1 Addis Ababa Central Cold-Chain Temperature Audit Log',
      kpiCode: 'KPI-IP-01',
      orgUnitNameEn: 'Addis Ababa Central Branch',
      versionNumber: 2,
      uploadedBy: employees[2].fullNameEn,
      uploadedAtGc: '2026-11-25T11:10:00.000Z',
      checkedOutBy: null,
      legalHold: false,
      retentionYears: 7,
      status: 'Active',
    },
    {
      id: 'DOC-02',
      documentCode: 'EVD-2019-002',
      titleEn: 'Essential Medicines Stockout Reconciliation Signed Certificate',
      kpiCode: 'KPI-CU-01',
      orgUnitNameEn: 'Adama Branch',
      versionNumber: 1,
      uploadedBy: employees[3].fullNameEn,
      uploadedAtGc: '2026-11-28T15:40:00.000Z',
      checkedOutBy: null,
      legalHold: true,
      retentionYears: 10,
      status: 'LegalHold',
    },
  ];

  const accessReviews: AccessReviewCampaign[] = [
    {
      id: 'ARV-2019-Q2',
      campaignName: 'Q2 FY 2019 EC Privileged Role & SoD Access Certification',
      scopeLabel: 'EnterpriseAdmin, HrGovernanceAdmin & BranchDirectors',
      reviewerName: 'Shimelis Wagaw',
      reviewedCount: 18,
      totalAccounts: 24,
      status: 'Open',
      dueDateGc: '2026-12-15',
    },
  ];

  const discussionThreads: DiscussionThread[] = [
    {
      id: 'THR-01',
      subjectType: 'Objective',
      subjectCode: scorecardObjectives[1]?.code || 'OBJ-CU-01',
      subjectTitleEn: scorecardObjectives[1]?.titleEn || 'Improve Essential Medicines Availability',
      locked: false,
      comments: [
        {
          id: 'CMT-01',
          authorName: 'Dr. Abdulkadir Gelgelo',
          authorRole: 'General Director',
          body: 'Please ensure all 19 branch Q2 forecast adjustments reflect seasonal malaria-kit surges.',
          timestampGc: '2026-11-29T09:00:00.000Z',
        },
        {
          id: 'CMT-02',
          authorName: 'Shimelis Wagaw',
          authorRole: 'EnterpriseAdmin',
          body: 'Updated Q2 targets across Regional Operations hubs and verified BSC cascading links.',
          timestampGc: '2026-11-29T10:45:00.000Z',
        },
      ],
    },
  ];

  const notificationPreferences: NotificationPreference[] = [
    { eventKey: 'PromotionFinalReview', labelEn: 'Candidate Promotion Final Review Alerts', inAppEnabled: true, emailEnabled: true, digestMode: 'Immediate' },
    { eventKey: 'BscComplaintEscalation', labelEn: 'BSC Rejection & 2-Day SLA Escalations', inAppEnabled: true, emailEnabled: true, digestMode: 'Immediate' },
    { eventKey: 'PipAcknowledgeSla', labelEn: 'PIP 4-Working-Day Acknowledgement Warnings', inAppEnabled: true, emailEnabled: true, digestMode: 'Daily' },
    { eventKey: 'PlanImportCompleted', labelEn: 'Bulk Plan Import Background Job Status', inAppEnabled: true, emailEnabled: false, digestMode: 'Immediate' },
  ];

  const notificationTemplates: NotificationTemplate[] = [
    {
      id: 'NTPL-01',
      code: 'TPL_BSC_ESCALATE',
      channel: 'Email',
      subjectEn: '[EPDMS BSC] Complaint {{CaseId}} Escalated to Higher Supervisor',
      bodyTemplateEn: 'Employee {{EmployeeName}} BSC result complaint exceeded the 2-working-day resolution window and has been escalated to {{HigherSupervisor}}.',
      updatedAtGc: nowIso,
    },
    {
      id: 'NTPL-02',
      code: 'TPL_PROMO_FINAL',
      channel: 'InApp',
      subjectEn: 'Promotion Ready for Final Review: {{CandidateName}}',
      bodyTemplateEn: '{{CandidateName}} ({{EmployeeCode}}) passed HR Calibration and requires Final Review sign-off.',
      updatedAtGc: nowIso,
    },
  ];

  const featureFlags: FeatureFlagItem[] = [
    { key: 'Bsc.DualCalendarEcGc', labelEn: 'Ethiopian Dual Calendar (EC + GC)', descriptionEn: 'Enables Ethiopian & Gregorian dual calendar formatting across all grids and reports.', enabled: true, updatedBy: 'shimelis.wagaw', updatedAtGc: nowIso },
    { key: 'Bsc.AutoEscalation2DaySla', labelEn: 'BSC Complaint 2-Day Auto-Escalation', descriptionEn: 'Automatically escalates unresolved employee BSC rejections after 2 Ethiopian working days.', enabled: true, updatedBy: 'shimelis.wagaw', updatedAtGc: nowIso },
    { key: 'Analytics.ZScoreAnomalyEngine', labelEn: 'Statistical Z-Score Anomaly Detection', descriptionEn: 'Runs real-time Z-score outlier & <60% threshold flagging across KPI actuals.', enabled: true, updatedBy: 'shimelis.wagaw', updatedAtGc: nowIso },
    { key: 'Platform.OfflineKpiSync', labelEn: 'PWA Offline KPI Submission Queue', descriptionEn: 'Allows branch supervisors to queue KPI actuals offline and sync when reconnected.', enabled: false, updatedBy: 'shimelis.wagaw', updatedAtGc: nowIso },
  ];

  const apiClients: ApiClientItem[] = [
    { id: 'API-01', clientName: 'EPSS National HRIS Connector', clientKeyPrefix: 'epss_hris_live_94a2', scopes: ['hris:sync', 'org:read', 'employees:write'], active: true, createdAtGc: '2026-08-10T09:00:00.000Z' },
    { id: 'API-02', clientName: 'Dagu Warehouse Telemetry Bridge', clientKeyPrefix: 'epss_dagu_prod_31c8', scopes: ['kpi:actuals:write', 'branches:read'], active: true, createdAtGc: '2026-09-14T12:30:00.000Z' },
  ];

  const outboxMessages: OutboxMessageItem[] = [
    { id: 'OBX-901', eventType: 'PromotionEnteredFinalReviewEvent', aggregateId: 'PROM-1001', status: 'Processed', attempts: 1, createdAtGc: '2026-12-01T10:05:00.000Z' },
    { id: 'OBX-902', eventType: 'BscComplaintEscalatedEvent', aggregateId: 'BSC-RES-2019-003', status: 'Processed', attempts: 1, createdAtGc: '2026-12-01T09:42:00.000Z' },
    { id: 'OBX-903', eventType: 'HrisEmployeeDeltaAppliedEvent', aggregateId: 'HRIS-BATCH-44', status: 'Pending', attempts: 0, createdAtGc: '2026-12-02T05:10:00.000Z' },
  ];

  const tenants: TenantItem[] = [
    { id: 'TEN-01', code: 'EPSS-ET', nameEn: 'Ethiopian Pharmaceuticals Supply Service (HQ & 19 Branches)', nameAm: 'የኢትዮጵያ መድኃኒት አቅርቦት አገልግሎት (ዋና መ/ቤት እና 19 ቅርንጫፎች)', hostDomain: 'epdms.epss.gov.et', activeUsers: 10025, status: 'Active', createdAtGc: '2026-07-01T00:00:00.000Z' },
    { id: 'TEN-02', code: 'MOH-PILOT', nameEn: 'Federal Ministry of Health — BSC Pilot Instance', nameAm: 'የጤና ሚኒስቴር — BSC ሙከራ ሥርዓት', hostDomain: 'bsc-pilot.moh.gov.et', activeUsers: 420, status: 'Active', createdAtGc: '2026-10-01T00:00:00.000Z' },
  ];

  // Seed additional HQ Directorate/Department/Team objectives for multi-tier role scoping
  scorecardObjectives.push(
    {
      id: 'BSC-OBJ-TEAM-01',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-TM-BSC-1',
      orgUnitNameEn: 'BSC Cascading & Alignment Team',
      perspective: 'InternalProcess',
      code: 'TM01-INT-01',
      titleEn: 'Complete 8-Tier BSC Alignment Verification Across 19 Branches',
      titleAm: 'በ19 ቅርንጫፎች ባለ 8-ደረጃ BSC ትስስር ማረጋገጥ',
      weightPercent: 35,
      parentObjectiveId: 'BSC-OBJ-3',
      parentObjectiveCode: 'GD-INT-01',
      ownerNameEn: employees[25].fullNameEn,
      kpiCode: 'KPI-007',
      kpiNameEn: 'Branches Completing Quarterly Scorecard Sync',
      kpiNameAm: 'የሩብ ዓመት ውጤት ካርድ ያጠናቀቁ ቅርንጫፎች',
      measurementType: 'Count',
      polarity: 'Positive',
      unit: 'Branches',
      q1Target: 19,
      q1Actual: 18,
      q2Target: 19,
      q2Actual: 19,
      q3Target: 19,
      q3Actual: 0,
      q4Target: 19,
      q4Actual: 0,
      scorePercent: 97.4,
      status: 'Aligned',
    },
    {
      id: 'BSC-OBJ-DEP-01',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-DEP-BSC',
      orgUnitNameEn: 'Balanced Scorecard Governance Department',
      perspective: 'LearningGrowth',
      code: 'DEP01-LRN-01',
      titleEn: 'Train Branch BSC Champions on Dual-Calendar EPDMS Tracking',
      titleAm: 'የቅርንጫፍ BSC አስተባባሪዎችን በEPDMS አጠቃቀም ማሰልጠን',
      weightPercent: 15,
      parentObjectiveId: 'BSC-OBJ-4',
      parentObjectiveCode: 'GD-LRN-01',
      ownerNameEn: employees[24].fullNameEn,
      kpiCode: 'KPI-010',
      kpiNameEn: 'Staff Digital Competency Training Completion',
      kpiNameAm: 'የሰራተኞች ዲጂታል ስልጠና ማጠናቀቂያ',
      measurementType: 'CompletionPercent',
      polarity: 'Positive',
      unit: '%',
      q1Target: 85,
      q1Actual: 84,
      q2Target: 92,
      q2Actual: 90,
      q3Target: 96,
      q3Actual: 0,
      q4Target: 100,
      q4Actual: 0,
      scorePercent: 98.3,
      status: 'Approved',
    },
    {
      id: 'BSC-OBJ-DIR-01',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-DIR-STRAT',
      orgUnitNameEn: 'Strategic Planning, BSC & M&E Directorate',
      perspective: 'Customer',
      code: 'DIR01-CUS-01',
      titleEn: 'Publish Quarterly National Strategy Execution Scorecards On Time',
      titleAm: 'ሩብ ዓመታዊ ብሔራዊ የስትራቴጂ አፈጻጸም ውጤቶችን በወቅቱ ማተም',
      weightPercent: 30,
      parentObjectiveId: 'BSC-OBJ-2',
      parentObjectiveCode: 'GD-CUS-01',
      ownerNameEn: employees[23].fullNameEn,
      kpiCode: 'KPI-004',
      kpiNameEn: 'Stakeholder Satisfaction Index',
      kpiNameAm: 'የባለድርሻ አካላት እርካታ መለኪያ',
      measurementType: 'Mean',
      polarity: 'Positive',
      unit: 'Score / 5',
      q1Target: 4.2,
      q1Actual: 4.1,
      q2Target: 4.3,
      q2Actual: 4.35,
      q3Target: 4.4,
      q3Actual: 0,
      q4Target: 4.5,
      q4Actual: 0,
      scorePercent: 99.4,
      status: 'Approved',
    },
    {
      id: 'BSC-OBJ-BR01-OPS',
      periodId: 'PER-2019-EC',
      orgUnitId: 'ORG-BR-01-OPS',
      orgUnitNameEn: 'Addis Ababa Central Branch — Operations Team',
      perspective: 'InternalProcess',
      code: 'BR01-OPS-01',
      titleEn: 'Same-Day Hospital Emergency Requisition Dispatch',
      titleAm: 'የሆስፒታል አስቸኳይ ትዕዛዝ በዕለቱ ማድረስ',
      weightPercent: 35,
      parentObjectiveId: 'BSC-OBJ-5',
      parentObjectiveCode: 'BR01-CUS-01',
      ownerNameEn: employees[26].fullNameEn,
      kpiCode: 'KPI-005',
      kpiNameEn: 'Average Order Dispatch Cycle Time',
      kpiNameAm: 'አማካይ የትዕዛዝ ማድረሻ ጊዜ',
      measurementType: 'Duration',
      polarity: 'Negative',
      unit: 'Days',
      q1Target: 2,
      q1Actual: 2.1,
      q2Target: 1.5,
      q2Actual: 1.6,
      q3Target: 1.5,
      q3Actual: 0,
      q4Target: 1.0,
      q4Actual: 0,
      scorePercent: 94.5,
      status: 'Aligned',
    }
  );

  // Seed Deliverables (My Deliverables)
  const deliverables: DeliverableItem[] = [
    {
      id: 'DLV-101',
      code: 'DELIV-BR01-01',
      titleEn: 'Q2 Addis Ababa Central Emergency Dispatch Reconciliation Pack',
      titleAm: 'የQ2 አዲስ አበባ ማዕከላዊ አስቸኳይ ስርጭት ማስረጃ',
      objectiveId: 'BSC-OBJ-BR01-OPS',
      objectiveCode: 'BR01-OPS-01',
      ownerEmployeeId: employees[26].id,
      ownerNameEn: employees[26].fullNameEn,
      orgUnitId: 'ORG-BR-01-OPS',
      orgUnitNameEn: 'Addis Ababa Central Branch — Operations Team',
      branchId: 'ORG-BR-01',
      quarter: 'Q2',
      dueDateGc: '2026-12-10',
      progressPercent: 75,
      status: 'InProgress',
      evidenceRef: 'EVD-2019-001',
      updatedAtGc: nowIso,
    },
    {
      id: 'DLV-102',
      code: 'DELIV-BR01-02',
      titleEn: 'Cold-Chain Hub Daily Temperature Telemetry Export (Hidar)',
      titleAm: 'የኅዳር ወር የቀዝቃዛ ሰንሰለት የሙቀት መዝገብ',
      objectiveId: 'BSC-OBJ-5',
      objectiveCode: 'BR01-CUS-01',
      ownerEmployeeId: employees[26].id,
      ownerNameEn: employees[26].fullNameEn,
      orgUnitId: 'ORG-BR-01-OPS',
      orgUnitNameEn: 'Addis Ababa Central Branch — Operations Team',
      branchId: 'ORG-BR-01',
      quarter: 'Q2',
      dueDateGc: '2026-11-30',
      progressPercent: 45,
      status: 'Overdue',
      updatedAtGc: nowIso,
    },
    {
      id: 'DLV-103',
      code: 'DELIV-TM01-01',
      titleEn: '19-Branch Q2 BSC Cascading Alignment Verification Matrix',
      titleAm: 'የ19 ቅርንጫፎች የQ2 BSC ትስስር ማረጋገጫ ሰንጠረዥ',
      objectiveId: 'BSC-OBJ-TEAM-01',
      objectiveCode: 'TM01-INT-01',
      ownerEmployeeId: employees[25].id,
      ownerNameEn: employees[25].fullNameEn,
      orgUnitId: 'ORG-TM-BSC-1',
      orgUnitNameEn: 'BSC Cascading & Alignment Team',
      branchId: 'ORG-BR-01',
      quarter: 'Q2',
      dueDateGc: '2026-12-14',
      progressPercent: 90,
      status: 'Submitted',
      evidenceRef: 'EVD-2019-001',
      updatedAtGc: nowIso,
    },
    {
      id: 'DLV-104',
      code: 'DELIV-BR02-01',
      titleEn: 'Adama Hub Dispatch Turnaround Time-Motion Audit',
      titleAm: 'የአዳማ ቅርንጫፍ የትዕዛዝ ማድረሻ ጊዜ ኦዲት',
      objectiveId: 'BSC-OBJ-6',
      objectiveCode: 'BR02-INT-01',
      ownerEmployeeId: employees[3].id,
      ownerNameEn: employees[3].fullNameEn,
      orgUnitId: 'ORG-BR-02',
      orgUnitNameEn: 'Adama Branch',
      branchId: 'ORG-BR-02',
      quarter: 'Q2',
      dueDateGc: '2026-12-15',
      progressPercent: 100,
      status: 'Approved',
      evidenceRef: 'EVD-2019-002',
      updatedAtGc: nowIso,
    },
    {
      id: 'DLV-105',
      code: 'DELIV-GD-01',
      titleEn: 'Enterprise H1 Strategic Consolidation Dossier for General Director',
      titleAm: 'የመንፈቅ ዓመት የኢንተርፕራይዝ BSC ማጠቃለያ',
      objectiveId: 'BSC-OBJ-1',
      objectiveCode: 'GD-FIN-01',
      ownerEmployeeId: employees[0].id,
      ownerNameEn: employees[0].fullNameEn,
      orgUnitId: 'ORG-GD',
      orgUnitNameEn: 'Office of the General Director',
      branchId: 'ORG-BR-01',
      quarter: 'Q2',
      dueDateGc: '2026-12-20',
      progressPercent: 85,
      status: 'InProgress',
      updatedAtGc: nowIso,
    },
  ];

  // Seed Action Items (My Action Items)
  const actionItems: ActionItemRecord[] = [
    {
      id: 'ACT-201',
      code: 'ACT-BR01-01',
      titleEn: 'Upload signed cold-chain handover sheet for Dock B',
      sourceType: 'Objective',
      sourceRefCode: 'BR01-OPS-01',
      ownerEmployeeId: employees[26].id,
      ownerNameEn: employees[26].fullNameEn,
      orgUnitId: 'ORG-BR-01-OPS',
      orgUnitNameEn: 'Addis Ababa Central Branch — Operations Team',
      branchId: 'ORG-BR-01',
      priority: 'High',
      dueDateGc: '2026-11-29',
      status: 'Overdue',
      notes: 'Required for Q2 KPI evidence audit.',
      updatedAtGc: nowIso,
    },
    {
      id: 'ACT-202',
      code: 'ACT-BR01-02',
      titleEn: 'Confirm Hidar monthly EPDMS deliverable check-in',
      sourceType: 'Review',
      sourceRefCode: 'EPDMS-02',
      ownerEmployeeId: employees[26].id,
      ownerNameEn: employees[26].fullNameEn,
      orgUnitId: 'ORG-BR-01-OPS',
      orgUnitNameEn: 'Addis Ababa Central Branch — Operations Team',
      branchId: 'ORG-BR-01',
      priority: 'Medium',
      dueDateGc: '2026-12-08',
      status: 'Open',
      updatedAtGc: nowIso,
    },
    {
      id: 'ACT-203',
      code: 'ACT-TM01-01',
      titleEn: 'Verify regional branch cascading weight totals equal 100%',
      sourceType: 'Compliance',
      sourceRefCode: 'TM01-INT-01',
      ownerEmployeeId: employees[25].id,
      ownerNameEn: employees[25].fullNameEn,
      orgUnitId: 'ORG-TM-BSC-1',
      orgUnitNameEn: 'BSC Cascading & Alignment Team',
      branchId: 'ORG-BR-01',
      priority: 'High',
      dueDateGc: '2026-12-06',
      status: 'InProgress',
      updatedAtGc: nowIso,
    },
    {
      id: 'ACT-204',
      code: 'ACT-BR02-01',
      titleEn: 'Approve Adama Branch Q2 delegation coverage handover',
      sourceType: 'Initiative',
      sourceRefCode: 'BR02-INT-01',
      ownerEmployeeId: employees[3].id,
      ownerNameEn: employees[3].fullNameEn,
      orgUnitId: 'ORG-BR-02',
      orgUnitNameEn: 'Adama Branch',
      branchId: 'ORG-BR-02',
      priority: 'High',
      dueDateGc: '2026-12-05',
      status: 'Open',
      updatedAtGc: nowIso,
    },
    {
      id: 'ACT-205',
      code: 'ACT-GD-01',
      titleEn: 'Review Final Review promotion dossier PROM-1004',
      sourceType: 'Review',
      sourceRefCode: 'PROM-1004',
      ownerEmployeeId: employees[0].id,
      ownerNameEn: employees[0].fullNameEn,
      orgUnitId: 'ORG-GD',
      orgUnitNameEn: 'Office of the General Director',
      branchId: 'ORG-BR-01',
      priority: 'High',
      dueDateGc: '2026-12-07',
      status: 'Open',
      updatedAtGc: nowIso,
    },
  ];

  return {
    orgUnits,
    orgHistory,
    employees,
    scorecardObjectives,
    cascadeLinks,
    promotionCandidates,
    roles,
    users,
    delegations,
    periods,
    perspectiveWeights,
    aggregationRules,
    ratingScales,
    objectiveTemplates,
    kpiTemplates,
    workflows,
    holidays,
    settings,
    eligibilityOverrides: new Map<string, EligibilityRecord>(),
    planBatches,
    auditLogs,
    savedPolicies: [],
    promotionNotifications,
    bscEmployeeResults,
    jobTitles,
    acknowledgedNotifications: new Set<string>(),
    strategyMaps,
    causeEffectLinks,
    kpiTrackingSubmissions,
    initiatives,
    strategicRisks,
    appraisals,
    pipPlans,
    feedback360Cycles,
    feedback360Responses,
    epdmsCheckIns,
    oneOnOneCheckIns,
    idps,
    competencies,
    peerRecognitions,
    calibrationSessions,
    savedReportTemplates,
    branchRegions,
    branchZones,
    approvalTasks,
    evidenceDocuments,
    accessReviews,
    discussionThreads,
    notificationPreferences,
    notificationTemplates,
    featureFlags,
    apiClients,
    outboxMessages,
    tenants,
    deliverables,
    actionItems,
  };
}
