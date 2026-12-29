import type { Calendar } from '../../../contract/time/calendar.ts';
import type { ExactDate } from '../../../contract/time/dates.ts';
import { lastReached } from '../../../contract/time/notches.ts';
import type { Territory } from './records.ts';
import changes from './years.json' with { type: 'json' };

export const firstYear = -3399;
export const lastYear = 2024;

export function yearOf(calendar: Calendar, date: ExactDate) {
  return Number.parseInt(calendar.inWords(date), 10);
}

export function yearName(year: number) {
  if (year <= 0) return `${1 - year} BC`;
  return year < 1000 ? `AD ${year}` : String(year);
}

export function yearFrom(text: string) {
  const match = /^\s*(AD|CE)?\s*(\d{1,4})\s*(BCE?|CE|AD)?\s*$/i.exec(text);
  if (!match?.[2] || Number(match[2]) === 0 || (match[1] && match[3])) return;
  const year = match[3]?.toUpperCase().startsWith('B') ? 1 - Number(match[2]) : Number(match[2]);
  return year >= firstYear && year <= lastYear ? year : undefined;
}

// The date gives the map year. Use a fixed season and local daylight to compare maps.
export function mapDate(calendar: Calendar, year: number, longitude: number) {
  const words = `${year < 0 ? '-' : ''}${String(Math.abs(year)).padStart(4, '0')}-09-22`;
  const result = calendar.read(words);
  if (!result.value) throw new Error(result.fault);
  return {
    day: result.value.from.day,
    nanoseconds: Math.min(23, Math.max(0, Math.round(12 - longitude / 15))) * 3_600_000_000_000,
  };
}

export function adjacent(year: number) {
  return {
    previous: changes[lastReached(changes, (change) => change < year)],
    next:
      changes[lastReached(changes, (change) => change <= year) + 1] ??
      (year < lastYear ? lastYear : undefined),
  };
}

// Centre on the largest component, so distant islands cannot pull a visit out to sea.
// Unwrap each ring relative to its first corner to keep Pacific territories together.
export function frame(territory: Territory) {
  let largest = -1;
  let best = { lon: 0, lat: 0, width: 12_000_000 };
  for (const ring of territory.rings) {
    const first = ring[0];
    if (!first) continue;
    let left = Infinity,
      right = -Infinity,
      top = -Infinity,
      bottom = Infinity;
    for (const [longitude, latitude] of ring) {
      const lon = longitude - 360 * Math.round((longitude - first[0]) / 360);
      left = Math.min(left, lon);
      right = Math.max(right, lon);
      top = Math.max(top, latitude);
      bottom = Math.min(bottom, latitude);
    }
    const lat = (top + bottom) / 2;
    const x = (right - left) * Math.cos((lat * Math.PI) / 180),
      y = top - bottom;
    const area = x * y;
    if (area > largest) {
      largest = area;
      best = {
        lon: (((left + right) / 2 + 540) % 360) - 180,
        lat,
        width: Math.max(800_000, Math.min(13_000_000, Math.max(x, y) * 193_000)),
      };
    }
  }
  return best;
}

export const highlights: readonly [id: string, year: number][] = [
  ['sumerian-city-states', -3399],
  ['early-dynastic-period-of-egypt', -2999],
  ['indus-valley-civilization', -2499],
  ['han-dynasty', 0],
  ['roman-empire', 117],
  ['abbasid-caliphate', 800],
  ['mongol-empire', 1250],
  ['mali-empire', 1350],
  ['inca-empire', 1500],
  ['ottoman-empire', 1683],
  ['united-states-of-america', 1800],
  ['union-of-soviet-socialist-republics', 1989],
];
