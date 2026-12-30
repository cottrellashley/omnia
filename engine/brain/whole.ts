import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Ruler } from '../../contract/release.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { sizeAt } from './fixed.ts';
import { wayTo } from './tree.ts';

/*
 * Where the ruler ends on a date, and what that makes of the width of a view, by decision note D-0192.
 *
 * The root of the tree is the whole, and nothing lies outside of it. Where it grows, it was once far smaller than the ruler
 * is long. A picture as wide as the ruler would have shown nothing of it then. So on each date the ruler ends where the
 * whole is as large in the picture as at the end of the ruler of the release.
 */

const { standsForPartOf, standsForDoublings, slowsForDoublings, goesAlongWithin } = limits.pictures.whole;

/** Where the ruler ends on a date, in metres. */
export function widestOn(known: Known, chosen: Id, date: ExactDate): number {
  const whole = wayTo(known, chosen)?.[0];
  const { largest } = known.release.ruler;
  return whole?.growth ? largest * (roomFor(whole, date) / boundsOf(whole.growth).largest) : largest;
}

/** The widths that follow the expansion. Until the first branch opens these are the
 * only framings of the one available subject, both for a gesture and for the page. */
export function wholeRuler(known: Known, { chosen, date }: View): Ruler {
  const largest = widestOn(known, chosen, date);
  return { largest, smallest: Math.max(known.release.ruler.smallest, largest / goesAlongWithin) };
}

/**
 * How large the whole is on a date, or how large it is soon. At the start of its growth it swells in a picture that stands
 * still, until it fills as much of that as it ever does. From then on the picture goes along with it. It does not begin to
 * do so all at once, or the whole would stop dead in the picture.
 */
export function roomFor(whole: Outside, date: ExactDate): number {
  const { growth } = whole;
  if (!growth) return sizeAt(whole, date);
  const size = sizeAt(whole, date);
  const { least, largest } = boundsOf(growth);
  // In doublings. One that begins far smaller than a pixel would be lost from sight for most of the first part of its growth.
  const swells = Math.min(standsForDoublings, Math.log2(largest / least) / standsForPartOf);
  const stands = least * 2 ** swells;
  const slows = Math.min(slowsForDoublings, swells);
  const past = Math.log2(size / stands);
  if (past <= -slows) return stands;
  if (past >= slows) return size;
  // In between it takes up the growth evenly: none of it at first, half of it in the middle, and all of it at last.
  return stands * 2 ** ((past + slows) ** 2 / (4 * slows));
}

type History = NonNullable<Outside['growth']>;
interface Bounds {
  readonly least: number;
  readonly largest: number;
}

// A page holds one immutable history. Replacing the page gives a new history and new bounds.
const bounds = new WeakMap<History, Bounds>();

function boundsOf(history: History): Bounds {
  const kept = bounds.get(history);
  if (kept) return kept;
  let least = Infinity;
  let largest = -Infinity;
  for (const { metres } of history.sizes) {
    least = Math.min(least, metres);
    largest = Math.max(largest, metres);
  }
  const range = { least, largest };
  bounds.set(history, range);
  return range;
}

/** How wide a view is on a date. */
export interface Wide {
  readonly width: number;
  /** How wide it is on a date on which the whole is at its largest, where that is not the same. */
  readonly inFull?: number;
}

/**
 * How wide a view is once its date has moved. A width in metres stays what it is. Two things come before that.
 *
 * Close to the end of the ruler a view goes along with the whole: it goes on showing as large a part of it. And where the
 * whole was too small for a view, that shows as much of it as lies closest to the end without going along. Coming back it
 * has its own width again, because `inFull` goes with it on the way.
 */
export function wideOn(
  known: Known,
  { chosen, width, date }: Pick<View, 'chosen' | 'width' | 'date'>,
  to: ExactDate,
  inFull?: number,
): Wide {
  const { largest } = known.release.ruler;
  const [here, there] = [date, to].map((date) => widestOn(known, chosen, date)) as [number, number];
  const isHere = compareDates(date, to) === 0;
  if (width <= here && (isHere || (here === largest && there === largest))) return asWide(width, inFull);
  // Take the fraction first. At the exact inner edge multiplying by the ratio of
  // two enormous widths can round down and turn an expanding view into a local one.
  const own = inFull ?? (goesAlong(width, here) ? Math.min(largest, (width / here) * largest) : width);
  return asWide(
    goesAlong(own, largest) ? (own / largest) * there : Math.min(own, there / goesAlongWithin),
    own,
  );
}

/** Whether a width lies so close to an end of the ruler that it goes along with that. */
export function goesAlong(width: number, widest: number): boolean {
  return width * goesAlongWithin >= widest;
}

function asWide(width: number, inFull: number | undefined): Wide {
  return inFull === undefined || inFull === width ? { width } : { width, inFull };
}
