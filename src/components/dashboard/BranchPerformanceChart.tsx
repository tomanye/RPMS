import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Building2 } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { AdminNavKey, ExecutiveDashboardPayload } from '../../types/admin';
import { DashboardWidget, downloadChartCsv } from './DashboardWidget';

export const BranchPerformanceChart: React.FC<{
  data: ExecutiveDashboardPayload['branchComparison'];
  loading?: boolean;
  onNavigate: (mod: AdminNavKey) => void;
}> = ({ data, loading, onNavigate }) => {
  const { lang, dict } = useAdmin();

  return (
    <DashboardWidget
      title={lang === 'am' ? 'የቅርንጫፎች የአፈጻጸም ንጽጽር' : 'Branch Performance & Governance Comparison'}
      subtitle={
        lang === 'am'
          ? 'በ19 ቅርንጫፎች የBSC KPI ውጤት (%)፣ በመጠባበቅ ላይ ያሉ እና ንቁ ውክልናዎች'
          : 'KPI Scorecard %, Pending Approvals & Active Delegations across branches'
      }
      icon={<Building2 className="h-4 w-4" />}
      loading={loading}
      isEmpty={!data || data.length === 0}
      exportLabel={dict.execDashboard.exportCsv}
      onExportCsv={() =>
        downloadChartCsv(
          'branch_performance_comparison',
          ['Branch Code', 'Branch Name', 'KPI Score %', 'Pending Approvals', 'Active Delegations', 'Headcount'],
          data.map((b) => [
            b.branchCode,
            b.branchNameEn,
            b.kpiScore,
            b.pendingApprovals,
            b.activeDelegations,
            b.headcount,
          ])
        )
      }
    >
      <div className="h-72 w-full cursor-pointer" onClick={() => onNavigate('BalancedScorecard')}>
        <ResponsiveContainer width="100%" height={275}>
          <BarChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis
              dataKey="branchCode"
              tick={{ fontSize: 11, fill: '#475569' }}
              interval={0}
              angle={data.length > 7 ? -20 : 0}
              textAnchor={data.length > 7 ? 'end' : 'middle'}
            />
            <YAxis yAxisId="score" domain={[0, 110]} tick={{ fontSize: 11, fill: '#059669' }} />
            <YAxis yAxisId="count" orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
            <Tooltip
              contentStyle={{
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Bar yAxisId="score" dataKey="kpiScore" name="KPI Score %" fill="#10B981" radius={[4, 4, 0, 0]} />
            <Bar
              yAxisId="count"
              dataKey="pendingApprovals"
              name="Pending Approvals"
              fill="#F59E0B"
              radius={[4, 4, 0, 0]}
            />
            <Bar
              yAxisId="count"
              dataKey="activeDelegations"
              name="Active Delegations"
              fill="#0EA5E9"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </DashboardWidget>
  );
};
