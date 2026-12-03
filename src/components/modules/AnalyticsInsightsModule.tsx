import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  FileSpreadsheet,
  Plus,
  Sliders,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { SavedReportTemplate } from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface AnalyticsPayload {
  calibrationBuckets: {
    band: string;
    targetPercent: number;
    actualPercent: number;
    count: number;
  }[];
  reportTemplates: SavedReportTemplate[];
  anomalies: {
    objectiveCode: string;
    kpiCode: string;
    orgUnitNameEn: string;
    scorePercent: number;
    zScore: number;
    riskLevel: string;
    flagged: boolean;
  }[];
  forecasts: {
    kpiCode: string;
    kpiNameEn: string;
    orgUnitNameEn: string;
    currentScore: number;
    predictedNextQuarter: number;
    trendDirection: string;
  }[];
  enterpriseMeanScore: number;
}

export const AnalyticsInsightsModule: React.FC<{
  sectionTitle?: string;
}> = ({ sectionTitle }) => {
  const { lang, pushToast } = useAdmin();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');

  // Deterministic What-If Perspective Weight & Score Simulator
  const [simFin, setSimFin] = useState(88);
  const [simCust, setSimCust] = useState(91);
  const [simProc, setSimProc] = useState(89);
  const [simLearn, setSimLearn] = useState(86);

  const [tplForm, setTplForm] = useState({
    nameEn: '',
    reportType: 'EnterpriseScorecard' as SavedReportTemplate['reportType'],
    scheduleFrequency: 'Monthly' as SavedReportTemplate['scheduleFrequency'],
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<AnalyticsPayload>('/api/analytics/workspace');
      setData(res);
    } catch (err) {
      pushToast({ title: 'Analytics Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const simulatedComposite = useMemo(
    () => Number((simFin * 0.2 + simCust * 0.3 + simProc * 0.35 + simLearn * 0.15).toFixed(1)),
    [simFin, simCust, simProc, simLearn]
  );

  const handleSaveTemplate = async () => {
    if (!tplForm.nameEn.trim()) {
      setError('Report template name is required.');
      return;
    }
    try {
      const created = await apiRequest<SavedReportTemplate>('/api/analytics/reports/templates', {
        method: 'POST',
        body: JSON.stringify(tplForm),
      });
      setModalOpen(false);
      setError('');
      setTplForm((f) => ({ ...f, nameEn: '' }));
      await loadData();
      pushToast({ title: 'Report Scheduled', message: created.nameEn, kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {sectionTitle || (lang === 'am' ? 'ትንታኔ፣ የካሊብሬሽን እና ሪፖርት ማዕከል' : 'BI Analytics, Calibration & Statistical Insights')}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'am'
              ? 'የ20-70-10 ማጣሪያ ስርጭት፣ Z-Score አፈጻጸም መዛባት፣ የቀጣይ ሩብ ዓመት ትንበያ እና What-If ሲሙሌሽን።'
              : 'Monitor 20-70-10 calibration variance, Z-score KPI outlier detection, linear trend forecasts, and What-If composite simulation.'}
          </p>
        </div>

        <PermissionGuard module="AnalyticsInsights" action="Export">
          <button
            type="button"
            onClick={() => {
              setError('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Schedule Report Template</span>
          </button>
        </PermissionGuard>
      </div>

      {/* Top Row: 20-70-10 Calibration BarChart + Forecast Chart */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">20-70-10 Forced Calibration Variance</h2>
              <p className="text-xs text-slate-500">
                Actual rating distribution vs enterprise benchmark policy
              </p>
            </div>
            <BarChart3 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.calibrationBuckets ?? []} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="targetPercent" name="Policy Benchmark (%)" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actualPercent" name="Actual Distribution (%)" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Least-Squares Next-Quarter KPI Forecast</h2>
              <p className="text-xs text-slate-500">
                Enterprise Mean: <strong className="font-mono-tabular text-slate-900">{data?.enterpriseMeanScore ?? 0}%</strong>
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.forecasts ?? []} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="kpiCode" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[50, 115]} tick={{ fontSize: 11, fill: '#475569' }} unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="currentScore" name="Current Quarter (%)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="predictedNextQuarter" name="Projected Next Qtr (%)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Deterministic What-If Simulator + Statistical Anomaly Table */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">What-If BSC Composite Simulator</h2>
            <Sliders className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Adjust perspective attainment inputs using enterprise weights (20 / 30 / 35 / 15).
          </p>
          <div className="mt-4 space-y-3 text-xs">
            {[
              { label: 'Financial (20%)', val: simFin, set: setSimFin },
              { label: 'Customer / Stakeholder (30%)', val: simCust, set: setSimCust },
              { label: 'Internal Process (35%)', val: simProc, set: setSimProc },
              { label: 'Learning & Growth (15%)', val: simLearn, set: setSimLearn },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex justify-between">
                  <span className="font-medium text-slate-700">{row.label}</span>
                  <span className="font-mono-tabular font-bold text-slate-900">{row.val}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={115}
                  value={row.val}
                  onChange={(e) => row.set(Number(e.target.value))}
                  className="mt-1 w-full accent-emerald-600"
                />
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/60 px-4 py-3">
            <span className="text-xs font-semibold text-slate-800">Simulated Enterprise Composite</span>
            <span className="font-mono-tabular text-xl font-bold text-emerald-700">{simulatedComposite}%</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Statistical KPI Outlier & Z-Score Monitor</h2>
              <p className="text-xs text-slate-500">Flags objectives with |Z| ≥ 1.4 or score below 75%</p>
            </div>
            <Activity className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="py-2 pr-3">Objective / KPI</th>
                  <th className="py-2 pr-3">Org Unit</th>
                  <th className="py-2 pr-3 text-right">Score</th>
                  <th className="py-2 pr-3 text-right">Z-Score</th>
                  <th className="py-2 text-right">Flag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.anomalies ?? []).map((a) => (
                  <tr key={`${a.objectiveCode}-${a.kpiCode}`}>
                    <td className="py-2.5 pr-3">
                      <div className="font-mono-tabular font-semibold text-slate-900">{a.objectiveCode}</div>
                      <div className="text-[11px] text-slate-500">{a.kpiCode}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{a.orgUnitNameEn}</td>
                    <td className="py-2.5 pr-3 text-right font-mono-tabular font-semibold text-slate-900">
                      {a.scorePercent.toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono-tabular text-slate-700">{a.zScore}</td>
                    <td className="py-2.5 text-right">
                      <StatusMarker
                        tone={a.riskLevel === 'Critical' ? 'danger' : 'warning'}
                        label={a.riskLevel}
                      />
                    </td>
                  </tr>
                ))}
                {(data?.anomalies ?? []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      All active KPIs are within normal statistical variance.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Saved & Scheduled Report Templates */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900">Scheduled Reports & BI Templates</h2>
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(data?.reportTemplates ?? []).map((tpl) => (
            <div key={tpl.id} className="rounded-lg border border-slate-200 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{tpl.nameEn}</span>
                <StatusMarker tone="info" label={tpl.scheduleFrequency} />
              </div>
              <div className="mt-1 text-slate-500">
                Type: {tpl.reportType} · Scope: {tpl.scopeLabel}
              </div>
              <div className="mt-2 text-[11px] text-slate-400">
                By {tpl.createdBy} · Last run <DualDateText gcDate={tpl.lastRunAtGc} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Schedule Report Modal */}
      <EnterprisePopup
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Enterprise Report Template"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
              Cancel
            </button>
            <button type="button" onClick={handleSaveTemplate} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
              Save Template
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div>
            <label className="block font-medium text-slate-700">Template Name *</label>
            <input
              value={tplForm.nameEn}
              onChange={(e) => setTplForm({ ...tplForm, nameEn: e.target.value })}
              placeholder="Monthly Regional Branch Scorecard Executive Pack"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Report Dataset</label>
              <select
                value={tplForm.reportType}
                onChange={(e) => setTplForm({ ...tplForm, reportType: e.target.value as SavedReportTemplate['reportType'] })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              >
                <option value="EnterpriseScorecard">Enterprise Scorecard</option>
                <option value="BranchLeague">Branch League Table</option>
                <option value="CalibrationDistribution">20-70-10 Calibration</option>
                <option value="AppraisalSummary">Appraisal Summary</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700">Cadence</label>
              <select
                value={tplForm.scheduleFrequency}
                onChange={(e) =>
                  setTplForm({ ...tplForm, scheduleFrequency: e.target.value as SavedReportTemplate['scheduleFrequency'] })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              >
                <option value="OnDemand">On-Demand</option>
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
              </select>
            </div>
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
