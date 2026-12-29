import { type Heights, heightAt, partOfFour } from './ground.ts';
import { pixelAt, TILE_PIXELS } from './tiles.ts';

/*
 * How high the ground lies under a tile.
 *
 * A tile is cut into 128 x 128 squares, and the page holds the height at each of their corners. So two tiles that meet
 * hold the same corners along their edge, and say the same of them. Round them lies one more row on every side, so that
 * the ground can be read smoothly, and its slope too, right up to the edge.
 *
 * A height is a whole number of steps over the ball of the body. A step is a share of a pixel of the level, so that a
 * height is told as finely as its level can show it. The lowest of a page stands in its head, and the page counts from
 * there.
 *
 * The rows run from the top down, and each runs from the left, as those of a grid of distances do.
 */

/** The name that the heights of a ground go by in the directory, beside the layers of its cover. */
export const HEIGHTS = 'heights';

/** How many squares of ground a tile is across. Each is two pixels of the tile. */
export const SQUARES = TILE_PIXELS / 2;

/** How many rows of heights lie round the tile on every side. */
export const ROUND_IT = 1;

/** The heights in one row, and the rows in a page. */
export const ACROSS_HEIGHTS = SQUARES + 1 + 2 * ROUND_IT;
export const NUMBERS_IN_HEIGHTS = ACROSS_HEIGHTS * ACROSS_HEIGHTS;

/** How many steps of height go to one pixel. With fewer, the light on a gentle slope would fall in bands. */
export const STEPS_UP_A_PIXEL = 64;

/** The most steps that a height lies over the lowest of its page. That is four times as much as the tile is wide. */
export const MOST_STEPS = 2 ** 16 - 1;

/** The length of a step in metres, at a level of a globe of this radius. */
export function stepUp(radius: number, level: number): number {
  return pixelAt(radius, level) / STEPS_UP_A_PIXEL;
}

/** How far one height lies from the next on the ground, in metres. */
export function apartAt(radius: number, level: number): number {
  return (pixelAt(radius, level) * TILE_PIXELS) / SQUARES;
}

/** The heights of a tile, as a reader needs them. `(lowest + number) * step` is a height in metres over the ball. */
export interface HeightsOfTile {
  readonly step: number;
  readonly lowest: number;
  readonly numbers: Uint16Array<ArrayBuffer>;
}

/**
 * How high the ground of a tile lies, in metres over the ball. Both shares run from 0 to 1: across from the left, and up
 * from the bottom. Between the corners of the squares the ground goes over smoothly, as `heightAt` has it.
 */
export function heightIn({ step, lowest, numbers }: HeightsOfTile, across: number, up: number): number {
  const rows = Array.from({ length: ACROSS_HEIGHTS }, (_, row) => {
    return Array.from(numbers.subarray(row * ACROSS_HEIGHTS, (row + 1) * ACROSS_HEIGHTS));
  });
  // The middle of the tile is the middle of the grid, and here one square is one long.
  const squares: Heights = { apart: 1, rows };
  return (lowest + heightAt(squares, [(across - 0.5) * SQUARES, (up - 0.5) * SQUARES])) * step;
}

/**
 * The same height, by a reading of the 16 numbers round it alone. It is for whoever asks many times in one picture. A place
 * beside the tile keeps the height of its edge.
 */
export function heightNear({ step, lowest, numbers }: HeightsOfTile, across: number, up: number): number {
  const place = (share: number) => Math.min(SQUARES, Math.max(0, share * SQUARES));
  const [x, y] = [place(across), place(up)];
  const [left, bottom] = [Math.min(SQUARES - 1, Math.floor(x)), Math.min(SQUARES - 1, Math.floor(y))];
  let height = 0;
  for (let row = 0; row < 4; row += 1) {
    // The rows run from the top down. The first of the four lies one below the square, and one to the left of it.
    const first = (SQUARES + ROUND_IT + 1 - (bottom + row)) * ACROSS_HEIGHTS + left - 1 + ROUND_IT;
    let along = 0;
    for (let column = 0; column < 4; column += 1) {
      along += partOfFour(column, x - left) * (numbers[first + column] as number);
    }
    height += partOfFour(row, y - bottom) * along;
  }
  return (lowest + height) * step;
}

/**
 * Writes the numbers of a page. Each stands as what it adds to a guess from its three neighbours: the one on its left
 * and the one above it, less the one between them. On an even slope the guess is right. What is over goes 0, -1, 1, -2,
 * 2 and so on, counted from 0. The low bytes of them all come first, and then the high ones, which are nearly all 0.
 */
export function asGuesses(numbers: Uint16Array): Uint8Array<ArrayBuffer> {
  const written = new Uint8Array(2 * numbers.length);
  for (let at = 0; at < numbers.length; at += 1) {
    // As a number of 16 bits with a sign, going on from the other end where it does not fit.
    const over = (((numbers[at] as number) - guessAt(numbers, at)) << 16) >> 16;
    const counted = (over << 1) ^ (over >> 31);
    written[at] = counted;
    written[numbers.length + at] = counted >> 8;
  }
  return written;
}

/** Reads the numbers of a page. */
export function fromGuesses(written: Uint8Array): Uint16Array<ArrayBuffer> {
  const numbers = new Uint16Array(written.length >> 1);
  for (let at = 0; at < numbers.length; at += 1) {
    const counted = (written[at] as number) | ((written[numbers.length + at] as number) << 8);
    numbers[at] = guessAt(numbers, at) + ((counted >> 1) ^ -(counted & 1));
  }
  return numbers;
}

/** The guess at a number, from those before it. In the first row and the first column it is the one neighbour. */
function guessAt(numbers: Uint16Array, at: number): number {
  const [isFirst, isLeft] = [at < ACROSS_HEIGHTS, at % ACROSS_HEIGHTS === 0];
  if (isFirst && isLeft) return 0;
  if (isFirst) return numbers[at - 1] as number;
  const above = numbers[at - ACROSS_HEIGHTS] as number;
  if (isLeft) return above;
  return (numbers[at - 1] as number) + above - (numbers[at - ACROSS_HEIGHTS - 1] as number);
}
