import { sineAndCosine, tangent } from '../../contract/angles.ts';
import { acrossGrid, GUTTER, STEPS_A_PIXEL } from '../../contract/grids.ts';
import type { Direction, Tile } from '../../contract/tiles.ts';

/**
 * One square of a globe that a grid is drawn for, as it is seen from in front of its face: a tile, or a whole face for
 * a look. A direction there is how far it goes toward the middle of the face, to the right and up. The pixel in a column
 * and a row lies along 1, the tangent of the column and the tangent of the row. So each row and each column lies on a
 * great circle, and an edge crosses it in one place.
 */
export interface Square {
  /** How many numbers there are in a row, and how many rows. */
  readonly across: number;
  /** The tangent of each column from the left, and of each row from the bottom. Both grow. */
  readonly columns: Float64Array;
  readonly rows: Float64Array;
  /** The angle of one pixel at the middle of the globe, in radians. */
  readonly pixel: number;
  /** The way to the middle of the square, and how far any pixel of it lies from there at most, in a straight line. */
  readonly middle: Direction;
  readonly radius: number;
  /** How far the farthest pixel lies from the middle of the globe, where the face is 1 away. */
  readonly depth: number;
  /** The square of the sine of each distance at which a number takes its next step. */
  readonly steps: Float64Array;
}

/** The last step of a number on each side of an outline. */
export const LAST_STEP = 127;

/** How far from an outline a grid still tells the distance, in pixels. */
export const FURTHEST = (LAST_STEP + 1) / STEPS_A_PIXEL;

const FACE_IN_DEGREES = 90;

export function squareOf({ level, x, y }: Omit<Tile, 'face'>, pixels: number): Square {
  const across = acrossGrid(pixels);
  const tangents = (first: number) => {
    return Float64Array.from({ length: across }, (_, at) => {
      return tangentAlong((first + (at + 0.5 - GUTTER) / pixels) / 2 ** level);
    });
  };
  const [columns, rows] = [tangents(x), tangents(y)];
  const inDegrees = FACE_IN_DEGREES / pixels / 2 ** level;
  const [left, right] = [columns[0] as number, columns[across - 1] as number];
  const [bottom, top] = [rows[0] as number, rows[across - 1] as number];
  const middle = towards(tangentInMiddle(x, level), tangentInMiddle(y, level));
  const corners = [towards(left, bottom), towards(left, top), towards(right, bottom), towards(right, top)];
  return {
    across,
    columns,
    rows,
    pixel: (inDegrees * Math.PI) / 180,
    middle,
    radius: Math.max(...corners.map((corner) => straightLine(middle, corner))),
    depth: Math.sqrt(1 + Math.max(left * left, right * right) + Math.max(bottom * bottom, top * top)),
    steps: Float64Array.from({ length: LAST_STEP + 2 }, (_, step) => {
      const [sine] = sineAndCosine((step * inDegrees) / STEPS_A_PIXEL);
      return sine * sine;
    }),
  };
}

function tangentInMiddle(at: number, level: number): number {
  return tangentAlong((at + 0.5) / 2 ** level);
}

/** How far a share of the way across a face lies from its middle, on the side of the cube that is 1 away. */
export function tangentAlong(share: number): number {
  return tangent((share - 0.5) * FACE_IN_DEGREES);
}

function towards(right: number, up: number): Direction {
  const depth = Math.sqrt(1 + right * right + up * up);
  return [1 / depth, right / depth, up / depth];
}

function straightLine(a: Direction, b: Direction): number {
  const [x, y, z] = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  return Math.sqrt(x * x + y * y + z * z);
}

/** How many of some numbers that grow are no more than one. */
export function countUpTo(numbers: Float64Array, most: number): number {
  let [low, high] = [0, numbers.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((numbers[middle] as number) <= most) low = middle + 1;
    else high = middle;
  }
  return low;
}
