import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquarePlus, Plus, ShieldCheck, Star, Users } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type { Employee, Feedback360Cycle, Feedback360Response } from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface Feedback360Payload {
  cycles: Feedback360Cycle[];
  responses: Feedback360Response[];
  employees: Employee[];
}

export const Feedback360Module: React.FC = () => {
  const { lang, pushToast } = useAdmin();
  const [data, setData] = useState<Feedback360Payload | null>(null);
  const [selectedCycleId, setSelectedCycleId] = useState<string>('');
  const [cycleModalOpen, setCycleModalOpen] = useState(false);
  const [respModalOpen, setRespModalOpen] = useState(false);
  const [error, setError] = useState('');

  const [cycleForm, setCycleForm] = useState({
    titleEn: '',
    subjectEmployeeId: '',
    dueDateGc: '2026-12-30',
  });

  const [respForm, setRespForm] = useState({
    raterRole: 'Peer' as Feedback360Response['raterRole'],
    leadershipScore: 4,
    collaborationScore: 5,
    executionScore: 4,
    strengthsComment: '',
    improvementComment: '',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<Feedback360Payload>('/api/performance/feedback360');
      setData(res);
      if (!selectedCycleId && res.cycles.length > 0) {
        setSelectedCycleId(res.cycles[0].id);
      }
      if (!cycleForm.subjectEmployeeId && res.employees.length > 0) {
        setCycleForm((f) => ({ ...f, subjectEmployeeId: res.employees[0].id }));
      }
    } catch (err) {
      pushToast({ title: '360° Feedback Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast, selectedCycleId, cycleForm.subjectEmployeeId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeCycle = useMemo(
    () => data?.cycles.find((c) => c.id === selectedCycleId) ?? data?.cycles[0] ?? null,
    [data, selectedCycleId]
  );

  const cycleResponses = useMemo(
    () => (data?.responses ?? []).filter((r) => activeCycle && r.cycleId === activeCycle.id),
    [data, activeCycle]
  );

  const handleLaunchCycle = async () => {
    if (!cycleForm.titleEn.trim() || !cycleForm.subjectEmployeeId) {
      setError('Cycle title and subject employee are required.');
      return;
    }
    try {
      const created = await apiRequest<Feedback360Cycle>('/api/performance/feedback360/cycles', {
        method: 'POST',
        body: JSON.stringify(cycleForm),
      });
      setCycleModalOpen(false);
      setSelectedCycleId(created.id);
      setError('');
      setCycleForm((f) => ({ ...f, titleEn: '' }));
      await loadData();
      pushToast({ title: '360° Cycle Launched', message: created.titleEn, kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSubmitResponse = async () => {
    if (!activeCycle) return;
    if (!respForm.strengthsComment.trim()) {
      setError('Please enter observed strengths commentary.');
      return;
    }
    try {
      await apiRequest(`/api/performance/feedback360/cycles/${activeCycle.id}/respond`, {
        method: 'POST',
        body: JSON.stringify(respForm),
      });
      setRespModalOpen(false);
      setError('');
      setRespForm((f) => ({ ...f, strengthsComment: '', improvementComment: '' }));
      await loadData();
      pushToast({
        title: 'Confidential Feedback Submitted',
        message: `${respForm.raterRole} response encrypted and aggregated.`,
        kind: 'success',
      });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {lang === 'am' ? '360° ባለብዙ ምንጭ ግምገማ' : '360° Multi-Rater Confidential Feedback'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'am'
              ? 'ከራስ፣ ከኃላፊ፣ ከባልደረባ እና ከስር ሠራተኞች የሚሰጥ ሚስጥራዊ የብቃት ግብረ-መልስ ያስተዳድሩ።'
              : 'Run confidential multi-rater feedback cycles across Self, Supervisor, Peer, and Subordinate perspectives.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeCycle && (
            <PermissionGuard module="Feedback360" action="Update">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setRespModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 text-emerald-700" />
                <span>Submit Confidential Rating</span>
              </button>
            </PermissionGuard>
          )}
          <PermissionGuard module="Feedback360" action="Create">
            <button
              type="button"
              onClick={() => {
                setError('');
                setCycleModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Launch 360° Cycle</span>
            </button>
          </PermissionGuard>
        </div>
      </div>

      {/* Cycle Selector Grid */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {(data?.cycles ?? []).map((c) => {
          const isSelected = activeCycle?.id === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCycleId(c.id)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                isSelected
                  ? 'border-emerald-400 bg-emerald-50/40'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs font-semibold text-emerald-700">{c.id}</span>
                <StatusMarker tone={c.status === 'Active' ? 'success' : 'neutral'} label={c.status} />
              </div>
              <div className="mt-1.5 text-sm font-bold text-slate-900">{c.titleEn}</div>
              <div className="mt-0.5 text-xs text-slate-600">
                Subject: {c.subjectEmployeeNameEn} · {c.orgUnitNameEn}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  {c.responsesCount} responses
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  {c.avgRating.toFixed(2)} / 5.0
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Cycle Confidential Responses */}
      {activeCycle && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{activeCycle.titleEn}</h2>
              <p className="text-xs text-slate-500">
                Subject: <strong>{activeCycle.subjectEmployeeNameEn}</strong> · Due:{' '}
                <DualDateText gcDate={activeCycle.dueDateGc} />
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Rater Identities Anonymized</span>
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {cycleResponses.map((r) => (
              <div key={r.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StatusMarker tone="info" label={r.raterRole} />
                    <span className="text-[11px] text-slate-400">
                      <DualDateText gcDate={r.submittedAtGc} />
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs tabular-nums text-slate-700">
                    <span>
                      Leadership: <strong className="text-slate-900">{r.leadershipScore}/5</strong>
                    </span>
                    <span>
                      Collaboration: <strong className="text-slate-900">{r.collaborationScore}/5</strong>
                    </span>
                    <span>
                      Execution: <strong className="text-slate-900">{r.executionScore}/5</strong>
                    </span>
                  </div>
                </div>
                <div className="mt-2 grid gap-2 md:grid-cols-2 text-xs">
                  <div className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
                    <span className="font-semibold text-slate-900">Strengths: </span>
                    {r.strengthsComment}
                  </div>
                  <div className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
                    <span className="font-semibold text-slate-900">Growth Area: </span>
                    {r.improvementComment}
                  </div>
                </div>
              </div>
            ))}
            {cycleResponses.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500">
                No rater submissions recorded for this cycle yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Launch Cycle Modal */}
      <EnterprisePopup
        open={cycleModalOpen}
        onClose={() => setCycleModalOpen(false)}
        title="Launch 360° Feedback Cycle"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCycleModalOpen(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleLaunchCycle}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Launch Cycle
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div>
            <label className="block font-medium text-slate-700">Cycle Title *</label>
            <input
              value={cycleForm.titleEn}
              onChange={(e) => setCycleForm({ ...cycleForm, titleEn: e.target.value })}
              placeholder="FY 2019 EC Leadership 360° Review"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700">Subject Employee *</label>
            <select
              value={cycleForm.subjectEmployeeId}
              onChange={(e) => setCycleForm({ ...cycleForm, subjectEmployeeId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            >
              {(data?.employees ?? []).map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeCode} — {emp.fullNameEn} ({emp.jobTitleEn})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Submission Deadline</label>
            <input
              type="date"
              value={cycleForm.dueDateGc}
              onChange={(e) => setCycleForm({ ...cycleForm, dueDateGc: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
        </div>
      </EnterprisePopup>

      {/* Submit Rater Response Modal */}
      <EnterprisePopup
        open={respModalOpen}
        onClose={() => setRespModalOpen(false)}
        title={`Submit 360° Feedback · ${activeCycle?.subjectEmployeeNameEn ?? ''}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setRespModalOpen(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmitResponse}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Submit Response
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div>
            <label className="block font-medium text-slate-700">Rater Relationship</label>
            <select
              value={respForm.raterRole}
              onChange={(e) =>
                setRespForm({ ...respForm, raterRole: e.target.value as Feedback360Response['raterRole'] })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            >
              <option value="Self">Self Assessment</option>
              <option value="Supervisor">Direct Supervisor</option>
              <option value="Peer">Cross-Department Peer</option>
              <option value="Subordinate">Direct Subordinate</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-medium text-slate-700">Leadership (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={respForm.leadershipScore}
                onChange={(e) => setRespForm({ ...respForm, leadershipScore: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Collaboration (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={respForm.collaborationScore}
                onChange={(e) => setRespForm({ ...respForm, collaborationScore: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Execution (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={respForm.executionScore}
                onChange={(e) => setRespForm({ ...respForm, executionScore: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Key Strengths *</label>
            <textarea
              rows={2}
              value={respForm.strengthsComment}
              onChange={(e) => setRespForm({ ...respForm, strengthsComment: e.target.value })}
              placeholder="Describe key leadership or execution strengths..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700">Recommended Growth Areas</label>
            <textarea
              rows={2}
              value={respForm.improvementComment}
              onChange={(e) => setRespForm({ ...respForm, improvementComment: e.target.value })}
              placeholder="Constructive coaching focus..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
