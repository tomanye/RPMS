import React from 'react';
import { AlertCircle, Download, Inbox } from 'lucide-react';

export interface DashboardWidgetProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  headerRight?: React.ReactNode;
  loading?: boolean;
  error?: string;
  isEmpty?: boolean;
  emptyLabel?: string;
  onExportCsv?: () => void;
  exportLabel?: string;
  children: React.ReactNode;
}

export const DashboardWidget: React.FC<DashboardWidgetProps> = ({
  title,
  subtitle,
  icon,
  headerRight,
  loading = false,
  error,
  isEmpty = false,
  emptyLabel = 'No metrics available for the selected scope.',
  onExportCsv,
  exportLabel = 'CSV',
  children,
}) => {
  return (
    <section className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4">
        <div className="flex items-start gap-2.5">
          {icon && (
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              {icon}
            </div>
          )}
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerRight}
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap"
            >
              <Download className="h-3 w-3" />
              {exportLabel}
            </button>
          )}
        </div>
      </div>

      {error ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50/70 p-4 text-center">
          <AlertCircle className="h-6 w-6 text-red-600" />
          <p className="text-xs font-medium text-red-800">{error}</p>
        </div>
      ) : loading ? (
        <div className="flex h-64 animate-pulse flex-col justify-between rounded-lg bg-slate-50 p-4">
          <div className="h-4 w-1/3 rounded bg-slate-200" />
          <div className="grid grid-cols-6 items-end gap-3 pt-6">
            <div className="h-24 rounded bg-slate-200" />
            <div className="h-36 rounded bg-slate-200" />
            <div className="h-28 rounded bg-slate-200" />
            <div className="h-44 rounded bg-slate-200" />
            <div className="h-32 rounded bg-slate-200" />
            <div className="h-40 rounded bg-slate-200" />
          </div>
        </div>
      ) : isEmpty ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center">
          <Inbox className="h-6 w-6 text-slate-400" />
          <p className="text-xs text-slate-500">{emptyLabel}</p>
        </div>
      ) : (
        <div className="w-full">{children}</div>
      )}
    </section>
  );
};

export function downloadChartCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
