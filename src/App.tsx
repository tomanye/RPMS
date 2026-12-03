/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { AdminShell } from './components/layout/AdminShell';
import { AccountModule } from './components/modules/AccountModule';
import { AnalyticsInsightsModule } from './components/modules/AnalyticsInsightsModule';
import { AppraisalsModule } from './components/modules/AppraisalsModule';
import { ApprovalHubModule } from './components/modules/ApprovalHubModule';
import { AuditModule } from './components/modules/AuditModule';
import { BalancedScorecardModule } from './components/modules/BalancedScorecardModule';
import { CandidatePromotionModule } from './components/modules/CandidatePromotionModule';
import { CascadingModule } from './components/modules/CascadingModule';
import { ContinuousReviewModule } from './components/modules/ContinuousReviewModule';
import { DelegationModule } from './components/modules/DelegationModule';
import { EligibilityModule } from './components/modules/EligibilityModule';
import { EngagementHubModule } from './components/modules/EngagementHubModule';
import { Feedback360Module } from './components/modules/Feedback360Module';
import { GovernanceModule } from './components/modules/GovernanceModule';
import { InitiativesRisksModule } from './components/modules/InitiativesRisksModule';
import { JobTitleModule } from './components/modules/JobTitleModule';
import { KpiTrackingModule } from './components/modules/KpiTrackingModule';
import { MiniHrmModule } from './components/modules/MiniHrmModule';
import { MonitoringComplianceModule } from './components/modules/MonitoringComplianceModule';
import { OrgStructureModule } from './components/modules/OrgStructureModule';
import { OrgTierDirectoryModule } from './components/modules/OrgTierDirectoryModule';
import { OverviewModule } from './components/modules/OverviewModule';
import { PipModule } from './components/modules/PipModule';
import { PlanImportModule } from './components/modules/PlanImportModule';
import { PlatformOpsModule } from './components/modules/PlatformOpsModule';
import { ResultAcceptanceModule } from './components/modules/ResultAcceptanceModule';
import { StrategyMapsModule } from './components/modules/StrategyMapsModule';
import { StrategyPlanningSubModule } from './components/modules/StrategyPlanningSubModule';
import { TeamWorkloadModule } from './components/modules/TeamWorkloadModule';
import { WorkspaceExecutionModule } from './components/modules/WorkspaceExecutionModule';
import { WorkspaceReviewsModule } from './components/modules/WorkspaceReviewsModule';
import { AdminProvider, useAdmin } from './context/AdminContext';
import type { AdminNavKey } from './types/admin';

