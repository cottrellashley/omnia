import { GUTTER } from '../../contract/grids.ts';
import { TILE_PIXELS } from '../../contract/tiles.ts';
import { type AddRun, type Runs, runsOf } from './runs.ts';

/** How many of the four finer pixels in a coarser one have to be covered for it to be covered as well. */
const ENOUGH = 2;

const HALF = TILE_PIXELS / 2;

/**
 * A square of pixels from the four squares of the next finer level that lie in it: two at the bottom, from the left, and
 * then the two over them. One in which nothing is ever covered may be left out.
 */
export function coarserOf(quarters: readonly (Runs | undefined)[]): Runs {
  return runsOf(TILE_PIXELS * TILE_PIXELS, (pixel, add) => {
    const [column, row] = [pixel % TILE_PIXELS, Math.floor(pixel / TILE_PIXELS)];
    const quarter = quarters[(row < HALF ? 0 : 2) + (column < HALF ? 0 : 1)];
    if (!quarter) return;
    const first = 2 * (row % HALF) * TILE_PIXELS + 2 * (column % HALF);
    whereEnough(quarter, [first, first + 1, first + TILE_PIXELS, first + TILE_PIXELS + 1], add);
  });
}

/** When enough of some pixels are covered at once. */
function whereEnough({ starts, list }: Runs, pixels: readonly number[], add: AddRun): void {
  /** For each of them, the place in the list of the next date on which it changes, and where its runs end. */
  const next = pixels.map((pixel) => starts[pixel] as number);
  const ends = pixels.map((pixel) => starts[pixel + 1] as number);
  if (next.every((at, which) => at === ends[which])) return;
  let [covered, from] = [0, -1];
  for (;;) {
    let date = Number.POSITIVE_INFINITY;
    for (const [which, at] of next.entries()) {
      if (at < (ends[which] as number)) date = Math.min(date, list[at] as number);
    }
    if (date === Number.POSITIVE_INFINITY) return;
    for (const [which, at] of next.entries()) {
      if (at >= (ends[which] as number) || list[at] !== date) continue;
      // The runs of a pixel begin at even places after its first, and end at odd ones.
      covered += (at - (starts[pixels[which] as number] as number)) % 2 === 0 ? 1 : -1;
      next[which] = at + 1;
    }
    if (from < 0 && covered >= ENOUGH) from = date;
    else if (from >= 0 && covered < ENOUGH) {
      add(from, date);
      from = -1;
    }
  }
}

/** Finds the pixels of a square of the same level, so many squares to the right and up. */
export type Beside = (right: number, up: number) => Runs | undefined;

/**
 * The pixels of a tile with some of the ground round it, as its grid holds them: row by row from the top. What lies round
 * the tile comes from the squares beside it.
 */
export function withGutter(beside: Beside): Runs {
  const across = TILE_PIXELS + 2 * GUTTER;
  const held = [-1, 0, 1].map((up) => [-1, 0, 1].map((right) => beside(right, up)));
  return runsOf(across * across, (at, add) => {
    const column = (at % across) - GUTTER;
    const row = TILE_PIXELS - 1 + GUTTER - Math.floor(at / across);
    const [right, up] = [Math.floor(column / TILE_PIXELS), Math.floor(row / TILE_PIXELS)];
    const runs = held[up + 1]?.[right + 1];
    if (!runs) return;
    const pixel = (row - up * TILE_PIXELS) * TILE_PIXELS + (column - right * TILE_PIXELS);
    const end = runs.starts[pixel + 1] as number;
    for (let run = runs.starts[pixel] as number; run < end; run += 2) {
      add(runs.list[run] as number, runs.list[run + 1] as number);
    }
  });
}
