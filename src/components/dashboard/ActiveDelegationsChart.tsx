import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { UserCheck } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { AdminNavKey, ExecutiveDashboardPayload } from '../../types/admin';
import { DashboardWidget, downloadChartCsv } from './DashboardWidget';

export const ActiveDelegationsChart: React.FC<{
  data: ExecutiveDashboardPayload['delegationsTimeline'];
  loading?: boolean;
  onNavigate: (mod: AdminNavKey) => void;
}> = ({ data, loading, onNavigate }) => {
  const { lang, dict } = useAdmin();
  const [chartType, setChartType] = useState<'bar' | 'area'>('bar');

  return (
    <DashboardWidget
      title={lang === 'am' ? 'ንቁ እና በሂደት ላይ ያሉ ውክልናዎች' : 'Active Delegations Overview'}
      subtitle={
        lang === 'am'
          ? 'ንቁ፣ በመጠባበቅ ላይ፣ ጊዜው ያለፈ እና የተነሱ ውክልናዎች (ለዝርዝር ይጫኑ)'
          : 'Active, pending, expired & revoked acting authorities (click chart to open Delegations)'
      }
      icon={<UserCheck className="h-4 w-4" />}
      loading={loading}
      isEmpty={!data || data.length === 0}
      exportLabel={dict.execDashboard.exportCsv}
      onExportCsv={() =>
        downloadChartCsv(
          'active_delegations_overview',
          ['Period', 'Active', 'Pending', 'Expired', 'Revoked'],
          data.map((d) => [d.period, d.active, d.pending, d.expired, d.revoked])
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
            onClick={() => setChartType('area')}
            className={`rounded-md px-2 py-0.5 font-medium ${
              chartType === 'area' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'
            }`}
          >
            Area
          </button>
        </div>
      }
    >
      <div className="h-72 w-full cursor-pointer" onClick={() => onNavigate('Delegation')}>
        <ResponsiveContainer width="100%" height={275}>
          {chartType === 'bar' ? (
            <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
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
              <Bar dataKey="active" name="Active" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pending" name="Pending Approval" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expired" name="Expired" fill="#94A3B8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="revoked" name="Revoked" fill="#EF4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          ) : (
            <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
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
              <Area
                type="monotone"
                dataKey="active"
                name="Active"
                stroke="#10B981"
                fill="#A7F3D0"
                fillOpacity={0.55}
              />
              <Area
                type="monotone"
                dataKey="pending"
                name="Pending"
                stroke="#F59E0B"
                fill="#FDE68A"
                fillOpacity={0.45}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </DashboardWidget>
  );
};
