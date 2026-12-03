import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CheckSquare, FolderKanban, Plus } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { ActionItemRecord, DeliverableItem, ScorecardObjective } from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

export const WorkspaceExecutionModule: React.FC<{
  mode: 'deliverables' | 'actionItems';
}> = ({ mode }) => {
  const { lang, pushToast, activePersonaId } = useAdmin();
  const [deliverables, setDeliverables] = useState<DeliverableItem[]>([]);
  const [actionItems, setActionItems] = useState<ActionItemRecord[]>([]);
  const [objectives, setObjectives] = useState<ScorecardObjective[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);

  const [delivForm, setDelivForm] = useState({
    titleEn: '',
    objectiveId: '',
    dueDateGc: '2026-12-28',
    progressPercent: 25,
    evidenceRef: '',
  });

  const [actionForm, setActionForm] = useState({
    titleEn: '',
    sourceRefCode: 'KPI-FIN-01',
    priority: 'High' as ActionItemRecord['priority'],
    dueDateGc: '2026-12-24',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'deliverables') {
        const res = await apiRequest<{ items: DeliverableItem[]; objectives: ScorecardObjective[] }>(
          '/api/workspace/deliverables?scope=personal'
        );
        setDeliverables(res.items || []);
        setObjectives(res.objectives || []);
        if (res.objectives?.length > 0 && !delivForm.objectiveId) {
          setDelivForm((f) => ({ ...f, objectiveId: res.objectives[0].id }));
        }
      } else {
        const res = await apiRequest<{ items: ActionItemRecord[] }>('/api/workspace/action-items?scope=personal');
        setActionItems(res.items || []);
      }
    } catch (err) {
      pushToast({ title: 'Execution Load Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [mode, pushToast, delivForm.objectiveId]);

  useEffect(() => {
    void loadData();
  }, [loadData, activePersonaId]);

  const handleCreate = async () => {
    try {
      if (mode === 'deliverables') {
        if (!delivForm.titleEn.trim()) return;
        await apiRequest('/api/workspace/deliverables', {
          method: 'POST',
          body: JSON.stringify(delivForm),
        });
        setDelivForm((f) => ({ ...f, titleEn: '', evidenceRef: '' }));
      } else {
        if (!actionForm.titleEn.trim()) return;
        await apiRequest('/api/workspace/action-items', {
          method: 'POST',
          body: JSON.stringify(actionForm),
        });
        setActionForm((f) => ({ ...f, titleEn: '' }));
      }
      setModalOpen(false);
      await loadData();
      pushToast({ title: 'Saved', message: 'Execution item recorded.', kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Save Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const advanceDeliverable = async (item: DeliverableItem) => {
    const nextProgress = item.progressPercent >= 100 ? 100 : Math.min(100, item.progressPercent + 25);
    const nextStatus = nextProgress >= 100 ? 'Submitted' : 'InProgress';
    try {
      await apiRequest(`/api/workspace/deliverables/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ progressPercent: nextProgress, status: nextStatus }),
      });
      await loadData();
      pushToast({ title: 'Deliverable Updated', message: `${item.id} progress: ${nextProgress}%`, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Update Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const toggleActionItem = async (item: ActionItemRecord) => {
    const nextStatus = item.status === 'Completed' ? 'InProgress' : 'Completed';
    try {
      await apiRequest(`/api/workspace/action-items/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadData();
      pushToast({ title: 'Action Item Updated', message: `${item.id} marked ${nextStatus}.`, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Update Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const delivColumns: GridColumn<DeliverableItem>[] = [
    {
      key: 'id',
      header: 'Deliverable',
      render: (d) => (
        <div>
          <div className="font-mono-tabular text-[11px] font-semibold text-emerald-700">
            {d.id} · {d.objectiveCode}
          </div>
          <div className="font-medium text-slate-900">{lang === 'am' ? d.titleAm : d.titleEn}</div>
          <div className="text-[11px] text-slate-500">
            {d.ownerNameEn} · {d.orgUnitNameEn}
          </div>
        </div>
      ),
    },
    {
      key: 'dueDateGc',
      header: 'Due Date',
      render: (d) => <DualDateText gcDate={d.dueDateGc} />,
    },
    {
      key: 'progressPercent',
      header: 'Progress',
      align: 'right',
      render: (d) => (
        <div className="flex items-center justify-end gap-2">
          <div className="h-1.5 w-20 overflow-hidden rounded bg-slate-100">
            <div className="h-full bg-emerald-600" style={{ width: `${d.progressPercent}%` }} />
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-slate-800">{d.progressPercent}%</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => (
        <StatusMarker
          tone={
            d.status === 'Approved'
              ? 'success'
              : d.status === 'Overdue'
              ? 'danger'
              : d.status === 'Submitted'
              ? 'info'
              : 'warning'
          }
          label={d.status}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Update',
      render: (d) =>
        d.status !== 'Approved' ? (
          <button
            type="button"
            onClick={() => advanceDeliverable(d)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300"
          >
            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
            {d.progressPercent >= 100 ? 'Mark Submitted' : '+25% Progress'}
          </button>
        ) : (
          <span className="text-[11px] text-slate-400">Verified</span>
        ),
    },
  ];

  const actionColumns: GridColumn<ActionItemRecord>[] = [
    {
      key: 'id',
      header: 'Action Item',
      render: (a) => (
        <div>
          <div className="font-mono-tabular text-[11px] font-semibold text-slate-500">
            {a.id} · {a.sourceType} ({a.sourceRefCode})
          </div>
          <div className="font-medium text-slate-900">{a.titleEn}</div>
          <div className="text-[11px] text-slate-500">{a.ownerNameEn}</div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (a) => (
        <StatusMarker
          tone={a.priority === 'High' ? 'danger' : a.priority === 'Medium' ? 'warning' : 'neutral'}
          label={a.priority}
        />
      ),
    },
    {
      key: 'dueDateGc',
      header: 'Due Date',
      render: (a) => <DualDateText gcDate={a.dueDateGc} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => (
        <StatusMarker
          tone={a.status === 'Completed' ? 'success' : a.status === 'Overdue' ? 'danger' : 'warning'}
          label={a.status}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      render: (a) => (
        <button
          type="button"
          onClick={() => toggleActionItem(a)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300"
        >
          <CheckSquare className="h-3 w-3 text-emerald-600" />
          {a.status === 'Completed' ? 'Reopen' : 'Complete'}
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {mode === 'deliverables'
              ? lang === 'am'
                ? 'የእኔ ውጤታማ ተግባራት'
                : 'My Deliverables & Milestones'
              : lang === 'am'
              ? 'የእኔ የድርጊት ዝርዝሮች'
              : 'My Action Items & SLA Follow-Ups'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {mode === 'deliverables'
              ? 'Track assigned scorecard deliverables, completion percentage, due dates, and submitted verification evidence.'
              : 'Manage prioritized follow-up tasks from BSC reviews, PIP commitments, and operational KPI corrective actions.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{mode === 'deliverables' ? 'Log Deliverable' : 'New Action Item'}</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {mode === 'deliverables' ? (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Assigned Deliverables</span>
                <FolderKanban className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-1 font-mono-tabular text-xl font-bold text-slate-900">{deliverables.length}</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="text-xs text-amber-800">In Progress / Submitted</div>
              <div className="mt-1 font-mono-tabular text-xl font-bold text-amber-800">
                {deliverables.filter((d) => d.status === 'InProgress' || d.status === 'Submitted').length}
              </div>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
              <div className="text-xs text-red-700">Overdue Alerts</div>
              <div className="mt-1 font-mono-tabular text-xl font-bold text-red-700">
                {deliverables.filter((d) => d.status === 'Overdue').length}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Open Action Items</div>
              <div className="mt-1 font-mono-tabular text-xl font-bold text-slate-900">
                {actionItems.filter((a) => a.status !== 'Completed').length}
              </div>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
              <div className="text-xs text-red-700">Overdue</div>
              <div className="mt-1 font-mono-tabular text-xl font-bold text-red-700">
                {actionItems.filter((a) => a.status === 'Overdue').length}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="text-xs text-emerald-700">Completed</div>
              <div className="mt-1 font-mono-tabular text-xl font-bold text-emerald-700">
                {actionItems.filter((a) => a.status === 'Completed').length}
              </div>
            </div>
          </>
        )}
      </div>

      {mode === 'deliverables' ? (
        <EnterpriseDataGrid
          columns={delivColumns}
          rows={deliverables}
          rowKey={(d) => d.id}
          loading={loading}
          page={page}
          pageSize={15}
          totalCount={deliverables.length}
          onPageChange={setPage}
        />
      ) : (
        <EnterpriseDataGrid
          columns={actionColumns}
          rows={actionItems}
          rowKey={(a) => a.id}
          loading={loading}
          page={page}
          pageSize={15}
          totalCount={actionItems.length}
          onPageChange={setPage}
        />
      )}

      {modalOpen && (
        <EnterprisePopup
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={mode === 'deliverables' ? 'Register Assigned Deliverable' : 'Add Workspace Action Item'}
          footer={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreate}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Save Record
              </button>
            </div>
          }
        >
          {mode === 'deliverables' ? (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-700">
                Deliverable Title
                <input
                  type="text"
                  value={delivForm.titleEn}
                  onChange={(e) => setDelivForm((f) => ({ ...f, titleEn: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  placeholder="e.g., Q2 Cold-Chain SLA Audit Sign-off"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Linked Objective
                <select
                  value={delivForm.objectiveId}
                  onChange={(e) => setDelivForm((f) => ({ ...f, objectiveId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                >
                  {objectives.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.code} — {o.titleEn}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-slate-700">
                  Due Date (GC)
                  <input
                    type="date"
                    value={delivForm.dueDateGc}
                    onChange={(e) => setDelivForm((f) => ({ ...f, dueDateGc: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Initial Progress (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={delivForm.progressPercent}
                    onChange={(e) => setDelivForm((f) => ({ ...f, progressPercent: Number(e.target.value) }))}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-700">
                Action Title
                <input
                  type="text"
                  value={actionForm.titleEn}
                  onChange={(e) => setActionForm((f) => ({ ...f, titleEn: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  placeholder="e.g., Reconcile Regional Telemetry Discrepancy"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-slate-700">
                  Priority
                  <select
                    value={actionForm.priority}
                    onChange={(e) => setActionForm((f) => ({ ...f, priority: e.target.value as ActionItemRecord['priority'] }))}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Due Date (GC)
                  <input
                    type="date"
                    value={actionForm.dueDateGc}
                    onChange={(e) => setActionForm((f) => ({ ...f, dueDateGc: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </label>
              </div>
            </div>
          )}
        </EnterprisePopup>
      )}
    </div>
  );
};
