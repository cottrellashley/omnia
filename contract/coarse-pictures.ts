import { acrossGrid, LOOK_PIXELS } from './grids.ts';
import { FACES } from './tiles.ts';

/*
 * The coarse picture of a globe: the ground as it is seen from above, told so coarsely that all of it fits into one grid.
 *
 * A parent holds one of each child that has such a picture. So the body looks like itself wherever no tile of the picture is
 * drawn: from afar, beside whatever is chosen, and until its tiles have come. Where there is water in it, the parent also
 * holds where its land lies, as a coarse look tells it. The colours are those of the land alone, and a pixel without any
 * takes after the land beside it.
 *
 * As in a tile, the three colours are turned into how light a pixel is, and two numbers for its hue. An eye sees a fault in
 * the light far sooner, so the hue is told more coarsely. All of them go by the square roots of the shares of light that the
 * ground throws back, because an eye tells dark tones apart more finely than bright ones. The grid is as large as that of a
 * coarse look:
 *
 * | Rows from the top | What they hold |
 * |---|---|
 * | 24 | how light the first three faces are, side by side |
 * | 24 | the same of the other three |
 * | 12 | how much more red than blue there is, on all six faces side by side |
 * | 12 | how much more green there is than of those two |
 *
 * Each of these squares also holds one pixel of the ground round its face on every side, so that it can be read smoothly up
 * to its edge. Its rows run from the top down.
 */

/** How many pixels of light a face is across, and how many of hue. */
export const COARSE_LIGHT = 22;
export const COARSE_HUE = 10;

/** How many pixels of the ground round it a square holds on every side. */
export const COARSE_GUTTER = 1;

/** The number for a hue that is neither the one nor the other. */
export const COARSE_EVEN = 128;

/** Shares of red, green and blue light, each from 0 to 1. */
export type Shares = readonly [red: number, green: number, blue: number];

/**
 * What the ground throws back in one pixel of a face that is so many pixels across. Columns are counted from the left, and
 * rows from the top. The pixels round the face go by -1, and by the count of those across it.
 */
export type SharesAt = (face: number, across: number, column: number, row: number) => Shares;

/** Writes the coarse picture of a globe as a grid. */
export function asCoarse(sharesAt: SharesAt): Uint8Array<ArrayBuffer> {
  const side = acrossGrid(LOOK_PIXELS);
  const grid = new Uint8Array(side * side);
  for (const face of FACES.keys()) {
    const { light, orange, green } = squaresOf(face);
    for (const [square, across, middle, told] of [
      [light, COARSE_LIGHT, 0, ([red, green, blue]: Shares) => (red + 2 * green + blue) / 4],
      [orange, COARSE_HUE, COARSE_EVEN, ([red, , blue]: Shares) => (red - blue) / 2],
      [green, COARSE_HUE, COARSE_EVEN, ([red, green, blue]: Shares) => green / 2 - (red + blue) / 4],
    ] as const) {
      const [left, top] = [square[0] + COARSE_GUTTER, square[1] + COARSE_GUTTER];
      for (let row = -COARSE_GUTTER; row < across + COARSE_GUTTER; row += 1) {
        for (let column = -COARSE_GUTTER; column < across + COARSE_GUTTER; column += 1) {
          const [red, green, blue] = sharesAt(face, across, column, row);
          const number = middle + Math.round(255 * told([Math.sqrt(red), Math.sqrt(green), Math.sqrt(blue)]));
          grid[(top + row) * side + left + column] = Math.min(255, Math.max(0, number));
        }
      }
    }
  }
  return grid;
}

/** Where a square begins in a grid, counted from its left and its top. */
export type Square = readonly [left: number, top: number];

/** The squares of a face. */
export function squaresOf(face: number): Readonly<Record<'light' | 'orange' | 'green', Square>> {
  const [wide, narrow] = [COARSE_LIGHT + 2 * COARSE_GUTTER, COARSE_HUE + 2 * COARSE_GUTTER];
  return {
    light: [(face % 3) * wide, Math.floor(face / 3) * wide],
    orange: [face * narrow, 2 * wide],
    green: [face * narrow, 2 * wide + narrow],
  };
}
