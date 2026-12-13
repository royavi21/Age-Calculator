import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, SearchX, Share2, Trash2, Users, X } from 'lucide-react';
import { ageOn, countdownLabel, nextBirthday } from '../lib/age';
import { parseISO } from '../lib/date';
import { formatDate, plural } from '../lib/format';
import type { Person } from '../lib/types';
import { useStore } from '../state/store';
import { Avatar } from '../components/Avatar';
import { PersonForm } from '../components/PersonForm';
import { ShareBirthday } from '../components/ShareBirthday';
import { Button, Card, ConfirmDialog, EmptyState, IconButton, PageHeader } from '../components/ui';

type Sort = 'upcoming' | 'name' | 'oldest' | 'youngest' | 'recent';
type Open = { type: 'add' } | { type: 'edit' | 'share' | 'delete'; person: Person } | null;

export function People() {
  const { people, settings, today, remove } = useStore();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('upcoming');
  const [open, setOpen] = useState<Open>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const list = people
      .filter((p) => {
        if (!q) return true;
        const d = parseISO(p.dob)!;
        return p.name.toLocaleLowerCase().includes(q) || formatDate(d, settings.dateFormat).toLocaleLowerCase().includes(q) || p.dob.includes(q);
      })
      .map((p) => {
        const dob = parseISO(p.dob)!;
        return { p, dob, age: ageOn(dob, today, settings.leapRule), next: nextBirthday(dob, today, settings.leapRule) };
      });
    const by: Record<Sort, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
      upcoming: (a, b) => a.next.daysRemaining - b.next.daysRemaining || a.p.name.localeCompare(b.p.name),
      name: (a, b) => a.p.name.localeCompare(b.p.name),
      oldest: (a, b) => a.p.dob.localeCompare(b.p.dob),
      youngest: (a, b) => b.p.dob.localeCompare(a.p.dob),
      recent: (a, b) => b.p.updatedAt - a.p.updatedAt,
    };
    return list.sort(by[sort]);
  }, [people, query, sort, settings, today]);

  return (
    <>
      <PageHeader title="My Data" subtitle={`${plural(people.length, 'saved birthday')}, stored only on this device`}
        action={<Button variant="primary" icon={Plus} onClick={() => setOpen({ type: 'add' })}>Add birthday</Button>} />

      {people.length > 0 && (
        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_14rem]">
          <div>
            <label className="field-label" htmlFor="search">Search birthdays</label>
            <div className="relative">
              <Search size={18} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
              <input id="search" type="text" role="searchbox" className="input pr-13 pl-11" placeholder="Name or date" value={query} onChange={(e) => setQuery(e.target.value)} />
              {query && <IconButton icon={X} label="Clear search" className="!absolute top-0.5 right-1" onClick={() => setQuery('')} />}
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="sort">Sort by</label>
            <select id="sort" className="input" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="upcoming">Next birthday</option>
              <option value="name">Name A–Z</option>
              <option value="oldest">Oldest first</option>
              <option value="youngest">Youngest first</option>
              <option value="recent">Recently edited</option>
            </select>
          </div>
        </div>
      )}

      <Card className="!py-1">
        {people.length === 0 ? (
          <EmptyState icon={Users} title="No saved birthdays yet" text="Add family and friends to see their ages and birthday countdowns.">
            <Button variant="primary" icon={Plus} onClick={() => setOpen({ type: 'add' })}>Add first birthday</Button>
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState icon={SearchX} title="No matches" text={`Nothing matches “${query}”.`}>
            <Button onClick={() => setQuery('')}>Clear search</Button>
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map(({ p, dob, age, next }) => (
              <li key={p.id} className="flex flex-col gap-2 py-4 md:flex-row md:items-center md:gap-4" data-testid="person-row">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar person={p} size={48} />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold">{p.name}</h2>
                    <p className="text-sm text-muted">{formatDate(dob, settings.dateFormat)}</p>
                    <p className="text-sm">{age.years}y {age.months}m {age.days}d old</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold text-accent">{countdownLabel(next)}</p>
                    <p className="text-sm text-muted">turns {next.turning}</p>
                  </div>
                </div>
                <div className="flex justify-end gap-1">
                  <IconButton icon={Share2} label={`Share ${p.name}`} onClick={() => setOpen({ type: 'share', person: p })} />
                  <IconButton icon={Pencil} label={`Edit ${p.name}`} onClick={() => setOpen({ type: 'edit', person: p })} />
                  <IconButton icon={Trash2} label={`Delete ${p.name}`} onClick={() => setOpen({ type: 'delete', person: p })} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {open?.type === 'add' && <PersonForm onClose={() => setOpen(null)} />}
      {open?.type === 'edit' && <PersonForm person={open.person} onClose={() => setOpen(null)} />}
      {open?.type === 'share' && <ShareBirthday name={open.person.name} dob={open.person.dob} onClose={() => setOpen(null)} />}
      {open?.type === 'delete' && (
        <ConfirmDialog title={`Delete ${open.person.name}'s birthday?`} body="This removes the record from this device. It cannot be undone."
          confirm="Delete birthday" onClose={() => setOpen(null)} onConfirm={() => void remove('people', open.person.id, `Deleted ${open.person.name}`)} />
      )}
    </>
  );
}
