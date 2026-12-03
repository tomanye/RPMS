import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { BranchQuarterlyTrendSeries } from '../../types/admin';
import { DashboardWidget, downloadChartCsv } from '../dashboard/DashboardWidget';

const LINE_PALETTE = [
  '#059669',
  '#0284C7',
  '#D97706',
  '#7C3AED',
  '#E11D48',
  '#0D9488',
];

export const BranchQuarterlyTrendsChart: React.FC<{
  branches: BranchQuarterlyTrendSeries[];
  loading?: boolean;
  selectedBranchId?: string;
  onSelectBranch?: (branchId: string) => void;
}> = ({ branches, loading = false, selectedBranchId = '', onSelectBranch }) => {
  const { lang } = useAdmin();
  const [hiddenBranchIds, setHiddenBranchIds] = useState<Set<string>>(new Set());

  const visibleBranches = useMemo(
    () => branches.filter((b) => !hiddenBranchIds.has(b.branchId)),
    [branches, hiddenBranchIds]
  );

  // Transform branch series into Recharts LineChart format: [{ quarter: 'Q1', 'BR-01': 98.1, ... }, ...]
  const quarterlyLineData = useMemo(() => {
    const quarters: { key: 'q1' | 'q2' | 'q3' | 'q4'; label: string }[] = [
      { key: 'q1', label: 'Q1 (Ham–Mes)' },
      { key: 'q2', label: 'Q2 (Tik–Tah)' },
      { key: 'q3', label: 'Q3 (Tir–Meg)' },
      { key: 'q4', label: 'Q4 (Mia–Sen)' },
    ];
    return quarters.map((q) => {
      const point: Record<string, string | number | null> = { quarter: q.label };
      for (const b of visibleBranches) {
        point[b.branchCode] = b[q.key] > 0 ? b[q.key] : null;
      }
      return point;
    });
  }, [visibleBranches]);

  const toggleBranch = (branchId: string) => {
    setHiddenBranchIds((prev) => {
      const next = new Set(prev);
      if (next.has(branchId)) {
        next.delete(branchId);
      } else if (next.size < branches.length - 1) {
        next.add(branchId);
      }
      return next;
    });
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      {/* Chart 1: Quarterly Performance Trends Across Branches */}
      <DashboardWidget
        title={
          lang === 'am'
            ? 'በቅርንጫፎች የሩብ ዓመት አፈጻጸም አዝማሚያ (Q1–Q4)'
            : 'Branch Quarterly Performance Trends (Q1–Q4)'
        }
        subtitle={
          lang === 'am'
            ? 'የእያንዳንዱ ቅርንጫፍ የሩብ ዓመት የውጤት (%) ለውጥ ከ90% መለኪያ ጋር'
            : 'Quarterly weighted achievement (%) by branch vs. 90% enterprise target'
        }
        icon={<TrendingUp className="h-4 w-4" />}
        loading={loading}
        isEmpty={branches.length === 0}
        emptyLabel="No branch quarterly objectives found for this reporting cycle."
        onExportCsv={() =>
          downloadChartCsv(
            'branch_quarterly_performance_trends',
            ['Branch Code', 'Branch Name', 'Q1 %', 'Q2 %', 'Q3 %', 'Q4 %', 'Overall %'],
            branches.map((b) => [
              b.branchCode,
              b.branchNameEn,
              b.q1,
              b.q2,
              b.q3,
              b.q4,
              b.overallScore,
            ])
          )
        }
      >
        {/* Interactive Branch Series Toggles */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {branches.map((b, idx) => {
            const active = !hiddenBranchIds.has(b.branchId);
            const color = LINE_PALETTE[idx % LINE_PALETTE.length];
            return (
              <button
                key={b.branchId}
                type="button"
                onClick={() => toggleBranch(b.branchId)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-slate-300 bg-white text-slate-800'
                    : 'border-slate-200 bg-slate-50 text-slate-400 line-through'
                }`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? color : '#CBD5E1' }}
                />
                <span>
                  {b.branchCode} {b.branchNameEn}
                </span>
              </button>
            );
          })}
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height={275}>
            <LineChart data={quarterlyLineData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="quarter" tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis domain={[65, 115]} tick={{ fontSize: 11, fill: '#64748B' }} unit="%" />
              <Tooltip
                formatter={(value: unknown) => [`${Number(value).toFixed(1)}%`, 'Achievement']}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <ReferenceLine
                y={90}
                stroke="#10B981"
                strokeDasharray="4 4"
                label={{ value: '90% Target', position: 'insideTopRight', fill: '#059669', fontSize: 10 }}
              />
              {visibleBranches.map((b) => {
                const origIdx = branches.findIndex((x) => x.branchId === b.branchId);
                const stroke = LINE_PALETTE[origIdx % LINE_PALETTE.length];
                return (
                  <Line
                    key={b.branchCode}
                    type="monotone"
                    dataKey={b.branchCode}
                    name={`${b.branchCode} (${b.branchNameEn})`}
                    stroke={stroke}
                    strokeWidth={selectedBranchId === b.branchId ? 3.5 : 2.25}
                    dot={{ r: 3.5 }}
                    connectNulls={false}
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </DashboardWidget>

      {/* Chart 2: Objective Fulfillment Rates & At-Risk Objectives Across Branches */}
      <DashboardWidget
        title={
          lang === 'am'
            ? 'በቅርንጫፎች የዓላማ መሟላት መጠን (%)'
            : 'Objective Fulfillment Rates by Branch'
        }
        subtitle={
          lang === 'am'
            ? 'የተሟሉ ዓላማዎች መጠን እና የአፈጻጸም ውጤት (ለማጣራት አሞሌውን ይጫኑ)'
            : 'Fulfillment rate (%) & weighted score across branches (click bar to filter scorecard)'
        }
        icon={<BarChart3 className="h-4 w-4" />}
        loading={loading}
        isEmpty={branches.length === 0}
        emptyLabel="No branch objective fulfillment metrics found for this cycle."
        onExportCsv={() =>
          downloadChartCsv(
            'branch_objective_fulfillment_rates',
            ['Branch Code', 'Branch Name', 'Fulfillment Rate %', 'Overall Score %', 'Fulfilled', 'Total', 'At Risk'],
            branches.map((b) => [
              b.branchCode,
              b.branchNameEn,
              b.fulfillmentRate,
              b.overallScore,
              b.fulfilledCount,
              b.totalObjectives,
              b.atRiskCount,
            ])
          )
        }
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            {selectedBranchId
              ? 'Filtered to selected branch — click active bar again to show all branches'
              : 'Threshold: ≥ 90% achievement or Approved status counts as fulfilled'}
          </span>
          {selectedBranchId && onSelectBranch && (
            <button
              type="button"
              onClick={() => onSelectBranch('')}
              className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 hover:bg-emerald-100"
            >
              Show All Branches
            </button>
          )}
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height={275}>
            <BarChart data={branches} margin={{ top: 10, right: 14, left: -10, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="branchCode" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis domain={[0, 115]} tick={{ fontSize: 11, fill: '#64748B' }} unit="%" />
              <Tooltip
                formatter={(value: unknown, name: unknown) => [
                  `${Number(value).toFixed(1)}%`,
                  String(name),
                ]}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar
                dataKey="fulfillmentRate"
                name="Objective Fulfillment %"
                fill="#10B981"
                radius={[4, 4, 0, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const row = entry as unknown as BranchQuarterlyTrendSeries;
                  if (row?.branchId && onSelectBranch) {
                    onSelectBranch(selectedBranchId === row.branchId ? '' : row.branchId);
                  }
                }}
              />
              <Bar
                dataKey="overallScore"
                name="Weighted BSC Score %"
                fill="#0284C7"
                radius={[4, 4, 0, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const row = entry as unknown as BranchQuarterlyTrendSeries;
                  if (row?.branchId && onSelectBranch) {
                    onSelectBranch(selectedBranchId === row.branchId ? '' : row.branchId);
                  }
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </DashboardWidget>
    </div>
  );
};
