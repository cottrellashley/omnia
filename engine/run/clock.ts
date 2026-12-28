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

/** A run of the date. Its date follows from the count of its pictures, so a second's worth of them covers the pace exactly. */
export interface Run {
  readonly from: ExactDate;
  readonly pace: Pace;
  readonly aSecond: number;
  /** How many pictures' time it has lasted. */
  readonly pictures: number;
}

/** The date that a run has come to. At the start of the release and at its present it is over. */
export function dateOf(
  { from, pace, aSecond, pictures }: Run,
  { start, present }: Pick<Release, 'start' | 'present'>,
): { readonly date: ExactDate; readonly isOver: boolean } {
  const isBack = compareSpans(pace, STILL) < 0;
  const end = isBack ? start : present;
  // Held against the end before it is a date, because a date far beyond the end may not be exact any more.
  const over =
    toNanoseconds(pace) * BigInt(pictures) - toNanoseconds(spanBetween(from, end)) * BigInt(aSecond);
  const isBeyond = isBack ? over < 0n : over > 0n;
  const date = isBeyond ? end : addSpan(from, timeCovered(pace, aSecond, pictures));
  return { date, isOver: compareDates(date, end) === 0 };
}
