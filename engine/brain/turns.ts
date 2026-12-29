import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf } from '../../contract/directions.ts';
import type { PlateLies, PlateOutside } from '../../contract/outside.ts';
import { after, type Quaternion, quaternionOf, sharePole, turnBetween } from '../../contract/plates.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';
import { type Axes, eachTurned, lengthOf, times, type Vector } from './vectors.ts';

/* How plates turn, and how an eye does, from one way that it stands to another. */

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
  return { pole: times(1 / sine, [x, y, z]), degrees: degreesOf([x, y, z, w]) };
}

const DEGREES = 180 / Math.PI;

/** The turn that takes one set of axes to another, by the shorter way. */
export function turnTo(from: Axes, to: Axes): Quaternion {
  // The nine numbers of the turn itself: how much of each direction it takes to each other one.
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = [0, 1, 2].map((row) => {
    return [0, 1, 2].map((at) => {
      return from.reduce((sum, axis, one) => sum + (to[one]?.[row] ?? 0) * (axis[at] ?? 0), 0);
    });
  }) as unknown as Axes;
  // Each of these four gives the turn, times four and times one of its own numbers. The longest one keeps the most digits.
  const all: readonly Quaternion[] = [
    [1 + xx - yy - zz, xy + yx, zx + xz, zy - yz],
    [xy + yx, 1 - xx + yy - zz, yz + zy, xz - zx],
    [zx + xz, yz + zy, 1 - xx - yy + zz, yx - xy],
    [zy - yz, xz - zx, yx - xy, 1 + xx + yy + zz],
  ];
  const [longest] = all.toSorted((one, other) => Math.hypot(...other) - Math.hypot(...one));
  const [x, y, z, w] = longest as Quaternion;
  const long = Math.hypot(x, y, z, w) * (w < 0 ? -1 : 1);
  return [x / long, y / long, z / long, w / long];
}

/** By how many degrees something turns. */
export function degreesOf([x, y, z, w]: Quaternion): number {
  return 2 * Math.atan2(lengthOf([x, y, z]), w) * DEGREES;
}

/**
 * An eye that has done some share of a turn. Of the two ways round it goes by the one that is nearer to a turn that was
 * planned. So an eye that turns nearly half round never changes to the other way.
 */
export function partlyTurned(eye: Axes, to: Axes, planned: Quaternion, share: number): Axes {
  if (share >= 1) return to;
  const [x, y, z, w] = turnTo(eye, to);
  const isOther = x * planned[0] + y * planned[1] + z * planned[2] + w * planned[3] < 0;
  const way = axisOf(isOther ? [-x, -y, -z, -w] : [x, y, z, w]);
  return way ? eachTurned(eye, way.pole, share * way.degrees) : to;
}
