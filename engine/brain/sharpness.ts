import { levelFor, type Tile } from '../../contract/tiles.ts';
import type { Window } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { AxesSeen } from '../plan/plan.ts';
import { shareNear, showsAnyOf } from './circles.ts';
import type { LayerShown } from './layers.ts';
import { halvesOf } from './shares.ts';
import type { Among, Share, Sight } from './tiles.ts';

/*
 * How sharp a globe is read. What is drawn and what is asked for ahead both go by it, so nothing is asked for that no
 * picture draws.
 */

/** Where a globe lies in a picture, and how large it is there. */
type Placed = Pick<Sight, 'at' | 'radius'>;

/** What a search says of a level of a globe, by the axes that its tiles are cut along. */
export type Search<Found> = (axes: AxesSeen, level: number) => Found;

/**
 * Layers that are cut along the same axes share the search. It leaves out every tile that is near nothing of any of them.
 * The edge of an outline is softer in the tile over it, so each quarter of a tile that is near counts too.
 */
export function searchOn<Found>(
  { at, radius }: Placed,
  layers: readonly LayerShown[],
  window: Window,
  look: (sight: Sight, level: number, among: Among) => Found,
): Search<Found> {
  const [halves, most] = [halvesOf(window), mostTiles(window)];
  const known: { readonly axes: AxesSeen; readonly level: number; readonly found: Found }[] = [];
  return (axes, level) => {
    const before = known.find((one) => one.axes === axes && one.level === level);
    if (before) return before.found;
    const near = layers
      .filter((one) => one.axes === axes && showsAnyOf(one.circle, axes, { at, radius, level }, halves))
      .map(({ circle }) => shareNear(circle));
    const shareOf = (tile: Tile): Share => {
      let share: Share = 'none';
      for (const one of near) {
        const own = one(tile);
        if (own === 'all') return own;
        if (own === 'some') share = own;
      }
      return share;
    };
    const found = look({ axes, at, radius, halves }, level, { shareOf, most });
    known.push({ axes, level, found });
    return found;
  };
}

/** However large a window is, no layer has more tiles than this in a picture. The chip has to hold them all at once. */
const MOST_HELD = 200;

/** A window with no more pixels than this along its short side gets a pixel of a tile for each of its own. */
const ENOUGH = limits.time.chip.heightPixels;

/**
 * How many pixels of the tiles go along the short side of a picture. In a larger window one of them may cover two of the
 * screen in each direction (D-0092). The size at which colour is worked does not count, because it goes up and down with
 * the time that the chip has, and the tiles are not to come and go with it.
 */
function tilePixelsIn({ across, down }: Window): number {
  const short = Math.min(across, down);
  return Math.max(Math.min(short, ENOUGH), short / 2);
}

/** How large a pixel of a tile may be, in widths. */
export function pixelIn(window: Window): number {
  return 1 / tilePixelsIn(window);
}

const { trials, time } = limits;

/**
 * How many tiles a layer may have at most in a picture: as much ground as the chip is timed with, and more only where the
 * picture is larger than that of the limit. Ground that is seen from above stays below it, and so does a whole globe.
 */
function mostTiles(window: Window): number {
  const { across, down } = window;
  const pixels = across * down * (tilePixelsIn(window) / Math.min(across, down)) ** 2;
  const share = pixels / (time.chip.widthPixels * time.chip.heightPixels);
  return Math.min(MOST_HELD, trials.heights.tiles * Math.max(1, share));
}

/**
 * The finest level that a globe is read at: as sharp as the picture, as long as no layer has too many tiles at that. Near
 * the edge of a large globe the tiles lie almost on edge to the eye, and a sharp level has thousands of them there.
 */
export function levelThatFits(
  ball: Placed,
  layers: readonly LayerShown[],
  window: Window,
  search: Search<unknown>,
): number {
  const fits = (level: number) => {
    return layers.every(({ axes, map }) => search(axes, Math.min(level, map.finest)));
  };
  const finest = Math.max(...layers.map(({ map }) => map.finest));
  let level = Math.min(levelFor(ball.radius, pixelIn(window)), finest);
  while (level > 0 && !fits(level)) level -= 1;
  return level;
}
