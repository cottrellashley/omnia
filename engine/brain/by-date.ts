import {
  endOfSteps,
  type HeightsOverTime,
  heightsIn,
  type InSteps,
  type ShareByDate,
  type SharesOverTime,
  sharesIn,
} from '../../contract/amounts.ts';
import { compareDates, type ExactDate, inSeconds, spanBetween } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import { shareGone } from '../../contract/time/notches.ts';

/* Lists that say how much there is of something from a date on. It goes evenly from each of the dates to the next. */

/** The share of something that is there. Without a list all of it is. */
export function shareThere(
  keys: readonly ShareByDate[] | SharesOverTime | undefined,
  date: ExactDate,
): number {
  return keys ? toldAt(keys, date, sharesIn) : 1;
}

/** How high something stands over where it stands in the present, in metres. Without a list it never moves. */
export function heightAt(keys: HeightsOverTime | undefined, date: ExactDate): number {
  return keys ? toldAt(keys, date, heightsIn) : 0;
}

type ByDate = { readonly date?: DateWithDoubt } | InSteps;

/** Before the first of its dates a list says what it does there, and after the last one it goes on as it was. */
function toldAt<Key extends ByDate>(
  keys: readonly Key[],
  date: ExactDate,
  numbersIn: (key: Key) => readonly number[],
): number {
  const after = keys.findIndex((key) => key.date && compareDates(key.date.date, date) > 0);
  const before = keys[after < 0 ? keys.length - 1 : after - 1];
  const next = keys[after];
  const [upcoming = 0] = next ? numbersIn(next) : [];
  if (!before) return upcoming;
  const numbers = numbersIn(before);
  if (isInSteps(before)) {
    const steps = inSeconds(spanBetween(before.date.date, date)) / inSeconds(before.every);
    const [from, to] = [numbers[Math.floor(steps)], numbers[Math.floor(steps) + 1]];
    if (from !== undefined && to !== undefined) return from + (to - from) * (steps % 1);
  }
  const last = numbers.at(-1) as number;
  // Before the first that has a date, all is as it was from the start.
  if (!before.date || !next?.date) return last;
  const since = isInSteps(before) ? endOfSteps(before, numbers.length) : before.date.date;
  return last + (upcoming - last) * shareGone(since, next.date.date, date);
}

function isInSteps(key: ByDate): key is InSteps {
  return 'every' in key;
}
