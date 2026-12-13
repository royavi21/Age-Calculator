import { ArrowLeftRight, GitCompareArrows } from 'lucide-react';
import { useState } from 'react';
import { ageOn, compareAges } from '../lib/age';
import { parseISO } from '../lib/date';
import { formatDate, formatNumber, formatYMD, plural } from '../lib/format';
import { useStore } from '../state/store';
import { Avatar } from '../components/Avatar';
import { PersonPicker } from '../components/PersonPicker';
import { Button, Card, EmptyState, PageHeader, cx } from '../components/ui';

export function Compare() {
  const { drafts, setDrafts, people, settings, today } = useStore();
  const [a, setA] = useState(drafts.compareA ?? '');
  const [b, setB] = useState(drafts.compareB ?? '');
  const first = parseISO(a);
  const second = parseISO(b);

  const setFirst = (v: string) => { setA(v); if (v) setDrafts({ compareA: v }); };
  const setSecond = (v: string) => { setB(v); if (v) setDrafts({ compareB: v }); };
  const who = (iso: string, fallback: string) => people.find((p) => p.dob === iso)?.name ?? fallback;

  let result = null;
  if (first && second) {
    const r = compareAges(first, second);
    const names = [who(a, 'Person 1'), a === b ? 'Person 2' : who(b, 'Person 2')];
    const ages = [ageOn(first, today, settings.leapRule), ageOn(second, today, settings.leapRule)];
    const max = Math.max(ages[0].totalDays, ages[1].totalDays, 1);
    const older = r.order === 'first' ? 0 : 1;
    result = (
      <div className="space-y-4" aria-live="polite">
        <section className="hero text-center">
          {r.order === 'same' ? (
            <p className="text-2xl font-semibold" data-testid="verdict">Exactly the same age</p>
          ) : (
            <>
              <p className="text-2xl leading-tight font-semibold break-words" data-testid="verdict">{names[older]} is older</p>
              <p className="opacity-85">{names[1 - older]} is younger</p>
              <p className="mt-4 text-lg font-medium" data-testid="difference">{formatYMD(r.difference)}</p>
              <p className="text-sm opacity-85">{plural(r.totalDays, 'day')} apart</p>
            </>
          )}
        </section>
        <Card className="space-y-4">
          {[first, second].map((date, i) => (
            <div key={i}>
              <div className="flex items-center gap-3">
                <Avatar person={people.find((p) => p.dob === (i ? b : a) && p.name === names[i]) ?? { name: names[i], color: i ? 1 : 0 }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{names[i]}</p>
                  <p className="text-sm text-muted">{formatDate(date, settings.dateFormat)} · {formatYMD(ages[i])}</p>
                </div>
                {r.order !== 'same' && <span className="text-sm font-medium text-muted">{i === older ? 'Older' : 'Younger'}</span>}
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-sunken" aria-hidden>
                <div className={cx('h-full origin-left rounded-full', i === older || r.order === 'same' ? 'bg-accent' : 'bg-accent/50')} style={{ transform: `scaleX(${ages[i].totalDays / max})` }} />
              </div>
              <p className="mt-1 text-right text-sm text-muted tabular-nums">{formatNumber(ages[i].totalDays)} days lived</p>
            </div>
          ))}
        </Card>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Compare" subtitle="See who is older and by exactly how much" />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card className="space-y-4">
          <PersonPicker label="Person 1" value={a} onChange={setFirst} />
          <div className="flex justify-center border-t border-line pt-4">
            <Button icon={ArrowLeftRight} onClick={() => { setA(b); setB(a); setDrafts({ compareA: b || undefined, compareB: a || undefined }); }}>Swap people</Button>
          </div>
          <PersonPicker label="Person 2" value={b} onChange={setSecond} />
        </Card>
        {result ?? <Card><EmptyState icon={GitCompareArrows} title="Pick two birthdays" text="Choose saved people or type two dates of birth to compare them." /></Card>}
      </div>
    </>
  );
}
