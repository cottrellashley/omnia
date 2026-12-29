import { cross, dot } from '../../../contract/directions.ts';
import type { Offset } from '../../../contract/plane.ts';
import { type Direction, directionIn, FACES, type Face, type Tile } from '../../../contract/tiles.ts';
import type { Typical } from '../../../contract/typical.ts';
import { type HeightAt, hillsOf } from './hills.ts';

/*
 * Where a place of a tile lies on its ball, and how high.
 */

/** How much of a place each kind of ground has, in the order of the rules. They add up to 1. */
export type SharesAt = (way: Direction) => readonly number[];

/** A ball with its rules, and how much each kind has of every place on it at some date. */
export interface GroundToMake {
  readonly rules: Typical;
  /** The radius of the ball in metres. */
  readonly radius: number;
  readonly sharesAt: SharesAt;
}

/** The height of the ground at a way from the middle of its ball, as far as places that are so far apart can tell it. */
export function heightsOn({ rules, radius, sharesAt }: GroundToMake, apart = 0): (way: Direction) => number {
  const hills = rules.kinds.map((_, which): HeightAt => hillsOf(rules, which, apart));
  return (way) => {
    let height = 0;
    for (const [which, share] of sharesAt(way).entries()) {
      if (share === 0) continue;
      const [x, y, z] = way;
      height += share * (hills[which] as HeightAt)(radius * x, radius * y, radius * z);
    }
    return height;
  };
}

/** A sheet that touches a ball in one place of a tile, and lies there as a stay does that is not turned. */
export interface Sheet {
  readonly way: Direction;
  /** Where on the sheet another way from the middle of the ball lies, in metres to the right and ahead. */
  readonly offsetOf: (way: Direction) => Offset;
}

export function sheetAt(tile: Tile, across: number, up: number, radius: number): Sheet {
  const way = directionIn(tile, across, up);
  const [x, y, z] = cross((FACES[tile.face] as Face).up, way);
  const length = Math.sqrt(x * x + y * y + z * z);
  const right: Direction = [x / length, y / length, z / length];
  const ahead = cross(way, right);
  return { way, offsetOf: (other) => [radius * dot(other, right), radius * dot(other, ahead)] };
}
