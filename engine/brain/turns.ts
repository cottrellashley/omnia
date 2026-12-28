import type { Plate } from '../../contract/parts.ts';
import type { Orbit, Turn } from '../../contract/places.ts';
import { compareDates, type ExactDate, spanBetween, toNanoseconds } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';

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

/** How far a plate has turned at a date, in degrees. Between two dates it turns at one speed, and elsewhere it rests. */
export function degreesOfPlate({ turns }: Pick<Plate, 'turns'>, date: ExactDate): number {
  const after = turns.findIndex((turn) => compareDates(turn.date.date, date) > 0);
  const [before, next] = [turns[after < 0 ? turns.length - 1 : after - 1], turns[after]];
  if (!before || !next) return (before ?? next)?.by ?? 0;
  return before.by + (next.by - before.by) * shareGone(before.date.date, next.date.date, date);
}
