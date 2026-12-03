import React from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Layers,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { AdminNavKey, ExecutiveKpiCardData } from '../../types/admin';
import { StatusMarker } from '../common/StatusMarker';

const CARD_THEMES: Record<string, { box: string; accent: string }> = {
  activeDelegations: { box: 'border-[#C9EED9] bg-[#E9F9F0]', accent: 'text-emerald-700' },
  pendingApprovals: { box: 'border-[#F8E2B4] bg-[#FEF7E6]', accent: 'text-amber-700' },
  approvedDelegations: { box: 'border-[#C5EFEA] bg-[#E5FAF8]', accent: 'text-teal-700' },
  expiredDelegations: { box: 'border-slate-200 bg-slate-50', accent: 'text-slate-700' },
  totalOrgUnits: { box: 'border-[#D3E2FE] bg-[#EEF4FF]', accent: 'text-blue-700' },
  totalEmployees: { box: 'border-[#C9EED9] bg-[#E9F9F0]', accent: 'text-emerald-700' },
  activeDepartments: { box: 'border-[#DFD4FE] bg-[#F4F0FF]', accent: 'text-violet-700' },
  pendingAdminActions: { box: 'border-[#F6D5D5] bg-[#FDF0F0]', accent: 'text-rose-700' },
};

function renderCardIcon(key: string, cls: string) {
  switch (key) {
    case 'activeDelegations':
      return <UserCheck className={cls} />;
    case 'pendingApprovals':
      return <Clock className={cls} />;
    case 'approvedDelegations':
      return <CheckCircle2 className={cls} />;
    case 'expiredDelegations':
      return <Activity className={cls} />;
    case 'totalOrgUnits':
      return <Layers className={cls} />;
    case 'totalEmployees':
      return <Users className={cls} />;
    case 'activeDepartments':
      return <Building2 className={cls} />;
    default:
      return <ShieldAlert className={cls} />;
  }
}

export const ExecutiveSummaryCards: React.FC<{
  kpis: ExecutiveKpiCardData[];
  onNavigate: (target: AdminNavKey) => void;
}> = ({ kpis, onNavigate }) => {
  const { lang } = useAdmin();

  return (
    <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {kpis.map((card) => {
        const theme = CARD_THEMES[card.key] || {
          box: 'border-slate-200 bg-white',
          accent: 'text-slate-800',
        };
        const isPositive = card.changePercent > 0;
        const isNegative = card.changePercent < 0;

        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onNavigate(card.targetModule)}
            className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-transform hover:-translate-y-0.5 ${theme.box}`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                {lang === 'am' ? card.labelAm : card.labelEn}
              </span>
              {renderCardIcon(card.key, `h-4 w-4 shrink-0 ${theme.accent}`)}
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-2">
              <span className={`font-mono-tabular text-2xl font-bold ${theme.accent}`}>
                {card.value.toLocaleString()}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 font-mono-tabular text-[11px] font-semibold ${
                  isPositive
                    ? 'text-emerald-700'
                    : isNegative
                    ? 'text-rose-700'
                    : 'text-slate-500'
                }`}
              >
                {isPositive ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : isNegative ? (
                  <ArrowDownRight className="h-3 w-3" />
                ) : null}
                {card.changePercent > 0 ? `+${card.changePercent}%` : `${card.changePercent}%`}
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 border-t border-black/5 pt-2 text-[11px]">
              <span className="truncate text-slate-500">
                {lang === 'am' ? card.subtitleAm : card.subtitleEn}
              </span>
              <StatusMarker
                label={lang === 'am' ? `ቀዳሚ ${card.previousValue}` : `Prev ${card.previousValue.toLocaleString()}`}
                tone={card.statusTone}
                icon={
                  card.statusTone === 'success'
                    ? 'check'
                    : card.statusTone === 'warning'
                    ? 'warn'
                    : card.statusTone === 'danger'
                    ? 'error'
                    : 'neutral'
                }
              />
            </div>
          </button>
        );
      })}
    </section>
  );
};
