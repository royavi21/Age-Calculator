import { describe, expect, it } from 'vitest';
import { createBackup, mergeData, parseBackup } from '../src/lib/backup';
import { defaultSettings, type AppData } from '../src/lib/types';

const data: AppData = {
  people: [{ id: 'p1', name: 'Ana', dob: '2000-02-29', color: 1, updatedAt: 5, time: '08:30' }],
  jobs: [{ id: 'j1', company: 'Acme', role: '', start: '2020-01-01', end: null, updatedAt: 1 }],
  holidays: [{ id: 'h1', date: '2026-12-16', name: 'Victory Day' }],
  settings: { ...defaultSettings(), dateFormat: 'YYYY-MM-DD', theme: 'dark' },
  drafts: { myDob: '1999-01-01', adjust: { years: 1, months: 0, weeks: 0, days: 3 }, adjustSign: -1 },
};
const tamper = (fn: (j: any) => void) => { const j = JSON.parse(createBackup(data)); fn(j); return JSON.stringify(j); };

describe('backup', () => {
  it('round-trips everything', () => expect(parseBackup(createBackup(data)).data).toEqual(data));
  it.each([
    ['not json', '{oops'],
    ['another app', '{"app":"x","data":{}}'],
    ['array', '[1,2]'],
    ['new version', tamper((j) => (j.version = 2))],
    ['missing list', tamper((j) => delete j.data.jobs)],
    ['bad date', tamper((j) => (j.data.people[0].dob = '2023-02-29'))],
    ['future birth', tamper((j) => (j.data.people[0].dob = '2399-01-01'))],
    ['end before start', tamper((j) => (j.data.jobs[0].end = '2019-01-01'))],
    ['duplicate id', tamper((j) => j.data.people.push(j.data.people[0]))],
  ])('rejects %s', (_, raw) => expect(() => parseBackup(raw)).toThrow());
  it('drops unsafe photos', () => expect(parseBackup(tamper((j) => (j.data.people[0].photo = 'javascript:alert(1)'))).data.people[0].photo).toBeUndefined());
  it('merge adds, keeps newer and avoids duplicates', () => {
    const incoming: AppData = {
      ...data,
      people: [{ ...data.people[0], name: 'Ana B', updatedAt: 9 }, { ...data.people[0], id: 'p9', name: 'Ana', updatedAt: 1 }, { id: 'p2', name: 'Bo', dob: '1990-01-01', color: 0, updatedAt: 1 }],
      settings: defaultSettings(),
    };
    const out = mergeData(data, incoming);
    expect(out.people.map((p) => p.name).sort()).toEqual(['Ana B', 'Bo']);
    expect(out.settings.theme).toBe('dark');
  });
});
