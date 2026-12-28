import { expect, test } from 'vitest';
import { timesFrom } from '../../engine/gpu/timers.ts';

/** An instant far from zero, as a chip gives it, in nanoseconds. */
const START = 9_123_456_789_012_345n;
const at = (...instants: number[]) => new BigInt64Array(instants.map((instant) => START + BigInt(instant)));

test('each pass is timed from its start to its end, and the picture from its first start to its last end', () => {
  const times = timesFrom(at(0, 1_500_000, 1_600_000, 1_850_000), ['surfaces', 'tone']);
  expect(times).toEqual({ whole: 1.85, passes: { surfaces: 1.5, tone: 0.25 } });
});

test('passes that overlap are not added up', () => {
  const times = timesFrom(at(0, 3_000_000, 1_000_000, 2_000_000), ['surfaces', 'light']);
  expect(times).toEqual({ whole: 3, passes: { surfaces: 3, light: 1 } });
});

test('a pass that ends before it starts leaves the picture untimed', () => {
  expect(timesFrom(at(0, 1_000_000, 900_000, 800_000), ['surfaces', 'tone'])).toBeUndefined();
});
