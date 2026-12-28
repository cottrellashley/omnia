import type { Release } from '../../contract/release.ts';
import {
  addSpan,
  compareDates,
  compareSpans,
  type ExactDate,
  spanBetween,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { type Pace, STILL, timeCovered } from '../../contract/time/pace.ts';

/** How far a run of the date has come: so many pictures since a date, of which so many are shown in a second. */
export interface Run {
  readonly from: ExactDate;
  /** How many pictures' time it has lasted. */
  readonly pictures: number;
  readonly aSecond: number;
}

/**
 * The date that a run at one pace has come to, and at most an end of the release. It follows from the count of its
 * pictures, so a second's worth of them covers the pace exactly.
 */
export function dateOf(
  { from, pictures, aSecond }: Run,
  pace: Pace,
  { start, present }: Pick<Release, 'start' | 'present'>,
): ExactDate {
  const isBack = compareSpans(pace, STILL) < 0;
  const end = isBack ? start : present;
  // Held against the end before it is a date, because a date far beyond the end may not be exact any more.
  const over =
    toNanoseconds(pace) * BigInt(pictures) - toNanoseconds(spanBetween(from, end)) * BigInt(aSecond);
  const isBeyond = isBack ? over < 0n : over > 0n;
  return isBeyond ? end : addSpan(from, timeCovered(pace, aSecond, pictures));
}

/** Whether a run is over at a date: at the start of the release on the way back, and at its present on the way on. */
export function isOverAt(
  date: ExactDate,
  pace: Pace,
  { start, present }: Pick<Release, 'start' | 'present'>,
): boolean {
  const way = compareSpans(pace, STILL);
  return way !== 0 && compareDates(date, way < 0 ? start : present) === 0;
}