const AdminWorkspace: React.FC = () => {
  const [activeModule, setActiveModule] = useState<AdminNavKey>('Overview');
  const { dict, canAccessNav } = useAdmin();

  const renderModule = () => {
    switch (activeModule) {
      case 'Overview':
        return <OverviewModule onNavigate={setActiveModule} />;

      // GROUP 1 — STRATEGY & PLANNING
      case 'MyObjectives':
        return <BalancedScorecardModule scopeMode="personal" headingTitle={dict.nav.MyObjectives} />;
      case 'MyKpis':
        return <KpiTrackingModule initialTab="submissions" headingTitle={dict.nav.MyKpis} />;
      case 'MyInitiatives':
        return <InitiativesRisksModule initialTab="initiatives" headingTitle={dict.nav.MyInitiatives} />;
      case 'MyStrategyMap':
        return <StrategyMapsModule />;
      case 'MyTargetsThresholds':
        return <StrategyPlanningSubModule mode="targets" />;
      case 'MyWeightings':
        return <StrategyPlanningSubModule mode="weightings" />;
      case 'MyAlignment':
        return <CascadingModule />;

      // GROUP 2 — EXECUTION & WORKFLOW
      case 'MyDeliverables':
        return <WorkspaceExecutionModule mode="deliverables" />;
      case 'MyApprovals':
        return <ApprovalHubModule initialTab="inbox" />;
      case 'MyReviews':
        return <WorkspaceReviewsModule mode="personal" />;
      case 'MyDelegations':
        return <DelegationModule />;
      case 'MyActionItems':
        return <WorkspaceExecutionModule mode="actionItems" />;
      case 'MyEvidenceVault':
        return <ApprovalHubModule initialTab="documents" />;

      // GROUP 3 — COLLABORATION & PEOPLE (Team Users Only)
      case 'TeamObjectives':
        return <BalancedScorecardModule scopeMode="team" headingTitle={dict.nav.TeamObjectives} />;
      case 'TeamKpis':
        return <KpiTrackingModule initialTab="catalog" headingTitle={dict.nav.TeamKpis} />;
      case 'TeamReviews':
        return <WorkspaceReviewsModule mode="team" />;
      case 'TeamWorkload':
        return <TeamWorkloadModule />;
      case 'TeamRecognition':
        return <ContinuousReviewModule initialTab="recognition" />;
      case 'TeamDevelopment':
        return <ContinuousReviewModule initialTab="idps" />;

      // GROUP 4 — MONITORING & COMPLIANCE (Team Users & Management/Auditors)
      case 'MyTimeline':
        return <MonitoringComplianceModule mode="timeline" onNavigate={setActiveModule} />;
      case 'MyEscalations':
        return <MonitoringComplianceModule mode="escalations" onNavigate={setActiveModule} />;
      case 'MyNotifications':
        return <EngagementHubModule initialTab="preferences" />;
      case 'MyAuditTrail':
        return <AuditModule />;
      case 'MyComplianceStatus':
        return <MonitoringComplianceModule mode="compliance" onNavigate={setActiveModule} />;
      case 'MyRiskRegister':
        return <InitiativesRisksModule initialTab="risks" headingTitle={dict.nav.MyRiskRegister} />;

      // GROUP 5 — INSIGHTS & ANALYTICS (AnalyticsInsights: Read)
      case 'MyDashboard':
        return <AnalyticsInsightsModule sectionTitle={dict.nav.MyDashboard} />;
      case 'MyPerformanceTrends':
        return <BalancedScorecardModule scopeMode="org" headingTitle={dict.nav.MyPerformanceTrends} />;
      case 'MyBenchmarks':
        return <AnalyticsInsightsModule sectionTitle={dict.nav.MyBenchmarks} />;
      case 'MyReports':
        return <AnalyticsInsightsModule sectionTitle={dict.nav.MyReports} />;
      case 'MyForecasts':
        return <AnalyticsInsightsModule sectionTitle={dict.nav.MyForecasts} />;

      // ENTERPRISE ADMINISTRATION & PRESERVED MODULES
      case 'BalancedScorecard':
        return <BalancedScorecardModule />;
      case 'StrategyMaps':
        return <StrategyMapsModule />;
      case 'Cascading':
        return <CascadingModule />;
      case 'KpiTracking':
        return <KpiTrackingModule />;
      case 'InitiativesRisks':
        return <InitiativesRisksModule />;
      case 'PlanImport':
        return <PlanImportModule />;
      case 'Appraisals':
        return <AppraisalsModule />;
      case 'ResultAcceptance':
        return <ResultAcceptanceModule />;
      case 'ContinuousReview':
        return <ContinuousReviewModule />;
      case 'Pip':
        return <PipModule />;
      case 'Feedback360':
        return <Feedback360Module />;
      case 'CandidatePromotion':
        return <CandidatePromotionModule />;
      case 'BscEligibility':
        return <EligibilityModule />;
      case 'AnalyticsInsights':
        return <AnalyticsInsightsModule />;
      case 'OrgStructure':
        return <OrgStructureModule />;
      case 'MiniHrm':
        return <MiniHrmModule />;
      case 'Branch':
        return <OrgTierDirectoryModule kind="branch" />;
      case 'Department':
        return <OrgTierDirectoryModule kind="department" />;
      case 'Team':
        return <OrgTierDirectoryModule kind="team" />;
      case 'JobTitle':
        return <JobTitleModule />;
      case 'ApprovalHub':
        return <ApprovalHubModule />;
      case 'EngagementHub':
        return <EngagementHubModule />;
      case 'Governance':
        return <GovernanceModule initialTab="periods" />;
      case 'Delegation':
        return <DelegationModule />;
      case 'Account':
        return <AccountModule />;
      case 'PlatformOps':
        return <PlatformOpsModule />;
      case 'Settings':
        return <GovernanceModule initialTab="settings" />;
      case 'Audit':
        return <AuditModule />;
    }
  };

  return (
    <AdminShell activeModule={activeModule} onSelectModule={setActiveModule}>
      {canAccessNav(activeModule) ? (
        renderModule()
      ) : (
        <div className="mx-auto mt-12 max-w-md rounded-xl border border-red-200 bg-white p-6 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-red-600" />
          <h2 className="mt-3 text-sm font-bold text-slate-900">{dict.common.permissionDenied}</h2>
          <p className="mt-1 text-xs text-slate-500">
            Active session lacks required authorization for{' '}
            <span className="font-mono-tabular">{activeModule}</span>.
          </p>
        </div>
      )}
    </AdminShell>
  );
};

export default function App() {
  return (
    <AdminProvider>
      <AdminWorkspace />
    </AdminProvider>
  );
}
