import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getDict, type TranslationDict } from '../i18n/translations';
import { apiRequest, setActiveUserId } from '../services/apiClient';
import type {
  AdminModuleKey,
  AdminNavKey,
  CalendarMode,
  Language,
  PermissionAction,
  PermissionsJsonPayload,
  RealtimeJobEvent,
  WorkspaceCapabilities,
  WorkspaceNavKey,
  WorkspaceNotificationBadges,
} from '../types/admin';

const GROUP_1_KEYS = new Set<WorkspaceNavKey>([
  'MyObjectives',
  'MyKpis',
  'MyInitiatives',
  'MyStrategyMap',
  'MyTargetsThresholds',
  'MyWeightings',
  'MyAlignment',
]);

const GROUP_2_KEYS = new Set<WorkspaceNavKey>([
  'MyDeliverables',
  'MyApprovals',
  'MyReviews',
  'MyDelegations',
  'MyActionItems',
  'MyEvidenceVault',
]);

const GROUP_3_TEAM_KEYS = new Set<WorkspaceNavKey>([
  'TeamObjectives',
  'TeamKpis',
  'TeamReviews',
  'TeamWorkload',
  'TeamRecognition',
  'TeamDevelopment',
]);

const GROUP_4_MONITORING_KEYS = new Set<WorkspaceNavKey>([
  'MyTimeline',
  'MyEscalations',
  'MyNotifications',
  'MyAuditTrail',
  'MyComplianceStatus',
  'MyRiskRegister',
]);

const GROUP_5_ANALYTICS_KEYS = new Set<WorkspaceNavKey>([
  'MyDashboard',
  'MyPerformanceTrends',
  'MyBenchmarks',
  'MyReports',
  'MyForecasts',
]);

declare global {
  interface Window {
    PermissionGuard: {
      hasPermission: (module: AdminModuleKey, action: PermissionAction) => boolean;
      getPayload: () => PermissionsJsonPayload | null;
      refresh: () => Promise<void>;
    };
  }
}

export interface PersonaOption {
  id: string;
  username: string;
  fullNameEn: string;
  fullNameAm: string;
  roles: string[];
  scopeLevel: string;
  branchNameEn: string;
}

interface ToastItem {
  id: string;
  title: string;
  message: string;
  kind: 'info' | 'success' | 'error' | 'progress';
  progress?: number;
}

interface AdminContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  calendarMode: CalendarMode;
  setCalendarMode: (mode: CalendarMode) => void;
  dict: TranslationDict;
  permissionsPayload: PermissionsJsonPayload | null;
  capabilities: WorkspaceCapabilities | null;
  workspaceBadges: WorkspaceNotificationBadges;
  personas: PersonaOption[];
  activePersonaId: string;
  switchPersona: (userId: string) => Promise<void>;
  refreshPermissions: () => Promise<void>;
  can: (module: AdminModuleKey, action: PermissionAction) => boolean;
  canAccessNav: (navKey: AdminNavKey) => boolean;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  signalrConnected: boolean;
  realtimeTick: number;
}

const DEFAULT_BADGES: WorkspaceNotificationBadges = {
  pendingApprovals: 0,
  overdueItems: 0,
  activeEscalations: 0,
  unreadNotifications: 0,
  pendingReviews: 0,
};

