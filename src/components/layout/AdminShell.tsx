import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Award,
  BadgeCheck,
  BadgeDollarSign,
  BarChart3,
  BellRing,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarCog,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Cpu,
  FileArchive,
  FileBarChart2,
  FileSpreadsheet,
  FileWarning,
  Flag,
  FolderKanban,
  Gauge,
  GitFork,
  Globe,
  Inbox,
  LayoutDashboard,
  LineChart,
  Map,
  MapPin,
  Menu,
  MessageSquare,
  Network,
  PanelLeft,
  Percent,
  RefreshCw,
  Scale,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  TrendingUp,
  UserCheck,
  UserCircle2,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { AdminNavKey, CalendarMode, WorkspaceNotificationBadges } from '../../types/admin';
import { NotificationCenter } from './NotificationCenter';

interface AdminShellProps {
  activeModule: AdminNavKey;
  onSelectModule: (mod: AdminNavKey) => void;
  children: React.ReactNode;
}

type NavGroupId =
  | 'Overview'
  | 'StrategyPlanning'
  | 'ExecutionWorkflow'
  | 'CollaborationPeople'
  | 'MonitoringCompliance'
  | 'InsightsAnalytics'
  | 'EnterpriseAdmin';

interface NavMenuItem {
  key: AdminNavKey;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: keyof WorkspaceNotificationBadges;
}

interface NavGroupConfig {
  id: NavGroupId;
  icon: React.ComponentType<{ className?: string }>;
  defaultOpen?: boolean;
  items: NavMenuItem[];
}

export const ENTERPRISE_NAV_GROUPS: NavGroupConfig[] = [
  {
    id: 'Overview',
    icon: LayoutDashboard,
    defaultOpen: true,
    items: [{ key: 'Overview', icon: LayoutDashboard }],
  },
  // GROUP 1 — STRATEGY & PLANNING (All authenticated users)
  {
    id: 'StrategyPlanning',
    icon: Target,
    defaultOpen: true,
    items: [
      { key: 'MyObjectives', icon: Target },
      { key: 'MyKpis', icon: Activity },
      { key: 'MyInitiatives', icon: Flag },
      { key: 'MyStrategyMap', icon: Map },
      { key: 'MyTargetsThresholds', icon: Sliders },
      { key: 'MyWeightings', icon: Percent },
      { key: 'MyAlignment', icon: GitFork },
    ],
  },
  // GROUP 2 — EXECUTION & WORKFLOW (All authenticated users)
  {
    id: 'ExecutionWorkflow',
    icon: CheckSquare,
    defaultOpen: true,
    items: [
      { key: 'MyDeliverables', icon: FolderKanban, badgeKey: 'overdueItems' },
      { key: 'MyApprovals', icon: Inbox, badgeKey: 'pendingApprovals' },
      { key: 'MyReviews', icon: ClipboardCheck, badgeKey: 'pendingReviews' },
      { key: 'MyDelegations', icon: UserCheck },
      { key: 'MyActionItems', icon: CheckSquare },
      { key: 'MyEvidenceVault', icon: FileArchive },
    ],
  },
  // GROUP 3 — COLLABORATION & PEOPLE — My Team (Team users ONLY)
  {
    id: 'CollaborationPeople',
    icon: UsersRound,
    defaultOpen: true,
    items: [
      { key: 'TeamObjectives', icon: Target },
      { key: 'TeamKpis', icon: Gauge },
      { key: 'TeamReviews', icon: ClipboardCheck, badgeKey: 'pendingReviews' },
      { key: 'TeamWorkload', icon: Users },
      { key: 'TeamRecognition', icon: Award },
      { key: 'TeamDevelopment', icon: Compass },
    ],
  },
  // GROUP 4 — MONITORING & COMPLIANCE (Team users & Management/Auditors ONLY)
  {
    id: 'MonitoringCompliance',
    icon: ShieldCheck,
    defaultOpen: false,
    items: [
      { key: 'MyTimeline', icon: CalendarClock },
      { key: 'MyEscalations', icon: AlertOctagon, badgeKey: 'activeEscalations' },
      { key: 'MyNotifications', icon: BellRing, badgeKey: 'unreadNotifications' },
      { key: 'MyAuditTrail', icon: ScrollText },
      { key: 'MyComplianceStatus', icon: BadgeCheck },
      { key: 'MyRiskRegister', icon: ShieldAlert },
    ],
  },
  // GROUP 5 — INSIGHTS & ANALYTICS (AnalyticsInsights: Read ONLY)
  {
    id: 'InsightsAnalytics',
    icon: BarChart3,
    defaultOpen: false,
    items: [
      { key: 'MyDashboard', icon: BarChart3 },
      { key: 'MyPerformanceTrends', icon: TrendingUp },
      { key: 'MyBenchmarks', icon: Scale },
      { key: 'MyReports', icon: FileBarChart2 },
      { key: 'MyForecasts', icon: Sparkles },
    ],
  },
  // ENTERPRISE ADMINISTRATION & HRM GOVERNANCE (Preserved existing modules)
  {
    id: 'EnterpriseAdmin',
    icon: Building2,
    defaultOpen: false,
    items: [
      { key: 'BalancedScorecard', icon: Target },
      { key: 'StrategyMaps', icon: Map },
      { key: 'Cascading', icon: GitFork },
      { key: 'KpiTracking', icon: Activity },
      { key: 'InitiativesRisks', icon: Flag },
      { key: 'PlanImport', icon: FileSpreadsheet },
      { key: 'Appraisals', icon: ClipboardCheck },
      { key: 'ResultAcceptance', icon: CheckCircle2 },
      { key: 'ContinuousReview', icon: Compass },
      { key: 'Pip', icon: ShieldAlert },
      { key: 'Feedback360', icon: Users },
      { key: 'CandidatePromotion', icon: Award },
      { key: 'BscEligibility', icon: ShieldCheck },
      { key: 'AnalyticsInsights', icon: LineChart },
      { key: 'OrgStructure', icon: Building2 },
      { key: 'MiniHrm', icon: BadgeDollarSign },
      { key: 'Branch', icon: MapPin },
      { key: 'Department', icon: Network },
      { key: 'Team', icon: UsersRound },
      { key: 'JobTitle', icon: Briefcase },
      { key: 'ApprovalHub', icon: Inbox },
      { key: 'EngagementHub', icon: MessageSquare },
      { key: 'Governance', icon: CalendarCog },
      { key: 'Delegation', icon: UserCheck },
      { key: 'Account', icon: Users },
      { key: 'PlatformOps', icon: Cpu },
      { key: 'Settings', icon: Settings },
      { key: 'Audit', icon: ScrollText },
    ],
  },
];

