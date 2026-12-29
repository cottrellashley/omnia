import { compareDates, type ExactDate, inNanoseconds, spanBetween } from './dates.ts';

/**
 * The dates that a page speaks of, each once and in order. The page is notched at them, as a tally stick is. What it
 * holds names a date by the count of its notch, from 0. So the chip gets no dates, and only small whole numbers that it
 * compares exactly.
 */
export type Notches = readonly ExactDate[];

/**
 * The notch that a date has reached: the last one that is no later, or -1 before the first. What starts at one notch and
 * ends at another is there where this is no less than the first of the two, and less than the second.
 */
export function notchAt(notches: Notches, date: ExactDate): number {
  return lastReached(notches, (instant) => compareDates(instant, date) <= 0);
}

/** Search an ordered list. The predicate is true up to and including the last entry wanted.
 * The date may be a whole calendar year, a local day or an exact instant. Never convert between them here.
 */
export function lastReached<T>(items: readonly T[], reachedBy: (item: T) => boolean): number {
  let [reached, ahead] = [-1, items.length];
  while (ahead - reached > 1) {
    const middle = Math.floor((reached + ahead) / 2);
    if (reachedBy(items[middle] as T)) reached = middle;
    else ahead = middle;
  }
  return reached;
}

/** Changes actually crossed in playback, in travel order. The later endpoint belongs,
 * the earlier one does not. A seek samples the destination alone with notchAt.
 */
export function crossed<T>(ordered: readonly T[], atFrom: number, atTo: number): readonly T[] {
  if (atFrom === atTo) return [];
  if (atFrom < atTo) return ordered.slice(atFrom + 1, atTo + 1);
  return ordered.slice(atTo + 1, atFrom + 1).reverse();
}

/**
 * How far a date has gone on the way from one date to a later one: 0 up to the first, and 1 from the second on. The
 * chip blends two keys by this share. It says nothing of what is there, which is settled by the notches.
 */
export function shareGone(from: ExactDate, to: ExactDate, date: ExactDate): number {
  if (compareDates(from, to) >= 0) throw new RangeError('A share is gone from one date to a later one.');
  const [gone, whole] = [spanBetween(from, date), spanBetween(from, to)].map(inNanoseconds);
  return Math.min(1, Math.max(0, (gone ?? 0) / (whole ?? 1)));
}
