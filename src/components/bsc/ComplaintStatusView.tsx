import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Clock, ShieldAlert, UserCheck } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { BscComplaintStage, BscEmployeeResult } from '../../types/admin';
import { getRemainingWorkingDays } from '../../utils/workingDays';
import { DualDateText } from '../common/DualDateInput';

interface ComplaintStatusViewProps {
  result: BscEmployeeResult;
}

const STAGES: { key: Exclude<BscComplaintStage, 'None'>; labelEn: string; labelAm: string }[] = [
  { key: 'WithSupervisor', labelEn: 'With Supervisor', labelAm: 'ከተቆጣጣሪ ጋር' },
  { key: 'Escalated', labelEn: 'Escalated', labelAm: 'ወደ ከፍተኛ ተቆጣጣሪ ተላልፏል' },
  { key: 'FinalDecision', labelEn: 'Final Decision', labelAm: 'የመጨረሻ ውሳኔ' },
];

export const ComplaintStatusView: React.FC<ComplaintStatusViewProps> = ({ result }) => {
  const { lang, dict } = useAdmin();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (result.complaintStage !== 'WithSupervisor') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, [result.complaintStage]);

  if (result.complaintStage === 'None') {
    return null;
  }

  const activeIdx = STAGES.findIndex((s) => s.key === result.complaintStage);
  const remainingWorkingDays = result.complaintResolutionDeadlineGc
    ? getRemainingWorkingDays(result.complaintResolutionDeadlineGc, nowMs)
    : 0;
  const timeline = Array.isArray(result.timeline) ? result.timeline : [];

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            {dict.resultAcceptance.complaintStatusTitle}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {lang === 'am'
              ? `ጉዳይ ${result.id} · ተቆጣጣሪ፡ ${result.supervisorNameEn} · ከፍተኛ ተቆጣጣሪ፡ ${result.higherSupervisorNameEn}`
              : `Case ${result.id} · Supervisor: ${result.supervisorNameEn} · Higher Supervisor: ${result.higherSupervisorNameEn}`}
          </p>
        </div>

        {result.complaintStage === 'WithSupervisor' && result.complaintResolutionDeadlineGc && (
          <div className="flex items-center gap-2 text-xs">
            <Clock className="h-4 w-4 text-amber-600 shrink-0" />
            <span className="text-slate-600">{dict.resultAcceptance.remainingResolutionDays}:</span>
            <span className="font-mono-tabular font-bold text-amber-700">
              {remainingWorkingDays.toFixed(1)} / 2.0{' '}
              {lang === 'am' ? 'የሥራ ቀናት' : 'working days'}
            </span>
          </div>
        )}

        {result.complaintStage === 'Escalated' && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              {lang === 'am'
                ? 'ወደ ከፍተኛ ተቆጣጣሪ ውሳኔ ተላልፏል'
                : 'Escalated to Higher Supervisor'}
            </span>
          </div>
        )}

        {result.complaintStage === 'FinalDecision' && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              {result.finalDecision === 'AgreedWithEmployee'
                ? lang === 'am'
                  ? 'ውሳኔ፡ ከሰራተኛው ጋር ተስማምቷል'
                  : 'Final Outcome: Agreed with Employee'
                : lang === 'am'
                ? 'ውሳኔ፡ የመጀመሪያው ውጤት ጸንቷል'
                : 'Final Outcome: Upheld Original Result'}
            </span>
          </div>
        )}
      </div>

      {/* 3-Stage Stepper */}
      <div className="border-t border-slate-100 px-6 py-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {STAGES.map((stage, idx) => {
            const reached = activeIdx >= idx;
            const isCurrent = activeIdx === idx;
            return (
              <div
                key={stage.key}
                className={`flex items-center gap-3 rounded-lg border px-3.5 py-2.5 ${
                  isCurrent
                    ? 'border-emerald-300 bg-emerald-50/50'
                    : reached
                    ? 'border-slate-200 bg-slate-50/60'
                    : 'border-slate-100 bg-white'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono-tabular text-xs font-bold ${
                    isCurrent
                      ? 'bg-emerald-600 text-white'
                      : reached
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold ${
                      reached ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {lang === 'am' ? stage.labelAm : stage.labelEn}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {stage.key === 'WithSupervisor' &&
                      (lang === 'am' ? 'ከፍተኛው 2 የሥራ ቀናት' : 'Max 2 working days SLA')}
                    {stage.key === 'Escalated' &&
                      (lang === 'am' ? 'የከፍተኛ ተቆጣጣሪ ግምገማ' : 'Higher Supervisor Review')}
                    {stage.key === 'FinalDecision' &&
                      (lang === 'am' ? 'የመጨረሻ ውሳኔ' : 'Binding Closure')}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Rejection Reason & Supervisor Notification Summary */}
      <div className="grid grid-cols-1 gap-4 border-t border-slate-100 px-6 py-4 md:grid-cols-2">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {dict.resultAcceptance.rejectReasonLabel}
          </div>
          <p className="text-xs leading-relaxed text-slate-800">
            {result.rejectionReason || '—'}
          </p>
        </div>

        <div className="space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <BellRing className="h-3.5 w-3.5 text-emerald-600" />
            <span>{lang === 'am' ? 'የSLA እና የማሳወቂያ ሁኔታ' : 'Notification & SLA Status'}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-800">
            <UserCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>
              {result.supervisorNotified
                ? lang === 'am'
                  ? `ለተቆጣጣሪ (${result.supervisorNameEn}) ማሳወቂያ ተልኳል`
                  : `Complaint notification delivered to ${result.supervisorNameEn}`
                : lang === 'am'
                ? 'ማሳወቂያ በመጠባበቅ ላይ'
                : 'Notification pending'}
            </span>
          </div>
          {result.complaintResolutionDeadlineGc && (
            <div>
              {lang === 'am' ? 'የ2 የሥራ ቀን የመጨረሻ ጊዜ፡' : '2-Working-Day SLA Deadline:'}{' '}
              <DualDateText gcDate={result.complaintResolutionDeadlineGc} includeTime />
            </div>
          )}
          {result.finalDecisionComment && (
            <div className="pt-1 text-slate-800">
              <span className="font-semibold">
                {lang === 'am' ? 'የውሳኔ አስተያየት፡' : 'Decision Note:'}
              </span>{' '}
              {result.finalDecisionComment}
            </div>
          )}
        </div>
      </div>

      {/* Chronological Timeline of Actions */}
      <div className="border-t border-slate-100 px-6 py-4">
        <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {lang === 'am' ? 'የድርጊቶች ታሪክ' : 'Timeline of Actions'}
        </div>
        <ol className="space-y-3">
          {timeline.map((entry, idx) => (
            <li key={entry.id} className="flex items-start gap-3">
              <div className="mt-0.5 flex flex-col items-center">
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 bg-white font-mono-tabular text-[10px] font-semibold text-slate-700">
                  {idx + 1}
                </span>
              </div>
              <div className="min-w-0 flex-1 border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    {lang === 'am' ? entry.actionLabelAm : entry.actionLabelEn}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    <DualDateText gcDate={entry.timestampGc} includeTime />
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {entry.actorName} · {entry.actorRole}
                </div>
                {entry.comment && (
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {entry.comment}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
