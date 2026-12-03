import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Lock, Search } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { apiRequest, downloadWithAuth } from '../../services/apiClient';
import type { AuditLogEntry, OrgUnit, PagedResponse } from '../../types/admin';
import { DualDateInput, DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

export const AuditModule: React.FC = () => {
  const { dict, can, pushToast } = useAdmin();

  const [rows, setRows] = useState<AuditLogEntry[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(false);

  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [orgFilter, setOrgFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [correlationFilter, setCorrelationFilter] = useState('');
  const [startDateGc, setStartDateGc] = useState('');
  const [endDateGc, setEndDateGc] = useState('');

  const [diffTarget, setDiffTarget] = useState<AuditLogEntry | null>(null);

  useEffect(() => {
    apiRequest<{ units: OrgUnit[] }>('/api/admin/org-units')
      .then((res) => setOrgUnits(Array.isArray(res?.units) ? res.units : []))
      .catch(() => {});
  }, []);

  const buildFilterQuery = useCallback(() => {
    const qs = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (search.trim()) qs.set('search', search.trim());
    if (userFilter.trim()) qs.set('userId', userFilter.trim());
    if (orgFilter) qs.set('orgUnitId', orgFilter);
    if (entityFilter) qs.set('entityType', entityFilter);
    if (actionFilter) qs.set('actionType', actionFilter);
    if (correlationFilter.trim()) qs.set('correlationId', correlationFilter.trim());
    if (startDateGc) qs.set('startDateGc', startDateGc);
    if (endDateGc) qs.set('endDateGc', endDateGc);
    return qs.toString();
  }, [
    page,
    pageSize,
    search,
    userFilter,
    orgFilter,
    entityFilter,
    actionFilter,
    correlationFilter,
    startDateGc,
    endDateGc,
  ]);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<PagedResponse<AuditLogEntry>>(`/api/admin/audit?${buildFilterQuery()}`);
      setRows(Array.isArray(res?.items) ? res.items : []);
      setTotalCount(typeof res?.totalCount === 'number' ? res.totalCount : 0);
    } catch (err) {
      pushToast({ title: 'Audit Load Error', message: (err as Error).message, kind: 'error' });
    } finally {
      setLoading(false);
    }
  }, [buildFilterQuery, pushToast]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  const handleAuditCsvExport = async () => {
    try {
      await downloadWithAuth(`/api/admin/audit/export?${buildFilterQuery()}`, 'compliance_audit_log.csv');
      pushToast({ title: 'Audit Exported', message: dict.audit.exportLogged, kind: 'success' });
      await loadAudit();
    } catch (err) {
      pushToast({ title: 'Export Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const columns: GridColumn<AuditLogEntry>[] = [
    {
      key: 'timestampGc',
      header: 'Timestamp',
      render: (a) => (
        <div>
          <div className="font-mono-tabular text-[11px] font-medium text-slate-900">
            <DualDateText gcDate={a.timestampGc} includeTime />
          </div>
          <div className="font-mono-tabular text-[10px] text-slate-400">{a.id}</div>
        </div>
      ),
      exportValue: (a) => a.timestampGc,
    },
    {
      key: 'username',
      header: 'Actor / User',
      render: (a) => (
        <div>
          <div className="font-mono-tabular font-medium text-slate-900">{a.username}</div>
          <div className="text-[11px] text-slate-500">{a.orgUnitName}</div>
        </div>
      ),
      exportValue: (a) => `${a.username} (${a.orgUnitName})`,
    },
    {
      key: 'actionType',
      header: dict.audit.actionType,
      render: (a) => {
        const tone =
          a.actionType === 'Create' || a.actionType === 'Approve'
            ? 'success'
            : a.actionType === 'Delete' || a.actionType === 'Reject'
            ? 'danger'
            : a.actionType === 'Export' || a.actionType === 'Print'
            ? 'info'
            : 'warning';
        return <StatusMarker label={a.actionType} tone={tone} icon={tone === 'danger' ? 'error' : 'check'} />;
      },
      exportValue: (a) => a.actionType,
    },
    {
      key: 'entityType',
      header: `${dict.audit.entityType} / ${dict.audit.recordId}`,
      render: (a) => (
        <div>
          <div className="font-medium text-slate-800">{a.entityType}</div>
          <div className="font-mono-tabular text-[11px] text-slate-500">{a.recordId}</div>
        </div>
      ),
      exportValue: (a) => `${a.entityType}:${a.recordId}`,
    },
    {
      key: 'summary',
      header: 'Summary',
      render: (a) => <span className="text-slate-700">{a.summary}</span>,
      exportValue: (a) => a.summary,
    },
    {
      key: 'correlationId',
      header: dict.audit.correlationId,
      defaultHidden: true,
      render: (a) => <span className="font-mono-tabular text-[11px] text-slate-500">{a.correlationId}</span>,
      exportValue: (a) => a.correlationId,
    },
    {
      key: 'actions',
      header: 'Diff',
      align: 'right',
      render: (a) => (
        <button
          type="button"
          onClick={() => setDiffTarget(a)}
          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          <Eye className="h-3 w-3" />
          {dict.audit.inspectDiff}
        </button>
      ),
    },
  ];

  const diffKeys = diffTarget
    ? Array.from(
        new Set([
          ...Object.keys(diffTarget.previousValues || {}),
          ...Object.keys(diffTarget.updatedValues || {}),
        ])
      )
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.audit.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{dict.audit.subtitle}</p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
          <Lock className="h-3.5 w-3.5 text-slate-500" />
          <span>{dict.audit.immutableNotice}</span>
        </div>
      </div>

      {/* Multi-Criteria Audit Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Record ID, summary, user..."
            className="w-full rounded-md border border-slate-200 py-1.5 pl-8 pr-2.5 text-xs"
          />
        </div>

        <input
          type="text"
          value={userFilter}
          onChange={(e) => {
            setUserFilter(e.target.value);
            setPage(1);
          }}
          placeholder="Filter by User ID / Username"
          className="rounded-md border border-slate-200 px-3 py-1.5 text-xs"
        />

        <select
          value={orgFilter}
          onChange={(e) => {
            setOrgFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="">All Organizational Units</option>
          {orgUnits.map((u) => (
            <option key={u.id} value={u.id}>
              {u.code} — {u.nameEn}
            </option>
          ))}
        </select>

        <select
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="">All Action Types</option>
          {['Create', 'Update', 'Delete', 'Approve', 'Reject', 'Export', 'Print'].map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>

        <select
          value={entityFilter}
          onChange={(e) => {
            setEntityFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="">All Entity Types</option>
          {[
            'OrgUnit',
            'EmployeeAssignment',
            'BulkEmployeeImport',
            'UserAccount',
            'RolePermissionMatrix',
            'ActingDelegation',
            'PerspectiveWeights',
            'ReportingPeriod',
            'BscEligibility',
            'PlanImportBatch',
            'ComplianceAuditLog',
            'EnterpriseSettings',
          ].map((et) => (
            <option key={et} value={et}>{et}</option>
          ))}
        </select>

        <input
          type="text"
          value={correlationFilter}
          onChange={(e) => {
            setCorrelationFilter(e.target.value);
            setPage(1);
          }}
          placeholder="Correlation / Request ID"
          className="rounded-md border border-slate-200 px-3 py-1.5 font-mono-tabular text-xs"
        />

        <DualDateInput label="From Date" valueGc={startDateGc} onChangeGc={setStartDateGc} />
        <DualDateInput label="To Date" valueGc={endDateGc} onChangeGc={setEndDateGc} />
      </div>

      <EnterpriseDataGrid
        rows={rows}
        columns={columns}
        rowKey={(a) => a.id}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        loading={loading}
        canExport={can('Audit', 'Export')}
        canPrint={can('Audit', 'Print')}
        onExportCsv={handleAuditCsvExport}
        exportFilename="compliance_audit_log"
      />

      {/* Side-by-Side Diff Inspector Popup */}
      <EnterprisePopup
        open={Boolean(diffTarget)}
        onClose={() => setDiffTarget(null)}
        title={`${dict.audit.inspectDiff} — ${diffTarget?.id}`}
        subtitle={
          diffTarget
            ? `${diffTarget.actionType} · ${diffTarget.entityType} (${diffTarget.recordId}) · Correlation ${diffTarget.correlationId}`
            : ''
        }
        size="xl"
      >
        {diffTarget && (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-3 py-2">Field</th>
                    <th className="px-3 py-2">{dict.audit.previousValues}</th>
                    <th className="px-3 py-2">{dict.audit.updatedValues}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono-tabular text-[11px]">
                  {diffKeys.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-slate-500">
                        No structured field diff recorded.
                      </td>
                    </tr>
                  ) : (
                    diffKeys.map((k) => {
                      const prevVal = diffTarget.previousValues?.[k];
                      const nextVal = diffTarget.updatedValues?.[k];
                      const changed = JSON.stringify(prevVal) !== JSON.stringify(nextVal);
                      return (
                        <tr key={k} className={changed ? 'bg-amber-50/40' : ''}>
                          <td className="px-3 py-2 font-semibold text-slate-800">{k}</td>
                          <td className="px-3 py-2 text-red-800 break-all">
                            {prevVal === undefined ? '—' : JSON.stringify(prevVal)}
                          </td>
                          <td className="px-3 py-2 text-emerald-800 break-all">
                            {nextVal === undefined ? '—' : JSON.stringify(nextVal)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-xs font-semibold text-slate-700">{dict.audit.previousValues} (JSON)</div>
                <pre className="max-h-48 overflow-auto rounded border border-slate-200 bg-slate-50 p-3 font-mono-tabular text-[11px] text-slate-700">
                  {JSON.stringify(diffTarget.previousValues, null, 2)}
                </pre>
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold text-slate-700">{dict.audit.updatedValues} (JSON)</div>
                <pre className="max-h-48 overflow-auto rounded border border-slate-200 bg-slate-50 p-3 font-mono-tabular text-[11px] text-slate-700">
                  {JSON.stringify(diffTarget.updatedValues, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </EnterprisePopup>
    </div>
  );
};
