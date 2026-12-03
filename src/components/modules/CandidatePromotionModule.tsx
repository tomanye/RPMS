import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bell,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  GitCommitHorizontal,
  Plus,
  Search,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  Employee,
  PromotionCandidate,
  PromotionNotificationEntry,
  PromotionWorkflowStage,
} from '../../types/admin';
import { DualDateInput, DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface PromotionsResponse {
  candidates: PromotionCandidate[];
  eligiblePerformers: Employee[];
  notifications: PromotionNotificationEntry[];
}

const WORKFLOW_STEPS: {
  stage: PromotionWorkflowStage;
  stepNum: number;
  labelEn: string;
  labelAm: string;
  roleOwner: string;
}[] = [
  {
    stage: 'Nominated',
    stepNum: 1,
    labelEn: 'Nominated',
    labelAm: 'እጩ የቀረበ',
    roleOwner: 'Department / Branch Supervisor',
  },
  {
    stage: 'SupervisorVerification',
    stepNum: 2,
    labelEn: 'Supervisor Verification',
    labelAm: 'የተቆጣጣሪ ማረጋገጫ',
    roleOwner: 'Branch / Directorate Head',
  },
  {
    stage: 'HrCalibration',
    stepNum: 3,
    labelEn: 'HR Calibration',
    labelAm: 'የHR 20-70-10 ማጣሪያ',
    roleOwner: 'HR Governance Committee',
  },
  {
    stage: 'FinalReview',
    stepNum: 4,
    labelEn: 'Final Review',
    labelAm: 'የመጨረሻ ግምገማ',
    roleOwner: 'Executive / General Director',
  },
];

function getStageMeta(stage: PromotionWorkflowStage) {
  return (
    WORKFLOW_STEPS.find((s) => s.stage === stage) || {
      stage,
      stepNum: stage === 'Approved' ? 5 : 0,
      labelEn: stage,
      labelAm: stage,
      roleOwner: 'Executive Committee',
    }
  );
}

function getNextStageMeta(stage: PromotionWorkflowStage) {
  const idx = WORKFLOW_STEPS.findIndex((s) => s.stage === stage);
  if (idx === -1 || idx >= WORKFLOW_STEPS.length - 1) return null;
  return WORKFLOW_STEPS[idx + 1];
}

export const CandidatePromotionModule: React.FC = () => {
  const { dict, lang, can, pushToast } = useAdmin();

  const [candidates, setCandidates] = useState<PromotionCandidate[]>([]);
  const [eligiblePerformers, setEligiblePerformers] = useState<Employee[]>([]);
  const [notifications, setNotifications] = useState<PromotionNotificationEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Nomination Popup
  const [nominateOpen, setNominateOpen] = useState(false);
  const [nomForm, setNomForm] = useState({
    employeeId: '',
    proposedJobTitleEn: '',
    proposedGrade: 'G-14',
    proposedGrossSalaryEtb: 0,
    effectiveDateGc: new Date().toISOString().slice(0, 10),
    justification: '',
  });
  const [nomError, setNomError] = useState('');

  // Multi-Step Advance / Final Approve / Reject Popup
  const [decisionTarget, setDecisionTarget] = useState<{
    candidate: PromotionCandidate;
    action: 'advance' | 'approve' | 'reject';
  } | null>(null);
  const [remarks, setRemarks] = useState('');

  // Workflow Stage Stepper & Notification History Modal
  const [inspectCandidate, setInspectCandidate] = useState<PromotionCandidate | null>(null);

  const loadPromotions = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiRequest<PromotionsResponse>(`/api/promotions?${qs.toString()}`);
      setCandidates(Array.isArray(res?.candidates) ? res.candidates : []);
      setEligiblePerformers(Array.isArray(res?.eligiblePerformers) ? res.eligiblePerformers : []);
      setNotifications(Array.isArray(res?.notifications) ? res.notifications : []);
    } catch (err) {
      pushToast({ title: 'Promotions Load Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, pushToast]);

  useEffect(() => {
    loadPromotions();
  }, [loadPromotions]);

  const openNominationFor = (emp?: Employee) => {
    const target = emp || eligiblePerformers[0];
    if (!target) {
      pushToast({
        title: 'No Eligible Candidates',
        message: 'All top performers already have active nominations.',
        kind: 'info',
      });
      return;
    }
    const gradeNum = parseInt(target.jobGrade.replace(/\D/g, ''), 10) || 11;
    const nextGrade = `G-${Math.min(18, gradeNum + 1)}`;
    setNomForm({
      employeeId: target.id,
      proposedJobTitleEn: `Senior ${target.jobTitleEn.replace(/^Senior\s+/i, '')}`,
      proposedGrade: nextGrade,
      proposedGrossSalaryEtb: target.grossSalaryEtb + 5500,
      effectiveDateGc: new Date().toISOString().slice(0, 10),
      justification: `Achieved ${target.latestAppraisalScore}% appraisal rating with ${target.completedTasksCount}/${target.assignedTasksCount} verified performance tasks completed.`,
    });
    setNomError('');
    setNominateOpen(true);
  };

  const submitNomination = async () => {
    if (!nomForm.employeeId || !nomForm.proposedJobTitleEn.trim() || !nomForm.proposedGrade.trim()) {
      setNomError(dict.common.requiredField);
      return;
    }
    try {
      await apiRequest('/api/promotions', {
        method: 'POST',
        body: JSON.stringify(nomForm),
      });
      setNominateOpen(false);
      await loadPromotions();
      pushToast({
        title: 'Promotion Nominated (Step 1/4)',
        message: 'Candidate queued for Supervisor Verification.',
        kind: 'success',
      });
    } catch (err) {
      setNomError((err as Error).message);
    }
  };

  const submitWorkflowAction = async () => {
    if (!decisionTarget || !remarks.trim()) return;
    const { candidate, action } = decisionTarget;
    try {
      if (action === 'advance') {
        const res = await apiRequest<{
          candidate: PromotionCandidate;
          notification: PromotionNotificationEntry | null;
        }>(`/api/promotions/${candidate.id}/advance`, {
          method: 'POST',
          body: JSON.stringify({ remarks }),
        });
        setDecisionTarget(null);
        setRemarks('');
        await loadPromotions();

        if (res.notification) {
          pushToast({
            title: lang === 'am' ? res.notification.titleAm : res.notification.titleEn,
            message: lang === 'am' ? res.notification.messageAm : res.notification.messageEn,
            kind: 'info',
          });
        } else {
          const nextMeta = getStageMeta(res.candidate.workflowStage);
          pushToast({
            title: `Advanced to Step ${nextMeta.stepNum}/4: ${nextMeta.labelEn}`,
            message: `${candidate.employeeCode} — ${candidate.fullNameEn}`,
            kind: 'success',
          });
        }
      } else {
        await apiRequest(`/api/promotions/${candidate.id}/${action}`, {
          method: 'POST',
          body: JSON.stringify({ remarks }),
        });
        setDecisionTarget(null);
        setRemarks('');
        await loadPromotions();
        pushToast({
          title:
            action === 'approve'
              ? 'Final Approval Complete · Salary Updated'
              : 'Promotion Nomination Rejected',
          message: `${candidate.employeeCode} — ${candidate.fullNameEn}`,
          kind: 'success',
        });
      }
    } catch (err) {
      pushToast({ title: 'Workflow Action Denied', message: (err as Error).message, kind: 'error' });
    }
  };

  const acknowledgeNotification = async (notifId: string) => {
    try {
      await apiRequest(`/api/promotions/notifications/${notifId}/acknowledge`, {
        method: 'POST',
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, acknowledged: true } : n))
      );
    } catch {
      // ignore
    }
  };

  const approvedCount = candidates.filter((c) => c.status === 'Approved').length;
  const finalReviewCount = candidates.filter((c) => c.workflowStage === 'FinalReview').length;
  const inPipelineCount = candidates.filter(
    (c) => c.status === 'Nominated' || c.status === 'UnderReview' || c.status === 'FinalReview'
  ).length;
  const unreadNotifs = notifications.filter((n) => !n.acknowledged);
  const pagedCandidates = candidates.slice((page - 1) * 15, page * 15);

  const columns: GridColumn<PromotionCandidate>[] = [
    {
      key: 'fullNameEn',
      header: 'Candidate & Branch',
      render: (c) => (
        <div>
          <div className="font-semibold text-slate-900">
            {lang === 'am' ? c.fullNameAm : c.fullNameEn}{' '}
            <span className="font-mono-tabular text-[11px] text-slate-500">({c.employeeCode})</span>
          </div>
          <div className="text-[11px] text-slate-500">
            {c.branchNameEn} · {c.orgUnitNameEn}
          </div>
        </div>
      ),
      exportValue: (c) => `${c.employeeCode} - ${c.fullNameEn}`,
    },
    {
      key: 'appraisalScore',
      header: dict.promotion.appraisalScore,
      render: (c) => (
        <div>
          <div className="font-mono-tabular text-sm font-bold text-emerald-700">
            {c.appraisalScore.toFixed(1)}% ({c.ratingTierCode})
          </div>
          <div className="font-mono-tabular text-[11px] text-slate-600">
            Tasks: {c.tasksCompleted}/{c.tasksAssigned} ({c.taskScorePercent}%)
          </div>
        </div>
      ),
      exportValue: (c) => `${c.appraisalScore}% (${c.tasksCompleted}/${c.tasksAssigned} tasks)`,
    },
    {
      key: 'proposedGrade',
      header: dict.promotion.proposedCompensation,
      render: (c) => (
        <div className="text-xs">
          <div className="font-semibold text-emerald-800">
            {c.currentGrade} → <span className="font-mono-tabular">{c.proposedGrade}</span> ·{' '}
            {c.proposedJobTitleEn}
          </div>
          <div className="font-mono-tabular text-[11px] text-slate-600">
            ETB {c.currentGrossSalaryEtb.toLocaleString()} →{' '}
            <span className="font-semibold text-emerald-700">
              ETB {c.proposedGrossSalaryEtb.toLocaleString()}
            </span>
          </div>
        </div>
      ),
      exportValue: (c) => `${c.currentGrade}->${c.proposedGrade} (ETB ${c.proposedGrossSalaryEtb})`,
    },
    {
      key: 'workflowStage',
      header: 'Multi-Step Stage',
      render: (c) => {
        const meta = getStageMeta(c.workflowStage);
        return (
          <div className="space-y-1">
            {c.workflowStage === 'Approved' ? (
              <StatusMarker label="Approved (4/4)" tone="success" icon="check" />
            ) : c.workflowStage === 'Rejected' ? (
              <StatusMarker label="Rejected" tone="danger" icon="error" />
            ) : c.workflowStage === 'FinalReview' ? (
              <StatusMarker label="Step 4/4 · Final Review" tone="info" icon="clock" />
            ) : (
              <StatusMarker
                label={`Step ${meta.stepNum}/4 · ${meta.labelEn}`}
                tone="warning"
                icon="clock"
              />
            )}
            <div className="flex items-center gap-1">
              {WORKFLOW_STEPS.map((step) => {
                const done =
                  c.workflowStage === 'Approved' ||
                  (c.workflowStage !== 'Rejected' && meta.stepNum >= step.stepNum);
                return (
                  <span
                    key={step.stage}
                    className={`h-1.5 w-6 rounded-sm ${
                      c.workflowStage === 'Rejected'
                        ? 'bg-red-200'
                        : done
                        ? 'bg-emerald-500'
                        : 'bg-slate-200'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        );
      },
      exportValue: (c) => c.workflowStage,
    },
    {
      key: 'effectiveDateGc',
      header: dict.common.effectiveDate,
      render: (c) => <DualDateText gcDate={c.effectiveDateGc} />,
      exportValue: (c) => c.effectiveDateGc,
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (c) => {
        const nextStage = getNextStageMeta(c.workflowStage);
        const isTerminal = c.workflowStage === 'Approved' || c.workflowStage === 'Rejected';
        return (
          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setInspectCandidate(c)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-700"
            >
              <GitCommitHorizontal className="h-3 w-3" />
              Workflow
            </button>

            {!isTerminal && nextStage && (
              <PermissionGuard module="CandidatePromotion" action="Approve">
                <button
                  type="button"
                  onClick={() => {
                    setDecisionTarget({ candidate: c, action: 'advance' });
                    setRemarks('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  <ArrowRight className="h-3 w-3" />
                  {nextStage.stage === 'FinalReview' ? 'Send to Final Review' : `Advance (${nextStage.stepNum}/4)`}
                </button>
              </PermissionGuard>
            )}

            {c.workflowStage === 'FinalReview' && (
              <PermissionGuard module="CandidatePromotion" action="Approve">
                <button
                  type="button"
                  onClick={() => {
                    setDecisionTarget({ candidate: c, action: 'approve' });
                    setRemarks('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
                >
                  <Check className="h-3 w-3" />
                  Final Approve
                </button>
              </PermissionGuard>
            )}

            {!isTerminal && (
              <PermissionGuard module="CandidatePromotion" action="Reject">
                <button
                  type="button"
                  onClick={() => {
                    setDecisionTarget({ candidate: c, action: 'reject' });
                    setRemarks('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                >
                  <XCircle className="h-3 w-3" />
                  {dict.common.reject}
                </button>
              </PermissionGuard>
            )}
          </div>
        );
      },
    },
  ];

  const selectedNomEmployee = eligiblePerformers.find((e) => e.id === nomForm.employeeId);
  const nextForDecision = decisionTarget ? getNextStageMeta(decisionTarget.candidate.workflowStage) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.promotion.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{dict.promotion.subtitle}</p>
        </div>

        <PermissionGuard module="CandidatePromotion" action="Create">
          <button
            type="button"
            onClick={() => openNominationFor()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {dict.promotion.nominateCandidate}
          </button>
        </PermissionGuard>
      </div>

      {/* Automated Final Review Notification Center */}
      {notifications.length > 0 && (
        <section className="rounded-xl border border-blue-200 bg-[#F4F8FF] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
              <Bell className="h-4 w-4 text-blue-600" />
              <span>
                Automated Final Review Notifications ({unreadNotifs.length} Unread · {notifications.length} Total)
              </span>
            </div>
            <span className="text-[11px] text-blue-700">
              Dispatched automatically via /hubs/bsc-realtime when candidates enter Step 4 (Final Review)
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {notifications.slice(0, 4).map((notif) => {
              const cand = candidates.find((c) => c.id === notif.candidateId);
              return (
                <div
                  key={notif.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-xs ${
                    notif.acknowledged
                      ? 'border-slate-200 bg-white/80 text-slate-600'
                      : 'border-blue-200 bg-white text-slate-900'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-blue-900">
                        {lang === 'am' ? notif.titleAm : notif.titleEn}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-400">
                        {notif.triggeredAtGc.slice(0, 16).replace('T', ' ')}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Recipients: {notif.recipientRoles.join(', ')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-700">
                      {lang === 'am' ? notif.messageAm : notif.messageEn}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {cand && cand.workflowStage === 'FinalReview' && (
                      <PermissionGuard module="CandidatePromotion" action="Approve">
                        <button
                          type="button"
                          onClick={() => {
                            setDecisionTarget({ candidate: cand, action: 'approve' });
                            setRemarks('');
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Finalize Approval
                        </button>
                      </PermissionGuard>
                    )}
                    {!notif.acknowledged && (
                      <button
                        type="button"
                        onClick={() => acknowledgeNotification(notif.id)}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-blue-300 hover:text-blue-700"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Pastel Promotion Pipeline KPI Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#C9EED9] bg-[#E9F9F0] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Eligible Top Performers</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-700">
            {eligiblePerformers.length}
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700">Score ≥ 88% & Tasks ≥ 90%</div>
        </div>

        <div className="rounded-xl border border-[#F8E2B4] bg-[#FEF7E6] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Active Workflow Pipeline</span>
            <Award className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-amber-700">
            {inPipelineCount}
          </div>
          <div className="mt-0.5 text-[11px] text-amber-700">Steps 1–4 In Progress</div>
        </div>

        <div className="rounded-xl border border-[#D3E2FE] bg-[#EEF4FF] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Final Review Queue</span>
            <Clock className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-blue-700">
            {finalReviewCount}
          </div>
          <div className="mt-0.5 text-[11px] text-blue-700">Auto-Notified Executives</div>
        </div>

        <div className="rounded-xl border border-[#C5EFEA] bg-[#E5FAF8] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Approved Promotions</span>
            <CheckSquare className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-teal-700">
            {approvedCount}
          </div>
          <div className="mt-0.5 text-[11px] text-teal-700">Grade & Salary Applied</div>
        </div>
      </div>

      {/* Top Performers Ready for Promotion Quick Bench */}
      {eligiblePerformers.length > 0 && (
        <section className="rounded-xl border border-emerald-200/80 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold text-slate-900">{dict.promotion.topPerformers}</h2>
              <p className="text-[11px] text-slate-500">
                Ranked by BSC Appraisal Score & Verified Performance Task Completion
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {eligiblePerformers.slice(0, 4).map((emp) => {
              const taskPct = Math.round(
                (emp.completedTasksCount / Math.max(1, emp.assignedTasksCount)) * 100
              );
              return (
                <div
                  key={emp.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono-tabular font-semibold text-slate-600">
                        {emp.employeeCode}
                      </span>
                      <span className="font-mono-tabular font-bold text-emerald-700">
                        {emp.latestAppraisalScore.toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs font-semibold text-slate-900">
                      {lang === 'am' ? emp.fullNameAm : emp.fullNameEn}
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      {emp.jobTitleEn} · {emp.jobGrade}
                    </div>
                    <div className="mt-1.5 font-mono-tabular text-[11px] text-slate-600">
                      Tasks: {emp.completedTasksCount}/{emp.assignedTasksCount} ({taskPct}%) · ETB{' '}
                      {emp.grossSalaryEtb.toLocaleString()}
                    </div>
                  </div>

                  <PermissionGuard module="CandidatePromotion" action="Create">
                    <button
                      type="button"
                      onClick={() => openNominationFor(emp)}
                      className="mt-3 w-full rounded-md border border-emerald-200 bg-white py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                    >
                      Nominate for Promotion
                    </button>
                  </PermissionGuard>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Promotion Candidates Grid */}
      <EnterpriseDataGrid
        rows={pagedCandidates}
        columns={columns}
        rowKey={(c) => c.id}
        totalCount={candidates.length}
        page={page}
        pageSize={15}
        onPageChange={setPage}
        onPageSizeChange={() => {}}
        loading={loading}
        canExport={can('CandidatePromotion', 'Export')}
        canPrint={can('CandidatePromotion', 'Print')}
        exportFilename="candidate_promotions"
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={dict.common.search}
                className="w-48 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">All Workflow Statuses</option>
              <option value="Nominated">Step 1: Nominated</option>
              <option value="UnderReview">Steps 2–3: Under Review</option>
              <option value="FinalReview">Step 4: Final Review</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
        }
      />

      {/* Nominate Candidate Popup */}
      <EnterprisePopup
        open={nominateOpen}
        onClose={() => setNominateOpen(false)}
        title={dict.promotion.nominateCandidate}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setNominateOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              onClick={submitNomination}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Submit Promotion Nomination
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {nomError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {nomError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Select High-Performing Employee *
            </label>
            <select
              value={nomForm.employeeId}
              onChange={(e) => {
                const emp = eligiblePerformers.find((x) => x.id === e.target.value);
                if (emp) {
                  const gradeNum = parseInt(emp.jobGrade.replace(/\D/g, ''), 10) || 11;
                  setNomForm({
                    ...nomForm,
                    employeeId: emp.id,
                    proposedJobTitleEn: `Senior ${emp.jobTitleEn.replace(/^Senior\s+/i, '')}`,
                    proposedGrade: `G-${Math.min(18, gradeNum + 1)}`,
                    proposedGrossSalaryEtb: emp.grossSalaryEtb + 5500,
                  });
                }
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              {eligiblePerformers.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeCode} — {emp.fullNameEn} ({emp.jobGrade}, Score{' '}
                  {emp.latestAppraisalScore}%, Tasks {emp.completedTasksCount}/{emp.assignedTasksCount})
                </option>
              ))}
            </select>
          </div>

          {selectedNomEmployee && (
            <div className="grid grid-cols-3 gap-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 text-xs">
              <div>
                <div className="text-slate-500">Appraisal Score</div>
                <div className="mt-0.5 font-mono-tabular font-bold text-emerald-700">
                  {selectedNomEmployee.latestAppraisalScore}%
                </div>
              </div>
              <div>
                <div className="text-slate-500">Performance Tasks</div>
                <div className="mt-0.5 font-mono-tabular font-bold text-slate-900">
                  {selectedNomEmployee.completedTasksCount}/{selectedNomEmployee.assignedTasksCount}{' '}
                  Verified
                </div>
              </div>
              <div>
                <div className="text-slate-500">Current Salary</div>
                <div className="mt-0.5 font-mono-tabular font-bold text-slate-900">
                  ETB {selectedNomEmployee.grossSalaryEtb.toLocaleString()}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Proposed Job Title *</label>
              <input
                type="text"
                value={nomForm.proposedJobTitleEn}
                onChange={(e) => setNomForm({ ...nomForm, proposedJobTitleEn: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Proposed Job Grade *</label>
              <input
                type="text"
                value={nomForm.proposedGrade}
                onChange={(e) => setNomForm({ ...nomForm, proposedGrade: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Proposed Gross Salary (ETB) *
              </label>
              <input
                type="number"
                step={500}
                value={nomForm.proposedGrossSalaryEtb}
                onChange={(e) =>
                  setNomForm({ ...nomForm, proposedGrossSalaryEtb: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular font-semibold"
              />
            </div>

            <div>
              <DualDateInput
                label={dict.common.effectiveDate}
                valueGc={nomForm.effectiveDateGc}
                onChangeGc={(gc) => setNomForm({ ...nomForm, effectiveDateGc: gc })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Performance Task Justification
            </label>
            <textarea
              rows={3}
              value={nomForm.justification}
              onChange={(e) => setNomForm({ ...nomForm, justification: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
        </div>
      </EnterprisePopup>

      {/* Multi-Step Workflow Advance / Final Approve / Reject Popup */}
      <EnterprisePopup
        open={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title={
          decisionTarget?.action === 'advance' && nextForDecision
            ? `Advance Workflow → Step ${nextForDecision.stepNum}/4: ${nextForDecision.labelEn}`
            : decisionTarget?.action === 'approve'
            ? 'Final Approval & Apply Grade / Salary'
            : 'Reject Promotion Nomination'
        }
        subtitle={
          decisionTarget
            ? `${decisionTarget.candidate.employeeCode} · ${decisionTarget.candidate.fullNameEn} (${decisionTarget.candidate.currentGrade} → ${decisionTarget.candidate.proposedGrade})`
            : ''
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setDecisionTarget(null)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              disabled={!remarks.trim()}
              onClick={submitWorkflowAction}
              className={`rounded-lg px-4 py-2 text-xs font-medium text-white disabled:opacity-50 ${
                decisionTarget?.action === 'advance'
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : decisionTarget?.action === 'approve'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-red-700 hover:bg-red-800'
              }`}
            >
              {decisionTarget?.action === 'advance'
                ? nextForDecision?.stage === 'FinalReview'
                  ? 'Advance & Dispatch Final Review Alert'
                  : 'Advance Workflow Stage'
                : decisionTarget?.action === 'approve'
                ? 'Confirm Final Approval'
                : dict.common.reject}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          {decisionTarget && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <div className="font-semibold text-slate-900">
                Performance Basis: {decisionTarget.candidate.appraisalScore}% (
                {decisionTarget.candidate.ratingTierCode}) ·{' '}
                {decisionTarget.candidate.tasksCompleted}/{decisionTarget.candidate.tasksAssigned} Tasks
              </div>
              <p className="mt-1 text-slate-600">{decisionTarget.candidate.justification}</p>
            </div>
          )}

          {decisionTarget?.action === 'advance' && nextForDecision?.stage === 'FinalReview' && (
            <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
              <Bell className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <div className="font-semibold">Automated Notification Trigger</div>
                <p className="mt-0.5 text-blue-800">
                  Advancing to <strong>Final Review</strong> will automatically dispatch a real-time
                  notification to <strong>EnterpriseAdmin</strong> &{' '}
                  <strong>HrGovernanceAdmin</strong> approvers and record an audit trail entry.
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Stage Verification / Approver Remarks (Mandatory) *
            </label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Document review findings or calibration sign-off..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
        </div>
      </EnterprisePopup>

      {/* 4-Step Workflow Timeline & Notification History Modal */}
      <EnterprisePopup
        open={Boolean(inspectCandidate)}
        onClose={() => setInspectCandidate(null)}
        title={`Promotion Approval Pipeline · ${inspectCandidate?.id || ''}`}
        subtitle={
          inspectCandidate
            ? `${inspectCandidate.fullNameEn} (${inspectCandidate.employeeCode}) · ${inspectCandidate.currentGrade} → ${inspectCandidate.proposedGrade}`
            : ''
        }
        size="lg"
        footer={
          <button
            type="button"
            onClick={() => setInspectCandidate(null)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
          >
            {dict.common.close}
          </button>
        }
      >
        {inspectCandidate && (
          <div className="space-y-5 text-xs">
            {/* 4-Step Pipeline Stepper */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              {WORKFLOW_STEPS.map((step) => {
                const curMeta = getStageMeta(inspectCandidate.workflowStage);
                const isCompleted =
                  inspectCandidate.workflowStage === 'Approved' ||
                  (inspectCandidate.workflowStage !== 'Rejected' && curMeta.stepNum > step.stepNum);
                const isCurrent =
                  inspectCandidate.workflowStage !== 'Approved' &&
                  inspectCandidate.workflowStage !== 'Rejected' &&
                  curMeta.stepNum === step.stepNum;
                return (
                  <div
                    key={step.stage}
                    className={`rounded-lg border p-3 ${
                      isCompleted
                        ? 'border-emerald-300 bg-emerald-50/70'
                        : isCurrent
                        ? 'border-blue-300 bg-blue-50/80'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular text-[11px] font-bold text-slate-600">
                        Step {step.stepNum}/4
                      </span>
                      {isCompleted ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : isCurrent ? (
                        <Clock className="h-3.5 w-3.5 text-blue-600" />
                      ) : null}
                    </div>
                    <div className="mt-1 font-bold text-slate-900">
                      {lang === 'am' ? step.labelAm : step.labelEn}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{step.roleOwner}</div>
                  </div>
                );
              })}
            </div>

            {/* Stage Transition History */}
            <div>
              <h4 className="font-bold text-slate-900">Workflow Stage Audit History</h4>
              <div className="mt-2 space-y-2">
                {inspectCandidate.stageHistory.map((h, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {h.fromStage ? `${h.fromStage} → ` : ''}
                        {h.toStage} ({h.action})
                      </div>
                      <div className="mt-0.5 text-slate-600">{h.remarks}</div>
                    </div>
                    <div className="text-right text-[11px] text-slate-500">
                      <div className="font-medium text-slate-700">{h.actor}</div>
                      <div className="font-mono-tabular">
                        {h.timestampGc.slice(0, 16).replace('T', ' ')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Dispatched Final Review Notifications */}
            <div>
              <h4 className="font-bold text-slate-900">
                Automated Final Review Notifications ({inspectCandidate.notificationsSent.length})
              </h4>
              {inspectCandidate.notificationsSent.length === 0 ? (
                <p className="mt-1 text-slate-500">
                  No Final Review notification dispatched yet. Triggered automatically when reaching Step 4.
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {inspectCandidate.notificationsSent.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-blue-950"
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>{n.titleEn}</span>
                        <span className="font-mono-tabular text-[11px]">
                          {n.triggeredAtGc.slice(0, 16).replace('T', ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-blue-900">{n.messageEn}</p>
                      <div className="mt-1 text-[11px] text-blue-700">
                        Notified Roles: {n.recipientRoles.join(', ')} · Triggered by: {n.triggeredBy}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </EnterprisePopup>
    </div>
  );
};
