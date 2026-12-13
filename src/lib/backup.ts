import { compareDates, parseISO, todayLocal } from './date';
import { DATE_FORMATS } from './format';
import { AVATAR_COLORS, defaultSettings, type AppData, type Drafts, type Person, type Settings } from './types';
import type { Holiday, Job } from './work';

export const BACKUP_APP = 'age-calculator';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export class BackupError extends Error {}

export function createBackup(data: AppData, now = new Date()): string {
  return JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), data }, null, 2);
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : null);
const stamp = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const isoDate = (v: unknown) => (parseISO(v) ? (v as string) : null);
const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

function list<T extends { id: string }>(v: unknown, label: string, read: (o: Obj) => T | null): T[] {
  if (!Array.isArray(v)) throw new BackupError(`The ${label} list is missing from this file. Choose a backup exported by this app.`);
  const seen = new Set<string>();
  return v.map((item, i) => {
    const row = isObj(item) ? read(item) : null;
    if (!row || !row.id || seen.has(row.id)) throw new BackupError(`Entry ${i + 1} in ${label} is damaged. Nothing was changed; try another backup file.`);
    seen.add(row.id);
    return row;
  });
}

function readPerson(o: Obj): Person | null {
  const id = text(o.id, 100);
  const name = text(o.name, 80)?.trim();
  const dob = isoDate(o.dob);
  if (!id || !name || !dob || compareDates(parseISO(dob)!, todayLocal()) > 0) return null;
  const color = typeof o.color === 'number' && Number.isInteger(o.color) && o.color >= 0 ? o.color % AVATAR_COLORS.length : 0;
  const person: Person = { id, name, dob, color, updatedAt: stamp(o.updatedAt) };
  if (isTime(o.time)) person.time = o.time;
  if (typeof o.photo === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(o.photo) && o.photo.length < 300_000) person.photo = o.photo;
  return person;
}

function readJob(o: Obj): Job | null {
  const id = text(o.id, 100);
  const company = text(o.company, 80)?.trim();
  const role = text(o.role ?? '', 80);
  const start = isoDate(o.start);
  const end = o.end === null ? null : isoDate(o.end);
  if (!id || !company || role === null || !start || (o.end !== null && !end) || (end && end < start)) return null;
  return { id, company, role, start, end, updatedAt: stamp(o.updatedAt) };
}

function readHoliday(o: Obj): Holiday | null {
  const id = text(o.id, 100);
  const date = isoDate(o.date);
  const name = text(o.name ?? '', 80);
  return id && date && name !== null ? { id, date, name } : null;
}

function readSettings(v: unknown): Settings {
  const out = defaultSettings();
  if (!isObj(v)) throw new BackupError('Preferences are missing from this file. Choose a backup exported by this app.');
  if (DATE_FORMATS.includes(v.dateFormat as never)) out.dateFormat = v.dateFormat as Settings['dateFormat'];
  if (v.theme === 'light' || v.theme === 'dark' || v.theme === 'system') out.theme = v.theme;
  if (v.leapRule === 'feb28' || v.leapRule === 'mar1') out.leapRule = v.leapRule;
  if (Array.isArray(v.weekendDays)) out.weekendDays = [...new Set(v.weekendDays.filter((n): n is number => Number.isInteger(n) && n >= 0 && n <= 6))].slice(0, 6);
  if (typeof v.excludeWeekends === 'boolean') out.excludeWeekends = v.excludeWeekends;
  if (typeof v.excludeHolidays === 'boolean') out.excludeHolidays = v.excludeHolidays;
  return out;
}

export function readDrafts(v: unknown): Drafts {
  if (!isObj(v)) return {};
  const out: Drafts = {};
  for (const key of ['myDob', 'compareA', 'compareB', 'planetDob', 'adjustStart'] as const) {
    const date = isoDate(v[key]);
    if (date) out[key] = date;
  }
  if (isTime(v.myTime)) out.myTime = v.myTime;
  if (v.adjustSign === 1 || v.adjustSign === -1) out.adjustSign = v.adjustSign;
  if (isObj(v.adjust)) {
    const n = (x: unknown) => (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 100_000 ? x : 0);
    out.adjust = { years: n(v.adjust.years), months: n(v.adjust.months), weeks: n(v.adjust.weeks), days: n(v.adjust.days) };
  }
  return out;
}

/** Validates everything before returning, so a restore never half-applies. */
export function parseBackup(raw: string): { data: AppData; exportedAt: string } {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new BackupError('This file is not readable JSON and may be damaged. Choose another backup file.');
  }
  if (!isObj(json) || json.app !== BACKUP_APP || !isObj(json.data)) throw new BackupError('This is not an Age Calculator backup. Choose a file exported from Settings.');
  if (json.version !== BACKUP_VERSION) throw new BackupError('This backup comes from an incompatible app version. Update the app, then try again.');
  const d = json.data;
  return {
    exportedAt: typeof json.exportedAt === 'string' ? json.exportedAt : '',
    data: {
      people: list(d.people, 'birthdays', readPerson),
      jobs: list(d.jobs, 'employment records', readJob),
      holidays: list(d.holidays, 'holidays', readHoliday),
      settings: readSettings(d.settings),
      drafts: readDrafts(d.drafts),
    },
  };
}

function mergeRows<T extends { id: string; updatedAt?: number }>(mine: T[], theirs: T[], same: (a: T) => string): T[] {
  const byId = new Map(mine.map((r) => [r.id, r]));
  const keys = new Set(mine.map(same));
  for (const row of theirs) {
    const existing = byId.get(row.id);
    if (existing) {
      if ((row.updatedAt ?? 0) > (existing.updatedAt ?? 0)) byId.set(row.id, row);
    } else if (!keys.has(same(row))) {
      byId.set(row.id, row);
      keys.add(same(row));
    }
  }
  return [...byId.values()];
}

/** Merge keeps current preferences, adds missing records and takes newer edits. */
export function mergeData(current: AppData, incoming: AppData): AppData {
  return {
    people: mergeRows(current.people, incoming.people, (p) => `${p.name.toLowerCase()}|${p.dob}`),
    jobs: mergeRows(current.jobs, incoming.jobs, (j) => `${j.company.toLowerCase()}|${j.role.toLowerCase()}|${j.start}|${j.end}`),
    holidays: mergeRows(current.holidays, incoming.holidays, (h) => h.date),
    settings: current.settings,
    drafts: { ...incoming.drafts, ...current.drafts },
  };
}
