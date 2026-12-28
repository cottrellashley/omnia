import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf } from '../../contract/directions.ts';
import type { PlateLies, PlateOutside } from '../../contract/outside.ts';
import type { Orbit, Turn } from '../../contract/places.ts';
import { after, type Quaternion, quaternionOf, sharePole, turnBetween } from '../../contract/plates.ts';
import { compareDates, type ExactDate, spanBetween, toNanoseconds } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';
import { lengthOf, times, type Vector } from './vectors.ts';

/**
 * How far something that goes round has come since it was at its zero, in degrees from 0 up to 360.
 *
 * Whole turns are taken away in whole nanoseconds, before anything is rounded. After billions of years a decimal number
 * of turns would have no digits left for the part of a turn that is seen.
 */
export function degreesRound(
  { zero, period }: Pick<Orbit | Turn, 'zero' | 'period'>,
  date: ExactDate,
): number {
  return degreesSince(toNanoseconds(spanBetween(zero, date)), toNanoseconds(period));
}

/** The same from the time that has gone since the zero and the time of one round, both in nanoseconds. */
export function degreesSince(gone: bigint, once: bigint): number {
  const rest = gone % once;
  return (Number(rest < 0n ? rest + once : rest) / Number(once)) * 360;
}

/** What a plate has done to the ground on it by some date: turned it about a pole. */
export interface Carried {
  readonly pole: Vector;
  readonly degrees: number;
}

/** What a plate has done by a date. Between two dates it turns at one speed, and elsewhere it rests. */
export function turnedBy({ turns }: PlateOutside, date: ExactDate): Carried | undefined {
  const next = turns.findIndex((turn) => compareDates(turn.date, date) > 0);
  const [from, to] = [turns[next < 0 ? turns.length - 1 : next - 1], turns[next]];
  if (!from || !to) {
    const rests = from ?? to;
    return rests && about(rests, rests.by);
  }
  const share = shareGone(from.date, to.date, date);
  if (sharePole(from, to)) return about(from, from.by + (to.by - from.by) * share);
  return shortestWay(quaternionOf(from), quaternionOf(to), share);
}

function about({ pole }: PlateLies, degrees: number): Carried | undefined {
  return degrees === 0 ? undefined : { pole: directionOf(pole), degrees };
}

/** How a plate lies after some share of the shortest way from one lie to another. */
function shortestWay(from: Quaternion, to: Quaternion, share: number): Carried | undefined {
  const [x, y, z, w] = turnBetween(from, to);
  const way = axisOf([x, y, z, w]);
  if (!way) return axisOf(from);
  const [sine, cosine] = sineAndCosine((way.degrees * share) / 2);
  const [toX, toY, toZ] = way.pole;
  return axisOf(after([sine * toX, sine * toY, sine * toZ, cosine], from));
}

/** The pole and the angle of a turn that is given as four numbers. */
function axisOf([x, y, z, w]: Quaternion): Carried | undefined {
  const sine = lengthOf([x, y, z]);
  if (sine === 0) return undefined;
  return { pole: times(1 / sine, [x, y, z]), degrees: 2 * Math.atan2(sine, w) * DEGREES };
}

const DEGREES = 180 / Math.PI;
