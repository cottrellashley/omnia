import type { MapShape } from './parts.ts';
import type { ExactDate } from './time/dates.ts';

/**
 * The outlines of one layer of a map, whole. Whoever has to know which plate lies under a place asks for them, because no
 * tile can tell. A tile shows one plate, and only as finely as its level. Where two outlines lie over each other, the
 * first of them counts.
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
