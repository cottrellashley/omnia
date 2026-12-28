import { levelFor, type Tile } from '../../contract/tiles.ts';
import type { Window } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { AxesSeen } from '../plan/plan.ts';
import { shareNear, showsAnyOf } from './circles.ts';
import type { LayerShown } from './layers.ts';
import { halvesOf } from './shares.ts';
import { type Among, cutOutOf, type Share, type Sight } from './tiles.ts';
import { inFull } from './widths.ts';

/*
 * How sharp a globe is read. What is drawn and what is asked for ahead both go by it, so nothing is asked for that no
 * picture draws.
 */

/** Where a globe lies in a picture, how large it is, and how it is seen there. */
export interface Placed extends Pick<Sight, 'at' | 'radius' | 'perspective'> {
  /** How wide the picture is at the side of the globe that faces the eye, as a share of its width at its middle. */
  readonly wide: number;
}

/** What a search says of a level of a globe, by the axes that its tiles are cut along. */
export type Search<Found> = (axes: AxesSeen, level: number) => Found;

/**
 * Layers that are cut along the same axes share the search. It leaves out every tile that is near nothing of any of them.
 * The edge of an outline is softer in the tile over it, so each quarter of a tile that is near counts too.
 */
export function searchOn<Found>(
  globe: Placed,
  layers: readonly LayerShown[],
  window: Window,
  look: (sight: Sight, level: number, among: Among) => Found,
): Search<Found> {
  const { at, radius, perspective } = globe;
  const [halves, most] = [halvesOf(window), mostTiles(window, perspective)];
  const cutOut = cutOutOf({ at, radius, perspective, halves });
  const alike = Map.groupBy(layers, ({ axes }) => axes);
  const known = new Map<AxesSeen, Map<number, Found>>(Array.from(alike.keys(), (axes) => [axes, new Map()]));
  return (axes, level) => {
    const before = known.get(axes)?.get(level);
    if (before !== undefined) return before;
    const near = (alike.get(axes) ?? [])
      .filter(({ circle }) => showsAnyOf(circle, axes, { ...globe, level }, halves))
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
    const found = look({ axes, at, radius, perspective, halves, cutOut }, level, { shareOf, most });
    known.get(axes)?.set(level, found);
    return found;
  };
}

/**
 * How many pixels of the tiles go along the short side of a picture. On a sharper screen the ground is no sharper than on
 * one that is so many pixels high (D-0092). The size at which colour is worked does not count, because it goes up and down
 * with the time that the chip has, and the tiles are not to come and go with it (D-0164).
 */
function tilePixelsIn({ across, down }: Window): number {
  return Math.min(across, down, limits.pictures.groundLevel.atMostPixels);
}

/** How large a pixel of a tile may be, in widths, at the side of a globe that faces the eye. */
export function pixelOn({ wide }: Pick<Placed, 'wide'>, window: Window): number {
  return wide / tilePixelsIn(window);
}

const { flat, deep, widthPixels, heightPixels } = limits.pictures.tilesOfLayer;

/**
 * How many tiles a layer may have at most in a picture. In a flat one that is as much ground as the chip is timed with. A
 * globe that has just filled a picture with depth needs more. Ground that is seen from above stays below it, and so does a
 * whole globe.
 */
function mostTiles(window: Window, perspective: number): number {
  const most = flat + (deep - flat) * (perspective / inFull());
  const { across, down } = window;
  const pixels = across * down * (tilePixelsIn(window) / Math.min(across, down)) ** 2;
  // The chip has to hold them all at once, however large the window is.
  return Math.min(deep, most * Math.max(1, pixels / (widthPixels * heightPixels)));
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
  let level = Math.min(levelFor(ball.radius, pixelOn(ball, window)), finest);
  while (level > 0 && !fits(level)) level -= 1;
  return level;
}
