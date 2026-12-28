import { linesOf, STEP } from './polygon.ts';
import type { Solid } from './solid.ts';

/*
 * Numbers for chance that are the same on every machine. They are whole numbers all the way, and no product is larger
 * than a machine can hold exactly.
 */

/** A prime a little under 2 ** 26. So a product of two numbers below it is exact. */
const PRIME = 67_108_859;

function mixed(a: number, b: number): number {
  const sum = (a * 48_271 + b * 40_692 + 11) % PRIME;
  // Two turns, so that numbers that follow each other come to lie far apart.
  return ((sum * 1_664_525) % PRIME) ^ (sum >> 11);
}

/** What the chance of a building begins with. Two that are of one form still differ, if their numbers for chance do. */
export function seedOf({ plan, height, chance }: Solid): number {
  let seed = mixed(chance + 1, Math.round(height / STEP));
  for (const ring of linesOf(plan)) {
    for (const [x, y] of ring) seed = mixed(mixed(seed, x / STEP + 65_536), y / STEP + 65_536);
  }
  return seed;
}

/** One of many numbers from 0 up to 1 that follow from a seed. */
export function chanceOf(seed: number, which: number): number {
  return (mixed(mixed(seed, which + 1), 7 * which + 3) % 65_536) / 65_536;
}
