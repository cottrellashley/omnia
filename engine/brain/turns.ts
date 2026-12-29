import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf } from '../../contract/directions.ts';
import type { PlateLies, PlateOutside } from '../../contract/outside.ts';
import { after, type Quaternion, quaternionOf, sharePole, turnBetween } from '../../contract/plates.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';
import { lengthOf, times, type Vector } from './vectors.ts';

/** What a plate has done to the ground on it by some date: turned it about a pole. */
export interface Carried {
  readonly pole: Vector;
  readonly degrees: number;
}

/**
 * What a plate has done by a date. Between two dates it turns at one speed, and elsewhere it rests. Where that is to stay the
 * same for a while, it is told in even steps of so many degrees at most, and each step holds up to the next date.
 */
export function turnedBy({ turns }: PlateOutside, date: ExactDate, within = 0): Carried | undefined {
  const next = turns.findIndex((turn) => compareDates(turn.date, date) > 0);
  const [from, to] = [turns[next < 0 ? turns.length - 1 : next - 1], turns[next]];
  if (!from || !to) {
    const rests = from ?? to;
    return rests && about(rests, rests.by);
  }
  const share = shareGone(from.date, to.date, date);
  if (sharePole(from, to)) return about(from, from.by + (to.by - from.by) * inSteps(share, to.by - from.by, within));
  return shortestWay(quaternionOf(from), quaternionOf(to), share, within);
}

/** A share of a turn by so many degrees, rounded up to an even step of it. */
function inSteps(share: number, degrees: number, within: number): number {
  if (within === 0) return share;
  const steps = 2 ** Math.ceil(Math.log2(Math.max(1, Math.abs(degrees) / within)));
  return Math.ceil(share * steps) / steps;
}

function about({ pole }: PlateLies, degrees: number): Carried | undefined {
  return degrees === 0 ? undefined : { pole: directionOf(pole), degrees };
}

/** How a plate lies after some share of the shortest way from one lie to another. */
function shortestWay(
  from: Quaternion,
  to: Quaternion,
  share: number,
  within: number,
): Carried | undefined {
  const [x, y, z, w] = turnBetween(from, to);
  const way = axisOf([x, y, z, w]);
  if (!way) return axisOf(from);
  const [sine, cosine] = sineAndCosine((way.degrees * inSteps(share, way.degrees, within)) / 2);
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
