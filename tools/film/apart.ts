import type { PNG } from 'pngjs';

/** How many cells a picture is brought down to, so that a point of light counts for little. */
const [ACROSS, DOWN] = [40, 30] as const;

/**
 * How far two pictures of a zoom are apart once the zoom itself is taken out, in steps of 255. The picture before is
 * looked at as it is, and once more `larger` times larger, as wide as this one. The smaller of the two counts.
 * `filmInPage` in `in-page.ts` works out the same in a page, where a picture lies on a canvas and in no file.
 */
export function stepBetween(before: PNG, after: PNG, larger: number): number {
  const here = cellsOf(after, 1);
  return Math.min(apart(here, cellsOf(before, 1)), apart(here, cellsOf(before, larger)));
}

/** The mean red, green and blue of each cell of a picture that is seen so many times larger. */
function cellsOf({ width, height, data }: PNG, larger: number): number[] {
  /** The pixel at which a cell begins along one side of the picture. None lies beyond its edge. */
  const begins = (cell: number, cells: number, pixels: number) =>
    Math.min(pixels, Math.max(0, Math.round((0.5 + (cell / cells - 0.5) / larger) * pixels)));
  return Array.from({ length: 3 * ACROSS * DOWN }, (_, at) => {
    const [row, column] = [Math.floor(at / 3 / ACROSS), Math.floor(at / 3) % ACROSS];
    const [top, bottom] = [begins(row, DOWN, height), begins(row + 1, DOWN, height)];
    const [left, right] = [begins(column, ACROSS, width), begins(column + 1, ACROSS, width)];
    let sum = 0;
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) sum += data[4 * (y * width + x) + (at % 3)] ?? 0;
    }
    return sum / Math.max(1, (bottom - top) * (right - left));
  });
}

function apart(one: readonly number[], other: readonly number[]): number {
  return one.reduce((sum, value, at) => sum + Math.abs(value - (other[at] ?? 0)), 0) / one.length;
}
