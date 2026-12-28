import { angleOf } from './angles.ts';
import { type Axes, into, type OwnAxes, turnedOnZ } from './axes.ts';
import { dot } from './directions.ts';
import type { Day, Orbit, Turn } from './places.ts';
import { addSpan, type ExactDate, spanBetween, spanOf, toNanoseconds } from './time/dates.ts';

/* How far what goes round has come, and how a ground that turns by the day turns against the stars. */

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
  const once = toNanoseconds(period);
  const rest = toNanoseconds(spanBetween(zero, date)) % once;
  return (Number(rest < 0n ? rest + once : rest) / Number(once)) * 360;
}

/** What goes round a lamp, with a ground on it or in it: its orbit, and the axes of that circle. */
export interface RoundLamp {
  readonly orbit: Orbit;
  readonly circle: Axes;
}

/**
 * How a ground turns against the stars, where a recipe gives its day. There is no answer where it would turn backward or
 * keep still.
 *
 * While the ground goes once round its lamp, the lamp goes once round its sky. Where the ground turns the way that it goes
 * round, it has to turn a little more than once from one noon to the next. So in a year it makes one turn more than there
 * are days. Where it turns the other way, it makes one turn fewer.
 */
export function turnByDay(
  { day, noon }: Day,
  { axes }: OwnAxes,
  { orbit, circle }: RoundLamp,
): Turn | undefined {
  const [once, year] = [toNanoseconds(day), toNanoseconds(orbit.period)];
  const turns = dot(axes[2], circle[2]) > 0 ? year + once : year - once;
  if (turns <= 0n) return undefined;
  // Of the whole nanoseconds, the nearest.
  const period = (2n * once * year + turns) / (2n * turns);
  // The lamp lies on the other side of its orbit than the ground, and at noon longitude 0 has come round to there.
  const [out] = turnedOnZ(circle, degreesRound(orbit, noon));
  const [x, y] = into(axes, out);
  const gone = BigInt(Math.round((angleOf(-y, -x) / 360) * PARTS_OF_A_TURN));
  return {
    period: spanOf(period),
    zero: addSpan(noon, spanOf(-gone * period, BigInt(PARTS_OF_A_TURN))),
  };
}

/** A share of a turn as a whole count of these. They are as fine as the angle is known. */
const PARTS_OF_A_TURN = 2 ** 52;
