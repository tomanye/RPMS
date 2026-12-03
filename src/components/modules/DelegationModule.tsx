import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, History, Plus, Search, ShieldOff, XCircle } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  ActingDelegation,
  AdminModuleKey,
  DelegationStatus,
  OrgScopeLevel,
  OrgUnit,
  PagedResponse,
  PermissionAction,
  RoleDefinition,
  UserAccount,
} from '../../types/admin';
import { DualDateInput, DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

const DELEGATABLE_MODULES: AdminModuleKey[] = [
  'BalancedScorecard',
  'StrategyMaps',
  'Cascading',
  'KpiTracking',
  'InitiativesRisks',
  'PlanImport',
  'Appraisals',
  'ResultAcceptance',
  'ContinuousReview',
  'Pip',
  'Feedback360',
  'CandidatePromotion',
  'BscEligibility',
  'AnalyticsInsights',
  'OrgStructure',
  'MiniHrm',
  'Branch',
  'Department',
  'Team',
  'JobTitle',
  'ApprovalHub',
  'EngagementHub',
  'Delegation',
  'Governance',
  'Audit',
];

export const DelegationModule: React.FC = () => {
  const { dict, can, pushToast, refreshPermissions } = useAdmin();
  const [delegations, setDelegations] = useState<ActingDelegation[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);

  // Create Popup
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    delegatorUserId: 'usr-3',
    delegateeUserId: 'usr-15',
    orgUnitId: 'ORG-BR-01',
    scopeLevel: 'Branch' as OrgScopeLevel,
    delegatedPermissions: {} as Partial<Record<AdminModuleKey, PermissionAction[]>>,
    startDateGc: new Date().toISOString().slice(0, 10),
    endDateGc: '2026-12-30',
    reason: '',
  });
  const [formError, setFormError] = useState('');

  // Decision & History Popups
  const [decisionModal, setDecisionModal] = useState<{
    delegation: ActingDelegation;
    action: 'approve' | 'reject' | 'revoke';
  } | null>(null);
  const [decisionRemarks, setDecisionRemarks] = useState('');
  const [historyTarget, setHistoryTarget] = useState<ActingDelegation | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const [delList, usrRes, roleList, orgRes] = await Promise.all([
        apiRequest<ActingDelegation[]>(`/api/admin/delegations?${qs.toString()}`),
        apiRequest<PagedResponse<UserAccount>>('/api/admin/users?page=1&pageSize=60'),
        apiRequest<RoleDefinition[]>('/api/admin/roles'),
        apiRequest<{ units: OrgUnit[] }>('/api/admin/org-units'),
      ]);
      setDelegations(Array.isArray(delList) ? delList : []);
      setUsers(Array.isArray(usrRes?.items) ? usrRes.items : []);
      setRoles(Array.isArray(roleList) ? roleList : []);
      setOrgUnits(Array.isArray(orgRes?.units) ? orgRes.units : []);
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Compute delegator's maximum allowed permissions (strict bounding!)
  const delegatorBounds = useMemo(() => {
    const delegator = users.find((u) => u.id === form.delegatorUserId);
    const map: Partial<Record<AdminModuleKey, Set<PermissionAction>>> = {};
    if (!delegator) return map;
    for (const rName of delegator.roles) {
      const role = roles.find((r) => r.name === rName);
      if (!role) continue;
      for (const mod of DELEGATABLE_MODULES) {
        if (!map[mod]) map[mod] = new Set();
        for (const act of role.permissions[mod] || []) {
          map[mod]!.add(act);
        }
      }
    }
    return map;
  }, [users, roles, form.delegatorUserId]);

  const submitDelegation = async () => {
    if (!form.reason.trim()) {
      setFormError(dict.common.requiredField);
      return;
    }
    if (form.endDateGc < form.startDateGc) {
      setFormError(dict.common.invalidDateRange);
      return;
    }
    try {
      await apiRequest('/api/admin/delegations', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setCreateOpen(false);
      await loadData();
      pushToast({
        title: 'Delegation Submitted',
        message: 'Acting delegation queued for approval',
        kind: 'success',
      });
    } catch (err) {
      setFormError((err as Error).message);
    }
  };

  const submitDecision = async () => {
    if (!decisionModal || !decisionRemarks.trim()) return;
    try {
      await apiRequest(
        `/api/admin/delegations/${decisionModal.delegation.id}/${decisionModal.action}`,
        {
          method: 'POST',
          body: JSON.stringify({ remarks: decisionRemarks }),
        }
      );
      setDecisionModal(null);
      setDecisionRemarks('');
      await Promise.all([loadData(), refreshPermissions()]);
      pushToast({
        title: 'Delegation Updated',
        message: `Delegation ${decisionModal.delegation.id} processed`,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const statusMarker = (status: DelegationStatus) => {
    if (status === 'Active') return <StatusMarker label="Active" tone="success" icon="check" />;
    if (status === 'PendingApproval') return <StatusMarker label={dict.delegation.pendingApproval} tone="warning" icon="clock" />;
    if (status === 'Expired') return <StatusMarker label={dict.delegation.expired} tone="neutral" icon="neutral" />;
    if (status === 'Revoked') return <StatusMarker label={dict.delegation.revoked} tone="danger" icon="error" />;
    return <StatusMarker label={dict.delegation.rejected} tone="danger" icon="error" />;
  };

  const columns: GridColumn<ActingDelegation>[] = [
    {
      key: 'id',
      header: 'Delegation ID',
      render: (d) => <span className="font-mono-tabular font-semibold text-slate-900">{d.id}</span>,
      exportValue: (d) => d.id,
    },
    {
      key: 'delegatorNameEn',
      header: dict.delegation.delegator,
      render: (d) => (
        <div>
          <div className="font-medium text-slate-900">{d.delegatorNameEn}</div>
          <div className="text-[11px] text-slate-500">{d.delegatorUsername}</div>
        </div>
      ),
      exportValue: (d) => d.delegatorNameEn,
    },
    {
      key: 'delegateeNameEn',
      header: dict.delegation.delegatee,
      render: (d) => (
        <div>
          <div className="font-medium text-slate-900">{d.delegateeNameEn}</div>
          <div className="text-[11px] text-slate-500">{d.delegateeUsername}</div>
        </div>
      ),
      exportValue: (d) => d.delegateeNameEn,
    },
    {
      key: 'orgUnitNameEn',
      header: dict.delegation.orgScope,
      render: (d) => (
        <div>
          <div className="font-medium text-slate-800">{d.orgUnitNameEn}</div>
          <div className="text-[11px] text-slate-500">{d.scopeLevel}</div>
        </div>
      ),
      exportValue: (d) => `${d.orgUnitNameEn} (${d.scopeLevel})`,
    },
    {
      key: 'dates',
      header: `${dict.common.startDate} / ${dict.common.endDate}`,
      render: (d) => (
        <div className="text-[11px] text-slate-700">
          <div><DualDateText gcDate={d.startDateGc} /></div>
          <div className="text-slate-500">→ <DualDateText gcDate={d.endDateGc} /></div>
        </div>
      ),
      exportValue: (d) => `${d.startDateGc} to ${d.endDateGc}`,
    },
    {
      key: 'status',
      header: dict.common.status,
      render: (d) => statusMarker(d.status),
      exportValue: (d) => d.status,
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (d) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setHistoryTarget(d)}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
          >
            <History className="h-3 w-3" />
            History
          </button>
          {d.status === 'PendingApproval' && (
            <>
              <PermissionGuard module="Delegation" action="Approve">
                <button
                  type="button"
                  onClick={() => {
                    setDecisionRemarks('');
                    setDecisionModal({ delegation: d, action: 'approve' });
                  }}
                  className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                >
                  <Check className="h-3 w-3" />
                  {dict.common.approve}
                </button>
              </PermissionGuard>
              <PermissionGuard module="Delegation" action="Reject">
                <button
                  type="button"
                  onClick={() => {
                    setDecisionRemarks('');
                    setDecisionModal({ delegation: d, action: 'reject' });
                  }}
                  className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-800 hover:bg-red-100"
                >
                  <XCircle className="h-3 w-3" />
                  {dict.common.reject}
                </button>
              </PermissionGuard>
            </>
          )}
          {d.status === 'Active' && (
            <PermissionGuard module="Delegation" action="Reject">
              <button
                type="button"
                onClick={() => {
                  setDecisionRemarks('');
                  setDecisionModal({ delegation: d, action: 'revoke' });
                }}
                className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-800 hover:bg-red-100"
              >
                <ShieldOff className="h-3 w-3" />
                {dict.common.revoke}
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
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.delegation.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{dict.delegation.subtitle}</p>
        </div>

        <PermissionGuard module="Delegation" action="Create">
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setForm((prev) => ({ ...prev, delegatedPermissions: {}, reason: '' }));
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {dict.delegation.createDelegation}
          </button>
        </PermissionGuard>
      </div>

      <EnterpriseDataGrid
        rows={delegations}
        columns={columns}
        rowKey={(d) => d.id}
        totalCount={delegations.length}
        page={page}
        pageSize={25}
        onPageChange={setPage}
        loading={loading}
        canExport={can('Delegation', 'Export')}
        canPrint={can('Delegation', 'Print')}
        exportFilename="acting_delegations"
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={dict.common.search}
                className="w-56 rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-700 focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">All Statuses</option>
              <option value="PendingApproval">{dict.delegation.pendingApproval}</option>
              <option value="Active">Active</option>
              <option value="Expired">{dict.delegation.expired}</option>
              <option value="Revoked">{dict.delegation.revoked}</option>
              <option value="Rejected">{dict.delegation.rejected}</option>
            </select>
          </div>
        }
      />

      {/* Create Delegation Popup */}
      <EnterprisePopup
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={dict.delegation.createDelegation}
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              onClick={submitDelegation}
              className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              {dict.common.submit}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.delegation.delegator} *</label>
              <select
                value={form.delegatorUserId}
                onChange={(e) =>
                  setForm({ ...form, delegatorUserId: e.target.value, delegatedPermissions: {} })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullNameEn} ({u.roles[0]})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.delegation.delegatee} *</label>
              <select
                value={form.delegateeUserId}
                onChange={(e) => setForm({ ...form, delegateeUserId: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullNameEn} ({u.employeeCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.delegation.orgScope} *</label>
              <select
                value={form.orgUnitId}
                onChange={(e) => setForm({ ...form, orgUnitId: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                {orgUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code} — {u.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.account.scopeLevel}</label>
              <select
                value={form.scopeLevel}
                onChange={(e) => setForm({ ...form, scopeLevel: e.target.value as OrgScopeLevel })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                {(['Team', 'Department', 'Directorate', 'Branch', 'MultiBranch'] as OrgScopeLevel[]).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <DualDateInput
              label={dict.common.startDate}
              valueGc={form.startDateGc}
              onChangeGc={(gc) => setForm({ ...form, startDateGc: gc })}
              required
            />
            <DualDateInput
              label={dict.common.endDate}
              valueGc={form.endDateGc}
              onChangeGc={(gc) => setForm({ ...form, endDateGc: gc })}
              required
            />
          </div>

          {/* Bounded Permissions Picker */}
          <div className="rounded-md border border-slate-200 p-3">
            <div className="mb-2 text-xs font-semibold text-slate-800">
              {dict.delegation.delegatedPerms}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DELEGATABLE_MODULES.map((mod) => {
                const allowedForDelegator = Array.from(delegatorBounds[mod] || []);
                return (
                  <div key={mod} className="rounded border border-slate-100 bg-slate-50/70 p-2.5">
                    <div className="mb-1.5 text-xs font-medium text-slate-800">{dict.nav[mod]}</div>
                    {allowedForDelegator.length === 0 ? (
                      <div className="text-[11px] text-slate-400">Not held by selected delegator</div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {allowedForDelegator.map((act) => {
                          const checked = form.delegatedPermissions[mod]?.includes(act) ?? false;
                          return (
                            <label key={act} className="inline-flex items-center gap-1 text-[11px] text-slate-700">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const cur = new Set(form.delegatedPermissions[mod] || []);
                                  if (cur.has(act)) cur.delete(act);
                                  else cur.add(act);
                                  setForm({
                                    ...form,
                                    delegatedPermissions: {
                                      ...form.delegatedPermissions,
                                      [mod]: Array.from(cur),
                                    },
                                  });
                                }}
                                className="rounded border-slate-300 text-blue-800"
                              />
                              {act}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.delegation.reason} *</label>
            <textarea
              rows={2}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              placeholder="Official delegation memo reference and coverage scope..."
            />
          </div>
        </div>
      </EnterprisePopup>

      {/* Approve / Reject / Immediate Revoke Popup */}
      <EnterprisePopup
        open={Boolean(decisionModal)}
        onClose={() => setDecisionModal(null)}
        title={
          decisionModal?.action === 'approve'
            ? dict.common.approve
            : decisionModal?.action === 'reject'
            ? dict.common.reject
            : dict.common.revoke
        }
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDecisionModal(null)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              disabled={!decisionRemarks.trim()}
              onClick={submitDecision}
              className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Confirm
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-600">
            Mandatory remarks are required and recorded in the immutable audit trail for delegation{' '}
            <strong className="font-mono-tabular">{decisionModal?.delegation.id}</strong>.
          </p>
          <textarea
            rows={3}
            value={decisionRemarks}
            onChange={(e) => setDecisionRemarks(e.target.value)}
            placeholder="Enter approval, rejection, or revocation remarks..."
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
          />
        </div>
      </EnterprisePopup>

      {/* Delegation Audit History Popup */}
      <EnterprisePopup
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`${dict.delegation.auditHistory} — ${historyTarget?.id}`}
        size="lg"
      >
        <div className="space-y-2">
          {historyTarget?.history.map((h, i) => (
            <div key={i} className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 text-xs">
              <div>
                <div className="font-semibold text-slate-900">{h.action}</div>
                <div className="text-slate-600">{h.remarks}</div>
              </div>
              <div className="text-right text-[11px] text-slate-500">
                <div className="font-mono-tabular">{h.actor}</div>
                <div><DualDateText gcDate={h.timestampGc} includeTime /></div>
              </div>
            </div>
          ))}
        </div>
      </EnterprisePopup>
    </div>
  );
};
