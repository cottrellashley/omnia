import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf, dot } from '../../contract/directions.ts';
import { GUTTER } from '../../contract/grids.ts';
import type { Circle } from '../../contract/outside.ts';
import { type Direction, directionIn, FACES, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { AxesSeen, Spot } from '../plan/plan.ts';
import { horizonOf } from './perspective.ts';
import { type Halves, isInPicture } from './shares.ts';
import type { Share } from './tiles.ts';
import { outOf, plus, times } from './vectors.ts';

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

/** Down to this level the middle of each tile is worked out once. Every picture asks for it, for each plate anew. */
const REMEMBERED = 5;
const MIDDLES: (Direction | undefined)[] = Array.from({ length: placesUpTo(REMEMBERED + 1) });

/** How many tiles there are at all the levels before one. */
function placesUpTo(level: number): number {
  return (FACES.length * (4 ** level - 1)) / 3;
}

function middleOfTile(tile: Tile): Direction {
  const { face, level, x, y } = tile;
  if (level > REMEMBERED) return directionIn(tile, 0.5, 0.5);
  const across = 2 ** level;
  const place = placesUpTo(level) + (face * across + y) * across + x;
  const known = MIDDLES[place] ?? directionIn(tile, 0.5, 0.5);
  MIDDLES[place] = known;
  return known;
}

/** What has been worked out for the circles of the pages that are held. They are the same in every picture. */
const MIDDLES_OF_CIRCLES = new WeakMap<Circle, Direction>();
const SHARES = new WeakMap<Circle, (tile: Tile) => Share>();

function middleOfCircle(circle: Circle): Direction {
  const known = MIDDLES_OF_CIRCLES.get(circle) ?? directionOf(circle.middle);
  MIDDLES_OF_CIRCLES.set(circle, known);
  return known;
}

/**
 * Says how much of each tile can show anything of what keeps within a circle. Where it is all of it, every tile that lies in
 * it can as well. Without a circle, it is all of every tile.
 */
export function shareNear(circle: Circle | undefined): (tile: Tile) => Share {
  if (!circle) return () => 'all';
  const known = SHARES.get(circle) ?? shareOfEach(circle);
  SHARES.set(circle, known);
  return known;
}

function shareOfEach(circle: Circle): (tile: Tile) => Share {
  const middle = middleOfCircle(circle);
  /** The cosines of the furthest that the middle of a tile may lie from the middle of the circle, by level. */
  const forSome: number[] = [];
  const forAll: number[] = [];
  return (tile) => {
    const { level } = tile;
    forSome[level] ??= cosineOf(circle.degrees + (HALF_ACROSS + BESIDE) / 2 ** level) - ROUNDED;
    forAll[level] ??= cosineOf(circle.degrees - HALF_ACROSS / 2 ** level) + ROUNDED;
    const nearness = dot(middleOfTile(tile), middle);
    if (nearness < forSome[level]) return 'none';
    return nearness > forAll[level] ? 'all' : 'some';
  };
}

/** Says of each tile whether it can show anything of what keeps within a circle. Without a circle, every tile can. */
export function nearTo(circle: Circle | undefined): (tile: Tile) => boolean {
  const shareOf = shareNear(circle);
  return (tile) => shareOf(tile) !== 'none';
}

/** Whether a place lies further outside of a circle than so many degrees. Without a circle, none does. */
export function isBeside(circle: Circle | undefined, way: Direction, degrees: number): boolean {
  return circle !== undefined && dot(way, middleOfCircle(circle)) < cosineOf(circle.degrees + degrees);
}

/** How a globe lies in a picture and is seen there, and the level that its tiles are drawn at. */
interface GlobeSeen {
  readonly at: Spot;
  readonly radius: number;
  readonly perspective: number;
  readonly level: number;
}

/**
 * Whether a tile that a picture shows any part of can show anything of what keeps within a circle. The tiles over those of
 * its level count as well, because the picture mixes the two. Without a circle, it always can.
 */
export function showsAnyOf(
  circle: Circle | undefined,
  axes: AxesSeen,
  { at, radius, perspective, level }: GlobeSeen,
  halves: Halves,
): boolean {
  if (!circle) return true;
  const reach = circle.degrees + (2 * HALF_ACROSS + BESIDE) / 2 ** Math.max(0, level - 1);
  if (reach >= 90) return true;
  const [sine, cosine] = sineAndCosine(reach);
  const middle = outOf(axes, middleOfCircle(circle));
  // The horizon lies so far from the place that the eye stands over, as a cosine. All of the circle may lie beyond it.
  const { along, least } = horizonOf({ width: 1, perspective }, at, radius);
  if (dot(middle, along) < cosine * least - sine * Math.sqrt(Math.max(0, 1 - least * least))) return false;
  // The ball round everything that lies in the circle has its middle under that of the circle.
  const under = plus(at, times(radius * cosine, middle));
  return isInPicture(under, radius * sine, halves, perspective);
}

/** The cosine of an angle that is half a turn at most. Nothing lies as near as less than 0 degrees. */
function cosineOf(degrees: number): number {
  if (degrees < 0) return Number.POSITIVE_INFINITY;
  return degrees >= 180 ? -1 : sineAndCosine(degrees)[1];
}
