import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, ClipboardCheck, Plus, RotateCcw } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { Employee, EmployeeAppraisal, ReportingPeriod } from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface AppraisalsPayload {
  items: EmployeeAppraisal[];
  employees: Employee[];
  periods: ReportingPeriod[];
}

export const AppraisalsModule: React.FC = () => {
  const { lang, pushToast } = useAdmin();
  const [data, setData] = useState<AppraisalsPayload | null>(null);
  const [bandFilter, setBandFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    employeeId: '',
    kpiScorePercent: 88,
    competencyScorePercent: 85,
    supervisorRemarks: '',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<AppraisalsPayload>('/api/performance/appraisals');
      setData(res);
      if (!form.employeeId && res.employees.length > 0) {
        setForm((f) => ({ ...f, employeeId: res.employees[0].id }));
      }
    } catch (err) {
      pushToast({ title: 'Appraisals Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast, form.employeeId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const items = data?.items ?? [];
    return items.filter((a) => {
      if (bandFilter && a.ratingBand !== bandFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${a.employeeCode} ${a.employeeNameEn} ${a.employeeNameAm} ${a.orgUnitNameEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, bandFilter, search]);

  const stats = useMemo(() => {
    const items = data?.items ?? [];
    const total = Math.max(1, items.length);
    const top = items.filter((a) => a.ratingBand === 'Top20').length;
    const core = items.filter((a) => a.ratingBand === 'Core70').length;
    const bottom = items.filter((a) => a.ratingBand === 'Bottom10').length;
    const avg = items.length > 0
      ? Number((items.reduce((s, a) => s + a.finalScorePercent, 0) / items.length).toFixed(1))
      : 0;
    return {
      total: items.length,
      avg,
      topPct: Math.round((top / total) * 100),
      corePct: Math.round((core / total) * 100),
      bottomPct: Math.round((bottom / total) * 100),
      pendingSecondLine: items.filter((a) => a.status === 'Evaluated').length,
    };
  }, [data]);

  const previewFinalScore = useMemo(() => {
    const kpi = Math.min(100, Math.max(0, Number(form.kpiScorePercent || 0)));
    const comp = Math.min(100, Math.max(0, Number(form.competencyScorePercent || 0)));
    const finalScore = Number((kpi * 0.7 + comp * 0.3).toFixed(1));
    const band = finalScore >= 90 ? 'Top20' : finalScore >= 75 ? 'Core70' : 'Bottom10';
    return { finalScore, band };
  }, [form.kpiScorePercent, form.competencyScorePercent]);

  const handleEvaluate = async () => {
    if (!form.employeeId) {
      setError('Select an employee to evaluate.');
      return;
    }
    if (!form.supervisorRemarks.trim()) {
      setError('Supervisor evaluation remarks are required.');
      return;
    }
    try {
      const created = await apiRequest<EmployeeAppraisal>('/api/performance/appraisals/evaluate', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setEvalModalOpen(false);
      setError('');
      setForm((f) => ({ ...f, supervisorRemarks: '' }));
      await loadData();
      pushToast({
        title: 'Appraisal Recorded',
        message: `${created.employeeNameEn} scored ${created.finalScorePercent}% (${created.ratingBand}).`,
        kind: 'success',
      });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSecondLine = async (id: string) => {
    try {
      await apiRequest(`/api/performance/appraisals/${id}/second-line`, { method: 'POST' });
      await loadData();
      pushToast({ title: 'Second-Line Approved', message: 'Appraisal countersigned and locked.', kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Approval Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleRevert = async (id: string) => {
    try {
      await apiRequest(`/api/performance/appraisals/${id}/revert`, { method: 'POST' });
      await loadData();
      pushToast({ title: 'Reverted by HR', message: 'Returned to supervisor for recalibration.', kind: 'info' });
    } catch (err) {
      pushToast({ title: 'Revert Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  const columns: GridColumn<EmployeeAppraisal>[] = [
    {
      key: 'employeeCode',
      header: lang === 'am' ? 'መለያ' : 'Employee',
      render: (r) => (
        <div>
          <div className="font-mono-tabular font-semibold text-slate-900">{r.employeeCode}</div>
          <div className="text-xs text-slate-700">{lang === 'am' ? r.employeeNameAm : r.employeeNameEn}</div>
        </div>
      ),
      exportValue: (r) => `${r.employeeCode} - ${r.employeeNameEn}`,
    },
    {
      key: 'orgUnitNameEn',
      header: lang === 'am' ? 'የስራ ክፍል' : 'Org Unit',
      render: (r) => <span className="text-xs text-slate-600">{r.orgUnitNameEn}</span>,
      exportValue: (r) => r.orgUnitNameEn,
    },
    {
      key: 'kpiScorePercent',
      header: 'KPI (70%)',
      align: 'right',
      render: (r) => <span className="font-mono-tabular text-slate-700">{r.kpiScorePercent.toFixed(1)}%</span>,
      exportValue: (r) => r.kpiScorePercent,
    },
    {
      key: 'competencyScorePercent',
      header: lang === 'am' ? 'ብቃት (30%)' : 'Competency (30%)',
      align: 'right',
      render: (r) => <span className="font-mono-tabular text-slate-700">{r.competencyScorePercent.toFixed(1)}%</span>,
      exportValue: (r) => r.competencyScorePercent,
    },
    {
      key: 'finalScorePercent',
      header: lang === 'am' ? 'አጠቃላይ ውጤት' : 'Composite Score',
      align: 'right',
      render: (r) => (
        <span className="font-mono-tabular font-bold text-slate-900">{r.finalScorePercent.toFixed(1)}%</span>
      ),
      exportValue: (r) => r.finalScorePercent,
    },
    {
      key: 'ratingBand',
      header: '20-70-10 Band',
      render: (r) => (
        <StatusMarker
          tone={r.ratingBand === 'Top20' ? 'success' : r.ratingBand === 'Core70' ? 'info' : 'danger'}
          label={r.ratingBand === 'Top20' ? 'Top 20%' : r.ratingBand === 'Core70' ? 'Core 70%' : 'Bottom 10%'}
        />
      ),
      exportValue: (r) => r.ratingBand,
    },
    {
      key: 'status',
      header: lang === 'am' ? 'ሁኔታ' : 'Sign-Off Status',
      render: (r) => (
        <div>
          <StatusMarker
            tone={
              r.status === 'SecondLineApproved'
                ? 'success'
                : r.status === 'RevertedByHr'
                ? 'danger'
                : 'warning'
            }
            label={r.status}
          />
          <div className="mt-0.5 text-[11px] text-slate-400">
            <DualDateText gcDate={r.evaluatedAtGc} />
          </div>
        </div>
      ),
      exportValue: (r) => r.status,
    },
    {
      key: 'actions',
      header: lang === 'am' ? 'ተግባር' : 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {r.status !== 'SecondLineApproved' && (
            <PermissionGuard module="Appraisals" action="Approve">
              <button
                type="button"
                onClick={() => void handleSecondLine(r.id)}
                className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
              >
                <CheckCircle2 className="h-3 w-3" />
                <span>2nd-Line</span>
              </button>
            </PermissionGuard>
          )}
          {r.status !== 'RevertedByHr' && (
            <PermissionGuard module="Appraisals" action="Reject">
              <button
                type="button"
                onClick={() => void handleRevert(r.id)}
                className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>HR Revert</span>
              </button>
            </PermissionGuard>
          )}
        </div>
      ),
    },
  ];

  const pageSize = 15;
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {lang === 'am' ? 'የሠራተኛ አፈጻጸም ምዘና (Appraisals)' : 'Employee Performance Appraisals'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'am'
              ? 'KPI (70%) እና የብቃት (30%) ነጥቦችን በ20-70-10 መደብ እና በሁለተኛ ደረጃ ማጽደቂያ ይመዝኑ።'
              : 'Evaluate 70% KPI + 30% Competency scores, track 20-70-10 forced calibration bands, and complete second-line sign-off.'}
          </p>
        </div>

        <PermissionGuard module="Appraisals" action="Create">
          <button
            type="button"
            onClick={() => {
              setError('');
              setEvalModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{lang === 'am' ? 'አዲስ ምዘና መዝግብ' : 'Evaluate Employee'}</span>
          </button>
        </PermissionGuard>
      </div>

      {/* Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Completed Appraisals</span>
            <ClipboardCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-bold text-slate-900">{stats.total}</div>
          <div className="mt-1 text-[11px] text-slate-500">
            Mean Composite: <strong className="font-mono-tabular text-slate-800">{stats.avg}%</strong>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Top 20% Distribution</span>
            <Award className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-bold text-emerald-700">{stats.topPct}%</div>
          <div className="mt-1 text-[11px] text-slate-500">Target Calibration Cap: 20%</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Core 70% / Bottom 10%</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-bold text-slate-900">
            {stats.corePct}% / {stats.bottomPct}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Benchmark Band Allocation</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Awaiting 2nd-Line Sign-Off</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-bold text-amber-700">{stats.pendingSecondLine}</div>
          <div className="mt-1 text-[11px] text-slate-500">Requires Directorate/HR Review</div>
        </div>
      </div>

      {/* Appraisals Grid */}
      <EnterpriseDataGrid
        rows={pagedRows}
        columns={columns}
        rowKey={(r) => r.id}
        totalCount={filtered.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        exportFilename="employee_appraisals"
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search employee or org unit..."
              className="w-56 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
            />
            <select
              value={bandFilter}
              onChange={(e) => {
                setBandFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">All Rating Bands</option>
              <option value="Top20">Top 20%</option>
              <option value="Core70">Core 70%</option>
              <option value="Bottom10">Bottom 10%</option>
            </select>
          </div>
        }
      />

      {/* Evaluate Modal */}
      <EnterprisePopup
        open={evalModalOpen}
        onClose={() => setEvalModalOpen(false)}
        title="Record Period Employee Appraisal"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEvalModalOpen(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleEvaluate}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Submit Appraisal
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div>
            <label className="block font-medium text-slate-700">Employee *</label>
            <select
              value={form.employeeId}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            >
              {(data?.employees ?? []).map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeCode} — {emp.fullNameEn} ({emp.orgUnitNameEn})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">KPI Achievement Score (70% wt)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.kpiScorePercent}
                onChange={(e) => setForm({ ...form, kpiScorePercent: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Behavioral Competency (30% wt)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.competencyScorePercent}
                onChange={(e) => setForm({ ...form, competencyScorePercent: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <span className="text-slate-600">Calculated Weighted Score:</span>
            <div className="flex items-center gap-2">
              <strong className="font-mono-tabular text-sm text-slate-900">
                {previewFinalScore.finalScore.toFixed(1)}%
              </strong>
              <StatusMarker
                tone={
                  previewFinalScore.band === 'Top20'
                    ? 'success'
                    : previewFinalScore.band === 'Core70'
                    ? 'info'
                    : 'danger'
                }
                label={previewFinalScore.band}
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700">Supervisor Appraisal Narrative *</label>
            <textarea
              rows={3}
              value={form.supervisorRemarks}
              onChange={(e) => setForm({ ...form, supervisorRemarks: e.target.value })}
              placeholder="Summarize KPI evidence, strengths, and development priorities..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
