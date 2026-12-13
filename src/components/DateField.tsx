import { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { compareDates, parseISO, toISO, weekdayName } from '../lib/date';
import { formatDate, maskTyped, parseTyped } from '../lib/format';
import { useStore } from '../state/store';

interface Props {
  label: string;
  value: string; // ISO or ''
  onChange: (iso: string) => void;
  /** Reject dates after today (birthdays, joining dates). */
  noFuture?: boolean;
  min?: string;
  minMessage?: string;
  required?: boolean;
  /** Set after a submit attempt so an empty field explains itself. */
  showRequired?: boolean;
  optional?: boolean;
}

/** Text entry in the user's chosen format, plus the device's native date picker. */
export function DateField({ label, value, onChange, noFuture, min, minMessage, showRequired, optional }: Props) {
  const { settings, today } = useStore();
  const id = useId();
  const date = parseISO(value);
  const shown = date ? formatDate(date, settings.dateFormat) : '';
  const [text, setText] = useState(shown);
  const [error, setError] = useState('');

  // Only overwrite what is typed when the value changes from outside this
  // field (swap, reset, picker) or the date format changes.
  const emitted = useRef(value);
  const emit = (iso: string) => { emitted.current = iso; onChange(iso); };
  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    setText(shown);
    setError('');
  }, [value, shown]);
  const format = useRef(settings.dateFormat);
  useEffect(() => {
    if (format.current === settings.dateFormat) return;
    format.current = settings.dateFormat;
    setText(shown);
  }, [settings.dateFormat, shown]);

  const problem = (iso: string): string => {
    const d = parseISO(iso);
    if (!d) return `Enter a real date as ${settings.dateFormat}, year 1800–2400.`;
    if (noFuture && compareDates(d, today) > 0) return 'This date is in the future. Choose today or an earlier date.';
    if (min && iso < min) return minMessage ?? 'Choose a later date.';
    return '';
  };

  const commit = (raw: string) => {
    if (!raw.trim()) {
      emit('');
      setError(optional ? '' : 'Enter a date to continue.');
      return;
    }
    const parsed = parseTyped(raw, settings.dateFormat);
    const iso = parsed ? toISO(parsed) : '';
    const message = problem(iso);
    setError(message);
    emit(message ? '' : iso);
    if (!message) setText(formatDate(parsed!, settings.dateFormat));
  };

  const message = error || (showRequired && !value ? 'Enter a date to continue.' : '') || (date ? problem(value) : '');

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="relative">
        <input
          id={id} className="input pr-13" value={text} placeholder={settings.dateFormat} autoComplete="off"
          inputMode={settings.dateFormat === 'DD MMM YYYY' ? 'text' : 'numeric'}
          aria-invalid={message ? true : undefined} aria-describedby={`${id}-help`}
          onFocus={() => setError('')}
          onChange={(e) => {
            const next = maskTyped(e.target.value, text, settings.dateFormat);
            setText(next);
            setError('');
            const parsed = parseTyped(next, settings.dateFormat);
            const iso = parsed ? toISO(parsed) : '';
            emit(iso && !problem(iso) ? iso : '');
          }}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') commit(e.currentTarget.value); }}
        />
        <span className="picker">
          <CalendarDays size={20} aria-hidden />
          <input
            type="date" aria-label={`Pick ${label.toLowerCase()} from calendar`}
            value={value} min={min ?? '1800-01-01'} max={noFuture ? toISO(today) : '2400-12-31'}
            onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch { /* native tap still opens it */ } }}
            onChange={(e) => {
              const iso = e.target.value;
              if (!iso) return;
              const message = problem(iso);
              setError(message);
              const d = parseISO(iso);
              if (d) setText(formatDate(d, settings.dateFormat));
              emit(message ? '' : iso);
            }}
          />
        </span>
      </div>
      <p id={`${id}-help`} className={message ? 'field-error' : 'field-help'} role={message ? 'alert' : undefined}>
        {message || (date ? weekdayName(date) : `Format: ${settings.dateFormat}`)}
      </p>
    </div>
  );
}
