import React, { useEffect, useState } from 'react';
import { CheckCircle2, Gavel, ShieldAlert } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { BscEmployeeResult } from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { StatusMarker } from '../common/StatusMarker';

interface HigherSupervisorViewProps {
  queue: BscEmployeeResult[];
  canFinalDecide: boolean;
  submitting: boolean;
  onFinalDecision: (
    resultId: string,
    payload: {
      decision: 'AgreeWithEmployee' | 'UpholdOriginalResult';
      comment: string;
      revisedScore?: number;
    }
  ) => Promise<void>;
}

export const HigherSupervisorView: React.FC<HigherSupervisorViewProps> = ({
  queue,
  canFinalDecide,
  submitting,
  onFinalDecision,
}) => {
  const { lang, dict } = useAdmin();
  const safeQueue = Array.isArray(queue) ? queue : [];
  const [selectedId, setSelectedId] = useState<string>(safeQueue[0]?.id ?? '');
  const [decision, setDecision] = useState<'AgreeWithEmployee' | 'UpholdOriginalResult'>(
    'AgreeWithEmployee'
  );
  const [revisedScore, setRevisedScore] = useState('');
  const [comment, setComment] = useState('');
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
      setDecision('AgreeWithEmployee');
      setRevisedScore(String(Math.min(100, Number((selected.overallScore + 6).toFixed(1)))));
    }
  }, [selected?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const trimmed = comment.trim();
    if (!trimmed) {
      setValidationError(dict.resultAcceptance.decisionCommentRequired);
      return;
    }
    setValidationError('');
    await onFinalDecision(selected.id, {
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
        <Gavel className="mx-auto h-8 w-8 text-slate-400" />
        <h3 className="mt-3 text-sm font-semibold text-slate-900">
          {lang === 'am'
            ? 'ወደ ከፍተኛ ተቆጣጣሪ የቀረበ ጉዳይ የለም'
            : 'No Escalated BSC Cases'}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {lang === 'am'
            ? 'በ2 የሥራ ቀናት ያልተፈቱ ወይም በተቆጣጣሪ የተላለፉ ቅሬታዎች እዚህ ይታያሉ።'
            : 'Complaints escalated manually or automatically after the 2-working-day SLA will appear here.'}
        </p>
      </section>
    );
  }

  const timeline = selected && Array.isArray(selected.timeline) ? selected.timeline : [];
  const isClosed = selected?.complaintStage === 'FinalDecision';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Escalated Cases Queue */}
      <aside className="rounded-xl border border-slate-200 bg-white lg:col-span-4">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            {dict.resultAcceptance.higherSupervisorTitle} ({safeQueue.length})
          </h3>
        </div>
        <ul className="divide-y divide-slate-100">
          {safeQueue.map((item) => {
            const isSelected = item.id === selected?.id;
            const finalized = item.complaintStage === 'FinalDecision';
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
                    <StatusMarker
                      label={
                        finalized
                          ? lang === 'am'
                            ? 'ተዘግቷል'
                            : 'Closed'
                          : lang === 'am'
                          ? 'ውሳኔ ይጠብቃል'
                          : 'Needs Decision'
                      }
                      tone={finalized ? 'success' : 'danger'}
                      icon={finalized ? 'check' : 'warn'}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="truncate">
                      {item.id} · {item.branchNameEn}
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-700 shrink-0">
                      {item.overallScore.toFixed(1)}%
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* Right Full Case History & Final Decision Panel */}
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
                {lang === 'am' ? 'የመጀመሪያ ውጤት፡' : 'Original Score:'}{' '}
                <span className="font-mono-tabular font-bold text-slate-900">
                  {selected.overallScore.toFixed(1)}%
                </span>{' '}
                · {lang === 'am' ? 'ተቆጣጣሪ፡' : 'Supervisor:'} {selected.supervisorNameEn}
              </p>
            </div>

            {selected.escalatedAtGc && (
              <div className="text-right text-xs">
                <div className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>{lang === 'am' ? 'ወደ ከፍተኛ ተቆጣጣሪ የቀረበ' : 'Escalated Case'}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  <DualDateText gcDate={selected.escalatedAtGc} includeTime />
                </div>
              </div>
            )}
          </div>

          {/* Full Case History */}
          <div className="border-t border-slate-100 px-6 py-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {dict.resultAcceptance.rejectReasonLabel}
                </div>
                <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-800">
                  {selected.rejectionReason || '—'}
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {lang === 'am' ? 'የማስተላለፍ ምክንያት' : 'Escalation Trigger / Supervisor Note'}
                </div>
                <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-800">
                  {selected.escalationReason || selected.supervisorComment || '—'}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {lang === 'am' ? 'ሙሉ የጉዳይ ታሪክ' : 'Complete Case History'}
              </div>
              <ol className="space-y-2.5">
                {timeline.map((entry, idx) => (
                  <li key={entry.id} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white font-mono-tabular text-[10px] font-semibold text-slate-700">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">
                          {lang === 'am' ? entry.actionLabelAm : entry.actionLabelEn}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          <DualDateText gcDate={entry.timestampGc} includeTime />
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {entry.actorName} · {entry.actorRole}
                      </div>
                      {entry.comment && (
                        <p className="mt-1 text-xs text-slate-700">{entry.comment}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Final Decision Panel or Closed Summary */}
          {isClosed ? (
            <div className="border-t border-slate-100 bg-emerald-50/40 px-6 py-5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {selected.finalDecision === 'AgreedWithEmployee'
                    ? lang === 'am'
                      ? `የመጨረሻ ውሳኔ፡ ከሰራተኛው ጋር ተስማምቷል (${selected.revisedScore?.toFixed(1)}%)`
                      : `Final Decision: Agreed with Employee (${selected.revisedScore?.toFixed(1)}%)`
                    : lang === 'am'
                    ? `የመጨረሻ ውሳኔ፡ የመጀመሪያው ውጤት (${selected.overallScore.toFixed(1)}%) ጸንቷል`
                    : `Final Decision: Upheld Original Result (${selected.overallScore.toFixed(1)}%)`}
                </span>
              </div>
              <p className="text-xs text-slate-700">{selected.finalDecisionComment}</p>
              <p className="text-[11px] text-slate-500">
                {selected.finalDecisionBy} ·{' '}
                {selected.finalDecisionAtGc && (
                  <DualDateText gcDate={selected.finalDecisionAtGc} includeTime />
                )}
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="border-t border-slate-100 px-6 py-5 space-y-4"
            >
              <div className="text-xs font-semibold text-slate-900">
                {lang === 'am'
                  ? 'የከፍተኛ ተቆጣጣሪ የመጨረሻ ውሳኔ አማራጮች'
                  : 'Final Decision Options'}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-xs transition-colors ${
                    decision === 'AgreeWithEmployee'
                      ? 'border-emerald-500 bg-emerald-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="higher-final-decision"
                    checked={decision === 'AgreeWithEmployee'}
                    onChange={() => setDecision('AgreeWithEmployee')}
                    className="mt-0.5 accent-emerald-600"
                  />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {dict.resultAcceptance.agreeWithEmployee}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {lang === 'am'
                        ? 'የሰራተኛውን ማስረጃ ተቀብሎ ውጤቱን ያሻሽላል'
                        : 'Accept employee justification and approve revised BSC score'}
                    </div>
                  </div>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-xs transition-colors ${
                    decision === 'UpholdOriginalResult'
                      ? 'border-emerald-500 bg-emerald-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="higher-final-decision"
                    checked={decision === 'UpholdOriginalResult'}
                    onChange={() => setDecision('UpholdOriginalResult')}
                    className="mt-0.5 accent-emerald-600"
                  />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {dict.resultAcceptance.upholdOriginal}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {lang === 'am'
                        ? 'የተመዘገበውን የመጀመሪያ ውጤት ያጸናል'
                        : 'Confirm original published score as final binding grade'}
                    </div>
                  </div>
                </label>
              </div>

              {decision === 'AgreeWithEmployee' && (
                <div className="max-w-xs space-y-1.5">
                  <label
                    htmlFor="higher-revised-score"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    {lang === 'am' ? 'የመጨረሻ የተሻሻለ ውጤት (%)' : 'Approved Revised Score (%)'}
                  </label>
                  <input
                    id="higher-revised-score"
                    type="number"
                    step="0.1"
                    min={0}
                    max={120}
                    value={revisedScore}
                    onChange={(e) => setRevisedScore(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="higher-decision-comment"
                  className="block text-xs font-semibold text-slate-800"
                >
                  {lang === 'am' ? 'የመጨረሻ ውሳኔ አስተያየት' : 'Decision Comment'}{' '}
                  <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="higher-decision-comment"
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
                      ? 'የመጨረሻ ውሳኔውን ምክንያት በግልጽ ይጻፉ...'
                      : 'Enter mandatory justification for the final binding decision...'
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

              <div className="flex items-center justify-between gap-4">
                {!canFinalDecide && (
                  <p className="text-xs text-amber-700">
                    {lang === 'am'
                      ? 'የመጨረሻ ውሳኔ ለመስጠት የBranchDirector ወይም Admin ፈቃድ ያስፈልጋል።'
                      : 'Approve permission (Branch Director / Enterprise Admin) is required to finalize.'}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={!canFinalDecide || submitting}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Gavel className="h-3.5 w-3.5 shrink-0" />
                  <span>{dict.resultAcceptance.submitFinalDecision}</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
};
