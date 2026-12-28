/*
 * Numbers that look as if they were thrown, and that follow from a seed.
 *
 * The chip works them out as well, and has to come to the same ones. So they are made of whole numbers of 32 bits, and a
 * number from 0 to 1 has no more digits than the small numbers of the chip can hold.
 */

const STEP = 0x9e3779b9;

/** The seed of one part of whatever has a seed. */
export function seedIn(seed: number, part: number): number {
  let bits = (seed + Math.imul(part + 1, STEP)) >>> 0;
  bits = Math.imul(bits ^ (bits >>> 16), 0x21f0aaad);
  bits = Math.imul(bits ^ (bits >>> 15), 0x735a2d97);
  return (bits ^ (bits >>> 15)) >>> 0;
}

/** A number from 0 up to 1: the one at a place among all that a seed gives. */
export function thrown(seed: number, at: number): number {
  return (seedIn(seed, at) >>> 8) / 2 ** 24;
}
