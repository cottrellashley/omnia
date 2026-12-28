import { expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Plan, Spot } from '../../engine/plan/plan.ts';
import { penFor, strengthAt } from '../../engine/shared/ink.ts';
import { riseInTheMiddle } from '../../engine/shared/light.ts';

/* The pen that lays the lines of ink, without a chip. */

test('the pen is one pixel wide where its lines just fill the short side, never less, and never more than faces tell', () => {
  expect(penFor([1280, 720], 720)).toBe(1);
  expect(penFor([2560, 1440], 720)).toBe(2);
  expect(penFor([1440, 2560], 720)).toBe(2);
  expect(penFor([640, 360], 720)).toBe(1);
  expect(penFor([7680, 4320], 720)).toBe(3.4);
});

test('lines are whole up to 3 km, fall off without a jump, and a fifth of them is left from 40 km on', () => {
  expect(strengthAt(200)).toBe(1);
  expect(strengthAt(3000)).toBe(1);
  expect(strengthAt(40_000)).toBeCloseTo(0.2, 9);
  expect(strengthAt(1e6)).toBeCloseTo(0.2, 9);
  let before = 1;
  for (let long = 3000; long < 50_000; long *= 1.01) {
    const now = strengthAt(long);
    expect(now).toBeLessThanOrEqual(before + 1e-12);
    expect(before - now).toBeLessThan(0.02);
    before = now;
  }
});

test('the hour of the ink is that of the ground in the middle of the picture', () => {
  const [ground, sun] = ['block:made-up/ground' as Id, 'block:made-up/sun' as Id];
  // The ground faces the eye, and its body reaches 4 widths down.
  const things = [{ thing: ground, at: [0, 0, -4], ball: {} }] as unknown as Plan['things'];
  const centre = { thing: ground } as NonNullable<Plan['centre']>;
  const rise = (at: Spot) => {
    const lamps = [{ thing: sun, at, radius: 1, watts: 1, kelvin: 5800 }] as unknown as Plan['lamps'];
    return riseInTheMiddle({ centre, things, lamps });
  };
  expect(rise([0, 0, 996])).toBeCloseTo(1, 9);
  expect(rise([1000, 0, -4])).toBeCloseTo(0, 9);
  expect(rise([0, 0, -1004])).toBeCloseTo(-1, 9);
  expect(rise([800, 0, 596])).toBeCloseTo(0.6, 9);
  expect(riseInTheMiddle({ centre, things, lamps: [] })).toBe(-1);
});
