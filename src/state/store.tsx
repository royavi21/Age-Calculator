import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import * as db from '../db/idb';
import { todayLocal, toDayNumber, fromDayNumber, type CivilDate } from '../lib/date';
import { readDrafts } from '../lib/backup';
import { defaultSettings, type AppData, type Drafts, type Person, type Settings, type ThemeMode } from '../lib/types';
import type { Holiday, Job } from '../lib/work';

type Collection = 'people' | 'jobs' | 'holidays';
type Rows = { people: Person; jobs: Job; holidays: Holiday };
export interface Toast { id: number; text: string; tone: 'success' | 'error' }

interface Store extends AppData {
  today: CivilDate;
  toasts: Toast[];
  memoryOnly: boolean;
  notify: (text: string, tone?: Toast['tone']) => void;
  save: <K extends Collection>(kind: K, row: Rows[K], message?: string) => Promise<boolean>;
  remove: (kind: Collection, id: string, message?: string) => Promise<boolean>;
  setSettings: (patch: Partial<Settings>) => void;
  setDrafts: (patch: Partial<Drafts>) => void;
  replaceData: (next: AppData) => Promise<boolean>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

const media = () => window.matchMedia('(prefers-color-scheme: dark)');

export function applyTheme(mode: ThemeMode) {
  const dark = mode === 'dark' || (mode === 'system' && media().matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0d1215' : '#f4f6f5');
  try { localStorage.setItem('theme', mode); } catch { /* private mode */ }
}

const saveError = 'Could not save on this device. Free up storage space, then try again.';

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [today, setToday] = useState(() => todayLocal());
  const dataRef = useRef(data);
  dataRef.current = data;

  const notify = useCallback((text: string, tone: Toast['tone'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 3200);
  }, []);

  const load = useCallback(async () => {
    await db.init();
    try {
      const [people, jobs, holidays, kv] = await Promise.all([
        db.getAll<Person>('people'), db.getAll<Job>('jobs'), db.getAll<Holiday>('holidays'),
        db.getAll<{ id: string; value: unknown }>('kv'),
      ]);
      const get = (id: string) => kv.find((r) => r.id === id)?.value;
      setData({ people, jobs, holidays, settings: { ...defaultSettings(), ...(get('settings') as object) }, drafts: readDrafts(get('drafts')) });
    } catch {
      // Keep what is already on screen if a later refresh fails.
      setData((d) => d ?? { people: [], jobs: [], holidays: [], settings: defaultSettings(), drafts: {} });
      notify('Saved data could not be read. Close the app and open it again.', 'error');
    }
  }, [notify]);

  useEffect(() => {
    void load();
    // Ask the browser not to evict saved birthdays under storage pressure.
    void navigator.storage?.persist?.().catch(() => undefined);
    const onVisible = () => { if (document.visibilityState === 'visible') { setToday(todayLocal()); void load(); } };
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(() => setToday((t) => (toDayNumber(t) === toDayNumber(todayLocal()) ? t : fromDayNumber(toDayNumber(todayLocal())))), 15_000);
    return () => { document.removeEventListener('visibilitychange', onVisible); clearInterval(timer); };
  }, [load]);

  const theme = data?.settings.theme;
  useEffect(() => {
    if (!theme) return;
    applyTheme(theme);
    const mq = media();
    const onChange = () => applyTheme(theme);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  const save = useCallback<Store['save']>(async (kind, row, message) => {
    try {
      await db.put(kind, row);
    } catch {
      notify(saveError, 'error');
      return false;
    }
    setData((d) => d && { ...d, [kind]: [...(d[kind] as { id: string }[]).filter((r) => r.id !== row.id), row] });
    if (message) notify(message);
    return true;
  }, [notify]);

  const remove = useCallback<Store['remove']>(async (kind, id, message) => {
    try {
      await db.remove(kind, id);
    } catch {
      notify(saveError, 'error');
      return false;
    }
    setData((d) => d && { ...d, [kind]: (d[kind] as { id: string }[]).filter((r) => r.id !== id) });
    if (message) notify(message);
    return true;
  }, [notify]);

  const patchKv = useCallback((key: 'settings' | 'drafts', patch: object) => {
    const current = dataRef.current;
    if (!current) return;
    const value = { ...current[key], ...patch };
    const next = { ...current, [key]: value };
    dataRef.current = next;
    setData(next);
    db.put('kv', { id: key, value } as { id: string }).catch(() => notify(saveError, 'error'));
  }, [notify]);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    const commit = () => patchKv('settings', patch);
    // Cross-fade theme changes where the browser supports view transitions.
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (patch.theme && doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      doc.startViewTransition(() => { flushSync(commit); applyTheme(patch.theme!); });
    } else commit();
  }, [patchKv]);

  const setDrafts = useCallback((patch: Partial<Drafts>) => patchKv('drafts', patch), [patchKv]);

  const replaceData = useCallback(async (next: AppData) => {
    try {
      await db.replaceAll({
        people: next.people, jobs: next.jobs, holidays: next.holidays,
        kv: [{ id: 'settings', value: next.settings }, { id: 'drafts', value: next.drafts }] as unknown as { id: string }[],
      });
    } catch {
      notify('Restore failed and your current data is unchanged. Free up storage, then try again.', 'error');
      return false;
    }
    setData(next);
    return true;
  }, [notify]);

  const value = useMemo<Store | null>(
    () => data && { ...data, today, toasts, memoryOnly: db.isMemoryOnly(), notify, save, remove, setSettings, setDrafts, replaceData },
    [data, today, toasts, notify, save, remove, setSettings, setDrafts, replaceData],
  );

  return value ? <Ctx.Provider value={value}>{children}</Ctx.Provider> : <>{fallback}</>;
}

export const newId = () =>
  crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
