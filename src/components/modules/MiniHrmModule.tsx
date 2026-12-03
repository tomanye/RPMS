import React, { useCallback, useEffect, useState } from 'react';
import {
  BadgeDollarSign,
  Building2,
  Edit3,
  Plus,
  Search,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest, downloadWithAuth } from '../../services/apiClient';
import type { Employee, OrgUnit, PagedResponse } from '../../types/admin';
import { DualDateInput, DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface HrmEmployeeResponse extends PagedResponse<Employee> {
  summary: {
    totalPayrollEtb: number;
    avgGrossSalaryEtb: number;
    permanentCount: number;
    probationOrContractCount: number;
  };
}

export const MiniHrmModule: React.FC = () => {
  const { dict, lang, can, pushToast } = useAdmin();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [summary, setSummary] = useState({
    totalPayrollEtb: 0,
    avgGrossSalaryEtb: 0,
    permanentCount: 0,
    probationOrContractCount: 0,
  });
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [loading, setLoading] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortField, setSortField] = useState('employeeCode');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  // Employee Registration / Edit Popup
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [form, setForm] = useState({
    employeeCode: '',
    fullNameEn: '',
    fullNameAm: '',
    email: '',
    phone: '+251-911-',
    gender: 'Male' as 'Male' | 'Female',
    nationalId: '',
    bankAccount: '',
    orgUnitId: 'ORG-BR-01',
    jobTitleEn: '',
    jobTitleAm: '',
    jobGrade: 'G-11',
    employmentType: 'Permanent' as Employee['employmentType'],
    basicSalaryEtb: 18500,
    housingAllowanceEtb: 3000,
    transportAllowanceEtb: 1500,
    hireDateGc: new Date().toISOString().slice(0, 10),
  });
  const [formError, setFormError] = useState('');

  const loadUnits = useCallback(async () => {
    const res = await apiRequest<{ units: OrgUnit[] }>('/api/admin/org-units');
    setOrgUnits(Array.isArray(res?.units) ? res.units : []);
  }, []);

  const loadHrmEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sortField,
        sortDir,
      });
      if (search.trim()) qs.set('search', search.trim());
      if (branchFilter) qs.set('branchId', branchFilter);
      if (typeFilter) qs.set('employmentType', typeFilter);

      const res = await apiRequest<HrmEmployeeResponse>(`/api/hrm/employees?${qs.toString()}`);
      setEmployees(Array.isArray(res?.items) ? res.items : []);
      setTotalCount(typeof res?.totalCount === 'number' ? res.totalCount : 0);
      if (res?.summary) {
        setSummary(res.summary);
      }
    } catch (err) {
      pushToast({ title: 'HRM Load Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, sortField, sortDir, search, branchFilter, typeFilter, pushToast]);

  useEffect(() => {
    loadUnits().catch(() => {});
  }, [loadUnits]);

  useEffect(() => {
    loadHrmEmployees();
  }, [loadHrmEmployees]);

  const openRegisterModal = () => {
    setEditingEmp(null);
    setForm({
      employeeCode: '',
      fullNameEn: '',
      fullNameAm: '',
      email: '',
      phone: '+251-911-',
      gender: 'Male',
      nationalId: '',
      bankAccount: '',
      orgUnitId: 'ORG-BR-01',
      jobTitleEn: '',
      jobTitleAm: '',
      jobGrade: 'G-11',
      employmentType: 'Permanent',
      basicSalaryEtb: 18500,
      housingAllowanceEtb: 3000,
      transportAllowanceEtb: 1500,
      hireDateGc: new Date().toISOString().slice(0, 10),
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (emp: Employee) => {
    setEditingEmp(emp);
    setForm({
      employeeCode: emp.employeeCode,
      fullNameEn: emp.fullNameEn,
      fullNameAm: emp.fullNameAm,
      email: emp.email,
      phone: emp.phone,
      gender: emp.gender,
      nationalId: emp.nationalId,
      bankAccount: emp.bankAccount,
      orgUnitId: emp.orgUnitId,
      jobTitleEn: emp.jobTitleEn,
      jobTitleAm: emp.jobTitleAm,
      jobGrade: emp.jobGrade,
      employmentType: emp.employmentType,
      basicSalaryEtb: emp.basicSalaryEtb,
      housingAllowanceEtb: emp.housingAllowanceEtb,
      transportAllowanceEtb: emp.transportAllowanceEtb,
      hireDateGc: emp.hireDateGc,
    });
    setFormError('');
    setModalOpen(true);
  };

  const saveEmployee = async () => {
    if (!form.fullNameEn.trim() || !form.jobTitleEn.trim() || form.basicSalaryEtb <= 0) {
      setFormError('Full name, job title, and positive basic salary (ETB) are required.');
      return;
    }
    try {
      if (editingEmp) {
        await apiRequest(`/api/hrm/employees/${editingEmp.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiRequest('/api/hrm/employees', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      await loadHrmEmployees();
      pushToast({
        title: editingEmp ? 'Employee Salary & Profile Updated' : 'New Employee Registered',
        message: `${form.fullNameEn} · Gross ETB ${(
          form.basicSalaryEtb +
          form.housingAllowanceEtb +
          form.transportAllowanceEtb
        ).toLocaleString()}`,
        kind: 'success',
      });
    } catch (err) {
      setFormError((err as Error).message);
    }
  };

  const liveGrossSalary =
    Number(form.basicSalaryEtb || 0) +
    Number(form.housingAllowanceEtb || 0) +
    Number(form.transportAllowanceEtb || 0);

  const branches = orgUnits.filter((u) => u.isBranch);

  const columns: GridColumn<Employee>[] = [
    {
      key: 'employeeCode',
      header: 'Employee & Fayda ID',
      sortable: true,
      render: (e) => (
        <div>
          <div className="font-mono-tabular font-semibold text-slate-900">{e.employeeCode}</div>
          <div className="font-mono-tabular text-[11px] text-slate-500">{e.nationalId}</div>
        </div>
      ),
      exportValue: (e) => e.employeeCode,
    },
    {
      key: 'fullNameEn',
      header: dict.org.fullName,
      sortable: true,
      render: (e) => (
        <div>
          <div className="font-medium text-slate-900">{lang === 'am' ? e.fullNameAm : e.fullNameEn}</div>
          <div className="text-[11px] text-slate-500">{e.phone} · {e.email}</div>
        </div>
      ),
      exportValue: (e) => e.fullNameEn,
    },
    {
      key: 'jobTitleEn',
      header: 'Position & Type',
      sortable: true,
      render: (e) => (
        <div>
          <div className="text-slate-800">
            {lang === 'am' ? e.jobTitleAm : e.jobTitleEn} · <span className="font-mono-tabular font-semibold">{e.jobGrade}</span>
          </div>
          <div className="mt-0.5">
            <StatusMarker
              label={e.employmentType}
              tone={e.employmentType === 'Permanent' ? 'success' : e.employmentType === 'Contract' ? 'info' : 'warning'}
              icon={e.employmentType === 'Permanent' ? 'check' : 'clock'}
            />
          </div>
        </div>
      ),
      exportValue: (e) => `${e.jobTitleEn} (${e.jobGrade}) - ${e.employmentType}`,
    },
    {
      key: 'branchNameEn',
      header: dict.org.branch,
      sortable: true,
      render: (e) => (
        <div>
          <div className="text-slate-800">{lang === 'am' ? e.branchNameAm : e.branchNameEn}</div>
          <div className="text-[11px] text-slate-500 truncate max-w-[180px]">{e.orgUnitNameEn}</div>
        </div>
      ),
      exportValue: (e) => e.branchNameEn,
    },
    {
      key: 'basicSalaryEtb',
      header: 'Basic + Allowances',
      align: 'right',
      sortable: true,
      render: (e) => (
        <div className="font-mono-tabular text-xs text-slate-700">
          <div>Basic: {e.basicSalaryEtb.toLocaleString()}</div>
          <div className="text-[11px] text-slate-500">
            +{(e.housingAllowanceEtb + e.transportAllowanceEtb).toLocaleString()} allow.
          </div>
        </div>
      ),
      exportValue: (e) => e.basicSalaryEtb,
    },
    {
      key: 'grossSalaryEtb',
      header: 'Gross Salary (ETB)',
      align: 'right',
      sortable: true,
      render: (e) => (
        <div>
          <div className="font-mono-tabular text-sm font-bold text-emerald-700">
            ETB {e.grossSalaryEtb.toLocaleString()}
          </div>
          <div className="font-mono-tabular text-[10px] text-slate-400">CBE {e.bankAccount.slice(-6)}</div>
        </div>
      ),
      exportValue: (e) => e.grossSalaryEtb,
    },
    {
      key: 'hireDateGc',
      header: 'Hire Date',
      defaultHidden: true,
      render: (e) => <DualDateText gcDate={e.hireDateGc} />,
      exportValue: (e) => e.hireDateGc,
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (e) => (
        <PermissionGuard module="MiniHrm" action="Update">
          <button
            type="button"
            onClick={() => openEditModal(e)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40 whitespace-nowrap"
          >
            <Edit3 className="h-3 w-3" />
            Edit / Salary
          </button>
        </PermissionGuard>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.hrm.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{dict.hrm.subtitle}</p>
        </div>

        <PermissionGuard module="MiniHrm" action="Create">
          <button
            type="button"
            onClick={openRegisterModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {dict.hrm.registerEmployee}
          </button>
        </PermissionGuard>
      </div>

      {/* Pastel HRM & Payroll KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#C9EED9] bg-[#E9F9F0] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>{dict.hrm.totalPayroll}</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-xl font-bold text-emerald-700">
            ETB {(summary.totalPayrollEtb / 1_000_000).toFixed(2)}M
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700">
            {totalCount.toLocaleString()} Filtered Staff
          </div>
        </div>

        <div className="rounded-xl border border-[#C5EFEA] bg-[#E5FAF8] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Average Gross Salary</span>
            <BadgeDollarSign className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-xl font-bold text-teal-700">
            ETB {summary.avgGrossSalaryEtb.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-teal-700">Basic + Housing + Transport</div>
        </div>

        <div className="rounded-xl border border-[#D3E2FE] bg-[#EEF4FF] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Permanent Staff</span>
            <UserCheck className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-xl font-bold text-blue-700">
            {summary.permanentCount.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-blue-700">Full Civil Service Tenure</div>
        </div>

        <div className="rounded-xl border border-[#F8E2B4] bg-[#FEF7E6] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Contract & Probation</span>
            <Building2 className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-xl font-bold text-amber-700">
            {summary.probationOrContractCount.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-amber-700">Review & Onboarding Cohort</div>
        </div>
      </div>

      {/* Server-Side Employee & Salary DataGrid */}
      <EnterpriseDataGrid
        rows={employees}
        columns={columns}
        rowKey={(e) => e.id}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        sortField={sortField}
        sortDir={sortDir}
        onSortChange={(f, d) => {
          setSortField(f);
          setSortDir(d);
        }}
        loading={loading}
        canExport={can('MiniHrm', 'Export')}
        canPrint={can('MiniHrm', 'Print')}
        onExportCsv={() => {
          const qs = new URLSearchParams();
          if (search) qs.set('search', search);
          if (branchFilter) qs.set('branchId', branchFilter);
          downloadWithAuth(`/api/hrm/employees/export?${qs.toString()}`, 'hrm_employee_salary_registry.csv').catch(
            (err) => pushToast({ title: 'Export Error', message: err.message, kind: 'error' })
          );
        }}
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

            <select
              aria-label="Filter by Branch"
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">{dict.common.allBranches}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {lang === 'am' ? b.nameAm : b.nameEn}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Employment Type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">All Employment Types</option>
              <option value="Permanent">Permanent</option>
              <option value="Contract">Contract</option>
              <option value="Probation">Probation</option>
            </select>
          </div>
        }
      />

      {/* Register / Edit Employee & Salary Popup */}
      <EnterprisePopup
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEmp ? dict.hrm.editEmployee : dict.hrm.registerEmployee}
        subtitle={editingEmp ? `${editingEmp.employeeCode} · ${editingEmp.orgUnitNameEn}` : 'Auto-provisions employee directory, payroll & RBAC account'}
        size="xl"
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
              onClick={saveEmployee}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              {dict.common.save}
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

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.org.employeeCode}</label>
              <input
                type="text"
                disabled={Boolean(editingEmp)}
                value={form.employeeCode}
                onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                placeholder="Auto-generated if blank"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs uppercase disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Full Name (English) *</label>
              <input
                type="text"
                value={form.fullNameEn}
                onChange={(e) => setForm({ ...form, fullNameEn: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Full Name (Amharic)</label>
              <input
                type="text"
                value={form.fullNameAm}
                onChange={(e) => setForm({ ...form, fullNameAm: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.hrm.phone}</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Corporate Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@epss.gov.et"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value as 'Male' | 'Female' })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.hrm.nationalId}</label>
              <input
                type="text"
                value={form.nationalId}
                onChange={(e) => setForm({ ...form, nationalId: e.target.value })}
                placeholder="FAYDA-..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.hrm.bankAccount}</label>
              <input
                type="text"
                value={form.bankAccount}
                onChange={(e) => setForm({ ...form, bankAccount: e.target.value })}
                placeholder="1000..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular"
              />
            </div>

            <div>
              <DualDateInput
                label="Hire Date"
                valueGc={form.hireDateGc}
                onChangeGc={(gc) => setForm({ ...form, hireDateGc: gc })}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Assigned Org Unit / Branch *</label>
              <select
                disabled={Boolean(editingEmp)}
                value={form.orgUnitId}
                onChange={(e) => setForm({ ...form, orgUnitId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:bg-slate-100"
              >
                {orgUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    [T{u.tier}] {u.code} — {lang === 'am' ? u.nameAm : u.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.org.jobTitle} *</label>
              <input
                type="text"
                value={form.jobTitleEn}
                onChange={(e) => setForm({ ...form, jobTitleEn: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">{dict.org.jobGrade}</label>
                <select
                  value={form.jobGrade}
                  onChange={(e) => setForm({ ...form, jobGrade: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {['G-09', 'G-10', 'G-11', 'G-12', 'G-13', 'G-14', 'G-15', 'G-16', 'G-17'].map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">{dict.hrm.employmentType}</label>
                <select
                  value={form.employmentType}
                  onChange={(e) =>
                    setForm({ ...form, employmentType: e.target.value as Employee['employmentType'] })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="Permanent">Permanent</option>
                  <option value="Contract">Contract</option>
                  <option value="Probation">Probation</option>
                </select>
              </div>
            </div>
          </div>

          {/* Salary & Allowances Calculator Box */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                Monthly Compensation & Allowances (ETB)
              </span>
              <span className="font-mono-tabular text-sm font-bold text-emerald-700">
                {dict.hrm.grossSalary}: ETB {liveGrossSalary.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">{dict.hrm.basicSalary} *</label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={form.basicSalaryEtb}
                  onChange={(e) => setForm({ ...form, basicSalaryEtb: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-tabular font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">{dict.hrm.housingAllowance}</label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={form.housingAllowanceEtb}
                  onChange={(e) => setForm({ ...form, housingAllowanceEtb: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">{dict.hrm.transportAllowance}</label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={form.transportAllowanceEtb}
                  onChange={(e) => setForm({ ...form, transportAllowanceEtb: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-tabular"
                />
              </div>
            </div>
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
