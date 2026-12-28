import { type Span, spanOf, toNanoseconds } from './dates.ts';

/** How much of the block's time passes in one second of watching. A still has none, and a pace can run back. */
export type Pace = Span;

export const STILL: Pace = { days: 0, nanoseconds: 0 };

/**
 * The time that some pictures cover, one after another. A second's worth of them covers the pace exactly, so a date is
 * worked out from the count of pictures, and never by adding up single ones.
 */
export function timeCovered(pace: Pace, picturesASecond: number, pictures = 1): Span {
  if (!Number.isSafeInteger(picturesASecond) || picturesASecond < 1) {
    throw new RangeError(
      `There are ${picturesASecond} pictures a second. Give a whole number, and at least 1.`,
    );
  }
  return spanOf(toNanoseconds(pace) * BigInt(pictures), BigInt(picturesASecond));
}
