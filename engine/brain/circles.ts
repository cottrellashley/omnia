import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf, dot } from '../../contract/directions.ts';
import { GUTTER } from '../../contract/grids.ts';
import type { Circle } from '../../contract/outside.ts';
import { directionIn, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { AxesSeen, Spot } from '../plan/plan.ts';
import { type Halves, isInPicture } from './shares.ts';
import { outOf } from './vectors.ts';

/*
 * What a plate carries keeps within a circle on the ground, and so does what no plate carries. A tile that lies far enough
 * outside of the circle shows nothing on any date. So nobody has to ask the directory about it.
 */

/** No corner of a tile lies further from its middle than this at level 0, in degrees, and half as far at each level on. */
const HALF_ACROSS = 45 * Math.SQRT2;

/**
 * How far beside a tile an outline can lie that the tile still tells of, in degrees at level 0. It is 16 pixels from the
 * furthest pixel of its grid, and that has some beyond each side of the tile.
 */
const BESIDE = ((16 + GUTTER * Math.SQRT2) * 90) / TILE_PIXELS;

/** What is rounded off may not take a tile away. As a cosine it is far less than the width of any tile. */
const ROUNDED = 1e-14;

/** Says of each tile whether it can show anything of what keeps within a circle. Without a circle, every tile can. */
export function nearTo(circle: Circle | undefined): (tile: Tile) => boolean {
  if (!circle) return () => true;
  const middle = directionOf(circle.middle);
  /** The cosine of the furthest that the middle of a tile may lie from the middle of the circle, by level. */
  const least: number[] = [];
  return (tile) => {
    const { level } = tile;
    least[level] ??= cosineOf(circle.degrees + (HALF_ACROSS + BESIDE) / 2 ** level);
    return dot(directionIn(tile, 0.5, 0.5), middle) >= least[level] - ROUNDED;
  };
}

/** How a globe lies in a picture, and the level that its tiles are drawn at. */
interface GlobeSeen {
  readonly at: Spot;
  readonly radius: number;
  readonly level: number;
}

/**
 * Whether a tile that a picture shows any part of can show anything of what keeps within a circle. The tiles over those of
 * its level count as well, because the picture mixes the two. Without a circle, it always can.
 */
export function showsAnyOf(
  circle: Circle | undefined,
  axes: AxesSeen,
  { at, radius, level }: GlobeSeen,
  halves: Halves,
): boolean {
  if (!circle) return true;
  const reach = circle.degrees + (2 * HALF_ACROSS + BESIDE) / 2 ** Math.max(0, level - 1);
  if (reach >= 90) return true;
  const [sine, cosine] = sineAndCosine(reach);
  const [right, up, toEye] = outOf(axes, directionOf(circle.middle));
  // All of it lies on the far side.
  if (toEye < -sine) return false;
  // The ball round everything that lies in the circle has its middle under that of the circle.
  const under = radius * cosine;
  return isInPicture([at[0] + under * right, at[1] + under * up, 0], radius * sine, halves);
}

/** The cosine of an angle that is half a turn at most. */
function cosineOf(degrees: number): number {
  return degrees >= 180 ? -1 : sineAndCosine(degrees)[1];
}
