import { AVATAR_COLORS, type Person } from '../lib/types';

export const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  const first = (w: string) => Array.from(w)[0] ?? '';
  return (first(words[0] ?? '') + (words.length > 1 ? first(words[words.length - 1]) : '')).toUpperCase() || '?';
};

export function Avatar({ person, size = 44 }: { person: Pick<Person, 'name' | 'color' | 'photo'>; size?: number }) {
  return person.photo ? (
    <img src={person.photo} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: AVATAR_COLORS[person.color % AVATAR_COLORS.length], fontSize: size * 0.36 }}>
      {initials(person.name)}
    </span>
  );
}
