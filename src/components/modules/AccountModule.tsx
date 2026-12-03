import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, Lock, Plus, Search, Shield, Trash2, Unlock, UserCog } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  AdminModuleKey,
  OrgScopeLevel,
  OrgUnit,
  PagedResponse,
  PermissionAction,
  RoleDefinition,
  UserAccount,
} from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

const MODULES: AdminModuleKey[] = [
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
  'Governance',
  'Delegation',
  'Account',
  'PlatformOps',
  'Settings',
  'Audit',
];

const ACTIONS: PermissionAction[] = [
  'Create',
  'Read',
  'Update',
  'Delete',
  'Approve',
  'Reject',
  'Export',
  'Print',
  'ManageSettings',
];

const SCOPE_LEVELS: OrgScopeLevel[] = [
  'Self',
  'Team',
  'Department',
  'Directorate',
  'Branch',
  'MultiBranch',
  'OrganizationWide',
];

export const AccountModule: React.FC = () => {
  const { dict, can, refreshPermissions, pushToast } = useAdmin();
  const [tab, setTab] = useState<'users' | 'matrix'>('users');

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [lockFilter, setLockFilter] = useState('');

  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [selectedRoleIdx, setSelectedRoleIdx] = useState(0);

  // User Provisioning Popup
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [form, setForm] = useState({
    username: '',
    fullNameEn: '',
    fullNameAm: '',
    email: '',
    roles: ['BranchDirector'] as string[],
    scopeLevel: 'Branch' as OrgScopeLevel,
    scopedOrgUnitIds: ['ORG-BR-01'] as string[],
    isActive: true,
    isLocked: false,
    resetPassword: '',
  });
  const [formError, setFormError] = useState('');
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({ name: '', descriptionEn: '' });
  const [roleError, setRoleError] = useState('');
  const [resetBanner, setResetBanner] = useState<{ username: string; tempPassword: string } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (roleFilter) qs.set('role', roleFilter);
      if (lockFilter) qs.set('lockStatus', lockFilter);
      const res = await apiRequest<PagedResponse<UserAccount>>(`/api/admin/users?${qs.toString()}`);
      setUsers(Array.isArray(res?.items) ? res.items : []);
      setTotalUsers(typeof res?.totalCount === 'number' ? res.totalCount : 0);
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, roleFilter, lockFilter, pushToast]);

  const loadMeta = useCallback(async () => {
    const [rList, orgData] = await Promise.all([
      apiRequest<RoleDefinition[]>('/api/admin/roles'),
      apiRequest<{ units: OrgUnit[] }>('/api/admin/org-units'),
    ]);
    setRoles(Array.isArray(rList) ? rList : []);
    setOrgUnits(Array.isArray(orgData?.units) ? orgData.units : []);
  }, []);

  useEffect(() => {
    loadMeta().catch(() => {});
  }, [loadMeta]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openCreateUser = () => {
    setEditingUser(null);
    setForm({
      username: '',
      fullNameEn: '',
      fullNameAm: '',
      email: '',
      roles: ['BranchDirector'],
      scopeLevel: 'Branch',
      scopedOrgUnitIds: ['ORG-BR-01'],
      isActive: true,
      isLocked: false,
      resetPassword: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditUser = (u: UserAccount) => {
    setEditingUser(u);
    setForm({
      username: u.username,
      fullNameEn: u.fullNameEn,
      fullNameAm: u.fullNameAm,
      email: u.email,
      roles: [...u.roles],
      scopeLevel: u.scopeLevel,
      scopedOrgUnitIds: [...u.scopedOrgUnitIds],
      isActive: u.isActive,
      isLocked: u.isLocked,
      resetPassword: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const saveUser = async () => {
    if (!form.username.trim() || !form.fullNameEn.trim() || form.roles.length === 0) {
      setFormError(dict.common.requiredField);
      return;
    }
    try {
      if (editingUser) {
        await apiRequest(`/api/admin/users/${editingUser.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            roles: form.roles,
            scopeLevel: form.scopeLevel,
            scopedOrgUnitIds: form.scopedOrgUnitIds,
            isActive: form.isActive,
            isLocked: form.isLocked,
            resetPassword: form.resetPassword || undefined,
          }),
        });
      } else {
        await apiRequest('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            temporaryPassword: form.resetPassword || undefined,
          }),
        });
      }
      setModalOpen(false);
      await loadUsers();
      await refreshPermissions();
      pushToast({
        title: editingUser ? 'User Account Updated' : 'User Provisioned',
        message: `${form.username} saved and scoped`,
        kind: 'success',
      });
    } catch (err) {
      setFormError((err as Error).message);
    }
  };

  const quickToggleLock = async (u: UserAccount) => {
    try {
      await apiRequest(`/api/admin/users/${u.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isLocked: !u.isLocked }),
      });
      await loadUsers();
      pushToast({
        title: u.isLocked ? dict.account.unlockAccount : dict.account.lockAccount,
        message: `${u.username} ${u.isLocked ? 'unlocked' : 'locked'}`,
        kind: 'info',
      });
    } catch (err) {
      pushToast({ title: 'Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleResetPassword = async (u: UserAccount) => {
    try {
      const res = await apiRequest<{ username: string; tempPassword: string }>(
        `/api/admin/users/${u.id}/reset-password`,
        { method: 'POST' }
      );
      setResetBanner(res);
      pushToast({
        title: 'Password Reset Issued',
        message: `Temporary scrypt password generated for @${res.username}.`,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Reset Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleCreateRole = async () => {
    if (!newRoleForm.name.trim()) {
      setRoleError('Role name is required.');
      return;
    }
    try {
      const created = await apiRequest<RoleDefinition>('/api/admin/roles', {
        method: 'POST',
        body: JSON.stringify(newRoleForm),
      });
      setRoles((prev) => [...prev, created]);
      setSelectedRoleIdx(roles.length);
      setRoleModalOpen(false);
      setRoleError('');
      setNewRoleForm({ name: '', descriptionEn: '' });
      pushToast({ title: 'Role Created', message: created.name, kind: 'success' });
    } catch (err) {
      setRoleError((err as Error).message);
    }
  };

  const handleDeleteRole = async (role: RoleDefinition) => {
    try {
      await apiRequest(`/api/admin/roles/${role.id}`, { method: 'DELETE' });
      const next = roles.filter((r) => r.id !== role.id);
      setRoles(next);
      setSelectedRoleIdx(0);
      await refreshPermissions();
      pushToast({ title: 'Role Deleted', message: `${role.name} removed.`, kind: 'info' });
    } catch (err) {
      pushToast({ title: 'Delete Denied', message: (err as Error).message, kind: 'error' });
    }
  };

  const toggleMatrixPermission = async (mod: AdminModuleKey, action: PermissionAction) => {
    const role = roles[selectedRoleIdx];
    if (!role) return;
    const current = new Set(role.permissions[mod] || []);
    if (current.has(action)) current.delete(action);
    else current.add(action);

    const updatedPermissions = {
      ...role.permissions,
      [mod]: Array.from(current),
    };

    try {
      const updatedRole = await apiRequest<RoleDefinition>(`/api/admin/roles/${role.id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions: updatedPermissions }),
      });
      setRoles((prev) => prev.map((r) => (r.id === updatedRole.id ? updatedRole : r)));
      await refreshPermissions();
    } catch (err) {
      pushToast({ title: 'Matrix Update Denied', message: (err as Error).message, kind: 'error' });
    }
  };

  const columns: GridColumn<UserAccount>[] = [
    {
      key: 'username',
      header: dict.account.username,
      render: (u) => (
        <div>
          <div className="font-mono-tabular font-semibold text-slate-900">{u.username}</div>
          <div className="text-[11px] text-slate-500">{u.employeeCode} · {u.fullNameEn}</div>
        </div>
      ),
      exportValue: (u) => `${u.username} (${u.employeeCode})`,
    },
    {
      key: 'roles',
      header: dict.account.roles,
      render: (u) => <span className="font-medium text-slate-800">{u.roles.join(', ')}</span>,
      exportValue: (u) => u.roles.join('; '),
    },
    {
      key: 'scopeLevel',
      header: dict.account.scopeLevel,
      render: (u) => (
        <div>
          <div className="font-medium text-blue-900">{u.scopeLevel}</div>
          <div className="max-w-xs truncate text-[11px] text-slate-500">
            {u.scopedOrgUnitNames.join(', ')}
          </div>
        </div>
      ),
      exportValue: (u) => `${u.scopeLevel}: ${u.scopedOrgUnitNames.join('; ')}`,
    },
    {
      key: 'status',
      header: dict.common.status,
      render: (u) =>
        u.isLocked ? (
          <StatusMarker label={dict.account.locked} tone="danger" icon="lock" />
        ) : (
          <StatusMarker label={dict.account.unlocked} tone="success" icon="check" />
        ),
      exportValue: (u) => (u.isLocked ? 'Locked' : 'Active'),
    },
    {
      key: 'lastLoginGc',
      header: dict.account.lastLogin,
      render: (u) => <DualDateText gcDate={u.lastLoginGc} includeTime />,
      exportValue: (u) => u.lastLoginGc || '',
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (u) => (
        <div className="inline-flex items-center gap-1.5">
          <PermissionGuard module="Account" action="Update">
            <button
              type="button"
              onClick={() => openEditUser(u)}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <UserCog className="h-3 w-3" />
              Roles/Scope
            </button>
            <button
              type="button"
              onClick={() => void handleResetPassword(u)}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <KeyRound className="h-3 w-3" />
              Reset PW
            </button>
            <button
              type="button"
              onClick={() => quickToggleLock(u)}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            >
              {u.isLocked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              {u.isLocked ? 'Unlock' : 'Lock'}
            </button>
          </PermissionGuard>
        </div>
      ),
    },
  ];

  const activeRole = roles[selectedRoleIdx];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.account.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{dict.account.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`rounded px-3 py-1.5 text-xs font-medium ${
                tab === 'users' ? 'bg-emerald-50 text-emerald-700 font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {dict.account.usersTab}
            </button>
            <button
              type="button"
              onClick={() => setTab('matrix')}
              className={`rounded px-3 py-1.5 text-xs font-medium ${
                tab === 'matrix' ? 'bg-emerald-50 text-emerald-700 font-semibold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {dict.account.matrixTab}
            </button>
          </div>

          <PermissionGuard module="Account" action="Create">
            <button
              type="button"
              onClick={openCreateUser}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {dict.account.provisionUser}
            </button>
          </PermissionGuard>
        </div>
      </div>

      {resetBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div>
            Temporary password for <strong>@{resetBanner.username}</strong>:{' '}
            <code className="ml-1 rounded bg-white px-2 py-0.5 font-mono-tabular font-bold text-slate-900">
              {resetBanner.tempPassword}
            </code>
          </div>
          <button
            type="button"
            onClick={() => setResetBanner(null)}
            className="rounded border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-medium text-amber-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {tab === 'users' && (
        <EnterpriseDataGrid
          rows={users}
          columns={columns}
          rowKey={(u) => u.id}
          totalCount={totalUsers}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(s) => {
            setPageSize(s);
            setPage(1);
          }}
          loading={loading}
          canExport={can('Account', 'Export')}
          canPrint={can('Account', 'Print')}
          exportFilename="users_rbac_accounts"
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
                  className="w-56 rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-700 focus:outline-none"
                />
              </div>
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Roles</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
              <select
                value={lockFilter}
                onChange={(e) => {
                  setLockFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Account States</option>
                <option value="Unlocked">Active / Unlocked</option>
                <option value="Locked">Locked</option>
              </select>
            </div>
          }
        />
      )}

      {tab === 'matrix' && (
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {roles.map((r, idx) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoleIdx(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                    selectedRoleIdx === idx
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" />
                  {r.name}
                </button>
              ))}
              <PermissionGuard module="Account" action="Create">
                <button
                  type="button"
                  onClick={() => {
                    setRoleError('');
                    setRoleModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Role</span>
                </button>
              </PermissionGuard>
              {activeRole && !activeRole.isSystem && (
                <PermissionGuard module="Account" action="Delete">
                  <button
                    type="button"
                    onClick={() => void handleDeleteRole(activeRole)}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Role</span>
                  </button>
                </PermissionGuard>
              )}
            </div>
            <div className="text-xs text-slate-500">
              Live toggles immediately sync <span className="font-mono-tabular">/Account/Account/PermissionsJson</span>
            </div>
          </div>

          {activeRole && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-3 py-2.5">Module</th>
                    {ACTIONS.map((a) => (
                      <th key={a} className="px-2.5 py-2.5 text-center">
                        {a}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MODULES.map((mod) => (
                    <tr key={mod} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-medium text-slate-900">{dict.nav[mod]}</td>
                      {ACTIONS.map((act) => {
                        const checked = activeRole.permissions[mod]?.includes(act) ?? false;
                        return (
                          <td key={act} className="px-2.5 py-2.5 text-center">
                            <input
                              type="checkbox"
                              disabled={!can('Account', 'Update')}
                              checked={checked}
                              onChange={() => toggleMatrixPermission(mod, act)}
                              aria-label={`${activeRole.name} ${mod} ${act}`}
                              className="h-4 w-4 rounded border-slate-300 text-blue-800"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* User Provisioning & Scope Popup */}
      <EnterprisePopup
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={dict.account.provisionUser}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              onClick={saveUser}
              className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              {dict.common.save}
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
              <label className="block text-xs font-medium text-slate-700">{dict.account.username} *</label>
              <input
                type="text"
                disabled={Boolean(editingUser)}
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Full Name (English) *</label>
              <input
                type="text"
                disabled={Boolean(editingUser)}
                value={form.fullNameEn}
                onChange={(e) => setForm({ ...form, fullNameEn: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.account.scopeLevel}</label>
              <select
                value={form.scopeLevel}
                onChange={(e) => setForm({ ...form, scopeLevel: e.target.value as OrgScopeLevel })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                {SCOPE_LEVELS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="h-3 w-3" /> {dict.account.resetPassword} (min 8 chars)
                </span>
              </label>
              <input
                type="password"
                value={form.resetPassword}
                onChange={(e) => setForm({ ...form, resetPassword: e.target.value })}
                placeholder="Leave blank to keep unchanged"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">{dict.account.roles}</label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {roles.map((r) => {
                const checked = form.roles.includes(r.name);
                return (
                  <label
                    key={r.id}
                    className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-2.5 py-1.5 text-xs hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = checked
                          ? form.roles.filter((x) => x !== r.name)
                          : [...form.roles, r.name];
                        setForm({ ...form, roles: next });
                      }}
                      className="rounded border-slate-300 text-blue-800"
                    />
                    <span className="truncate">{r.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              {dict.account.scopedUnits} (IOrgScopeAccessService Binding)
            </label>
            <select
              multiple
              size={5}
              value={form.scopedOrgUnitIds}
              onChange={(e) => {
                const selected = Array.from(e.target.selectedOptions).map((o) => o.value);
                setForm({ ...form, scopedOrgUnitIds: selected });
              }}
              className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs"
            >
              {orgUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  [T{u.tier}] {u.code} — {u.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>
      </EnterprisePopup>

      {/* New Custom Role Modal */}
      <EnterprisePopup
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title="Create Custom Enterprise RBAC Role"
        footer={
          <>
            <button
              type="button"
              onClick={() => setRoleModalOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              onClick={handleCreateRole}
              className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Create Role
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {roleError && <div className="rounded-md bg-red-50 px-3 py-2 text-red-700">{roleError}</div>}
          <div>
            <label className="block font-medium text-slate-700">Role Name *</label>
            <input
              value={newRoleForm.name}
              onChange={(e) => setNewRoleForm({ ...newRoleForm, name: e.target.value })}
              placeholder="RegionalBscCoordinator"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700">Role Description</label>
            <input
              value={newRoleForm.descriptionEn}
              onChange={(e) => setNewRoleForm({ ...newRoleForm, descriptionEn: e.target.value })}
              placeholder="Coordinates quarterly BSC submissions across assigned hub branches"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5"
            />
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
