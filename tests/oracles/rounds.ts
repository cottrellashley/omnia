import type { Orbit, Turn } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { exactly, type Fraction, minus, NOTHING, ONE, plus, precise, times } from './precise.ts';
import { inOne } from './time.ts';

/* How often something has gone round, and how far out it goes round, on a date. */

/** What something is at an instant, in nanoseconds. */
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
  const radii = orbit.keys.map(({ date, radius }) => ({ time: inOne(date.date), is: exactly(radius) }));
  return evenly(radii, inOne(date));
}

/** How often something has gone round since it was at its zero. Before that it is less than 0. */
export function turnsSince(round: Orbit | Turn, date: ExactDate): Fraction {
  const [zero, now] = [inOne(round.zero), inOne(date)];
  if ('period' in round) return { over: now - zero, under: inOne(round.period) };
  /** How many rounds it makes in a nanosecond. */
  const speeds = round.keys.map(({ date, period }): At => {
    return { time: inOne(date.date), is: { over: 1n, under: inOne(period) } };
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
