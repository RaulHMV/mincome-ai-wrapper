// Dates are 'YYYY-MM-DD' strings and months 'YYYY-MM', like mincome-backend.
// They compare as text: the alphabetical order of an ISO date is chronological.

const MS_PER_DAY = 86_400_000;

function toUtcMs(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/** The calendar date of `date` in the given IANA time zone. */
export function formatIsoDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** Days from `from` to `to` (negative when `to` is earlier). */
export function diffInDays(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

export function firstDayOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function addDays(date: string, days: number): string {
  return new Date(toUtcMs(date) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

export function lastDayOfMonth(date: string): string {
  // Day 1 + 31 days always lands in the next month.
  const nextMonth = firstDayOfMonth(addDays(firstDayOfMonth(date), 31));
  return addDays(nextMonth, -1);
}

/** 0 is Monday. */
export function dayOfWeek(date: string): number {
  return (new Date(toUtcMs(date)).getUTCDay() + 6) % 7;
}
