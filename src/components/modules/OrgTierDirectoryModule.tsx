import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Edit3, MapPin, Network, Plus, Search, Users } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { AdminModuleKey, OrgUnit } from '../../types/admin';
import { DualDateInput, DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

export type OrgDirectoryKind = 'department' | 'team' | 'branch';

interface DirectoryUnitRow extends OrgUnit {
  parentNameEn: string;
  parentNameAm: string;
  avgBscScore: number;
  childTeamsCount: number;
}

interface OrgDirectoryResponse {
  items: DirectoryUnitRow[];
  totalCount: number;
  parentOptions: { id: string; code: string; nameEn: string; nameAm: string; tier: number }[];
  headCandidates: { id: string; employeeCode: string; fullNameEn: string; jobTitleEn: string }[];
  summary: {
    totalUnits: number;
    activeUnits: number;
    totalStaff: number;
    assignedHeads: number;
  };
}

export const OrgTierDirectoryModule: React.FC<{ kind: OrgDirectoryKind }> = ({ kind }) => {
  const { dict, lang, can, pushToast } = useAdmin();

  const moduleKey: AdminModuleKey =
    kind === 'department' ? 'Department' : kind === 'team' ? 'Team' : 'Branch';

  const title =
    kind === 'department'
      ? dict.orgDirectory.departmentTitle
      : kind === 'team'
      ? dict.orgDirectory.teamTitle
      : dict.orgDirectory.branchTitle;
  const subtitle =
    kind === 'department'
      ? dict.orgDirectory.departmentSubtitle
      : kind === 'team'
      ? dict.orgDirectory.teamSubtitle
      : dict.orgDirectory.branchSubtitle;
  const addLabel =
    kind === 'department'
      ? dict.orgDirectory.addDepartment
      : kind === 'team'
      ? dict.orgDirectory.addTeam
      : dict.orgDirectory.addBranch;

  const [items, setItems] = useState<DirectoryUnitRow[]>([]);
  const [parentOptions, setParentOptions] = useState<OrgDirectoryResponse['parentOptions']>([]);
  const [headCandidates, setHeadCandidates] = useState<OrgDirectoryResponse['headCandidates']>([]);
  const [summary, setSummary] = useState({
    totalUnits: 0,
    activeUnits: 0,
    totalStaff: 0,
    assignedHeads: 0,
  });
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [parentFilter, setParentFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DirectoryUnitRow | null>(null);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    code: '',
    nameEn: '',
    nameAm: '',
    parentId: '',
    regionEn: '',
    regionAm: '',
    headEmployeeId: '',
    effectiveDateGc: new Date().toISOString().slice(0, 10),
    active: true,
  });

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (parentFilter) qs.set('parentId', parentFilter);
      const res = await apiRequest<OrgDirectoryResponse>(
        `/api/hrm/org-directory/${kind}?${qs.toString()}`
      );
      setItems(Array.isArray(res?.items) ? res.items : []);
      setParentOptions(Array.isArray(res?.parentOptions) ? res.parentOptions : []);
      setHeadCandidates(Array.isArray(res?.headCandidates) ? res.headCandidates : []);
      if (res?.summary) setSummary(res.summary);
    } catch (err) {
      pushToast({ title: 'Directory Load Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [kind, search, parentFilter, pushToast]);

  useEffect(() => {
    setPage(1);
    setParentFilter('');
    setSearch('');
  }, [kind]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: '',
      nameEn: '',
      nameAm: '',
      parentId: parentOptions[0]?.id ?? '',
      regionEn: '',
      regionAm: '',
      headEmployeeId: '',
      effectiveDateGc: new Date().toISOString().slice(0, 10),
      active: true,
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (row: DirectoryUnitRow) => {
    setEditing(row);
    setForm({
      code: row.code,
      nameEn: row.nameEn,
      nameAm: row.nameAm,
      parentId: row.parentId ?? '',
      regionEn: row.regionEn ?? '',
      regionAm: row.regionAm ?? '',
      headEmployeeId: row.headEmployeeId ?? '',
      effectiveDateGc: row.effectiveDateGc,
      active: row.active,
    });
    setFormError('');
    setModalOpen(true);
  };

  const saveUnit = async () => {
    if (!form.code.trim() || !form.nameEn.trim()) {
      setFormError(dict.common.requiredField);
      return;
    }
    try {
      if (editing) {
        await apiRequest(`/api/hrm/org-directory/${kind}/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiRequest(`/api/hrm/org-directory/${kind}`, {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      await loadDirectory();
      pushToast({
        title: editing ? 'Unit Updated' : 'Unit Created',
        message: `${form.code.toUpperCase()} — ${form.nameEn} saved and audited.`,
        kind: 'success',
      });
    } catch (err) {
      setFormError((err as Error).message);
    }
  };

  const paged = items.slice((page - 1) * 15, page * 15);

  const columns: GridColumn<DirectoryUnitRow>[] = [
    {
      key: 'code',
      header: dict.org.unitCode,
      render: (u) => <span className="font-mono-tabular font-semibold text-emerald-700">{u.code}</span>,
      exportValue: (u) => u.code,
    },
    {
      key: 'nameEn',
      header: dict.org.unitNameEn,
      render: (u) => (
        <div>
          <div className="font-medium text-slate-900">{lang === 'am' ? u.nameAm : u.nameEn}</div>
          <div className="text-[11px] text-slate-500">
            {lang === 'am' ? u.nameEn : u.nameAm}
          </div>
        </div>
      ),
      exportValue: (u) => u.nameEn,
    },
    {
      key: 'parentNameEn',
      header: kind === 'branch' ? 'Region / Parent' : dict.org.parentUnit,
      render: (u) => (
        <div>
          <div className="text-slate-800">{lang === 'am' ? u.parentNameAm : u.parentNameEn}</div>
          {u.regionEn && (
            <div className="text-[11px] text-slate-500">{lang === 'am' ? u.regionAm : u.regionEn}</div>
          )}
        </div>
      ),
      exportValue: (u) => (u.regionEn ? `${u.regionEn} · ${u.parentNameEn}` : u.parentNameEn),
    },
    {
      key: 'headEmployeeName',
      header: dict.org.unitHead,
      render: (u) => (
        <span className="text-xs text-slate-700">
          {u.headEmployeeName || <span className="text-slate-400">Unassigned</span>}
        </span>
      ),
      exportValue: (u) => u.headEmployeeName || 'Unassigned',
    },
    {
      key: 'employeeCount',
      header: dict.org.headcount,
      align: 'right',
      render: (u) => (
        <div className="font-mono-tabular text-xs">
          <span className="font-bold text-slate-900">{u.employeeCount.toLocaleString()}</span>
          {kind !== 'team' && u.childTeamsCount > 0 && (
            <div className="text-[10px] text-slate-500">{u.childTeamsCount} sub-units</div>
          )}
        </div>
      ),
      exportValue: (u) => u.employeeCount,
    },
    {
      key: 'avgBscScore',
      header: 'BSC Score',
      align: 'right',
      render: (u) => (
        <span
          className={`font-mono-tabular text-xs font-bold ${
            u.avgBscScore >= 90 ? 'text-emerald-700' : u.avgBscScore > 0 ? 'text-blue-700' : 'text-slate-400'
          }`}
        >
          {u.avgBscScore > 0 ? `${u.avgBscScore.toFixed(1)}%` : '—'}
        </span>
      ),
      exportValue: (u) => (u.avgBscScore > 0 ? `${u.avgBscScore.toFixed(1)}%` : ''),
    },
    {
      key: 'active',
      header: dict.common.status,
      render: (u) => (
        <StatusMarker
          label={u.active ? dict.common.active : dict.common.inactive}
          tone={u.active ? 'success' : 'neutral'}
          icon={u.active ? 'check' : 'neutral'}
        />
      ),
      exportValue: (u) => (u.active ? 'Active' : 'Inactive'),
    },
    {
      key: 'effectiveDateGc',
      header: dict.common.effectiveDate,
      defaultHidden: true,
      render: (u) => <DualDateText gcDate={u.effectiveDateGc} />,
      exportValue: (u) => u.effectiveDateGc,
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (u) => (
        <PermissionGuard module={moduleKey} action="Update">
          <button
            type="button"
            onClick={() => openEdit(u)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40 whitespace-nowrap"
          >
            <Edit3 className="h-3 w-3" />
            {dict.common.edit}
          </button>
        </PermissionGuard>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        </div>

        <PermissionGuard module={moduleKey} action="Create">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {addLabel}
          </button>
        </PermissionGuard>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Total Units</span>
            {kind === 'branch' ? (
              <MapPin className="h-4 w-4 text-emerald-600" />
            ) : (
              <Network className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-950">{summary.totalUnits}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">{summary.activeUnits} Active</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Workforce Roll-Up</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-700">
            {summary.totalStaff.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Assigned Personnel</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Assigned Heads</span>
            <Building2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-950">{summary.assignedHeads}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">Leadership Coverage</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Hierarchy Tier</span>
            <Network className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-950">
            Tier {kind === 'department' ? 5 : kind === 'team' ? 6 : 7}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">8-Tier Enterprise Model</div>
        </div>
      </div>

      <EnterpriseDataGrid
        rows={paged}
        columns={columns}
        rowKey={(u) => u.id}
        totalCount={items.length}
        page={page}
        pageSize={15}
        onPageChange={setPage}
        onPageSizeChange={() => {}}
        loading={loading}
        canExport={can(moduleKey, 'Export')}
        canPrint={can(moduleKey, 'Print')}
        exportFilename={`${kind}_directory`}
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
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
                className="w-52 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {parentOptions.length > 0 && (
              <select
                aria-label="Filter by Parent Unit"
                value={parentFilter}
                onChange={(e) => {
                  setParentFilter(e.target.value);
                  setPage(1);
                }}
                className="max-w-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Parent Units</option>
                {parentOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {lang === 'am' ? p.nameAm : p.nameEn}
                  </option>
                ))}
              </select>
            )}
          </div>
        }
      />

      <EnterprisePopup
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `${dict.common.edit}: ${editing.code}` : addLabel}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              onClick={saveUnit}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              {dict.common.save}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {formError && (
            <div className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.org.unitCode} *</label>
            <input
              type="text"
              disabled={Boolean(editing)}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder={kind === 'branch' ? 'BR-20' : kind === 'department' ? 'DEP-11' : 'TM-04'}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs uppercase disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.org.parentUnit}</label>
            <select
              value={form.parentId}
              onChange={(e) => setForm({ ...form, parentId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              {parentOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  [T{p.tier}] {p.code} — {lang === 'am' ? p.nameAm : p.nameEn}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.org.unitNameEn} *</label>
            <input
              type="text"
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.org.unitNameAm}</label>
            <input
              type="text"
              value={form.nameAm}
              onChange={(e) => setForm({ ...form, nameAm: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          {kind === 'branch' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700">Region (EN)</label>
                <input
                  type="text"
                  value={form.regionEn}
                  onChange={(e) => setForm({ ...form, regionEn: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Region (AM)</label>
                <input
                  type="text"
                  value={form.regionAm}
                  onChange={(e) => setForm({ ...form, regionAm: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.org.unitHead}</label>
            <select
              value={form.headEmployeeId}
              onChange={(e) => setForm({ ...form, headEmployeeId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">Unassigned</option>
              {headCandidates.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeCode} — {emp.fullNameEn} ({emp.jobTitleEn})
                </option>
              ))}
            </select>
          </div>
          <div>
            <DualDateInput
              label={dict.common.effectiveDate}
              valueGc={form.effectiveDateGc}
              onChangeGc={(gc) => setForm({ ...form, effectiveDateGc: gc })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="accent-emerald-600"
            />
            <span>Active Organizational Unit</span>
          </label>
        </div>
      </EnterprisePopup>
    </div>
  );
};
