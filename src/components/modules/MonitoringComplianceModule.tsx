import React, { useCallback, useEffect, useState } from 'react';
import { AlertOctagon, ArrowRight, BadgeCheck, CalendarClock } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { AdminNavKey, ComplianceCheckItem, TimelineEventItem } from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { StatusMarker } from '../common/StatusMarker';
import { ResultAcceptanceModule } from './ResultAcceptanceModule';

export const MonitoringComplianceModule: React.FC<{
  mode: 'timeline' | 'escalations' | 'compliance';
  onNavigate: (mod: AdminNavKey) => void;
}> = ({ mode, onNavigate }) => {
  const { lang, pushToast, activePersonaId, canAccessNav } = useAdmin();
  const [events, setEvents] = useState<TimelineEventItem[]>([]);
  const [checks, setChecks] = useState<ComplianceCheckItem[]>([]);
  const [overallScore, setOverallScore] = useState(100);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (mode === 'escalations') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (mode === 'timeline') {
        const res = await apiRequest<{ events: TimelineEventItem[] }>('/api/workspace/timeline');
        setEvents(res.events || []);
      } else {
        const res = await apiRequest<{ checks: ComplianceCheckItem[]; overallScore: number }>(
          '/api/workspace/compliance'
        );
        setChecks(res.checks || []);
        setOverallScore(res.overallScore ?? 100);
      }
    } catch (err) {
      pushToast({ title: 'Monitoring Load Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [mode, pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData, activePersonaId]);

  if (mode === 'escalations') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-900">
            <AlertOctagon className="h-4 w-4 text-amber-700" />
            <span>
              <strong>Active Escalations &amp; 2-Working-Day BSC SLA Monitor</strong> — Cases unresolved by supervisors within 2 working days automatically escalate to the Higher Supervisor.
            </span>
          </div>
        </div>
        <ResultAcceptanceModule initialTab="higher" />
      </div>
    );
  }

  if (mode === 'timeline') {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {lang === 'am' ? 'የጊዜ ሰሌዳ እና SLA መከታተያ' : 'My Timeline & Governance SLA Deadlines'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Chronological view of deliverables, BSC 2-working-day complaint SLAs, PIP 4-day acknowledgements, and active acting delegations.
          </p>
        </div>

        <div className="space-y-2.5">
          {loading && <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">Loading timeline events...</div>}
          {!loading && events.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              No scheduled deadlines within current scope.
            </div>
          )}
          {events.map((evt) => (
            <div
              key={evt.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3"
            >
              <div className="flex items-start gap-3">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <div className="text-xs font-semibold text-slate-900">{lang === 'am' ? evt.titleAm : evt.titleEn}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {evt.category} · {evt.subtitleEn} · {evt.orgUnitNameEn}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <DualDateText gcDate={evt.dateGc} />
                <StatusMarker tone={evt.statusTone} label={evt.category} />
                {canAccessNav(evt.targetNav) && (
                  <button
                    type="button"
                    onClick={() => onNavigate(evt.targetNav)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300"
                  >
                    Open <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {lang === 'am' ? 'የተገዢነት ሁኔታ እና ቁጥጥር' : 'Enterprise BSC Compliance Status'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Real-time control posture across 4-perspective weights, KPI evidence coverage, 2-day BSC SLAs, 4-day PIP SLAs, and deliverable timeliness.
          </p>
        </div>

        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5">
          <BadgeCheck className="h-5 w-5 text-emerald-600" />
          <div>
            <div className="text-[11px] font-medium text-emerald-800">Overall Compliance Index</div>
            <div className="font-mono-tabular text-lg font-bold text-emerald-700">{overallScore}%</div>
          </div>
        </div>
      </div>

      <div className="grid gap-3">
        {checks.map((chk) => (
          <div
            key={chk.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-xs font-semibold text-slate-500">{chk.controlCode}</span>
                <span className="text-sm font-bold text-slate-900">{chk.requirementEn}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">{chk.domainEn} · {chk.remediationEn}</p>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono-tabular text-sm font-bold text-slate-900">{chk.compliancePercent}%</span>
              <StatusMarker
                tone={chk.status === 'Compliant' ? 'success' : chk.status === 'AttentionRequired' ? 'warning' : 'danger'}
                label={chk.status}
              />
              {canAccessNav(chk.targetNav) && (
                <button
                  type="button"
                  onClick={() => onNavigate(chk.targetNav)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300"
                >
                  Inspect <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
