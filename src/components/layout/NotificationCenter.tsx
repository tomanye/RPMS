import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Cpu,
  ShieldAlert,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { apiRequest } from '../../services/apiClient';
import type {
  AdminNavKey,
  NotificationCategory,
  NotificationCenterItem,
} from '../../types/admin';
import { DualDateText } from '../common/DualDateInput';

interface NotificationCenterResponse {
  items: NotificationCenterItem[];
  unreadCount: number;
  countsByCategory: {
    PromotionAlert: number;
    BscEscalationWarning: number;
    BackgroundJob: number;
  };
  syncedAtGc: string;
}

interface NotificationCenterProps {
  onSelectModule: (mod: AdminNavKey) => void;
}

type CategoryFilter = 'All' | NotificationCategory;

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ onSelectModule }) => {
  const { lang, dict, activePersonaId, signalrConnected, realtimeTick } = useAdmin();

  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<CategoryFilter>('All');
  const [data, setData] = useState<NotificationCenterResponse | null>(null);
  const [acknowledging, setAcknowledging] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const fetchFeed = useCallback(async () => {
    try {
      const payload = await apiRequest<NotificationCenterResponse>('/api/notifications/center');
      setData(payload);
    } catch {
      // Keep existing state on transient polling failures
    }
  }, []);

  // Refresh on mount, persona switch, and SSE realtimeTick
  useEffect(() => {
    fetchFeed();
  }, [fetchFeed, activePersonaId, realtimeTick]);

  // Background poll every 15s (SignalR SSE fallback + 2-day SLA timer sync)
  useEffect(() => {
    const id = window.setInterval(() => {
      fetchFeed();
    }, 15000);
    return () => window.clearInterval(id);
  }, [fetchFeed]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const items = data?.items ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const filteredItems = useMemo(() => {
    if (filter === 'All') return items;
    return items.filter((item) => item.category === filter);
  }, [items, filter]);

  const acknowledgeOne = async (id: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const updated = prev.items.map((item) =>
        item.id === id ? { ...item, read: true } : item
      );
      return {
        ...prev,
        items: updated,
        unreadCount: updated.filter((i) => !i.read).length,
      };
    });
    try {
      await apiRequest('/api/notifications/center/acknowledge', {
        method: 'POST',
        body: JSON.stringify({ id }),
      });
    } catch {
      fetchFeed();
    }
  };

  const acknowledgeAll = async () => {
    if (items.length === 0) return;
    setAcknowledging(true);
    try {
      await apiRequest('/api/notifications/center/acknowledge', {
        method: 'POST',
        body: JSON.stringify({ all: true, ids: items.map((i) => i.id) }),
      });
      await fetchFeed();
    } finally {
      setAcknowledging(false);
    }
  };

  const handleNavigate = (item: NotificationCenterItem) => {
    if (!item.read) {
      void acknowledgeOne(item.id);
    }
    onSelectModule(item.targetModule);
    setOpen(false);
  };

  const renderSeverityIcon = (item: NotificationCenterItem) => {
    if (item.category === 'PromotionAlert') {
      return (
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
          <Award className="h-3.5 w-3.5" />
        </span>
      );
    }
    if (item.category === 'BscEscalationWarning') {
      const isDanger = item.severity === 'danger';
      return (
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
            isDanger ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
          }`}
        >
          {isDanger ? (
            <ShieldAlert className="h-3.5 w-3.5" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5" />
          )}
        </span>
      );
    }
    return (
      <span
        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
          item.severity === 'success'
            ? 'bg-emerald-50 text-emerald-700'
            : item.severity === 'danger'
            ? 'bg-red-50 text-red-700'
            : 'bg-slate-100 text-slate-700'
        }`}
      >
        {item.severity === 'success' ? (
          <CheckCircle2 className="h-3.5 w-3.5" />
        ) : (
          <Cpu className="h-3.5 w-3.5" />
        )}
      </span>
    );
  };

  const tabs: { key: CategoryFilter; label: string; count: number }[] = [
    { key: 'All', label: dict.notifications.all, count: items.length },
    {
      key: 'PromotionAlert',
      label: dict.notifications.promotions,
      count: data?.countsByCategory.PromotionAlert ?? 0,
    },
    {
      key: 'BscEscalationWarning',
      label: dict.notifications.escalations,
      count: data?.countsByCategory.BscEscalationWarning ?? 0,
    },
    {
      key: 'BackgroundJob',
      label: dict.notifications.jobs,
      count: data?.countsByCategory.BackgroundJob ?? 0,
    },
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void fetchFeed();
        }}
        aria-label={dict.notifications.title}
        aria-expanded={open}
        className={`relative flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
          open
            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
            : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50/50 hover:text-emerald-800'
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
        <span
          title={signalrConnected ? 'Real-Time Hub Connected' : 'Polling Fallback Active'}
          className={`h-1.5 w-1.5 rounded-full ${
            signalrConnected ? 'bg-emerald-500' : 'bg-amber-500'
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={dict.notifications.title}
          className="absolute right-0 top-10 z-50 w-[400px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-slate-900">{dict.notifications.title}</h3>
                {unreadCount > 0 && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-emerald-700">
                    {unreadCount} unread
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {signalrConnected
                  ? lang === 'am'
                    ? 'የቀጥታ SignalR መገናኛ ንቁ ነው'
                    : 'Live SignalR Hub Active'
                  : lang === 'am'
                  ? 'በየ15 ሰከንዱ ይታደሳል'
                  : '15s Sync Active'}
              </div>
            </div>
            <button
              type="button"
              disabled={acknowledging || unreadCount === 0}
              onClick={acknowledgeAll}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-40"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>{dict.notifications.markAllRead}</span>
            </button>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex border-b border-slate-100 bg-white px-2 pt-1.5 gap-1 overflow-x-auto">
            {tabs.map((t) => {
              const active = filter === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilter(t.key)}
                  className={`whitespace-nowrap border-b-2 px-2.5 pb-2 pt-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.label}{' '}
                  <span className="font-mono-tabular text-[10px] text-slate-400">({t.count})</span>
                </button>
              );
            })}
          </div>

          {/* Notification Items List */}
          <div className="max-h-[380px] divide-y divide-slate-100 overflow-y-auto">
            {filteredItems.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-500">
                {dict.notifications.empty}
              </div>
            ) : (
              filteredItems.map((item) => (
                <div
                  key={item.id}
                  className={`group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-slate-50/90 ${
                    !item.read ? 'bg-emerald-50/25' : 'bg-white'
                  }`}
                >
                  {renderSeverityIcon(item)}

                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleNavigate(item)}
                      className="block w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`text-xs leading-snug ${
                            !item.read ? 'font-semibold text-slate-950' : 'font-medium text-slate-700'
                          }`}
                        >
                          {lang === 'am' ? item.titleAm : item.titleEn}
                        </span>
                        <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-emerald-600" />
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                        {lang === 'am' ? item.messageAm : item.messageEn}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-slate-400">
                        {item.metaLabel && (
                          <>
                            <span className="font-medium text-slate-600">{item.metaLabel}</span>
                            <span>·</span>
                          </>
                        )}
                        <DualDateText gcDate={item.timestampGc} includeTime />
                      </div>
                    </button>
                  </div>

                  {!item.read && (
                    <button
                      type="button"
                      onClick={() => acknowledgeOne(item.id)}
                      title={lang === 'am' ? 'እንደተነበበ ምልክት አድርግ' : 'Mark as read'}
                      className="mt-0.5 shrink-0 rounded p-1 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          {data?.syncedAtGc && (
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[10px] text-slate-500">
              <span>{lang === 'am' ? 'የመጨረሻ ማመሳሰል' : 'Last synced'}</span>
              <DualDateText gcDate={data.syncedAtGc} includeTime />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
