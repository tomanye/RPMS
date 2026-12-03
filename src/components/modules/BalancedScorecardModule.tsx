import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Edit3,
  FileSpreadsheet,
  Layers,
  Plus,
  Printer,
  Target,
  TrendingUp,
} from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import {
  exportPerformanceTrendExcel,
  requestTrendReportAuditStamp,
  type TrendExportAuditStamp,
} from '../../services/reportExportService';
import type {
  BranchQuarterlyTrendSeries,
  BscConsolidationSummary,
  BscPerspective,
  KpiMeasurementType,
  KpiPolarity,
  OrgUnit,
  ReportingPeriod,
  ScorecardObjective,
} from '../../types/admin';
import { BranchQuarterlyTrendsChart } from '../bsc/BranchQuarterlyTrendsChart';
import { PrintableTrendReport } from '../bsc/PrintableTrendReport';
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
  periods: ReportingPeriod[];
  orgUnits: OrgUnit[];
  branchQuarterlyTrends: BranchQuarterlyTrendSeries[];
}

const PERSPECTIVE_STYLES: Record<BscPerspective, { card: string; text: string }> = {
  Financial: { card: 'border-[#F8E2B4] bg-[#FEF7E6]', text: 'text-amber-700' },
  Customer: { card: 'border-[#C5EFEA] bg-[#E5FAF8]', text: 'text-teal-700' },
  InternalProcess: { card: 'border-[#D3E2FE] bg-[#EEF4FF]', text: 'text-blue-700' },
  LearningGrowth: { card: 'border-[#DFD4FE] bg-[#F4F0FF]', text: 'text-violet-700' },
};

export interface BalancedScorecardModuleProps {
  scopeMode?: 'personal' | 'team' | 'org';
  headingTitle?: string;
}

