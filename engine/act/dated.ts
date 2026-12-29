import { sineAndCosine } from '../../contract/angles.ts';
import type { Checked } from '../../contract/checked.ts';
import { cross, directionOf, dot } from '../../contract/directions.ts';
import { holdsNothing } from '../../contract/footprints.ts';
import type { Feature, Geography, Stop } from '../../contract/geography.ts';
import { areOpposite, lengthOf, type Pair, pair } from '../../contract/places.ts';
import { compassAt, degreesOf, type Offset, offsetOf, pairOf } from '../../contract/plane.ts';
import {
  type Fields,
  type Given,
  inside,
  optional,
  type Reader,
  read,
  record,
  say,
} from '../../contract/reading.ts';
import type { Direction } from '../../contract/tiles.ts';
import type { Calendar } from '../../contract/time/calendar.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';

import { activeAt, type Change, indexIntervals } from './intervals.ts';

export interface Entry {
  readonly feature: Feature;
  readonly from: number;
  readonly until: number;
  /** Stop days of a track, or just the first day of a fixed feature. */
  readonly days: readonly number[];
}

export interface CompiledGeography {
  readonly module: Geography;
  readonly entries: readonly Entry[];
  readonly changes: readonly Change<Entry>[];
}

export interface Sample {
  readonly feature: Feature;
  /** The point, first corner, or present end of the trail. */
  readonly at: Pair;
  readonly points?: readonly Pair[];
}

export const geographyLimits = {
  id: 64,
  title: 120,
  group: 120,
  source: 1000,
  description: 4000,
  text: 4000,
  features: 500,
  coordinates: 5000,
} as const;

// A module can come directly from a file. Refuse null even on optional fields and never
// put an unchecked, possibly deeply nested, value into a message.
function object<T extends object>(fields: Fields<T>): Reader<T> {
  const take = record(fields);
  return (given) => {
    const data = given.value;
    if (typeof data !== 'object' || !data || Array.isArray(data)) say(given, 'Give an object.');
    for (const [key, value] of Object.entries(data)) {
      if (!Object.hasOwn(fields, key)) say(inside(given, key.slice(0, 80)), 'Remove this unknown field.');
      if (value == null) say(inside(given, key), 'Give a value or omit an optional field.');
    }
    return take(given);
  };
}

function many<T>(item: Reader<T>, least: number, most: number): Reader<readonly T[]> {
  return (given) => {
    const { value } = given;
    if (!Array.isArray(value) || value.length < least || value.length > most)
      say(given, `Give a list with between ${least} and ${most} entries.`);
    return Array.from(value, (value, i) => item({ ...inside(given, i), value }));
  };
}

function words(limit: number): Reader<string> {
  return (given) => {
    const { value } = given;
    if (typeof value !== 'string' || value.length > limit || !value.trim())
      say(given, `Give some text up to ${limit} characters long.`);
    return value;
  };
}

const id: Reader<string> = (given) => {
  const { value } = given;
  if (
    typeof value !== 'string' ||
    value.length > geographyLimits.id ||
    !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(value)
  )
    say(
      given,
      `Start with a lower-case letter. Use up to ${geographyLimits.id} lower-case letters, digits and single hyphens between words.`,
    );
  return value;
};

const date: Reader<string> = (given) => {
  const { value } = given;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    say(given, 'Give a day as YYYY-MM-DD.');
  return value;
};

const position: Reader<Pair> = (given) => {
  const { value } = given;
  if (!Array.isArray(value) || value.length !== 2 || !Number.isFinite(value[0]) || !Number.isFinite(value[1]))
    say(given, 'Give two numbers [longitude, latitude] in degrees.');
  return pair(given);
};

