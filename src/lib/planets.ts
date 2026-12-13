import { addDays, addMonths, daysBetween, type CivilDate, type LeapRule } from './date';
import { nextBirthday } from './age';

/** Sidereal orbital periods in Earth days (NASA planetary fact sheet). */
export const PLANETS = [
  { name: 'Mercury', period: 87.969, colors: ['#c9c4bd', '#6f6a64'], ring: false },
  { name: 'Venus', period: 224.701, colors: ['#f6dca4', '#b9823a'], ring: false },
  { name: 'Earth', period: 365.256, colors: ['#7cc3f2', '#1f6f54'], ring: false },
  { name: 'Mars', period: 686.98, colors: ['#f09a72', '#9c3a20'], ring: false },
  { name: 'Jupiter', period: 4332.589, colors: ['#ead0ae', '#a2704a'], ring: false },
  { name: 'Saturn', period: 10759.22, colors: ['#f3dfa9', '#a98a4f'], ring: true },
  { name: 'Uranus', period: 30685.4, colors: ['#c3f0ee', '#4fa6ad'], ring: true },
  { name: 'Neptune', period: 60189, colors: ['#86a8f7', '#2b45a8'], ring: false },
] as const;

export type Planet = (typeof PLANETS)[number];

export function planetaryAge(dob: CivilDate, today: CivilDate, planet: Planet, rule: LeapRule = 'feb28') {
  const days = daysBetween(dob, today);
  if (planet.name === 'Earth') {
    // Use the calendar birthday so Earth matches the main calculator.
    const next = nextBirthday(dob, today, rule);
    if (next.isToday) return { age: next.turning, nextDate: next.date, daysToNext: 0, turning: next.turning };
    const completed = Math.max(next.turning - 1, 0);
    const previous = addMonths(dob, completed * 12, rule);
    const fraction = daysBetween(previous, today) / daysBetween(previous, next.date);
    return { age: completed + fraction, nextDate: next.date, daysToNext: next.daysRemaining, turning: next.turning };
  }
  const age = days / planet.period;
  const turning = Math.floor(age) + 1;
  const nextDate = addDays(dob, Math.ceil(turning * planet.period));
  return { age, nextDate, daysToNext: daysBetween(today, nextDate), turning };
}
