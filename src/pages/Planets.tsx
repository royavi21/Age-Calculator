import { Orbit } from 'lucide-react';
import { useState } from 'react';
import { compareDates, parseISO } from '../lib/date';
import { formatDate, formatNumber } from '../lib/format';
import { PLANETS, planetaryAge, type Planet } from '../lib/planets';
import { useStore } from '../state/store';
import { PersonPicker } from '../components/PersonPicker';
import { Card, EmptyState, PageHeader } from '../components/ui';

function PlanetArt({ planet }: { planet: Planet }) {
  const [light, dark] = planet.colors;
  const id = `g-${planet.name}`;
  return (
    <svg viewBox="0 0 64 64" className="size-16 shrink-0" aria-hidden>
      <defs>
        <radialGradient id={id} cx="35%" cy="32%" r="75%">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        <clipPath id={`${id}-clip`}><circle cx="32" cy="32" r="21" /></clipPath>
      </defs>
      <circle cx="32" cy="32" r="21" fill={`url(#${id})`} />
      <g clipPath={`url(#${id}-clip)`} opacity="0.35" fill="none" stroke={dark} strokeWidth="3">
        {planet.name === 'Jupiter' && <path d="M8 24q24 5 48 0M8 33q24 5 48 0M8 43q24 4 48 0" />}
        {planet.name === 'Earth' && <path d="M14 22q10-6 16 2t-6 10q-2 8 6 12M40 16q-4 8 8 10t4 12" strokeWidth="6" stroke="#b7e4a8" />}
        {(planet.name === 'Mercury' || planet.name === 'Mars') && <path d="M22 24h.1M38 38h.1M27 43h.1M40 23h.1" strokeWidth="7" strokeLinecap="round" />}
        {(planet.name === 'Venus' || planet.name === 'Neptune' || planet.name === 'Saturn') && <path d="M10 27q22 8 46-3M10 40q20 6 46-2" />}
      </g>
      {planet.ring && <ellipse cx="32" cy="32" rx="30" ry="8" fill="none" stroke={light} strokeWidth="2.5" transform={`rotate(${planet.name === 'Uranus' ? 72 : -18} 32 32)`} />}
    </svg>
  );
}

export function Planets() {
  const { drafts, setDrafts, settings, today } = useStore();
  const [dob, setDob] = useState(drafts.planetDob ?? drafts.myDob ?? '');
  const parsed = parseISO(dob);
  const date = parsed && compareDates(parsed, today) <= 0 ? parsed : null;

  return (
    <>
      <PageHeader title="Planetary Age" subtitle="How old you would be elsewhere in the solar system" />
      <Card className="mb-4 max-w-xl">
        <PersonPicker label="Person" value={dob} onChange={(v) => { setDob(v); if (v) setDrafts({ planetDob: v }); }} />
      </Card>
      {date ? (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" aria-live="polite">
          {PLANETS.map((planet) => {
            const r = planetaryAge(date, today, planet, settings.leapRule);
            return (
              <li key={planet.name} className="card relative overflow-hidden" data-testid={`planet-${planet.name}`}
                style={{ backgroundImage: `linear-gradient(160deg, color-mix(in srgb, ${planet.colors[1]} 14%, transparent), transparent 55%)` }}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold">{planet.name}</h2>
                  <PlanetArt planet={planet} />
                </div>
                <p className="text-3xl leading-tight font-semibold tabular-nums">{r.age.toFixed(2)}</p>
                <p className="text-sm text-muted">{planet.name} years old</p>
                <dl className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
                  <div className="flex justify-between gap-2"><dt className="text-muted">One year</dt><dd className="text-right">{formatNumber(planet.period)} Earth days</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-muted">Birthday no. {r.turning}</dt><dd className="text-right font-medium">{formatDate(r.nextDate, settings.dateFormat)}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-muted">Countdown</dt><dd className="text-right">{r.daysToNext === 0 ? 'Today' : `${formatNumber(r.daysToNext)} ${r.daysToNext === 1 ? 'day' : 'days'}`}</dd></div>
                </dl>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card><EmptyState icon={Orbit} title="Ready for launch" text="Choose a date of birth to see your age on all eight planets." /></Card>
      )}
      <Card className="mt-4">
        <h2 className="font-semibold">How is this calculated?</h2>
        <p className="mt-2 max-w-[70ch] text-muted">
          A year is one full trip around the Sun. Your age on a planet is the number of Earth days you have lived divided by that
          planet's orbital period (sidereal values from NASA's planetary fact sheet). Mercury circles the Sun in about 88 days, so you
          age quickly there; Neptune takes about 165 Earth years. The Earth card follows your calendar birthday so it matches the main
          calculator. Results are approximate.
        </p>
      </Card>
    </>
  );
}