const title = words(geographyLimits.title);
const account = {
  id,
  title,
  text: words(geographyLimits.text),
  source: optional(words(geographyLimits.source)),
  group: optional(words(geographyLimits.group)),
  until: optional(date),
};
const stop = object<Stop>({ date, at: position });
type OfKind<K extends Feature['kind']> = Extract<Feature, { kind: K }>;
const kinds = {
  point: object<OfKind<'point'>>({ ...account, kind: () => 'point', from: date, at: position }),
  line: object<OfKind<'line'>>({
    ...account,
    kind: () => 'line',
    from: date,
    points: many(position, 2, geographyLimits.coordinates),
  }),
  area: object<OfKind<'area'>>({
    ...account,
    kind: () => 'area',
    from: date,
    points: many(position, 3, geographyLimits.coordinates),
  }),
  track: object<OfKind<'track'>>({
    ...account,
    kind: () => 'track',
    stops: many(stop, 2, geographyLimits.coordinates),
  }),
};
const feature: Reader<Feature> = (given) => {
  const kind = (given.value as { kind?: unknown } | null)?.kind;
  if (kind !== 'point' && kind !== 'line' && kind !== 'area' && kind !== 'track')
    say(inside(given, 'kind'), 'Give one of point, line, area or track.');
  return kinds[kind](given);
};

const geography = object<Geography>({
  version: (given) => (given.value === 1 ? 1 : say(given, 'Give version 1.')),
  id,
  title,
  description: words(geographyLimits.description),
  features(given) {
    let count = 0;
    const seen = new Set<string>();
    return many(
      (here) => {
        const item = feature(here);
        if (seen.has(item.id)) say(inside(here, 'id'), 'Give this feature a unique id.');
        seen.add(item.id);
        count += item.kind === 'point' ? 1 : item.kind === 'track' ? item.stops.length : item.points.length;
        if (count > geographyLimits.coordinates)
          say(here, `Keep the module within ${geographyLimits.coordinates} positions.`);
        if (item.kind !== 'point') checkPath(item, here);
        return item;
      },
      1,
      geographyLimits.features,
    )(given);
  },
});

/** Check the whole module before exposing any part of it. Translate each date only at import. */
export function readGeography(input: unknown, calendar: Calendar): Checked<CompiledGeography> {
  const day = (words: string, where: Given) => {
    const parsed = calendar.read(words);
    if (parsed.fault !== undefined) say(where, parsed.fault);
    return parsed.value.from.day;
  };
  const result = read((given) => {
    const module = geography(given);
    const entries = module.features.map((feature, i) => {
      const here = inside(given, 'features', i);
      const days =
        feature.kind === 'track'
          ? feature.stops.map(({ date }, j) => day(date, inside(here, 'stops', j, 'date')))
          : [day(feature.from, inside(here, 'from'))];
      const from = days[0] as number;
      const until = feature.until === undefined ? Infinity : day(feature.until, inside(here, 'until'));
      const wrong = days.findIndex((day, j) => j > 0 && day <= (days[j - 1] as number));
      if (wrong >= 0) say(inside(here, 'stops', wrong, 'date'), 'Give a day after the previous stop.');
      if (until <= (days.at(-1) as number)) say(inside(here, 'until'), 'End after the last day given.');
      return { feature, from, until, days };
    });
    const changes = indexIntervals(entries.map((value) => ({ from: value.from, until: value.until, value })));
    return { module, entries, changes };
  }, input);
  if (result.value) return { value: result.value };
  const [fault] = result.faults;
  if (!fault) return { fault: 'Give a geography module.' };
  const path = fault.path.map((key) => (typeof key === 'number' ? `[${key}]` : `.${key}`)).join('');
  return { fault: `module${path} — ${fault.said}` };
}

function checkPath(feature: Exclude<Feature, { kind: 'point' }>, here: Given) {
  const track = feature.kind === 'track';
  const points = track ? feature.stops.map(({ at }) => at) : feature.points;
  const path = inside(here, track ? 'stops' : 'points');
  let before = feature.kind === 'area' ? points.at(-1) : undefined;
  for (const [i, point] of points.entries()) {
    if (before && areOpposite(before, point))
      say(inside(path, i), 'Opposite points have no single shortest path. Add an intermediate position.');
    if (!track && before && same(before, point))
      say(inside(path, i), 'Remove the repeated position. Areas close automatically.');
    before = point;
  }
  if (feature.kind === 'area') checkArea(points, path);
}

