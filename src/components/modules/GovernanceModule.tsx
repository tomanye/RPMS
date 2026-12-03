import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Plus, Save, Trash2 } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  AggregationRules,
  ApprovalWorkflowRule,
  CalendarMode,
  EnterpriseSystemSettings,
  EthiopianHoliday,
  KpiMeasurementType,
  KpiPolarity,
  Language,
  OrgUnit,
  PerspectiveWeightConfig,
  RatingScaleTier,
  ReportingPeriod,
  StandardKpiTemplate,
  StandardObjectiveTemplate,
} from '../../types/admin';
import { EC_MONTHS_AM, EC_MONTHS_EN } from '../../utils/ethiopianCalendar';
import { DualDateInput, DualDateText } from '../common/DualDateInput';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface GovernancePayload {
  periods: ReportingPeriod[];
  perspectiveWeights: PerspectiveWeightConfig[];
  aggregationRules: AggregationRules;
  ratingScales: RatingScaleTier[];
  objectiveTemplates: StandardObjectiveTemplate[];
  kpiTemplates: StandardKpiTemplate[];
  workflows: ApprovalWorkflowRule[];
  holidays: EthiopianHoliday[];
  settings: EnterpriseSystemSettings;
}

export type GovernanceTabKey = 'periods' | 'weights' | 'scales' | 'catalogs' | 'workflows' | 'settings';

