import { compareDates, type ExactDate, spanBetween, toNanoseconds } from './dates.ts';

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
  let [reached, ahead] = [-1, notches.length];
  while (ahead - reached > 1) {
    const middle = Math.floor((reached + ahead) / 2);
    if (compareDates(notches[middle] as ExactDate, date) <= 0) reached = middle;
    else ahead = middle;
  }
  return reached;
}

/**
 * How far a date has gone on the way from one date to a later one: 0 up to the first, and 1 from the second on. The
 * chip blends two keys by this share. It says nothing of what is there, which is settled by the notches.
 */
export function shareGone(from: ExactDate, to: ExactDate, date: ExactDate): number {
  const [gone, whole] = [spanBetween(from, date), spanBetween(from, to)].map(toNanoseconds) as [
    bigint,
    bigint,
  ];
  if (whole <= 0n) throw new RangeError('A share is gone from one date to a later one.');
  return Math.min(1, Math.max(0, Number(gone) / Number(whole)));
}
