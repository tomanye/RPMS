import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, CheckCircle2, FileCheck2, Plus, XCircle } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { KpiTrackingSubmission, ScorecardObjective } from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface KpiTrackingPayload {
  objectives: ScorecardObjective[];
  submissions: KpiTrackingSubmission[];
}

export const KpiTrackingModule: React.FC<{
  initialTab?: 'submissions' | 'catalog' | 'formula';
  headingTitle?: string;
}> = ({ initialTab = 'submissions', headingTitle }) => {
  const { lang, can, pushToast } = useAdmin();
  const [data, setData] = useState<KpiTrackingPayload | null>(null);
  const [tab, setTab] = useState<'submissions' | 'catalog' | 'formula'>(initialTab);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  void headingTitle;

  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitForm, setSubmitForm] = useState({
    objectiveId: '',
    quarter: 'Q2' as 'Q1' | 'Q2' | 'Q3' | 'Q4',
    actualValue: '',
    evidenceFileName: '',
  });
  const [error, setError] = useState('');

  // Live Formula Preview state (mirrors Kpis/FormulaPreview)
  const [formulaPolarity, setFormulaPolarity] = useState<'Positive' | 'Negative'>('Positive');
  const [formulaTarget, setFormulaTarget] = useState(95);
  const [formulaActual, setFormulaActual] = useState(91);

  const loadTracking = useCallback(async () => {
    try {
      const res = await apiRequest<KpiTrackingPayload>('/api/bsc/kpi-tracking');
      setData(res);
      if (!submitForm.objectiveId && res.objectives.length > 0) {
        setSubmitForm((f) => ({ ...f, objectiveId: res.objectives[0].id }));
      }
    } catch (err) {
      pushToast({ title: 'KPI Tracking Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast, submitForm.objectiveId]);

  useEffect(() => {
    void loadTracking();
  }, [loadTracking]);

  const formulaResult = useMemo(() => {
    const ratio =
      formulaPolarity === 'Negative'
        ? formulaActual <= 0
          ? 100
          : (formulaTarget / formulaActual) * 100
        : formulaTarget <= 0
        ? 100
        : (formulaActual / formulaTarget) * 100;
    const pct = Math.min(120, Math.max(0, ratio));
    const rating = pct >= 95 ? 5 : pct >= 85 ? 4 : pct >= 75 ? 3 : pct >= 60 ? 2 : 1;
    return { pct: pct.toFixed(1), rating };
  }, [formulaPolarity, formulaTarget, formulaActual]);

  const handleSubmitActual = async () => {
    if (!submitForm.objectiveId || !submitForm.actualValue.trim()) {
      setError('Select a KPI and enter an actual value.');
      return;
    }
    try {
      await apiRequest('/api/bsc/kpi-tracking/submit', {
        method: 'POST',
        body: JSON.stringify({
          objectiveId: submitForm.objectiveId,
          quarter: submitForm.quarter,
          actualValue: Number(submitForm.actualValue),
          evidenceFileName: submitForm.evidenceFileName,
        }),
      });
      setSubmitOpen(false);
      setSubmitForm((f) => ({ ...f, actualValue: '', evidenceFileName: '' }));
      setError('');
      await loadTracking();
      pushToast({ title: 'Actual Submitted', message: 'Quarterly KPI submission queued for supervisor review.', kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleReview = async (id: string, decision: 'Approve' | 'Reject') => {
    try {
      await apiRequest(`/api/bsc/kpi-tracking/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      await loadTracking();
      pushToast({ title: `KPI ${decision}d`, message: `Submission ${id} updated.`, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Review Denied', message: (err as Error).message, kind: 'error' });
    }
  };

  const submissionCols: GridColumn<KpiTrackingSubmission>[] = [
    { key: 'kpiCode', header: 'KPI Code', render: (r) => <span className="font-mono-tabular font-semibold text-slate-900">{r.kpiCode}</span> },
    { key: 'kpiNameEn', header: 'KPI Indicator', render: (r) => <div><div className="font-medium text-slate-900">{r.kpiNameEn}</div><div className="text-[11px] text-slate-500">{r.orgUnitNameEn}</div></div> },
    { key: 'quarter', header: 'Quarter', render: (r) => <span className="font-mono-tabular font-semibold">{r.quarter}</span> },
    { key: 'actualValue', header: 'Actual / Target', align: 'right', render: (r) => <span className="font-mono-tabular">{r.actualValue} / {r.targetValue}</span> },
    { key: 'achievementPercent', header: 'Achievement', align: 'right', render: (r) => <span className="font-mono-tabular font-semibold text-emerald-700">{r.achievementPercent.toFixed(1)}% ({r.ratingScore}/5)</span> },
    { key: 'evidenceFileName', header: 'Evidence', render: (r) => r.evidenceFileName ? <span className="inline-flex items-center gap-1 text-xs text-slate-700"><FileCheck2 className="h-3.5 w-3.5 text-emerald-600" />{r.evidenceFileName}</span> : <span className="text-xs text-slate-400">—</span> },
    { key: 'submittedAtGc', header: 'Submitted', render: (r) => <DualDateText gcDate={r.submittedAtGc} /> },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusMarker
          tone={r.status === 'Approved' ? 'success' : r.status === 'Rejected' ? 'danger' : 'warning'}
          label={r.status}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) =>
        r.status === 'Submitted' && (can('KpiTracking', 'Approve') || can('KpiTracking', 'Reject')) ? (
          <div className="flex items-center gap-1.5">
            {can('KpiTracking', 'Approve') && (
              <button type="button" onClick={() => handleReview(r.id, 'Approve')} className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100">
                <CheckCircle2 className="h-3 w-3" /> Approve
              </button>
            )}
            {can('KpiTracking', 'Reject') && (
              <button type="button" onClick={() => handleReview(r.id, 'Reject')} className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100">
                <XCircle className="h-3 w-3" /> Reject
              </button>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400">{r.reviewedBy ? `@${r.reviewedBy}` : '—'}</span>
        ),
    },
  ];

  const catalogCols: GridColumn<ScorecardObjective>[] = [
    { key: 'kpiCode', header: 'KPI Code', render: (o) => <span className="font-mono-tabular font-semibold">{o.kpiCode}</span> },
    { key: 'kpiNameEn', header: 'KPI Name', render: (o) => lang === 'am' ? o.kpiNameAm : o.kpiNameEn },
    { key: 'perspective', header: 'Perspective', render: (o) => <span className="text-xs text-slate-700">{o.perspective}</span> },
    { key: 'polarity', header: 'Polarity', render: (o) => `${o.polarity} · ${o.measurementType}` },
    { key: 'q1Target', header: 'Q1–Q4 Targets', render: (o) => <span className="font-mono-tabular text-xs">{o.q1Target} / {o.q2Target} / {o.q3Target} / {o.q4Target} {o.unit}</span> },
    { key: 'scorePercent', header: 'Score', align: 'right', render: (o) => <span className="font-mono-tabular font-semibold text-emerald-700">{o.scorePercent.toFixed(1)}%</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {lang === 'am' ? 'የKPI መለኪያዎች እና የሩብ ዓመት ክትትል' : 'KPI Catalog, Formula Engine & Quarterly Tracking'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Submit periodic KPI actuals with supporting evidence, run supervisor approvals, and simulate scoring formulas.
          </p>
        </div>
        <PermissionGuard module="KpiTracking" action="Create">
          <button
            type="button"
            onClick={() => {
              setError('');
              setSubmitOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Submit Quarterly Actual</span>
          </button>
        </PermissionGuard>
      </div>

      {/* Sub-navigation tabs */}
      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1">
        {([
          ['submissions', 'Quarterly Submissions & Evidence'],
          ['catalog', 'KPI Master Catalog'],
          ['formula', 'Scoring Formula Preview'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === key ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'submissions' && (
        <EnterpriseDataGrid
          rows={data?.submissions ?? []}
          columns={submissionCols}
          rowKey={(r) => r.id}
          totalCount={data?.submissions.length ?? 0}
          page={page}
          pageSize={15}
          onPageChange={setPage}
        />
      )}

      {tab === 'catalog' && (
        <EnterpriseDataGrid
          rows={data?.objectives ?? []}
          columns={catalogCols}
          rowKey={(o) => o.id}
          totalCount={data?.objectives.length ?? 0}
          page={page}
          pageSize={15}
          onPageChange={setPage}
        />
      )}

      {tab === 'formula' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 max-w-2xl space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Calculator className="h-4 w-4 text-emerald-600" />
            <span>Interactive KPI Achievement & 5-Point Rating Simulator</span>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700">Polarity</label>
              <select value={formulaPolarity} onChange={(e) => setFormulaPolarity(e.target.value as 'Positive' | 'Negative')} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
                <option value="Positive">Positive (Higher is Better)</option>
                <option value="Negative">Negative / Inverse (Lower is Better)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700">Target</label>
              <input type="number" value={formulaTarget} onChange={(e) => setFormulaTarget(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums" />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Actual</label>
              <input type="number" value={formulaActual} onChange={(e) => setFormulaActual(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums" />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs">
            <span className="font-medium text-slate-700">Computed Weighted Achievement (capped at 120%)</span>
            <span className="font-mono-tabular text-base font-bold text-emerald-700">
              {formulaResult.pct}% · Rating {formulaResult.rating} / 5
            </span>
          </div>
        </div>
      )}

      <EnterprisePopup
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Submit Periodic KPI Actual & Evidence"
        footer={
          <>
            <button type="button" onClick={() => setSubmitOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">Cancel</button>
            <button type="button" onClick={handleSubmitActual} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">Submit Actual</button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div>
            <label className="block font-medium text-slate-700">KPI Indicator *</label>
            <select value={submitForm.objectiveId} onChange={(e) => setSubmitForm({ ...submitForm, objectiveId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
              {(data?.objectives ?? []).map((o) => (
                <option key={o.id} value={o.id}>{o.kpiCode} — {o.kpiNameEn} ({o.orgUnitNameEn})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Quarter *</label>
              <select value={submitForm.quarter} onChange={(e) => setSubmitForm({ ...submitForm, quarter: e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4' })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
                <option value="Q1">Q1 (Hamle – Meskerem)</option>
                <option value="Q2">Q2 (Tikimt – Tahsas)</option>
                <option value="Q3">Q3 (Tir – Megabit)</option>
                <option value="Q4">Q4 (Miazia – Sene)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700">Actual Value *</label>
              <input type="number" step="0.1" value={submitForm.actualValue} onChange={(e) => setSubmitForm({ ...submitForm, actualValue: e.target.value })} placeholder="94.5" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums" />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Supporting Evidence Reference</label>
            <input value={submitForm.evidenceFileName} onChange={(e) => setSubmitForm({ ...submitForm, evidenceFileName: e.target.value })} placeholder="branch_q2_audit_report.pdf" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
