import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileArchive,
  Inbox,
  Lock,
  Plus,
  ShieldAlert,
  Unlock,
  Upload,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  AccessReviewCampaign,
  ApprovalTaskItem,
  EvidenceDocument,
} from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface ApprovalHubPayload {
  tasks: ApprovalTaskItem[];
  documents: EvidenceDocument[];
  accessReviews: AccessReviewCampaign[];
  sodConflicts: { username: string; reason: string }[];
}

export const ApprovalHubModule: React.FC<{
  initialTab?: 'inbox' | 'documents' | 'access';
}> = ({ initialTab = 'inbox' }) => {
  const { lang, pushToast } = useAdmin();
  const [data, setData] = useState<ApprovalHubPayload | null>(null);
  const [tab, setTab] = useState<'inbox' | 'documents' | 'access'>(initialTab);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [docForm, setDocForm] = useState({
    titleEn: '',
    kpiCode: 'KPI-01',
    retentionYears: 7,
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<ApprovalHubPayload>('/api/governance/approval-hub');
      setData(res);
    } catch (err) {
      pushToast({ title: 'Approval & Vault Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleTaskAction = async (id: string, decision: 'Approved' | 'Rejected' | 'Cancelled') => {
    try {
      await apiRequest(`/api/governance/approvals/${id}/act`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      await loadData();
      pushToast({ title: `Task ${decision}`, message: `Workflow item updated to ${decision}.`, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Approval Action Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleUploadDoc = async () => {
    if (!docForm.titleEn.trim() || !docForm.kpiCode.trim()) {
      setError('Document title and KPI reference code are required.');
      return;
    }
    try {
      const created = await apiRequest<EvidenceDocument>('/api/governance/documents', {
        method: 'POST',
        body: JSON.stringify(docForm),
      });
      setDocModalOpen(false);
      setError('');
      setDocForm({ titleEn: '', kpiCode: 'KPI-01', retentionYears: 7 });
      await loadData();
      pushToast({ title: 'Evidence Registered', message: created.documentCode, kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDocAction = async (id: string, action: 'CheckOut' | 'CheckIn' | 'NewVersion' | 'LegalHold') => {
    try {
      await apiRequest(`/api/governance/documents/${id}/action`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      await loadData();
      pushToast({ title: 'Document Control Updated', message: `Applied ${action} policy.`, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Document Action Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {lang === 'am' ? 'የማጽደቂያ ሳጥን እና የማስረጃ ካዝና' : 'Approval Inbox & Evidence Control Vault'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'am'
              ? 'የውሳኔ ጥያቄዎችን ያጽድቁ፣ የKPI ማስረጃ ሰነዶችን (Check-Out / Legal Hold / Retention) እና የመዳረሻ ግምገማን ያስተዳድሩ።'
              : 'Process cross-module workflow approvals, govern versioned KPI evidence documents with legal hold/retention, and inspect SoD access reviews.'}
          </p>
        </div>

        <PermissionGuard module="ApprovalHub" action="Create">
          <button
            type="button"
            onClick={() => {
              setError('');
              setDocModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Register Evidence Document</span>
          </button>
        </PermissionGuard>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2">
        {[
          { key: 'inbox', label: `Approval Inbox (${(data?.tasks ?? []).filter((t) => t.status === 'Pending').length} pending)`, icon: Inbox },
          { key: 'documents', label: `Evidence Document Vault (${data?.documents.length ?? 0})`, icon: FileArchive },
          { key: 'access', label: `Access Reviews & SoD (${data?.accessReviews.length ?? 0})`, icon: UserCheck },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                active ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'inbox' && (
        <div className="space-y-3">
          {(data?.tasks ?? []).map((task) => (
            <div key={task.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-bold text-emerald-700">{task.referenceCode}</span>
                    <span className="text-xs font-medium text-slate-500">{task.entityType}</span>
                    <StatusMarker
                      tone={
                        task.status === 'Approved'
                          ? 'success'
                          : task.status === 'Rejected' || task.status === 'Cancelled'
                          ? 'danger'
                          : 'warning'
                      }
                      label={task.status}
                    />
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">{task.titleEn}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {task.orgUnitNameEn} · Requested by {task.requestedBy} · Assigned Role: {task.assignedToRole}
                  </p>
                  {task.remarks && <p className="mt-1.5 text-xs text-slate-600">Remarks: {task.remarks}</p>}
                </div>

                <div className="flex flex-col items-end gap-2">
                  <div className="text-[11px] text-slate-400">
                    SLA Due: <DualDateText gcDate={task.slaDueAtGc} />
                  </div>
                  {task.status === 'Pending' && (
                    <div className="flex items-center gap-1.5">
                      <PermissionGuard module="ApprovalHub" action="Approve">
                        <button
                          type="button"
                          onClick={() => void handleTaskAction(task.id, 'Approved')}
                          className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                      </PermissionGuard>
                      <PermissionGuard module="ApprovalHub" action="Reject">
                        <button
                          type="button"
                          onClick={() => void handleTaskAction(task.id, 'Rejected')}
                          className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </PermissionGuard>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'documents' && (
        <div className="space-y-3">
          {(data?.documents ?? []).map((doc) => (
            <div key={doc.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-bold text-slate-900">{doc.documentCode}</span>
                    <span className="font-mono-tabular text-xs text-slate-500">v{doc.versionNumber}.0</span>
                    <StatusMarker
                      tone={
                        doc.status === 'LegalHold'
                          ? 'danger'
                          : doc.status === 'CheckedOut'
                          ? 'warning'
                          : 'success'
                      }
                      label={doc.status}
                    />
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">{doc.titleEn}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    KPI: <strong className="font-mono-tabular">{doc.kpiCode}</strong> · {doc.orgUnitNameEn} · Retention:{' '}
                    <strong>{doc.retentionYears} yrs</strong> · Uploaded by {doc.uploadedBy}
                  </p>
                  {doc.checkedOutBy && (
                    <p className="mt-1 text-xs font-medium text-amber-700">Checked out by {doc.checkedOutBy}</p>
                  )}
                </div>

                <PermissionGuard module="ApprovalHub" action="Update">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {doc.checkedOutBy ? (
                      <button
                        type="button"
                        onClick={() => void handleDocAction(doc.id, 'CheckIn')}
                        className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
                      >
                        <Unlock className="h-3 w-3" />
                        <span>Check In</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleDocAction(doc.id, 'CheckOut')}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        <Lock className="h-3 w-3" />
                        <span>Check Out</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDocAction(doc.id, 'NewVersion')}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      <Upload className="h-3 w-3" />
                      <span>Bump Version</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDocAction(doc.id, 'LegalHold')}
                      className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium ${
                        doc.legalHold
                          ? 'border-red-300 bg-red-50 text-red-700'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <ShieldAlert className="h-3 w-3" />
                      <span>{doc.legalHold ? 'Release Hold' : 'Legal Hold'}</span>
                    </button>
                  </div>
                </PermissionGuard>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'access' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-slate-900">Periodic Access Review Campaigns</h2>
            <div className="mt-3 space-y-3">
              {(data?.accessReviews ?? []).map((rev) => {
                const pct = Math.round((rev.reviewedCount / Math.max(1, rev.totalAccounts)) * 100);
                return (
                  <div key={rev.id} className="rounded-lg border border-slate-200 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{rev.campaignName}</span>
                      <StatusMarker tone={rev.status === 'Completed' ? 'success' : 'warning'} label={rev.status} />
                    </div>
                    <div className="mt-1 text-slate-500">
                      Scope: {rev.scopeLabel} · Reviewer: {rev.reviewerName} · Due: <DualDateText gcDate={rev.dueDateGc} />
                    </div>
                    <div className="mt-2.5">
                      <div className="flex justify-between tabular-nums text-[11px] text-slate-600">
                        <span>Certified Accounts</span>
                        <strong>{rev.reviewedCount} / {rev.totalAccounts} ({pct}%)</strong>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-slate-900">Segregation of Duties (SoD) Matrix Scan</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Detects accounts holding incompatible creator + auditor privilege combinations.
            </p>
            <div className="mt-4 space-y-2 text-xs">
              {(data?.sodConflicts ?? []).length === 0 ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4 text-emerald-800">
                  Zero Segregation-of-Duties (SoD) privilege conflicts detected across active accounts.
                </div>
              ) : (
                (data?.sodConflicts ?? []).map((c) => (
                  <div key={c.username} className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">
                    <strong>{c.username}</strong>: {c.reason}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upload Evidence Modal */}
      <EnterprisePopup
        open={docModalOpen}
        onClose={() => setDocModalOpen(false)}
        title="Register KPI Evidence Document"
        footer={
          <>
            <button type="button" onClick={() => setDocModalOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
              Cancel
            </button>
            <button type="button" onClick={handleUploadDoc} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
              Register Document
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div>
            <label className="block font-medium text-slate-700">Document Title *</label>
            <input
              value={docForm.titleEn}
              onChange={(e) => setDocForm({ ...docForm, titleEn: e.target.value })}
              placeholder="Q2 Cold-Chain Calibration Audit Certificate"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">KPI Code *</label>
              <input
                value={docForm.kpiCode}
                onChange={(e) => setDocForm({ ...docForm, kpiCode: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Retention Period (Years)</label>
              <input
                type="number"
                min={1}
                max={25}
                value={docForm.retentionYears}
                onChange={(e) => setDocForm({ ...docForm, retentionYears: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 tabular-nums"
              />
            </div>
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
