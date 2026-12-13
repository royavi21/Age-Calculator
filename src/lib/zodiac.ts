import type { CivilDate } from './date';

// [last month, last day, name, symbol] in calendar order.
const SIGNS: [number, number, string, string][] = [
  [1, 19, 'Capricorn', '♑'], [2, 18, 'Aquarius', '♒'], [3, 20, 'Pisces', '♓'], [4, 19, 'Aries', '♈'],
  [5, 20, 'Taurus', '♉'], [6, 20, 'Gemini', '♊'], [7, 22, 'Cancer', '♋'], [8, 22, 'Leo', '♌'],
  [9, 22, 'Virgo', '♍'], [10, 22, 'Libra', '♎'], [11, 21, 'Scorpio', '♏'], [12, 21, 'Sagittarius', '♐'],
  [12, 31, 'Capricorn', '♑'],
];

/** Western (tropical) sun sign using the conventional fixed dates. */
export function zodiacSign({ m, d }: CivilDate) {
  const [, , name, symbol] = SIGNS.find(([em, ed]) => m < em || (m === em && d <= ed))!;
  return { name, symbol: symbol + '︎' };
}
