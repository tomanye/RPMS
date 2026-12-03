import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, BarChart3, Users, UsersRound } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { TeamWorkloadMember } from '../../types/admin';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { StatusMarker } from '../common/StatusMarker';

interface TeamSummaryPayload {
  members: TeamWorkloadMember[];
  summary: {
    teamSize: number;
    avgAppraisalScore: number;
    avgWorkloadPercent: number;
    overloadedCount: number;
  };
}

export const TeamWorkloadModule: React.FC = () => {
  const { lang, pushToast, activePersonaId } = useAdmin();
  const [data, setData] = useState<TeamSummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<TeamSummaryPayload>('/api/workspace/team-summary');
      setData(res);
    } catch (err) {
      pushToast({ title: 'Team Workload Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData, activePersonaId]);

  const members = data?.members ?? [];

  const columns: GridColumn<TeamWorkloadMember>[] = [
    {
      key: 'employeeCode',
      header: 'Team Member',
      render: (m) => (
        <div>
          <div className="font-mono-tabular text-[11px] font-semibold text-emerald-700">{m.employeeCode}</div>
          <div className="font-medium text-slate-900">{lang === 'am' ? m.fullNameAm : m.fullNameEn}</div>
          <div className="text-[11px] text-slate-500">
            {m.jobTitleEn} · {m.orgUnitNameEn}
          </div>
        </div>
      ),
    },
    {
      key: 'activeObjectivesCount',
      header: 'Objectives',
      align: 'right',
      render: (m) => <span className="font-mono-tabular">{m.activeObjectivesCount}</span>,
    },
    {
      key: 'tasksCompleted',
      header: 'Tasks Completed',
      align: 'right',
      render: (m) => (
        <span className="font-mono-tabular">
          {m.tasksCompleted} / {m.tasksAssigned}
        </span>
      ),
    },
    {
      key: 'latestAppraisalScore',
      header: 'Appraisal Score',
      align: 'right',
      render: (m) => <span className="font-mono-tabular font-semibold text-slate-900">{m.latestAppraisalScore.toFixed(1)}%</span>,
    },
    {
      key: 'workloadUtilizationPercent',
      header: 'Workload Utilization',
      align: 'right',
      render: (m) => (
        <div className="flex items-center justify-end gap-2">
          <div className="h-1.5 w-20 overflow-hidden rounded bg-slate-100">
            <div
              className={`h-full ${m.workloadUtilizationPercent >= 98 ? 'bg-red-600' : 'bg-emerald-600'}`}
              style={{ width: `${Math.min(100, m.workloadUtilizationPercent)}%` }}
            />
          </div>
          <span className="font-mono-tabular text-xs font-semibold">{m.workloadUtilizationPercent}%</span>
        </div>
      ),
    },
    {
      key: 'capacityStatus',
      header: 'Capacity',
      render: (m) => {
        const cap =
          m.workloadUtilizationPercent >= 98
            ? 'Overloaded'
            : m.workloadUtilizationPercent >= 80
            ? 'Optimal'
            : 'Balanced';
        return (
          <StatusMarker
            tone={cap === 'Overloaded' ? 'danger' : cap === 'Optimal' ? 'success' : 'info'}
            label={cap}
          />
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          {lang === 'am' ? 'የቡድን የሥራ ጫና እና አቅም ሚዛን' : 'Team Workload & Capacity Balance'}
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Real-time distribution of objectives, assigned deliverables, and open action items across your authorized reporting hierarchy.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Scoped Team Headcount</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900">
            {data?.summary.teamSize ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-center justify-between text-xs text-emerald-800">
            <span>Avg Team Score</span>
            <UsersRound className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700">
            {(data?.summary.avgAppraisalScore ?? 0).toFixed(1)}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Avg Capacity Load</span>
            <BarChart3 className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900">
            {(data?.summary.avgWorkloadPercent ?? 0).toFixed(1)}%
          </div>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
          <div className="flex items-center justify-between text-xs text-red-700">
            <span>Overloaded Staff</span>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-red-700">
            {data?.summary.overloadedCount ?? 0}
          </div>
        </div>
      </div>

      {/* Workload Bar Chart */}
      {members.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-slate-900">Workload Utilization vs. Appraisal Score</h2>
          <p className="text-xs text-slate-500">Top reporting unit staff capacity comparison</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={members.slice(0, 12)} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="employeeCode" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="%" />
                <Tooltip />
                <Bar dataKey="workloadUtilizationPercent" name="Workload %" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="latestAppraisalScore" name="Score %" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <EnterpriseDataGrid
        columns={columns}
        rows={members}
        rowKey={(m) => m.employeeId}
        loading={loading}
        page={page}
        pageSize={15}
        totalCount={members.length}
        onPageChange={setPage}
      />
    </div>
  );
};
