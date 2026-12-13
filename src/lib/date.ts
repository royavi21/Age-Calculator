/**
 * Calendar-date arithmetic on plain {y, m, d} values (proleptic Gregorian).
 * No Date objects and no millisecond maths here, so time zones and DST
 * can never shift a calendar result.
 */
export interface CivilDate { y: number; m: number; d: number } // m: 1-12

/** How a 29 February anniversary is observed in non-leap years. */
export type LeapRule = 'feb28' | 'mar1';

export interface YMD { years: number; months: number; days: number }

export const MIN_YEAR = 1800;
export const MAX_YEAR = 2400;

export const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export const daysInMonth = (y: number, m: number) =>
  m === 2 ? (isLeapYear(y) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31;

export const isValidDate = (y: number, m: number, d: number) =>
  Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) &&
  y >= MIN_YEAR && y <= MAX_YEAR && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);

export const toISO = ({ y, m, d }: CivilDate) =>
  `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Strict YYYY-MM-DD parser. Returns null for anything that is not a real date. */
export function parseISO(s: unknown): CivilDate | null {
  if (typeof s !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return isValidDate(y, m, d) ? { y, m, d } : null;
}

/** Days since 1970-01-01 (Howard Hinnant's days_from_civil). */
export function toDayNumber({ y, m, d }: CivilDate): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m > 2 ? m - 3 : m + 9) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function fromDayNumber(n: number): CivilDate {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d };
}

export const addDays = (date: CivilDate, n: number) => fromDayNumber(toDayNumber(date) + n);
export const daysBetween = (a: CivilDate, b: CivilDate) => toDayNumber(b) - toDayNumber(a);
export const compareDates = (a: CivilDate, b: CivilDate) => Math.sign(toDayNumber(a) - toDayNumber(b));
/** 0 = Sunday … 6 = Saturday */
export const weekdayIndex = (date: CivilDate) => (((toDayNumber(date) + 4) % 7) + 7) % 7;
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekdayName = (date: CivilDate) => WEEKDAYS[weekdayIndex(date)];

/**
 * Adds calendar months. A day that does not exist in the target month is
 * clamped to that month's last day (31 Jan + 1 month = 28/29 Feb).
 * With leapRule 'mar1', a 29 Feb date landing on a whole year in a non-leap
 * year moves to 1 March instead.
 */
export function addMonths(date: CivilDate, months: number, leapRule: LeapRule = 'feb28'): CivilDate {
  const index = date.y * 12 + (date.m - 1) + months;
  const y = Math.floor(index / 12);
  const m = index - y * 12 + 1;
  const dim = daysInMonth(y, m);
  if (date.d <= dim) return { y, m, d: date.d };
  if (leapRule === 'mar1' && date.m === 2 && date.d === 29 && m === 2 && months % 12 === 0) return { y, m: 3, d: 1 };
  return { y, m, d: dim };
}

/** Exact years/months/days from `from` to `to`. Order-independent. */
export function diffYMD(a: CivilDate, b: CivilDate, leapRule: LeapRule = 'feb28'): YMD {
  const [from, to] = compareDates(a, b) <= 0 ? [a, b] : [b, a];
  let total = (to.y - from.y) * 12 + (to.m - from.m);
  // mar1 can push an anniversary past `to`, so step back until it fits.
  while (compareDates(addMonths(from, total, leapRule), to) > 0) total--;
  return {
    years: Math.floor(total / 12),
    months: total % 12,
    days: daysBetween(addMonths(from, total, leapRule), to),
  };
}

export interface Adjustment { years: number; months: number; weeks: number; days: number }

/** Years and months are applied first (as one month shift), then weeks and days. */
export function adjustDate(start: CivilDate, adj: Adjustment, sign: 1 | -1): CivilDate | null {
  const shifted = addMonths(start, sign * (adj.years * 12 + adj.months));
  const result = addDays(shifted, sign * (adj.weeks * 7 + adj.days));
  return isValidDate(result.y, result.m, result.d) ? result : null;
}

/** Today in the device's own time zone. */
export function todayLocal(now: Date = new Date()): CivilDate {
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}

/** Local wall-clock instant for a civil date and optional "HH:MM". */
export function localInstant(date: CivilDate, time?: string): Date {
  const [h, min] = time && /^\d{2}:\d{2}$/.test(time) ? time.split(':').map(Number) : [0, 0];
  const instant = new Date(2000, 0, 1, h, min, 0, 0);
  instant.setFullYear(date.y, date.m - 1, date.d);
  instant.setHours(h, min, 0, 0);
  return instant;
}
