import { addDays, compareDates, diffYMD, toDayNumber, weekdayIndex, parseISO, type CivilDate, type YMD } from './date';

export interface Job {
  id: string;
  company: string;
  role: string;
  start: string; // ISO, first working day
  end: string | null; // ISO, last working day; null = still working
  updatedAt: number;
}
export interface Holiday { id: string; date: string; name: string }

export interface WorkOptions {
  excludeWeekends: boolean;
  weekendDays: number[]; // 0 = Sunday
  excludeHolidays: boolean;
  holidays: Holiday[];
}

export interface Interval { start: CivilDate; end: CivilDate } // both inclusive

export function jobInterval(job: Pick<Job, 'start' | 'end'>, today: CivilDate): Interval | null {
  const start = parseISO(job.start);
  const end = job.end === null ? today : parseISO(job.end);
  if (!start || !end || compareDates(end, start) < 0) return null;
  return { start, end };
}

/** Merges overlapping and back-to-back intervals. */
export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = [...list].sort((a, b) => compareDates(a.start, b.start));
  const out: Interval[] = [];
  for (const cur of sorted) {
    const last = out[out.length - 1];
    if (last && toDayNumber(cur.start) <= toDayNumber(last.end) + 1) {
      if (compareDates(cur.end, last.end) > 0) last.end = cur.end;
    } else out.push({ ...cur });
  }
  return out;
}

/** Length of an inclusive interval: 1 Jan – 31 Dec is exactly one year. */
export const intervalLength = ({ start, end }: Interval): YMD => diffYMD(start, addDays(end, 1));
export const calendarDays = ({ start, end }: Interval) => toDayNumber(end) - toDayNumber(start) + 1;

export function workingDays(list: Interval[], opts: WorkOptions): number {
  const weekend = new Set(opts.excludeWeekends ? opts.weekendDays : []);
  const holidays = opts.excludeHolidays
    ? new Set(opts.holidays.map((h) => parseISO(h.date)).filter(Boolean).map((d) => toDayNumber(d!)))
    : new Set<number>();
  let total = 0;
  for (const iv of list) {
    const from = toDayNumber(iv.start);
    const length = calendarDays(iv);
    const fullWeeks = Math.floor(length / 7);
    let count = fullWeeks * (7 - weekend.size);
    const firstDow = weekdayIndex(iv.start);
    for (let i = 0; i < length % 7; i++) if (!weekend.has((firstDow + i) % 7)) count++;
    for (const h of holidays) {
      if (h >= from && h < from + length && !weekend.has((((h + 4) % 7) + 7) % 7)) count--;
    }
    total += count;
  }
  return total;
}

/**
 * Adds several durations. A single period is exact; across separate periods
 * every 30 leftover days are carried into one month.
 */
export function sumDurations(parts: YMD[]): YMD {
  let months = parts.reduce((n, p) => n + p.years * 12 + p.months, 0);
  let days = parts.reduce((n, p) => n + p.days, 0);
  if (parts.length > 1) { months += Math.floor(days / 30); days %= 30; }
  return { years: Math.floor(months / 12), months: months % 12, days };
}

export function summariseWork(jobs: Job[], today: CivilDate, opts: WorkOptions) {
  const intervals = jobs.map((j) => jobInterval(j, today)).filter((x): x is Interval => x !== null);
  const merged = mergeIntervals(intervals);
  const days = merged.reduce((n, iv) => n + calendarDays(iv), 0);
  const rawDays = intervals.reduce((n, iv) => n + calendarDays(iv), 0);
  return {
    experience: sumDurations(merged.map(intervalLength)),
    calendarDays: days,
    workingDays: workingDays(merged, opts),
    overlapDays: rawDays - days,
    blocks: merged,
  };
}
