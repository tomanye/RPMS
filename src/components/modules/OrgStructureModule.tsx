import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Building2,
  ChevronDown,
  ChevronRight,
  Download,
  Edit3,
  FolderPlus,
  GitBranch,
  Layers,
  Network,
  Plus,
  Search,
  Upload,
  Users,
} from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest, downloadWithAuth } from '../../services/apiClient';
import type {
  Employee,
  OrgHistoryEntry,
  OrgTierLevel,
  OrgUnit,
  PagedResponse,
} from '../../types/admin';
import { DualDateInput, DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface OrgUnitsResponse {
  units: OrgUnit[];
  history: OrgHistoryEntry[];
  totalBranches: number;
  totalEmployees: number;
}

export const OrgStructureModule: React.FC = () => {
  const { dict, lang, can, pushToast } = useAdmin();

  const [units, setUnits] = useState<OrgUnit[]>([]);
  const [history, setHistory] = useState<OrgHistoryEntry[]>([]);
  const [totalBranches, setTotalBranches] = useState(19);
  const [totalStaff, setTotalStaff] = useState(10420);

  const [treeSearch, setTreeSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(['ORG-GD', 'ORG-DGD-OPS', 'ORG-DGD-CORP', 'ORG-DGD-STRAT', 'ORG-EXEC-REG'])
  );
  const [selectedUnitId, setSelectedUnitId] = useState<string>('ORG-GD');
  const [viewMode, setViewMode] = useState<'split' | 'visual'>('split');
  const [activeTab, setActiveTab] = useState<'details' | 'employees' | 'subunits' | 'history'>('employees');

  // Employee Server-Side Grid State
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [empTotal, setEmpTotal] = useState(0);
  const [empLoading, setEmpLoading] = useState(false);
  const [empPage, setEmpPage] = useState(1);
  const [empPageSize, setEmpPageSize] = useState(25);
  const [empSortField, setEmpSortField] = useState('employeeCode');
  const [empSortDir, setEmpSortDir] = useState<'asc' | 'desc'>('asc');
  const [empSearch, setEmpSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [directorateFilter, setDirectorateFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [eligFilter, setEligFilter] = useState('');

  // Popups
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<OrgUnit | null>(null);
  const [unitForm, setUnitForm] = useState({
    code: '',
    nameEn: '',
    nameAm: '',
    tier: 5 as OrgTierLevel,
    parentId: 'ORG-GD',
    isBranch: false,
    regionEn: '',
    regionAm: '',
    headEmployeeId: '',
    active: true,
    effectiveDateGc: '2026-07-08',
  });
  const [unitError, setUnitError] = useState('');

  const [transferEmp, setTransferEmp] = useState<Employee | null>(null);
  const [transferForm, setTransferForm] = useState({
    targetOrgUnitId: '',
    supervisorId: '',
    matrixSupervisorId: '',
    effectiveDateGc: new Date().toISOString().slice(0, 10),
    remarks: '',
  });

  // Bulk CSV Employee Import Wizard
  const [importOpen, setImportOpen] = useState(false);
  const [importStep, setImportStep] = useState<1 | 2 | 3>(1);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRawRows, setCsvRawRows] = useState<string[][]>([]);
  const [colMap, setColMap] = useState({
    employeeCode: 0,
    fullNameEn: 1,
    fullNameAm: 2,
    email: 3,
    jobTitleEn: 4,
    jobGrade: 5,
    unitCode: 6,
  });
  const [dryRunResult, setDryRunResult] = useState<{
    totalRows: number;
    validCount: number;
    errorCount: number;
    errors: { rowNumber: number; employeeCode: string; messages: string[] }[];
  } | null>(null);

  const loadUnits = useCallback(async () => {
    const data = await apiRequest<OrgUnitsResponse>('/api/admin/org-units');
    setUnits(Array.isArray(data?.units) ? data.units : []);
    setHistory(Array.isArray(data?.history) ? data.history : []);
    setTotalBranches(typeof data?.totalBranches === 'number' ? data.totalBranches : 0);
    setTotalStaff(typeof data?.totalEmployees === 'number' ? data.totalEmployees : 0);
  }, []);

  useEffect(() => {
    loadUnits().catch((err) => {
      pushToast({
        title: 'Error',
        message: err instanceof Error ? err.message : 'Failed to load organizational units',
        kind: 'error',
      });
    });
  }, [loadUnits, pushToast]);

  const loadEmployees = useCallback(async () => {
    setEmpLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(empPage),
        pageSize: String(empPageSize),
        sortField: empSortField,
        sortDir: empSortDir,
      });
      if (selectedUnitId && selectedUnitId !== 'ORG-GD') qs.set('orgUnitId', selectedUnitId);
      if (empSearch.trim()) qs.set('search', empSearch.trim());
      if (branchFilter) qs.set('branchId', branchFilter);
      if (directorateFilter) qs.set('directorateId', directorateFilter);
      if (gradeFilter) qs.set('jobGrade', gradeFilter);
      if (eligFilter) qs.set('eligibilityStatus', eligFilter);

      const res = await apiRequest<PagedResponse<Employee>>(`/api/admin/employees?${qs.toString()}`);
      setEmployees(Array.isArray(res?.items) ? res.items : []);
      setEmpTotal(typeof res?.totalCount === 'number' ? res.totalCount : 0);
    } catch (err) {
      pushToast({
        title: 'Directory Load Error',
        message: err instanceof Error ? err.message : 'Failed to load employee directory',
        kind: 'error',
      });
    } finally {
      setEmpLoading(false);
    }
  }, [
    empPage,
    empPageSize,
    empSortField,
    empSortDir,
    selectedUnitId,
    empSearch,
    branchFilter,
    directorateFilter,
    gradeFilter,
    eligFilter,
    pushToast,
  ]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const safeUnits = useMemo(() => (Array.isArray(units) ? units : []), [units]);
  const safeHistory = useMemo(() => (Array.isArray(history) ? history : []), [history]);

  const selectedUnit = useMemo(
    () => safeUnits.find((u) => u.id === selectedUnitId) || safeUnits[0] || null,
    [safeUnits, selectedUnitId]
  );

  const childrenMap = useMemo(() => {
    const map = new Map<string, OrgUnit[]>();
    for (const u of safeUnits) {
      const p = u.parentId || 'ROOT';
      const arr = map.get(p) || [];
      arr.push(u);
      map.set(p, arr);
    }
    return map;
  }, [safeUnits]);

  const filteredTreeMatches = useMemo(() => {
    if (!treeSearch.trim()) return null;
    const q = treeSearch.toLowerCase();
    return new Set(
      safeUnits
        .filter(
          (u) =>
            u.code.toLowerCase().includes(q) ||
            u.nameEn.toLowerCase().includes(q) ||
            u.nameAm.toLowerCase().includes(q)
        )
        .map((u) => u.id)
    );
  }, [safeUnits, treeSearch]);

  const branches = useMemo(() => safeUnits.filter((u) => u.isBranch), [safeUnits]);
  const directorates = useMemo(() => safeUnits.filter((u) => u.tier === 4), [safeUnits]);

  const openCreateUnit = (parentId: string) => {
    setEditingUnit(null);
    const parent = safeUnits.find((u) => u.id === parentId);
    const suggestedTier = Math.min(8, (parent?.tier ?? 1) + 1) as OrgTierLevel;
    setUnitForm({
      code: '',
      nameEn: '',
      nameAm: '',
      tier: suggestedTier,
      parentId,
      isBranch: suggestedTier === 7,
      regionEn: '',
      regionAm: '',
      headEmployeeId: '',
      active: true,
      effectiveDateGc: new Date().toISOString().slice(0, 10),
    });
    setUnitError('');
    setUnitModalOpen(true);
  };

  const openEditUnit = (unit: OrgUnit) => {
    setEditingUnit(unit);
    setUnitForm({
      code: unit.code,
      nameEn: unit.nameEn,
      nameAm: unit.nameAm,
      tier: unit.tier,
      parentId: unit.parentId || '',
      isBranch: unit.isBranch,
      regionEn: unit.regionEn || '',
      regionAm: unit.regionAm || '',
      headEmployeeId: unit.headEmployeeId || '',
      active: unit.active,
      effectiveDateGc: unit.effectiveDateGc,
    });
    setUnitError('');
    setUnitModalOpen(true);
  };

  const saveUnit = async () => {
    if (!unitForm.code.trim() || !unitForm.nameEn.trim() || !unitForm.nameAm.trim()) {
      setUnitError(dict.common.requiredField);
      return;
    }
    try {
      if (editingUnit) {
        await apiRequest(`/api/admin/org-units/${editingUnit.id}`, {
          method: 'PUT',
          body: JSON.stringify(unitForm),
        });
      } else {
        await apiRequest('/api/admin/org-units', {
          method: 'POST',
          body: JSON.stringify(unitForm),
        });
      }
      setUnitModalOpen(false);
      await loadUnits();
      pushToast({
        title: editingUnit ? 'Unit Updated' : 'Unit Created',
        message: `${unitForm.code} — ${lang === 'am' ? unitForm.nameAm : unitForm.nameEn}`,
        kind: 'success',
      });
    } catch (err) {
      setUnitError((err as Error).message);
    }
  };

  const submitTransfer = async () => {
    if (!transferEmp || !transferForm.targetOrgUnitId) return;
    try {
      await apiRequest('/api/admin/employees/transfer', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: transferEmp.id,
          ...transferForm,
        }),
      });
      setTransferEmp(null);
      await Promise.all([loadUnits(), loadEmployees()]);
      pushToast({
        title: 'Employee Assignment Updated',
        message: `${transferEmp.employeeCode} transferred successfully`,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Transfer Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  // CSV Bulk Employee Import Helpers
  const downloadSampleEmployeeCsv = () => {
    const sample = [
      'EmployeeCode,FullNameEn,FullNameAm,Email,JobTitleEn,JobGrade,UnitCode',
      'EMP-99001,Abebe Bikila,አበበ ቢቂላ,abebe.bikila@epss.gov.et,Supply Chain Officer,G-11,BR-01-T1',
      'EMP-99002,Tirunesh Dibaba,ጥሩነሽ ዲባባ,tirunesh.d@epss.gov.et,Performance Analyst,G-12,BR-02-T2',
    ].join('\r\n');
    const blob = new Blob(['\uFEFF' + sample], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'employee_import_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEmployeeCsvUpload = async (file: File) => {
    const text = await file.text();
    const lines = text
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return;
    const parseLine = (line: string) =>
      line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    setCsvHeaders(parseLine(lines[0]));
    setCsvRawRows(lines.slice(1).map(parseLine));
    setImportStep(2);
  };

  const runEmployeeDryRun = async () => {
    const mapped = csvRawRows.map((r) => ({
      employeeCode: r[colMap.employeeCode] || '',
      fullNameEn: r[colMap.fullNameEn] || '',
      fullNameAm: r[colMap.fullNameAm] || '',
      email: r[colMap.email] || '',
      jobTitleEn: r[colMap.jobTitleEn] || '',
      jobGrade: r[colMap.jobGrade] || 'G-10',
      unitCode: r[colMap.unitCode] || '',
    }));
    const res = await apiRequest<typeof dryRunResult>('/api/admin/employees/bulk-import', {
      method: 'POST',
      body: JSON.stringify({ rows: mapped, dryRun: true }),
    });
    setDryRunResult(res);
    setImportStep(3);
  };

  const commitEmployeeImport = async () => {
    const mapped = csvRawRows.map((r) => ({
      employeeCode: r[colMap.employeeCode] || '',
      fullNameEn: r[colMap.fullNameEn] || '',
      fullNameAm: r[colMap.fullNameAm] || '',
      email: r[colMap.email] || '',
      jobTitleEn: r[colMap.jobTitleEn] || '',
      jobGrade: r[colMap.jobGrade] || 'G-10',
      unitCode: r[colMap.unitCode] || '',
    }));
    await apiRequest('/api/admin/employees/bulk-import', {
      method: 'POST',
      body: JSON.stringify({ rows: mapped, dryRun: false }),
    });
    setImportOpen(false);
    setTimeout(() => {
      loadUnits();
      loadEmployees();
    }, 1600);
  };

  const renderTreeNode = (unit: OrgUnit, depth = 0): React.ReactNode => {
    const kids = childrenMap.get(unit.id) || [];
    const isExpanded = expandedIds.has(unit.id) || Boolean(treeSearch.trim());
    const isSelected = selectedUnitId === unit.id;
    const isMatch = !filteredTreeMatches || filteredTreeMatches.has(unit.id);

    // Check if any descendant matches when searching
    const hasMatchingDescendant = (u: OrgUnit): boolean => {
      if (!filteredTreeMatches) return true;
      if (filteredTreeMatches.has(u.id)) return true;
      return (childrenMap.get(u.id) || []).some(hasMatchingDescendant);
    };

    if (!isMatch && !hasMatchingDescendant(unit)) return null;

    return (
      <div key={unit.id}>
        <div
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          className={`group flex items-center justify-between gap-1.5 rounded-lg py-1.5 pr-2 text-xs transition-colors ${
            isSelected
              ? 'bg-emerald-50 font-semibold text-emerald-800'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {kids.length > 0 ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const next = new Set(expandedIds);
                  if (next.has(unit.id)) next.delete(unit.id);
                  else next.add(unit.id);
                  setExpandedIds(next);
                }}
                className={`rounded p-0.5 ${isSelected ? 'hover:bg-emerald-100' : 'hover:bg-slate-200'}`}
                aria-label="Toggle branch"
              >
                {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}

            <button
              type="button"
              onClick={() => {
                setSelectedUnitId(unit.id);
                setEmpPage(1);
              }}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
            >
              <span
                className={`font-mono-tabular text-[10px] shrink-0 ${
                  isSelected ? 'text-emerald-600' : 'text-slate-400'
                }`}
              >
                T{unit.tier}
              </span>
              <span className="truncate font-medium">
                {lang === 'am' ? unit.nameAm : unit.nameEn}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`font-mono-tabular text-[11px] ${
                isSelected ? 'text-emerald-700' : 'text-slate-400'
              }`}
            >
              {unit.employeeCount.toLocaleString()}
            </span>
            {can('OrgStructure', 'Create') && (
              <button
                type="button"
                title={dict.org.addChildUnit}
                onClick={(e) => {
                  e.stopPropagation();
                  openCreateUnit(unit.id);
                }}
                className={`hidden rounded p-0.5 group-hover:inline-flex ${
                  isSelected ? 'text-emerald-700 hover:bg-emerald-100' : 'text-slate-500 hover:bg-slate-200'
                }`}
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        {isExpanded && kids.map((kid) => renderTreeNode(kid, depth + 1))}
      </div>
    );
  };

  const empColumns: GridColumn<Employee>[] = [
    {
      key: 'employeeCode',
      header: dict.org.employeeCode,
      sortable: true,
      render: (e) => <span className="font-mono-tabular font-medium text-slate-900">{e.employeeCode}</span>,
      exportValue: (e) => e.employeeCode,
    },
    {
      key: 'fullNameEn',
      header: dict.org.fullName,
      sortable: true,
      render: (e) => (
        <div>
          <div className="font-medium text-slate-900">{lang === 'am' ? e.fullNameAm : e.fullNameEn}</div>
          <div className="text-[11px] text-slate-500">{e.email}</div>
        </div>
      ),
      exportValue: (e) => (lang === 'am' ? e.fullNameAm : e.fullNameEn),
    },
    {
      key: 'jobTitleEn',
      header: dict.org.jobTitle,
      sortable: true,
      render: (e) => (
        <span>
          {lang === 'am' ? e.jobTitleAm : e.jobTitleEn} · <span className="font-mono-tabular text-slate-500">{e.jobGrade}</span>
        </span>
      ),
      exportValue: (e) => `${e.jobTitleEn} (${e.jobGrade})`,
    },
    {
      key: 'branchNameEn',
      header: dict.org.branch,
      sortable: true,
      render: (e) => <span>{lang === 'am' ? e.branchNameAm : e.branchNameEn}</span>,
      exportValue: (e) => e.branchNameEn,
    },
    {
      key: 'orgUnitNameEn',
      header: dict.org.department,
      defaultHidden: false,
      render: (e) => <span className="text-slate-600">{lang === 'am' ? e.orgUnitNameAm : e.orgUnitNameEn}</span>,
      exportValue: (e) => e.orgUnitNameEn,
    },
    {
      key: 'supervisorNameEn',
      header: dict.org.supervisor,
      defaultHidden: true,
      render: (e) => <span className="text-slate-600">{e.supervisorNameEn || '—'}</span>,
      exportValue: (e) => e.supervisorNameEn || '',
    },
    {
      key: 'eligibilityStatus',
      header: dict.org.eligibility,
      sortable: true,
      render: (e) =>
        e.eligibilityStatus === 'Eligible' ? (
          <StatusMarker label="Eligible" tone="success" icon="check" />
        ) : e.eligibilityStatus === 'Excluded' ? (
          <StatusMarker label="Excluded" tone="danger" icon="error" />
        ) : (
          <StatusMarker label="Pending Override" tone="warning" icon="clock" />
        ),
      exportValue: (e) => e.eligibilityStatus,
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (e) => (
        <PermissionGuard module="OrgStructure" action="Update">
          <button
            type="button"
            onClick={() => {
              setTransferEmp(e);
              setTransferForm({
                targetOrgUnitId: e.orgUnitId,
                supervisorId: e.supervisorId || '',
                matrixSupervisorId: e.matrixSupervisorId || '',
                effectiveDateGc: new Date().toISOString().slice(0, 10),
                remarks: '',
              });
            }}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <ArrowRightLeft className="h-3 w-3" />
            Transfer
          </button>
        </PermissionGuard>
      ),
    },
  ];

  const subUnits = useMemo(
    () => safeUnits.filter((u) => u.parentId === selectedUnitId),
    [safeUnits, selectedUnitId]
  );

  const unitHistory = useMemo(
    () =>
      selectedUnitId === 'ORG-GD'
        ? safeHistory
        : safeHistory.filter((h) => h.orgUnitId === selectedUnitId),
    [safeHistory, selectedUnitId]
  );

  const tierBuckets = useMemo(() => {
    const groups: { tier: OrgTierLevel; labelEn: string; labelAm: string; units: OrgUnit[] }[] = [
      { tier: 1, labelEn: 'Tier 1 · General Director', labelAm: 'ደረጃ 1 · ዋና ዳይሬክተር', units: [] },
      { tier: 2, labelEn: 'Tier 2 · Deputy General Directors', labelAm: 'ደረጃ 2 · ምክትል ዋና ዳይሬክተሮች', units: [] },
      { tier: 3, labelEn: 'Tier 3 · Executive Management', labelAm: 'ደረጃ 3 · የስራ አመራር', units: [] },
      { tier: 4, labelEn: 'Tier 4 · Directorates', labelAm: 'ደረጃ 4 · ዳይሬክቶሬቶች', units: [] },
      { tier: 5, labelEn: 'Tier 5 · Departments', labelAm: 'ደረጃ 5 · የሥራ ክፍሎች', units: [] },
      { tier: 6, labelEn: 'Tier 6 · Teams & Units', labelAm: 'ደረጃ 6 · ቡድኖች', units: [] },
      { tier: 7, labelEn: 'Tier 7 · Regional & Central Branches', labelAm: 'ደረጃ 7 · 19 ቅርንጫፎች', units: [] },
      { tier: 8, labelEn: 'Tier 8 · Individual BSC Roles', labelAm: 'ደረጃ 8 · ግለሰባዊ የስራ መደቦች', units: [] },
    ];
    for (const u of safeUnits) {
      const bucket = groups.find((g) => g.tier === u.tier);
      if (bucket) bucket.units.push(u);
    }
    return groups;
  }, [safeUnits]);

  return (
    <div className="space-y-5">
      {/* Page Header & View Mode Toggle */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.org.title}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {dict.org.subtitle} · <span className="tabular-nums font-medium text-slate-700">{totalBranches} Branches</span> ·{' '}
            <span className="tabular-nums font-medium text-slate-700">{totalStaff.toLocaleString()} Employees</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'split'
                  ? 'bg-emerald-50 font-semibold text-emerald-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              {lang === 'am' ? 'መዋቅር እና ሰራተኞች' : 'Tree & Directory'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('visual')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'visual'
                  ? 'bg-emerald-50 font-semibold text-emerald-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              {lang === 'am' ? 'ባለ 8-ደረጃ ምስላዊ ካርታ' : 'Visual 8-Tier Map'}
            </button>
          </div>

          <PermissionGuard module="OrgStructure" action="Create">
            <button
              type="button"
              onClick={() => {
                setImportStep(1);
                setDryRunResult(null);
                setImportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              {dict.org.bulkImportEmployees}
            </button>
            <button
              type="button"
              onClick={() => openCreateUnit(selectedUnitId)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {dict.org.addUnit}
            </button>
          </PermissionGuard>
        </div>
      </div>

      {/* Pastel KPI Strip matching ERPGO design system */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#C9EED9] bg-[#E9F9F0] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>{lang === 'am' ? 'ጠቅላላ የድርጅት ክፍሎች' : '8-Tier Org Units'}</span>
            <Layers className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-700">
            {safeUnits.length}
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700">Active Governance Nodes</div>
        </div>

        <div className="rounded-xl border border-[#C5EFEA] bg-[#E5FAF8] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>{lang === 'am' ? 'ቅርንጫፍ ጽ/ቤቶች' : 'Regional & Central Branches'}</span>
            <Building2 className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-teal-700">
            {totalBranches}
          </div>
          <div className="mt-0.5 text-[11px] text-teal-700">Nationwide EPSS Network</div>
        </div>

        <div className="rounded-xl border border-[#D3E2FE] bg-[#EEF4FF] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>{lang === 'am' ? 'ዳይሬክቶሬቶች' : 'Executive Directorates'}</span>
            <Network className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-blue-700">
            {directorates.length}
          </div>
          <div className="mt-0.5 text-[11px] text-blue-700">Tier 4 Oversight Units</div>
        </div>

        <div className="rounded-xl border border-[#DFD4FE] bg-[#F4F0FF] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>{lang === 'am' ? 'ጠቅላላ ሰራተኞች' : 'Total Workforce'}</span>
            <Users className="h-4 w-4 text-violet-600" />
          </div>
          <div className="mt-2 font-mono-tabular text-2xl font-bold text-violet-700">
            {totalStaff.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-violet-700">10,000+ Directory Capacity</div>
        </div>
      </div>

      {/* Visual 8-Tier Hierarchy Map Mode */}
      {viewMode === 'visual' && (
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {lang === 'am' ? 'ባለ 8-ደረጃ የድርጅት መዋቅር ካርታ' : 'Interactive 8-Tier Enterprise Organization Chart'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'am'
                  ? 'ዝርዝር ሰራተኞችን ለማየት ማንኛውንም የስራ ክፍል ይጫኑ'
                  : 'Select any tier node to inspect unit details, sub-units, or transfer staff in the directory'}
              </p>
            </div>
            <span className="font-mono-tabular text-xs font-medium text-emerald-700">
              {safeUnits.length} Nodes Mapped
            </span>
          </div>

          <div className="space-y-3">
            {tierBuckets.map((bucket) => (
              <div key={bucket.tier} className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-800">
                    {lang === 'am' ? bucket.labelAm : bucket.labelEn}
                  </div>
                  <span className="font-mono-tabular text-[11px] text-slate-500">
                    {bucket.units.length} {bucket.units.length === 1 ? 'unit' : 'units'}
                  </span>
                </div>

                {bucket.units.length === 0 ? (
                  <div className="text-[11px] text-slate-400">
                    {bucket.tier === 8
                      ? 'Individual role scorecards cascade dynamically from Tier 6 Teams and Tier 7 Branches.'
                      : 'No direct units configured at this tier yet.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {bucket.units.map((u) => {
                      const isSel = selectedUnitId === u.id;
                      const parentName = safeUnits.find((p) => p.id === u.parentId)?.code;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setSelectedUnitId(u.id);
                            setEmpPage(1);
                            setViewMode('split');
                          }}
                          className={`rounded-lg border p-3 text-left transition-all hover:border-emerald-300 hover:bg-emerald-50/40 ${
                            isSel
                              ? 'border-emerald-500 bg-emerald-50/70'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-mono-tabular font-semibold text-emerald-700">{u.code}</span>
                            <span className="font-mono-tabular text-slate-500">
                              {u.employeeCount.toLocaleString()} staff
                            </span>
                          </div>
                          <div className="mt-1 truncate text-xs font-semibold text-slate-900">
                            {lang === 'am' ? u.nameAm : u.nameEn}
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                            <span className="truncate">{u.headEmployeeName || 'Head Unassigned'}</span>
                            {parentName && <span className="font-mono-tabular shrink-0">↑ {parentName}</span>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Responsive Split-Pane: 30% Left Tree / 70% Right Detail */}
      {viewMode === 'split' && (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Pane (30% ~ 4 cols) */}
        <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white lg:col-span-4">
          <div className="border-b border-slate-200 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-800">{dict.org.hierarchyTitle}</h2>
              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setExpandedIds(new Set(safeUnits.map((u) => u.id)))}
                  className="font-medium text-emerald-700 hover:underline"
                >
                  {dict.org.expandAll}
                </button>
                <span className="text-slate-300">/</span>
                <button
                  type="button"
                  onClick={() => setExpandedIds(new Set(['ORG-GD']))}
                  className="text-slate-600 hover:underline"
                >
                  {dict.org.collapseAll}
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={treeSearch}
                onChange={(e) => setTreeSearch(e.target.value)}
                placeholder={dict.common.search}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-[680px] flex-1 overflow-y-auto p-2">
            {(childrenMap.get('ROOT') || []).map((root) => renderTreeNode(root, 0))}
          </div>
        </section>

        {/* Right Pane (70% ~ 8 cols) */}
        <section className="flex min-w-0 flex-col gap-4 lg:col-span-8">
          {/* Selected Unit Summary Header & Tabs */}
          {selectedUnit && (
            <div className="rounded-xl border border-slate-200/90 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono-tabular font-semibold text-slate-700">{selectedUnit.code}</span>
                    <span>·</span>
                    <span>
                      Tier {selectedUnit.tier}: {lang === 'am' ? selectedUnit.tierLabelAm : selectedUnit.tierLabelEn}
                    </span>
                    {selectedUnit.isBranch && (
                      <>
                        <span>·</span>
                        <span className="font-medium text-emerald-700">Branch Office</span>
                      </>
                    )}
                  </div>
                  <h2 className="mt-1 text-base font-bold text-slate-900">
                    {lang === 'am' ? selectedUnit.nameAm : selectedUnit.nameEn}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <PermissionGuard module="OrgStructure" action="Update">
                    <button
                      type="button"
                      onClick={() => openEditUnit(selectedUnit)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {dict.common.edit}
                    </button>
                  </PermissionGuard>
                </div>
              </div>

              {/* Tabs */}
              <div className="mt-4 flex flex-wrap gap-1 border-t border-slate-100 pt-3">
                {(
                  [
                    ['employees', `${dict.org.employeesTab} (${empTotal.toLocaleString()})`],
                    ['details', dict.org.unitDetails],
                    ['subunits', `${dict.org.subUnitsTab} (${subUnits.length})`],
                    ['history', dict.org.historyTab],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setActiveTab(tabKey)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === tabKey
                        ? 'bg-emerald-50 text-emerald-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Tab 1: Employees (10,000+ Server-Side DataGrid) */}
          {activeTab === 'employees' && (
            <EnterpriseDataGrid
              rows={employees}
              columns={empColumns}
              rowKey={(e) => e.id}
              totalCount={empTotal}
              page={empPage}
              pageSize={empPageSize}
              onPageChange={setEmpPage}
              onPageSizeChange={(s) => {
                setEmpPageSize(s);
                setEmpPage(1);
              }}
              sortField={empSortField}
              sortDir={empSortDir}
              onSortChange={(f, d) => {
                setEmpSortField(f);
                setEmpSortDir(d);
              }}
              loading={empLoading}
              canExport={can('OrgStructure', 'Export')}
              canPrint={can('OrgStructure', 'Print')}
              onExportCsv={() => {
                const qs = new URLSearchParams();
                if (selectedUnitId && selectedUnitId !== 'ORG-GD') qs.set('orgUnitId', selectedUnitId);
                if (empSearch) qs.set('search', empSearch);
                if (branchFilter) qs.set('branchId', branchFilter);
                if (eligFilter) qs.set('eligibilityStatus', eligFilter);
                downloadWithAuth(`/api/admin/employees/export?${qs.toString()}`, 'employee_directory.csv').catch((err) =>
                  pushToast({ title: 'Export Error', message: err.message, kind: 'error' })
                );
              }}
              toolbarExtra={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={empSearch}
                      onChange={(e) => {
                        setEmpSearch(e.target.value);
                        setEmpPage(1);
                      }}
                      placeholder={dict.common.search}
                      className="w-48 rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-700 focus:outline-none"
                    />
                  </div>

                  <select
                    aria-label="Filter by Branch"
                    value={branchFilter}
                    onChange={(e) => {
                      setBranchFilter(e.target.value);
                      setEmpPage(1);
                    }}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="">{dict.common.allBranches}</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {lang === 'am' ? b.nameAm : b.nameEn}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by Directorate"
                    value={directorateFilter}
                    onChange={(e) => {
                      setDirectorateFilter(e.target.value);
                      setEmpPage(1);
                    }}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="">All Directorates</option>
                    {directorates.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nameEn}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by Grade"
                    value={gradeFilter}
                    onChange={(e) => {
                      setGradeFilter(e.target.value);
                      setEmpPage(1);
                    }}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="">All Grades</option>
                    {['G-10', 'G-11', 'G-12', 'G-13', 'G-16', 'G-17'].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by Eligibility"
                    value={eligFilter}
                    onChange={(e) => {
                      setEligFilter(e.target.value);
                      setEmpPage(1);
                    }}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="">All Eligibility</option>
                    <option value="Eligible">Eligible</option>
                    <option value="Excluded">Excluded</option>
                    <option value="PendingOverride">Pending Override</option>
                  </select>
                </div>
              }
            />
          )}

          {/* Tab 2: Unit Details */}
          {activeTab === 'details' && selectedUnit && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">{dict.org.unitNameEn}</dt>
                  <dd className="mt-1 font-medium text-slate-900">{selectedUnit.nameEn}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">{dict.org.unitNameAm}</dt>
                  <dd className="mt-1 font-medium text-slate-900">{selectedUnit.nameAm}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">{dict.org.unitCode}</dt>
                  <dd className="mt-1 font-mono-tabular font-medium text-slate-900">{selectedUnit.code}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">{dict.org.unitHead}</dt>
                  <dd className="mt-1 font-medium text-slate-900">{selectedUnit.headEmployeeName || 'Unassigned'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">{dict.org.headcount}</dt>
                  <dd className="mt-1 font-mono-tabular text-sm font-semibold text-slate-900">
                    {selectedUnit.employeeCount.toLocaleString()} ({selectedUnit.directEmployeeCount.toLocaleString()} direct)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">{dict.common.effectiveDate}</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    <DualDateText gcDate={selectedUnit.effectiveDateGc} />
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {/* Tab 3: Sub-Units */}
          {activeTab === 'subunits' && (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-4 py-2.5">{dict.org.unitCode}</th>
                    <th className="px-4 py-2.5">{dict.org.unitNameEn}</th>
                    <th className="px-4 py-2.5">{dict.org.tierLevel}</th>
                    <th className="px-4 py-2.5 text-right">{dict.org.headcount}</th>
                    <th className="px-4 py-2.5">{dict.common.status}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subUnits.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No direct child units under this node.
                      </td>
                    </tr>
                  ) : (
                    subUnits.map((su) => (
                      <tr
                        key={su.id}
                        onClick={() => setSelectedUnitId(su.id)}
                        className="cursor-pointer hover:bg-slate-50"
                      >
                        <td className="px-4 py-2.5 font-mono-tabular font-medium text-slate-900">{su.code}</td>
                        <td className="px-4 py-2.5 font-medium text-blue-900">
                          <span className="inline-flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 text-slate-400" />
                            {lang === 'am' ? su.nameAm : su.nameEn}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">Tier {su.tier}</td>
                        <td className="px-4 py-2.5 text-right font-mono-tabular">{su.employeeCount.toLocaleString()}</td>
                        <td className="px-4 py-2.5">
                          <StatusMarker
                            label={su.active ? dict.common.active : dict.common.inactive}
                            tone={su.active ? 'success' : 'neutral'}
                            icon={su.active ? 'check' : 'neutral'}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Tab 4: Organizational History */}
          {activeTab === 'history' && (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-4 py-2.5">{dict.common.effectiveDate}</th>
                    <th className="px-4 py-2.5">Change Type</th>
                    <th className="px-4 py-2.5">Description</th>
                    <th className="px-4 py-2.5">Actor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {unitHistory.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                        No organizational history recorded for this unit yet.
                      </td>
                    </tr>
                  ) : (
                    unitHistory.map((h) => (
                      <tr key={h.id}>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <DualDateText gcDate={h.effectiveDateGc} />
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-800">{h.changeType}</td>
                        <td className="px-4 py-2.5 text-slate-700">{lang === 'am' ? h.descriptionAm : h.descriptionEn}</td>
                        <td className="px-4 py-2.5 font-mono-tabular text-slate-500">{h.actorUsername}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      )}

      {/* Org Unit CRUD Popup */}
      <EnterprisePopup
        open={unitModalOpen}
        onClose={() => setUnitModalOpen(false)}
        title={editingUnit ? dict.org.editUnit : dict.org.addUnit}
        footer={
          <>
            <button
              type="button"
              onClick={() => setUnitModalOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              onClick={saveUnit}
              className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              {dict.common.save}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {unitError && (
            <div className="sm:col-span-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {unitError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {dict.org.unitCode} *
            </label>
            <input
              type="text"
              disabled={Boolean(editingUnit)}
              value={unitForm.code}
              onChange={(e) => setUnitForm({ ...unitForm, code: e.target.value })}
              placeholder="e.g. BR-20"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs uppercase disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {dict.org.tierLevel} *
            </label>
            <select
              value={unitForm.tier}
              onChange={(e) => setUnitForm({ ...unitForm, tier: Number(e.target.value) as OrgTierLevel })}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((t) => (
                <option key={t} value={t}>
                  Tier {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {dict.org.unitNameEn} *
            </label>
            <input
              type="text"
              value={unitForm.nameEn}
              onChange={(e) => setUnitForm({ ...unitForm, nameEn: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {dict.org.unitNameAm} *
            </label>
            <input
              type="text"
              value={unitForm.nameAm}
              onChange={(e) => setUnitForm({ ...unitForm, nameAm: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {dict.org.parentUnit}
            </label>
            <select
              value={unitForm.parentId}
              onChange={(e) => setUnitForm({ ...unitForm, parentId: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">None (Root)</option>
              {safeUnits
                .filter((u) => u.id !== editingUnit?.id)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code} — {lang === 'am' ? u.nameAm : u.nameEn}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <DualDateInput
              label={dict.common.effectiveDate}
              valueGc={unitForm.effectiveDateGc}
              onChangeGc={(gc) => setUnitForm({ ...unitForm, effectiveDateGc: gc })}
            />
          </div>

          <div className="flex items-center gap-6 sm:col-span-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={unitForm.isBranch}
                onChange={(e) => setUnitForm({ ...unitForm, isBranch: e.target.checked })}
                className="rounded border-slate-300 text-blue-800"
              />
              {dict.org.isBranch}
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={unitForm.active}
                onChange={(e) => setUnitForm({ ...unitForm, active: e.target.checked })}
                className="rounded border-slate-300 text-blue-800"
              />
              {dict.common.active}
            </label>
          </div>
        </div>
      </EnterprisePopup>

      {/* Employee Assignment & Transfer Popup */}
      <EnterprisePopup
        open={Boolean(transferEmp)}
        onClose={() => setTransferEmp(null)}
        title={dict.org.transferEmployee}
        subtitle={transferEmp ? `${transferEmp.employeeCode} · ${transferEmp.fullNameEn}` : ''}
        footer={
          <>
            <button
              type="button"
              onClick={() => setTransferEmp(null)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            <button
              type="button"
              onClick={submitTransfer}
              className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              {dict.common.save}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Target Organizational Unit / Branch *</label>
            <select
              value={transferForm.targetOrgUnitId}
              onChange={(e) => setTransferForm({ ...transferForm, targetOrgUnitId: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              {safeUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.code} — {lang === 'am' ? u.nameAm : u.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.org.supervisor} ID</label>
              <input
                type="text"
                value={transferForm.supervisorId}
                onChange={(e) => setTransferForm({ ...transferForm, supervisorId: e.target.value })}
                placeholder="emp-1"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">{dict.org.matrixSupervisor} ID</label>
              <input
                type="text"
                value={transferForm.matrixSupervisorId}
                onChange={(e) => setTransferForm({ ...transferForm, matrixSupervisorId: e.target.value })}
                placeholder="Optional matrix supervisor"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular"
              />
            </div>
          </div>

          <DualDateInput
            label={dict.common.effectiveDate}
            valueGc={transferForm.effectiveDateGc}
            onChangeGc={(gc) => setTransferForm({ ...transferForm, effectiveDateGc: gc })}
          />

          <div>
            <label className="block text-xs font-medium text-slate-700">{dict.common.remarks}</label>
            <textarea
              rows={2}
              value={transferForm.remarks}
              onChange={(e) => setTransferForm({ ...transferForm, remarks: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              placeholder="Transfer order / HR memo reference..."
            />
          </div>
        </div>
      </EnterprisePopup>

      {/* Bulk CSV Employee Import Wizard */}
      <EnterprisePopup
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={dict.org.bulkImportEmployees}
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              {dict.common.cancel}
            </button>
            {importStep === 2 && (
              <button
                type="button"
                onClick={runEmployeeDryRun}
                className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Run Dry-Run Validation
              </button>
            )}
            {importStep === 3 && dryRunResult && dryRunResult.validCount > 0 && (
              <button
                type="button"
                onClick={commitEmployeeImport}
                className="rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Commit {dryRunResult.validCount} Employees via Hangfire
              </button>
            )}
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3 text-xs font-medium">
            <span className={importStep === 1 ? 'text-blue-900 font-semibold' : 'text-slate-500'}>1. Upload CSV</span>
            <span className="text-slate-300">/</span>
            <span className={importStep === 2 ? 'text-blue-900 font-semibold' : 'text-slate-500'}>2. Column Mapping</span>
            <span className="text-slate-300">/</span>
            <span className={importStep === 3 ? 'text-blue-900 font-semibold' : 'text-slate-500'}>3. Dry-Run & Commit</span>
          </div>

          {importStep === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs text-slate-700">
                  Upload a UTF-8 CSV file containing Employee Code, English/Amharic Names, Email, Job Title, Grade, and Target Unit Code.
                </div>
                <button
                  type="button"
                  onClick={downloadSampleEmployeeCsv}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Sample CSV
                </button>
              </div>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleEmployeeCsvUpload(file);
                }}
                className="block w-full rounded-md border border-dashed border-slate-300 p-6 text-xs text-slate-600"
              />
            </div>
          )}

          {importStep === 2 && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Detected <strong>{csvRawRows.length}</strong> data rows. Verify column mappings before running dry-run validation:
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {(Object.keys(colMap) as (keyof typeof colMap)[]).map((field) => (
                  <div key={field}>
                    <label className="block text-[11px] font-medium text-slate-700">{field}</label>
                    <select
                      value={colMap[field]}
                      onChange={(e) => setColMap({ ...colMap, [field]: Number(e.target.value) })}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {csvHeaders.map((h, i) => (
                        <option key={i} value={i}>
                          Col {i + 1}: {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {importStep === 3 && dryRunResult && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-md border border-slate-200 p-3">
                  <div className="text-slate-500">Total Rows</div>
                  <div className="mt-1 font-mono-tabular text-lg font-bold text-slate-900">{dryRunResult.totalRows}</div>
                </div>
                <div className="rounded-md border border-emerald-200 bg-emerald-50/40 p-3">
                  <div className="text-emerald-700">Valid Ready</div>
                  <div className="mt-1 font-mono-tabular text-lg font-bold text-emerald-800">{dryRunResult.validCount}</div>
                </div>
                <div className="rounded-md border border-red-200 bg-red-50/40 p-3">
                  <div className="text-red-700">Duplicates / Errors</div>
                  <div className="mt-1 font-mono-tabular text-lg font-bold text-red-800">{dryRunResult.errorCount}</div>
                </div>
              </div>

              {dryRunResult.errors.length > 0 && (
                <div className="max-h-48 overflow-y-auto rounded border border-red-200 bg-red-50/30 p-3 text-xs">
                  {dryRunResult.errors.map((er, i) => (
                    <div key={i} className="py-1 text-red-700">
                      Row {er.rowNumber} ({er.employeeCode}): {er.messages.join('; ')}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </EnterprisePopup>
    </div>
  );
};
