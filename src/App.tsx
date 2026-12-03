/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { AdminShell } from './components/layout/AdminShell';
import { AccountModule } from './components/modules/AccountModule';
import { AuditModule } from './components/modules/AuditModule';
import { BalancedScorecardModule } from './components/modules/BalancedScorecardModule';
import { CandidatePromotionModule } from './components/modules/CandidatePromotionModule';
import { CascadingModule } from './components/modules/CascadingModule';
import { DelegationModule } from './components/modules/DelegationModule';
import { EligibilityModule } from './components/modules/EligibilityModule';
import { GovernanceModule } from './components/modules/GovernanceModule';
import { JobTitleModule } from './components/modules/JobTitleModule';
import { MiniHrmModule } from './components/modules/MiniHrmModule';
import { OrgStructureModule } from './components/modules/OrgStructureModule';
import { OrgTierDirectoryModule } from './components/modules/OrgTierDirectoryModule';
import { OverviewModule } from './components/modules/OverviewModule';
import { PlanImportModule } from './components/modules/PlanImportModule';
import { ResultAcceptanceModule } from './components/modules/ResultAcceptanceModule';
import { AdminProvider, PermissionGuard, useAdmin } from './context/AdminContext';
import type { AdminNavKey } from './types/admin';

const AdminWorkspace: React.FC = () => {
  const [activeModule, setActiveModule] = useState<AdminNavKey>('Overview');
  const { dict } = useAdmin();

  const renderModule = () => {
    switch (activeModule) {
      case 'Overview':
        return <OverviewModule onNavigate={setActiveModule} />;
      case 'BalancedScorecard':
        return <BalancedScorecardModule />;
      case 'ResultAcceptance':
        return <ResultAcceptanceModule />;
      case 'Cascading':
        return <CascadingModule />;
      case 'OrgStructure':
        return <OrgStructureModule />;
      case 'MiniHrm':
        return <MiniHrmModule />;
      case 'JobTitle':
        return <JobTitleModule />;
      case 'Department':
        return <OrgTierDirectoryModule kind="department" />;
      case 'Team':
        return <OrgTierDirectoryModule kind="team" />;
      case 'Branch':
        return <OrgTierDirectoryModule kind="branch" />;
      case 'CandidatePromotion':
        return <CandidatePromotionModule />;
      case 'Account':
        return <AccountModule />;
      case 'Delegation':
        return <DelegationModule />;
      case 'Governance':
        return <GovernanceModule initialTab="periods" />;
      case 'Settings':
        return <GovernanceModule initialTab="settings" />;
      case 'BscEligibility':
        return <EligibilityModule />;
      case 'PlanImport':
        return <PlanImportModule />;
      case 'Audit':
        return <AuditModule />;
    }
  };

  return (
    <AdminShell activeModule={activeModule} onSelectModule={setActiveModule}>
      {activeModule === 'Overview' ? (
        renderModule()
      ) : (
        <PermissionGuard
          module={activeModule}
          action="Read"
          fallback={
            <div className="mx-auto mt-12 max-w-md rounded-xl border border-red-200 bg-white p-6 text-center">
              <ShieldAlert className="mx-auto h-8 w-8 text-red-600" />
              <h2 className="mt-3 text-sm font-bold text-slate-900">{dict.common.permissionDenied}</h2>
              <p className="mt-1 text-xs text-slate-500">
                Active session lacks <span className="font-mono-tabular">Read</span> permission on{' '}
                <span className="font-mono-tabular">{activeModule}</span>.
              </p>
            </div>
          }
        >
          {renderModule()}
        </PermissionGuard>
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
