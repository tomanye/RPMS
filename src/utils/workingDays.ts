export function addWorkingDays(startIso: string, workingDays: number): string {
  const date = new Date(startIso);
  let remaining = Math.max(0, workingDays);
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return date.toISOString();
}

export function getRemainingWorkingDays(deadlineIso: string, nowMs: number = Date.now()): number {
  const deadlineMs = new Date(deadlineIso).getTime();
  if (Number.isNaN(deadlineMs) || deadlineMs <= nowMs) return 0;

  const cursor = new Date(nowMs);
  const end = new Date(deadlineMs);
  let workingHours = 0;

  // Step in 1-hour increments up to 14 days max for exact working-day fraction
  const maxSteps = 24 * 14;
  let steps = 0;
  while (cursor.getTime() < end.getTime() && steps < maxSteps) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      workingHours += 1;
    }
    cursor.setUTCHours(cursor.getUTCHours() + 1);
    steps += 1;
  }

  return Number((workingHours / 24).toFixed(1));
}

export interface CountdownBreakdown {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
}

export function getCountdownBreakdown(deadlineIso: string, nowMs: number = Date.now()): CountdownBreakdown {
  const targetMs = new Date(deadlineIso).getTime();
  const diff = targetMs - nowMs;
  if (Number.isNaN(targetMs) || diff <= 0) {
    return {
      expired: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: '00d 00h 00m 00s',
    };
  }

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    expired: false,
    days,
    hours,
    minutes,
    seconds,
    formatted: `${pad(days)}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`,
  };
}
