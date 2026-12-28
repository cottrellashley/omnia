import type { PageLink } from './pages.ts';
import type { MapLayer, MapOnGlobe, Phase, Track } from './parts.ts';
import type { Thing } from './things.ts';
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
  /** The ball that it is, and what the ball goes through. What is no body, such as a system or a town, has none. */
  readonly phases: readonly Phase[];
  /** Where it has no ball: how far from its middle everything in it lies at most, in metres. */
  readonly reach?: number;
  /** How the line of its orbit is drawn, and when. */
  readonly track?: { readonly look: Track['look']; readonly life?: Life };
  /** The maps on its ground. */
  readonly maps: readonly MapOutside[];
  /** The page with the outsides of all that lies directly in it, where anything does. */
  readonly inside?: PageLink;
}

/** What has to be known of a map to find its tiles. The outlines themselves are in the tiles. */
export interface MapOutside extends Pick<MapOnGlobe, 'name' | 'detail' | 'life' | 'plates'> {
  readonly layers: readonly Omit<MapLayer, 'keys'>[];
}
