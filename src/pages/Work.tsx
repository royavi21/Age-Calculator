import { BriefcaseBusiness, CalendarOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { parseISO, WEEKDAYS } from '../lib/date';
import { formatDate, formatNumber, formatYMD, plural } from '../lib/format';
import { calendarDays, intervalLength, jobInterval, summariseWork, workingDays, type Job, type WorkOptions } from '../lib/work';
import { newId, useStore } from '../state/store';
import { DateField } from '../components/DateField';
import { Button, Card, ConfirmDialog, EmptyState, IconButton, Sheet, Stat, Switch, cx, focusFirstInvalid } from '../components/ui';

function JobForm({ job, onClose }: { job?: Job; onClose: () => void }) {
  const { save, today, settings } = useStore();
  const [company, setCompany] = useState(job?.company ?? '');
  const [role, setRole] = useState(job?.role ?? '');
  const [start, setStart] = useState(job?.start ?? '');
  const [end, setEnd] = useState(job?.end ?? '');
  const [current, setCurrent] = useState(job ? job.end === null : false);
  const [touched, setTouched] = useState(false);
  const [tried, setTried] = useState(false);
  const companyError = (touched || tried) && !company.trim();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTried(true);
    if (!company.trim() || !start || (!current && (!end || end < start))) return focusFirstInvalid(e.currentTarget);
    const row: Job = { id: job?.id ?? newId(), company: company.trim(), role: role.trim(), start, end: current ? null : end, updatedAt: Date.now() };
    if (await save('jobs', row, job ? `Updated ${row.company}` : `Added ${row.company}`)) onClose();
  }

  return (
    <Sheet title={job ? 'Edit employment' : 'Add employment'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-2">
        <div>
          <label className="field-label" htmlFor="company">Company or organisation</label>
          <input id="company" data-autofocus className="input" value={company} maxLength={80} aria-invalid={companyError || undefined} aria-describedby="company-error"
            onChange={(e) => { setCompany(e.target.value); setTouched(false); setTried(false); }} onBlur={() => setTouched(true)} />
          <p id="company-error" className="field-error" role="alert">{companyError ? 'Enter the company name.' : ''}</p>
        </div>
        <div className="pb-3">
          <label className="field-label" htmlFor="role">Job title (optional)</label>
          <input id="role" className="input" value={role} maxLength={80} onChange={(e) => setRole(e.target.value)} />
        </div>
        <DateField label="Joining date" value={start} onChange={setStart} noFuture showRequired={tried} />
        <Switch label="I still work here" hint="Counts up to today" checked={current} onChange={setCurrent} />
        {!current && (
          <DateField label="Leaving date (last working day)" value={end} onChange={setEnd} noFuture min={start || undefined}
            minMessage="Leaving date is before joining. Choose a later date." showRequired={tried} />
        )}
        {current && <p className="text-sm text-muted">Counts up to today, {formatDate(today, settings.dateFormat)}.</p>}
        <div className="flex justify-end gap-2 pt-4">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Save employment</Button>
        </div>
      </form>
    </Sheet>
  );
}

function Holidays() {
  const { holidays, save, remove, settings } = useStore();
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const [tried, setTried] = useState(false);
  const [version, setVersion] = useState(0);

  async function add(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!date) return;
    const existing = holidays.find((h) => h.date === date);
    if (await save('holidays', { id: existing?.id ?? newId(), date, name: name.trim() }, 'Holiday saved')) {
      setDate(''); setName(''); setTried(false); setVersion((v) => v + 1);
    }
  }

  return (
    <Card>
      <h2 className="font-semibold">Custom holidays</h2>
      <p className="mb-3 text-sm text-muted">Days listed here can be left out of working days.</p>
      <form onSubmit={add} noValidate>
        <DateField key={version} label="Holiday date" value={date} onChange={setDate} showRequired={tried} />
        <label className="field-label" htmlFor="holiday-name">Holiday name (optional)</label>
        <input id="holiday-name" className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" icon={Plus} className="mt-3">Add holiday</Button>
      </form>
      {holidays.length > 0 ? (
        <ul className="mt-3 max-h-64 divide-y divide-line overflow-y-auto">
          {[...holidays].sort((a, b) => a.date.localeCompare(b.date)).map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-2 py-1" data-testid="holiday-row">
              <span className="min-w-0 text-sm"><span className="font-medium">{formatDate(parseISO(h.date)!, settings.dateFormat)}</span>{h.name && ` · ${h.name}`}</span>
              <IconButton icon={Trash2} label={`Delete holiday ${h.name || h.date}`} onClick={() => void remove('holidays', h.id, 'Holiday removed')} />
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 flex items-center gap-2 text-sm text-muted"><CalendarOff size={16} aria-hidden /> No holidays added</p>}
    </Card>
  );
}

export function Work() {
  const { jobs, holidays, settings, setSettings, today, remove } = useStore();
  const [editing, setEditing] = useState<Job | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Job | null>(null);
  const opts: WorkOptions = {
    excludeWeekends: settings.excludeWeekends, weekendDays: settings.weekendDays,
    excludeHolidays: settings.excludeHolidays, holidays,
  };
  const total = summariseWork(jobs, today, opts);
  const sorted = [...jobs].sort((a, b) => b.start.localeCompare(a.start));
  const toggleDay = (d: number) => setSettings({
    weekendDays: settings.weekendDays.includes(d) ? settings.weekendDays.filter((x) => x !== d)
      : settings.weekendDays.length < 6 ? [...settings.weekendDays, d] : settings.weekendDays,
  });

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
      <div className="space-y-4">
        <section className="hero" aria-live="polite">
          <p className="text-sm opacity-85">Total combined experience</p>
          <p className="mt-1 text-2xl leading-tight font-semibold" data-testid="total-exp">{formatYMD(total.experience)}</p>
          <p className="mt-1 text-sm opacity-85">
            {total.overlapDays > 0 ? `${plural(total.overlapDays, 'overlapping day')} counted only once` : 'No overlapping periods'}
          </p>
        </section>
        <dl className="grid grid-cols-2 gap-3">
          <Stat label="Working days" value={formatNumber(total.workingDays)} />
          <Stat label="Calendar days" value={formatNumber(total.calendarDays)} />
        </dl>

        <Card className="!py-1">
          <div className="flex items-center justify-between gap-2 py-3">
            <h2 className="font-semibold">Employment records</h2>
            {jobs.length > 0 && <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Add job</Button>}
          </div>
          {jobs.length === 0 ? (
            <EmptyState icon={BriefcaseBusiness} title="No employment records" text="Add each job with its joining and leaving dates to total your experience.">
              <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Add first job</Button>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {sorted.map((job) => {
                const iv = jobInterval(job, today);
                return (
                  <li key={job.id} className="py-3" data-testid="job-row">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold break-words">{job.company}</h3>
                        {job.role && <p className="text-sm break-words">{job.role}</p>}
                        <p className="text-sm text-muted">
                          {formatDate(parseISO(job.start)!, settings.dateFormat)} – {job.end ? formatDate(parseISO(job.end)!, settings.dateFormat) : 'Present'}
                        </p>
                      </div>
                      <div className="flex shrink-0">
                        <IconButton icon={Pencil} label={`Edit ${job.company}`} onClick={() => setEditing(job)} />
                        <IconButton icon={Trash2} label={`Delete ${job.company}`} onClick={() => setDeleting(job)} />
                      </div>
                    </div>
                    {iv && (
                      <p className="mt-1 text-sm">
                        <span className="font-medium text-accent">{formatYMD(intervalLength(iv))}</span>
                        <span className="text-muted"> · {plural(workingDays([iv], opts), 'working day')} of {formatNumber(calendarDays(iv))}</span>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="space-y-4">
        <Card className="space-y-3">
          <h2 className="font-semibold">Working day rules</h2>
          <Switch label="Exclude weekends" checked={settings.excludeWeekends} onChange={(v) => setSettings({ excludeWeekends: v })} />
          <fieldset disabled={!settings.excludeWeekends} className="disabled:opacity-50">
            <legend className="field-label">Weekend days</legend>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7 lg:grid-cols-4">
              {WEEKDAYS.map((day, i) => (
                <label key={day} className={cx('chip', settings.weekendDays.includes(i) && 'active')}>
                  <input type="checkbox" className="sr-only" checked={settings.weekendDays.includes(i)} onChange={() => toggleDay(i)} aria-label={day} />
                  {day.slice(0, 3)}
                </label>
              ))}
            </div>
          </fieldset>
          <Switch label="Exclude custom holidays" checked={settings.excludeHolidays} onChange={(v) => setSettings({ excludeHolidays: v })} />
        </Card>
        <Holidays />
        <p className="text-sm text-muted">
          Both the joining and leaving dates count. Across separate periods, every 30 spare days count as one month.
        </p>
      </div>

      {editing && <JobForm job={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog title={`Delete ${deleting.company}?`} body="This removes the employment record from this device. It cannot be undone."
          confirm="Delete record" onClose={() => setDeleting(null)} onConfirm={() => void remove('jobs', deleting.id, `Deleted ${deleting.company}`)} />
      )}
    </div>
  );
}
