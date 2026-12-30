import type { Pair } from '../../../contract/places.ts';
import type { Calendar } from '../../../contract/time/calendar.ts';
import type { ExactDate } from '../../../contract/time/dates.ts';

export const kinds = [
  'glacier-front',
  'flood-extent',
  'burn-scar',
  'aerosol-plume',
  'ash-deposit',
  'cyclone-track',
  'ground-displacement',
  'ice-calving',
  'impact-crater',
  'lake-level',
  'lava-field',
  'plate-motion',
  'river-channel',
  'shoreline-change',
  'slope-failure',
  'tsunami',
  'volcanic-collapse',
] as const;
export type Kind = (typeof kinds)[number];
export type When = string | number;
export type Frame = readonly [When, number, number, number, number, number, number];
export interface Stop {
  id: string;
  name: string;
  location: string;
  ground: Pair;
  width: number;
  start: When;
  end: When;
  focus: When;
  kind: Kind | 'district';
  period: string;
  /** Angular radius for a moving phenomenon, including all supplied centres. */
  reach?: number;
  site?: { at: Pair; link: string };
}
export interface District extends Stop {
  kind: 'district';
  across: number;
  buildings: number;
  streets: number;
}
export interface Episode extends Omit<Stop, 'kind' | 'focus'> {
  focus?: When;
  kind: Kind;
  cover?: 'sediment';
  motion?: 'converging';
  doubt: number;
  rank: number;
  basis: 'observations' | 'illustration';
  note: string;
  path?: readonly Pair[];
  outline?: readonly Pair[];
  frames: readonly Frame[];
  sources: readonly { title: string; link: string; credit: string; licence: string }[];
}
export const day = 86_400_000_000_000;
export const days = (at: ExactDate) => at.day + at.nanoseconds / day;
export function exact(t: number) {
  const whole = Math.floor(t);
  const n = Math.round((t - whole) * day);
  return n === day ? { day: whole + 1, nanoseconds: 0 } : { day: whole, nanoseconds: n };
}
export function time(calendar: Calendar, when: When, lon?: number) {
  const parsed = calendar.read(String(when));
  if (!parsed.value) throw Error(`Invalid atlas date ${when}`);
  const date = parsed.value.from;
  if (lon === undefined || String(when).includes(':')) return days(date);
  return date.day + (12 - lon / 15) / 24;
}
export interface Knot {
  at: number;
  centre: Pair;
  length: number;
  breadth: number;
  bearing: number;
  strength: number;
}
export function series(e: Episode, calendar: Calendar) {
  return e.frames.map(
    ([when, lon, lat, length, breadth, bearing, strength]): Knot => ({
      at: time(calendar, when),
      centre: [lon, lat],
      length,
      breadth,
      bearing,
      strength,
    }),
  );
}
export const signed = (d: number) => ((d + 540) % 360) - 180;
/** Absolute-date evaluation. Do not walk through intermediate frames on a seek. */
export function sample(knots: readonly Knot[], now: number): Knot | undefined {
  const first = knots[0],
    last = knots.at(-1);
  if (!first || !last || now < first.at || now > last.at) return;
  let low = 0,
    high = knots.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if ((knots[mid] as Knot).at > now) high = mid;
    else low = mid;
  }
  const a = knots[low] as Knot,
    b = knots[high] as Knot;
  if (now === a.at) return a;
  if (now === b.at) return b;
  const u = (now - a.at) / (b.at - a.at);
  const mix = (x: number, y: number) => x + (y - x) * u;
  return {
    at: now,
    centre: [signed(a.centre[0] + signed(b.centre[0] - a.centre[0]) * u), mix(a.centre[1], b.centre[1])],
    length: mix(a.length, b.length),
    breadth: mix(a.breadth, b.breadth),
    bearing: a.bearing + signed(b.bearing - a.bearing) * u,
    strength: mix(a.strength, b.strength),
  };
}

export type Bounds = { from: number; to: number };
type Branch<T> = { cut: number; crossing: T[]; left?: Branch<T> | undefined; right?: Branch<T> | undefined };
/** Stab the interval tree once per date. Spatial culling happens before loading a single track. */
export function intervals<T extends Bounds>(rows: readonly T[]) {
  function build(rows: readonly T[]): Branch<T> | undefined {
    if (!rows.length) return;
    const cut = (rows[rows.length >> 1] as T).from;
    const crossing: T[] = [],
      left: T[] = [],
      right: T[] = [];
    for (const r of rows) (r.to < cut ? left : r.from > cut ? right : crossing).push(r);
    return { cut, crossing, left: build(left), right: build(right) };
  }
  const root = build(rows.toSorted((a, b) => a.from - b.from));
  return (date: number) => {
    const hits: T[] = [];
    let b = root;
    while (b) {
      for (const r of b.crossing) if (date >= r.from && date <= r.to) hits.push(r);
      b = date < b.cut ? b.left : b.right;
    }
    return hits;
  };
}
