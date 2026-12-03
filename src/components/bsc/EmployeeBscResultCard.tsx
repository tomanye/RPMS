import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, ShieldAlert, XCircle } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import type { BscEmployeeResult } from '../../types/admin';
import { getCountdownBreakdown } from '../../utils/workingDays';
import { DualDateText } from '../common/DualDateInput';
import { StatusMarker, type MarkerTone } from '../common/StatusMarker';

interface EmployeeBscResultCardProps {
  result: BscEmployeeResult;
  canRespond: boolean;
  submitting: boolean;
  onAccept: (resultId: string) => void;
  onOpenRejectModal: (result: BscEmployeeResult) => void;
  onDeadlineExpired?: () => void;
}

export const EmployeeBscResultCard: React.FC<EmployeeBscResultCardProps> = ({
  result,
  canRespond,
  submitting,
  onAccept,
  onOpenRejectModal,
  onDeadlineExpired,
}) => {
  const { lang, dict } = useAdmin();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const expiryTriggeredRef = useRef(false);

  const countdown = getCountdownBreakdown(result.responseDeadlineGc, nowMs);
  const isAutoAccepted =
    result.status === 'AutoAccepted' ||
    result.automaticallyAccepted ||
    (result.status === 'Pending' && countdown.expired);

  useEffect(() => {
    expiryTriggeredRef.current = false;
  }, [result.id, result.status]);

  useEffect(() => {
    if (result.status !== 'Pending') return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [result.status]);

  useEffect(() => {
    if (
      result.status === 'Pending' &&
      countdown.expired &&
      !expiryTriggeredRef.current &&
      onDeadlineExpired
    ) {
      expiryTriggeredRef.current = true;
      onDeadlineExpired();
    }
  }, [result.status, countdown.expired, onDeadlineExpired]);

  const statusMeta = (): {
    label: string;
    tone: MarkerTone;
    icon: 'check' | 'warn' | 'error' | 'clock' | 'lock';
  } => {
    if (isAutoAccepted) {
      return {
        label: dict.resultAcceptance.autoAcceptedLabel,
        tone: 'info',
        icon: 'lock',
      };
    }
    switch (result.status) {
      case 'Accepted':
        return {
          label: lang === 'am' ? 'ተቀባይነት አግኝቷል' : 'Accepted',
          tone: 'success',
          icon: 'check',
        };
      case 'Rejected':
        return {
          label: lang === 'am' ? 'ውድቅ ተደርጓል (ቅሬታ ቀርቧል)' : 'Rejected',
          tone: 'warning',
          icon: 'error',
        };
      case 'Escalated':
        return {
          label:
            result.complaintStage === 'FinalDecision'
              ? lang === 'am'
                ? 'የመጨረሻ ውሳኔ ተሰጥቷል'
                : 'Escalated · Final Decision'
              : lang === 'am'
              ? 'ወደ ከፍተኛ ተቆጣጣሪ ተላልፏል'
              : 'Escalated',
          tone: result.complaintStage === 'FinalDecision' ? 'info' : 'danger',
          icon: 'warn',
        };
      default:
        return {
          label: lang === 'am' ? 'ምላሽ በመጠባበቅ ላይ' : 'Pending',
          tone: 'warning',
          icon: 'clock',
        };
    }
  };

  const marker = statusMeta();
  const activeScore =
    typeof result.revisedScore === 'number' ? result.revisedScore : result.overallScore;
  const perspectives = Array.isArray(result.perspectiveBreakdown)
    ? result.perspectiveBreakdown
    : [];

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-5">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
            <span className="font-mono-tabular font-semibold text-slate-700">
              {result.employeeCode}
            </span>
            <span>·</span>
            <span>{result.jobTitleEn}</span>
            <span>·</span>
            <span>{result.branchNameEn}</span>
            <span>·</span>
            <span className="font-mono-tabular">{result.jobGrade}</span>
          </div>
          <h2 className="font-display text-xl font-bold text-slate-950">
            {lang === 'am' ? result.employeeNameAm : result.employeeNameEn}
          </h2>
          <p className="text-xs text-slate-600">
            {lang === 'am' ? result.periodNameAm : result.periodNameEn} ·{' '}
            <span className="text-slate-500">
              {lang === 'am' ? 'ተቆጣጣሪ፡' : 'Supervisor:'} {result.supervisorNameEn}
            </span>
          </p>
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <StatusMarker label={marker.label} tone={marker.tone} icon={marker.icon} />
          <div className="text-[11px] text-slate-500">
            {lang === 'am' ? 'የተለቀቀበት ቀን፡' : 'Published:'}{' '}
            <DualDateText gcDate={result.publishedAtGc} includeTime />
          </div>
        </div>
      </div>

      {/* Score & Countdown Strip */}
      <div className="grid grid-cols-1 gap-6 border-t border-slate-100 px-6 py-5 md:grid-cols-12 md:items-center">
        {/* Overall Score Hero Metric */}
        <div className="md:col-span-4 space-y-1">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            {dict.bsc.overallScore}
          </div>
          <div className="flex items-baseline gap-3">
            <span className="font-mono-tabular text-4xl font-bold tracking-tight text-slate-950">
              {activeScore.toFixed(1)}%
            </span>
            <span className="font-mono-tabular text-sm font-semibold text-emerald-700">
              {lang === 'am' ? 'ደረጃ' : 'Grade'} {result.ratingTierCode}
            </span>
          </div>
          {typeof result.revisedScore === 'number' &&
            result.revisedScore !== result.overallScore && (
              <p className="text-xs text-slate-500 font-mono-tabular">
                {lang === 'am' ? 'ቀዳሚ ውጤት፡' : 'Original Score:'}{' '}
                <span className="line-through">{result.overallScore.toFixed(1)}%</span> →{' '}
                <span className="font-semibold text-emerald-700">
                  {result.revisedScore.toFixed(1)}%
                </span>
              </p>
            )}
        </div>

        {/* Countdown Timer / Response Window Status */}
        <div className="md:col-span-5 md:border-l md:border-slate-100 md:pl-6 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>{dict.resultAcceptance.timeRemaining}</span>
          </div>

          {result.status === 'Pending' && !isAutoAccepted ? (
            <>
              <div
                aria-live="off"
                className={`font-mono-tabular text-2xl font-bold tracking-tight ${
                  countdown.days === 0 && countdown.hours < 6
                    ? 'text-amber-700'
                    : 'text-slate-900'
                }`}
              >
                {countdown.formatted}
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'am' ? 'መጨረሻ ቀን፡' : 'Closes:'}{' '}
                <DualDateText gcDate={result.responseDeadlineGc} includeTime />
              </p>
            </>
          ) : isAutoAccepted ? (
            <>
              <div className="flex items-center gap-2 text-base font-bold text-blue-800">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{dict.resultAcceptance.autoAcceptedLabel}</span>
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'am'
                  ? 'በተሰጠው ጊዜ ምላሽ ባለመሰጠቱ ውጤቱ በራስ-ሰር ተቀባይነት አግኝቷል።'
                  : 'No response was submitted before the window closed; result automatically finalized.'}
              </p>
            </>
          ) : (
            <>
              <div className="text-sm font-semibold text-slate-800">
                {result.status === 'Accepted'
                  ? lang === 'am'
                    ? 'በሰራተኛው ተቀባይነት አግኝቷል'
                    : 'Signed off by employee'
                  : lang === 'am'
                  ? 'ቅሬታ ቀርቦ በሂደት ላይ'
                  : 'Responded via formal complaint'}
              </div>
              {result.respondedAtGc && (
                <p className="text-xs text-slate-500">
                  {lang === 'am' ? 'የተመለሰበት ጊዜ፡' : 'Responded:'}{' '}
                  <DualDateText gcDate={result.respondedAtGc} includeTime />
                </p>
              )}
            </>
          )}
        </div>

        {/* Action Buttons */}
        <div className="md:col-span-3 flex flex-wrap items-center justify-start md:justify-end gap-2.5">
          {result.status === 'Pending' && !isAutoAccepted ? (
            <>
              <button
                type="button"
                disabled={!canRespond || submitting}
                onClick={() => onAccept(result.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{dict.resultAcceptance.acceptBtn}</span>
              </button>
              <button
                type="button"
                disabled={!canRespond || submitting}
                onClick={() => onOpenRejectModal(result)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{dict.resultAcceptance.rejectBtn}</span>
              </button>
            </>
          ) : isAutoAccepted ? (
            <div className="rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-xs font-semibold text-blue-800 whitespace-nowrap">
              {dict.resultAcceptance.autoAcceptedLabel}
            </div>
          ) : null}
        </div>
      </div>

      {/* 4 Perspective Score Breakdown Bar */}
      {perspectives.length > 0 && (
        <div className="grid grid-cols-2 gap-4 border-t border-slate-100 px-6 py-4 sm:grid-cols-4">
          {perspectives.map((p) => (
            <div key={p.perspective} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">
                  {lang === 'am' ? p.labelAm : p.labelEn}
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {p.weightPercent}% wt
                </span>
              </div>
              <div className="font-mono-tabular text-base font-bold text-slate-900">
                {p.scorePercent.toFixed(1)}%
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${
                    p.scorePercent >= 85
                      ? 'bg-emerald-600'
                      : p.scorePercent >= 70
                      ? 'bg-amber-500'
                      : 'bg-red-600'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, p.scorePercent))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
