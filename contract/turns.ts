import { angleOf } from './angles.ts';
import { type Axes, into, type OwnAxes } from './axes.ts';
import { dot } from './directions.ts';
import { onOrbit } from './orbits.ts';
import type { Day, Orbit, Turn } from './places.ts';
import {
  addSpan,
  compareDates,
  compareSpans,
  type ExactDate,
  inSteps,
  type Span,
  spanBetween,
  spanOf,
  toNanoseconds,
} from './time/dates.ts';
import type { DateWithDoubt } from './time/given.ts';
import { notchAt, shareGone } from './time/notches.ts';

/* How far what goes round has come, and how a ground that turns by the day turns against the stars. */

type Round = Orbit | Turn;
type RoundByKeys = Extract<Round, { readonly keys: unknown }>;
type Key = RoundByKeys['keys'][number];

/**
 * How far something that goes round has come since it was at its zero, in degrees from 0 up to 360.
 *
 * Whole turns are taken away in whole numbers, before anything is rounded. After billions of years a decimal number of
 * turns would have no digits left for the part of a turn that is seen.
 */
export function degreesRound(round: Round, date: ExactDate): number {
  if ('keys' in round) return degreesSince(partsGone(round, date) - sumsOf(round).atZero, PARTS);
  const gone = spanBetween(round.zero, date);
  const count = countFor(gone);
  return degreesSince(count(gone), count(round.period));
}

/**
 * What the spans are counted in that are held against one: in nanoseconds, or in the finest steps of time. Only what lies
 * right before an instant, or in the first instants of all, needs so many digits.
 */
function countFor({ finer }: Span): (span: Span) => bigint {
  return finer === undefined ? toNanoseconds : inSteps;
}

/**
 * How far round something is once so much has gone by, in degrees from 0 up to 360. Once round is so much of the same: of
 * the nanoseconds, or of the parts of a turn.
 */
export function degreesSince(gone: bigint, once: bigint): number {
  const rest = gone % once;
  return (Number(rest < 0n ? rest + once : rest) / Number(once)) * 360;
}

/**
 * The time in which something would come round once if it went on as at a date. On the way from one key to the next the
 * number of rounds in a day goes over evenly, and not the time of one.
 */
export function periodAt(round: Round, date: ExactDate): Span {
  if (!('keys' in round)) return round.period;
  const { from, to } = keysAt<Key>(round.keys, date);
  if (!to) return from.period;
  const [first, last] = [toNanoseconds(from.period), toNanoseconds(to.period)];
  const [gone, left] = [nanosecondsBetween(from.date.date, date), nanosecondsBetween(date, to.date.date)];
  return spanOf(first * last * (gone + left), last * left + first * gone);
}

/** How far out something goes round at a date: the radius of a circle, or half of the long way across. */
export function radiusAt(orbit: Orbit, date: ExactDate): number {
  if (!('keys' in orbit)) return orbit.radius;
  const { from, to } = keysAt(orbit.keys, date);
  if (!to) return from.radius;
  const share = shareGone(from.date.date, to.date.date, date);
  return (1 - share) * from.radius + share * to.radius;
}

/** How far from the middle of its parent something comes on the orbit of a date: at the least, and at the most. */
export function distancesAt(orbit: Orbit, date: ExactDate): Distances {
  return distancesOn(orbit, [radiusAt(orbit, date)]);
}

/** The same over all dates. */
export function distancesOf(orbit: Orbit): Distances {
  return distancesOn(orbit, 'keys' in orbit ? orbit.keys.map(({ radius }) => radius) : [orbit.radius]);
}

export interface Distances {
  readonly least: number;
  readonly most: number;
}

function distancesOn({ eccentricity = 0 }: Orbit, radii: readonly number[]): Distances {
  return { least: (1 - eccentricity) * Math.min(...radii), most: (1 + eccentricity) * Math.max(...radii) };
}

/**
 * The key that a date has come to, and the one that it is on its way to from there. Before the first of them all is as on
 * the first, and after the last as on that. So there it is on its way to none.
 */
function keysAt<Key extends { readonly date: DateWithDoubt }>(keys: readonly Key[], date: ExactDate) {
  const reached = notchAt(
    keys.map((key) => key.date.date),
    date,
  );
  const at = Math.max(0, reached);
  return { at, from: keys[at] as Key, to: reached < 0 ? undefined : keys[at + 1] };
}

/** One turn as a whole count of its parts. So fine a part is lost in no sum: the block has less than 2^43 days. */
const PARTS = 1n << 96n;

/** How far something has come since the first of its keys: at each of them, and at its zero. In parts of a turn. */
interface Sums {
  readonly atKeys: readonly bigint[];
  readonly atZero: bigint;
}

/** They are worked out once for each record, and live as long as that does. */
const SUMS = new WeakMap<RoundByKeys, Sums>();

function sumsOf(round: RoundByKeys): Sums {
  const known = SUMS.get(round);
  if (known) return known;
  const keys: readonly Key[] = round.keys;
  let gone = 0n;
  const atKeys = keys.map((key, at) => {
    const before = keys[at - 1];
    if (before) gone += partsSince(before, key, key.date.date);
    return gone;
  });
  const sums = { atKeys, atZero: partsAt(keys, atKeys, round.zero) };
  SUMS.set(round, sums);
  return sums;
}

