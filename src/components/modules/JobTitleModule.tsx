import React, { useCallback, useEffect, useState } from 'react';
import { Briefcase, Edit3, Layers, Plus, Search, Users } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { JobTitleDefinition } from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface JobTitleResponse {
  items: JobTitleDefinition[];
  totalCount: number;
  categories: string[];
  grades: string[];
  summary: {
    totalTitles: number;
    activeTitles: number;
    totalIncumbents: number;
    avgMinSalaryEtb: number;
  };
}

export const JobTitleModule: React.FC = () => {
  const { dict, lang, can, pushToast } = useAdmin();

  const [items, setItems] = useState<JobTitleDefinition[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [grades, setGrades] = useState<string[]>([]);
  const [summary, setSummary] = useState({
    totalTitles: 0,
    activeTitles: 0,
    totalIncumbents: 0,
    avgMinSalaryEtb: 0,
  });
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JobTitleDefinition | null>(null);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    code: '',
    titleEn: '',
    titleAm: '',
    jobGrade: 'G-11',
    categoryEn: 'Supply Chain & Operations',
    categoryAm: 'አቅርቦት ሰንሰለት እና ኦፕሬሽን',
    minSalaryEtb: 14700,
    maxSalaryEtb: 18900,
    descriptionEn: '',
    active: true,
  });

  const loadJobTitles = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (gradeFilter) qs.set('grade', gradeFilter);
      if (categoryFilter) qs.set('category', categoryFilter);
      const res = await apiRequest<JobTitleResponse>(`/api/hrm/job-titles?${qs.toString()}`);
      setItems(Array.isArray(res?.items) ? res.items : []);
      setCategories(Array.isArray(res?.categories) ? res.categories : []);
      setGrades(Array.isArray(res?.grades) ? res.grades : []);
      if (res?.summary) setSummary(res.summary);
    } catch (err) {
      pushToast({ title: 'Job Title Load Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [search, gradeFilter, categoryFilter, pushToast]);

  useEffect(() => {
    loadJobTitles();
  }, [loadJobTitles]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: '',
      titleEn: '',
      titleAm: '',
      jobGrade: 'G-11',
      categoryEn: 'Supply Chain & Operations',
      categoryAm: 'አቅርቦት ሰንሰለት እና ኦፕሬሽን',
      minSalaryEtb: 14700,
      maxSalaryEtb: 18900,
      descriptionEn: '',
      active: true,
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (jt: JobTitleDefinition) => {
    setEditing(jt);
    setForm({
      code: jt.code,
      titleEn: jt.titleEn,
      titleAm: jt.titleAm,
      jobGrade: jt.jobGrade,
      categoryEn: jt.categoryEn,
      categoryAm: jt.categoryAm,
      minSalaryEtb: jt.minSalaryEtb,
      maxSalaryEtb: jt.maxSalaryEtb,
      descriptionEn: jt.descriptionEn || '',
      active: jt.active,
    });
    setFormError('');
    setModalOpen(true);
  };

  const saveJobTitle = async () => {
    if (!form.titleEn.trim() || !form.jobGrade.trim()) {
      setFormError(dict.common.requiredField);
      return;
    }
    if (form.minSalaryEtb <= 0 || form.maxSalaryEtb < form.minSalaryEtb) {
      setFormError('Maximum salary (ETB) must be greater than or equal to positive minimum salary.');
      return;
    }
    try {
      if (editing) {
        await apiRequest(`/api/hrm/job-titles/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiRequest('/api/hrm/job-titles', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      await loadJobTitles();
      pushToast({
        title: editing ? 'Job Title Updated' : 'Job Title Created',
        message: `${form.titleEn} (${form.jobGrade}) saved and audited.`,
        kind: 'success',
      });
    } catch (err) {
      setFormError((err as Error).message);
    }
  };

  const paged = items.slice((page - 1) * 15, page * 15);

  const columns: GridColumn<JobTitleDefinition>[] = [
    {
      key: 'code',
      header: dict.jobTitles.code,
      render: (jt) => <span className="font-mono-tabular font-semibold text-emerald-700">{jt.code}</span>,
      exportValue: (jt) => jt.code,
    },
    {
      key: 'titleEn',
      header: dict.org.jobTitle,
      render: (jt) => (
        <div>
          <div className="font-medium text-slate-900">{lang === 'am' ? jt.titleAm : jt.titleEn}</div>
          {jt.descriptionEn && <div className="max-w-sm truncate text-[11px] text-slate-500">{jt.descriptionEn}</div>}
        </div>
      ),
      exportValue: (jt) => `${jt.titleEn} / ${jt.titleAm}`,
    },
    {
      key: 'jobGrade',
      header: dict.org.jobGrade,
      render: (jt) => <span className="font-mono-tabular font-semibold text-slate-800">{jt.jobGrade}</span>,
      exportValue: (jt) => jt.jobGrade,
    },
    {
      key: 'categoryEn',
      header: dict.jobTitles.category,
      render: (jt) => <span className="text-slate-700">{lang === 'am' ? jt.categoryAm : jt.categoryEn}</span>,
      exportValue: (jt) => jt.categoryEn,
    },
    {
      key: 'minSalaryEtb',
      header: dict.jobTitles.salaryBand,
      align: 'right',
      render: (jt) => (
        <span className="font-mono-tabular text-xs font-medium text-slate-800">
          ETB {jt.minSalaryEtb.toLocaleString()} – {jt.maxSalaryEtb.toLocaleString()}
        </span>
      ),
      exportValue: (jt) => `${jt.minSalaryEtb}-${jt.maxSalaryEtb}`,
    },
    {
      key: 'incumbentCount',
      header: dict.jobTitles.incumbents,
      align: 'right',
      render: (jt) => (
        <span className="font-mono-tabular font-bold text-slate-900">{jt.incumbentCount.toLocaleString()}</span>
      ),
      exportValue: (jt) => jt.incumbentCount,
    },
    {
      key: 'active',
      header: dict.common.status,
      render: (jt) => (
        <StatusMarker
          label={jt.active ? dict.common.active : dict.common.inactive}
          tone={jt.active ? 'success' : 'neutral'}
          icon={jt.active ? 'check' : 'neutral'}
        />
      ),
      exportValue: (jt) => (jt.active ? 'Active' : 'Inactive'),
    },
    {
      key: 'updatedAtGc',
      header: 'Updated',
      defaultHidden: true,
      render: (jt) => <DualDateText gcDate={jt.updatedAtGc} />,
      exportValue: (jt) => jt.updatedAtGc,
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (jt) => (
        <PermissionGuard module="JobTitle" action="Update">
          <button
            type="button"
            onClick={() => openEdit(jt)}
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
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.jobTitles.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{dict.jobTitles.subtitle}</p>
        </div>

        <PermissionGuard module="JobTitle" action="Create">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {dict.jobTitles.addTitle}
          </button>
        </PermissionGuard>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Catalog Job Titles</span>
            <Briefcase className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-950">{summary.totalTitles}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">{summary.activeTitles} Active Positions</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Assigned Incumbents</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-700">
            {summary.totalIncumbents.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Across 19 Branches & HQ</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Distinct Grades</span>
            <Layers className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-950">{grades.length}</div>
          <div className="mt-0.5 text-[11px] text-slate-500">Civil Service Classification</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Avg Base Floor</span>
            <Briefcase className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-slate-950">
            ETB {summary.avgMinSalaryEtb.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Monthly Minimum Scale</div>
        </div>
      </div>

      <EnterpriseDataGrid
        rows={paged}
        columns={columns}
        rowKey={(jt) => jt.id}
        totalCount={items.length}
        page={page}
        pageSize={15}
        onPageChange={setPage}
        onPageSizeChange={() => {}}
        loading={loading}
        canExport={can('JobTitle', 'Export')}
        canPrint={can('JobTitle', 'Print')}
        exportFilename="job_title_catalog"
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
              aria-label="Filter by Grade"
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">All Grades</option>
              {grades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">All Job Families</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <EnterprisePopup
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? dict.jobTitles.editTitle : dict.jobTitles.addTitle}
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
              onClick={saveJobTitle}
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
            <label className="block text-xs font-medium text-slate-700">{dict.jobTitles.code}</label>
            <input
              type="text"
              disabled={Boolean(editing)}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="Auto-generated if blank"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs uppercase disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.org.jobGrade} *</label>
            <select
              value={form.jobGrade}
              onChange={(e) => setForm({ ...form, jobGrade: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              {['G-09', 'G-10', 'G-11', 'G-12', 'G-13', 'G-14', 'G-15', 'G-16', 'G-17', 'G-18'].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.jobTitles.titleEn} *</label>
            <input
              type="text"
              value={form.titleEn}
              onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.jobTitles.titleAm}</label>
            <input
              type="text"
              value={form.titleAm}
              onChange={(e) => setForm({ ...form, titleAm: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.jobTitles.category} (EN)</label>
            <input
              type="text"
              value={form.categoryEn}
              onChange={(e) => setForm({ ...form, categoryEn: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.jobTitles.category} (AM)</label>
            <input
              type="text"
              value={form.categoryAm}
              onChange={(e) => setForm({ ...form, categoryAm: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Min Basic Salary (ETB) *</label>
            <input
              type="number"
              min={1000}
              step={100}
              value={form.minSalaryEtb}
              onChange={(e) => setForm({ ...form, minSalaryEtb: Number(e.target.value) })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-tabular text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Max Basic Salary (ETB) *</label>
            <input
              type="number"
              min={1000}
              step={100}
              value={form.maxSalaryEtb}
              onChange={(e) => setForm({ ...form, maxSalaryEtb: Number(e.target.value) })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-tabular text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Role Description</label>
            <textarea
              rows={2}
              value={form.descriptionEn}
              onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="accent-emerald-600"
            />
            <span>Active in Job Catalog</span>
          </label>
        </div>
      </EnterprisePopup>
    </div>
  );
};
