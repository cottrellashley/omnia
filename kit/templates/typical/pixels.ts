import { GUTTER } from '../../../contract/grids.ts';
import { TILE_PIXELS, type Tile } from '../../../contract/tiles.ts';

/* Where a place lies on the tiles of a map, and what the pixels round it tell. */

/** Where a place lies on the tiles of one level: the face, and how far across and up on it, from 0 to 1. */
export interface OnFace {
  readonly face: number;
  readonly across: number;
  readonly up: number;
}

/** So many metres stand for a distance of which nobody knows how far it is. */
export const FAR = 1e9;

export function liesOn({ face, level, x, y }: Tile, on: OnFace): boolean {
  if (face !== on.face) return false;
  return Math.floor(on.across * 2 ** level) === x && Math.floor(on.up * 2 ** level) === y;
}

/** Where on a tile a place lies, in pixels from its left and its top. */
export function pixelIn(
  { level, x, y }: Tile,
  { across, up }: OnFace,
): readonly [right: number, down: number] {
  const many = 2 ** level;
  return [(across * many - x) * TILE_PIXELS, (1 - (up * many - y)) * TILE_PIXELS];
}

/** What stands between four numbers of a grid. Its rows run from the top down. */
export function readIn(
  numbers: Uint8Array,
  across: number,
  each: number,
  which: number,
  right: number,
  down: number,
): number {
  const [x, y] = [right + GUTTER - 0.5, down + GUTTER - 0.5].map((at) => {
    return Math.min(across - 1.001, Math.max(0, at));
  }) as [number, number];
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - left, y - top];
  const at = (each * (top * across + left) + which) as number;
  const [a, b] = [numbers[at] as number, numbers[at + each] as number];
  const [c, d] = [numbers[at + each * across] as number, numbers[at + each * (across + 1)] as number];
  const above = a + u * (b - a);
  return above + v * (c + u * (d - c) - above);
}