/** How far something has come since the first of its keys. Before that it is less than 0. */
function partsGone(round: RoundByKeys, date: ExactDate): bigint {
  return partsAt(round.keys, sumsOf(round).atKeys, date);
}

function partsAt(keys: readonly Key[], atKeys: readonly bigint[], date: ExactDate): bigint {
  const { at, from, to } = keysAt(keys, date);
  return (atKeys[at] as bigint) + partsSince(from, to, date);
}

/** How far something comes from one key to a date on the way to the next. Without a next one it goes on as at this one. */
function partsSince(from: Key, to: Key | undefined, date: ExactDate): bigint {
  const since = spanBetween(from.date.date, date);
  const count = countFor(since);
  const [gone, first] = [count(since), count(from.period)];
  if (!to) return (PARTS * gone) / first;
  const [whole, last] = [count(spanBetween(from.date.date, to.date.date)), count(to.period)];
  // It comes as far as if it had always gone at the middle of two speeds: that at the key, and that at the date.
  return (PARTS * gone * (2n * whole * last + gone * (first - last))) / (2n * whole * first * last);
}

function nanosecondsBetween(from: ExactDate, to: ExactDate): bigint {
  return toNanoseconds(spanBetween(from, to));
}

/** What goes round a lamp, with a ground on it or in it: its orbit, and the axes of that. */
export interface RoundLamp {
  readonly orbit: Orbit;
  readonly circle: Axes;
}

/** How a ground comes round against its lamp: once from each noon to the next. */
export function againstTheLamp(day: Day): Turn {
  const { noon: zero } = day;
  if (!('keys' in day)) return { period: day.day, zero };
  return { keys: day.keys.map(({ date, day: period }) => ({ date, period })), zero };
}

/**
 * How a ground turns against the stars, where a recipe gives its day. There is no answer where it would turn backward or
 * keep still.
 *
 * While the ground goes once round its lamp, the lamp goes once round its sky. Where the ground turns the way that it goes
 * round, it has to turn a little more than once from one noon to the next. So in a year it makes one turn more than there
 * are days. Where it turns the other way, it makes one turn fewer.
 */
export function turnByDay(day: Day, { axes }: OwnAxes, { orbit, circle }: RoundLamp): Turn | undefined {
  const turn = againstTheStars(againstTheLamp(day), orbit, dot(axes[2], circle[2]) > 0);
  // The lamp lies on the other side of its orbit than the ground, and at noon longitude 0 has come round to there.
  const { way } = onOrbit(orbit, circle, degreesRound(orbit, day.noon), 1);
  const [x, y] = into(axes, way);
  return turn && begunEarlier(turn, angleOf(-y, -x) / 360);
}

/** How something turns against the stars, from how it turns against its lamp. It goes round that the same way, or not. */
function againstTheStars(turn: Turn, orbit: Orbit, isSameWay: boolean): Turn | undefined {
  const periodOn = (date: ExactDate): Span | undefined => {
    const [once, year] = [turn, orbit].map((round) => toNanoseconds(periodAt(round, date))) as [
      bigint,
      bigint,
    ];
    const turns = isSameWay ? year + once : year - once;
    // Of the whole nanoseconds, the nearest.
    return turns > 0n ? spanOf(2n * once * year + turns, 2n * turns) : undefined;
  };
  // Each of the two goes over evenly between its own keys. So the two together do between any two dates on which either
  // has a key.
  const dates = [turn, orbit]
    .flatMap((round) => ('keys' in round ? round.keys.map(({ date }) => date) : []))
    .toSorted((a, b) => compareDates(a.date, b.date))
    .filter(({ date }, at, all) => at === 0 || compareDates((all[at - 1] as DateWithDoubt).date, date) < 0);
  const { zero } = turn;
  if (dates.length === 0) {
    const period = periodOn(zero);
    return period && { period, zero };
  }
  const keys = dates.flatMap((date) => {
    const period = periodOn(date.date);
    return period ? { date, period } : [];
  });
  return keys.length < dates.length ? undefined : { keys, zero };
}

/** The same turning, with its zero by a share of a turn earlier. */
function begunEarlier(turn: Turn, share: number): Turn {
  const parts = BigInt(Math.round(share * PARTS_KNOWN));
  if (!('keys' in turn)) {
    const back = spanOf(-parts * toNanoseconds(turn.period), BigInt(PARTS_KNOWN));
    return { ...turn, zero: addSpan(turn.zero, back) };
  }
  const { keys, zero } = turn;
  const start = sumsOf(turn).atZero - (parts * PARTS) / BigInt(PARTS_KNOWN);
  const before = (back: bigint) => addSpan(zero, spanOf(-back));
  // It takes no longer than the longest of its turns. In that time the instant is closed in on by halves.
  let [near, far] = [
    -1n,
    toNanoseconds(
      keys
        .map(({ period }) => period)
        .toSorted(compareSpans)
        .at(-1) as Span,
    ),
  ];
  while (far - near > 1n) {
    const middle = (near + far) / 2n;
    if (partsGone(turn, before(middle)) <= start) far = middle;
    else near = middle;
  }
  return { keys, zero: before(far) };
}

/** A share of a turn as a whole count of these. They are as fine as the angle is known. */
const PARTS_KNOWN = 2 ** 52;
