import { addMonths, daysBetween, diffYMD, compareDates, localInstant, weekdayName, type CivilDate, type LeapRule, type YMD } from './date';

export interface NextBirthday {
  date: CivilDate;
  daysRemaining: number;
  turning: number;
  weekday: string;
  isToday: boolean;
}

/** The birthday observed today or next. */
export function nextBirthday(dob: CivilDate, today: CivilDate, rule: LeapRule = 'feb28'): NextBirthday {
  let turning = Math.max(today.y - dob.y, 0);
  let date = addMonths(dob, turning * 12, rule);
  if (compareDates(date, today) < 0) date = addMonths(dob, ++turning * 12, rule);
  const daysRemaining = daysBetween(today, date);
  return { date, daysRemaining, turning, weekday: weekdayName(date), isToday: daysRemaining === 0 && turning > 0 };
}

export interface AgeSummary extends YMD {
  totalMonths: number;
  totalWeeks: number;
  totalDays: number;
}

export function ageOn(dob: CivilDate, on: CivilDate, rule: LeapRule = 'feb28'): AgeSummary {
  const ymd = diffYMD(dob, on, rule);
  const totalDays = Math.abs(daysBetween(dob, on));
  return { ...ymd, totalMonths: ymd.years * 12 + ymd.months, totalWeeks: Math.floor(totalDays / 7), totalDays };
}

/** Real elapsed time since birth (midnight if the birth time is unknown). */
export function elapsedSince(dob: CivilDate, now: Date, time?: string) {
  const ms = Math.max(0, now.getTime() - localInstant(dob, time).getTime());
  return { hours: Math.floor(ms / 3_600_000), minutes: Math.floor(ms / 60_000), seconds: Math.floor(ms / 1000) };
}

/** Days until the next birthday as a short phrase. */
export const countdownLabel = (n: NextBirthday) =>
  n.isToday ? 'Today' : n.daysRemaining === 1 ? 'Tomorrow' : `In ${n.daysRemaining} days`;

export interface Comparison {
  order: 'first' | 'second' | 'same'; // who is older
  difference: YMD;
  totalDays: number;
}

export function compareAges(first: CivilDate, second: CivilDate): Comparison {
  const c = compareDates(first, second);
  return {
    order: c === 0 ? 'same' : c < 0 ? 'first' : 'second',
    difference: diffYMD(first, second),
    totalDays: Math.abs(daysBetween(first, second)),
  };
}
