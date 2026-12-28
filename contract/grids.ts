import type { Checked } from './checked.ts';
import { TILE_PIXELS } from './tiles.ts';

/*
 * A grid of distances says how far the ground under each pixel of a tile lies from the nearest outline of a layer.
 *
 * Distances can be enlarged, and one grid can go over into another, and the outline between them stays clean. Were each
 * number the share of its pixel that lies inside, neither would hold.
 *
 * A distance is measured along the ground, in pixels of the level. Such a pixel is one angle, wherever it lies on the
 * globe: a quarter of the way round, shared out over all the pixels across a face. So two tiles that meet say the same
 * of the ground that both of them hold. A distance is more than 0 inside an outline, and less than 0 outside all of
 * them. Where two outlines share an edge, the ground on both sides is inside, and the distance still falls to 0 there.
 *
 * The rows run from the top down, and each runs from the left. The middle of the first pixel of a tile lies half a
 * pixel from its left and from its top.
 */

/** How many pixels of the ground round it a grid holds on every side, so that it can be read smoothly up to its edge. */
export const GUTTER = 4;

/** How many pixels a whole face is across in the coarse look that a parent holds of a child. */
export const LOOK_PIXELS = 64;

/** How many steps a number takes for one pixel. So the distance that it stands for is never more than 1/16 pixel off. */
export const STEPS_A_PIXEL = 8;

/** The numbers in one row of a grid, and the rows in it, for a square of so many pixels. */
export function acrossGrid(pixels: number): number {
  return pixels + 2 * GUTTER;
}

/** All the numbers of the grid of a tile, and of a face in a look. Each is one byte. */
export const NUMBERS_IN_TILE = acrossGrid(TILE_PIXELS) ** 2;
export const NUMBERS_IN_LOOK = acrossGrid(LOOK_PIXELS) ** 2;

/**
 * The distance that a number in a grid stands for, in pixels. From 128 up lies inside. The two ends, 0 and 255, stand
 * for every distance beyond them as well.
 */
export function distanceOf(number: number): number {
  return (number - 127.5) / STEPS_A_PIXEL;
}

/**
 * Writes a grid as a page holds it. In each row the first number stands as it is, and every other as what it adds to
 * the one on its left, counted on from 0 after 255. Distances change evenly, so this packs to less than half.
 */
export function asDifferences(grid: Uint8Array, across: number): Uint8Array<ArrayBuffer> {
  const written = new Uint8Array(grid.length);
  let left = 0;
  for (let at = 0; at < grid.length; at += 1) {
    const number = grid[at] as number;
    // A byte holds no more than 255, and goes on from 0 by itself.
    written[at] = at % across === 0 ? number : number - left;
    left = number;
  }
  return written;
}

/** Reads a grid out of a page. */
export function fromDifferences(written: Uint8Array, across: number): Uint8Array<ArrayBuffer> {
  const grid = new Uint8Array(written.length);
  let left = 0;
  for (let at = 0; at < written.length; at += 1) {
    left = at % across === 0 ? (written[at] as number) : (left + (written[at] as number)) & 255;
    grid[at] = left;
  }
  return grid;
}

/** Cuts the data of a page into its grids, each a copy of its own that can be handed to another thread. */
export function gridsIn(data: Uint8Array, count: number, pixels: number): Checked<Uint8Array<ArrayBuffer>[]> {
  const across = acrossGrid(pixels);
  const each = across * across;
  if (data.length !== count * each) {
    const fault = `This page should hold ${count} grids of ${each} bytes, and it holds ${data.length} bytes.`;
    return { fault };
  }
  return {
    value: Array.from({ length: count }, (_, at) => {
      return fromDifferences(data.subarray(at * each, (at + 1) * each), across);
    }),
  };
}
