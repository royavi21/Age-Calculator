import type { Adjustment, LeapRule } from './date';
import { DATE_FORMATS, type DateFormat } from './format';
import type { Holiday, Job } from './work';

export interface Person {
  id: string;
  name: string;
  dob: string; // ISO
  time?: string; // HH:MM
  color: number;
  photo?: string; // small data URL
  updatedAt: number;
}

export type ThemeMode = 'system' | 'light' | 'dark';

export interface Settings {
  dateFormat: DateFormat;
  theme: ThemeMode;
  leapRule: LeapRule;
  weekendDays: number[];
  excludeWeekends: boolean;
  excludeHolidays: boolean;
}

/** Last-used calculator inputs, so nothing has to be typed twice. */
export interface Drafts {
  myDob?: string;
  myTime?: string;
  compareA?: string;
  compareB?: string;
  planetDob?: string;
  adjustStart?: string;
  adjust?: Adjustment;
  adjustSign?: 1 | -1;
}

export interface AppData {
  people: Person[];
  jobs: Job[];
  holidays: Holiday[];
  settings: Settings;
  drafts: Drafts;
}

export const AVATAR_COLORS = ['#0f766e', '#4f46e5', '#b45309', '#be185d', '#1d4ed8', '#6d28d9', '#15803d', '#b91c1c'];

function defaultWeekend(): number[] {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Dhaka' ? [5, 6] : [6, 0];
  } catch {
    return [6, 0];
  }
}

export const defaultSettings = (): Settings => ({
  dateFormat: DATE_FORMATS[3],
  theme: 'system',
  leapRule: 'feb28',
  weekendDays: defaultWeekend(),
  excludeWeekends: true,
  excludeHolidays: true,
});
