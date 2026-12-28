import { withCommas } from '../../contract/checked.ts';
import { count } from '../../tools/verify/check.ts';
import type { Picture } from './pixels.ts';

/** How two pictures of one size differ. Columns and rows are counted from 0 at the top left. */
export interface Difference {
  /** How many pixels are not the same to the last bit. */
  readonly pixels: number;
  /** The first and the last column that hold one of them, and the same for the rows. */
  readonly columns: readonly [first: number, last: number];
  readonly rows: readonly [first: number, last: number];
  /** The first pixel that differs most, and by how many steps in 8 bits in the colour where it does so most. */
  readonly most: { readonly column: number; readonly row: number; readonly steps: number };
}

/** What differs between two pictures of one size, or nothing where every pixel is the same to the last bit. */
export function differenceBetween(last: Picture, now: Picture): Difference | undefined {
  let pixels = 0;
  let [left, right, top, bottom] = [last.across, -1, last.down, -1];
  let most = { column: 0, row: 0, steps: 0 };
  for (const [pixel, steps] of stepsBetween(last, now).entries()) {
    if (steps === 0) continue;
    const [column, row] = [pixel % last.across, Math.floor(pixel / last.across)];
    pixels += 1;
    [left, right] = [Math.min(left, column), Math.max(right, column)];
    [top, bottom] = [Math.min(top, row), Math.max(bottom, row)];
    if (steps > most.steps) most = { column, row, steps };
  }
  return pixels === 0 ? undefined : { pixels, columns: [left, right], rows: [top, bottom], most };
}

/** Says where a picture differs from its last one, by how much and in how many pixels, or nothing where none does. */
export function howItDiffers(last: Picture, now: Picture): string | undefined {
  if (!haveOneSize(last, now)) return `It is ${sizeOf(now)} pixels, and its last picture is ${sizeOf(last)}.`;
  const difference = differenceBetween(last, now);
  if (difference === undefined) return undefined;
  const { pixels, columns, rows, most } = difference;
  return (
    `It differs in ${withCommas(pixels)} of its ${withCommas(last.across * last.down)} pixels, by up to ` +
    `${count(most.steps, 'step')} in 8 bits. These lie in columns ${columns.join(' to ')} and rows ` +
    `${rows.join(' to ')}, counted from 0 at the top left. The largest difference is at column ${most.column}, ` +
    `row ${most.row}.`
  );
}

/** The marks on a pixel that differs: blue for a single step in 8 bits, and yellow for more. */
const ONE_STEP = [70, 130, 255, 255];
const MORE = [255, 215, 0, 255];

/**
 * One picture that shows the last picture, the new one and where they differ, side by side. The third is the last
 * picture made dim, with a mark on each pixel that differs. It is left out where the two are not of one size.
 */
export function sideBySide(last: Picture, now: Picture): Picture {
  return inARow(haveOneSize(last, now) ? [last, now, markedOn(last, stepsBetween(last, now))] : [last, now]);
}

function markedOn({ across, down, pixels }: Picture, stepsOfEach: Uint8Array): Picture {
  const marked = new Uint8Array(pixels.length);
  for (const [pixel, steps] of stepsOfEach.entries()) {
    const [red = 0, green = 0, blue = 0] = pixels.subarray(4 * pixel);
    const dim = (red + green + blue) / 8;
    const mark = steps === 1 ? ONE_STEP : MORE;
    marked.set(steps === 0 ? [dim, dim, dim, 255] : mark, 4 * pixel);
  }
  return { across, down, pixels: marked };
}

/** Pictures in a row, with a white gap between them. */
function inARow(pictures: readonly Picture[]): Picture {
  const GAP = 8;
  const across = pictures.reduce((sum, picture) => sum + GAP + picture.across, -GAP);
  const down = Math.max(...pictures.map((picture) => picture.down));
  const pixels = new Uint8Array(4 * across * down).fill(255);
  let left = 0;
  for (const picture of pictures) {
    for (let row = 0; row < picture.down; row += 1) {
      const from = 4 * row * picture.across;
      pixels.set(picture.pixels.subarray(from, from + 4 * picture.across), 4 * (row * across + left));
    }
    left += picture.across + GAP;
  }
  return { across, down, pixels };
}

/** By how many steps in 8 bits each pixel differs, in the colour where it does so most. */
function stepsBetween(last: Picture, now: Picture): Uint8Array {
  const steps = new Uint8Array(last.across * last.down);
  for (const [at, part] of last.pixels.entries()) {
    const pixel = Math.floor(at / 4);
    steps[pixel] = Math.max(steps[pixel] ?? 0, Math.abs(part - (now.pixels[at] ?? 0)));
  }
  return steps;
}

function haveOneSize(one: Picture, other: Picture): boolean {
  return one.across === other.across && one.down === other.down;
}

function sizeOf({ across, down }: Picture): string {
  return `${across} x ${down}`;
}
