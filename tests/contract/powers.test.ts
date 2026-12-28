import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { exponential, logarithmPast1 } from '../../contract/powers.ts';
import { randomWholes } from '../random.ts';

/** Amounts from next to nothing up to the length of the ruler, as many of each size. */
function amounts(seed: bigint): number[] {
  const random = randomWholes(seed);
  return Array.from({ length: 20_000 }, () => random(1, 1e9) * 2 ** random(-120, 180));
}

test('logarithms and powers are as near to the truth as a number can hold', () => {
  for (const more of amounts(91n)) {
    const exact = Math.log1p(more);
    expect(Math.abs(logarithmPast1(more) / exact - 1)).toBeLessThan(1e-15);
    // What is rounded off of a logarithm counts as a share of its number, and a large one has fewer digits after the point.
    expect(Math.abs(exponential(exact) / Math.exp(exact) - 1)).toBeLessThan(1e-15 + exact * 1.5e-16);
  }
});

test('nothing more than 1 has a logarithm of 0, and doublings are exact', () => {
  expect([logarithmPast1(0), exponential(0)]).toEqual([0, 1]);
  expect([1, 3, 7].map((more) => logarithmPast1(more) / Math.LN2)).toEqual([1, 2, 3]);
  expect([1, 10, 200].map((doublings) => exponential(doublings * Math.LN2))).toEqual([2, 1024, 2 ** 200]);
});

test('they have the same bits on every machine', () => {
  const numbers = amounts(97n).flatMap((more) => {
    const logarithm = logarithmPast1(more);
    return [logarithm, exponential(logarithm)];
  });
  const bytes = new DataView(new ArrayBuffer(numbers.length * 8));
  for (const [at, number] of numbers.entries()) bytes.setFloat64(at * 8, number);
  // The hash was made on one machine. On another that gives another hash, a recipe could pass that is refused here.
  expect(createHash('sha256').update(new Uint8Array(bytes.buffer)).digest('hex')).toBe(
    '7b85f348a5ba90b22b8aef9dbf295473c9a1f44db6fb1d96455f47f97a0b8574',
  );
});
