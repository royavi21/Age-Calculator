import { describe, expect, it } from 'vitest';
import { addDays, addMonths, adjustDate, diffYMD, fromDayNumber, parseISO, toDayNumber, toISO, weekdayName, type CivilDate } from '../src/lib/date';
import { ageOn, compareAges, elapsedSince, nextBirthday } from '../src/lib/age';
import { PLANETS, planetaryAge } from '../src/lib/planets';
import { zodiacSign } from '../src/lib/zodiac';
import { DATE_FORMATS, formatDate, maskTyped, parseTyped } from '../src/lib/format';
import { mergeIntervals, summariseWork, type Job, type WorkOptions } from '../src/lib/work';

const d = (s: string): CivilDate => parseISO(s)!;
const ymd = (years: number, months: number, days: number) => ({ years, months, days });

describe('calendar basics', () => {
  it('rejects impossible dates', () => {
    for (const s of ['2023-02-29', '1900-02-29', '2024-13-01', '2024-04-31', '24-01-01', '', 'abc']) expect(parseISO(s)).toBeNull();
    expect(parseISO('2000-02-29')).not.toBeNull();
  });
  it('day numbers match the JS UTC calendar for 1800–2400', () => {
    for (let n = toDayNumber(d('1800-01-01')); n <= toDayNumber(d('2400-12-31')); n += 1) {
      const js = new Date(n * 86_400_000).toISOString().slice(0, 10);
      if (toISO(fromDayNumber(n)) !== js || toDayNumber(fromDayNumber(n)) !== n) throw new Error(js);
    }
  });
  it('knows weekdays', () => {
    expect(weekdayName(d('2000-01-01'))).toBe('Saturday');
    expect(weekdayName(d('2026-12-13'))).toBe('Sunday');
    expect(weekdayName(d('1969-07-20'))).toBe('Sunday');
  });
});

describe('age', () => {
  it('plain case', () => expect(diffYMD(d('1995-06-15'), d('2026-12-13'))).toEqual(ymd(31, 5, 28)));
  it('end of month', () => {
    expect(diffYMD(d('2024-01-31'), d('2024-02-29'))).toEqual(ymd(0, 1, 0));
    expect(diffYMD(d('2023-01-31'), d('2023-03-01'))).toEqual(ymd(0, 1, 1));
    expect(addMonths(d('2024-03-31'), -1)).toEqual(d('2024-02-29'));
  });
  it('29 February birthdays', () => {
    const dob = d('2000-02-29');
    expect(diffYMD(dob, d('2027-02-28'), 'feb28')).toEqual(ymd(27, 0, 0));
    expect(diffYMD(dob, d('2027-02-28'), 'mar1')).toEqual(ymd(26, 11, 30));
    expect(diffYMD(dob, d('2027-03-01'), 'mar1')).toEqual(ymd(27, 0, 0));
    expect(diffYMD(dob, d('2028-02-29'), 'mar1')).toEqual(ymd(28, 0, 0));
    expect(nextBirthday(dob, d('2026-12-13'))).toMatchObject({ date: d('2027-02-28'), turning: 27, daysRemaining: 77 });
    expect(nextBirthday(dob, d('2026-12-13'), 'mar1')).toMatchObject({ date: d('2027-03-01'), daysRemaining: 78 });
    expect(nextBirthday(dob, d('2028-02-28'))).toMatchObject({ date: d('2028-02-29'), daysRemaining: 1 });
  });
  it('birthday today and newborn', () => {
    expect(nextBirthday(d('2000-12-13'), d('2026-12-13'))).toMatchObject({ isToday: true, turning: 26, daysRemaining: 0 });
    expect(nextBirthday(d('2026-12-13'), d('2026-12-13'))).toMatchObject({ isToday: false, turning: 0 });
    expect(ageOn(d('2026-12-13'), d('2026-12-13')).totalDays).toBe(0);
  });
  it('totals', () => {
    expect(ageOn(d('2000-01-01'), d('2001-01-01'))).toMatchObject({ totalMonths: 12, totalDays: 366, totalWeeks: 52 });
  });
  it('elapsed time', () => {
    expect(elapsedSince(d('2026-12-12'), new Date(2026, 11, 13, 6, 0, 0), '06:00').hours).toBe(24);
  });
});

describe('compare', () => {
  it('identical', () => expect(compareAges(d('1990-05-05'), d('1990-05-05'))).toEqual({ order: 'same', difference: ymd(0, 0, 0), totalDays: 0 }));
  it('who is older, either order', () => {
    expect(compareAges(d('1990-01-01'), d('1992-03-04'))).toEqual({ order: 'first', difference: ymd(2, 2, 3), totalDays: 793 });
    expect(compareAges(d('1992-03-04'), d('1990-01-01')).order).toBe('second');
  });
});

