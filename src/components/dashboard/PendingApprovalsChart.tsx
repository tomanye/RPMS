import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { AdminNavKey, ExecutiveDashboardPayload } from '../../types/admin';
import { DashboardWidget, downloadChartCsv } from './DashboardWidget';

const PIE_COLORS = ['#F59E0B', '#EF4444', '#0EA5E9', '#10B981'];

export const PendingApprovalsChart: React.FC<{
  data: ExecutiveDashboardPayload['pendingApprovalsByLevel'];
  loading?: boolean;
  onNavigate: (mod: AdminNavKey) => void;
}> = ({ data, loading, onNavigate }) => {
  const { lang, dict } = useAdmin();
  const [chartType, setChartType] = useState<'bar' | 'donut'>('bar');

  const totalPending = data.reduce((s, d) => s + d.pending + d.overdue, 0);

  return (
    <DashboardWidget
      title={lang === 'am' ? 'በመጠባበቅ ላይ ያሉ የማጽደቅ ሥራዎች' : 'Pending Approvals Breakdown'}
      subtitle={
        lang === 'am'
          ? 'በድርጅት ደረጃ እና ጊዜያቸው ያለፈባቸው ማጽደቂያዎች'
          : 'By approval level & overdue status (click segment to review queue)'
      }
      icon={<Clock className="h-4 w-4" />}
      loading={loading}
      isEmpty={!data || data.length === 0 || totalPending === 0}
      emptyLabel={lang === 'am' ? 'በመጠባበቅ ላይ ያለ ማጽደቂያ የለም' : 'All approval queues are clear for this scope.'}
      exportLabel={dict.execDashboard.exportCsv}
      onExportCsv={() =>
        downloadChartCsv(
          'pending_approvals_breakdown',
          ['Level', 'Approver Role', 'Pending', 'Overdue'],
          data.map((d) => [d.level, d.approverRole, d.pending, d.overdue])
        )
      }
      headerRight={
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setChartType('bar')}
            className={`rounded-md px-2 py-0.5 font-medium ${
              chartType === 'bar' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'
            }`}
          >
            Bar
          </button>
          <button
            type="button"
            onClick={() => setChartType('donut')}
            className={`rounded-md px-2 py-0.5 font-medium ${
              chartType === 'donut' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'
            }`}
          >
            Donut
          </button>
        </div>
      }
    >
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height={275}>
          {chartType === 'bar' ? (
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 8, right: 18, left: 10, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis
                type="category"
                dataKey="level"
                width={150}
                tick={{ fontSize: 11, fill: '#334155' }}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar
                dataKey="pending"
                name="Pending"
                fill="#F59E0B"
                radius={[0, 4, 4, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const payload = entry as unknown as ExecutiveDashboardPayload['pendingApprovalsByLevel'][number];
                  if (payload?.targetModule) onNavigate(payload.targetModule);
                }}
              />
              <Bar
                dataKey="overdue"
                name="Overdue SLA"
                fill="#EF4444"
                radius={[0, 4, 4, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const payload = entry as unknown as ExecutiveDashboardPayload['pendingApprovalsByLevel'][number];
                  if (payload?.targetModule) onNavigate(payload.targetModule);
                }}
              />
            </BarChart>
          ) : (
            <PieChart>
              <Pie
                data={data.map((d) => ({
                  name: d.level,
                  value: d.pending + d.overdue,
                  targetModule: d.targetModule,
                }))}
                dataKey="value"
                nameKey="name"
                innerRadius={58}
                outerRadius={92}
                paddingAngle={3}
                className="cursor-pointer"
                onClick={(entry) => {
                  const target = (entry as { targetModule?: AdminNavKey })?.targetModule;
                  if (target) onNavigate(target);
                }}
              >
                {data.map((d, idx) => (
                  <Cell key={d.level} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
    </DashboardWidget>
  );
};
