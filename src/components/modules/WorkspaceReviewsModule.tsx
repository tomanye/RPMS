import React, { useState } from 'react';
import { CheckCircle2, ClipboardCheck, Compass, ShieldAlert, Users } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { AppraisalsModule } from './AppraisalsModule';
import { ContinuousReviewModule } from './ContinuousReviewModule';
import { Feedback360Module } from './Feedback360Module';
import { PipModule } from './PipModule';
import { ResultAcceptanceModule } from './ResultAcceptanceModule';

export const WorkspaceReviewsModule: React.FC<{
  mode: 'personal' | 'team';
}> = ({ mode }) => {
  const { lang, can } = useAdmin();
  const [tab, setTab] = useState<'bscResult' | 'appraisals' | 'epdms' | 'feedback360' | 'pip'>('bscResult');

  const availableTabs: {
    key: 'bscResult' | 'appraisals' | 'epdms' | 'feedback360' | 'pip';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }[] = [
    {
      key: 'bscResult',
      label: mode === 'personal' ? 'BSC Result Sign-Off' : 'Supervisor BSC Complaints Queue',
      icon: CheckCircle2,
      visible: can('ResultAcceptance', 'Read'),
    },
    {
      key: 'appraisals',
      label: mode === 'personal' ? 'My Period Appraisals' : 'Team Appraisals & Evaluations',
      icon: ClipboardCheck,
      visible: can('Appraisals', 'Read'),
    },
    {
      key: 'epdms',
      label: 'EPDMS Monthly Check-Ins',
      icon: Compass,
      visible: can('ContinuousReview', 'Read'),
    },
    {
      key: 'feedback360',
      label: '360° Confidential Feedback',
      icon: Users,
      visible: can('Feedback360', 'Read'),
    },
    {
      key: 'pip',
      label: 'PIP Governance (4-Day SLA)',
      icon: ShieldAlert,
      visible: can('Pip', 'Read'),
    },
  ];

  const visibleTabs = availableTabs.filter((t) => t.visible);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2">
        <div className="flex flex-wrap gap-1.5">
          {visibleTabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
        <span className="px-2 text-[11px] font-medium text-slate-400">
          {mode === 'personal'
            ? lang === 'am'
              ? 'የግል ግምገማዎች'
              : 'Personal Review Cycle'
            : lang === 'am'
            ? 'የቡድን ግምገማዎች'
            : 'Team Supervisory Review Cycle'}
        </span>
      </div>

      {tab === 'bscResult' && (
        <ResultAcceptanceModule initialTab={mode === 'team' ? 'supervisor' : 'employee'} />
      )}
      {tab === 'appraisals' && <AppraisalsModule />}
      {tab === 'epdms' && <ContinuousReviewModule initialTab="epdms" />}
      {tab === 'feedback360' && <Feedback360Module />}
      {tab === 'pip' && <PipModule />}
    </div>
  );
};
