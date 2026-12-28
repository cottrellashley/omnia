import { dot } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt, degreesOf, type Offset } from '../../contract/plane.ts';
import { type Direction, FACES, type Face, pixelAt, TILE_PIXELS } from '../../contract/tiles.ts';
import { tangentAlong } from '../globe/square.ts';

/*
 * How a flat sheet of ground lies on a face of the globe, pixel by pixel.
 *
 * The pixels of a face are counted from its left and from its bottom. They go on past its edges for a little, because the
 * grid of a tile holds some of the ground round it. The way through each of those comes out on the flat side of the cube
 * as well, further out.
 */

/** The pixels of one face at one level. */
export interface PixelsOfFace {
  readonly face: number;
  readonly level: number;
  /** How many there are across the face, and how many past each of its edges can still be asked for. */
  readonly across: number;
  readonly beyond: number;
  /** The radius of the ball, and the size of a pixel in the middle of the face, in metres. */
  readonly radius: number;
  readonly pixel: number;
}

/** So much of a face lies past its edge in the grid of a tile that is a whole face. No other grid reaches further. */
const PAST_THE_EDGE = 4 / TILE_PIXELS;

/** `further` pixels can be asked for beyond those that any grid holds. */
export function pixelsOf(face: number, level: number, radius: number, further: number): PixelsOfFace {
  const across = TILE_PIXELS * 2 ** level;
  const beyond = across * PAST_THE_EDGE + further;
  return { face, level, across, beyond, radius, pixel: pixelAt(radius, level) };
}

/** Where the way through the middle of a pixel comes out on the side of the cube, which is 1 away. */
export function tangentOf({ across }: PixelsOfFace, at: number): number {
  return tangentAlong((at + 0.5) / across);
}

/**
 * East, north and up on a sheet, as they are seen from in front of a face. Each says how far it goes toward the middle of
 * the face, to its right and to its top.
 */
export interface Lie {
  readonly east: Direction;
  readonly north: Direction;
  readonly up: Direction;
}

export function lieOf(middle: Pair, face: number): Lie {
  const { middle: toward, right, up: top } = FACES[face] as Face;
  const { east, north, up } = compassAt(middle);
  const seen = (axis: Direction): Direction => [dot(axis, toward), dot(axis, right), dot(axis, top)];
  return { east: seen(east), north: seen(north), up: seen(up) };
}

/** Where the way through a point on the side of the cube comes through a sheet, in metres from the middle of the sheet. */
export function placeOn({ east, north, up }: Lie, u: number, v: number, radius: number): Offset {
  const depth = up[0] + u * up[1] + v * up[2];
  const [e, n] = [east[0] + u * east[1] + v * east[2], north[0] + u * north[1] + v * north[2]];
  return [(radius * e) / depth, (radius * n) / depth];
}

/** Some pixels of a face, from a first one up to one that no longer belongs to them, both ways. */
export interface Box {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}

/** What lies so far aside that a face is seen no steeper than this lies past every pixel of it. It is a cosine. */
const ASIDE = 0.4;

/**
 * All the pixels whose middles can lie on a plan, or no more than so many metres from it. There can be some more in it.
 * There is none where the plan lies on another face.
 */
export function boxOf(
  pixels: PixelsOfFace,
  lie: Lie,
  outline: readonly Offset[],
  reach: number,
): Box | undefined {
  const [easts, norths] = [outline.map(([east]) => east), outline.map(([, north]) => north)];
  const { across, beyond, radius } = pixels;
  const [columns, rows]: [number[], number[]] = [[], []];
  // What is straight on the sheet is straight on the side of the cube. So the box round the four corners holds all.
  for (const east of [Math.min(...easts) - reach, Math.max(...easts) + reach]) {
    for (const north of [Math.min(...norths) - reach, Math.max(...norths) + reach]) {
      const along = (axis: 0 | 1 | 2) => {
        return lie.up[axis] + (east * lie.east[axis] + north * lie.north[axis]) / radius;
      };
      const depth = along(0);
      if (depth < ASIDE) return undefined;
      columns.push((degreesOf(along(1), depth) / 90 + 0.5) * across);
      rows.push((degreesOf(along(2), depth) / 90 + 0.5) * across);
    }
  }
  // One pixel more on every side, so that nothing hangs on how these numbers are rounded.
  const from = (places: readonly number[]) => Math.max(-beyond, Math.floor(Math.min(...places)) - 1);
  const to = (places: readonly number[]) => Math.min(across + beyond, Math.ceil(Math.max(...places)) + 1);
  const box = { left: from(columns), right: to(columns), bottom: from(rows), top: to(rows) };
  return box.left < box.right && box.bottom < box.top ? box : undefined;
}
