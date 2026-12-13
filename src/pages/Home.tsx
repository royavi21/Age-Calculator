import { useEffect, useState } from 'react';
import { BookmarkPlus, Cake, CalendarHeart, ChevronRight, RotateCcw, Share2 } from 'lucide-react';
import { ageOn, countdownLabel, elapsedSince, nextBirthday } from '../lib/age';
import { addMonths, compareDates, daysBetween, parseISO, weekdayName } from '../lib/date';
import { formatDate, formatNumber } from '../lib/format';
import { zodiacSign } from '../lib/zodiac';
import { useStore } from '../state/store';
import { Avatar } from '../components/Avatar';
import { DateField } from '../components/DateField';
import { PersonForm } from '../components/PersonForm';
import { ShareBirthday } from '../components/ShareBirthday';
import { Button, Card, EmptyState, PageHeader, Stat } from '../components/ui';
import { InstallBanner } from '../components/Install';

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function LiveClock({ dob, time }: { dob: string; time?: string }) {
  const now = useNow();
  const e = elapsedSince(parseISO(dob)!, now, time);
  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-3">
        <Stat label="Total hours" value={formatNumber(e.hours)} />
        <Stat label="Total minutes" value={formatNumber(e.minutes)} />
        <Stat label="Total seconds" value={formatNumber(e.seconds)} />
      </dl>
      <p className="text-sm text-muted">{time ? 'Counted from your time of birth.' : 'Counted from midnight. Add a time of birth for a closer figure.'}</p>
    </>
  );
}

export function Home() {
  const { drafts, setDrafts, settings, today, people } = useStore();
  const [dob, setDob] = useState(drafts.myDob ?? '');
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const time = drafts.myTime ?? '';
  const parsed = parseISO(dob);
  const date = parsed && compareDates(parsed, today) <= 0 ? parsed : null;

  const update = (iso: string) => {
    setDob(iso);
    if (iso) setDrafts({ myDob: iso });
  };

  const upcoming = people
    .map((p) => ({ p, next: nextBirthday(parseISO(p.dob)!, today, settings.leapRule) }))
    .sort((a, b) => a.next.daysRemaining - b.next.daysRemaining)
    .slice(0, 3);

  let result = null;
  if (date) {
    const age = ageOn(date, today, settings.leapRule);
    const next = nextBirthday(date, today, settings.leapRule);
    const previous = next.turning > 0 ? (next.isToday ? next.date : addMonths(date, (next.turning - 1) * 12, settings.leapRule)) : date;
    const progress = next.isToday ? 1 : daysBetween(previous, today) / Math.max(daysBetween(previous, next.date), 1);
    const sign = zodiacSign(date);
    result = (
      <div className="space-y-4" aria-live="polite">
        <section className="hero" aria-label="Your age">
          <p className="text-sm opacity-85">{next.isToday ? '🎉 Happy birthday! You are' : 'You are'}</p>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            {([['years', age.years], ['months', age.months], ['days', age.days]] as const).map(([unit, n]) => (
              <div key={unit} className="rounded-2xl bg-white/12 px-1 py-4">
                <div className="text-4xl leading-tight font-semibold tabular-nums sm:text-5xl" data-testid={`age-${unit}`}>{n}</div>
                <div className="text-sm opacity-85">{n === 1 ? unit.slice(0, -1) : unit}</div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm opacity-85">Born {weekdayName(date)}, {formatDate(date, settings.dateFormat)}</p>
        </section>

        <div className="flex flex-wrap gap-2">
          <Button icon={BookmarkPlus} onClick={() => setSaving(true)}>Save to My Data</Button>
          <Button icon={Share2} onClick={() => setSharing(true)}>Share birthday</Button>
          <Button variant="ghost" icon={RotateCcw} onClick={() => { setDob(''); setDrafts({ myDob: undefined, myTime: undefined }); }}>Clear date</Button>
        </div>

        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm text-muted">Next birthday</h2>
              <p className="mt-1 text-xl font-semibold" data-testid="next-date">{formatDate(next.date, settings.dateFormat)}</p>
              <p className="text-sm text-muted">{next.weekday}, turning {next.turning}</p>
            </div>
            <div className="text-right">
              <p className="text-3xl leading-tight font-semibold text-accent tabular-nums" data-testid="days-left">{next.daysRemaining}</p>
              <p className="text-sm text-muted">{next.daysRemaining === 1 ? 'day left' : 'days left'}</p>
            </div>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label="Progress to next birthday" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${progress})` }} />
          </div>
        </Card>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Total months" value={formatNumber(age.totalMonths)} />
          <Stat label="Total weeks" value={formatNumber(age.totalWeeks)} />
          <Stat label="Total days" value={formatNumber(age.totalDays)} />
          <Stat label="Born on a" value={weekdayName(date)} />
          <Stat label="Zodiac sign" value={`${sign.symbol} ${sign.name}`} />
          <Stat label="Days since last birthday" value={formatNumber(next.isToday ? 0 : daysBetween(previous, today))} />
        </dl>
        <LiveClock dob={dob} time={time} />
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Age Calculator" subtitle={`Today is ${weekdayName(today)}, ${formatDate(today, settings.dateFormat)}`} />
      <InstallBanner />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:items-start">
          <Card>
            <DateField label="Date of birth" value={dob} onChange={update} noFuture />
            <label className="field-label mt-1" htmlFor="birth-time">Time of birth (optional)</label>
            <input id="birth-time" type="time" className="input" value={time} onChange={(e) => setDrafts({ myTime: e.target.value || undefined })} />
          </Card>
        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {result ?? (
          <Card className="grid place-items-center lg:min-h-80">
            <EmptyState icon={Cake} title="Your age, to the second" text="Enter a date of birth to see years, months, days, your next birthday and more." />
          </Card>
        )}
        </div>
          <Card className="lg:col-start-1 lg:row-start-2">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="font-semibold">Upcoming birthdays</h2>
              {people.length > 0 && <a className="link" href="#/people">View all</a>}
            </div>
            {upcoming.length === 0 ? (
              <EmptyState icon={CalendarHeart} title="No saved birthdays yet" text="Save the people you care about and their countdowns appear here.">
                <a className="btn btn-secondary" href="#/people">Add a birthday</a>
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {upcoming.map(({ p, next }) => (
                  <li key={p.id}>
                    <a href="#/people" className="flex min-h-15 items-center gap-3 py-2">
                      <Avatar person={p} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{p.name}</span>
                        <span className="block text-sm text-muted">Turns {next.turning} · {formatDate(next.date, settings.dateFormat)}</span>
                      </span>
                      <span className="text-sm font-medium text-accent">{countdownLabel(next)}</span>
                      <ChevronRight size={18} className="text-muted" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>
      </div>
      {saving && <PersonForm initialDob={dob} initialTime={time} onClose={() => setSaving(false)} />}
      {sharing && date && <ShareBirthday dob={dob} onClose={() => setSharing(false)} />}
    </>
  );
}
