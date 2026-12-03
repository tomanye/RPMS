import React, { useCallback, useEffect, useState } from 'react';
import { BellRing, Mail, MessageSquare, Plus, Send } from 'lucide-react';
import { PermissionGuard, useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  DiscussionThread,
  NotificationPreference,
  NotificationTemplate,
} from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';
import { EnterprisePopup } from '../common/EnterprisePopup';
import { StatusMarker } from '../common/StatusMarker';

interface EngagementPayload {
  threads: DiscussionThread[];
  preferences: NotificationPreference[];
  templates: NotificationTemplate[];
}

export const EngagementHubModule: React.FC<{
  initialTab?: 'threads' | 'preferences' | 'templates';
}> = ({ initialTab = 'threads' }) => {
  const { lang, pushToast } = useAdmin();
  const [data, setData] = useState<EngagementPayload | null>(null);
  const [tab, setTab] = useState<'threads' | 'preferences' | 'templates'>(initialTab);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [threadForm, setThreadForm] = useState({
    subjectType: 'Objective' as DiscussionThread['subjectType'],
    subjectCode: 'GD-PROC-01',
    subjectTitleEn: '',
    initialComment: '',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<EngagementPayload>('/api/engagement/workspace');
      setData(res);
    } catch (err) {
      pushToast({ title: 'Engagement Hub Error', message: (err as Error).message, kind: 'error' });
    }
  }, [pushToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateThread = async () => {
    if (!threadForm.subjectCode.trim() || !threadForm.subjectTitleEn.trim() || !threadForm.initialComment.trim()) {
      setError('Subject code, title, and opening comment are required.');
      return;
    }
    try {
      await apiRequest('/api/engagement/threads', {
        method: 'POST',
        body: JSON.stringify(threadForm),
      });
      setModalOpen(false);
      setError('');
      setThreadForm((f) => ({ ...f, subjectTitleEn: '', initialComment: '' }));
      await loadData();
      pushToast({ title: 'Discussion Thread Started', message: threadForm.subjectCode, kind: 'success' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handlePostComment = async (threadId: string) => {
    const body = replyDrafts[threadId]?.trim();
    if (!body) return;
    try {
      await apiRequest(`/api/engagement/threads/${threadId}/comment`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
      setReplyDrafts((prev) => ({ ...prev, [threadId]: '' }));
      await loadData();
      pushToast({ title: 'Comment Posted', message: 'Contextual thread updated.', kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Comment Error', message: (err as Error).message, kind: 'error' });
    }
  };

  const handleTogglePref = async (pref: NotificationPreference, patch: Partial<NotificationPreference>) => {
    try {
      await apiRequest('/api/engagement/preferences', {
        method: 'PUT',
        body: JSON.stringify({ eventKey: pref.eventKey, ...patch }),
      });
      await loadData();
      pushToast({ title: 'Preference Saved', message: pref.labelEn, kind: 'success' });
    } catch (err) {
      pushToast({ title: 'Update Failed', message: (err as Error).message, kind: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {lang === 'am' ? 'ውይይቶች እና የማሳወቂያ ማዕከል' : 'Discussions & Communication Center'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {lang === 'am'
              ? 'በBSC ዓላማዎች እና KPIs ላይ አውዳዊ ውይይቶችን ያካሂዱ እና የማሳወቂያ ምርጫዎችን ያዋቅሩ።'
              : 'Collaborate on strategic objectives, KPIs, and appraisals via contextual threads and configure notification delivery rules.'}
          </p>
        </div>

        <PermissionGuard module="EngagementHub" action="Create">
          <button
            type="button"
            onClick={() => {
              setError('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Discussion Thread</span>
          </button>
        </PermissionGuard>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2">
        {[
          { key: 'threads', label: `Contextual Threads (${data?.threads.length ?? 0})`, icon: MessageSquare },
          { key: 'preferences', label: 'Notification Preferences', icon: BellRing },
          { key: 'templates', label: `Message Templates (${data?.templates.length ?? 0})`, icon: Mail },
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

      {tab === 'threads' && (
        <div className="space-y-4">
          {(data?.threads ?? []).map((thr) => (
            <div key={thr.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-bold text-emerald-700">{thr.subjectCode}</span>
                    <span className="text-xs text-slate-400">· {thr.subjectType}</span>
                  </div>
                  <h3 className="mt-0.5 text-sm font-bold text-slate-900">{thr.subjectTitleEn}</h3>
                </div>
                <StatusMarker tone={thr.locked ? 'warning' : 'success'} label={thr.locked ? 'Locked' : 'Open'} />
              </div>

              <div className="mt-3 space-y-2.5">
                {thr.comments.map((c) => (
                  <div key={c.id} className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        <strong className="text-slate-900">{c.authorName}</strong> · {c.authorRole}
                      </span>
                      <DualDateText gcDate={c.timestampGc} />
                    </div>
                    <p className="mt-1 text-slate-700">{c.body}</p>
                  </div>
                ))}
              </div>

              {!thr.locked && (
                <PermissionGuard module="EngagementHub" action="Update">
                  <div className="mt-3 flex gap-2">
                    <input
                      value={replyDrafts[thr.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [thr.id]: e.target.value }))}
                      placeholder="Write a reply or action update..."
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handlePostComment(thr.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Reply</span>
                    </button>
                  </div>
                </PermissionGuard>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'preferences' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-slate-900">Channel & Digest Delivery Preferences</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {(data?.preferences ?? []).map((pref) => (
              <div key={pref.eventKey} className="flex flex-wrap items-center justify-between gap-4 py-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{pref.labelEn}</div>
                  <div className="font-mono-tabular text-[11px] text-slate-400">{pref.eventKey}</div>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={pref.inAppEnabled}
                      onChange={(e) => void handleTogglePref(pref, { inAppEnabled: e.target.checked })}
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span>In-App Bell</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={pref.emailEnabled}
                      onChange={(e) => void handleTogglePref(pref, { emailEnabled: e.target.checked })}
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span>Email Alert</span>
                  </label>
                  <select
                    value={pref.digestMode}
                    onChange={(e) =>
                      void handleTogglePref(pref, {
                        digestMode: e.target.value as NotificationPreference['digestMode'],
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                  >
                    <option value="Immediate">Immediate</option>
                    <option value="Daily">Daily Digest</option>
                    <option value="Weekly">Weekly Summary</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="grid gap-3 md:grid-cols-2">
          {(data?.templates ?? []).map((tpl) => (
            <div key={tpl.id} className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular font-bold text-emerald-700">{tpl.code}</span>
                <StatusMarker tone="info" label={tpl.channel} />
              </div>
              <div className="mt-1.5 text-sm font-bold text-slate-900">{tpl.subjectEn}</div>
              <p className="mt-2 rounded-lg bg-slate-50 p-2.5 font-mono-tabular text-[11px] text-slate-700">
                {tpl.bodyTemplateEn}
              </p>
              <div className="mt-2 text-[11px] text-slate-400">
                Updated <DualDateText gcDate={tpl.updatedAtGc} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Thread Modal */}
      <EnterprisePopup
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Start Contextual Discussion Thread"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
              Cancel
            </button>
            <button type="button" onClick={handleCreateThread} className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
              Post Thread
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Subject Type</label>
              <select
                value={threadForm.subjectType}
                onChange={(e) =>
                  setThreadForm({ ...threadForm, subjectType: e.target.value as DiscussionThread['subjectType'] })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              >
                <option value="Objective">Objective</option>
                <option value="KPI">KPI</option>
                <option value="Appraisal">Appraisal</option>
                <option value="Initiative">Initiative</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700">Reference Code *</label>
              <input
                value={threadForm.subjectCode}
                onChange={(e) => setThreadForm({ ...threadForm, subjectCode: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700">Thread Title *</label>
            <input
              value={threadForm.subjectTitleEn}
              onChange={(e) => setThreadForm({ ...threadForm, subjectTitleEn: e.target.value })}
              placeholder="Cold-Chain Warehouse Readiness Clarification"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700">Initial Comment *</label>
            <textarea
              rows={3}
              value={threadForm.initialComment}
              onChange={(e) => setThreadForm({ ...threadForm, initialComment: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
        </div>
      </EnterprisePopup>
    </div>
  );
};
