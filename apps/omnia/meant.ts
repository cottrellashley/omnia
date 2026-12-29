import { compareSpans, type ExactDate, type Span, spanBetween } from '../../contract/time/dates.ts';
import type { ToDate } from '../../engine/act/actions.ts';
import type { Ages } from './ages.ts';

/*
 * What somebody means who picks a date by hand, by decision note D-0234. A pixel of the line of time stands for ages, a
 * year for each of its days, and nobody knows the hour of what took place a million years ago. So the page says with each
 * date how far off the one that is meant may lie. The engine then goes to one near by that shows the ground by daylight.
 */

const NONE: Span = { days: 0, nanoseconds: 0 };
/** Each of our worlds goes round its lamp in less. More would only move the date that the page tells. */
const MOST: Span = { days: 365_000, nanoseconds: 0 };

/** Goes to a date, to within a doubt. Without one it is that very instant. */
export function meant(date: ExactDate, doubt: Span = NONE): ToDate {
  if (compareSpans(doubt, NONE) <= 0) return { date };
  return { date, doubt: compareSpans(doubt, MOST) < 0 ? doubt : MOST };
}

/** Goes to the date at a place on the line of time, to within what one pixel holds. Either end of the line is that very date. */
export function meantOn(ages: Ages, share: number, aPixel: number): ToDate {
  const date = ages.dateAt(share);
  if (share <= 0 || share >= 1) return { date };
  return meant(date, spanBetween(date, ages.dateAt(share + aPixel)));
}