export const GovernanceModule: React.FC<{ initialTab?: GovernanceTabKey }> = ({
  initialTab = 'periods',
}) => {
  const { dict, lang, setLang, setCalendarMode, can, pushToast } = useAdmin();
  const [activeTab, setActiveTab] = useState<GovernanceTabKey>(initialTab);
  const [data, setData] = useState<GovernancePayload | null>(null);
  const [branches, setBranches] = useState<OrgUnit[]>([]);

  // Modals
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [newPeriod, setNewPeriod] = useState({
    code: 'FY-2020-EC',
    nameEn: 'FY 2020 EC (2027/2028 GC) Performance Cycle',
    nameAm: 'የ2020 ዓ.ም የሥራ አፈጻጸም ዘመን',
    fiscalYearEc: 2020,
    startDateGc: '2027-07-08',
    endDateGc: '2028-07-07',
  });

  const [objModalOpen, setObjModalOpen] = useState(false);
  const [newObj, setNewObj] = useState({
    code: '',
    perspective: 'InternalProcess' as StandardObjectiveTemplate['perspective'],
    titleEn: '',
    titleAm: '',
    defaultWeight: 15,
    isActive: true,
  });

  const [kpiModalOpen, setKpiModalOpen] = useState(false);
  const [newKpi, setNewKpi] = useState({
    code: '',
    objectiveTemplateId: 'OBJ-T1',
    nameEn: '',
    nameAm: '',
    measurementType: 'Percentage' as KpiMeasurementType,
    polarity: 'Positive' as KpiPolarity,
    defaultUnit: '%',
    defaultTarget: 95,
    isActive: true,
  });

  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [newHoliday, setNewHoliday] = useState({
    nameEn: '',
    nameAm: '',
    ecMonth: 1,
    ecDay: 1,
    isRecurring: true,
    branchScope: 'All',
    isActive: true,
  });

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadAll = useCallback(async () => {
    const [gov, orgRes] = await Promise.all([
      apiRequest<GovernancePayload>('/api/admin/governance'),
      apiRequest<{ units: OrgUnit[] }>('/api/admin/org-units'),
    ]);
    setData(gov);
    setBranches(Array.isArray(orgRes?.units) ? orgRes.units.filter((u) => u.isBranch) : []);
  }, []);

  useEffect(() => {
    loadAll().catch((err) => {
      pushToast({
        title: 'Error',
        message: err instanceof Error ? err.message : 'Failed to load governance data',
        kind: 'error',
      });
    });
  }, [loadAll, pushToast]);

  if (!data) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
        {dict.common.loading}
      </div>
    );
  }

  const weightSum = data.perspectiveWeights.reduce((s, p) => s + Number(p.defaultWeightPercent || 0), 0);
  const ratingDistSum = data.ratingScales.reduce((s, r) => s + Number(r.targetDistributionPercent || 0), 0);

  const saveWeights = async () => {
    if (Math.abs(weightSum - 100) > 0.01) {
      pushToast({ title: 'Validation Error', message: dict.common.weightSumError, kind: 'error' });
      return;
    }
    try {
      await apiRequest('/api/admin/governance/weights', {
        method: 'PUT',
        body: JSON.stringify({
          perspectiveWeights: data.perspectiveWeights,
          aggregationRules: data.aggregationRules,
        }),
      });
      pushToast({ title: 'Saved', message: 'Perspective weights & aggregation rules updated', kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const saveRatingScales = async () => {
    if (Math.abs(ratingDistSum - 100) > 0.01) {
      pushToast({ title: 'Validation Error', message: '20-70-10 calibration distribution must equal 100%', kind: 'error' });
      return;
    }
    try {
      await apiRequest('/api/admin/governance/rating-scales', {
        method: 'PUT',
        body: JSON.stringify({ ratingScales: data.ratingScales }),
      });
      pushToast({ title: 'Saved', message: 'Rating scales & 20-70-10 thresholds saved', kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const saveWorkflow = async (wf: ApprovalWorkflowRule) => {
    try {
      await apiRequest(`/api/admin/governance/workflows/${wf.id}`, {
        method: 'PUT',
        body: JSON.stringify(wf),
      });
      pushToast({ title: 'Workflow Saved', message: `${wf.entityType} SLA rules updated`, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const saveSettings = async () => {
    try {
      const updated = await apiRequest<EnterpriseSystemSettings>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(data.settings),
      });
      setCalendarMode(updated.calendarMode);
      setLang(updated.defaultLanguage);
      pushToast({ title: 'Settings Saved', message: 'Enterprise calendar & localization settings applied', kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const createPeriod = async () => {
    if (newPeriod.endDateGc < newPeriod.startDateGc) {
      pushToast({ title: 'Validation Error', message: dict.common.invalidDateRange, kind: 'error' });
      return;
    }
    try {
      await apiRequest('/api/admin/governance/periods', {
        method: 'POST',
        body: JSON.stringify({
          ...newPeriod,
          status: 'Draft',
          windows: data.periods[0]?.windows || [],
        }),
      });
      setPeriodModalOpen(false);
      await loadAll();
      pushToast({ title: 'Period Created', message: newPeriod.code, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const createObjective = async () => {
    try {
      await apiRequest('/api/admin/governance/objective-templates', {
        method: 'POST',
        body: JSON.stringify(newObj),
      });
      setObjModalOpen(false);
      await loadAll();
      pushToast({ title: 'Objective Template Added', message: newObj.code, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const createKpi = async () => {
    try {
      await apiRequest('/api/admin/governance/kpi-templates', {
        method: 'POST',
        body: JSON.stringify(newKpi),
      });
      setKpiModalOpen(false);
      await loadAll();
      pushToast({ title: 'KPI Template Added', message: newKpi.code, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const createHoliday = async () => {
    try {
      await apiRequest('/api/admin/governance/holidays', {
        method: 'POST',
        body: JSON.stringify(newHoliday),
      });
      setHolidayModalOpen(false);
      await loadAll();
      pushToast({ title: 'Holiday Added', message: newHoliday.nameEn, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const deleteHoliday = async (id: string) => {
    try {
      await apiRequest(`/api/admin/governance/holidays/${id}`, { method: 'DELETE' });
      await loadAll();
      pushToast({ title: 'Holiday Removed', message: id, kind: 'info' });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const TABS: { key: GovernanceTabKey; label: string }[] = [
    { key: 'periods', label: dict.governance.tabPeriods },
    { key: 'weights', label: dict.governance.tabWeights },
    { key: 'scales', label: dict.governance.tabScales },
    { key: 'catalogs', label: dict.governance.tabCatalogs },
    { key: 'workflows', label: dict.governance.tabWorkflows },
    { key: 'settings', label: dict.governance.tabSettings },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.governance.title}</h1>
        <p className="mt-1 text-xs text-slate-500">{dict.governance.subtitle}</p>
      </div>

      {/* Horizontal Tab Bar */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200 pb-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === t.key
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Reporting & Evaluation Periods */}
      {activeTab === 'periods' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <PermissionGuard module="Governance" action="Create">
              <button
                type="button"
                onClick={() => setPeriodModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                {dict.governance.addPeriod}
              </button>
            </PermissionGuard>
          </div>

          {data.periods.map((period) => (
            <div key={period.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono-tabular font-semibold text-slate-800">{period.code}</span>
                    <span>·</span>
                    <DualDateText gcDate={period.startDateGc} /> — <DualDateText gcDate={period.endDateGc} />
                  </div>
                  <h2 className="mt-0.5 text-sm font-bold text-slate-900">
                    {lang === 'am' ? period.nameAm : period.nameEn}
                  </h2>
                </div>
                <StatusMarker
                  label={period.status}
                  tone={period.status === 'Active' ? 'success' : period.status === 'Draft' ? 'warning' : 'neutral'}
                  icon={period.status === 'Active' ? 'check' : 'clock'}
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-white text-[11px] font-semibold text-slate-600">
                      <th className="px-4 py-2.5">Window</th>
                      <th className="px-4 py-2.5">Label</th>
                      <th className="px-4 py-2.5">Monitoring / Evaluation Range</th>
                      <th className="px-4 py-2.5">Submission Deadline</th>
                      <th className="px-4 py-2.5">Lock Date</th>
                      <th className="px-4 py-2.5 text-right">Weight %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {period.windows.map((w) => (
                      <tr key={w.code} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono-tabular font-semibold text-slate-900">{w.code}</td>
                        <td className="px-4 py-2.5 text-slate-800">{lang === 'am' ? w.labelAm : w.labelEn}</td>
                        <td className="px-4 py-2.5 text-slate-600">
                          <DualDateText gcDate={w.startDateGc} /> → <DualDateText gcDate={w.endDateGc} />
                        </td>
                        <td className="px-4 py-2.5 text-slate-700"><DualDateText gcDate={w.submissionDeadlineGc} /></td>
                        <td className="px-4 py-2.5 text-slate-700"><DualDateText gcDate={w.lockDateGc} /></td>
                        <td className="px-4 py-2.5 text-right font-mono-tabular font-medium text-slate-900">
                          {w.weightPercent}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: Perspective Weights & Aggregation Rules */}
      {activeTab === 'weights' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-sm font-bold text-slate-900">BSC Perspective Weights</h2>
              <span
                className={`font-mono-tabular text-xs font-semibold ${
                  Math.abs(weightSum - 100) < 0.01 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                Total: {weightSum}% (Must equal 100%)
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {data.perspectiveWeights.map((pw, idx) => (
                <div
                  key={pw.id}
                  className="grid grid-cols-12 items-center gap-3 rounded-md border border-slate-200 p-3 text-xs"
                >
                  <div className="col-span-6">
                    <div className="font-semibold text-slate-900">
                      {lang === 'am' ? pw.nameAm : pw.nameEn}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Allowed range: {pw.minWeightPercent}% – {pw.maxWeightPercent}%
                    </div>
                  </div>
                  <div className="col-span-6 flex items-center justify-end gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={pw.defaultWeightPercent}
                      disabled={!can('Governance', 'Update')}
                      onChange={(e) => {
                        const copy = [...data.perspectiveWeights];
                        copy[idx] = { ...pw, defaultWeightPercent: Number(e.target.value) };
                        setData({ ...data, perspectiveWeights: copy });
                      }}
                      className="w-24 rounded-md border border-slate-300 px-2.5 py-1.5 text-right font-mono-tabular text-xs font-semibold"
                    />
                    <span className="text-slate-500">%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5 space-y-4">
            <h2 className="border-b border-slate-200 pb-3 text-sm font-bold text-slate-900">
              Bottom-Up Roll-Up & Anti-Double-Counting Rules
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700">Roll-Up Calculation Method</label>
              <select
                value={data.aggregationRules.rollupMethod}
                onChange={(e) =>
                  setData({
                    ...data,
                    aggregationRules: {
                      ...data.aggregationRules,
                      rollupMethod: e.target.value as AggregationRules['rollupMethod'],
                    },
                  })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="WeightedAverage">Weighted Average Roll-Up</option>
                <option value="DirectKpiAggregation">Direct KPI Aggregation</option>
                <option value="HierarchicalRollup">Hierarchical 8-Tier Roll-Up</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Min KPIs / Objective</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={data.aggregationRules.minimumKpisPerObjective}
                  onChange={(e) =>
                    setData({
                      ...data,
                      aggregationRules: {
                        ...data.aggregationRules,
                        minimumKpisPerObjective: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Max Cascading Tiers</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={data.aggregationRules.maxCascadingDepth}
                  onChange={(e) =>
                    setData({
                      ...data,
                      aggregationRules: {
                        ...data.aggregationRules,
                        maxCascadingDepth: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={data.aggregationRules.antiDoubleCounting}
                onChange={(e) =>
                  setData({
                    ...data,
                    aggregationRules: { ...data.aggregationRules, antiDoubleCounting: e.target.checked },
                  })
                }
                className="rounded border-slate-300 text-blue-800"
              />
              Enforce anti-double-counting across shared branch/HQ KPIs
            </label>

            <PermissionGuard module="Governance" action="Update">
              <button
                type="button"
                onClick={saveWeights}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Save className="h-3.5 w-3.5" />
                {dict.governance.saveWeights}
              </button>
            </PermissionGuard>
          </div>
        </div>
      )}

      {/* TAB 3: Rating Scales & 20-70-10 Calibration */}
      {activeTab === 'scales' && (
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Performance Rating Tiers & 20-70-10 Calibration</h2>
              <p className="text-xs text-slate-500">
                Distribution Sum:{' '}
                <strong className={`font-mono-tabular ${Math.abs(ratingDistSum - 100) < 0.01 ? 'text-emerald-700' : 'text-red-700'}`}>
                  {ratingDistSum}%
                </strong>
              </p>
            </div>
            <PermissionGuard module="Governance" action="Update">
              <button
                type="button"
                onClick={saveRatingScales}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Save className="h-3.5 w-3.5" />
                Save Rating Calibration
              </button>
            </PermissionGuard>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="px-3 py-2.5">Code</th>
                  <th className="px-3 py-2.5">English Label</th>
                  <th className="px-3 py-2.5">Amharic Label</th>
                  <th className="px-3 py-2.5 text-right">Min Score</th>
                  <th className="px-3 py-2.5 text-right">Max Score</th>
                  <th className="px-3 py-2.5 text-right">20-70-10 Target %</th>
                  <th className="px-3 py-2.5 text-center">Triggers PIP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.ratingScales.map((tier, idx) => (
                  <tr key={tier.id}>
                    <td className="px-3 py-2 font-mono-tabular font-bold" style={{ color: tier.colorHex }}>
                      {tier.code}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={tier.labelEn}
                        onChange={(e) => {
                          const copy = [...data.ratingScales];
                          copy[idx] = { ...tier, labelEn: e.target.value };
                          setData({ ...data, ratingScales: copy });
                        }}
                        className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={tier.labelAm}
                        onChange={(e) => {
                          const copy = [...data.ratingScales];
                          copy[idx] = { ...tier, labelAm: e.target.value };
                          setData({ ...data, ratingScales: copy });
                        }}
                        className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={tier.minScore}
                        onChange={(e) => {
                          const copy = [...data.ratingScales];
                          copy[idx] = { ...tier, minScore: Number(e.target.value) };
                          setData({ ...data, ratingScales: copy });
                        }}
                        className="w-20 rounded border border-slate-200 px-2 py-1 text-right font-mono-tabular text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={tier.maxScore}
                        onChange={(e) => {
                          const copy = [...data.ratingScales];
                          copy[idx] = { ...tier, maxScore: Number(e.target.value) };
                          setData({ ...data, ratingScales: copy });
                        }}
                        className="w-20 rounded border border-slate-200 px-2 py-1 text-right font-mono-tabular text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        value={tier.targetDistributionPercent}
                        onChange={(e) => {
                          const copy = [...data.ratingScales];
                          copy[idx] = { ...tier, targetDistributionPercent: Number(e.target.value) };
                          setData({ ...data, ratingScales: copy });
                        }}
                        className="w-20 rounded border border-slate-200 px-2 py-1 text-right font-mono-tabular text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={tier.requiresPip}
                        onChange={(e) => {
                          const copy = [...data.ratingScales];
                          copy[idx] = { ...tier, requiresPip: e.target.checked };
                          setData({ ...data, ratingScales: copy });
                        }}
                        className="rounded border-slate-300 text-red-600"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Standard Objective & KPI Catalogs */}
      {activeTab === 'catalogs' && (
        <div className="space-y-5">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Standard Strategic Objective Templates</h2>
              <PermissionGuard module="Governance" action="Create">
                <button
                  type="button"
                  onClick={() => setObjModalOpen(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {dict.governance.addObjectiveTemplate}
                </button>
              </PermissionGuard>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Perspective</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2 text-right">Default Weight</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.objectiveTemplates.map((o) => (
                    <tr key={o.id}>
                      <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">{o.code}</td>
                      <td className="px-3 py-2 text-slate-600">{o.perspective}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{lang === 'am' ? o.titleAm : o.titleEn}</td>
                      <td className="px-3 py-2 text-right font-mono-tabular">{o.defaultWeight}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Standard KPI Templates (All 9 Measurement Types)</h2>
              <PermissionGuard module="Governance" action="Create">
                <button
                  type="button"
                  onClick={() => setKpiModalOpen(true)}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {dict.governance.addKpiTemplate}
                </button>
              </PermissionGuard>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-3 py-2">KPI Code</th>
                    <th className="px-3 py-2">KPI Name</th>
                    <th className="px-3 py-2">Measurement Type</th>
                    <th className="px-3 py-2">Polarity</th>
                    <th className="px-3 py-2 text-right">Default Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.kpiTemplates.map((k) => (
                    <tr key={k.id}>
                      <td className="px-3 py-2 font-mono-tabular font-semibold text-slate-900">{k.code}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{lang === 'am' ? k.nameAm : k.nameEn}</td>
                      <td className="px-3 py-2 text-slate-700">{k.measurementType}</td>
                      <td className="px-3 py-2 text-slate-600">{k.polarity}</td>
                      <td className="px-3 py-2 text-right font-mono-tabular">
                        {k.defaultTarget} {k.defaultUnit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Approval Workflows & SLA Rules */}
      {activeTab === 'workflows' && (
        <div className="space-y-4">
          {data.workflows.map((wf, wIdx) => (
            <div key={wf.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <div className="text-[11px] font-mono-tabular font-semibold text-blue-900">{wf.entityType}</div>
                  <h2 className="text-sm font-bold text-slate-900">{lang === 'am' ? wf.nameAm : wf.nameEn}</h2>
                </div>
                <div className="flex items-center gap-3">
                  {wf.entityType === 'PIP' && (
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                      <span>PIP Ack SLA (Days):</span>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={wf.pipAcknowledgmentSlaDays}
                        onChange={(e) => {
                          const copy = [...data.workflows];
                          copy[wIdx] = { ...wf, pipAcknowledgmentSlaDays: Number(e.target.value) };
                          setData({ ...data, workflows: copy });
                        }}
                        className="w-16 rounded border border-slate-300 px-2 py-1 font-mono-tabular text-xs"
                      />
                    </label>
                  )}
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={wf.hangfireEscalationEnabled}
                      onChange={(e) => {
                        const copy = [...data.workflows];
                        copy[wIdx] = { ...wf, hangfireEscalationEnabled: e.target.checked };
                        setData({ ...data, workflows: copy });
                      }}
                      className="rounded border-slate-300 text-blue-800"
                    />
                    Hangfire SLA Escalation
                  </label>
                  <PermissionGuard module="Governance" action="Update">
                    <button
                      type="button"
                      onClick={() => saveWorkflow(wf)}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save
                    </button>
                  </PermissionGuard>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {wf.steps.map((st, sIdx) => (
                  <div key={st.order} className="rounded-md border border-slate-200 bg-slate-50/70 p-3 text-xs">
                    <div className="font-semibold text-slate-900">
                      Step {st.order}: {st.roleName}
                    </div>
                    <div className="mt-0.5 text-slate-600">{lang === 'am' ? st.labelAm : st.labelEn}</div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>SLA Hours:</span>
                      <input
                        type="number"
                        min={4}
                        value={st.slaHours}
                        onChange={(e) => {
                          const copy = [...data.workflows];
                          const steps = [...wf.steps];
                          steps[sIdx] = { ...st, slaHours: Number(e.target.value) };
                          copy[wIdx] = { ...wf, steps };
                          setData({ ...data, workflows: copy });
                        }}
                        className="w-16 rounded border border-slate-300 bg-white px-2 py-0.5 text-right font-mono-tabular"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 6: Ethiopian Calendar, Holidays & Enterprise Settings */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5 space-y-4">
            <h2 className="border-b border-slate-200 pb-3 text-sm font-bold text-slate-900">
              Localization, Calendar Mode & Policy Defaults
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700">System Calendar Display Mode</label>
              <select
                value={data.settings.calendarMode}
                onChange={(e) =>
                  setData({
                    ...data,
                    settings: { ...data.settings, calendarMode: e.target.value as CalendarMode },
                  })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="EC">Ethiopian Calendar Only (EC — 13 Months)</option>
                <option value="EC_GC">Dual Calendar (EC + GC)</option>
                <option value="GC">Gregorian Calendar Only (GC)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Default UI Language</label>
              <select
                value={data.settings.defaultLanguage}
                onChange={(e) =>
                  setData({
                    ...data,
                    settings: { ...data.settings, defaultLanguage: e.target.value as Language },
                  })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="en">English</option>
                <option value="am">አማርኛ (Amharic)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Session Timeout (Min)</label>
                <input
                  type="number"
                  min={5}
                  max={480}
                  value={data.settings.sessionTimeoutMinutes}
                  onChange={(e) =>
                    setData({
                      ...data,
                      settings: { ...data.settings, sessionTimeoutMinutes: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono-tabular text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Max Attachment (MB)</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={data.settings.maxAttachmentSizeMb}
                  onChange={(e) =>
                    setData({
                      ...data,
                      settings: { ...data.settings, maxAttachmentSizeMb: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono-tabular text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Allowed Attachment Extensions</label>
              <input
                type="text"
                value={data.settings.allowedAttachmentTypes.join(', ')}
                onChange={(e) =>
                  setData({
                    ...data,
                    settings: {
                      ...data.settings,
                      allowedAttachmentTypes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    },
                  })
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono-tabular text-xs"
              />
            </div>

            <PermissionGuard module="Settings" action="ManageSettings">
              <button
                type="button"
                onClick={saveSettings}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Save className="h-3.5 w-3.5" />
                {dict.governance.saveSettings}
              </button>
            </PermissionGuard>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-blue-900" />
                <h2 className="text-sm font-bold text-slate-900">Ethiopian Holiday Catalog (13-Month EC)</h2>
              </div>
              <PermissionGuard module="Settings" action="Update">
                <button
                  type="button"
                  onClick={() => setHolidayModalOpen(true)}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {dict.governance.addHoliday}
                </button>
              </PermissionGuard>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-3 py-2">Holiday Name</th>
                    <th className="px-3 py-2">EC Date</th>
                    <th className="px-3 py-2">Recurring</th>
                    <th className="px-3 py-2">Branch Scope</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.holidays.map((h) => (
                    <tr key={h.id}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {lang === 'am' ? h.nameAm : h.nameEn}
                      </td>
                      <td className="px-3 py-2 font-mono-tabular text-slate-700">
                        {(lang === 'am' ? EC_MONTHS_AM : EC_MONTHS_EN)[h.ecMonth - 1]} {h.ecDay}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{h.isRecurring ? 'Annual' : 'Fixed'}</td>
                      <td className="px-3 py-2 text-slate-600">{h.branchScopeName}</td>
                      <td className="px-3 py-2 text-right">
                        <PermissionGuard module="Settings" action="Delete">
                          <button
                            type="button"
                            onClick={() => deleteHoliday(h.id)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            aria-label="Delete holiday"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </PermissionGuard>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create Period Modal */}
      <EnterprisePopup
        open={periodModalOpen}
        onClose={() => setPeriodModalOpen(false)}
        title={dict.governance.addPeriod}
        footer={
          <>
            <button type="button" onClick={() => setPeriodModalOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-xs">
              {dict.common.cancel}
            </button>
            <button type="button" onClick={createPeriod} className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white">
              {dict.common.create}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Period Code *</label>
            <input type="text" value={newPeriod.code} onChange={(e) => setNewPeriod({ ...newPeriod, code: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Fiscal Year (EC) *</label>
            <input type="number" value={newPeriod.fiscalYearEc} onChange={(e) => setNewPeriod({ ...newPeriod, fiscalYearEc: Number(e.target.value) })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">English Name *</label>
            <input type="text" value={newPeriod.nameEn} onChange={(e) => setNewPeriod({ ...newPeriod, nameEn: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Amharic Name *</label>
            <input type="text" value={newPeriod.nameAm} onChange={(e) => setNewPeriod({ ...newPeriod, nameAm: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <DualDateInput label={dict.common.startDate} valueGc={newPeriod.startDateGc} onChangeGc={(gc) => setNewPeriod({ ...newPeriod, startDateGc: gc })} />
          <DualDateInput label={dict.common.endDate} valueGc={newPeriod.endDateGc} onChangeGc={(gc) => setNewPeriod({ ...newPeriod, endDateGc: gc })} />
        </div>
      </EnterprisePopup>

      {/* Objective Template Modal */}
      <EnterprisePopup
        open={objModalOpen}
        onClose={() => setObjModalOpen(false)}
        title={dict.governance.addObjectiveTemplate}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setObjModalOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-xs">
              {dict.common.cancel}
            </button>
            <button type="button" onClick={createObjective} className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white">
              {dict.common.create}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Code *</label>
              <input type="text" value={newObj.code} onChange={(e) => setNewObj({ ...newObj, code: e.target.value })} placeholder="SO-INT-03" className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Perspective</label>
              <select value={newObj.perspective} onChange={(e) => setNewObj({ ...newObj, perspective: e.target.value as StandardObjectiveTemplate['perspective'] })} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-xs">
                <option value="Financial">Financial</option>
                <option value="Customer">Customer</option>
                <option value="InternalProcess">InternalProcess</option>
                <option value="LearningGrowth">LearningGrowth</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Title (English) *</label>
            <input type="text" value={newObj.titleEn} onChange={(e) => setNewObj({ ...newObj, titleEn: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Title (Amharic) *</label>
            <input type="text" value={newObj.titleAm} onChange={(e) => setNewObj({ ...newObj, titleAm: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
        </div>
      </EnterprisePopup>

      {/* KPI Template Modal */}
      <EnterprisePopup
        open={kpiModalOpen}
        onClose={() => setKpiModalOpen(false)}
        title={dict.governance.addKpiTemplate}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setKpiModalOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-xs">
              {dict.common.cancel}
            </button>
            <button type="button" onClick={createKpi} className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white">
              {dict.common.create}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">KPI Code *</label>
            <input type="text" value={newKpi.code} onChange={(e) => setNewKpi({ ...newKpi, code: e.target.value })} placeholder="KPI-011" className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Measurement Type</label>
            <select value={newKpi.measurementType} onChange={(e) => setNewKpi({ ...newKpi, measurementType: e.target.value as KpiMeasurementType })} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-xs">
              {(['Percentage', 'Count', 'Mean', 'Currency', 'Ratio', 'Duration', 'Boolean', 'Milestone', 'CompletionPercent'] as KpiMeasurementType[]).map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Polarity</label>
            <select value={newKpi.polarity} onChange={(e) => setNewKpi({ ...newKpi, polarity: e.target.value as KpiPolarity })} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-xs">
              <option value="Positive">Positive (Higher is Better)</option>
              <option value="Negative">Negative (Lower is Better)</option>
              <option value="Inverse">Inverse Ratio</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Default Target</label>
            <input type="number" value={newKpi.defaultTarget} onChange={(e) => setNewKpi({ ...newKpi, defaultTarget: Number(e.target.value) })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">KPI Name (English) *</label>
            <input type="text" value={newKpi.nameEn} onChange={(e) => setNewKpi({ ...newKpi, nameEn: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">KPI Name (Amharic) *</label>
            <input type="text" value={newKpi.nameAm} onChange={(e) => setNewKpi({ ...newKpi, nameAm: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
        </div>
      </EnterprisePopup>

      {/* Add Ethiopian Holiday Modal */}
      <EnterprisePopup
        open={holidayModalOpen}
        onClose={() => setHolidayModalOpen(false)}
        title={dict.governance.addHoliday}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setHolidayModalOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-xs">
              {dict.common.cancel}
            </button>
            <button type="button" onClick={createHoliday} className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white">
              {dict.common.create}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Holiday Name (English) *</label>
            <input type="text" value={newHoliday.nameEn} onChange={(e) => setNewHoliday({ ...newHoliday, nameEn: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Holiday Name (Amharic) *</label>
            <input type="text" value={newHoliday.nameAm} onChange={(e) => setNewHoliday({ ...newHoliday, nameAm: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Ethiopian Month (1–13)</label>
            <select value={newHoliday.ecMonth} onChange={(e) => setNewHoliday({ ...newHoliday, ecMonth: Number(e.target.value) })} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-xs">
              {(lang === 'am' ? EC_MONTHS_AM : EC_MONTHS_EN).map((m, i) => (
                <option key={m} value={i + 1}>{i + 1}. {m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">EC Day</label>
            <input type="number" min={1} max={30} value={newHoliday.ecDay} onChange={(e) => setNewHoliday({ ...newHoliday, ecDay: Number(e.target.value) })} className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Branch Scope</label>
            <select value={newHoliday.branchScope} onChange={(e) => setNewHoliday({ ...newHoliday, branchScope: e.target.value })} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-xs">
              <option value="All">All 19 Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.code} — {b.nameEn}</option>
              ))}
            </select>
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
