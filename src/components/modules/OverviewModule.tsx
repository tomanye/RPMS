import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BadgeDollarSign,
  Building2,
  GitFork,
  ScrollText,
  Target,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { AdminNavKey, ExecutiveDashboardPayload } from '../../types/admin';
import { ActiveDelegationsChart } from '../dashboard/ActiveDelegationsChart';
import { ApprovalWorkflowTrend } from '../dashboard/ApprovalWorkflowTrend';
import { BranchPerformanceChart } from '../dashboard/BranchPerformanceChart';
import { DashboardFilterPanel, type DashboardFilterState } from '../dashboard/DashboardFilterPanel';
import { ExecutiveSummaryCards } from '../dashboard/ExecutiveSummaryCards';
import {
  HierarchyHeadcountChart,
  type HierarchyDrillCrumb,
} from '../dashboard/HierarchyHeadcountChart';
import { PendingApprovalsChart } from '../dashboard/PendingApprovalsChart';
import { PolicySearchPanel } from '../overview/PolicySearchPanel';

const INITIAL_FILTERS: DashboardFilterState = {
  periodId: 'PER-2019-EC',
  branchId: '',
  orgUnitId: '',
  granularity: 'monthly',
  startDate: '',
  endDate: '',
};

export const OverviewModule: React.FC<{ onNavigate: (mod: AdminNavKey) => void }> = ({
  onNavigate,
}) => {
  const { dict, lang, activePersonaId, can } = useAdmin();
  const [filters, setFilters] = useState<DashboardFilterState>(INITIAL_FILTERS);
  const [drillTrail, setDrillTrail] = useState<HierarchyDrillCrumb[]>([]);
  const [dashboard, setDashboard] = useState<ExecutiveDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const activeDrillParentId = drillTrail.length > 0 ? drillTrail[drillTrail.length - 1].id : '';

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (filters.periodId) qs.set('periodId', filters.periodId);
      if (filters.branchId) qs.set('branchId', filters.branchId);
      if (filters.orgUnitId) qs.set('orgUnitId', filters.orgUnitId);
      if (filters.granularity) qs.set('granularity', filters.granularity);
      if (filters.startDate) qs.set('startDate', filters.startDate);
      if (filters.endDate) qs.set('endDate', filters.endDate);
      if (activeDrillParentId) qs.set('drillParentId', activeDrillParentId);

      const data = await apiRequest<ExecutiveDashboardPayload>(
        `/api/dashboard/executive?${qs.toString()}`
      );
      setDashboard(data);
    } catch (err) {
      setError((err as Error).message || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [filters, activeDrillParentId, activePersonaId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Reset drill trail when persona switches
  useEffect(() => {
    setDrillTrail([]);
    setFilters(INITIAL_FILTERS);
  }, [activePersonaId]);

  const safeNavigate = (mod: AdminNavKey) => {
    if (mod === 'Overview' || can(mod, 'Read')) {
      onNavigate(mod);
    }
  };

  const totalBranchesCount = dashboard?.filterOptions.branches.length ?? 19;
  const totalEmployeesKpi =
    dashboard?.kpis.find((k) => k.key === 'totalEmployees')?.value ?? 10420;

  return (
    <div className="space-y-5">
      {/* Page Title & Active Role View */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {dict.nav.Overview}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {dashboard
              ? lang === 'am'
                ? dashboard.scopeSummaryAm
                : dashboard.scopeSummaryEn
              : dict.overview.subtitle}
          </p>
        </div>

        {dashboard && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-xs font-semibold text-emerald-800">
            {dashboard.roleView} Dashboard ·{' '}
            <span className="font-mono-tabular">
              {dashboard.generatedAtGc.slice(0, 10)}
            </span>
          </div>
        )}
      </div>

      {/* Hero Mint Gradient Banner */}
      <section className="relative overflow-hidden rounded-xl border border-emerald-200/75 bg-gradient-to-r from-[#EBF9F2] via-[#F2FBF7] to-[#DDF5E8] p-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
              <Building2 className="h-3.5 w-3.5" />
              <span>{dict.overview.kicker}</span>
            </div>

            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
              <span className="text-emerald-600">{dict.overview.titleAccent}</span>{' '}
              <span>{dict.overview.titleRest}</span>
            </h2>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {can('BalancedScorecard', 'Read') && (
                <button
                  type="button"
                  onClick={() => safeNavigate('BalancedScorecard')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-2xs transition-colors hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap"
                >
                  <Target className="h-3.5 w-3.5 text-emerald-600" />
                  {dict.nav.BalancedScorecard}
                </button>
              )}
              {can('Cascading', 'Read') && (
                <button
                  type="button"
                  onClick={() => safeNavigate('Cascading')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-2xs transition-colors hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap"
                >
                  <GitFork className="h-3.5 w-3.5 text-emerald-600" />
                  {dict.nav.Cascading}
                </button>
              )}
              {can('OrgStructure', 'Read') && (
                <button
                  type="button"
                  onClick={() => safeNavigate('OrgStructure')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-2xs transition-colors hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap"
                >
                  <Building2 className="h-3.5 w-3.5 text-emerald-600" />
                  {dict.nav.OrgStructure}
                </button>
              )}
              {can('MiniHrm', 'Read') && (
                <button
                  type="button"
                  onClick={() => safeNavigate('MiniHrm')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-2xs transition-colors hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap"
                >
                  <BadgeDollarSign className="h-3.5 w-3.5 text-emerald-600" />
                  {dict.nav.MiniHrm}
                </button>
              )}
              {can('CandidatePromotion', 'Read') && (
                <button
                  type="button"
                  onClick={() => safeNavigate('CandidatePromotion')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-2xs transition-colors hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap"
                >
                  <Award className="h-3.5 w-3.5 text-emerald-600" />
                  {dict.nav.CandidatePromotion}
                </button>
              )}
              {can('Audit', 'Read') && (
                <button
                  type="button"
                  onClick={() => safeNavigate('Audit')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-2xs transition-colors hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap"
                >
                  <ScrollText className="h-3.5 w-3.5 text-emerald-600" />
                  {dict.nav.Audit}
                </button>
              )}
            </div>
          </div>

          {/* Right Summary Card */}
          <div className="flex items-center gap-4 self-start lg:self-center">
            <div className="rounded-xl border border-emerald-200/80 bg-white/90 px-4 py-3 shadow-2xs">
              <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                <span>{lang === 'am' ? 'ንቁ የአፈጻጸም ዑደት' : 'Active Performance Cycle'}</span>
                <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">
                  <TrendingUp className="h-3 w-3" />
                  100%
                </span>
              </div>
              <div className="mt-1 font-mono-tabular text-xl font-bold text-emerald-700">
                {filters.periodId === 'PER-2018-EC' ? 'FY 2018 EC' : 'FY 2019 EC'}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {totalBranchesCount} Branch Scope · {totalEmployeesKpi.toLocaleString()} Staff
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Intelligent Ethiopian Policy & Legal Framework Search (Section 12) */}
      <PolicySearchPanel />

      {/* Personal Performance Snapshot for Employee & Operational Personas */}
      {dashboard?.personalSummary && (
        <section className="rounded-xl border border-slate-200/90 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <UserCheck className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {dict.execDashboard.personalTitle} — {dashboard.personalSummary.fullNameEn}
                </h3>
                <p className="text-xs text-slate-500">
                  {dashboard.personalSummary.employeeCode} · {dashboard.personalSummary.jobTitleEn} (
                  {dashboard.personalSummary.jobGrade})
                </p>
              </div>
            </div>

            {dashboard.personalSummary.hasPip && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                PIP Acknowledgment Required
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] text-slate-500">Appraisal Score</div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-emerald-700">
                {dashboard.personalSummary.appraisalScore.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] text-slate-500">Tasks Completed</div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-slate-900">
                {dashboard.personalSummary.tasksCompleted} / {dashboard.personalSummary.tasksAssigned}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] text-slate-500">Active BSC Objectives</div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-blue-700">
                {dashboard.personalSummary.activeObjectives.length}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] text-slate-500">Acting Delegations</div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-violet-700">
                {dashboard.personalSummary.activeDelegationsCount}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Interactive Filter Panel */}
      <DashboardFilterPanel
        filters={filters}
        options={dashboard?.filterOptions}
        onChange={(next) => {
          setDrillTrail([]);
          setFilters(next);
        }}
        onReset={() => {
          setDrillTrail([]);
          setFilters(INITIAL_FILTERS);
        }}
      />

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* 8 Executive Summary KPI Cards */}
      {dashboard && (
        <ExecutiveSummaryCards kpis={dashboard.kpis} onNavigate={safeNavigate} />
      )}

      {/* Recharts Interactive Visualizations Grid (Section 13) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ActiveDelegationsChart
          data={dashboard?.delegationsTimeline || []}
          loading={loading}
          onNavigate={safeNavigate}
        />

        <PendingApprovalsChart
          data={dashboard?.pendingApprovalsByLevel || []}
          loading={loading}
          onNavigate={safeNavigate}
        />

        <HierarchyHeadcountChart
          data={dashboard?.hierarchyHeadcount || []}
          trail={drillTrail}
          loading={loading}
          onDrillDown={(unitId, label) =>
            setDrillTrail((prev) => [...prev, { id: unitId, label }])
          }
          onDrillUp={() => setDrillTrail((prev) => prev.slice(0, -1))}
          onResetRoot={() => setDrillTrail([])}
        />

        <ApprovalWorkflowTrend
          data={dashboard?.approvalWorkflowTrend || []}
          loading={loading}
          onNavigate={safeNavigate}
        />
      </div>

      {/* Full-width Branch Performance Comparison Chart */}
      <BranchPerformanceChart
        data={dashboard?.branchComparison || []}
        loading={loading}
        onNavigate={safeNavigate}
      />
    </div>
  );
};