describe('add / subtract', () => {
  const adj = (years = 0, months = 0, weeks = 0, days = 0) => ({ years, months, weeks, days });
  it('clamps months and years', () => {
    expect(adjustDate(d('2024-02-29'), adj(1), 1)).toEqual(d('2025-02-28'));
    expect(adjustDate(d('2025-01-31'), adj(0, 1), 1)).toEqual(d('2025-02-28'));
    expect(adjustDate(d('2025-03-31'), adj(0, 1), -1)).toEqual(d('2025-02-28'));
  });
  it('combines units', () => expect(adjustDate(d('2026-01-01'), adj(1, 2, 3, 4), 1)).toEqual(addDays(d('2027-03-01'), 25)));
  it('rejects out of range', () => expect(adjustDate(d('2026-01-01'), adj(5000), 1)).toBeNull());
});

describe('planets', () => {
  const by = (n: string) => PLANETS.find((p) => p.name === n)!;
  it('uses orbital periods', () => {
    const r = planetaryAge(d('2000-01-01'), d('2026-12-13'), by('Mars'));
    expect(r.age).toBeCloseTo(9843 / 686.98, 8);
    expect(r.turning).toBe(15);
    expect(r.daysToNext).toBe(Math.ceil(15 * 686.98) - 9843);
  });
  it('Earth follows the calendar birthday', () => {
    expect(planetaryAge(d('2000-12-13'), d('2026-12-13'), by('Earth')).age).toBe(26);
    const r = planetaryAge(d('2000-12-14'), d('2026-12-13'), by('Earth'));
    expect(Math.floor(r.age)).toBe(25);
    expect(r.daysToNext).toBe(1);
  });
});

describe('zodiac', () => {
  it('boundaries', () => {
    const cases: [string, string][] = [['01-19', 'Capricorn'], ['01-20', 'Aquarius'], ['02-29', 'Pisces'], ['03-21', 'Aries'], ['08-23', 'Virgo'], ['12-22', 'Capricorn'], ['12-21', 'Sagittarius']];
    for (const [md, name] of cases) expect(zodiacSign(d(`2000-${md}`)).name).toBe(name);
  });
});

describe('formats', () => {
  it('round-trips every format', () => {
    for (const f of DATE_FORMATS) for (const s of ['1999-03-05', '2000-02-29', '2026-12-31']) expect(parseTyped(formatDate(d(s), f), f)).toEqual(d(s));
  });
  it('rejects invalid typed dates', () => {
    expect(parseTyped('31/02/2024', 'DD/MM/YYYY')).toBeNull();
    expect(parseTyped('13/01/2024', 'MM/DD/YYYY')).toBeNull();
    expect(parseTyped('1/1/99', 'DD/MM/YYYY')).toBeNull();
  });
  it('masks digits', () => {
    const type = (s: string, f: (typeof DATE_FORMATS)[number]) => [...s].reduce((v, c) => maskTyped(v + c, v, f), '');
    expect(type('05031999', 'DD/MM/YYYY')).toBe('05/03/1999');
    expect(type('19990305', 'YYYY-MM-DD')).toBe('1999-03-05');
    expect(type('5/3/1999', 'DD/MM/YYYY')).toBe('5/3/1999');
  });
});

describe('work experience', () => {
  const job = (start: string, end: string | null): Job => ({ id: start, company: 'A', role: '', start, end, updatedAt: 0 });
  const opts: WorkOptions = { excludeWeekends: false, weekendDays: [0, 6], excludeHolidays: false, holidays: [] };
  const today = d('2026-12-13');
  it('a full year is one year', () => expect(summariseWork([job('2023-01-01', '2023-12-31')], today, opts)).toMatchObject({ experience: ymd(1, 0, 0), calendarDays: 365 }));
  it('does not double count overlaps', () => {
    const r = summariseWork([job('2020-01-01', '2020-12-31'), job('2020-07-01', '2021-06-30')], today, opts);
    expect(r).toMatchObject({ experience: ymd(1, 6, 0), overlapDays: 184 });
  });
  it('keeps gaps out', () => {
    const r = summariseWork([job('2020-01-01', '2020-01-31'), job('2020-03-01', '2020-03-31')], today, opts);
    expect(r.experience).toEqual(ymd(0, 2, 0));
    expect(r.blocks).toHaveLength(2);
  });
  it('merges back-to-back periods', () => expect(mergeIntervals([{ start: d('2020-01-01'), end: d('2020-01-31') }, { start: d('2020-02-01'), end: d('2020-02-29') }])).toHaveLength(1));
  it('current job runs to today', () => expect(summariseWork([job('2026-12-01', null)], today, opts).calendarDays).toBe(13));
  it('excludes weekends and holidays once', () => {
    const h = (date: string) => ({ id: date, date, name: '' });
    const r = summariseWork([job('2026-12-01', '2026-12-13')], today, { ...opts, excludeWeekends: true, excludeHolidays: true, holidays: [h('2026-12-05'), h('2026-12-09'), h('2026-12-09'), h('2027-01-01')] });
    expect(r.workingDays).toBe(8); // 13 days − 4 weekend days − 1 weekday holiday
  });
});
