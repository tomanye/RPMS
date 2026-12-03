import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';

export interface GridColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'left' | 'right';
  width?: string;
  defaultHidden?: boolean;
  render: (row: T) => React.ReactNode;
  exportValue?: (row: T) => string | number;
}

interface EnterpriseDataGridProps<T> {
  rows: T[];
  columns: GridColumn<T>[];
  rowKey: (row: T) => string;
  totalCount: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  sortField?: string;
  sortDir?: 'asc' | 'desc';
  onSortChange?: (field: string, dir: 'asc' | 'desc') => void;
  loading?: boolean;
  selectable?: boolean;
  selectedKeys?: Set<string>;
  onSelectionChange?: (keys: Set<string>) => void;
  onExportCsv?: () => void;
  exportFilename?: string;
  canExport?: boolean;
  canPrint?: boolean;
  toolbarExtra?: React.ReactNode;
  emptyAction?: React.ReactNode;
}

function escapeCsv(v: unknown): string {
  const s = String(v ?? '');
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function EnterpriseDataGrid<T>({
  rows,
  columns,
  rowKey,
  totalCount,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  sortField,
  sortDir = 'asc',
  onSortChange,
  loading = false,
  selectable = false,
  selectedKeys,
  onSelectionChange,
  onExportCsv,
  exportFilename = 'export',
  canExport = true,
  canPrint = true,
  toolbarExtra,
  emptyAction,
}: EnterpriseDataGridProps<T>) {
  const { dict } = useAdmin();
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(
    () => new Set(columns.filter((c) => c.defaultHidden).map((c) => c.key))
  );
  const [chooserOpen, setChooserOpen] = useState(false);

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenCols.has(c.key)),
    [columns, hiddenCols]
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const allPageSelected =
    selectable &&
    rows.length > 0 &&
    rows.every((r) => selectedKeys?.has(rowKey(r)));

  const toggleAllOnPage = () => {
    if (!onSelectionChange || !selectedKeys) return;
    const next = new Set(selectedKeys);
    if (allPageSelected) {
      for (const r of rows) next.delete(rowKey(r));
    } else {
      for (const r of rows) next.add(rowKey(r));
    }
    onSelectionChange(next);
  };

  const toggleRow = (key: string) => {
    if (!onSelectionChange || !selectedKeys) return;
    const next = new Set(selectedKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onSelectionChange(next);
  };

  const exportVisibleExcel = () => {
    const exportCols = visibleColumns.filter((c) => c.exportValue);
    const headers = exportCols.map((c) => c.header);
    const body = rows.map((r) => exportCols.map((c) => c.exportValue!(r)));
    const lines = [headers.map(escapeCsv).join('\t'), ...body.map((b) => b.map(escapeCsv).join('\t'))];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFilename}.xls`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportVisibleCsv = () => {
    if (onExportCsv) {
      onExportCsv();
      return;
    }
    const exportCols = visibleColumns.filter((c) => c.exportValue);
    const headers = exportCols.map((c) => c.header);
    const body = rows.map((r) => exportCols.map((c) => c.exportValue!(r)));
    const lines = [headers.map(escapeCsv).join(','), ...body.map((b) => b.map(escapeCsv).join(','))];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFilename}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/50 px-4 py-2.5 no-print">
        <div className="flex flex-wrap items-center gap-2">{toolbarExtra}</div>

        <div className="relative flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setChooserOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Columns3 className="h-3.5 w-3.5 text-slate-500" />
            {dict.common.columns}
          </button>

          {chooserOpen && (
            <div className="absolute right-0 top-9 z-30 w-56 rounded-md border border-slate-200 bg-white p-2 shadow-lg">
              <div className="mb-1.5 border-b border-slate-100 pb-1 text-xs font-semibold text-slate-700">
                {dict.common.columns}
              </div>
              <div className="max-h-60 space-y-1 overflow-y-auto">
                {columns.map((col) => (
                  <label
                    key={col.key}
                    className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={!hiddenCols.has(col.key)}
                      onChange={() => {
                        const next = new Set(hiddenCols);
                        if (next.has(col.key)) next.delete(col.key);
                        else if (visibleColumns.length > 1) next.add(col.key);
                        setHiddenCols(next);
                      }}
                      className="rounded border-slate-300 text-blue-700"
                    />
                    <span className="truncate">{col.header}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {canExport && (
            <>
              <button
                type="button"
                onClick={exportVisibleCsv}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                {dict.common.exportCsv}
              </button>
              <button
                type="button"
                onClick={exportVisibleExcel}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                {dict.common.exportExcel}
              </button>
            </>
          )}

          {canPrint && (
            <>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FileText className="h-3.5 w-3.5 text-red-700" />
                {dict.common.exportPdf}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Printer className="h-3.5 w-3.5 text-slate-500" />
                {dict.common.print}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              {selectable && (
                <th className="w-10 px-3 py-2.5">
                  <input
                    type="checkbox"
                    aria-label="Select all rows on page"
                    checked={Boolean(allPageSelected)}
                    onChange={toggleAllOnPage}
                    className="rounded border-slate-300 text-blue-700"
                  />
                </th>
              )}
              {visibleColumns.map((col) => {
                const isSorted = sortField === col.key;
                return (
                  <th
                    key={col.key}
                    style={col.width ? { width: col.width } : undefined}
                    className={`px-3 py-2.5 whitespace-nowrap ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                  >
                    {col.sortable && onSortChange ? (
                      <button
                        type="button"
                        onClick={() =>
                          onSortChange(col.key, isSorted && sortDir === 'asc' ? 'desc' : 'asc')
                        }
                        className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-emerald-700"
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-emerald-600" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 text-slate-400" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {loading ? (
              Array.from({ length: Math.min(8, pageSize) }).map((_, idx) => (
                <tr key={idx} className="h-10">
                  {selectable && (
                    <td className="px-3 py-2">
                      <div className="h-3.5 w-3.5 rounded bg-slate-200/70" />
                    </td>
                  )}
                  {visibleColumns.map((c) => (
                    <td key={c.key} className="px-3 py-2">
                      <div className="h-3.5 w-3/4 rounded bg-slate-200/70" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColumns.length + (selectable ? 1 : 0)}
                  className="px-6 py-12 text-center text-sm text-slate-500"
                >
                  <p>{dict.common.noData}</p>
                  {emptyAction && <div className="mt-3">{emptyAction}</div>}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const key = rowKey(row);
                const isSelected = Boolean(selectedKeys?.has(key));
                return (
                  <tr
                    key={key}
                    className={`h-10 transition-colors hover:bg-slate-50/90 ${
                      isSelected ? 'bg-blue-50/60' : 'bg-white'
                    }`}
                  >
                    {selectable && (
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          aria-label={`Select row ${key}`}
                          checked={isSelected}
                          onChange={() => toggleRow(key)}
                          className="rounded border-slate-300 text-blue-700"
                        />
                      </td>
                    )}
                    {visibleColumns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-3 py-2 text-slate-700 ${
                          col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                        }`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Server-side Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-2.5 text-xs text-slate-600 no-print">
        <div className="flex items-center gap-3 tabular-nums">
          <span>
            <strong className="font-semibold text-slate-900">{totalCount.toLocaleString()}</strong>{' '}
            {dict.common.totalRecords}
          </span>
          {onPageSizeChange && (
            <label className="inline-flex items-center gap-1.5">
              <span>{dict.common.rowsPerPage}:</span>
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums text-slate-800"
              >
                {[15, 25, 50, 100].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex items-center gap-2 tabular-nums">
          <span>
            {dict.common.page} <strong>{page}</strong> {dict.common.of}{' '}
            <strong>{totalPages}</strong>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              aria-label="Previous page"
              className="rounded border border-slate-200 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              aria-label="Next page"
              className="rounded border border-slate-200 bg-white p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
