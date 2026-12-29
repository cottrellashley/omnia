import type { HeightByDate, ShareByDate } from '../../contract/amounts.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import { shareGone } from '../../contract/time/notches.ts';

/* Lists that say how much there is of something from a date on. It goes evenly from each of the dates to the next. */

/** The share of something that is there. Without a list all of it is. */
export function shareThere(keys: readonly ShareByDate[] | undefined, date: ExactDate): number {
  return keys ? toldAt(keys, date, ({ share }) => share) : 1;
}

/** How high something stands over where it stands in the present, in metres. Without a list it never moves. */
export function heightAt(keys: readonly HeightByDate[] | undefined, date: ExactDate): number {
  return keys ? toldAt(keys, date, ({ metres }) => metres) : 0;
}

/** Before the first of its dates a list says what it does there, and after the last one it goes on as it was. */
function toldAt<Key extends { readonly date?: DateWithDoubt }>(
  keys: readonly Key[],
  date: ExactDate,
  toldBy: (key: Key) => number,
): number {
  const after = keys.findIndex((key) => key.date && compareDates(key.date.date, date) > 0);
  const [before, next] = [keys[after < 0 ? keys.length - 1 : after - 1], keys[after]];
  if (!before || !next) return toldBy((before ?? next) as Key);
  const told = toldBy(before);
  // Before the first that has a date, all is as it was from the start.
  if (!before.date || !next.date) return told;
  return told + (toldBy(next) - told) * shareGone(before.date.date, next.date.date, date);
}
