import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FolderKanban, Plus, XCircle } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { ScorecardObjective, StrategicInitiative, StrategicRisk } from '../../types/admin';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface InitiativesRisksPayload {
  initiatives: StrategicInitiative[];
  risks: StrategicRisk[];
  objectives: ScorecardObjective[];
}

export const InitiativesRisksModule: React.FC<{
  initialTab?: 'initiatives' | 'risks';
  headingTitle?: string;
}> = ({ initialTab = 'initiatives', headingTitle }) => {
  const { lang, can, pushToast } = useAdmin();
  const [data, setData] = useState<InitiativesRisksPayload | null>(null);
  const [tab, setTab] = useState<'initiatives' | 'risks'>(initialTab);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  void headingTitle;

  const [initModal, setInitModal] = useState(false);
  const [riskModal, setRiskModal] = useState(false);
  const [error, setError] = useState('');

  const [initForm, setInitForm] = useState({
    code: '',
    titleEn: '',
    objectiveId: '',
    budgetEtb: '2500000',
    progressPercent: '25',
  });

  const [riskForm, setRiskForm] = useState({
    code: '',
    titleEn: '',
    objectiveId: '',
    likelihood: '3',
    impact: '4',
    mitigationPlanEn: '',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<InitiativesRisksPayload>('/api/bsc/initiatives-risks');
      setData(res);
      if (res.objectives.length > 0) {
        setInitForm((f) => (f.objectiveId ? f : { ...f, objectiveId: res.objectives[0].id }));
        setRiskForm((f) => (f.objectiveId ? f : { ...f, objectiveId: res.objectives[0].id }));
      }
    } catch (err) {
      pushToast({ title: 'Load Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const createInitiative = async () => {
    if (!initForm.code.trim() || !initForm.titleEn.trim()) {
      setError('Initiative code and title are required.');
      return;
    }
    try {
      await apiRequest('/api/bsc/initiatives', {
        method: 'POST',
        body: JSON.stringify({
          code: initForm.code,
          titleEn: initForm.titleEn,
          objectiveId: initForm.objectiveId,
          budgetEtb: Number(initForm.budgetEtb),
          progressPercent: Number(initForm.progressPercent),
        }),
      });
      setInitModal(false);
      setInitForm((f) => ({ ...f, code: '', titleEn: '' }));
      setError('');
      await loadData();
      pushToast({ title: 'Initiative Logged', message: 'Submitted for governance approval.', kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const reviewInitiative = async (id: string, decision: 'Approve' | 'Reject') => {
    try {
      await apiRequest(`/api/bsc/initiatives/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      await loadData();
      pushToast({ title: `Initiative ${decision}d`, message: `${id} status updated.`, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Action Denied', message: (err as Error).message, kind: 'error' });
    }
  };

  const createRisk = async () => {
    if (!riskForm.code.trim() || !riskForm.titleEn.trim() || !riskForm.mitigationPlanEn.trim()) {
      setError('Risk code, title, and mitigation plan are required.');
      return;
    }
    try {
      await apiRequest('/api/bsc/risks', {
        method: 'POST',
        body: JSON.stringify({
          code: riskForm.code,
          titleEn: riskForm.titleEn,
          objectiveId: riskForm.objectiveId,
          likelihood: Number(riskForm.likelihood),
          impact: Number(riskForm.impact),
          mitigationPlanEn: riskForm.mitigationPlanEn,
        }),
      });
      setRiskModal(false);
      setRiskForm((f) => ({ ...f, code: '', titleEn: '', mitigationPlanEn: '' }));
      setError('');
      await loadData();
      pushToast({ title: 'Strategic Risk Logged', message: 'Mitigation plan recorded.', kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const initCols: GridColumn<StrategicInitiative>[] = [
    { key: 'code', header: 'Code', render: (r) => <span className="font-mono-tabular font-semibold">{r.code}</span> },
    {
      key: 'titleEn',
      header: 'Strategic Initiative & Action Plans',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{lang === 'am' ? r.titleAm : r.titleEn}</div>
          <div className="text-[11px] text-slate-500">
            {r.objectiveCode} · {r.orgUnitNameEn} · {r.actionPlans.length} action plan(s)
          </div>
        </div>
      ),
    },
    { key: 'budgetEtb', header: 'Budget (ETB)', align: 'right', render: (r) => <span className="font-mono-tabular">{r.budgetEtb.toLocaleString()}</span> },
    { key: 'progressPercent', header: 'Progress', align: 'right', render: (r) => <span className="font-mono-tabular font-semibold text-emerald-700">{r.progressPercent}%</span> },
    {
      key: 'approvalStatus',
      header: 'Status',
      render: (r) => (
        <StatusMarker
          tone={r.approvalStatus === 'Approved' ? 'success' : r.approvalStatus === 'Rejected' ? 'danger' : 'warning'}
          label={r.approvalStatus}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Review',
      render: (r) =>
        r.approvalStatus === 'PendingApproval' && (can('InitiativesRisks', 'Approve') || can('InitiativesRisks', 'Reject')) ? (
          <div className="flex items-center gap-1.5">
            {can('InitiativesRisks', 'Approve') && (
              <button type="button" onClick={() => reviewInitiative(r.id, 'Approve')} className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700">
                <CheckCircle2 className="h-3 w-3" /> Approve
              </button>
            )}
            {can('InitiativesRisks', 'Reject') && (
              <button type="button" onClick={() => reviewInitiative(r.id, 'Reject')} className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700">
                <XCircle className="h-3 w-3" /> Reject
              </button>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400">{r.ownerNameEn}</span>
        ),
    },
  ];

  const riskCols: GridColumn<StrategicRisk>[] = [
    { key: 'code', header: 'Risk Code', render: (r) => <span className="font-mono-tabular font-semibold">{r.code}</span> },
    {
      key: 'titleEn',
      header: 'Strategic Risk & Mitigation',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{r.titleEn}</div>
          <div className="text-[11px] text-slate-500">{r.mitigationPlanEn}</div>
        </div>
      ),
    },
    { key: 'objectiveCode', header: 'Objective', render: (r) => <span className="font-mono-tabular text-xs">{r.objectiveCode}</span> },
    { key: 'riskScore', header: 'L × I Score', align: 'right', render: (r) => <span className={`font-mono-tabular font-bold ${r.riskScore >= 15 ? 'text-red-700' : 'text-amber-700'}`}>{r.likelihood}×{r.impact} = {r.riskScore}/25</span> },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusMarker tone={r.status === 'Closed' ? 'success' : r.status === 'Mitigating' ? 'warning' : 'danger'} label={r.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {lang === 'am' ? 'ስትራቴጂካዊ ተነሳሽነቶች እና ስጋቶች' : 'Strategic Initiatives, Action Plans & Risks'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Track strategic execution initiatives, nested action plans, budget allocations, and objective risk mitigations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <PermissionGuard module="InitiativesRisks" action="Create">
            <button type="button" onClick={() => { setError(''); setRiskModal(true); }} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              <span>Log Risk</span>
            </button>
            <button type="button" onClick={() => { setError(''); setInitModal(true); }} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
              <Plus className="h-3.5 w-3.5" />
              <span>New Initiative</span>
            </button>
          </PermissionGuard>
        </div>
      </div>

      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1">
        <button type="button" onClick={() => setTab('initiatives')} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${tab === 'initiatives' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'}`}>
          <FolderKanban className="h-3.5 w-3.5" /> Initiatives ({data?.initiatives.length ?? 0})
        </button>
        <button type="button" onClick={() => setTab('risks')} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${tab === 'risks' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'}`}>
          <AlertTriangle className="h-3.5 w-3.5" /> Strategic Risks ({data?.risks.length ?? 0})
        </button>
      </div>

      {tab === 'initiatives' ? (
        <EnterpriseDataGrid rows={data?.initiatives ?? []} columns={initCols} rowKey={(r) => r.id} totalCount={data?.initiatives.length ?? 0} page={page} pageSize={15} onPageChange={setPage} />
      ) : (
        <EnterpriseDataGrid rows={data?.risks ?? []} columns={riskCols} rowKey={(r) => r.id} totalCount={data?.risks.length ?? 0} page={page} pageSize={15} onPageChange={setPage} />
      )}

      <EnterprisePopup
        open={initModal}
        onClose={() => setInitModal(false)}
        title="New Strategic Initiative"
        footer={
          <>
            <button type="button" onClick={() => setInitModal(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs">Cancel</button>
            <button type="button" onClick={createInitiative} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white">Create Initiative</button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Code *</label>
              <input value={initForm.code} onChange={(e) => setInitForm({ ...initForm, code: e.target.value })} placeholder="STR-INIT-03" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Linked Objective</label>
              <select value={initForm.objectiveId} onChange={(e) => setInitForm({ ...initForm, objectiveId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
                {(data?.objectives ?? []).map((o) => <option key={o.id} value={o.id}>{o.code} — {o.titleEn}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Initiative Title *</label>
            <input value={initForm.titleEn} onChange={(e) => setInitForm({ ...initForm, titleEn: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Budget (ETB)</label>
              <input type="number" value={initForm.budgetEtb} onChange={(e) => setInitForm({ ...initForm, budgetEtb: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums" />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Progress (%)</label>
              <input type="number" value={initForm.progressPercent} onChange={(e) => setInitForm({ ...initForm, progressPercent: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums" />
            </div>
          </div>
        </div>
      </EnterprisePopup>

      <EnterprisePopup
        open={riskModal}
        onClose={() => setRiskModal(false)}
        title="Log Strategic Risk & Mitigation"
        footer={
          <>
            <button type="button" onClick={() => setRiskModal(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs">Cancel</button>
            <button type="button" onClick={createRisk} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white">Save Risk</button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Risk Code *</label>
              <input value={riskForm.code} onChange={(e) => setRiskForm({ ...riskForm, code: e.target.value })} placeholder="RISK-OPS-03" className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Linked Objective</label>
              <select value={riskForm.objectiveId} onChange={(e) => setRiskForm({ ...riskForm, objectiveId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5">
                {(data?.objectives ?? []).map((o) => <option key={o.id} value={o.id}>{o.code} — {o.titleEn}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Risk Title *</label>
            <input value={riskForm.titleEn} onChange={(e) => setRiskForm({ ...riskForm, titleEn: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Likelihood (1–5)</label>
              <input type="number" min={1} max={5} value={riskForm.likelihood} onChange={(e) => setRiskForm({ ...riskForm, likelihood: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Impact (1–5)</label>
              <input type="number" min={1} max={5} value={riskForm.impact} onChange={(e) => setRiskForm({ ...riskForm, impact: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Mitigation Plan *</label>
            <textarea rows={2} value={riskForm.mitigationPlanEn} onChange={(e) => setRiskForm({ ...riskForm, mitigationPlanEn: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
