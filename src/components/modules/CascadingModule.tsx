import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, Building2, CheckCircle2, GitFork, Layers, Table2, XCircle } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  CascadeAlignmentLink,
  OrgUnit,
  ScorecardObjective,
} from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface CascadingResponse {
  links: CascadeAlignmentLink[];
  parentObjectives: ScorecardObjective[];
  orgUnits: OrgUnit[];
  coverageStats: {
    totalLinks: number;
    totalOrgUnits: number;
    alignedUnitsCount: number;
    alignedBranchesCount: number;
    totalBranches: number;
    coveragePercent: number;
  };
}

export const CascadingModule: React.FC = () => {
  const { dict, lang, can, pushToast } = useAdmin();

  const [perspective, setPerspective] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'tree'>('table');
  const [data, setData] = useState<CascadingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);

  const [cascadeOpen, setCascadeOpen] = useState(false);
  const [parentObjectiveId, setParentObjectiveId] = useState('BSC-OBJ-2');
  const [childTitle, setChildTitle] = useState('');
  const [allocatedWeight, setAllocatedWeight] = useState(25);
  const [selectedChildIds, setSelectedChildIds] = useState<string[]>([]);
  const [formError, setFormError] = useState('');

  const loadCascading = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ periodId: 'PER-2019-EC' });
      if (perspective) qs.set('perspective', perspective);
      const res = await apiRequest<CascadingResponse>(`/api/bsc/cascading?${qs.toString()}`);
      setData(res);
      const parents = Array.isArray(res?.parentObjectives) ? res.parentObjectives : [];
      if (parents.length > 0 && !parents.some((p) => p.id === parentObjectiveId)) {
        setParentObjectiveId(parents[0].id);
      }
    } catch (err) {
      pushToast({ title: 'Cascading Load Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [perspective, parentObjectiveId, pushToast]);

  useEffect(() => {
    loadCascading();
  }, [loadCascading]);

  const submitCascade = async () => {
    if (!parentObjectiveId || selectedChildIds.length === 0) {
      setFormError('Select a parent objective and at least one child branch or organizational unit.');
      return;
    }
    try {
      await apiRequest('/api/bsc/cascading/cascade', {
        method: 'POST',
        body: JSON.stringify({
          periodId: 'PER-2019-EC',
          parentObjectiveId,
          childOrgUnitIds: selectedChildIds,
          childObjectiveTitleEn: childTitle,
          allocatedWeightPercent: allocatedWeight,
        }),
      });
      setCascadeOpen(false);
      setSelectedChildIds([]);
      setChildTitle('');
      await loadCascading();
      pushToast({
        title: 'Objectives Cascaded',
        message: `Aligned ${selectedChildIds.length} child unit scorecard(s)`,
        kind: 'success',
      });
    } catch (err) {
      setFormError((err as Error).message);
    }
  };

  const handleReviewLink = async (linkId: string, decision: 'Approve' | 'Reject') => {
    try {
      await apiRequest(`/api/bsc/cascading/${linkId}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      await loadCascading();
      pushToast({
        title: `Cascade Link ${decision}d`,
        message: 'Alignment status updated and audited.',
        kind: decision === 'Approve' ? 'success' : 'info',
      });
    } catch (err) {
      pushToast({ title: 'Review Denied', message: (err as Error).message, kind: 'error' });
    }
  };

  const links = data?.links || [];
  const pagedLinks = links.slice((page - 1) * 15, page * 15);
  const stats = data?.coverageStats;

  const columns: GridColumn<CascadeAlignmentLink>[] = [
    {
      key: 'parentObjectiveCode',
      header: dict.cascading.parentObjective,
      render: (l) => (
        <div className="max-w-xs">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className="font-mono-tabular font-semibold text-slate-700">T{l.parentTier}</span>
            <span>·</span>
            <span className="truncate">{l.parentOrgUnitNameEn}</span>
          </div>
          <div className="mt-0.5 font-mono-tabular text-xs font-semibold text-emerald-700">
            {l.parentObjectiveCode}
          </div>
          <div className="truncate text-xs text-slate-800">{l.parentObjectiveTitleEn}</div>
        </div>
      ),
      exportValue: (l) => `${l.parentObjectiveCode} (${l.parentOrgUnitNameEn})`,
    },
    {
      key: 'childObjectiveCode',
      header: 'Cascaded Child Unit & Objective',
      render: (l) => (
        <div className="max-w-xs">
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium">
            <ArrowDownRight className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono-tabular">T{l.childTier}</span>
            <span>·</span>
            <span className="truncate">{l.childOrgUnitNameEn}</span>
          </div>
          <div className="mt-0.5 font-mono-tabular text-xs font-semibold text-slate-900">
            {l.childObjectiveCode}
          </div>
          <div className="truncate text-xs text-slate-600">{l.childObjectiveTitleEn}</div>
        </div>
      ),
      exportValue: (l) => `${l.childObjectiveCode} -> ${l.childOrgUnitNameEn}`,
    },
    {
      key: 'perspective',
      header: 'Perspective',
      render: (l) => <span className="text-xs font-medium text-slate-700">{l.perspective}</span>,
      exportValue: (l) => l.perspective,
    },
    {
      key: 'allocatedWeightPercent',
      header: 'Weight',
      align: 'right',
      render: (l) => (
        <span className="font-mono-tabular font-semibold text-slate-900">
          {l.allocatedWeightPercent}%
        </span>
      ),
      exportValue: (l) => `${l.allocatedWeightPercent}%`,
    },
    {
      key: 'alignmentStatus',
      header: dict.common.status,
      render: (l) =>
        l.alignmentStatus === 'Aligned' ? (
          <StatusMarker label="Aligned" tone="success" icon="check" />
        ) : (
          <StatusMarker label={l.alignmentStatus} tone="warning" icon="clock" />
        ),
      exportValue: (l) => l.alignmentStatus,
    },
    {
      key: 'createdAtGc',
      header: 'Cascaded Date',
      render: (l) => <DualDateText gcDate={l.createdAtGc} />,
      exportValue: (l) => l.createdAtGc,
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (l) => (
        <div className="inline-flex items-center gap-1">
          <PermissionGuard module="Cascading" action="Approve">
            <button
              type="button"
              onClick={() => void handleReviewLink(l.id, 'Approve')}
              className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
            >
              <CheckCircle2 className="h-3 w-3" />
              <span>Approve</span>
            </button>
          </PermissionGuard>
          <PermissionGuard module="Cascading" action="Reject">
            <button
              type="button"
              onClick={() => void handleReviewLink(l.id, 'Reject')}
              className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-100"
            >
              <XCircle className="h-3 w-3" />
              <span>Review</span>
            </button>
          </PermissionGuard>
        </div>
      ),
    },
  ];

  const selectAllBranches = () => {
    const branchIds = (data?.orgUnits || []).filter((u) => u.isBranch).map((u) => u.id);
    setSelectedChildIds(branchIds);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.cascading.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{dict.cascading.subtitle}</p>
        </div>

        <PermissionGuard module="Cascading" action="Create">
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setCascadeOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <GitFork className="h-3.5 w-3.5" />
            {dict.cascading.cascadeAction}
          </button>
        </PermissionGuard>
      </div>

      {/* Pastel KPI Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#C9EED9] bg-[#E9F9F0] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>{dict.cascading.alignmentRate}</span>
            <GitFork className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-700">
            {stats ? `${stats.coveragePercent}%` : '—'}
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700">
            {stats?.alignedUnitsCount ?? 0} of {stats?.totalOrgUnits ?? 0} Org Units
          </div>
        </div>

        <div className="rounded-xl border border-[#C5EFEA] bg-[#E5FAF8] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Aligned Branches</span>
            <Building2 className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-teal-700">
            {stats ? `${stats.alignedBranchesCount} / ${stats.totalBranches}` : '—'}
          </div>
          <div className="mt-0.5 text-[11px] text-teal-700">Tier 7 Branch Scorecards</div>
        </div>

        <div className="rounded-xl border border-[#D3E2FE] bg-[#EEF4FF] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Active Cascade Links</span>
            <Layers className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-blue-700">
            {stats?.totalLinks ?? 0}
          </div>
          <div className="mt-0.5 text-[11px] text-blue-700">Vertical Parent-Child Trees</div>
        </div>

        <div className="rounded-xl border border-[#DFD4FE] bg-[#F4F0FF] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Source Objectives</span>
            <CheckCircle2 className="h-4 w-4 text-violet-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-violet-700">
            {data?.parentObjectives.length ?? 0}
          </div>
          <div className="mt-0.5 text-[11px] text-violet-700">Ready for Cascading</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              viewMode === 'table' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            <span>Alignment Matrix</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('tree')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              viewMode === 'tree' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <GitFork className="h-3.5 w-3.5" />
            <span>Visual Cascade Tree</span>
          </button>
        </div>
        <select
          aria-label="Filter by Perspective"
          value={perspective}
          onChange={(e) => {
            setPerspective(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="">All Perspectives</option>
          <option value="Financial">Financial</option>
          <option value="Customer">Customer</option>
          <option value="InternalProcess">Internal Process</option>
          <option value="LearningGrowth">Learning & Growth</option>
        </select>
      </div>

      {viewMode === 'table' ? (
        <EnterpriseDataGrid
          rows={pagedLinks}
          columns={columns}
          rowKey={(l) => l.id}
          totalCount={links.length}
          page={page}
          pageSize={15}
          onPageChange={setPage}
          onPageSizeChange={() => {}}
          loading={loading}
          canExport={can('Cascading', 'Export')}
          canPrint={can('Cascading', 'Print')}
          exportFilename="bsc_cascading_matrix"
        />
      ) : (
        <div className="space-y-4">
          {Array.from(new Set(links.map((l) => l.parentObjectiveCode))).map((parentCode) => {
            const group = links.filter((l) => l.parentObjectiveCode === parentCode);
            const first = group[0];
            return (
              <div key={parentCode} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="text-[11px] font-semibold text-emerald-700">
                      Tier {first.parentTier} · {first.parentOrgUnitNameEn} · {first.perspective}
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-slate-900">
                      <span className="font-mono-tabular text-emerald-700">{first.parentObjectiveCode}</span> —{' '}
                      {first.parentObjectiveTitleEn}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-slate-500">
                    {group.length} cascaded unit(s)
                  </span>
                </div>
                <div className="mt-3 grid gap-2.5 pl-4 border-l-2 border-emerald-200 md:grid-cols-2 lg:grid-cols-3">
                  {group.map((child) => (
                    <div key={child.id} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular font-semibold text-slate-900">
                          T{child.childTier} · {child.childObjectiveCode}
                        </span>
                        <StatusMarker
                          label={child.alignmentStatus}
                          tone={child.alignmentStatus === 'Aligned' ? 'success' : 'warning'}
                        />
                      </div>
                      <div className="mt-1 font-medium text-slate-800">{child.childOrgUnitNameEn}</div>
                      <div className="mt-0.5 text-slate-600 line-clamp-2">{child.childObjectiveTitleEn}</div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-mono-tabular font-semibold">{child.allocatedWeightPercent}% weight</span>
                        <PermissionGuard module="Cascading" action="Approve">
                          <button
                            type="button"
                            onClick={() => void handleReviewLink(child.id, 'Approve')}
                            className="font-medium text-emerald-700 hover:underline"
                          >
                            Verify
                          </button>
                        </PermissionGuard>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cascade Objective Downward Popup */}
      <EnterprisePopup
        open={cascadeOpen}
        onClose={() => setCascadeOpen(false)}
        title={dict.cascading.cascadeAction}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCascadeOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              onClick={submitCascade}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Cascade to {selectedChildIds.length} Unit(s)
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {dict.cascading.parentObjective} *
            </label>
            <select
              value={parentObjectiveId}
              onChange={(e) => setParentObjectiveId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              {(data?.parentObjectives || []).map((obj) => (
                <option key={obj.id} value={obj.id}>
                  [{obj.code}] {obj.orgUnitNameEn} — {obj.titleEn} ({obj.weightPercent}%)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Child Objective Label (Optional override)
              </label>
              <input
                type="text"
                value={childTitle}
                onChange={(e) => setChildTitle(e.target.value)}
                placeholder="Defaults to parent objective title per target unit"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Allocated Weight (%)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={allocatedWeight}
                onChange={(e) => setAllocatedWeight(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">
                {dict.cascading.targetUnits} * ({selectedChildIds.length} selected)
              </label>
              <button
                type="button"
                onClick={selectAllBranches}
                className="text-[11px] font-medium text-emerald-700 hover:underline"
              >
                Select All 19 Branches
              </button>
            </div>
            <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 p-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {(data?.orgUnits || [])
                .filter((u) => u.tier >= 2)
                .map((u) => {
                  const checked = selectedChildIds.includes(u.id);
                  return (
                    <label
                      key={u.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs ${
                        checked ? 'border-emerald-300 bg-emerald-50/50' : 'border-slate-100 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedChildIds((prev) =>
                            checked ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                          )
                        }
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      <span className="font-mono-tabular text-[11px] text-slate-500">T{u.tier}</span>
                      <span className="truncate font-medium text-slate-800">
                        {lang === 'am' ? u.nameAm : u.nameEn}
                      </span>
                    </label>
                  );
                })}
            </div>
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
