import type { Eye, Size } from './eye.ts';
import { dot } from './places.ts';

export const BYTES_OF_RULE = 64;

/** Two rows lie at least so many pixels apart, on a screen that is 1600 high, and at most twice as many. */
const CLOSEST = 7;
/** A stroke is so many times as long as the space between two rows. */
const LONG = 11;
const WIDTH = 1.35;
/** The way that the rows run on the sheet of the picture, up from the right, in radians. */
const LEAN = 0.24;

export interface Hatching {
  readonly numbers: ArrayBuffer;
  readonly count: number;
}

/**
 * Which rows of shade cover a picture. The rows are counted in whole numbers from the origin of the scene, in steps
 * that halve as the view comes closer, so the same rows are found again whatever was seen before.
 */
export function hatchingFor({ middle, width, right, up }: Eye, screen: Size): Hatching {
  const short = Math.min(screen.width, screen.height);
  const pixel = width / 1600;
  const scale = Math.log2(1 / (CLOSEST * pixel));
  const octave = Math.floor(scale);
  const step = 2 ** -octave;
  const share = Math.min(1, 1.6 * (scale - octave));
  const long = LONG * step;
  const along = [Math.cos(LEAN), Math.sin(LEAN)] as const;
  const across = [-Math.sin(LEAN), Math.cos(LEAN)] as const;
  const sheet = [dot(middle, right), dot(middle, up)] as const;
  const at = [
    sheet[0] * along[0] + sheet[1] * along[1],
    sheet[0] * across[0] + sheet[1] * across[1],
  ] as const;
  const half = [((width / 2) * screen.width) / short, ((width / 2) * screen.height) / short] as const;
  const reach = (way: readonly [number, number]) => half[0] * Math.abs(way[0]) + half[1] * Math.abs(way[1]);
  const [far, high] = [reach(along), reach(across)];
  const firstRow = Math.floor((at[1] - high) / step);
  const rows = Math.ceil((2 * high) / step) + 2;
  const firstStroke = Math.floor((at[0] - far) / long) - 1;
  const strokes = Math.ceil((2 * far) / long) + 3;
  const numbers = new ArrayBuffer(BYTES_OF_RULE);
  new Float32Array(numbers).set([...along, ...across, step, long, share, WIDTH]);
  new Int32Array(numbers).set([firstRow, firstStroke, strokes, octave], 8);
  new Float32Array(numbers).set([firstStroke * long - at[0], firstRow * step - at[1]], 12);
  return { numbers, count: rows * strokes };
}
