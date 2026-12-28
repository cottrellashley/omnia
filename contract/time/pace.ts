import type { Reader } from '../reading.ts';
import { compareSpans, type Span, spanOf, toNanoseconds } from './dates.ts';

/** How much of the block's time passes in one second of watching. A still has none, and a pace can run back. */
export type Pace = Span;

export const STILL: Pace = { days: 0, nanoseconds: 0 };

/**
 * What stands in place of a pace while nobody has set one: the date runs on, or back, by the flow of what the picture is
 * about.
 */
export type ByFlow = 'flow' | 'flow back';

export function isByFlow(pace: Pace | ByFlow): pace is ByFlow {
  return typeof pace === 'string';
}

/** Whether time stands still. */
export function isStill(pace: Pace | ByFlow): boolean {
  return !isByFlow(pace) && compareSpans(pace, STILL) === 0;
}

/** Reads a pace, or one of the words that stand in place of it. */
export function paceOrFlow(pace: Reader<Pace>): Reader<Pace | ByFlow> {
  return (given) => {
    if (given.value === 'flow' || given.value === 'flow back') return given.value;
    return pace(given);
  };
}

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
