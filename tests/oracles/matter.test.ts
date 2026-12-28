import { expect, test } from 'vitest';
import type { Point } from '../../contract/places.ts';
import { isBetween, seedsRound } from './matter.ts';

test('a place is in a box where it is between its corners, and not beside it', () => {
  const corners = [-1, 1].flatMap((x) => [-2, 2].flatMap((y) => [-3, 3].map((z): Point => [x, y, z])));
  for (const x of [-1.01, -0.99, 0.3, 0.99, 1.01]) {
    for (const y of [-2.01, -1.99, 0.1, 1.99, 2.01]) {
      for (const z of [-3.01, -2.99, 0.7, 2.99, 3.01]) {
        const isInBox = Math.abs(x) < 1 && Math.abs(y) < 2 && Math.abs(z) < 3;
        expect(isBetween([x, y, z], corners)).toBe(isInBox);
      }
    }
  }
});

test('a place is in a ball of corners, and not in what the ball has beyond its flat sides', () => {
  const corners: Point[] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  // In this one, the three distances along the axes come to 1 on every side.
  expect(isBetween([0.3, 0.3, 0.39], corners)).toBe(true);
  expect(isBetween([0.3, 0.3, 0.41], corners)).toBe(false);
  expect(isBetween([-0.5, 0.5, 0.01], corners)).toBe(false);
});

test('the seed that has grown further reaches past the middle between the two', () => {
  const seeds = [
    { at: [0, 0, 0], grown: 0 },
    { at: [10, 0, 0], grown: 4 },
    { at: [0, 100, 0], grown: 0 },
  ] as const;
  expect(seedsRound([2.9, 0, 0], seeds)).toEqual([0, 1, 2]);
  expect(seedsRound([3.1, 0, 0], seeds)).toEqual([1, 0, 2]);
});
