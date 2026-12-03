import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Layers } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { ExecutiveDashboardPayload } from '../../types/admin';
import { DashboardWidget, downloadChartCsv } from './DashboardWidget';

export interface HierarchyDrillCrumb {
  id: string;
  label: string;
}

const TREEMAP_PALETTE = ['#059669', '#10B981', '#0D9488', '#0284C7', '#6366F1', '#8B5CF6'];

export const HierarchyHeadcountChart: React.FC<{
  data: ExecutiveDashboardPayload['hierarchyHeadcount'];
  trail: HierarchyDrillCrumb[];
  loading?: boolean;
  onDrillDown: (unitId: string, label: string) => void;
  onDrillUp: () => void;
  onResetRoot: () => void;
}> = ({ data, trail, loading, onDrillDown, onDrillUp, onResetRoot }) => {
  const { lang, dict } = useAdmin();
  const [viewMode, setViewMode] = useState<'bar' | 'treemap'>('bar');

  const chartRows = data.map((d) => ({
    ...d,
    displayName: (lang === 'am' ? d.nameAm : d.nameEn).slice(0, 22),
  }));

  return (
    <DashboardWidget
      title={lang === 'am' ? 'ባለ 8-ደረጃ የሰው ሀብት ስርጭት' : 'Organizational Hierarchy Headcount'}
      subtitle={
        lang === 'am'
          ? 'ወደ ንዑስ ክፍሎች እና ቅርንጫፎች ለመግባት አሞሌውን ይጫኑ'
          : 'Click any organizational unit with sub-units to drill down across tiers 1–8'
      }
      icon={<Layers className="h-4 w-4" />}
      loading={loading}
      isEmpty={!data || data.length === 0}
      exportLabel={dict.execDashboard.exportCsv}
      onExportCsv={() =>
        downloadChartCsv(
          'hierarchy_headcount',
          ['Code', 'Unit Name', 'Tier', 'Employee Count', 'Share %'],
          data.map((d) => [d.code, d.nameEn, d.tier, d.employeeCount, d.percentage])
        )
      }
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          {trail.length > 0 && (
            <>
              <button
                type="button"
                onClick={onDrillUp}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
              >
                <ArrowLeft className="h-3 w-3" />
                {dict.execDashboard.drillUp}
              </button>
              <button
                type="button"
                onClick={onResetRoot}
                className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:text-emerald-700"
              >
                {dict.execDashboard.drillRoot}
              </button>
            </>
          )}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode('bar')}
              className={`rounded-md px-2 py-0.5 font-medium ${
                viewMode === 'bar' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'
              }`}
            >
              Bar
            </button>
            <button
              type="button"
              onClick={() => setViewMode('treemap')}
              className={`rounded-md px-2 py-0.5 font-medium ${
                viewMode === 'treemap' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'
              }`}
            >
              Treemap
            </button>
          </div>
        </div>
      }
    >
      {trail.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
          <span>{dict.execDashboard.drillRoot}</span>
          {trail.map((c) => (
            <React.Fragment key={c.id}>
              <span>/</span>
              <span className="font-semibold text-emerald-700">{c.label}</span>
            </React.Fragment>
          ))}
        </div>
      )}

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height={275}>
          {viewMode === 'bar' ? (
            <BarChart data={chartRows} margin={{ top: 10, right: 14, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="code"
                tick={{ fontSize: 11, fill: '#475569' }}
                interval={0}
                angle={chartRows.length > 6 ? -20 : 0}
                textAnchor={chartRows.length > 6 ? 'end' : 'middle'}
              />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
              <Tooltip
                formatter={(value: unknown, _name: unknown, item: { payload?: { nameEn?: string; percentage?: number; tier?: number } }) => [
                  `${Number(value).toLocaleString()} staff (${item?.payload?.percentage ?? 0}%)`,
                  `[T${item?.payload?.tier ?? ''}] ${item?.payload?.nameEn ?? ''}`,
                ]}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="employeeCount"
                name="Headcount"
                fill="#059669"
                radius={[4, 4, 0, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const row = entry as unknown as ExecutiveDashboardPayload['hierarchyHeadcount'][number];
                  if (row?.hasChildren) {
                    onDrillDown(row.id, lang === 'am' ? row.nameAm : row.nameEn);
                  }
                }}
              />
            </BarChart>
          ) : (
            <Treemap
              data={chartRows
                .filter((r) => r.employeeCount > 0)
                .map((r, i) => ({
                  name: `${r.code} (${r.employeeCount})`,
                  size: r.employeeCount,
                  fill: TREEMAP_PALETTE[i % TREEMAP_PALETTE.length],
                  id: r.id,
                  hasChildren: r.hasChildren,
                  label: lang === 'am' ? r.nameAm : r.nameEn,
                }))}
              dataKey="size"
              stroke="#ffffff"
              fill="#10B981"
              onClick={(node) => {
                const payload = node as unknown as { id?: string; hasChildren?: boolean; label?: string };
                if (payload?.id && payload.hasChildren && payload.label) {
                  onDrillDown(payload.id, payload.label);
                }
              }}
            />
          )}
        </ResponsiveContainer>
      </div>
    </DashboardWidget>
  );
};
