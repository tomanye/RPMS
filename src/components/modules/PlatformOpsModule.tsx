import React, { useCallback, useEffect, useState } from 'react';
import {
  Building,
  Cpu,
  KeyRound,
  Play,
  Plus,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  ApiClientItem,
  FeatureFlagItem,
  OutboxMessageItem,
  TenantItem,
} from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface PlatformWorkspacePayload {
  flags: FeatureFlagItem[];
  apiClients: ApiClientItem[];
  outbox: OutboxMessageItem[];
  tenants: TenantItem[];
}

export const PlatformOpsModule: React.FC = () => {
  const { lang, pushToast } = useAdmin();
  const [data, setData] = useState<PlatformWorkspacePayload | null>(null);
  const [tab, setTab] = useState<'flags' | 'clients' | 'outbox' | 'tenants'>('flags');
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [tenantModalOpen, setTenantModalOpen] = useState(false);
  const [issuedSecret, setIssuedSecret] = useState<string>('');
  const [error, setError] = useState('');

  const [clientForm, setClientForm] = useState({
    clientName: '',
    scopesCsv: 'org:read,kpi:read,appraisal:read',
  });

  const [tenantForm, setTenantForm] = useState({
    code: '',
    nameEn: '',
    hostDomain: '',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<PlatformWorkspacePayload>('/api/platform/workspace');
      setData(res);
    } catch (err) {
      pushToast({ title: 'Platform Ops Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleFlag = async (key: string) => {
    try {
      const updated = await apiRequest<FeatureFlagItem>(`/api/platform/flags/${encodeURIComponent(key)}/toggle`, {
        method: 'POST',
      });
      await loadData();
      pushToast({
        title: 'Feature Flag Updated',
        message: `${updated.key} is now ${updated.enabled ? 'Enabled' : 'Disabled'}.`,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Flag Toggle Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleIssueClient = async () => {
    if (!clientForm.clientName.trim()) {
      setError('API client application name is required.');
      return;
    }
    try {
      const res = await apiRequest<{ client: ApiClientItem; generatedSecretOnce: string }>(
        '/api/platform/api-clients',
        {
          method: 'POST',
          body: JSON.stringify({
            clientName: clientForm.clientName,
            scopes: clientForm.scopesCsv
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          }),
        }
      );
      setIssuedSecret(res.generatedSecretOnce);
      setClientModalOpen(false);
      setError('');
      setClientForm({ clientName: '', scopesCsv: 'org:read,kpi:read,appraisal:read' });
      await loadData();
      pushToast({ title: 'API Client Issued', message: res.client.clientName, kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleOutboxSweep = async () => {
    try {
      const res = await apiRequest<{ processed: number }>('/api/platform/outbox/sweep', {
        method: 'POST',
      });
      await loadData();
      pushToast({
        title: 'Outbox Sweep Triggered',
        message: `Processed ${res.processed} pending event(s).`,
        kind: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Outbox Sweep Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleCreateTenant = async () => {
    if (!tenantForm.code.trim() || !tenantForm.nameEn.trim() || !tenantForm.hostDomain.trim()) {
      setError('Tenant code, organization name, and host domain are required.');
      return;
    }
    try {
      const created = await apiRequest<TenantItem>('/api/platform/tenants', {
        method: 'POST',
        body: JSON.stringify(tenantForm),
      });
      setTenantModalOpen(false);
      setError('');
      setTenantForm({ code: '', nameEn: '', hostDomain: '' });
      await loadData();
      pushToast({ title: 'Tenant Provisioned', message: created.nameEn, kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {lang === 'am' ? 'የፕላትፎርም ኦፕሬሽን እና ባለብዙ-ተቋም' : 'Platform Operations, Integrations & Multi-Tenancy'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'am'
              ? 'የሲስተም Feature Flags፣ የAPI ደንበኞች ቁልፍ፣ Transactional Outbox እና ባለብዙ ተቋማትን ያስተዳድሩ።'
              : 'Administer runtime feature flags, external API credentials, transactional outbox delivery sweeps, and multi-tenant isolation.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PermissionGuard module="PlatformOps" action="Update">
            <button
              type="button"
              onClick={() => void handleOutboxSweep()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Play className="h-3.5 w-3.5 text-emerald-600" />
              <span>Run Outbox Sweep</span>
            </button>
          </PermissionGuard>
          <PermissionGuard module="PlatformOps" action="Create">
            <button
              type="button"
              onClick={() => {
                setError('');
                if (tab === 'tenants') setTenantModalOpen(true);
                else setClientModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{tab === 'tenants' ? 'Provision Tenant' : 'Issue API Client'}</span>
            </button>
          </PermissionGuard>
        </div>
      </div>

      {issuedSecret && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div>
            <strong>One-Time API Client Secret:</strong>{' '}
            <code className="ml-1 rounded bg-white px-2 py-0.5 font-mono-tabular font-bold text-slate-900">
              {issuedSecret}
            </code>{' '}
            <span className="ml-2 text-amber-800">Copy and store securely; it will not be displayed again.</span>
          </div>
          <button
            type="button"
            onClick={() => setIssuedSecret('')}
            className="rounded border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-medium text-amber-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2">
        {[
          { key: 'flags', label: `Feature Flags (${data?.flags.length ?? 0})`, icon: Cpu },
          { key: 'clients', label: `API Clients (${data?.apiClients.length ?? 0})`, icon: KeyRound },
          { key: 'outbox', label: `Transactional Outbox (${data?.outbox.length ?? 0})`, icon: RefreshCw },
          { key: 'tenants', label: `Tenants (${data?.tenants.length ?? 0})`, icon: Building },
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

      {tab === 'flags' && (
        <div className="grid gap-3 md:grid-cols-2">
          {(data?.flags ?? []).map((flag) => (
            <div key={flag.key} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono-tabular text-xs font-bold text-emerald-700">{flag.key}</div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900">{flag.labelEn}</div>
                  <p className="mt-1 text-xs text-slate-500">{flag.descriptionEn}</p>
                </div>
                <PermissionGuard module="PlatformOps" action="ManageSettings">
                  <button
                    type="button"
                    onClick={() => void handleToggleFlag(flag.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      flag.enabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    {flag.enabled ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
                    <span>{flag.enabled ? 'Enabled' : 'Disabled'}</span>
                  </button>
                </PermissionGuard>
              </div>
              <div className="mt-3 text-[11px] text-slate-400">
                Updated by {flag.updatedBy} · <DualDateText gcDate={flag.updatedAtGc} />
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'clients' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="divide-y divide-slate-100">
            {(data?.apiClients ?? []).map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs first:pt-0 last:pb-0">
                <div>
                  <div className="text-sm font-bold text-slate-900">{c.clientName}</div>
                  <div className="mt-0.5 font-mono-tabular text-slate-500">
                    Prefix: <strong>{c.clientKeyPrefix}...</strong> · Scopes: {c.scopes.join(', ')}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusMarker tone={c.active ? 'success' : 'neutral'} label={c.active ? 'Active' : 'Revoked'} />
                  <span className="text-[11px] text-slate-400">
                    <DualDateText gcDate={c.createdAtGc} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'outbox' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-2 pr-3">Event Type</th>
                <th className="py-2 pr-3">Aggregate ID</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3 text-right">Attempts</th>
                <th className="py-2 text-right">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.outbox ?? []).map((msg) => (
                <tr key={msg.id}>
                  <td className="py-2.5 pr-3 font-mono-tabular font-semibold text-slate-900">{msg.eventType}</td>
                  <td className="py-2.5 pr-3 font-mono-tabular text-slate-600">{msg.aggregateId}</td>
                  <td className="py-2.5 pr-3">
                    <StatusMarker
                      tone={msg.status === 'Processed' ? 'success' : msg.status === 'Failed' ? 'danger' : 'warning'}
                      label={msg.status}
                    />
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono-tabular text-slate-700">{msg.attempts}</td>
                  <td className="py-2.5 text-right text-[11px] text-slate-500">
                    <DualDateText gcDate={msg.createdAtGc} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'tenants' && (
        <div className="grid gap-3 md:grid-cols-2">
          {(data?.tenants ?? []).map((ten) => (
            <div key={ten.id} className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular font-bold text-emerald-700">{ten.code}</span>
                <StatusMarker tone={ten.status === 'Active' ? 'success' : 'neutral'} label={ten.status} />
              </div>
              <div className="mt-1.5 text-sm font-bold text-slate-900">{ten.nameEn}</div>
              <div className="mt-0.5 text-slate-500">Host: {ten.hostDomain}</div>
              <div className="mt-2.5 flex justify-between text-slate-600 tabular-nums">
                <span>
                  Active Users: <strong>{ten.activeUsers.toLocaleString()}</strong>
                </span>
                <span>
                  Created <DualDateText gcDate={ten.createdAtGc} />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Issue API Client Modal */}
      <EnterprisePopup
        open={clientModalOpen}
        onClose={() => setClientModalOpen(false)}
        title="Issue Integration API Client Credential"
        footer={
          <>
            <button type="button" onClick={() => setClientModalOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
              Cancel
            </button>
            <button type="button" onClick={handleIssueClient} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
              Generate Key
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div>
            <label className="block font-medium text-slate-700">Client System Name *</label>
            <input
              value={clientForm.clientName}
              onChange={(e) => setClientForm({ ...clientForm, clientName: e.target.value })}
              placeholder="ERP Payroll & Attendance Bridge"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700">Granted Scopes (comma-separated)</label>
            <input
              value={clientForm.scopesCsv}
              onChange={(e) => setClientForm({ ...clientForm, scopesCsv: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
        </div>
      </EnterprisePopup>

      {/* Provision Tenant Modal */}
      <EnterprisePopup
        open={tenantModalOpen}
        onClose={() => setTenantModalOpen(false)}
        title="Provision New Enterprise Tenant"
        footer={
          <>
            <button type="button" onClick={() => setTenantModalOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
              Cancel
            </button>
            <button type="button" onClick={handleCreateTenant} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
              Create Tenant
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Tenant Code *</label>
              <input
                value={tenantForm.code}
                onChange={(e) => setTenantForm({ ...tenantForm, code: e.target.value })}
                placeholder="EPSS-HUB-NORTH"
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Host Domain *</label>
              <input
                value={tenantForm.hostDomain}
                onChange={(e) => setTenantForm({ ...tenantForm, hostDomain: e.target.value })}
                placeholder="north.epdms.epss.gov.et"
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Organization Name *</label>
            <input
              value={tenantForm.nameEn}
              onChange={(e) => setTenantForm({ ...tenantForm, nameEn: e.target.value })}
              placeholder="EPSS Northern Regional Hub Cluster"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
