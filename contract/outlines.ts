import type { MapOutside } from './outside.ts';
import type { PageName } from './pages.ts';
import type { MapShape } from './parts.ts';
import type { ExactDate } from './time/dates.ts';
import { notchAt } from './time/notches.ts';

/**
 * The outlines of one layer of a map, whole. Whoever has to know which plate lies under a place, or what the ground is made
 * of there, asks for them, because no tile can tell. A tile shows one plate, and only as finely as its level. Where two
 * outlines lie over each other, the first of them counts.
 */
export interface LayerOutlines {
  readonly layer: string;
  /** In order of date. Each holds until the next one, and the last for as long as the map is there. */
  readonly keys: readonly OutlinesFrom[];
}

/** What a layer shows from a date on. */
export interface OutlinesFrom {
  readonly from: ExactDate;
  /** In the order of the recipe. Each is given as the globe lies when its plate has turned by 0. */
  readonly shapes: readonly MapShape[];
}

/** The page with the outlines of a map from a date on. It serves until the next one starts, or the map is gone. */
export interface OutlinesLink {
  readonly from: ExactDate;
  readonly page: PageName;
}

/**
 * The page that tells which plate lies under a place at a date, and what the ground is made of there. It holds what each
 * layer shows from its own date on, and every later key up to the next page. Where the keys of a layer go over into each
 * other, it holds the one after that as well. A layer that is shown only when asked is not on it. Of the others it holds
 * those that move, and those that say what they are made of. A map without any of these has none.
 */
export function pageOfOutlinesAt(
  { outlines = [] }: Pick<MapOutside, 'outlines'>,
  date: ExactDate,
): PageName | undefined {
  const starts = outlines.map(({ from }) => from);
  return outlines[notchAt(starts, date)]?.page;
}
