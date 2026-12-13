import { daysInMonth, isValidDate, toISO, type CivilDate, type YMD } from './date';

export const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD MMM YYYY'] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const p2 = (n: number) => String(n).padStart(2, '0');

export function formatDate(date: CivilDate, format: DateFormat): string {
  const { y, m, d } = date;
  switch (format) {
    case 'DD/MM/YYYY': return `${p2(d)}/${p2(m)}/${y}`;
    case 'MM/DD/YYYY': return `${p2(m)}/${p2(d)}/${y}`;
    case 'YYYY-MM-DD': return toISO(date);
    case 'DD MMM YYYY': return `${p2(d)} ${MONTHS[m - 1]} ${y}`;
  }
}

/** Parses typed text in the chosen format. Separators may be / - . or space. */
export function parseTyped(text: string, format: DateFormat): CivilDate | null {
  const parts = text.trim().split(/[\s/.,-]+/).filter(Boolean);
  if (parts.length !== 3) return null;
  const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : NaN);
  let y: number, m: number, d: number;
  if (format === 'YYYY-MM-DD') [y, m, d] = [num(parts[0]), num(parts[1]), num(parts[2])];
  else {
    const [a, b, c] = parts;
    y = num(c);
    if (format === 'MM/DD/YYYY') [m, d] = [num(a), num(b)];
    else {
      d = num(a);
      m = num(b);
      if (format === 'DD MMM YYYY' && Number.isNaN(m)) m = MONTHS.findIndex((x) => b.toLowerCase().startsWith(x.toLowerCase())) + 1;
    }
  }
  if (parts[format === 'YYYY-MM-DD' ? 0 : 2].length !== 4) return null;
  return isValidDate(y, m, d) && d <= daysInMonth(y, m) ? { y, m, d } : null;
}

/** Inserts separators while digits are typed, so numeric keypads work. */
export function maskTyped(next: string, previous: string, format: DateFormat): string {
  if (next.length < previous.length || !/^[\d/-]*$/.test(next)) return next;
  const digits = next.replace(/\D/g, '');
  const sizes = format === 'YYYY-MM-DD' ? [4, 2, 2] : format === 'DD MMM YYYY' ? null : [2, 2, 4];
  // Respect separators the user typed themselves (e.g. 5/3/1999).
  if (!sizes || next.replace(/\d/g, '').length > (previous.replace(/\d/g, '').length)) return next;
  const groups = next.split(/[/-]/);
  if (groups.slice(0, -1).some((g, i) => g.length !== sizes[i])) return next;
  const sep = format === 'YYYY-MM-DD' ? '-' : '/';
  const out: string[] = [];
  let at = 0;
  for (const size of sizes) {
    if (at >= digits.length) break;
    out.push(digits.slice(at, at + size));
    at += size;
  }
  return out.join(sep);
}

export const formatNumber = (n: number) => n.toLocaleString('en-US');
export const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? '' : 's'}`;
export const formatYMD = ({ years, months, days }: YMD) =>
  `${plural(years, 'year')}, ${plural(months, 'month')}, ${plural(days, 'day')}`;
