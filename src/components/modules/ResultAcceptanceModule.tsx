import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { BscEmployeeResult } from '../../types/admin';
import { ComplaintStatusView } from '../bsc/ComplaintStatusView';
import { EmployeeBscResultCard } from '../bsc/EmployeeBscResultCard';
import { HigherSupervisorView } from '../bsc/HigherSupervisorView';
import { RejectResultModal } from '../bsc/RejectResultModal';
import { SupervisorComplaintView } from '../bsc/SupervisorComplaintView';

interface ResultReviewsPayload {
  results: BscEmployeeResult[];
  myResult: BscEmployeeResult | null;
  supervisorQueue: BscEmployeeResult[];
  higherSupervisorQueue: BscEmployeeResult[];
  summary: {
    totalCount: number;
    pendingCount: number;
    acceptedCount: number;
    autoAcceptedCount: number;
    withSupervisorCount: number;
    escalatedCount: number;
    finalizedCount: number;
  };
  capabilities: {
    canSupervisorAct: boolean;
    canFinalDecide: boolean;
  };
}

export const ResultAcceptanceModule: React.FC<{
  initialTab?: 'employee' | 'supervisor' | 'higher';
}> = ({ initialTab = 'employee' }) => {
  const { lang, dict, can, activePersonaId, pushToast } = useAdmin();

  const [activeTab, setActiveTab] = useState<'employee' | 'supervisor' | 'higher'>(initialTab);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [payload, setPayload] = useState<ResultReviewsPayload | null>(null);
  const [selectedResultId, setSelectedResultId] = useState<string>('');
  const [rejectTarget, setRejectTarget] = useState<BscEmployeeResult | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<ResultReviewsPayload>('/api/bsc/result-reviews');
      setPayload(data);
      const allResults = Array.isArray(data.results) ? data.results : [];
      setSelectedResultId((prev) => {
        if (prev && allResults.some((r) => r.id === prev)) return prev;
        return data.myResult?.id ?? allResults[0]?.id ?? '';
      });
    } catch (err) {
      pushToast({
        title: lang === 'am' ? 'መረጃ መጫን አልተሳካም' : 'Load Error',
        message: err instanceof Error ? err.message : 'Failed to load BSC results',
        kind: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [lang, pushToast]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews, activePersonaId]);

  const handleAccept = async (resultId: string) => {
    setSubmitting(true);
    try {
      await apiRequest<BscEmployeeResult>(`/api/bsc/result-reviews/${resultId}/accept`, {
        method: 'POST',
      });
      pushToast({
        title: lang === 'am' ? 'ውጤቱ ተቀባይነት አግኝቷል' : 'BSC Result Accepted',
        message:
          lang === 'am'
            ? 'የBSC ግምገማ ውጤትዎ በተሳካ ሁኔታ ተረጋግጧል።'
            : 'Your BSC evaluation result has been formally accepted and logged.',
        kind: 'success',
      });
      await loadReviews();
    } catch (err) {
      pushToast({
        title: lang === 'am' ? 'ተግባሩ አልተሳካም' : 'Action Failed',
        message: err instanceof Error ? err.message : 'Unable to accept result',
        kind: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectSubmit = async (resultId: string, reason: string) => {
    setSubmitting(true);
    try {
      await apiRequest<BscEmployeeResult>(`/api/bsc/result-reviews/${resultId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setRejectTarget(null);
      pushToast({
        title: lang === 'am' ? 'ቅሬታ ለተቆጣጣሪ ተልኳል' : 'Complaint Sent to Supervisor',
        message:
          lang === 'am'
            ? 'ቅሬታዎ ተመዝግቦ ለተቆጣጣሪዎ ማሳወቂያ ደርሷል (2 የሥራ ቀናት SLA)።'
            : 'Rejection recorded. Your Supervisor has been notified with a 2-working-day resolution window.',
        kind: 'info',
      });
      await loadReviews();
    } catch (err) {
      pushToast({
        title: lang === 'am' ? 'ማስገባት አልተሳካም' : 'Submission Error',
        message: err instanceof Error ? err.message : 'Unable to submit rejection',
        kind: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSupervisorAction = async (
    resultId: string,
    body: {
      decision: 'AgreeWithEmployee' | 'UpholdOriginalResult' | 'Escalate';
      comment: string;
      revisedScore?: number;
    }
  ) => {
    setSubmitting(true);
    try {
      await apiRequest<BscEmployeeResult>(
        `/api/bsc/result-reviews/${resultId}/supervisor-action`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      );
      pushToast({
        title: lang === 'am' ? 'የተቆጣጣሪ ውሳኔ ተመዝግቧል' : 'Supervisor Decision Recorded',
        message:
          body.decision === 'Escalate'
            ? lang === 'am'
              ? 'ጉዳዩ ወደ ከፍተኛ ተቆጣጣሪ ተላልፏል።'
              : 'Complaint escalated to Higher Supervisor for final binding review.'
            : lang === 'am'
            ? 'ቅሬታው በተቆጣጣሪ ውሳኔ ተዘግቷል።'
            : 'Complaint resolved and recorded in the immutable audit log.',
        kind: 'success',
      });
      await loadReviews();
    } catch (err) {
      pushToast({
        title: lang === 'am' ? 'ተግባሩ አልተሳካም' : 'Supervisor Action Failed',
        message: err instanceof Error ? err.message : 'Unable to save supervisor action',
        kind: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalDecision = async (
    resultId: string,
    body: {
      decision: 'AgreeWithEmployee' | 'UpholdOriginalResult';
      comment: string;
      revisedScore?: number;
    }
  ) => {
    setSubmitting(true);
    try {
      await apiRequest<BscEmployeeResult>(
        `/api/bsc/result-reviews/${resultId}/final-decision`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      );
      pushToast({
        title: lang === 'am' ? 'የመጨረሻ ውሳኔ ተሰጥቷል' : 'Final Binding Decision Issued',
        message:
          lang === 'am'
            ? 'የከፍተኛ ተቆጣጣሪ የመጨረሻ ውሳኔ ተመዝግቧል።'
            : 'Higher Supervisor final decision saved and employee notified.',
        kind: 'success',
      });
      await loadReviews();
    } catch (err) {
      pushToast({
        title: lang === 'am' ? 'ውሳኔ ማስቀመጥ አልተሳካም' : 'Final Decision Failed',
        message: err instanceof Error ? err.message : 'Unable to save final decision',
        kind: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const allResults = Array.isArray(payload?.results) ? payload.results : [];
  const activeResult =
    allResults.find((r) => r.id === selectedResultId) ?? payload?.myResult ?? allResults[0] ?? null;
  const supervisorQueue = Array.isArray(payload?.supervisorQueue) ? payload.supervisorQueue : [];
  const higherSupervisorQueue = Array.isArray(payload?.higherSupervisorQueue)
    ? payload.higherSupervisorQueue
    : [];

  const summary = payload?.summary ?? {
    totalCount: 0,
    pendingCount: 0,
    acceptedCount: 0,
    autoAcceptedCount: 0,
    withSupervisorCount: 0,
    escalatedCount: 0,
    finalizedCount: 0,
  };

  const canRespond = can('ResultAcceptance', 'Update');
  const canSupervisorAct = payload?.capabilities?.canSupervisorAct ?? false;
  const canFinalDecide = payload?.capabilities?.canFinalDecide ?? false;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
            {dict.resultAcceptance.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{dict.resultAcceptance.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={loadReviews}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{lang === 'am' ? 'አድስ' : 'Refresh'}</span>
        </button>
      </div>

      {/* Compact Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === 'am' ? 'ምላሽ የሚጠብቁ' : 'Pending Employee Response'}
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-slate-950">
            {summary.pendingCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === 'am' ? 'ተቀባይነት / በራስ-ሰር' : 'Accepted / Auto-Accepted'}
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700">
            {summary.acceptedCount + summary.autoAcceptedCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === 'am' ? 'ከተቆጣጣሪ ጋር (2 ቀን SLA)' : 'With Supervisor (2-Day SLA)'}
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-amber-700">
            {summary.withSupervisorCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === 'am' ? 'ወደ ከፍተኛ ተቆጣጣሪ የቀረቡ' : 'Escalated / Final Decision'}
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-red-700">
            {summary.escalatedCount + summary.finalizedCount}
          </div>
        </div>
      </div>

      {/* Segmented Role Tabs & Record Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'employee'}
            onClick={() => setActiveTab('employee')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'employee'
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {dict.resultAcceptance.tabEmployee}
          </button>

          {canSupervisorAct && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'supervisor'}
              onClick={() => setActiveTab('supervisor')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'supervisor'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {dict.resultAcceptance.tabSupervisor}{' '}
              <span className="ml-1 font-mono-tabular">({supervisorQueue.length})</span>
            </button>
          )}

          {(canSupervisorAct || canFinalDecide) && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'higher'}
              onClick={() => setActiveTab('higher')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'higher'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {dict.resultAcceptance.tabHigherSupervisor}{' '}
              <span className="ml-1 font-mono-tabular">
                ({higherSupervisorQueue.filter((c) => c.complaintStage === 'Escalated').length})
              </span>
            </button>
          )}
        </div>

        {activeTab === 'employee' && allResults.length > 1 && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="bsc-result-record-select"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              {lang === 'am' ? 'የውጤት መዝገብ፡' : 'Result Record:'}
            </label>
            <select
              id="bsc-result-record-select"
              value={activeResult?.id ?? ''}
              onChange={(e) => setSelectedResultId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
            >
              {allResults.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} — {lang === 'am' ? r.employeeNameAm : r.employeeNameEn} (
                  {r.status === 'AutoAccepted' ? dict.resultAcceptance.autoAcceptedLabel : r.status})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Active Tab Content */}
      {loading && !payload ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          {dict.common.loading}
        </div>
      ) : activeTab === 'employee' ? (
        activeResult ? (
          <div className="space-y-6">
            <EmployeeBscResultCard
              result={activeResult}
              canRespond={canRespond}
              submitting={submitting}
              onAccept={handleAccept}
              onOpenRejectModal={setRejectTarget}
              onDeadlineExpired={loadReviews}
            />
            <ComplaintStatusView result={activeResult} />
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
            {dict.common.noData}
          </div>
        )
      ) : activeTab === 'supervisor' ? (
        <SupervisorComplaintView
          queue={supervisorQueue}
          submitting={submitting}
          onSupervisorAction={handleSupervisorAction}
        />
      ) : (
        <HigherSupervisorView
          queue={higherSupervisorQueue}
          canFinalDecide={canFinalDecide}
          submitting={submitting}
          onFinalDecision={handleFinalDecision}
        />
      )}

      {/* Reject Modal */}
      <RejectResultModal
        open={Boolean(rejectTarget)}
        result={rejectTarget}
        submitting={submitting}
        onClose={() => setRejectTarget(null)}
        onSubmit={handleRejectSubmit}
      />
    </div>
  );
};
