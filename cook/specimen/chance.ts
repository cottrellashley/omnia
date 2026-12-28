import type { Point } from '../../contract/places.ts';
import { lengthOf, type TurnOf, times } from './turns.ts';

/**
 * What looks like chance and is none. The same seed gives the same row of numbers on every machine, because whole numbers
 * of 32 bits are all that it is made with.
 */
export interface Chance {
  /** The next number: 0 or more, and less than 1. */
  next(): number;
  /** The next number from one end to the other. */
  between(least: number, most: number): number;
  /** Some place in a ball of radius 1. */
  inBall(): Point;
  /** Some turn, with none more likely than another. */
  turn(): TurnOf;
}

/** The step from one number of a row to the next: 2 ** 32 cut by the golden ratio, so that no two lie close for long. */
const STEP = 0x9e3779b9;
/** Two odd numbers whose digits have no order. To multiply by them stirs all the bits above. */
const STIR = [0x6b43a9b5, 0x52a7e8d3] as const;

export function chanceOf(seed: number): Chance {
  let state = Math.imul(seed + 1, STEP);
  function next(): number {
    state = (state + STEP) | 0;
    let stirred = state ^ (state >>> 16);
    stirred = Math.imul(stirred, STIR[0]);
    stirred ^= stirred >>> 15;
    stirred = Math.imul(stirred, STIR[1]);
    stirred ^= stirred >>> 15;
    return (stirred >>> 0) / 2 ** 32;
  }
  function between(least: number, most: number): number {
    return least + (most - least) * next();
  }
  function inBall(): Point {
    for (;;) {
      const point: Point = [between(-1, 1), between(-1, 1), between(-1, 1)];
      if (lengthOf(point) <= 1) return point;
    }
  }
  function turn(): TurnOf {
    for (;;) {
      const four = [between(-1, 1), between(-1, 1), between(-1, 1), between(-1, 1)] as const;
      const size = Math.sqrt(four.reduce((sum, part) => sum + part * part, 0));
      // Those of a ball in four directions are spread evenly once they are brought to its surface.
      if (size > 1 || size < 0.1) continue;
      const [x, y, z] = times([four[0], four[1], four[2]], 1 / size);
      return [x, y, z, four[3] / size];
    }
  }
  return { next, between, inBall, turn };
}
