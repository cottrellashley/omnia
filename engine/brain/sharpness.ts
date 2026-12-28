import { levelFor, type Tile } from '../../contract/tiles.ts';
import type { Window } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { AxesSeen } from '../plan/plan.ts';
import { nearTo, showsAnyOf } from './circles.ts';
import { quarterOf } from './entries.ts';
import type { LayerShown } from './layers.ts';
import { halvesOf } from './shares.ts';
import { type Sight, tilesUpTo } from './tiles.ts';

/*
 * How sharp a globe is read. What is drawn and what is asked for ahead both go by it, so nothing is asked for that no
 * picture draws.
 */

/** Where a globe lies in a picture, and how large it is there. */
type Placed = Pick<Sight, 'at' | 'radius'>;

/** The tiles of a level that a picture shows of a globe, by the axes that they are cut along. None where they are too many. */
export type Search = (axes: AxesSeen, level: number) => readonly Tile[] | undefined;

/**
 * Layers that are cut along the same axes share the search. It leaves out every tile that is near nothing of any of them.
 * The edge of an outline is softer in the tile over it, so each quarter of a tile that is near counts too.
 */
export function searchOn({ at, radius }: Placed, layers: readonly LayerShown[], window: Window): Search {
  const [halves, most] = [halvesOf(window), mostTiles(window)];
  const found: {
    readonly axes: AxesSeen;
    readonly level: number;
    readonly tiles: readonly Tile[] | undefined;
  }[] = [];
  return (axes, level) => {
    const known = found.find((one) => one.axes === axes && one.level === level);
    if (known) return known.tiles;
    const near = layers
      .filter((one) => one.axes === axes && showsAnyOf(one.circle, axes, { at, radius, level }, halves))
      .map(({ circle }) => nearTo(circle));
    const isNearAny = (tile: Tile) => near.some((isNear) => isNear(tile));
    const goesInto = (tile: Tile) => isNearAny(quarterOf(tile) ?? tile);
    const tiles = near.length === 0 ? [] : tilesUpTo({ axes, at, radius, halves }, level, most, goesInto);
    found.push({ axes, level, tiles });
    return tiles;
  };
}

/** How large a pixel is at which colour is worked, in widths. */
export function pixelIn({ quality: { across, down } }: Window): number {
  return 1 / Math.min(across, down);
}

const { trials, time } = limits;

/**
 * How many tiles a layer may have at most in a picture: as much ground as the chip is timed with, and more only where the
 * picture is larger than that of the limit. Ground that is seen from above stays below it, and so does a whole globe.
 */
function mostTiles({ quality: { across, down } }: Window): number {
  return (
    trials.heights.tiles * Math.max(1, (across * down) / (time.chip.widthPixels * time.chip.heightPixels))
  );
}

/**
 * The finest level that a globe is read at: as sharp as the picture, as long as no layer has too many tiles at that. Near
 * the edge of a large globe the tiles lie almost on edge to the eye, and a sharp level has thousands of them there.
 */
export function levelThatFits(
  ball: Placed,
  layers: readonly LayerShown[],
  window: Window,
  tilesOf = searchOn(ball, layers, window),
): number {
  const fits = (level: number) => {
    return layers.every(({ axes, map }) => tilesOf(axes, Math.min(level, map.finest)));
  };
  const finest = Math.max(...layers.map(({ map }) => map.finest));
  let level = Math.min(levelFor(ball.radius, pixelIn(window)), finest);
  while (level > 0 && !fits(level)) level -= 1;
  return level;
}
