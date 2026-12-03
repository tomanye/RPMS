import React, { useCallback, useEffect, useState } from 'react';
import { Check, Download, RotateCcw, Upload, XCircle } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  OrgUnit,
  PlanImportBatch,
  PlanImportParsedRow,
  ReportingPeriod,
} from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterpriseDataGrid, type GridColumn } from '../common/EnterpriseDataGrid';
import { StatusMarker } from '../common/StatusMarker';

export const PlanImportModule: React.FC = () => {
  const { dict, can, pushToast } = useAdmin();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [templateFormat, setTemplateFormat] = useState<PlanImportBatch['templateFormat']>('2019_Historical');
  const [fileName, setFileName] = useState('');
  const [periodId, setPeriodId] = useState('PER-2019-EC');
  const [orgUnitId, setOrgUnitId] = useState('ORG-BR-01');

  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [colMap, setColMap] = useState({
    perspective: 0,
    objectiveCode: 1,
    objectiveTitle: 2,
    objectiveWeight: 3,
    kpiCode: 4,
    kpiName: 5,
    measurementType: 6,
    polarity: 7,
    q1Target: 8,
    q2Target: 9,
    q3Target: 10,
    q4Target: 11,
    parentAlignmentCode: 12,
  });

  const [validationRes, setValidationRes] = useState<{
    rows: PlanImportParsedRow[];
    totalRows: number;
    validRows: number;
    errorRows: number;
    perspectiveWeightSummary: PlanImportBatch['perspectiveWeightSummary'];
    totalPerspectiveWeight: number;
  } | null>(null);

  const [batches, setBatches] = useState<PlanImportBatch[]>([]);
  const [periods, setPeriods] = useState<ReportingPeriod[]>([]);
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [page, setPage] = useState(1);

  const loadData = useCallback(async () => {
    const [bList, gov, org] = await Promise.all([
      apiRequest<PlanImportBatch[]>('/api/admin/plan-imports'),
      apiRequest<{ periods: ReportingPeriod[] }>('/api/admin/governance'),
      apiRequest<{ units: OrgUnit[] }>('/api/admin/org-units'),
    ]);
    setBatches(Array.isArray(bList) ? bList : []);
    setPeriods(Array.isArray(gov?.periods) ? gov.periods : []);
    setOrgUnits(Array.isArray(org?.units) ? org.units : []);
  }, []);

  useEffect(() => {
    loadData().catch(() => {});
  }, [loadData]);

  const downloadTemplate = (format: '2019_Historical' | 'Standard_BSC_2026') => {
    const rows =
      format === '2019_Historical'
        ? [
            'Perspective,ObjCode,ObjTitle,ObjWeight,KpiCode,KpiName,MeasureType,Polarity,Q1,Q2,Q3,Q4,ParentCode',
            'Financial,SO-FIN-01,Optimize Budget Utilization,20,KPI-001,Budget Utilization Rate,Percentage,Positive,90,92,94,95,GD-FIN-01',
            'Customer,SO-CUS-01,Ensure Commodity Availability,30,KPI-003,Vital Line-Fill Rate,Percentage,Positive,88,90,91,93,GD-CUS-01',
            'InternalProcess,SO-INT-01,Reduce Order Fulfillment Lead Time,35,KPI-005,Dispatch Cycle Time,Duration,Negative,7,6,5,5,GD-INT-01',
            'LearningGrowth,SO-LRN-01,Accelerate EPDMS Digital Adoption,15,KPI-010,Staff Training Completion,CompletionPercent,Positive,50,75,90,100,GD-LRN-01',
          ]
        : [
            'Perspective,ObjectiveCode,ObjectiveTitle,ObjectiveWeight,KpiCode,KpiName,MeasurementType,Polarity,Q1Target,Q2Target,Q3Target,Q4Target,ParentAlignmentCode',
            'Financial,SO-FIN-01,Budget & Cost Stewardship,25,KPI-001,Program Budget Utilization,Percentage,Positive,90,92,94,96,GD-FIN-01',
            'Customer,SO-CUS-01,Facility & Branch Satisfaction,25,KPI-004,Stakeholder Satisfaction Index,Mean,Positive,4.0,4.1,4.2,4.4,GD-CUS-01',
            'InternalProcess,SO-INT-01,Cold-Chain Quality Compliance,30,KPI-006,Product Wastage Rate,Ratio,Inverse,2.0,1.8,1.6,1.5,GD-INT-01',
            'LearningGrowth,SO-LRN-01,Digital Workforce Readiness,20,KPI-010,EPDMS Competency Rate,CompletionPercent,Positive,60,80,95,100,GD-LRN-01',
          ];
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = format === '2019_Historical' ? '2019_BSC_Historical_Template.csv' : '2026_BSC_Standard_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadSampleDirectly = () => {
    const sampleHeaders = [
      'Perspective',
      'ObjectiveCode',
      'ObjectiveTitle',
      'ObjectiveWeight',
      'KpiCode',
      'KpiName',
      'MeasurementType',
      'Polarity',
      'Q1Target',
      'Q2Target',
      'Q3Target',
      'Q4Target',
      'ParentAlignmentCode',
    ];
    const sampleData = [
      ['Financial', 'SO-FIN-01', 'Optimize Budget Utilization', '20', 'KPI-001', 'Budget Utilization Rate', 'Percentage', 'Positive', '90', '92', '94', '95', 'GD-FIN-01'],
      ['Customer', 'SO-CUS-01', 'Ensure Commodity Availability', '30', 'KPI-003', 'Vital Line-Fill Rate', 'Percentage', 'Positive', '88', '90', '91', '93', 'GD-CUS-01'],
      ['InternalProcess', 'SO-INT-01', 'Reduce Fulfillment Lead Time', '35', 'KPI-005', 'Dispatch Cycle Time', 'Duration', 'Negative', '7', '6', '5', '5', 'GD-INT-01'],
      ['LearningGrowth', 'SO-LRN-01', 'Accelerate EPDMS Adoption', '15', 'KPI-010', 'Staff Training Completion', 'CompletionPercent', 'Positive', '50', '75', '90', '100', 'GD-LRN-01'],
    ];
    setFileName(templateFormat === '2019_Historical' ? '2019_Historical_Branch_Plan.csv' : 'FY2019_BSC_Plan.csv');
    setHeaders(sampleHeaders);
    setRawRows(sampleData);
    setStep(2);
  };

  const handleFileUpload = async (file: File) => {
    const text = await file.text();
    const lines = text
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return;
    const parseLine = (line: string) =>
      line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    setFileName(file.name);
    setHeaders(parseLine(lines[0]));
    setRawRows(lines.slice(1).map(parseLine));
    setStep(2);
  };

  const runValidation = async () => {
    const mapped = rawRows.map((r) => ({
      perspective: r[colMap.perspective] || '',
      objectiveCode: r[colMap.objectiveCode] || '',
      objectiveTitle: r[colMap.objectiveTitle] || '',
      objectiveWeight: Number(r[colMap.objectiveWeight] || 0),
      kpiCode: r[colMap.kpiCode] || '',
      kpiName: r[colMap.kpiName] || '',
      measurementType: r[colMap.measurementType] || 'Percentage',
      polarity: r[colMap.polarity] || 'Positive',
      q1Target: Number(r[colMap.q1Target] || 0),
      q2Target: Number(r[colMap.q2Target] || 0),
      q3Target: Number(r[colMap.q3Target] || 0),
      q4Target: Number(r[colMap.q4Target] || 0),
      parentAlignmentCode: r[colMap.parentAlignmentCode] || '',
    }));

    const res = await apiRequest<typeof validationRes>('/api/admin/plan-imports/validate', {
      method: 'POST',
      body: JSON.stringify({ rows: mapped }),
    });
    setValidationRes(res);
    setStep(3);
  };

  const downloadErrorCsv = () => {
    if (!validationRes) return;
    const errRows = validationRes.rows.filter((r) => r.errors.length > 0);
    const lines = [
      'RowNumber,ObjectiveCode,KpiCode,Errors',
      ...errRows.map((r) => `${r.rowNumber},"${r.objectiveCode}","${r.kpiCode}","${r.errors.join('; ')}"`),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plan_import_errors.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const commitBatch = async () => {
    if (!validationRes) return;
    try {
      await apiRequest('/api/admin/plan-imports/commit', {
        method: 'POST',
        body: JSON.stringify({
          fileName,
          templateFormat,
          periodId,
          orgUnitId,
          rows: validationRes.rows,
          perspectiveWeightSummary: validationRes.perspectiveWeightSummary,
        }),
      });
      setStep(1);
      setValidationRes(null);
      await loadData();
      pushToast({
        title: 'Plan Batch Submitted',
        message: 'Strategic plan batch submitted for formal approval',
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Submission Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleBatchAction = async (batchId: string, action: 'approve' | 'reject' | 'rollback') => {
    try {
      await apiRequest(`/api/admin/plan-imports/${batchId}/${action}`, { method: 'POST' });
      await loadData();
      if (action === 'approve') {
        setTimeout(() => loadData(), 1600);
      }
      pushToast({
        title: `Batch ${action}`,
        message: `Processed batch ${batchId}`,
        kind: 'info',
      });
    } catch (err) {
      pushToast({ title: 'Action Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  const historyCols: GridColumn<PlanImportBatch>[] = [
    {
      key: 'batchCode',
      header: 'Batch Code',
      render: (b) => (
        <div>
          <div className="font-mono-tabular font-semibold text-slate-900">{b.batchCode}</div>
          <div className="text-[11px] text-slate-500">{b.fileName}</div>
        </div>
      ),
      exportValue: (b) => b.batchCode,
    },
    {
      key: 'templateFormat',
      header: 'Template',
      render: (b) => <span className="text-slate-700">{b.templateFormat}</span>,
      exportValue: (b) => b.templateFormat,
    },
    {
      key: 'orgUnitNameEn',
      header: 'Organizational Unit',
      render: (b) => (
        <div>
          <div className="font-medium text-slate-800">{b.orgUnitNameEn}</div>
          <div className="text-[11px] text-slate-500">{b.periodNameEn}</div>
        </div>
      ),
      exportValue: (b) => b.orgUnitNameEn,
    },
    {
      key: 'rows',
      header: 'Valid / Total',
      align: 'right',
      render: (b) => (
        <span className="font-mono-tabular">
          {b.validRows} / {b.totalRows}
        </span>
      ),
      exportValue: (b) => `${b.validRows}/${b.totalRows}`,
    },
    {
      key: 'status',
      header: dict.common.status,
      render: (b) =>
        b.status === 'Completed' ? (
          <StatusMarker label="Completed" tone="success" icon="check" />
        ) : b.status === 'PendingApproval' ? (
          <StatusMarker label="Pending Approval" tone="warning" icon="clock" />
        ) : b.status === 'Processing' ? (
          <StatusMarker label="Processing" tone="info" icon="clock" />
        ) : (
          <StatusMarker label={b.status} tone="danger" icon="error" />
        ),
      exportValue: (b) => b.status,
    },
    {
      key: 'uploadedAtGc',
      header: 'Uploaded',
      render: (b) => (
        <div className="text-[11px]">
          <div>{b.uploadedBy}</div>
          <div className="text-slate-500"><DualDateText gcDate={b.uploadedAtGc} includeTime /></div>
        </div>
      ),
      exportValue: (b) => b.uploadedAtGc,
    },
    {
      key: 'actions',
      header: dict.common.actions,
      align: 'right',
      render: (b) => (
        <div className="inline-flex items-center gap-1">
          {b.status === 'PendingApproval' && (
            <>
              <PermissionGuard module="PlanImport" action="Approve">
                <button
                  type="button"
                  onClick={() => handleBatchAction(b.id, 'approve')}
                  className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                >
                  <Check className="h-3 w-3" />
                  {dict.common.approve}
                </button>
              </PermissionGuard>
              <PermissionGuard module="PlanImport" action="Reject">
                <button
                  type="button"
                  onClick={() => handleBatchAction(b.id, 'reject')}
                  className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-800 hover:bg-red-100"
                >
                  <XCircle className="h-3 w-3" />
                  {dict.common.reject}
                </button>
              </PermissionGuard>
            </>
          )}
          {b.status === 'Completed' && (
            <PermissionGuard module="PlanImport" action="Reject">
              <button
                type="button"
                onClick={() => handleBatchAction(b.id, 'rollback')}
                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3 w-3" />
                {dict.planImport.rollbackBatch}
              </button>
            </PermissionGuard>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{dict.planImport.title}</h1>
        <p className="mt-1 text-xs text-slate-500">{dict.planImport.subtitle}</p>
      </div>

      {/* 4-Step Wizard Card */}
      <PermissionGuard module="PlanImport" action="Create">
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-5">
          {/* Stepper Header */}
          <div className="grid grid-cols-2 gap-2 border-b border-slate-200 pb-4 sm:grid-cols-4">
            {[
              [1, dict.planImport.step1],
              [2, dict.planImport.step2],
              [3, dict.planImport.step3],
              [4, dict.planImport.step4],
            ].map(([num, label]) => (
              <div
                key={String(num)}
                className={`rounded-md border px-3 py-2 text-xs font-medium ${
                  step === num
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : step > Number(num)
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                {label}
              </div>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Template Format</label>
                  <select
                    value={templateFormat}
                    onChange={(e) => setTemplateFormat(e.target.value as PlanImportBatch['templateFormat'])}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  >
                    <option value="2019_Historical">2019 Historical BSC Format</option>
                    <option value="Standard_BSC_2026">Standard 2026 BSC Schema</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Target Period</label>
                  <select
                    value={periodId}
                    onChange={(e) => setPeriodId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  >
                    {periods.map((p) => (
                      <option key={p.id} value={p.id}>{p.code}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Target Org Unit / Branch</label>
                  <select
                    value={orgUnitId}
                    onChange={(e) => setOrgUnitId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  >
                    {orgUnits.map((o) => (
                      <option key={o.id} value={o.id}>{o.code} — {o.nameEn}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadTemplate('2019_Historical')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {dict.planImport.download2019}
                </button>
                <button
                  type="button"
                  onClick={() => downloadTemplate('Standard_BSC_2026')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {dict.planImport.downloadStandard}
                </button>
                <button
                  type="button"
                  onClick={loadSampleDirectly}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Load Sample 2019 BSC Plan into Wizard
                </button>
              </div>

              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
                className="block w-full rounded-md border border-dashed border-slate-300 p-6 text-xs text-slate-600"
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="text-xs text-slate-600">
                File: <strong>{fileName}</strong> ({rawRows.length} rows). Confirm column mapping:
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(Object.keys(colMap) as (keyof typeof colMap)[]).map((field) => (
                  <div key={field}>
                    <label className="block text-[11px] font-medium text-slate-700">{field}</label>
                    <select
                      value={colMap[field]}
                      onChange={(e) => setColMap({ ...colMap, [field]: Number(e.target.value) })}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      {headers.map((h, i) => (
                        <option key={i} value={i}>{i + 1}: {h}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="flex justify-between">
                <button type="button" onClick={() => setStep(1)} className="rounded-md border border-slate-300 px-4 py-2 text-xs">
                  {dict.common.previous}
                </button>
                <button type="button" onClick={runValidation} className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white">
                  {dict.common.next}
                </button>
              </div>
            </div>
          )}

          {step === 3 && validationRes && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded border border-slate-200 p-3">
                  <div className="text-slate-500">Total Rows</div>
                  <div className="mt-1 font-mono-tabular text-lg font-bold">{validationRes.totalRows}</div>
                </div>
                <div className="rounded border border-emerald-200 bg-emerald-50/40 p-3">
                  <div className="text-emerald-700">Valid Rows</div>
                  <div className="mt-1 font-mono-tabular text-lg font-bold text-emerald-800">{validationRes.validRows}</div>
                </div>
                <div className="rounded border border-red-200 bg-red-50/40 p-3">
                  <div className="text-red-700">Row Errors</div>
                  <div className="mt-1 font-mono-tabular text-lg font-bold text-red-800">{validationRes.errorRows}</div>
                </div>
                <div className="rounded border border-slate-200 p-3">
                  <div className="text-slate-500">Perspective Weight Total</div>
                  <div
                    className={`mt-1 font-mono-tabular text-lg font-bold ${
                      Math.abs(validationRes.totalPerspectiveWeight - 100) < 0.01 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {validationRes.totalPerspectiveWeight}%
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Perspective</th>
                      <th className="px-3 py-2">Objective</th>
                      <th className="px-3 py-2 text-right">Weight</th>
                      <th className="px-3 py-2">KPI</th>
                      <th className="px-3 py-2">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {validationRes.rows.map((r) => (
                      <tr key={r.rowNumber}>
                        <td className="px-3 py-2 font-mono-tabular">{r.rowNumber}</td>
                        <td className="px-3 py-2">{r.perspective}</td>
                        <td className="px-3 py-2">{r.objectiveCode} — {r.objectiveTitle}</td>
                        <td className="px-3 py-2 text-right font-mono-tabular">{r.objectiveWeight}%</td>
                        <td className="px-3 py-2">{r.kpiCode} — {r.kpiName}</td>
                        <td className="px-3 py-2">
                          {r.errors.length === 0 ? (
                            <StatusMarker label="Valid" tone="success" icon="check" />
                          ) : (
                            <StatusMarker label={r.errors.join('; ')} tone="danger" icon="error" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap justify-between gap-2">
                <button type="button" onClick={() => setStep(2)} className="rounded-md border border-slate-300 px-4 py-2 text-xs">
                  {dict.common.previous}
                </button>
                <div className="flex items-center gap-2">
                  {validationRes.errorRows > 0 && (
                    <button
                      type="button"
                      onClick={downloadErrorCsv}
                      className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {dict.planImport.downloadErrors}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={validationRes.errorRows > 0 || Math.abs(validationRes.totalPerspectiveWeight - 100) > 0.01}
                    onClick={() => setStep(4)}
                    className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-45"
                  >
                    {dict.common.next}
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 4 && validationRes && (
            <div className="space-y-4">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
                <div className="font-semibold text-slate-900">Perspective Weight Breakdown (Sum = 100%)</div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono-tabular">
                  <div>Financial: <strong>{validationRes.perspectiveWeightSummary.Financial}%</strong></div>
                  <div>Customer: <strong>{validationRes.perspectiveWeightSummary.Customer}%</strong></div>
                  <div>Internal Process: <strong>{validationRes.perspectiveWeightSummary.InternalProcess}%</strong></div>
                  <div>Learning & Growth: <strong>{validationRes.perspectiveWeightSummary.LearningGrowth}%</strong></div>
                </div>
              </div>

              <div className="flex justify-between">
                <button type="button" onClick={() => setStep(3)} className="rounded-md border border-slate-300 px-4 py-2 text-xs">
                  {dict.common.previous}
                </button>
                <button type="button" onClick={commitBatch} className="rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800">
                  {dict.common.finish}
                </button>
              </div>
            </div>
          )}
        </div>
      </PermissionGuard>

      {/* Import History DataGrid */}
      <div className="space-y-2">
        <h2 className="text-sm font-bold text-slate-900">{dict.planImport.historyTitle}</h2>
        <EnterpriseDataGrid
          rows={batches}
          columns={historyCols}
          rowKey={(b) => b.id}
          totalCount={batches.length}
          page={page}
          pageSize={15}
          onPageChange={setPage}
          canExport={can('PlanImport', 'Export')}
          canPrint={can('PlanImport', 'Print')}
          exportFilename="strategic_plan_import_history"
        />
      </div>
    </div>
  );
};
