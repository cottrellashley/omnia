import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { bracket, heightsWithWeights } from '../../engine/stages/surface/atlas.ts';

test('landscape ages meet each observation in either direction and taper at the ends', () => {
  const ages = { firstDay: 27, stepDays: -120, count: 109 };
  const at = (n: number) => bracket(ages, 27 - 120 * n);
  for (let i = 0; i < 109; i++) {
    expect(at(i)).toEqual({ lower: i, upper: Math.min(i + 1, 108), blend: 0, confidence: 1 });
    if (i === 108) continue;
    const middle = at(i + 0.25);
    expect(middle).toEqual({ lower: i, upper: i + 1, blend: 0.25, confidence: 1 });
    expect(at(i + 1 - 1 / 120).blend).toBeCloseTo(119 / 120, 10);
    expect(at(i + 1 / 120).blend).toBeCloseTo(1 / 120, 10);
    expect(at(i + 0.25)).toEqual(middle);
  }
  expect(at(-0.5).confidence).toBe(0.5);
  expect(at(108.5).confidence).toBe(0.5);
  expect(at(109).confidence).toBe(0);
  expect(at(1e7).confidence).toBe(0);
  expect(bracket({ ...ages, stepDays: 120 }, 57)).toEqual(at(0.25));
});

test('unknown neighbours contribute neither height nor support, while a zero contributes support', () => {
  expect(Array.from(heightsWithWeights(new Uint8Array([255, 254, 0, 15, 255])))).toEqual([
    0, 0, 254, 255, 0, 255, 15, 255, 0, 0,
  ]);
});

test('the distributed grids match the checked results of the two offline builders', () => {
  const check = (file: string, size: number, hash: string) => {
    const bytes = readFileSync(new URL('../../apps/omnia/' + file, import.meta.url));
    expect(bytes.length).toBe(size);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(hash);
    return bytes;
  };
  const whole = check(
    'world-relief.bin',
    2160 * 1080 * 2,
    '27b46d62599847d58405311a3dcf71312bd90c49df5c81b5d08df5e4097586bf',
  );
  const height = (x: number, y: number) => (whole.readUInt16LE(2 * (2160 * y + x)) - 32768) / 2;
  expect(height(0, 0)).toBeLessThan(0);
  expect(height(2159, 1079)).toBeGreaterThan(1500);
  expect(height(1600, 372)).toBeGreaterThan(4000);
  check(
    'relief-ages.bin',
    360 * 180 * 109,
    'de7bfba1554d860511e95816f38b824fa1a1f75c45cb18b764cbf81cffa6152a',
  );
});
