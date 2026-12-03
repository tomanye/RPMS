import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { ExecutiveDashboardPayload } from '../../types/admin';

export interface DashboardFilterState {
  periodId: string;
  branchId: string;
  orgUnitId: string;
  granularity: 'monthly' | 'quarterly' | 'annual';
  startDate: string;
  endDate: string;
}

export const DashboardFilterPanel: React.FC<{
  filters: DashboardFilterState;
  options?: ExecutiveDashboardPayload['filterOptions'];
  onChange: (next: DashboardFilterState) => void;
  onReset: () => void;
}> = ({ filters, options, onChange, onReset }) => {
  const { dict, lang } = useAdmin();

  return (
    <section className="rounded-xl border border-slate-200/90 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <Filter className="h-3.5 w-3.5 text-emerald-600" />
          <span>{dict.execDashboard.title}</span>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-700"
        >
          <RotateCcw className="h-3 w-3" />
          {dict.execDashboard.resetFilters}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div>
          <label className="block text-[11px] font-medium text-slate-500">
            {dict.execDashboard.filterPeriod}
          </label>
          <select
            aria-label={dict.execDashboard.filterPeriod}
            value={filters.periodId}
            onChange={(e) => onChange({ ...filters, periodId: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            {(options?.periods || []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {lang === 'am' ? p.nameAm : p.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500">
            {dict.execDashboard.filterBranch}
          </label>
          <select
            aria-label={dict.execDashboard.filterBranch}
            value={filters.branchId}
            onChange={(e) => onChange({ ...filters, branchId: e.target.value, orgUnitId: '' })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            <option value="">{dict.common.allBranches}</option>
            {(options?.branches || []).map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {lang === 'am' ? b.nameAm : b.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500">
            {dict.execDashboard.filterOrgUnit}
          </label>
          <select
            aria-label={dict.execDashboard.filterOrgUnit}
            value={filters.orgUnitId}
            onChange={(e) => onChange({ ...filters, orgUnitId: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            <option value="">{dict.common.all}</option>
            {(options?.orgUnits || []).map((u) => (
              <option key={u.id} value={u.id}>
                [T{u.tier}] {u.code} — {lang === 'am' ? u.nameAm : u.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500">
            {dict.execDashboard.filterGranularity}
          </label>
          <select
            aria-label={dict.execDashboard.filterGranularity}
            value={filters.granularity}
            onChange={(e) =>
              onChange({
                ...filters,
                granularity: e.target.value as DashboardFilterState['granularity'],
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            <option value="monthly">{lang === 'am' ? 'ወርሃዊ' : 'Monthly'}</option>
            <option value="quarterly">{lang === 'am' ? 'በየሩብ ዓመቱ' : 'Quarterly'}</option>
            <option value="annual">{lang === 'am' ? 'ዓመታዊ' : 'Annual'}</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500">
            {dict.common.startDate}
          </label>
          <input
            type="date"
            aria-label={dict.common.startDate}
            value={filters.startDate}
            onChange={(e) => onChange({ ...filters, startDate: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-mono-tabular"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500">
            {dict.common.endDate}
          </label>
          <input
            type="date"
            aria-label={dict.common.endDate}
            value={filters.endDate}
            onChange={(e) => onChange({ ...filters, endDate: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-mono-tabular"
          />
        </div>
      </div>
    </section>
  );
};
