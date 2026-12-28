import type { Eye, Size } from './eye.ts';
import { add, dot, minus, type Place, times } from './places.ts';

/** Things that lie near each other, which are drawn or left out together, with a box round them all. */
export interface Boxed {
  /** The level before which none of them is there. */
  readonly level: number;
  /** Where they begin in the order in which the chip keeps them, and how many they are. */
  readonly first: number;
  readonly count: number;
  /** The middle of the box, and half of its size along each axis, in metres. */
  readonly middle: Place;
  readonly half: Place;
}

/** Many things that follow each other in the order of the chip, which are drawn at one go. */
export type Run = Pick<Boxed, 'first' | 'count'>;

/** The box round some places. */
export function boxRound(places: Iterable<Place>): Pick<Boxed, 'middle' | 'half'> {
  const least: [number, number, number] = [1e9, 1e9, 1e9];
  const most: [number, number, number] = [-1e9, -1e9, -1e9];
  for (const place of places) {
    for (const axis of [0, 1, 2] as const) {
      least[axis] = Math.min(least[axis], place[axis]);
      most[axis] = Math.max(most[axis], place[axis]);
    }
  }
  return { middle: times(add(least, most), 0.5), half: times(minus(most, least), 0.5) };
}

/** Whether some of a box may be in the picture. This is asked thousands of times for each picture, so it makes no lists. */
export function isSeen(
  { middle, half }: Boxed,
  { middle: at, width, right, up }: Eye,
  screen: Size,
): boolean {
  const reach = (1.02 * width) / 2 / Math.min(screen.width, screen.height);
  const [x, y, z] = [middle[0] - at[0], middle[1] - at[1], middle[2] - at[2]];
  return (
    Math.abs(x * right[0] + y * right[1] + z * right[2]) < reach * screen.width + reaching(half, right) &&
    Math.abs(x * up[0] + y * up[1] + z * up[2]) < reach * screen.height + reaching(half, up)
  );
}

/** Whether some of a box may throw a shadow into the picture. The way to the picture of the lamp comes by columns. */
export function isLit({ middle, half }: Boxed, toLamp: Float32Array): boolean {
  return [0, 1].every((row) => {
    const [a = 0, b = 0, c = 0, off = 0] = [toLamp[row], toLamp[4 + row], toLamp[8 + row], toLamp[12 + row]];
    return Math.abs(dot(middle, [a, b, c]) + off) < 1 + reaching(half, [a, b, c]);
  });
}

/** How far a box reaches from its middle along an axis. */
function reaching(half: Place, axis: Place): number {
  return half[0] * Math.abs(axis[0]) + half[1] * Math.abs(axis[1]) + half[2] * Math.abs(axis[2]);
}

/** Puts groups that follow each other together, so that the chip is told as few things as possible. */
export function runsOf(groups: readonly Boxed[]): readonly Run[] {
  const runs: { first: number; count: number }[] = [];
  for (const { first, count } of groups) {
    const last = runs.at(-1);
    if (last && last.first + last.count === first) last.count += count;
    else runs.push({ first, count });
  }
  return runs;
}

/** The side of the smallest square that things are sorted by, in metres, and how many of them lie side by side. */
const SQUARE = 4;
const SQUARES = 2048;

/**
 * Where a place comes on a way that winds through all squares of the ground. Squares that follow each other on it mostly
 * lie side by side, and each fourfold of them is a larger square.
 */
export function windingAt([x, y]: Place): number {
  return spreadOut(squareOf(x)) + 2 * spreadOut(squareOf(y));
}

function squareOf(metres: number): number {
  return Math.max(0, Math.min(SQUARES - 1, Math.floor(metres / SQUARE) + SQUARES / 2));
}

/** Sets the bits of a whole number apart, with a gap between each two. */
function spreadOut(whole: number): number {
  let bits = whole;
  for (const [by, mask] of [
    [8, 0x00ff00ff],
    [4, 0x0f0f0f0f],
    [2, 0x33333333],
    [1, 0x55555555],
  ] as const) {
    bits = (bits | (bits << by)) & mask;
  }
  return bits;
}

/** How often the smallest squares have to be put together by fours, to make one with about this side in metres. */
export function foldsFor(side: number): number {
  return Math.max(0, Math.round(Math.log2(side / SQUARE)));
}
