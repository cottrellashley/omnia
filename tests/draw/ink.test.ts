import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { INK, penFor, strengthAt } from '../../engine/shared/ink.ts';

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

test('one ink is used for the lines round things and for the strokes on them', () => {
  const shader = readFileSync(join(import.meta.dirname, '../../kit/shaders/drawn.wgsl'), 'utf8');
  const told = /const INK = vec3f\(([^)]+)\);/.exec(shader)?.[1];
  expect(told?.split(',').map(Number)).toEqual(INK.slice(0, 3));
});
