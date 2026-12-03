import React from 'react';
import { useAdmin } from '../../context/AdminContext';
import {
  EC_MONTHS_AM,
  EC_MONTHS_EN,
  ecToGcString,
  formatDualDate,
  gcStringToEc,
  getEcMonthDays,
} from '../../utils/ethiopianCalendar';

export const DualDateText: React.FC<{
  gcDate: string | null | undefined;
  includeTime?: boolean;
  className?: string;
}> = ({ gcDate, includeTime = false, className = '' }) => {
  const { calendarMode, lang } = useAdmin();
  return (
    <span className={`tabular-nums ${className}`}>
      {formatDualDate(gcDate, calendarMode, lang, includeTime)}
    </span>
  );
};

interface DualDateInputProps {
  label?: string;
  valueGc: string;
  onChangeGc: (gcIso: string) => void;
  required?: boolean;
  error?: string;
  disabled?: boolean;
}

export const DualDateInput: React.FC<DualDateInputProps> = ({
  label,
  valueGc,
  onChangeGc,
  required = false,
  error,
  disabled = false,
}) => {
  const { calendarMode, lang } = useAdmin();
  const ec = gcStringToEc(valueGc) ?? { year: 2019, month: 3, day: 22 };
  const monthNames = lang === 'am' ? EC_MONTHS_AM : EC_MONTHS_EN;
  const maxDays = getEcMonthDays(ec.year, ec.month);

  const handleEcChange = (nextYear: number, nextMonth: number, nextDay: number) => {
    const clampedDay = Math.min(Math.max(1, nextDay), getEcMonthDays(nextYear, nextMonth));
    onChangeGc(ecToGcString({ year: nextYear, month: nextMonth, day: clampedDay }));
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-medium text-slate-700">
          {label} {required && <span className="text-red-600">*</span>}
        </label>
      )}

      {calendarMode !== 'GC' && (
        <div className="grid grid-cols-12 gap-1.5">
          <select
            aria-label="Ethiopian Month"
            disabled={disabled}
            value={ec.month}
            onChange={(e) => handleEcChange(ec.year, Number(e.target.value), ec.day)}
            className="col-span-5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-700 focus:outline-none disabled:bg-slate-100"
          >
            {monthNames.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {idx + 1}. {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Ethiopian Day"
            disabled={disabled}
            value={Math.min(ec.day, maxDays)}
            onChange={(e) => handleEcChange(ec.year, ec.month, Number(e.target.value))}
            className="col-span-3 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none disabled:bg-slate-100"
          >
            {Array.from({ length: maxDays }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input
            aria-label="Ethiopian Year"
            type="number"
            min={1990}
            max={2050}
            disabled={disabled}
            value={ec.year}
            onChange={(e) => handleEcChange(Number(e.target.value) || 2019, ec.month, ec.day)}
            className="col-span-4 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none disabled:bg-slate-100"
          />
        </div>
      )}

      {(calendarMode === 'GC' || calendarMode === 'EC_GC') && (
        <div className="flex items-center gap-2">
          <input
            type="date"
            disabled={disabled}
            value={valueGc ? valueGc.slice(0, 10) : ''}
            onChange={(e) => onChangeGc(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none disabled:bg-slate-100"
          />
          {calendarMode === 'EC_GC' && (
            <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
              GC
            </span>
          )}
        </div>
      )}

      {calendarMode === 'EC' && valueGc && (
        <p className="text-[11px] text-slate-500 tabular-nums">
          GC: {valueGc.slice(0, 10)}
        </p>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
};
