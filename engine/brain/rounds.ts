import type { Id } from '../../contract/names.ts';
import type { Orbit, Turn } from '../../contract/places.ts';
import { type ExactDate, toNanoseconds } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Vector } from './vectors.ts';
import { softly } from './widths.ts';

/*
 * At which date of its round a picture tells something that goes round, by decision note D-0190.
 *
 * At rest, and as long as a person can follow it, that is the date of the view. At speed one instant would be as wrong as
 * any other, and the picture would flicker. So what the view is about stands still there, and so does all that this lies
 * in. Whatever goes round beside it becomes its ring.
 */

const { standsStill, becomesRing } = limits.fastTime;

/** The date of a view, how fast it runs, and what goes round too fast at that pace to be followed. */
export interface Rounds {
  readonly date: ExactDate;
  readonly pace: Pace;
  /** What stands still on its way round, by its id, and the date at which it is told. */
  readonly places: ReadonlyMap<Id, ExactDate>;
  /** The same for a ground that stands still. */
  readonly grounds: ReadonlyMap<Id, ExactDate>;
  /**
   * Where day and night go too fast over the ground under the subject: the way from its middle to the lamp that gives it
   * the most light, along the axes of the root.
   */
  readonly lamp?: Vector;
}

const NONE: ReadonlyMap<Id, ExactDate> = new Map();

/** Everything as it is at a date. */
export function atRest(date: ExactDate): Rounds {
  return { date, pace: STILL, places: NONE, grounds: NONE };
}

/** How many times something goes round in a second of watching, on or back. */
export function roundsASecond({ period }: Pick<Orbit | Turn, 'period'>, pace: Pace): number {
  return Math.abs(Number(toNanoseconds(pace)) / Number(toNanoseconds(period)));
}

/** Whether something goes round too fast to be followed, by how many times it does in a second of watching. */
export function isTooFast(aSecond: number): boolean {
  return aSecond > standsStill.aboveRounds;
}

/** How far something that goes round has become its ring, from 0 up to 1. */
export function whirls(orbit: Orbit, pace: Pace): number {
  const { fromRounds, toRounds } = becomesRing;
  const gone = (roundsASecond(orbit, pace) - fromRounds) / (toRounds - fromRounds);
  return softly(Math.min(1, Math.max(0, gone)));
}

/** The date at which the place of something on its circle is told. What has become its ring stands where it began. */
export function dateOfPlace({ date, pace, places }: Rounds, id: Id, orbit: Orbit): ExactDate {
  return places.get(id) ?? (whirls(orbit, pace) === 1 ? orbit.zero : date);
}

/** The date at which the turn of a ground is told. */
export function dateOfTurn({ date, pace, grounds }: Rounds, id: Id, turn: Turn): ExactDate {
  return grounds.get(id) ?? (isTooFast(roundsASecond(turn, pace)) ? turn.zero : date);
}
