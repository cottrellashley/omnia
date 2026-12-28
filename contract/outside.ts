import type { Origin } from './descent.ts';
import type { PageName } from './pages.ts';
import type { Body, MapLayer, MapOnGlobe, Track } from './parts.ts';
import type { Carrier } from './places.ts';
import type { Thing } from './things.ts';
import type { ExactDate } from './time/dates.ts';
import type { Life } from './time/life.ts';

/**
 * What a parent holds of a child: enough to draw it as a mark or as a ball, to be lit and darkened by it, to point at
 * it and to choose it. Nothing more is asked for until the child is chosen and close. The cook makes it out of the
 * child, so that the two can never disagree.
 */
export interface Outside
  extends Pick<
    Thing,
    'id' | 'names' | 'life' | 'parent' | 'place' | 'frame' | 'material' | 'becomes' | 'rank'
  > {
  /** What it came from, which stands in for it before its start. */
  readonly cameFrom?: readonly Origin[];
  /** The ball that it is, and what the ball goes through. What is no body, such as a system or a town, has none. */
  readonly body?: Pick<Body, 'life' | 'fastLook' | 'phases'>;
  /** Where it has no ball: how far from its middle everything in it lies at most, in metres. */
  readonly reach?: number;
  /** How the line of its orbit is drawn, and when. */
  readonly track?: Pick<Track, 'look'> & { readonly life?: Life; readonly fastLook?: string };
  /** The maps on its ground. */
  readonly maps: readonly MapOutside[];
  /**
   * The page with the outsides of all that lies directly in it, where anything does. Its size is not given, because an
   * outside is itself in a page that is named by what it holds, and two machines may pack one page to two sizes. It is
   * never more than the limit for the first page of a thing just chosen.
   */
  readonly inside?: PageName;
}

/** What has to be known of a map to find its tiles. The outlines themselves are in the tiles. */
export interface MapOutside extends Pick<MapOnGlobe, 'name' | 'detail' | 'life' | 'fastLook' | 'plates'> {
  /** The finest level of its tiles. Nothing in the map is smaller than what that level shows. */
  readonly finest: number;
  readonly layers: readonly LayerOutside[];
}

export interface LayerOutside extends Omit<MapLayer, 'keys'> {
  /**
   * What carries anything in it: plates by their names, and `none` where something in it lies on no plate. Each has
   * tiles of its own, and nothing else has any.
   */
  readonly carriers: readonly Carrier[];
}

/** A child as the page of its parent holds it: its outside, and the coarse looks of its maps. */
export interface Child {
  readonly outside: Outside;
  readonly looks: readonly LookEntry[];
}

/**
 * The coarse look of one face of a map, in one layer. It is a grid of distances as a tile is, over a whole face, and
 * `LOOK_PIXELS` across. So a thing that was only just chosen has a true picture until its tiles have come.
 */
export interface LookEntry {
  readonly map: string;
  readonly layer: string;
  readonly plate?: string;
  readonly face: number;
  /** In order of date. A cut that names a grid gives its place among the grids of the page, counted from 0. */
  readonly cuts: readonly Cut<{ readonly grid: number }>[];
  /** The first instant that nothing here serves. */
  readonly end: ExactDate;
}

/**
 * What a piece of a layer shows from a date on: the grid that is named, or no grid, where an outline covers the whole
 * piece or nothing of the layer is in it. Such a piece reads as a grid with 255 or with 0 in every place.
 */
export type Cut<Grid> = CutStart & (Grid | { readonly whole: true } | { readonly nothing: true });

export interface CutStart {
  readonly from: ExactDate;
  /**
   * A cut holds until the next one. Where it blends, it goes over into what the next one shows instead, by the share
   * that the date has gone of the way there.
   */
  readonly blends?: true;
}