const AdminContext = createContext<AdminContextValue | null>(null);

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Language>('en');
  const [calendarMode, setCalendarMode] = useState<CalendarMode>('EC_GC');
  const [permissionsPayload, setPermissionsPayload] = useState<PermissionsJsonPayload | null>(null);
  const [personas, setPersonas] = useState<PersonaOption[]>([]);
  const [activePersonaId, setActivePersonaId] = useState<string>('usr-1');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [signalrConnected, setSignalrConnected] = useState(false);
  const [realtimeTick, setRealtimeTick] = useState(0);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    if (toast.kind !== 'progress') {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5500);
    }
  }, []);

  const refreshPermissions = useCallback(async () => {
    const payload = await apiRequest<PermissionsJsonPayload>('/Account/Account/PermissionsJson');
    setPermissionsPayload(payload);
  }, []);

  const can = useCallback(
    (module: AdminModuleKey, action: PermissionAction): boolean => {
      if (!permissionsPayload) return false;
      return permissionsPayload.permissions[module]?.includes(action) ?? false;
    },
    [permissionsPayload]
  );

  const capabilities = permissionsPayload?.capabilities ?? null;
  const workspaceBadges = permissionsPayload?.workspaceBadges ?? DEFAULT_BADGES;

  const canAccessNav = useCallback(
    (navKey: AdminNavKey): boolean => {
      if (!permissionsPayload) return navKey === 'Overview';
      if (navKey === 'Overview') return true;
      const wsKey = navKey as WorkspaceNavKey;
      if (GROUP_1_KEYS.has(wsKey) || GROUP_2_KEYS.has(wsKey)) {
        return true;
      }
      if (GROUP_3_TEAM_KEYS.has(wsKey)) {
        return Boolean(permissionsPayload.capabilities?.isTeamUser);
      }
      if (GROUP_4_MONITORING_KEYS.has(wsKey)) {
        return Boolean(permissionsPayload.capabilities?.hasMonitoringAccess);
      }
      if (GROUP_5_ANALYTICS_KEYS.has(wsKey)) {
        return Boolean(permissionsPayload.capabilities?.hasAnalyticsAccess);
      }
      return can(navKey as AdminModuleKey, 'Read');
    },
    [permissionsPayload, can]
  );

  // Sync window.PermissionGuard
  useEffect(() => {
    window.PermissionGuard = {
      hasPermission: (mod, act) => permissionsPayload?.permissions[mod]?.includes(act) ?? false,
      getPayload: () => permissionsPayload,
      refresh: refreshPermissions,
    };
  }, [permissionsPayload, refreshPermissions]);

  // Initial load: PermissionsJson, personas, and initial settings
  useEffect(() => {
    refreshPermissions().catch(() => {});
    apiRequest<PersonaOption[]>('/api/auth/personas')
      .then((list) => setPersonas(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [refreshPermissions]);

  // Connect SignalR-compatible SSE Hub (/hubs/bsc-realtime)
  useEffect(() => {
    let source: EventSource | null = null;
    let active = true;

    const connect = async () => {
      try {
        await fetch('/hubs/bsc-realtime/negotiate', { method: 'POST' });
        if (!active) return;
        source = new EventSource('/hubs/bsc-realtime/stream');
        source.addEventListener('connected', () => {
          setSignalrConnected(true);
        });
        source.addEventListener('jobUpdate', (evt) => {
          try {
            const job = JSON.parse((evt as MessageEvent).data) as RealtimeJobEvent;
            setRealtimeTick((tick) => tick + 1);
            const title = lang === 'am' ? job.titleAm : job.titleEn;
            const message = lang === 'am' ? job.messageAm : job.messageEn;
            setToasts((prev) => {
              const existingIdx = prev.findIndex((t) => t.id === job.jobId);
              const nextToast: ToastItem = {
                id: job.jobId,
                title,
                message,
                kind: job.status === 'Completed' ? 'success' : job.status === 'Failed' ? 'error' : 'progress',
                progress: job.progress,
              };
              if (existingIdx >= 0) {
                const copy = [...prev];
                copy[existingIdx] = nextToast;
                return copy;
              }
              return [...prev.slice(-3), nextToast];
            });
            if (job.status === 'Completed') {
              if (job.jobType === 'PermissionsCacheRefresh' || job.jobType === 'BscComplaintAlert') {
                refreshPermissions().catch(() => {});
              }
              setTimeout(() => {
                setToasts((prev) => prev.filter((t) => t.id !== job.jobId));
              }, 6000);
            }
          } catch {
            // ignore parse error
          }
        });
        source.onerror = () => {
          setSignalrConnected(false);
        };
      } catch {
        setSignalrConnected(false);
      }
    };

    connect();
    return () => {
      active = false;
      source?.close();
    };
  }, [lang, refreshPermissions]);

  const switchPersona = useCallback(
    async (userId: string) => {
      setActiveUserId(userId);
      setActivePersonaId(userId);
      await refreshPermissions();
      pushToast({
        title: lang === 'am' ? 'የተጠቃሚ ወሰን ተቀይሯል' : 'RBAC Session Switched',
        message: lang === 'am' ? 'የፈቃድ መሸጎጫ ከ/Account/Account/PermissionsJson ታድሷል' : 'Synced active permissions & OrgScope from /Account/Account/PermissionsJson',
        kind: 'info',
      });
    },
    [lang, pushToast, refreshPermissions]
  );

  const dict = useMemo(() => getDict(lang), [lang]);

  return (
    <AdminContext.Provider
      value={{
        lang,
        setLang,
        calendarMode,
        setCalendarMode,
        dict,
        permissionsPayload,
        capabilities,
        workspaceBadges,
        personas,
        activePersonaId,
        switchPersona,
        refreshPermissions,
        can,
        canAccessNav,
        toasts,
        pushToast,
        dismissToast,
        signalrConnected,
        realtimeTick,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used inside AdminProvider');
  return ctx;
}

export const PermissionGuard: React.FC<{
  module: AdminModuleKey;
  action: PermissionAction;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}> = ({ module, action, fallback = null, children }) => {
  const { can } = useAdmin();
  if (!can(module, action)) return <>{fallback}</>;
  return <>{children}</>;
};
