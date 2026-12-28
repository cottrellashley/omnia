import type { PageName } from './pages.ts';
import type { ExactDate } from './time/dates.ts';
import { notchAt } from './time/notches.ts';

/*
 * The coarse look of a map on dates that lie too far back for the page of the parent.
 *
 * A parent holds the coarse look of each map on its children, so that a thing just chosen has a true picture. Where a map
 * changes on many dates, one page has no room for its look on all of them. Then the parent holds the last ones, up to the
 * present or to the end of the map. Pages of their own hold the look on all dates before that.
 *
 * Time can run so fast that such a page would be over before it came. So the same dates are also told with half of their
 * keys, with half of those, and so on, as tiles are at each level in time. Then fewer pages are enough.
 */

/** The pages with the coarse look of a map on all dates before those that the page of the parent holds. */
export interface EarlierLooks {
  /** The map, by its name. */
  readonly map: string;
  /** The first date on which the page of the parent speaks of it. */
  readonly until: ExactDate;
  /** By level in time. The first has every key, and each further one half as many. In the last, one page tells all. */
  readonly levels: readonly (readonly LooksLink[])[];
}

/** The page with the coarse look of a map from a date on. It serves until the next one starts. */
export interface LooksLink {
  readonly from: ExactDate;
  readonly page: PageName;
}

/** A page with the coarse look of a map, and the dates that it is there for. Where it is the last one, it has no end. */
export interface LooksDuring extends LooksLink {
  readonly to?: ExactDate;
}

/**
 * Out of the pages of one level in time, the one for a date before the parent speaks. The first also serves for all dates
 * before it.
 */
export function pageOfLooksAt(links: readonly LooksLink[], date: ExactDate): LooksDuring | undefined {
  const starts = links.map(({ from }) => from);
  const at = Math.max(0, notchAt(starts, date));
  const [link, next] = [links[at], links[at + 1]];
  return link && { ...link, ...(next && { to: next.from }) };
}
