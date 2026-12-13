import { CalendarPlus, Copy, Minus, Plus, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { adjustDate, compareDates, daysBetween, diffYMD, parseISO, toISO, weekdayName, type Adjustment } from '../lib/date';
import { formatDate, formatYMD, plural } from '../lib/format';
import { copyText } from '../lib/share';
import { useStore } from '../state/store';
import { DateField } from '../components/DateField';
import { Button, Card, EmptyState, Segmented } from '../components/ui';

const UNITS = ['years', 'months', 'weeks', 'days'] as const;
const zero: Adjustment = { years: 0, months: 0, weeks: 0, days: 0 };

export function DateMath() {
  const { drafts, setDrafts, settings, today, notify } = useStore();
  const [start, setStart] = useState(drafts.adjustStart ?? toISO(today));
  const [version, setVersion] = useState(0);
  const adj = drafts.adjust ?? zero;
  const sign = drafts.adjustSign ?? 1;
  const from = parseISO(start);
  const result = from ? adjustDate(from, adj, sign) : null;
  const unchanged = UNITS.every((u) => adj[u] === 0);

  const setUnit = (unit: keyof Adjustment, n: number) =>
    setDrafts({ adjust: { ...adj, [unit]: Math.min(Math.max(Math.trunc(n) || 0, 0), 100_000) } });

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <Card>
        <DateField key={version} label="Starting date" value={start} onChange={(v) => { setStart(v); if (v) setDrafts({ adjustStart: v }); }} />
        <div className="my-3">
          <Segmented label="Operation" value={sign} onChange={(v) => setDrafts({ adjustSign: v })} options={[
            { value: 1, label: 'Add', icon: Plus }, { value: -1, label: 'Subtract', icon: Minus },
          ]} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {UNITS.map((u) => (
            <div key={u}>
              <label className="field-label capitalize" htmlFor={`adj-${u}`}>{u}</label>
              <input id={`adj-${u}`} className="input tabular-nums" inputMode="numeric" pattern="[0-9]*" value={adj[u] || ''} placeholder="0"
                onChange={(e) => setUnit(u, Number(e.target.value.replace(/\D/g, '')))} />
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <Button icon={RotateCcw} onClick={() => {
            setStart(toISO(today));
            setVersion((v) => v + 1);
            setDrafts({ adjust: zero, adjustSign: 1, adjustStart: undefined });
          }}>Reset calculator</Button>
        </div>
      </Card>

      {from && result ? (
        <div className="space-y-4" aria-live="polite">
          <section className="hero">
            <p className="text-sm opacity-85">Resulting date</p>
            <p className="mt-1 text-3xl leading-tight font-semibold" data-testid="result-date">{formatDate(result, settings.dateFormat)}</p>
            <p className="opacity-85">{weekdayName(result)}</p>
          </section>
          <Card>
            <h2 className="text-sm text-muted">Difference from the starting date</h2>
            {unchanged ? <p className="mt-1">Enter an amount above to move the date.</p> : (
              <>
                <p className="mt-1 text-xl font-semibold" data-testid="result-diff">{formatYMD(diffYMD(from, result))}</p>
                <p className="text-sm text-muted">
                  {plural(Math.abs(daysBetween(from, result)), 'day')} {compareDates(result, from) > 0 ? 'later' : 'earlier'}, counted forward from the earlier date.
                </p>
              </>
            )}
            <p className="mt-3 border-t border-line pt-3 text-sm text-muted">
              Years and months apply first, then weeks and days. If a day does not exist (31 April), the month's last day is used.
            </p>
            <Button className="mt-3" icon={Copy} onClick={async () => (await copyText(formatDate(result, settings.dateFormat)))
              ? notify('Date copied') : notify('Copying is blocked here. Select the date and copy it.', 'error')}>Copy date</Button>
          </Card>
        </div>
      ) : (
        <Card>
          <EmptyState icon={CalendarPlus} title={from ? 'Result is out of range' : 'Choose a starting date'}
            text={from ? 'Use smaller amounts so the result stays between 1800 and 2400.' : 'The resulting date appears here as you type.'} />
        </Card>
      )}
    </div>
  );
}
