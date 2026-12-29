import { expect, test } from 'vitest';
import { SECONDS_A_DAY } from '../../contract/time/dates.ts';
import { buildingMet, builtBy } from '../../engine/brain/meets.ts';
import type { BuildingToMeet } from '../../engine/plan/shapes.ts';

test.each([1, 20, 1000, 100_000])('a house lasting %i days goes up and comes down inside them', (days) => {
  const lasts = days * SECONDS_A_DAY;
  const ramp = Math.min(days / 4, 250) * SECONDS_A_DAY;
  expect(builtBy(0, lasts)).toBe(0);
  expect(builtBy(ramp / 2, lasts)).toBeCloseTo(0.5, 6);
  expect(builtBy(ramp, lasts)).toBe(1);
  expect(builtBy(lasts / 2, lasts)).toBe(1);
  expect(builtBy(lasts, lasts)).toBe(0);
  let before = 0;
  for (let i = 0; i <= 100; i += 1) {
    const age = (ramp * i) / 100;
    const now = builtBy(age, lasts);
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeCloseTo(builtBy(lasts - age, lasts), 6);
    before = now;
  }
});

test('a house with no end date stays up', () => {
  const lasts = 2 ** 100;
  expect(builtBy(125 * SECONDS_A_DAY, lasts)).toBe(0.5);
  expect(builtBy(1e12, lasts)).toBe(1);
});

test('a ray reaches the moving roof and its own material, even when the same faces are used again', () => {
  const hall: BuildingToMeet = {
    isDated: true,
    faces: [
      {
        corners: [
          [-1, -1, 10],
          [1, -1, 12],
          [1, 1, 12],
          [-1, 1, 10],
        ],
      },
      {
        corners: [
          [-1, -1, 8],
          [1, -1, 8],
          [1, -1, 12],
          [-1, -1, 10],
        ],
      },
    ],
    partAt: (face) => ({ part: face === 0 ? 'rim' : 'pane' }),
  };
  const near = {
    foot: [0, 0, 0],
    axes: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    age: 125 * SECONDS_A_DAY,
    lasts: 1000 * SECONDS_A_DAY,
  } as const;
  const down = { at: [0, 0, 0], toEye: [0, 0, 1], right: [1, 0, 0] } as const;
  const half = buildingMet(hall, near, down);
  expect(half?.nearer).toBe(5.5);
  expect(half?.out[0]).toBeCloseTo(-1 / Math.sqrt(5), 6);
  expect(half?.part).toEqual({ part: 'rim' });
  const side = { at: [0, 0, 5], toEye: [0, -1, 0], right: [1, 0, 0] } as const;
  expect(buildingMet(hall, near, side)?.part).toEqual({ part: 'pane' });
  expect(buildingMet(hall, { ...near, age: 0 }, down)).toBeUndefined();
  expect(buildingMet(hall, { ...near, age: 500 * SECONDS_A_DAY }, down)?.nearer).toBe(11);
  expect(buildingMet(hall, { ...near, age: 875 * SECONDS_A_DAY }, down)).toEqual(half);
  expect(buildingMet({ ...hall, isDated: false }, near, down)?.nearer).toBe(11);
  expect(buildingMet({ ...hall, isDated: false }, near, side)).toBeUndefined();
});
