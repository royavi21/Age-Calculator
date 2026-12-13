import { Copy, Download, FileUp, Monitor, Moon, Share2, Smartphone, Sun } from 'lucide-react';
import { useState } from 'react';
import { createBackup, mergeData, parseBackup, BackupError, MAX_BACKUP_BYTES } from '../lib/backup';
import { toISO } from '../lib/date';
import { DATE_FORMATS, formatDate, plural, type DateFormat } from '../lib/format';
import { canNativeShare, copyText, saveFile, shareOrCopy } from '../lib/share';
import type { AppData } from '../lib/types';
import { isIOS, isStandalone, promptInstall, usePwa } from '../state/pwa';
import { useStore } from '../state/store';
import { InstallHelp } from '../components/Install';
import { Button, Card, PageHeader, Segmented, Sheet } from '../components/ui';

const counts = (d: AppData) => `${plural(d.people.length, 'birthday')}, ${plural(d.jobs.length, 'job')}, ${plural(d.holidays.length, 'holiday')}`;
const appUrl = () => location.href.split('#')[0];
const SHARE_TEXT = '🎂 Try Age Calculator: exact age, birthday countdowns, planetary age and more. It works offline and keeps your data on your device.';

export function Settings() {
  const store = useStore();
  const { settings, setSettings, today, notify, replaceData } = store;
  const pwa = usePwa();
  const [help, setHelp] = useState(false);
  const [pending, setPending] = useState<{ data: AppData; exportedAt: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const current: AppData = { people: store.people, jobs: store.jobs, holidays: store.holidays, settings, drafts: store.drafts };

  const download = async (name = `age-calculator-backup-${toISO(today)}.json`) => {
    const saved = await saveFile(name, createBackup(current), isIOS() && isStandalone());
    if (saved) notify('Backup file created');
  };

  async function pick(file: File) {
    setError('');
    setBusy(true);
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new BackupError('This file is too large to be an app backup. Choose another file.');
      setPending(parseBackup(await file.text()));
    } catch (e) {
      setError(e instanceof BackupError ? e.message : 'The file could not be read. Choose it again.');
    } finally {
      setBusy(false);
    }
  }

  async function restore(mode: 'merge' | 'replace') {
    if (!pending) return;
    const next = mode === 'merge' ? mergeData(current, pending.data) : pending.data;
    setPending(null);
    if (await replaceData(next)) notify(`Restore complete: ${counts(next)}`);
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Appearance, dates, backup and sharing" />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <Card className="space-y-4">
            <h2 className="font-semibold">Appearance</h2>
            <Segmented label="Theme" value={settings.theme} onChange={(theme) => setSettings({ theme })} options={[
              { value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }, { value: 'system', label: 'System', icon: Monitor },
            ]} />
          </Card>
          <Card>
            <h2 className="mb-3 font-semibold">Dates</h2>
            <label className="field-label" htmlFor="format">Date format</label>
            <select id="format" className="input" value={settings.dateFormat} onChange={(e) => setSettings({ dateFormat: e.target.value as DateFormat })}>
              {DATE_FORMATS.map((f) => <option key={f} value={f}>{f} — {formatDate(today, f)}</option>)}
            </select>
            <label className="field-label mt-4" htmlFor="leap">29 February birthdays in other years</label>
            <select id="leap" className="input" value={settings.leapRule} onChange={(e) => setSettings({ leapRule: e.target.value as 'feb28' | 'mar1' })}>
              <option value="feb28">Celebrate on 28 February</option>
              <option value="mar1">Celebrate on 1 March</option>
            </select>
          </Card>
          <Card>
            <h2 className="font-semibold">Install</h2>
            <p className="mb-3 text-sm text-muted">
              {pwa.installed ? 'The app is installed on this device.' : 'Add the app to your home screen for full-screen, offline use.'}
            </p>
            {!pwa.installed && (
              <Button icon={Smartphone} onClick={() => (pwa.canPrompt ? void promptInstall() : setHelp(true))}>{pwa.canPrompt ? 'Install app' : 'Show install steps'}</Button>
            )}
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <h2 className="font-semibold">Backup and restore</h2>
            <p className="mb-3 text-sm text-muted">Saved on this device: {counts(current)}. A backup is a JSON file you keep; it is not encrypted.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" icon={Download} onClick={() => void download()}>Download backup</Button>
              <label className="btn btn-secondary cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
                <FileUp size={18} aria-hidden /> {busy ? 'Reading…' : 'Import backup'}
                <input type="file" accept=".json,application/json" className="sr-only" data-testid="restore-input"
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pick(f); }} />
              </label>
            </div>
            {error && <p className="mt-3 rounded-xl bg-danger-soft p-3 text-sm text-danger" role="alert">{error}</p>}
          </Card>
          <Card>
            <h2 className="font-semibold">Share app</h2>
            <p className="mb-3 text-sm break-all text-muted">{appUrl()}</p>
            <div className="flex flex-wrap gap-2">
              {canNativeShare() && (
                <Button icon={Share2} onClick={async () => {
                  const r = await shareOrCopy({ title: 'Age Calculator', text: SHARE_TEXT, url: appUrl() });
                  if (r === 'copied') notify('Sharing unavailable, so the link was copied');
                  if (r === 'failed') notify('Could not share. Copy the address shown above.', 'error');
                }}>Share app</Button>
              )}
              <Button icon={Copy} onClick={async () => (await copyText(appUrl())) ? notify('Link copied') : notify('Copying is blocked here. Copy the address shown above.', 'error')}>Copy link</Button>
            </div>
          </Card>
          <Card>
            <h2 className="font-semibold">Privacy</h2>
            <p className="mt-1 text-sm text-muted">
              No account, no tracking, no server. Everything you enter stays in this browser’s storage until you delete it or clear site data. Keep a backup.
            </p>
          </Card>
        </div>
      </div>
      {help && <InstallHelp onClose={() => setHelp(false)} />}
      {pending && (
        <Sheet title="Restore this backup?" onClose={() => setPending(null)}>
          <p>The file contains {counts(pending.data)}{pending.exportedAt && `, saved ${new Date(pending.exportedAt).toLocaleString()}`}.</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><strong className="font-medium text-ink">Merge</strong> adds missing records and takes newer edits. Your preferences stay.</li>
            <li><strong className="font-medium text-ink">Replace</strong> deletes what is on this device ({counts(current)}) and uses the file instead.</li>
          </ul>
          <Button className="mt-4 w-full" icon={Download} onClick={() => void download(`age-calculator-before-restore-${toISO(today)}.json`)}>Back up current data first</Button>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button data-autofocus onClick={() => setPending(null)}>Cancel</Button>
            <Button variant="primary" onClick={() => void restore('merge')}>Merge data</Button>
            <Button variant="danger" onClick={() => void restore('replace')}>Replace all data</Button>
          </div>
        </Sheet>
      )}
    </>
  );
}