export const BalancedScorecardModule: React.FC<BalancedScorecardModuleProps> = ({
  scopeMode = 'org',
  headingTitle,
}) => {
  const { dict, lang, calendarMode, can, pushToast } = useAdmin();

  const [periodId, setPeriodId] = useState('PER-2019-EC');
  const [orgUnitId, setOrgUnitId] = useState('');
  const [perspectiveFilter, setPerspectiveFilter] = useState('');
  const [data, setData] = useState<ScorecardResponse | null>(null);
  const [consolidation, setConsolidation] = useState<BscConsolidationSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [exportingReport, setExportingReport] = useState(false);
  const [printAuditStamp, setPrintAuditStamp] = useState<TrendExportAuditStamp | null>(null);
  const [page, setPage] = useState(1);

  // Create Objective Popup
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    orgUnitId: 'ORG-GD',
    perspective: 'InternalProcess' as BscPerspective,
    code: '',
    titleEn: '',
    titleAm: '',
    weightPercent: 15,
    ownerNameEn: '',
    kpiCode: '',
    kpiNameEn: '',
    kpiNameAm: '',
    measurementType: 'Percentage' as KpiMeasurementType,
    polarity: 'Positive' as KpiPolarity,
    unit: '%',
    q1Target: 90,
    q2Target: 92,
    q3Target: 94,
    q4Target: 96,
  });
  const [formError, setFormError] = useState('');

  // Update Actuals Popup
  const [editingObj, setEditingObj] = useState<ScorecardObjective | null>(null);
  const [actualForm, setActualForm] = useState({
    q1Target: 0,
    q1Actual: 0,
    q2Target: 0,
    q2Actual: 0,
    q3Target: 0,
    q3Actual: 0,
    q4Target: 0,
    q4Actual: 0,
    status: 'Aligned' as ScorecardObjective['status'],
  });

  const loadScorecards = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ periodId });
      if (orgUnitId) qs.set('orgUnitId', orgUnitId);
      if (perspectiveFilter) qs.set('perspective', perspectiveFilter);
      if (scopeMode === 'personal') qs.set('scopeMode', 'personal');
      const [res, cons] = await Promise.all([
        apiRequest<ScorecardResponse>(`/api/bsc/scorecards?${qs.toString()}`),
        apiRequest<BscConsolidationSummary>(`/api/bsc/consolidation?periodId=${encodeURIComponent(periodId)}`),
      ]);
      setData(res);
      setConsolidation(cons);
    } catch (err) {
      pushToast({ title: 'Scorecard Load Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [periodId, orgUnitId, perspectiveFilter, pushToast]);

  useEffect(() => {
    loadScorecards();
  }, [loadScorecards]);

  const submitObjective = async () => {
    if (!createForm.code.trim() || !createForm.titleEn.trim() || !createForm.kpiNameEn.trim()) {
      setFormError(dict.common.requiredField);
      return;
    }
    try {
      await apiRequest('/api/bsc/scorecards/objectives', {
        method: 'POST',
        body: JSON.stringify({ ...createForm, periodId }),
      });
      setCreateOpen(false);
      await loadScorecards();
      pushToast({
        title: 'BSC Objective Added',
        message: `${createForm.code.toUpperCase()} added to scorecard`,
        kind: 'success',
      });
    } catch (err) {
      setFormError((err as Error).message);
    }
  };

  const saveActuals = async () => {
    if (!editingObj) return;
    try {
      await apiRequest(`/api/bsc/scorecards/objectives/${editingObj.id}`, {
        method: 'PUT',
        body: JSON.stringify(actualForm),
      });
      setEditingObj(null);
      await loadScorecards();
      pushToast({
        title: 'Quarterly Actuals Saved',
        message: `${editingObj.code} score recalculated`,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Update Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const objectives = data?.objectives || [];
  const pagedObjectives = objectives.slice((page - 1) * 15, page * 15);

  const handleExportTrendExcel = async () => {
    setExportingReport(true);
    try {
      const stamp = await exportPerformanceTrendExcel({
        periodId,
        orgUnitId,
        perspective: perspectiveFilter,
        overallScore: data?.overallScore ?? 0,
        consolidation,
        branches: data?.branchQuarterlyTrends || [],
        objectives,
        lang,
        calendarMode,
      });
      pushToast({
        title: dict.trendReport.exportExcel,
        message: `${dict.trendReport.exportSuccess} (Ref: ${stamp.correlationId.slice(0, 8)})`,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Excel Export Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setExportingReport(false);
    }
  };

  const handlePrintTrendReport = async () => {
    setExportingReport(true);
    try {
      const stamp = await requestTrendReportAuditStamp({
        format: 'Print',
        periodId,
        orgUnitId,
        perspective: perspectiveFilter,
        branchCount: (data?.branchQuarterlyTrends || []).length,
        objectiveCount: objectives.length,
      });
      setPrintAuditStamp(stamp);
      window.setTimeout(() => {
        window.print();
      }, 90);
    } catch (err) {
      pushToast({ title: 'Print Audit Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setExportingReport(false);
    }
  };

  const columns: GridColumn<ScorecardObjective>[] = [
    {
      key: 'code',
      header: 'Objective & KPI',
      render: (o) => (
        <div className="max-w-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-mono-tabular font-semibold text-emerald-700">{o.code}</span>
            <span className="text-[11px] text-slate-400">· {o.perspective}</span>
          </div>
          <div className="truncate font-medium text-slate-900">
            {lang === 'am' ? o.titleAm : o.titleEn}
          </div>
          <div className="truncate text-[11px] text-slate-500">
            {o.kpiCode}: {lang === 'am' ? o.kpiNameAm : o.kpiNameEn} ({o.polarity})
          </div>
        </div>
      ),
      exportValue: (o) => `${o.code} - ${o.titleEn}`,
    },
    {
      key: 'orgUnitNameEn',
      header: 'Organizational Unit',
      render: (o) => (
        <div>
          <div className="font-medium text-slate-800">{o.orgUnitNameEn}</div>
          <div className="text-[11px] text-slate-500">{o.ownerNameEn}</div>
        </div>
      ),
      exportValue: (o) => o.orgUnitNameEn,
    },
    {
      key: 'weightPercent',
      header: 'Weight',
      align: 'right',
      render: (o) => <span className="font-mono-tabular font-semibold text-slate-800">{o.weightPercent}%</span>,
      exportValue: (o) => `${o.weightPercent}%`,
    },
    {
      key: 'q1Actual',
      header: 'Q1–Q2 Progress',
      render: (o) => (
        <div className="font-mono-tabular text-[11px] text-slate-600">
          <div>Q1: {o.q1Actual} / {o.q1Target} {o.unit}</div>
          <div>Q2: {o.q2Actual} / {o.q2Target} {o.unit}</div>
        </div>
      ),
      exportValue: (o) => `Q1 ${o.q1Actual}/${o.q1Target}; Q2 ${o.q2Actual}/${o.q2Target}`,
    },
    {
      key: 'scorePercent',
      header: 'Score %',
      align: 'right',
      render: (o) => (
        <span
          className={`font-mono-tabular text-sm font-bold ${
            o.scorePercent >= 90
              ? 'text-emerald-700'
              : o.scorePercent >= 75
              ? 'text-blue-700'
              : o.scorePercent > 0
              ? 'text-amber-700'
              : 'text-slate-400'
          }`}
        >
          {o.scorePercent > 0 ? `${o.scorePercent.toFixed(1)}%` : '—'}
        </span>
      ),
      exportValue: (o) => o.scorePercent,
    },
    {
      key: 'status',
      header: dict.common.status,
      render: (o) =>
        o.status === 'Approved' ? (
          <StatusMarker label="Approved" tone="success" icon="check" />
        ) : o.status === 'Aligned' ? (
          <StatusMarker label="Aligned" tone="info" icon="check" />
        ) : o.status === 'AtRisk' ? (
          <StatusMarker label="At Risk" tone="danger" icon="error" />
        ) : (
          <StatusMarker label="Draft" tone="neutral" icon="clock" />
        ),
      exportValue: (o) => o.status,
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (o) => (
        <PermissionGuard module="BalancedScorecard" action="Update">
          <button
            type="button"
            onClick={() => {
              setEditingObj(o);
              setActualForm({
                q1Target: o.q1Target,
                q1Actual: o.q1Actual,
                q2Target: o.q2Target,
                q2Actual: o.q2Actual,
                q3Target: o.q3Target,
                q3Actual: o.q3Actual,
                q4Target: o.q4Target,
                q4Actual: o.q4Actual,
                status: o.status,
              });
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40 whitespace-nowrap"
          >
            <Edit3 className="h-3 w-3" />
            {dict.bsc.recordActuals}
          </button>
        </PermissionGuard>
      ),
    },
  ];

  return (
    <>
    <div className="space-y-5 no-print">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{headingTitle || dict.bsc.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{dict.bsc.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PermissionGuard module="BalancedScorecard" action="Export">
            <button
              type="button"
              disabled={exportingReport || loading}
              onClick={handleExportTrendExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              {dict.trendReport.exportExcel}
            </button>
          </PermissionGuard>

          <PermissionGuard module="BalancedScorecard" action="Print">
            <button
              type="button"
              disabled={exportingReport || loading}
              onClick={handlePrintTrendReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5 text-slate-600" />
              {dict.trendReport.printReport}
            </button>
          </PermissionGuard>

          <PermissionGuard module="BalancedScorecard" action="Create">
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {dict.bsc.addObjective}
            </button>
          </PermissionGuard>
        </div>
      </div>

      {/* Top Mint Score + 4 Pastel Perspectives */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-[#C9EED9] bg-[#E9F9F0] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>{dict.bsc.overallScore}</span>
            <Target className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-700">
            {data ? `${data.overallScore.toFixed(1)}%` : '—'}
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700">
            {objectives.length} Weighted Objectives
          </div>
        </div>

        {(data?.perspectiveBreakdown || []).map((pb) => {
          const st = PERSPECTIVE_STYLES[pb.perspective];
          return (
            <button
              key={pb.perspective}
              type="button"
              onClick={() =>
                setPerspectiveFilter((cur) => (cur === pb.perspective ? '' : pb.perspective))
              }
              className={`rounded-xl border p-4 text-left transition-transform hover:-translate-y-0.5 ${st.card} ${
                perspectiveFilter === pb.perspective ? 'ring-2 ring-emerald-500' : ''
              }`}
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span className="truncate">{lang === 'am' ? pb.nameAm : pb.nameEn}</span>
                <TrendingUp className={`h-4 w-4 shrink-0 ${st.text}`} />
              </div>
              <div className={`mt-2 font-mono-tabular text-2xl font-bold ${st.text}`}>
                {pb.avgScore > 0 ? `${pb.avgScore.toFixed(1)}%` : '—'}
              </div>
              <div className={`mt-0.5 text-[11px] ${st.text}`}>
                Weight {pb.allocatedWeight}% (Target {pb.configuredWeight}%) · {pb.objectiveCount} KPI
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom-Up Performance Consolidation & 4-Quarter / Semi-Annual / Annual Roll-Up */}
      {consolidation && (
        <section className="rounded-xl border border-slate-200/90 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {dict.execDashboard.consolidationTitle}
                </h2>
                <p className="text-xs text-slate-500">
                  Anti-double-counting hierarchical roll-up separating General Director objectives from subordinate execution units
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-slate-500">{dict.execDashboard.gdReported}: </span>
                <span className="font-mono-tabular font-bold text-slate-900">
                  {consolidation.gdReportedScore.toFixed(1)}%
                </span>
              </div>
              <div>
                <span className="text-slate-500">{dict.execDashboard.bottomUpActual}: </span>
                <span className="font-mono-tabular font-bold text-emerald-700">
                  {consolidation.bottomUpConsolidatedScore.toFixed(1)}%
                </span>
              </div>
              <div>
                <span className="text-slate-500">{dict.execDashboard.implGap}: </span>
                <span
                  className={`font-mono-tabular font-bold ${
                    Math.abs(consolidation.implementationGap) > 5
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {consolidation.implementationGap > 0 ? '+' : ''}
                  {consolidation.implementationGap.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {[
              { label: 'Q1', val: consolidation.q1Score, highlight: false },
              { label: 'Q2', val: consolidation.q2Score, highlight: false },
              { label: 'H1 (Q1–Q2)', val: consolidation.h1Score, highlight: true },
              { label: 'Q3', val: consolidation.q3Score, highlight: false },
              { label: 'Q4', val: consolidation.q4Score, highlight: false },
              { label: 'H2 (Q3–Q4)', val: consolidation.h2Score, highlight: true },
              { label: 'Annual', val: consolidation.annualScore, highlight: true },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-lg border p-3 ${
                  item.highlight
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="text-[11px] font-medium text-slate-500">{item.label}</div>
                <div
                  className={`mt-1 font-mono-tabular text-lg font-bold ${
                    item.highlight ? 'text-emerald-700' : 'text-slate-900'
                  }`}
                >
                  {item.val > 0 ? `${item.val.toFixed(1)}%` : '—'}
                </div>
              </div>
            ))}
          </div>

          {consolidation.tierBreakdown.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {consolidation.tierBreakdown.map((tb) => (
                <div
                  key={tb.tier}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-800">{tb.labelEn}</div>
                    <div className="text-[11px] text-slate-500">
                      {tb.objectiveCount} Objectives · {tb.atRiskCount} At-Risk
                    </div>
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-emerald-700">
                    {tb.avgScore > 0 ? `${tb.avgScore.toFixed(1)}%` : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Recharts Quarterly Performance Trends & Objective Fulfillment Across Branches */}
      <BranchQuarterlyTrendsChart
        branches={data?.branchQuarterlyTrends || []}
        loading={loading}
        selectedBranchId={orgUnitId}
        onSelectBranch={(branchId) => {
          setOrgUnitId(branchId);
          setPage(1);
        }}
      />

      {/* Scorecard Grid */}
      <EnterpriseDataGrid
        rows={pagedObjectives}
        columns={columns}
        rowKey={(o) => o.id}
        totalCount={objectives.length}
        page={page}
        pageSize={15}
        onPageChange={setPage}
        onPageSizeChange={() => {}}
        loading={loading}
        canExport={can('BalancedScorecard', 'Export')}
        canPrint={can('BalancedScorecard', 'Print')}
        exportFilename="balanced_scorecard_objectives"
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Period"
              value={periodId}
              onChange={(e) => {
                setPeriodId(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              {(data?.periods || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {lang === 'am' ? p.nameAm : p.nameEn}
                </option>
              ))}
            </select>

            <select
              aria-label="Organizational Unit"
              value={orgUnitId}
              onChange={(e) => {
                setOrgUnitId(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">All Organizational Units</option>
              {(data?.orgUnits || []).map((u) => (
                <option key={u.id} value={u.id}>
                  [T{u.tier}] {u.code} — {lang === 'am' ? u.nameAm : u.nameEn}
                </option>
              ))}
            </select>

            <select
              aria-label="Perspective"
              value={perspectiveFilter}
              onChange={(e) => {
                setPerspectiveFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">All 4 BSC Perspectives</option>
              <option value="Financial">{dict.bsc.financial}</option>
              <option value="Customer">{dict.bsc.customer}</option>
              <option value="InternalProcess">{dict.bsc.internalProcess}</option>
              <option value="LearningGrowth">{dict.bsc.learningGrowth}</option>
            </select>
          </div>
        }
      />

      {/* Add Objective Popup */}
      <EnterprisePopup
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={dict.bsc.addObjective}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              onClick={submitObjective}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              {dict.common.save}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {formError && (
            <div className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">Organizational Unit *</label>
            <select
              value={createForm.orgUnitId}
              onChange={(e) => setCreateForm({ ...createForm, orgUnitId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              {(data?.orgUnits || []).map((u) => (
                <option key={u.id} value={u.id}>
                  [T{u.tier}] {u.code} — {u.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">BSC Perspective *</label>
            <select
              value={createForm.perspective}
              onChange={(e) => setCreateForm({ ...createForm, perspective: e.target.value as BscPerspective })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="Financial">Financial / Stewardship</option>
              <option value="Customer">Customer & Stakeholder</option>
              <option value="InternalProcess">Internal Business Process</option>
              <option value="LearningGrowth">Learning & Growth</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Objective Code *</label>
            <input
              type="text"
              value={createForm.code}
              onChange={(e) => setCreateForm({ ...createForm, code: e.target.value })}
              placeholder="e.g. BR01-INT-02"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Weight (%) *</label>
            <input
              type="number"
              min={1}
              max={100}
              value={createForm.weightPercent}
              onChange={(e) => setCreateForm({ ...createForm, weightPercent: Number(e.target.value) })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Strategic Objective Title (EN) *</label>
            <input
              type="text"
              value={createForm.titleEn}
              onChange={(e) => setCreateForm({ ...createForm, titleEn: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">KPI Name (EN) *</label>
            <input
              type="text"
              value={createForm.kpiNameEn}
              onChange={(e) => setCreateForm({ ...createForm, kpiNameEn: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Polarity</label>
              <select
                value={createForm.polarity}
                onChange={(e) => setCreateForm({ ...createForm, polarity: e.target.value as KpiPolarity })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="Positive">Positive (Higher Better)</option>
                <option value="Negative">Negative (Lower Better)</option>
                <option value="Inverse">Inverse Ratio</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Unit</label>
              <input
                type="text"
                value={createForm.unit}
                onChange={(e) => setCreateForm({ ...createForm, unit: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:col-span-2">
            {(['q1Target', 'q2Target', 'q3Target', 'q4Target'] as const).map((qKey, idx) => (
              <div key={qKey}>
                <label className="block text-[11px] font-medium text-slate-600">Q{idx + 1} Target</label>
                <input
                  type="number"
                  value={createForm[qKey]}
                  onChange={(e) => setCreateForm({ ...createForm, [qKey]: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular"
                />
              </div>
            ))}
          </div>
        </div>
      </EnterprisePopup>

      {/* Update Quarterly Actuals Popup */}
      <EnterprisePopup
        open={Boolean(editingObj)}
        onClose={() => setEditingObj(null)}
        title={dict.bsc.recordActuals}
        subtitle={editingObj ? `${editingObj.code} · ${editingObj.kpiNameEn} (${editingObj.unit})` : ''}
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingObj(null)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              onClick={saveActuals}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {dict.common.save}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs font-semibold text-slate-600">
            <div>Quarter</div>
            <div>Target</div>
            <div>Actual Result</div>
          </div>
          {([1, 2, 3, 4] as const).map((q) => {
            const tKey = `q${q}Target` as keyof typeof actualForm;
            const aKey = `q${q}Actual` as keyof typeof actualForm;
            return (
              <div key={q} className="grid grid-cols-3 items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-slate-800">
                  <BarChart3 className="h-3.5 w-3.5 text-emerald-600" />
                  Quarter {q}
                </div>
                <input
                  type="number"
                  step="0.1"
                  value={Number(actualForm[tKey])}
                  onChange={(e) => setActualForm({ ...actualForm, [tKey]: Number(e.target.value) })}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular"
                />
                <input
                  type="number"
                  step="0.1"
                  value={Number(actualForm[aKey])}
                  onChange={(e) => setActualForm({ ...actualForm, [aKey]: Number(e.target.value) })}
                  className="rounded-lg border border-emerald-300 bg-emerald-50/30 px-2.5 py-1.5 text-xs font-mono-tabular font-semibold"
                />
              </div>
            );
          })}

          <div>
            <label className="block text-xs font-medium text-slate-700">Scorecard Status</label>
            <select
              value={actualForm.status}
              onChange={(e) =>
                setActualForm({ ...actualForm, status: e.target.value as ScorecardObjective['status'] })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="Draft">Draft</option>
              <option value="Aligned">Aligned</option>
              <option value="Approved">Approved</option>
              <option value="AtRisk">At Risk</option>
            </select>
          </div>
        </div>
      </EnterprisePopup>
    </div>

    <PrintableTrendReport
      auditStamp={printAuditStamp}
      overallScore={data?.overallScore ?? 0}
      consolidation={consolidation}
      branches={data?.branchQuarterlyTrends || []}
      objectives={objectives}
    />
    </>
  );
};
