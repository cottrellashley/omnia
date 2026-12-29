import {
  COARSE_EVEN,
  COARSE_GUTTER,
  COARSE_HUE,
  COARSE_LIGHT,
  type Shares,
  type Square,
  squaresOf,
} from '../../contract/coarse-pictures.ts';
import { acrossGrid, LOOK_PIXELS } from '../../contract/grids.ts';
import { shareOf } from '../cook/on-cube.ts';

/*
 * What a coarse picture says of a place, read as the chip reads it and in the plainest way: out of the pixels round it, one
 * by one.
 */

/** The shares of light that the ground throws back in a direction, by a coarse picture. */
export function sharesToward(grid: Uint8Array, way: readonly [number, number, number]): Shares {
  const { face, across, up } = shareOf(way);
  return sharesOn(grid, face, across, 1 - up);
}

/** The same at a place on a face, in shares of that from its left and from its top. */
export function sharesOn(grid: Uint8Array, face: number, right: number, down: number): Shares {
  const { light, orange, green } = squaresOf(face);
  const bright = numberIn(grid, light, right * COARSE_LIGHT, down * COARSE_LIGHT, ofThree) / 255;
  const hue = (square: Square) => {
    return (numberIn(grid, square, right * COARSE_HUE, down * COARSE_HUE, ofTwo) - COARSE_EVEN) / 255;
  };
  const [warm, fresh] = [hue(orange), hue(green)];
  const rest = bright - fresh;
  const share = (root: number) => Math.max(0, root) ** 2;
  return [share(rest + warm), share(rest + 2 * fresh), share(rest - warm)];
}

/** How much a pixel counts for a place that lies so many pixels from its middle. */
type Counts = (far: number) => number;

const ofTwo: Counts = (far) => Math.max(0, 1 - Math.abs(far));

const ofThree: Counts = (far) => {
  const off = Math.abs(far);
  if (off < 0.5) return 0.75 - off ** 2;
  return off < 1.5 ? (1.5 - off) ** 2 / 2 : 0;
};

function numberIn(grid: Uint8Array, [left, top]: Square, x: number, y: number, counts: Counts): number {
  let sum = 0;
  for (let row = Math.floor(y) - 2; row <= y + 2; row += 1) {
    for (let column = Math.floor(x) - 2; column <= x + 2; column += 1) {
      const much = counts(x - column - 0.5) * counts(y - row - 0.5);
      if (much === 0) continue;
      const at = (top + COARSE_GUTTER + row) * acrossGrid(LOOK_PIXELS) + left + COARSE_GUTTER + column;
      sum += much * (grid[at] as number);
    }
  }
  return sum;
}
