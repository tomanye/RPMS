import type { CalendarMode, Language } from '../types/admin';

export interface EthiopianDate {
  year: number;
  month: number; // 1..13
  day: number;   // 1..30 (or 1..5/6 for month 13)
}

export const EC_MONTHS_EN = [
  'Meskerem',
  'Tikimt',
  'Hidar',
  'Tahsas',
  'Tir',
  'Yekatit',
  'Megabit',
  'Miazia',
  'Ginbot',
  'Sene',
  'Hamle',
  'Nehase',
  'Pagume',
] as const;

export const EC_MONTHS_AM = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታኅሣሥ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜ',
] as const;

const ETHIOPIAN_EPOCH_JDN = 1723856; // 0008-08-29 Julian / Meskerem 1, 1 EC

export function isEcLeapYear(ecYear: number): boolean {
  return (ecYear + 1) % 4 === 0;
}

export function getEcMonthDays(ecYear: number, ecMonth: number): number {
  if (ecMonth >= 1 && ecMonth <= 12) return 30;
  if (ecMonth === 13) return isEcLeapYear(ecYear) ? 6 : 5;
  return 30;
}

export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

export function jdnToEthiopian(jdn: number): EthiopianDate {
  const r = (jdn - ETHIOPIAN_EPOCH_JDN) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - ETHIOPIAN_EPOCH_JDN) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  return { year, month, day };
}

export function ethiopianToJdn(year: number, month: number, day: number): number {
  return (
    ETHIOPIAN_EPOCH_JDN +
    365 * year +
    Math.floor(year / 4) +
    30 * (month - 1) +
    day -
    1
  );
}

export function gcStringToEc(gcIso: string): EthiopianDate | null {
  if (!gcIso) return null;
  const datePart = gcIso.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const jdn = gregorianToJdn(y, m, d);
  return jdnToEthiopian(jdn);
}

export function ecToGcString(ec: EthiopianDate): string {
  const maxDay = getEcMonthDays(ec.year, ec.month);
  const clampedDay = Math.min(Math.max(1, ec.day), maxDay);
  const jdn = ethiopianToJdn(ec.year, ec.month, clampedDay);
  const gc = jdnToGregorian(jdn);
  const mm = String(gc.month).padStart(2, '0');
  const dd = String(gc.day).padStart(2, '0');
  return `${gc.year}-${mm}-${dd}`;
}

export function isValidEcDate(ec: EthiopianDate): boolean {
  if (ec.year < 1900 || ec.year > 2200) return false;
  if (ec.month < 1 || ec.month > 13) return false;
  const maxDay = getEcMonthDays(ec.year, ec.month);
  return ec.day >= 1 && ec.day <= maxDay;
}

export function formatEcDate(ec: EthiopianDate, lang: Language = 'en', short = false): string {
  const monthName =
    lang === 'am'
      ? EC_MONTHS_AM[ec.month - 1] ?? ''
      : EC_MONTHS_EN[ec.month - 1] ?? '';
  if (short) {
    return `${ec.year}-${String(ec.month).padStart(2, '0')}-${String(ec.day).padStart(2, '0')} EC`;
  }
  return `${monthName} ${ec.day}, ${ec.year} ${lang === 'am' ? 'ዓ.ም' : 'EC'}`;
}

export function formatGcDate(gcIso: string): string {
  if (!gcIso) return '—';
  return gcIso.slice(0, 10);
}

export function formatDualDate(
  gcIso: string | null | undefined,
  mode: CalendarMode,
  lang: Language = 'en',
  includeTime = false
): string {
  if (!gcIso) return '—';
  const ec = gcStringToEc(gcIso);
  const gcStr = formatGcDate(gcIso);
  const timeSuffix =
    includeTime && gcIso.length > 10 && gcIso.includes('T')
      ? ` ${gcIso.slice(11, 19)}`
      : '';

  if (!ec) return gcStr + timeSuffix;
  const ecStr = formatEcDate(ec, lang, true);

  if (mode === 'GC') {
    return `${gcStr}${timeSuffix}`;
  }
  if (mode === 'EC') {
    return `${ecStr}${timeSuffix}`;
  }
  return `${ecStr} (${gcStr})${timeSuffix}`;
}
