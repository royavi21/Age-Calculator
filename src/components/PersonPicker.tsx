import { useId } from 'react';
import { useStore } from '../state/store';
import { DateField } from './DateField';

/** Choose a saved person or type any date of birth. */
export function PersonPicker({ label, value, onChange }: { label: string; value: string; onChange: (iso: string) => void }) {
  const { people } = useStore();
  const id = useId();
  const match = people.find((p) => p.dob === value);
  return (
    <div className="min-w-0 space-y-3">
      {people.length > 0 && (
        <div>
          <label className="field-label" htmlFor={id}>{label}: saved person</label>
          <select id={id} className="input" value={match?.id ?? ''} onChange={(e) => onChange(people.find((p) => p.id === e.target.value)?.dob ?? '')}>
            <option value="">Enter a date manually</option>
            {[...people].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      )}
      <DateField label={`${label}: date of birth`} value={value} onChange={onChange} noFuture />
    </div>
  );
}