function same(a: Pair, b: Pair) {
  return a[1] === b[1] && (a[0] === b[0] || Math.abs(a[1]) === 90);
}

/** Over one hemisphere the straight lines on a tangent plane are exactly the short arcs on the globe. */
function checkArea(points: readonly Pair[], path: Given) {
  const corners = points.map(directionOf);
  const sum = corners.reduce<Direction>((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
  const plane = compassAt(pairOf(sum));
  if (corners.some((corner) => dot(corner, plane.up) <= 1e-12))
    say(
      path,
      'Split this area into smaller ones. Keep every corner within 90 degrees of their mean direction.',
    );
  const flat = corners.map((corner) => offsetOf(plane, corner, 1));
  if (holdsNothing(flat)) say(path, 'Give an outline that encloses an area.');
  const n = flat.length;
  const at = (i: number) => flat[i % n] as Offset;
  for (let i = 0; i < n - 2; ++i) {
    for (let j = i + 2; j < n; ++j) {
      if (i === 0 && j === n - 1) continue;
      if (meet(at(i), at(i + 1), at(j), at(j + 1)))
        say(inside(path, j), 'Keep the outline from crossing or touching itself.');
    }
  }
}

// After projection, a corner on another edge can round to either side of it.
const ROUNDING = 1e-12;

function side(a: Offset, b: Offset, c: Offset) {
  const x = b[0] - a[0],
    y = b[1] - a[1];
  const across = x * (c[1] - a[1]) - y * (c[0] - a[0]);
  return Math.abs(across) <= ROUNDING * Math.max(Math.abs(x), Math.abs(y)) ? 0 : across;
}

function meet(a: Offset, b: Offset, c: Offset, d: Offset) {
  for (const k of [0, 1] as const) {
    if (
      Math.max(a[k], b[k]) + ROUNDING < Math.min(c[k], d[k]) ||
      Math.max(c[k], d[k]) + ROUNDING < Math.min(a[k], b[k])
    )
      return false;
  }
  return side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0;
}

/** No clock or accumulated trail. A rewind is the same question as a direct visit. */
export function sampleGeography({ changes }: CompiledGeography, date: ExactDate): readonly Sample[] {
  const samples: Sample[] = [];
  for (const { feature, days } of activeAt(changes, date.day)) {
    if (feature.kind === 'point') samples.push({ feature, at: feature.at });
    else if (feature.kind === 'track') {
      const points = trail(feature.stops, days, date);
      samples.push({ feature, at: points.at(-1) as Pair, points });
    } else samples.push({ feature, at: feature.points[0] as Pair, points: feature.points });
  }
  return samples;
}

/** This track has started, so its first stop always belongs to the trail. */
function trail(stops: readonly Stop[], days: readonly number[], date: ExactDate) {
  const points: Pair[] = [];
  for (const [i, { at }] of stops.entries()) {
    const day = days[i] as number;
    if (day <= date.day) {
      points.push(at);
      continue;
    }
    const last = points.at(-1) as Pair;
    const from = { day: days[i - 1] as number, nanoseconds: 0 };
    const share = shareGone(from, { day, nanoseconds: 0 }, date);
    if (share > 0 && !same(last, at)) points.push(along(last, at, share));
    break;
  }
  return points;
}

/** Turn from the first direction towards the second by a share of the angle between them. */
function along(from: Pair, to: Pair, share: number): Pair {
  const a = directionOf(from);
  const b = directionOf(to);
  const normal = cross(a, b);
  const sine = lengthOf(normal);
  if (sine === 0) return from;
  const [s, c] = sineAndCosine(share * degreesOf(sine, dot(a, b)));
  const toward = cross(normal, a);
  const axis = (k: 0 | 1 | 2) => c * a[k] + (s * toward[k]) / sine;
  return pairOf([axis(0), axis(1), axis(2)]);
}
