import { expect, test } from 'vitest';
import { timesFrom } from '../../engine/gpu/timers.ts';

/** An instant far from zero, as a chip gives it, in nanoseconds. */
const START = 9_123_456_789_012_345n;
const at = (...instants: number[]) => new BigInt64Array(instants.map((instant) => START + BigInt(instant)));
/** The same instant as the engine tells it, in milliseconds. */
const told = (instant: number) => expect.closeTo(Number(START) / 1e6 + instant, 5);

test('each pass is timed from its start to its end, and the picture from its first start to its last end', () => {
  const times = timesFrom(at(0, 1_500_000, 1_600_000, 1_850_000), ['surfaces', 'tone']);
  expect(times).toEqual({
    ...{ from: told(0), until: told(1.85), whole: 1.85 },
    passes: { surfaces: 1.5, tone: 0.25 },
  });
});

test('passes that overlap are not added up', () => {
  const times = timesFrom(at(0, 3_000_000, 1_000_000, 2_000_000), ['surfaces', 'light']);
  expect(times).toEqual({ from: told(0), until: told(3), whole: 3, passes: { surfaces: 3, light: 1 } });
});

test('a picture starts with whichever of its passes the chip took up first', () => {
  const times = timesFrom(at(500_000, 2_000_000, 0, 1_000_000), ['surfaces', 'light']);
  expect(times).toEqual({ from: told(0), until: told(2), whole: 2, passes: { surfaces: 1.5, light: 1 } });
});

test('a pass that ends before it starts leaves the picture untimed', () => {
  expect(timesFrom(at(0, 1_000_000, 900_000, 800_000), ['surfaces', 'tone'])).toBeUndefined();
});

test.for([0, 1, 2, 3])(
  'an instant that the chip never wrote down leaves the picture untimed: %i',
  (missing) => {
    const stamps = at(0, 1_000_000, 1_100_000, 1_200_000);
    stamps[missing] = 0n;
    expect(timesFrom(stamps, ['surfaces', 'tone'])).toBeUndefined();
  },
);
