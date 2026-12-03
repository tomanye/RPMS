import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Plus, ShieldAlert } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { Employee, PipPlan } from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface PipPayload {
  items: PipPlan[];
  employees: Employee[];
}

function getRemainingSlaLabel(deadlineGc: string): { label: string; urgent: boolean; expired: boolean } {
  const ms = new Date(deadlineGc).getTime() - Date.now();
  if (ms <= 0) return { label: 'SLA Elapsed — Escalation Ready', urgent: true, expired: true };
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return {
    label: days > 0 ? `${days}d ${remHours}h remaining` : `${hours}h remaining`,
    urgent: days < 2,
    expired: false,
  };
}

export const PipModule: React.FC = () => {
  const { lang, pushToast } = useAdmin();
  const [data, setData] = useState<PipPayload | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [, setTick] = useState(0);

  const [form, setForm] = useState({
    employeeId: '',
    deficiencySummary: '',
    coachingObjective: '',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<PipPayload>('/api/performance/pip');
      setData(res);
      if (!form.employeeId && res.employees.length > 0) {
        setForm((f) => ({ ...f, employeeId: res.employees[0].id }));
      }
    } catch (err) {
      pushToast({ title: 'PIP Governance Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast, form.employeeId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60000);
    return () => window.clearInterval(id);
  }, []);

  const filtered = useMemo(
    () => (data?.items ?? []).filter((p) => !statusFilter || p.status === statusFilter),
    [data, statusFilter]
  );

  const counts = useMemo(() => {
    const items = data?.items ?? [];
    return {
      total: items.length,
      pending: items.filter((p) => p.status === 'PendingAcknowledgement').length,
      acknowledged: items.filter((p) => p.status === 'Acknowledged').length,
      escalated: items.filter((p) => p.status === 'Escalated').length,
    };
  }, [data]);

  const handleInitiatePip = async () => {
    if (!form.employeeId || !form.deficiencySummary.trim() || !form.coachingObjective.trim()) {
      setError('Employee, deficiency summary, and 90-day coaching objective are required.');
      return;
    }
    try {
      const created = await apiRequest<PipPlan>('/api/performance/pip', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setModalOpen(false);
      setError('');
      setForm((f) => ({ ...f, deficiencySummary: '', coachingObjective: '' }));
      await loadData();
      pushToast({
        title: '90-Day PIP Initiated',
        message: `${created.id} assigned with 4-working-day employee acknowledgement SLA.`,
        kind: 'success',
      });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAcknowledge = async (planId: string) => {
    try {
      await apiRequest(`/api/performance/pip/${planId}/acknowledge`, { method: 'POST' });
      await loadData();
      pushToast({ title: 'PIP Acknowledged', message: 'Employee sign-off recorded within SLA.', kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Acknowledgement Error', message: (err as Error).message, kind: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {lang === 'am' ? 'የአፈጻጸም ማሻሻያ ዕቅድ (PIP)' : 'Performance Improvement Plans (PIP)'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'am'
              ? '90-ቀን የአፈጻጸም ማሻሻያ ዕቅዶችን እና የ4 የስራ ቀናት የሰራተኛ ፊርማ ገደብ (SLA) ይከታተሉ።'
              : 'Govern 90-day structured coaching plans for bottom-tier ratings with live 4-working-day employee acknowledgement SLA timers.'}
          </p>
        </div>

        <PermissionGuard module="Pip" action="Create">
          <button
            type="button"
            onClick={() => {
              setError('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{lang === 'am' ? 'አዲስ PIP ጀምር' : 'Initiate 90-Day PIP'}</span>
          </button>
        </PermissionGuard>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Active & Historical PIPs</div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900">{counts.total}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pending 4-Day SLA Sign-Off</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-amber-700">{counts.pending}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Acknowledged & In Coaching</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700">{counts.acknowledged}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Escalated Cases</span>
            <ShieldAlert className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-1 font-mono-tabular text-2xl font-bold text-red-700">{counts.escalated}</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <span className="text-xs font-medium text-slate-600">Status Filter:</span>
        {['', 'PendingAcknowledgement', 'Acknowledged', 'Completed', 'Escalated'].map((st) => (
          <button
            key={st || 'ALL'}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              statusFilter === st
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {st || 'All Cases'}
          </button>
        ))}
      </div>

      {/* PIP Cards */}
      <div className="space-y-3">
        {filtered.map((plan) => {
          const sla = getRemainingSlaLabel(plan.slaDeadlineGc);
          return (
            <div key={plan.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular text-xs font-bold text-slate-900">{plan.id}</span>
                    <StatusMarker
                      tone={
                        plan.status === 'Acknowledged' || plan.status === 'Completed'
                          ? 'success'
                          : plan.status === 'Escalated'
                          ? 'danger'
                          : 'warning'
                      }
                      label={plan.status}
                    />
                    <span className="text-xs text-slate-400">· {plan.periodLabel}</span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                    {plan.employeeNameEn} ({plan.employeeCode})
                  </h3>
                  <p className="text-xs text-slate-500">
                    {plan.orgUnitNameEn} · Supervisor: {plan.supervisorNameEn}
                  </p>
                </div>

                <div className="text-right">
                  {plan.status === 'PendingAcknowledgement' ? (
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        sla.urgent ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span className="font-mono-tabular">{sla.label}</span>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500">
                      {plan.acknowledgedAtGc ? (
                        <span>
                          Acknowledged <DualDateText gcDate={plan.acknowledgedAtGc} />
                        </span>
                      ) : (
                        <span>
                          Created <DualDateText gcDate={plan.createdAtGc} />
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Identified Performance Deficiency
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">{plan.deficiencySummary}</p>
                </div>
                <div className="rounded-lg border border-emerald-100 bg-emerald-50/40 p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                    90-Day Coaching Objective & Success Criteria
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">{plan.coachingObjective}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-500">
                  4-Working-Day SLA Deadline: <strong className="text-slate-700"><DualDateText gcDate={plan.slaDeadlineGc} /></strong>
                </span>
                {plan.status === 'PendingAcknowledgement' && (
                  <PermissionGuard module="Pip" action="Update">
                    <button
                      type="button"
                      onClick={() => void handleAcknowledge(plan.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Record Employee Acknowledgement</span>
                    </button>
                  </PermissionGuard>
                )}
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-xs text-slate-500">
            No Performance Improvement Plans match the selected filter.
          </div>
        )}
      </div>

      {/* Initiate PIP Modal */}
      <EnterprisePopup
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Initiate 90-Day Performance Improvement Plan"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleInitiatePip}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Launch PIP (4-Day SLA)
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
          <div>
            <label className="block font-medium text-slate-700">Deficiency Summary *</label>
            <textarea
              rows={2}
              value={form.deficiencySummary}
              onChange={(e) => setForm({ ...form, deficiencySummary: e.target.value })}
              placeholder="Document missed KPI thresholds or recurring delivery bottlenecks..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700">90-Day Coaching Objective & Milestones *</label>
            <textarea
              rows={3}
              value={form.coachingObjective}
              onChange={(e) => setForm({ ...form, coachingObjective: e.target.value })}
              placeholder="Define measurable 30/60/90-day remediation targets..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
