import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Lock, MinusCircle, XCircle } from 'lucide-react';

export type MarkerTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_CLASSES: Record<MarkerTone, string> = {
  success: 'text-emerald-700',
  warning: 'text-amber-700',
  danger: 'text-red-700',
  info: 'text-blue-800',
  neutral: 'text-slate-600',
};

export const StatusMarker: React.FC<{
  label: string;
  tone: MarkerTone;
  icon?: 'check' | 'warn' | 'error' | 'clock' | 'lock' | 'neutral';
}> = ({ label, tone, icon = 'check' }) => {
  const IconComp =
    icon === 'check'
      ? CheckCircle2
      : icon === 'warn'
      ? AlertTriangle
      : icon === 'error'
      ? XCircle
      : icon === 'clock'
      ? Clock
      : icon === 'lock'
      ? Lock
      : MinusCircle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}>
      <IconComp className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};
