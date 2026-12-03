import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Percent, Sliders, Target } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { BscPerspective, ScorecardObjective } from '../../types/admin';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface PerspectiveBreakdownItem {
  perspective: BscPerspective;
  nameEn: string;
  nameAm: string;
  configuredWeight: number;
  allocatedWeight: number;
  objectiveCount: number;
  avgScore: number;
}

interface ScorecardResponse {
  objectives: ScorecardObjective[];
  perspectiveBreakdown: PerspectiveBreakdownItem[];
  overallScore: number;
}

export const StrategyPlanningSubModule: React.FC<{
  mode: 'targets' | 'weightings';
}> = ({ mode }) => {
  const { lang, can, pushToast, activePersonaId } = useAdmin();
  const [data, setData] = useState<ScorecardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [editTarget, setEditTarget] = useState<ScorecardObjective | null>(null);
  const [targetForm, setTargetForm] = useState({
    q1Target: 0,
    q2Target: 0,
    q3Target: 0,
    q4Target: 0,
    weightPercent: 0,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<ScorecardResponse>('/api/bsc/scorecards?periodId=PER-2019-EC&scopeMode=personal');
      setData(res);
    } catch (err) {
      pushToast({ title: 'Strategy Load Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData, activePersonaId]);

  const objectives = data?.objectives ?? [];
  const totalAllocatedWeight = useMemo(
    () => objectives.reduce((s, o) => s + o.weightPercent, 0),
    [objectives]
  );

  const handleSave = async () => {
    if (!editTarget) return;
    try {
      await apiRequest(`/api/bsc/scorecards/objectives/${editTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify(targetForm),
      });
      setEditTarget(null);
      await loadData();
      pushToast({
        title: mode === 'targets' ? 'Quarterly Targets Updated' : 'Objective Weight Updated',
        message: `${editTarget.code} saved and audited.`,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Update Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  const targetColumns: GridColumn<ScorecardObjective>[] = [
    {
      key: 'code',
      header: 'Objective & KPI',
      render: (o) => (
        <div className="max-w-xs">
          <div className="font-mono-tabular text-xs font-semibold text-emerald-700">{o.code}</div>
          <div className="truncate font-medium text-slate-900">{lang === 'am' ? o.titleAm : o.titleEn}</div>
          <div className="text-[11px] text-slate-500">
            {o.kpiCode} · {o.polarity} ({o.unit})
          </div>
        </div>
      ),
    },
    {
      key: 'q1Target',
      header: 'Q1–Q4 Targets',
      render: (o) => (
        <div className="font-mono-tabular text-xs text-slate-700">
          <span>{o.q1Target}</span> / <span>{o.q2Target}</span> / <span>{o.q3Target}</span> / <span>{o.q4Target}</span>{' '}
          <span className="text-slate-400">{o.unit}</span>
        </div>
      ),
    },
    {
      key: 'thresholds',
      header: 'RAG Threshold Bands',
      render: (o) => {
        const annualT = Math.max(o.q4Target, o.q3Target, o.q2Target, o.q1Target);
        const greenMin = Number((annualT * 0.9).toFixed(1));
        const amberMin = Number((annualT * 0.75).toFixed(1));
        return (
          <div className="font-mono-tabular text-[11px] text-slate-600">
            <span className="text-emerald-700 font-semibold">Green ≥ {greenMin}</span> ·{' '}
            <span className="text-amber-700">Amber ≥ {amberMin}</span> ·{' '}
            <span className="text-red-700">Red &lt; {amberMin}</span>
          </div>
        );
      },
    },
    {
      key: 'scorePercent',
      header: 'Current Score',
      align: 'right',
      render: (o) => (
        <StatusMarker
          tone={o.scorePercent >= 90 ? 'success' : o.scorePercent >= 75 ? 'warning' : 'danger'}
          label={`${o.scorePercent.toFixed(1)}%`}
        />
      ),
    },
    ...(can('BalancedScorecard', 'Update')
      ? [
          {
            key: 'actions',
            header: 'Adjust',
            render: (o: ScorecardObjective) => (
              <button
                type="button"
                onClick={() => {
                  setEditTarget(o);
                  setTargetForm({
                    q1Target: o.q1Target,
                    q2Target: o.q2Target,
                    q3Target: o.q3Target,
                    q4Target: o.q4Target,
                    weightPercent: o.weightPercent,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300"
              >
                <Edit3 className="h-3 w-3" /> Edit
              </button>
            ),
          } as GridColumn<ScorecardObjective>,
        ]
      : []),
  ];

  const weightColumns: GridColumn<ScorecardObjective>[] = [
    {
      key: 'code',
      header: 'Objective',
      render: (o) => (
        <div>
          <span className="font-mono-tabular font-semibold text-emerald-700">{o.code}</span>
          <div className="text-xs font-medium text-slate-900">{lang === 'am' ? o.titleAm : o.titleEn}</div>
        </div>
      ),
    },
    { key: 'perspective', header: 'BSC Perspective', render: (o) => <span className="text-xs text-slate-700">{o.perspective}</span> },
    {
      key: 'weightPercent',
      header: 'Assigned Weight',
      align: 'right',
      render: (o) => <span className="font-mono-tabular font-semibold text-slate-900">{o.weightPercent}%</span>,
    },
    {
      key: 'scorePercent',
      header: 'Objective Score',
      align: 'right',
      render: (o) => <span className="font-mono-tabular text-slate-700">{o.scorePercent.toFixed(1)}%</span>,
    },
    {
      key: 'weightedContribution',
      header: 'Weighted Points',
      align: 'right',
      render: (o) => (
        <span className="font-mono-tabular font-semibold text-emerald-700">
          {((o.scorePercent * o.weightPercent) / 100).toFixed(2)} pts
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {mode === 'targets'
              ? lang === 'am'
                ? 'የዒላማዎች እና የገደብ ደረጃዎች'
                : 'My Targets & RAG Thresholds'
              : lang === 'am'
              ? 'የBSC ክብደቶች እና አስተዋጽኦ'
              : 'My BSC Weightings & Perspective Balance'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {mode === 'targets'
              ? 'Review quarterly Q1–Q4 KPI targets, polarity direction, and Green/Amber/Red attainment threshold ranges.'
              : 'Inspect the 4-perspective BSC distribution (20% Financial · 30% Customer · 35% Internal Process · 15% Learning & Growth) and weighted score impact.'}
          </p>
        </div>
      </div>

      {/* 4-Perspective Policy Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>{mode === 'targets' ? 'Overall Score' : 'Allocated Total'}</span>
            {mode === 'targets' ? (
              <Target className="h-4 w-4 text-emerald-600" />
            ) : (
              <Percent className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-700">
            {mode === 'targets'
              ? `${(data?.overallScore ?? 0).toFixed(1)}%`
              : `${totalAllocatedWeight}%`}
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-800">
            {objectives.length} scoped objectives
          </div>
        </div>

        {(data?.perspectiveBreakdown ?? []).map((p) => (
          <div key={p.perspective} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>{lang === 'am' ? p.nameAm : p.nameEn}</span>
              <Sliders className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <div className="mt-2 font-mono-tabular text-lg font-bold text-slate-900">
              {mode === 'targets' ? `${p.avgScore.toFixed(1)}%` : `${p.configuredWeight}% policy`}
            </div>
            <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-500">
              Allocated: {p.allocatedWeight}% · {p.objectiveCount} obj(s)
            </div>
          </div>
        ))}
      </div>

      <EnterpriseDataGrid
        columns={mode === 'targets' ? targetColumns : weightColumns}
        rows={objectives}
        rowKey={(o) => o.id}
        loading={loading}
        page={page}
        pageSize={15}
        totalCount={objectives.length}
        onPageChange={setPage}
      />

      {editTarget && (
        <EnterprisePopup
          open={Boolean(editTarget)}
          onClose={() => setEditTarget(null)}
          title={`${mode === 'targets' ? 'Edit Q1–Q4 Targets' : 'Adjust Objective Weight'} — ${editTarget.code}`}
          footer={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Save Changes
              </button>
            </div>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            {(['q1Target', 'q2Target', 'q3Target', 'q4Target'] as const).map((field) => (
              <label key={field} className="block text-xs font-medium text-slate-700">
                {field.toUpperCase()} ({editTarget.unit})
                <input
                  type="number"
                  value={targetForm[field]}
                  onChange={(e) => setTargetForm((f) => ({ ...f, [field]: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono-tabular text-xs"
                />
              </label>
            ))}
            <label className="col-span-2 block text-xs font-medium text-slate-700">
              Weight (%)
              <input
                type="number"
                min={1}
                max={100}
                value={targetForm.weightPercent}
                onChange={(e) => setTargetForm((f) => ({ ...f, weightPercent: Number(e.target.value) }))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono-tabular text-xs"
              />
            </label>
          </div>
        </EnterprisePopup>
      )}
    </div>
  );
};
