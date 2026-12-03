import React, { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { BscEmployeeResult } from '../../types/admin';
import { getRemainingWorkingDays } from '../../utils/workingDays';
import { DualDateText } from '../common/DualDateInput';

interface SupervisorComplaintViewProps {
  queue: BscEmployeeResult[];
  submitting: boolean;
  onSupervisorAction: (
    resultId: string,
    payload: {
      decision: 'AgreeWithEmployee' | 'UpholdOriginalResult' | 'Escalate';
      comment: string;
      revisedScore?: number;
    }
  ) => Promise<void>;
}

export const SupervisorComplaintView: React.FC<SupervisorComplaintViewProps> = ({
  queue,
  submitting,
  onSupervisorAction,
}) => {
  const { lang, dict } = useAdmin();
  const safeQueue = Array.isArray(queue) ? queue : [];
  const [selectedId, setSelectedId] = useState<string>(safeQueue[0]?.id ?? '');
  const [comment, setComment] = useState('');
  const [revisedScore, setRevisedScore] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (safeQueue.length === 0) {
      setSelectedId('');
      return;
    }
    if (!safeQueue.some((item) => item.id === selectedId)) {
      setSelectedId(safeQueue[0].id);
    }
  }, [safeQueue, selectedId]);

  const selected = safeQueue.find((item) => item.id === selectedId) ?? null;

  useEffect(() => {
    if (selected) {
      setComment('');
      setValidationError('');
      setRevisedScore(String(Math.min(100, Number((selected.overallScore + 5).toFixed(1)))));
    }
  }, [selected?.id]);

  const handleAction = async (
    decision: 'AgreeWithEmployee' | 'UpholdOriginalResult' | 'Escalate'
  ) => {
    if (!selected) return;
    const trimmed = comment.trim();
    if (!trimmed) {
      setValidationError(
        lang === 'am'
          ? 'ውሳኔ ከመስጠትዎ በፊት የተቆጣጣሪ አስተያየት መጻፍ አስፈላጊ ነው።'
          : 'A supervisor review comment is required before submitting.'
      );
      return;
    }
    setValidationError('');
    await onSupervisorAction(selected.id, {
      decision,
      comment: trimmed,
      revisedScore:
        decision === 'AgreeWithEmployee' && revisedScore.trim()
          ? Number(revisedScore)
          : undefined,
    });
  };

  if (safeQueue.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <ShieldCheck className="mx-auto h-8 w-8 text-emerald-600" />
        <h3 className="mt-3 text-sm font-semibold text-slate-900">
          {lang === 'am'
            ? 'በተቆጣጣሪ ግምገማ ላይ ያለ ቅሬታ የለም'
            : 'No Pending Employee Complaints'}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {lang === 'am'
            ? 'ሁሉም የተቆጣጣሪ ቅሬታዎች ተፈተዋል ወይም ወደ ከፍተኛ ተቆጣጣሪ ተላልፈዋል።'
            : 'All BSC complaints within your scope have been resolved or escalated.'}
        </p>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Queue List */}
      <aside className="rounded-xl border border-slate-200 bg-white lg:col-span-4">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            {dict.resultAcceptance.supervisorViewTitle} ({safeQueue.length})
          </h3>
        </div>
        <ul className="divide-y divide-slate-100">
          {safeQueue.map((item) => {
            const isSelected = item.id === selected?.id;
            const daysLeft = item.complaintResolutionDeadlineGc
              ? getRemainingWorkingDays(item.complaintResolutionDeadlineGc)
              : 0;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full px-5 py-3.5 text-left transition-colors ${
                    isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {lang === 'am' ? item.employeeNameAm : item.employeeNameEn}
                    </span>
                    <span className="font-mono-tabular text-xs font-bold text-slate-900 shrink-0">
                      {item.overallScore.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="truncate">
                      {item.employeeCode} · {item.branchNameEn}
                    </span>
                    <span className="font-mono-tabular font-semibold text-amber-700 shrink-0">
                      {daysLeft.toFixed(1)}d / 2d
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* Right Complaint Review Panel */}
      {selected && (
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-5">
            <div>
              <div className="text-xs text-slate-500">
                <span className="font-mono-tabular font-semibold text-slate-700">
                  {selected.id}
                </span>{' '}
                · {selected.employeeCode} · {selected.orgUnitNameEn}
              </div>
              <h3 className="mt-1 font-display text-lg font-bold text-slate-950">
                {lang === 'am' ? selected.employeeNameAm : selected.employeeNameEn}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'am' ? selected.periodNameAm : selected.periodNameEn} ·{' '}
                {lang === 'am' ? 'የመጀመሪያ ውጤት፡' : 'Original Score:'}{' '}
                <span className="font-mono-tabular font-bold text-slate-900">
                  {selected.overallScore.toFixed(1)}% ({selected.ratingTierCode})
                </span>
              </p>
            </div>

            {selected.complaintResolutionDeadlineGc && (
              <div className="text-right text-xs">
                <div className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                  <Clock className="h-3.5 w-3.5" />
                  <span className="font-mono-tabular">
                    {getRemainingWorkingDays(selected.complaintResolutionDeadlineGc).toFixed(1)} / 2.0{' '}
                    {lang === 'am' ? 'የሥራ ቀናት ቀርተዋል' : 'working days left'}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {lang === 'am' ? 'መጨረሻ፡' : 'Auto-escalates:'}{' '}
                  <DualDateText gcDate={selected.complaintResolutionDeadlineGc} includeTime />
                </div>
              </div>
            )}
          </div>

          {/* Employee Rejection Reason */}
          <div className="border-t border-slate-100 px-6 py-4 space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {dict.resultAcceptance.rejectReasonLabel}
            </div>
            <p className="rounded-lg bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-800">
              {selected.rejectionReason || '—'}
            </p>
          </div>

          {/* Supervisor Decision Form */}
          <div className="border-t border-slate-100 px-6 py-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="supervisor-review-comment"
                  className="block text-xs font-semibold text-slate-800"
                >
                  {lang === 'am' ? 'የተቆጣጣሪ አስተያየት' : 'Supervisor Comment'}{' '}
                  <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="supervisor-review-comment"
                  rows={4}
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    if (validationError && e.target.value.trim()) {
                      setValidationError('');
                    }
                  }}
                  placeholder={
                    lang === 'am'
                      ? 'የሰራተኛውን ማስረጃ ከገመገሙ በኋላ አስተያየትዎን ያስገቡ...'
                      : 'Document your review findings, evidence verification, or reason for escalation...'
                  }
                  className={`w-full rounded-lg border bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                    validationError
                      ? 'border-red-500 focus:border-red-600'
                      : 'border-slate-300 focus:border-emerald-600'
                  }`}
                />
                {validationError && (
                  <p role="alert" className="text-xs font-medium text-red-600">
                    {validationError}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="supervisor-revised-score"
                  className="block text-xs font-semibold text-slate-800"
                >
                  {lang === 'am'
                    ? 'የተሻሻለ ውጤት (% ከተስማሙ)'
                    : 'Adjusted Score (% if Agreed)'}
                </label>
                <input
                  id="supervisor-revised-score"
                  type="number"
                  step="0.1"
                  min={0}
                  max={120}
                  value={revisedScore}
                  onChange={(e) => setRevisedScore(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
                <p className="text-[11px] leading-relaxed text-slate-500">
                  {lang === 'am'
                    ? '«ከሰራተኛው ጋር ተስማማ» ሲመረጥ ብቻ ይተገበራል።'
                    : 'Applied only when choosing Agree with Employee.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction('AgreeWithEmployee')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{dict.resultAcceptance.agreeWithEmployee}</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction('UpholdOriginalResult')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>{dict.resultAcceptance.upholdOriginal}</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleAction('Escalate')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                <span>{dict.resultAcceptance.escalateBtn}</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
