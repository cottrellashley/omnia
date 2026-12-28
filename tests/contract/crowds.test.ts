import { describe, expect, test } from 'vitest';
import type { Range } from '../../contract/amounts.ts';
import { amountOfAll, type Crowd, fallOf } from '../../contract/crowds.ts';
import { amountAt, howManyOver } from '../../contract/members.ts';

const CROWDS: readonly (readonly [string, Range, Crowd])[] = [
  ['two', { least: 1, most: 10 }, { count: 2, greatest: 1 }],
  ['many of nearly one size', { least: 2, most: 3 }, { count: 900, greatest: 1 }],
  ['a thousand times as much for the first', { least: 1, most: 1000 }, { count: 5000, greatest: 1 }],
  // It falls just as fast as their number grows, so every halving gives as much as the one before.
  ['as much in each halving', { least: 0.001, most: 1 }, { count: 1000, greatest: 1 }],
  ['a thousand great ones', { least: 1e24, most: 4e30 }, { count: 1e5, greatest: 1000 }],
  ['two or three great ones', { least: 1, most: 50 }, { count: 20_000, greatest: 2.5 }],
];

describe.each(CROWDS)('the amounts of a crowd: %s', (_, range, crowd) => {
  const fall = fallOf(range, crowd);

  test('go from the most for the greatest to the least for the last', () => {
    expect(amountAt(fall, 0)).toBe(range.most);
    expect(amountAt(fall, crowd.count - 1) / range.least).toBeCloseTo(1, 9);
    for (const share of [0, 0.01, 0.2, 0.9]) {
      const rank = Math.floor(share * (crowd.count - 1));
      expect(howManyOver(fall, amountAt(fall, rank))).toBeCloseTo(rank, 6);
    }
    expect(howManyOver(fall, range.most * 2)).toBe(0);
    expect(howManyOver(fall, range.least / 2)).toBe(crowd.count);
  });

  test('come together to the sum of all of them', () => {
    let sum = 0;
    for (let rank = 0; rank < crowd.count; rank += 1) sum += amountAt(fall, rank);
    expect(amountOfAll(fall) / sum).toBeCloseTo(1, 8);
  });
});

test('as many as are about as great as the greatest have nearly as much, and each halving after them as many times more', () => {
  const fall = fallOf({ least: 1, most: 1e6 }, { count: 1e9, greatest: 1e4 });
  expect(amountAt(fall, 100)).toBeGreaterThan(0.98 * 1e6);
  const over = [1, 2, 3, 4, 5, 6].map((halvings) => howManyOver(fall, 1e6 / 2 ** (2 * halvings)));
  const more = over.slice(1).map((many, at) => (many + 1e4) / ((over[at] as number) + 1e4));
  for (const times of more) expect(times).toBeCloseTo(more[0] as number, 6);
});

test('where all of a crowd have the same, all of them count alike', () => {
  const fall = fallOf({ least: 5, most: 5 }, { count: 700, greatest: 1 });
  expect(amountOfAll(fall)).toBeCloseTo(3500, 8);
  expect([howManyOver(fall, 5.01), howManyOver(fall, 4.99)]).toEqual([0, 700]);
});
