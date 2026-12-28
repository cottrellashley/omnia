import type { Orbit, Turn } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import {
  divide,
  exactly,
  type Fraction,
  minus,
  multiply,
  NOTHING,
  ONE,
  onCircle,
  PI,
  type Precise,
  plus,
  precise,
  root,
  times,
  toNumber,
} from './precise.ts';
import { inFinest } from './time.ts';

/* How often something has gone round, how far out it goes round, and where on an ellipse that brings it. */

/** What something is at an instant, in the finest steps of time. */
interface At {
  readonly time: bigint;
  readonly is: Fraction;
}

/** What goes over evenly from each instant to the next. Before the first and after the last it stays as it is there. */
function evenly(all: readonly At[], time: bigint): Fraction {
  const last = all.findLast((at) => at.time <= time);
  const next = all.find((at) => at.time > time);
  if (!last || !next) return (last ?? next)?.is ?? NOTHING;
  const gone = { over: time - last.time, under: next.time - last.time };
  return plus(last.is, times(gone, minus(next.is, last.is)));
}

/** How far out something goes round at a date, in metres. */
export function radiusAt(orbit: Orbit, date: ExactDate): Fraction {
  if ('radius' in orbit) return exactly(orbit.radius);
  const radii = orbit.keys.map(({ date, radius }) => ({ time: inFinest(date.date), is: exactly(radius) }));
  return evenly(radii, inFinest(date));
}

/** How often something has gone round since it was at its zero. Before that it is less than 0. */
export function turnsSince(round: Orbit | Turn, date: ExactDate): Fraction {
  const [zero, now] = [inFinest(round.zero), inFinest(date)];
  if ('period' in round) return { over: now - zero, under: inFinest(round.period) };
  /** How many rounds it makes in each of those steps. */
  const speeds = round.keys.map(({ date, period }): At => {
    return { time: inFinest(date.date), is: { over: 1n, under: inFinest(period) } };
  });
  const [first, last] = now < zero ? [now, zero] : [zero, now];
  const stops = [
    first,
    ...speeds.map(({ time }) => time).filter((time) => time > first && time < last),
    last,
  ];
  let turns = 0n;
  for (const [at, to] of stops.entries()) {
    const from = stops[at - 1] ?? to;
    // While a speed goes over evenly, its mean lies halfway from the first to the last.
    const twice = plus(evenly(speeds, from), evenly(speeds, to));
    turns += precise(times({ over: to - from, under: 2n }, twice));
  }
  return { over: now < zero ? -turns : turns, under: ONE };
}

/**
 * Where on an ellipse something is that has gone round so often since it was nearest, seen from the point that it goes round
 * and in halves of the long way across: how far toward the nearest place, and how far aside of that, the way that it goes
 * there.
 *
 * Round the middle of the ellipse it has come so far that this rule of Kepler holds: that angle, less the eccentricity times
 * its sine, is the share of its time that is gone. An angle is found by steps, and then held against the rule.
 */
export function placeOnEllipse(
  turns: Fraction,
  eccentricity: Fraction,
): readonly [out: Precise, on: Precise] {
  const [gone, stretched] = [
    precise({ over: turns.over % turns.under, under: turns.under }),
    precise(eccentricity),
  ];
  /** Where an angle lies on a circle, and how far it is from keeping the rule. */
  const heldAgainst = (angle: Precise) => {
    const { sine, cosine } = onCircle({ over: angle, under: ONE });
    return { sine, cosine, off: angle - divide(multiply(stretched, sine), 2n * PI) - gone };
  };
  let angle = precise(exactly(closeTo(toNumber(gone), toNumber(stretched))));
  let now = heldAgainst(angle);
  // An ordinary number has some 15 digits that are right, and each step doubles them. On a circle the first is right.
  for (let step = 0; step < 3 && now.off !== 0n; step += 1) {
    angle -= divide(now.off, ONE - multiply(stretched, now.cosine));
    now = heldAgainst(angle);
  }
  if (now.off * now.off > ONE) throw new Error(`No angle was found for ${toNumber(gone)} turns.`);
  return [now.cosine - stretched, multiply(root(ONE - multiply(stretched, stretched)), now.sine)];
}

/** The same angle in whole turns, as closely as ordinary numbers tell it: closed in on by halves. */
function closeTo(gone: number, eccentricity: number): number {
  let [least, most] = [gone - 0.5, gone + 0.5];
  for (let halved = 0; halved < 60; halved += 1) {
    const middle = (least + most) / 2;
    if (middle - (eccentricity * Math.sin(2 * Math.PI * middle)) / (2 * Math.PI) > gone) most = middle;
    else least = middle;
  }
  return least;
}