export const AdminShell: React.FC<AdminShellProps> = ({
  activeModule,
  onSelectModule,
  children,
}) => {
  const {
    lang,
    setLang,
    calendarMode,
    setCalendarMode,
    dict,
    permissionsPayload,
    workspaceBadges,
    personas,
    activePersonaId,
    switchPersona,
    refreshPermissions,
    canAccessNav,
    toasts,
    dismissToast,
    signalrConnected,
  } = useAdmin();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [personaPopoverOpen, setPersonaPopoverOpen] = useState(false);

  const [expandedGroups, setExpandedGroups] = useState<Record<NavGroupId, boolean>>({
    Overview: true,
    StrategyPlanning: true,
    ExecutionWorkflow: true,
    CollaborationPeople: true,
    MonitoringCompliance: false,
    InsightsAnalytics: false,
    EnterpriseAdmin: false,
  });

  // Auto-expand the parent group containing the active module
  useEffect(() => {
    const ownerGroup = ENTERPRISE_NAV_GROUPS.find((g) =>
      g.items.some((item) => item.key === activeModule)
    );
    if (ownerGroup) {
      setExpandedGroups((prev) =>
        prev[ownerGroup.id] ? prev : { ...prev, [ownerGroup.id]: true }
      );
    }
  }, [activeModule]);

  const handleRefreshPerms = async () => {
    setRefreshing(true);
    try {
      await refreshPermissions();
    } finally {
      setRefreshing(false);
    }
  };

  // Dynamic RBAC role-based navigation + search filtering
  const visibleGroups = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();

    return ENTERPRISE_NAV_GROUPS.map((group) => {
      const permittedItems = group.items.filter((item) => canAccessNav(item.key));
      if (!q) {
        return { ...group, items: permittedItems };
      }
      const groupTitleMatch = dict.navGroups[group.id].toLowerCase().includes(q);
      const matchedItems = groupTitleMatch
        ? permittedItems
        : permittedItems.filter(
            (item) =>
              dict.nav[item.key].toLowerCase().includes(q) ||
              item.key.toLowerCase().includes(q)
          );
      return { ...group, items: matchedItems };
    }).filter((group) => group.items.length > 0);
  }, [menuSearch, dict, canAccessNav]);

  const totalPermittedCount = useMemo(
    () =>
      ENTERPRISE_NAV_GROUPS.reduce(
        (sum, g) => sum + g.items.filter((it) => canAccessNav(it.key)).length,
        0
      ),
    [canAccessNav]
  );

  const activeGroup = useMemo(
    () =>
      ENTERPRISE_NAV_GROUPS.find((g) => g.items.some((item) => item.key === activeModule)),
    [activeModule]
  );

  const toggleGroup = (id: NavGroupId) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderSidebarBody = (onItemPicked?: () => void) => (
    <>
      {/* Brand Lockup */}
      <div className="flex h-14 items-center justify-between px-5 border-b border-slate-100">
        <button
          type="button"
          onClick={() => {
            onSelectModule('Overview');
            onItemPicked?.();
          }}
          className="flex items-center font-display text-xl font-bold tracking-tight whitespace-nowrap"
        >
          <span className="text-slate-900">EPDMS</span>
          <span className="text-emerald-600">BSC</span>
        </button>
        <span className="font-mono-tabular text-[11px] font-medium text-slate-400">
          {totalPermittedCount} views
        </span>
      </div>

      {/* Sidebar Menu Search */}
      <div className="px-3.5 pt-3 pb-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={menuSearch}
            onChange={(e) => setMenuSearch(e.target.value)}
            placeholder={dict.common.search}
            aria-label="Filter navigation menu"
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-7 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
          {menuSearch && (
            <button
              type="button"
              onClick={() => setMenuSearch('')}
              aria-label="Clear menu search"
              className="absolute right-2 top-1.5 rounded p-0.5 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Role-Based Collapsible Parent-Child Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5" aria-label="Enterprise Navigation">
        {visibleGroups.map((group) => {
          const GroupIcon = group.icon;
          const isSearching = Boolean(menuSearch.trim());
          const isGroupOpen = isSearching || expandedGroups[group.id];
          const isSingleOverview = group.id === 'Overview' && group.items.length === 1;
          const hasActiveChild = group.items.some((item) => item.key === activeModule);

          if (isSingleOverview) {
            const isActive = activeModule === 'Overview';
            return (
              <div key={group.id} className="pb-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectModule('Overview');
                    onItemPicked?.();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                    isActive
                      ? 'bg-emerald-50 font-semibold text-emerald-700'
                      : 'font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                  }`}
                >
                  <LayoutDashboard
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-emerald-600' : 'text-slate-500'
                    }`}
                  />
                  <span className="truncate">{dict.nav.Overview}</span>
                </button>
              </div>
            );
          }

          return (
            <div key={group.id} className="pt-1">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isGroupOpen}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                  hasActiveChild
                    ? 'text-slate-900'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <GroupIcon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      hasActiveChild ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate text-[10.5px] font-semibold uppercase tracking-wide">
                    {dict.navGroups[group.id]}
                  </span>
                </span>
                {isGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                )}
              </button>

              {isGroupOpen && (
                <ul className="mt-0.5 ml-3 border-l border-slate-200/80 pl-2 space-y-0.5">
                  {group.items.map(({ key, icon: Icon, badgeKey }) => {
                    const isActive = activeModule === key;
                    const badgeCount = badgeKey ? workspaceBadges[badgeKey] : 0;
                    return (
                      <li key={key}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectModule(key);
                            onItemPicked?.();
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                            isActive
                              ? 'bg-emerald-50 font-semibold text-emerald-700'
                              : 'font-normal text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <Icon
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isActive ? 'text-emerald-600' : 'text-slate-400'
                              }`}
                            />
                            <span className="truncate">{dict.nav[key]}</span>
                          </span>
                          {badgeCount > 0 && (
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold ${
                                badgeKey === 'activeEscalations' || badgeKey === 'overdueItems'
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {badgeCount}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}

        {visibleGroups.length === 0 && (
          <div className="px-3 py-6 text-center text-xs text-slate-400">
            {dict.common.noData}
          </div>
        )}
      </nav>

      {/* Active RBAC Session Switcher Footer */}
      <div className="border-t border-slate-100 bg-slate-50/60 p-3.5 space-y-2">
        <div className="space-y-1">
          <label
            htmlFor="rbac-persona-select"
            className="block text-[11px] font-medium text-slate-500"
          >
            {dict.common.activeSession}
          </label>
          <select
            id="rbac-persona-select"
            value={activePersonaId}
            onChange={(e) => switchPersona(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
          >
            {personas.map((p) => (
              <option key={p.id} value={p.id}>
                {lang === 'am' ? p.fullNameAm : p.fullNameEn} ({p.roles[0]})
              </option>
            ))}
          </select>
        </div>
        {permissionsPayload && (
          <div className="text-[11px] leading-relaxed text-slate-500">
            <div className="truncate font-medium text-slate-700">
              {permissionsPayload.scopeLevel} · {permissionsPayload.roles.join(', ')}
            </div>
            <div className="truncate tabular-nums text-emerald-700">
              {signalrConnected ? 'Real-time Hub Connected' : 'Connecting Hub...'}
            </div>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFB] text-slate-900">
      {/* Desktop Sidebar */}
      {!sidebarCollapsed && (
        <aside className="hidden w-68 shrink-0 flex-col border-r border-slate-200/80 bg-white lg:flex no-print">
          {renderSidebarBody()}
        </aside>
      )}

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/35"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex justify-end px-3 pt-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarBody(() => setMobileNavOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="flex h-14 items-center justify-between gap-6 border-b border-slate-200/80 bg-white px-5 no-print">
          {/* Zone 1: Sidebar toggle + Group > Module Breadcrumb */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:inline-flex"
              aria-label="Toggle sidebar"
            >
              <PanelLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap truncate">
              <span>{activeGroup ? dict.navGroups[activeGroup.id] : dict.adminSectionTitle}</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-semibold text-slate-900">{dict.nav[activeModule]}</span>
            </div>
          </div>

          {/* Zone 2: Calendar & Language Selectors */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(['EC', 'EC_GC', 'GC'] as CalendarMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCalendarMode(mode)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    calendarMode === mode
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'EC' ? 'EC' : mode === 'EC_GC' ? 'EC + GC' : 'GC'}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700">
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <select
                aria-label={dict.common.language}
                value={lang}
                onChange={(e) => setLang(e.target.value as 'en' | 'am')}
                className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
              >
                <option value="en">English</option>
                <option value="am">አማርኛ</option>
              </select>
            </div>
          </div>

          {/* Zone 3: Permission Sync & Account Profile */}
          <div className="relative flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRefreshPerms}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-200 hover:bg-emerald-50/60 hover:text-emerald-800 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{dict.common.refreshPermissions}</span>
            </button>

            <NotificationCenter onSelectModule={onSelectModule} />

            <button
              type="button"
              onClick={() => setPersonaPopoverOpen((v) => !v)}
              aria-label="Active User Profile"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
            >
              <UserCircle2 className="h-5 w-5" />
            </button>

            {personaPopoverOpen && permissionsPayload && (
              <div className="absolute right-0 top-10 z-40 w-64 rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-lg">
                <div className="font-semibold text-slate-900">
                  {lang === 'am' ? permissionsPayload.fullNameAm : permissionsPayload.fullNameEn}
                </div>
                <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-500">
                  @{permissionsPayload.username}
                </div>
                <div className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                  <div>
                    Scope: <strong className="text-emerald-700">{permissionsPayload.scopeLevel}</strong>
                  </div>
                  <div>Roles: {permissionsPayload.roles.join(', ')}</div>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>

      {/* Real-Time Notification Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2 no-print"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  {toast.kind === 'error' ? (
                    <FileWarning className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  ) : toast.kind === 'success' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-emerald-600" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">{toast.title}</div>
                    <p className="mt-0.5 text-xs text-slate-600">{toast.message}</p>
                    {typeof toast.progress === 'number' && toast.progress < 100 && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded bg-slate-100">
                        <div
                          className="h-full bg-emerald-600 transition-all"
                          style={{ width: `${toast.progress}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
