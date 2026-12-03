import React, { useCallback, useEffect, useState } from 'react';
import { Check, History, Search, ShieldCheck, XCircle } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  EligibilityRecord,
  EligibilityStatus,
  OrgUnit,
  PagedResponse,
  ReportingPeriod,
} from '../../types/admin';
import { DualDateInput, DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

const EXCLUSION_REASONS = [
  'Probation Period (< 90 Days)',
  'Extended Study / Medical Leave',
  'External Secondment Assignment',
  'Maternity / Paternity Leave > 3 Months',
  'Disciplinary Suspension',
];

export const EligibilityModule: React.FC = () => {
  const { dict, lang, can, pushToast } = useAdmin();

  const [periods, setPeriods] = useState<ReportingPeriod[]>([]);
  const [branches, setBranches] = useState<OrgUnit[]>([]);
  const [directorates, setDirectorates] = useState<OrgUnit[]>([]);

  const [periodId, setPeriodId] = useState('PER-2019-EC');
  const [branchId, setBranchId] = useState('');
  const [directorateId, setDirectorateId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [rows, setRows] = useState<EligibilityRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(false);

  const [selectedEmpIds, setSelectedEmpIds] = useState<Set<string>>(new Set());

  // Override / Bulk Update Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [targetEmployeeIds, setTargetEmployeeIds] = useState<string[]>([]);
  const [form, setForm] = useState({
    newStatus: 'Excluded' as EligibilityStatus,
    exclusionReason: EXCLUSION_REASONS[0],
    effectiveDateGc: new Date().toISOString().slice(0, 10),
    submitForApproval: true,
  });

  const [historyRecord, setHistoryRecord] = useState<EligibilityRecord | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<{ periods: ReportingPeriod[] }>('/api/admin/governance'),
      apiRequest<{ units: OrgUnit[] }>('/api/admin/org-units'),
    ])
      .then(([gov, org]) => {
        const unitsList = Array.isArray(org?.units) ? org.units : [];
        setPeriods(Array.isArray(gov?.periods) ? gov.periods : []);
        setBranches(unitsList.filter((u) => u.isBranch));
        setDirectorates(unitsList.filter((u) => u.tier === 4));
      })
      .catch(() => {});
  }, []);

  const loadEligibility = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        periodId,
        page: String(page),
        pageSize: String(pageSize),
      });
      if (branchId) qs.set('branchId', branchId);
      if (directorateId) qs.set('directorateId', directorateId);
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());

      const res = await apiRequest<PagedResponse<EligibilityRecord>>(`/api/admin/eligibility?${qs.toString()}`);
      setRows(Array.isArray(res?.items) ? res.items : []);
      setTotalCount(typeof res?.totalCount === 'number' ? res.totalCount : 0);
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [periodId, branchId, directorateId, statusFilter, search, page, pageSize, pushToast]);

  useEffect(() => {
    loadEligibility();
  }, [loadEligibility]);

  const submitBulkUpdate = async () => {
    try {
      await apiRequest('/api/admin/eligibility/bulk-update', {
        method: 'POST',
        body: JSON.stringify({
          periodId,
          employeeIds: targetEmployeeIds,
          ...form,
        }),
      });
      setModalOpen(false);
      setSelectedEmpIds(new Set());
      await loadEligibility();
      pushToast({
        title: 'Eligibility Updated',
        message: `Updated ${targetEmployeeIds.length} employee(s)`,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const decideOverride = async (rec: EligibilityRecord, approve: boolean) => {
    try {
      await apiRequest(`/api/admin/eligibility/${rec.employeeId}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          periodId: rec.periodId,
          approve,
          remarks: approve ? 'Verified exclusion override' : 'Returned to Eligible status',
        }),
      });
      await loadEligibility();
      pushToast({
        title: approve ? 'Override Approved' : 'Override Rejected',
        message: rec.employeeCode,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const columns: GridColumn<EligibilityRecord>[] = [
    {
      key: 'employeeCode',
      header: dict.org.employeeCode,
      render: (r) => <span className="font-mono-tabular font-semibold text-slate-900">{r.employeeCode}</span>,
      exportValue: (r) => r.employeeCode,
    },
    {
      key: 'fullNameEn',
      header: dict.org.fullName,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{lang === 'am' ? r.fullNameAm : r.fullNameEn}</div>
          <div className="text-[11px] text-slate-500">{r.jobGrade}</div>
        </div>
      ),
      exportValue: (r) => r.fullNameEn,
    },
    {
      key: 'branchNameEn',
      header: dict.org.branch,
      render: (r) => <span className="text-slate-700">{r.branchNameEn}</span>,
      exportValue: (r) => r.branchNameEn,
    },
    {
      key: 'status',
      header: dict.common.status,
      render: (r) =>
        r.status === 'Eligible' ? (
          <StatusMarker label="Eligible" tone="success" icon="check" />
        ) : r.status === 'Excluded' ? (
          <StatusMarker label="Excluded" tone="danger" icon="error" />
        ) : (
          <StatusMarker label="Pending Override" tone="warning" icon="clock" />
        ),
      exportValue: (r) => r.status,
    },
    {
      key: 'exclusionReason',
      header: dict.eligibility.exclusionReason,
      render: (r) => <span className="text-slate-600">{r.exclusionReason || '—'}</span>,
      exportValue: (r) => r.exclusionReason || '',
    },
    {
      key: 'effectiveDateGc',
      header: dict.common.effectiveDate,
      render: (r) => <DualDateText gcDate={r.effectiveDateGc} />,
      exportValue: (r) => r.effectiveDateGc,
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setHistoryRecord(r)}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50"
          >
            <History className="h-3 w-3" />
            History
          </button>
          <PermissionGuard module="BscEligibility" action="Update">
            <button
              type="button"
              onClick={() => {
                setTargetEmployeeIds([r.employeeId]);
                setForm({
                  newStatus: r.status === 'Eligible' ? 'Excluded' : 'Eligible',
                  exclusionReason: r.exclusionReason || EXCLUSION_REASONS[0],
                  effectiveDateGc: r.effectiveDateGc,
                  submitForApproval: true,
                });
                setModalOpen(true);
              }}
              className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Override
            </button>
          </PermissionGuard>
          {r.status === 'PendingOverride' && (
            <PermissionGuard module="BscEligibility" action="Approve">
              <button
                type="button"
                onClick={() => decideOverride(r, true)}
                className="inline-flex items-center gap-0.5 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
              >
                <Check className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => decideOverride(r, false)}
                className="inline-flex items-center gap-0.5 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-800 hover:bg-red-100"
              >
                <XCircle className="h-3 w-3" />
              </button>
            </PermissionGuard>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.eligibility.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{dict.eligibility.subtitle}</p>
        </div>

        <PermissionGuard module="BscEligibility" action="Update">
          <button
            type="button"
            disabled={selectedEmpIds.size === 0}
            onClick={() => {
              setTargetEmployeeIds(Array.from(selectedEmpIds));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {dict.eligibility.bulkUpdate} ({selectedEmpIds.size})
          </button>
        </PermissionGuard>
      </div>

      <EnterpriseDataGrid
        rows={rows}
        columns={columns}
        rowKey={(r) => r.employeeId}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        loading={loading}
        selectable
        selectedKeys={selectedEmpIds}
        onSelectionChange={setSelectedEmpIds}
        canExport={can('BscEligibility', 'Export')}
        canPrint={can('BscEligibility', 'Print')}
        exportFilename="bsc_period_eligibility"
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={periodId}
              onChange={(e) => {
                setPeriodId(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={dict.common.search}
                className="w-44 rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs"
              />
            </div>

            <select
              value={branchId}
              onChange={(e) => {
                setBranchId(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="">{dict.common.allBranches}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.nameEn}
                </option>
              ))}
            </select>

            <select
              value={directorateId}
              onChange={(e) => {
                setDirectorateId(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="">All Directorates</option>
              {directorates.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nameEn}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="Eligible">Eligible</option>
              <option value="Excluded">Excluded</option>
              <option value="PendingOverride">Pending Override</option>
            </select>
          </div>
        }
      />

      {/* Bulk / Individual Eligibility Override Popup */}
      <EnterprisePopup
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={dict.eligibility.overrideModal}
        subtitle={`${targetEmployeeIds.length} ${dict.eligibility.selectedCount}`}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-xs">
              {dict.common.cancel}
            </button>
            <button type="button" onClick={submitBulkUpdate} className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700">
              {dict.common.submit}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Target Eligibility Status</label>
            <select
              value={form.newStatus}
              onChange={(e) => setForm({ ...form, newStatus: e.target.value as EligibilityStatus })}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="Eligible">Eligible</option>
              <option value="Excluded">Excluded</option>
            </select>
          </div>

          {form.newStatus === 'Excluded' && (
            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.eligibility.exclusionReason}</label>
              <select
                value={form.exclusionReason}
                onChange={(e) => setForm({ ...form, exclusionReason: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                {EXCLUSION_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}

          <DualDateInput
            label={dict.common.effectiveDate}
            valueGc={form.effectiveDateGc}
            onChangeGc={(gc) => setForm({ ...form, effectiveDateGc: gc })}
          />

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={form.submitForApproval}
              onChange={(e) => setForm({ ...form, submitForApproval: e.target.checked })}
              className="rounded border-slate-300 text-blue-800"
            />
            Route as Pending Override Approval (dual-control governance)
          </label>
        </div>
      </EnterprisePopup>

      {/* Eligibility History Popup */}
      <EnterprisePopup
        open={Boolean(historyRecord)}
        onClose={() => setHistoryRecord(null)}
        title={`${dict.eligibility.historyTitle} — ${historyRecord?.employeeCode}`}
        size="md"
      >
        {historyRecord?.history.length === 0 ? (
          <p className="py-4 text-xs text-slate-500">No historical overrides recorded in this period.</p>
        ) : (
          <div className="space-y-2">
            {historyRecord?.history.map((h, i) => (
              <div key={i} className="border-b border-slate-100 py-2 text-xs">
                <div className="font-semibold text-slate-900">
                  {h.previousStatus} → {h.newStatus}
                </div>
                <div className="text-slate-600">{h.reason}</div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {h.actor} · <DualDateText gcDate={h.dateGc} includeTime />
                </div>
              </div>
            ))}
          </div>
        )}
      </EnterprisePopup>
    </div>
  );
};
