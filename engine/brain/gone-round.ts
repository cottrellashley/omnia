import type { Orbit, Turn } from '../../contract/places.ts';
import { addSpan, compareDates, type ExactDate, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import * as exact from '../../contract/turns.ts';

/*
 * How far things have gone round, for one picture after another. One plan asks for the same round on the same date many
 * times over, and each answer is reckoned in whole numbers of many digits. So the last answers for each round are kept.
 */

/** What has been asked about something that goes round, on the date on which it was asked last. */
interface Asked {
  readonly date: ExactDate;
  degrees?: number;
  once?: number;
  radius?: number;
}

const ASKED = new WeakMap<Orbit | Turn, Asked>();

/** How far something has come since it was at its zero, in degrees from 0 up to 360. */
export function degreesRound(round: Orbit | Turn, date: ExactDate): number {
  const asked = askedOf(round, date);
  asked.degrees ??= exact.degreesRound(round, date);
  return asked.degrees;
}

/** In how many nanoseconds something would come round once if it went on as at a date. */
export function onceRoundAt(round: Orbit | Turn, date: ExactDate): number {
  const asked = askedOf(round, date);
  asked.once ??= Number(toNanoseconds(exact.periodAt(round, date)));
  return asked.once;
}

/** How many times something would go round in each nanosecond if it went on as at a date. */
export function oftenAt(round: Orbit | Turn, date: ExactDate): number {
  return 1 / onceRoundAt(round, date);
}

/** The date at which something has gone round by so many degrees more than at another. That is no more than about a round. */
export function whenGone(round: Orbit | Turn, from: ExactDate, degrees: number): ExactDate {
  return addSpan(from, spanOf(BigInt(Math.round((degrees / 360) * onceRoundAt(round, from)))));
}

/** How far out something goes round at a date: the radius of a circle, or half of the long way across. */
export function radiusAt(orbit: Orbit, date: ExactDate): number {
  const asked = askedOf(orbit, date);
  asked.radius ??= exact.radiusAt(orbit, date);
  return asked.radius;
}

function askedOf(round: Orbit | Turn, date: ExactDate): Asked {
  const last = ASKED.get(round);
  if (last && compareDates(last.date, date) === 0) return last;
  const asked: Asked = { date };
  ASKED.set(round, asked);
  return asked;
}
