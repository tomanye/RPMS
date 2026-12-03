import React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { AdminNavKey, ExecutiveDashboardPayload } from '../../types/admin';
import { DashboardWidget, downloadChartCsv } from './DashboardWidget';

export const ApprovalWorkflowTrend: React.FC<{
  data: ExecutiveDashboardPayload['approvalWorkflowTrend'];
  loading?: boolean;
  onNavigate: (mod: AdminNavKey) => void;
}> = ({ data, loading, onNavigate }) => {
  const { lang, dict } = useAdmin();

  return (
    <DashboardWidget
      title={lang === 'am' ? 'የማጽደቅ የሥራ ፍሰት አዝማሚያ' : 'Approval Workflow Trend'}
      subtitle={
        lang === 'am'
          ? 'የቀረቡ፣ የጸደቁ፣ ውድቅ የተደረጉ እና በመጠባበቅ ላይ ያሉ ጥያቄዎች'
          : 'Submitted, approved, rejected & pending administrative workflow volume over time'
      }
      icon={<TrendingUp className="h-4 w-4" />}
      loading={loading}
      isEmpty={!data || data.length === 0}
      exportLabel={dict.execDashboard.exportCsv}
      onExportCsv={() =>
        downloadChartCsv(
          'approval_workflow_trend',
          ['Period', 'Submitted', 'Approved', 'Rejected', 'Pending'],
          data.map((d) => [d.period, d.submitted, d.approved, d.rejected, d.pending])
        )
      }
    >
      <div className="h-72 w-full cursor-pointer" onClick={() => onNavigate('Audit')}>
        <ResponsiveContainer width="100%" height={275}>
          <LineChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748B' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
            <Tooltip
              contentStyle={{
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Line
              type="monotone"
              dataKey="submitted"
              name="Submitted"
              stroke="#0EA5E9"
              strokeWidth={2.5}
              dot={{ r: 3.5 }}
            />
            <Line
              type="monotone"
              dataKey="approved"
              name="Approved"
              stroke="#10B981"
              strokeWidth={2.5}
              dot={{ r: 3.5 }}
            />
            <Line
              type="monotone"
              dataKey="pending"
              name="Pending"
              stroke="#F59E0B"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
            <Line
              type="monotone"
              dataKey="rejected"
              name="Rejected"
              stroke="#EF4444"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </DashboardWidget>
  );
};
