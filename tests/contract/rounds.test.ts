import { expect, test } from 'vitest';
import type { Orbit, Turn } from '../../contract/places.ts';
import { addSpan, type ExactDate, spanBetween, spanOf } from '../../contract/time/dates.ts';
import { degreesRound, distancesOf, periodAt, radiusAt } from '../../contract/turns.ts';
import { chances } from '../brain/views.ts';
import { precise, toNumber } from '../oracles/precise.ts';
import { radiusAt as exactRadius, turnsSince } from '../oracles/rounds.ts';
import { inOne } from '../oracles/time.ts';

/* What goes round by keys: how far it has come, how far out it is, and how fast it goes. */

const DAY = 86_400_000_000_000;

/** So many days after day 0, and some part of one. */
function on(days: number): ExactDate {
  return addSpan(
    { day: 0, nanoseconds: 0 },
    spanOf(BigInt(Math.floor(days)) * BigInt(DAY) + BigInt(Math.round((days - Math.floor(days)) * DAY))),
  );
}

const known = (date: ExactDate) => ({ date, doubt: { days: 0, nanoseconds: 0 } });

/** Out to three times as far in ten days, and half as fast in the end. */
const SLOWER: Orbit = {
  keys: [
    { date: known(on(0)), radius: 100, period: { days: 1, nanoseconds: 0 } },
    { date: known(on(10)), radius: 300, period: { days: 2, nanoseconds: 0 } },
  ],
  zero: on(0),
};

test.for([
  // Before the first key it goes once a day.
  [-3.25, 270, 100, 1],
  [0, 0, 100, 1],
  // Halfway it makes three quarters of a round a day, and has made 7/8 a day until then.
  [5, 0.375 * 360, 200, 4 / 3],
  // On all of the way it makes three quarters in the mean.
  [10, 180, 300, 2],
  // From then on it makes half a round a day.
  [12, 180, 300, 2],
  [12.5, 270, 300, 2],
] as const)('by hand, on day %f', ([days, degrees, radius, period]) => {
  const date = on(days);
  expect(degreesRound(SLOWER, date)).toBeCloseTo(degrees, 9);
  expect(radiusAt(SLOWER, date)).toBeCloseTo(radius, 9);
  expect(Number(inOne(periodAt(SLOWER, date))) / DAY).toBeCloseTo(period, 12);
});

test('it is counted from its zero, wherever that lies', () => {
  for (const zero of [-2, 3, 10, 12.5].map(on)) {
    const orbit = { ...SLOWER, zero };
    expect(degreesRound(orbit, zero)).toBe(0);
    for (const date of [-7.75, 0, 1, 6, 10, 30].map(on)) {
      const apart = degreesRound(SLOWER, date) - degreesRound(SLOWER, zero) - degreesRound(orbit, date);
      expect(Math.abs(asLongitude(apart))).toBeLessThan(1e-9);
    }
  }
});

test('the least and the most that it lies from the middle', () => {
  expect(distancesOf(SLOWER)).toEqual({ least: 100, most: 300 });
  expect(distancesOf({ radius: 7, period: { days: 1, nanoseconds: 0 }, zero: on(0) })).toEqual({
    least: 7,
    most: 7,
  });
});

/** As it was found from tides: fast and close at first, and still drifting off. Its dates are in years before today. */
const MOON: Orbit = {
  keys: (
    [
      [4_519_000_000, 23_927_690, 0.4263],
      [4_518_700_000, 45_788_603, 1.1285],
      [4_499_000_000, 87_173_170, 2.9645],
      [4_350_000_000, 121_049_000, 4.8508],
      [2_460_000_000, 320_079_040, 20.858],
      [0, 383_397_800, 27.321661],
    ] as const
  ).map(([ago, radius, days]) => ({
    date: known(on(-Math.round(ago * 365.2425))),
    radius,
    period: spanOf(BigInt(Math.round(days * DAY))),
  })),
  zero: on(5.76),
};

test('the Moon never jumps while it drifts off, and goes on as today for good', () => {
  const plain: Orbit = {
    radius: 383_397_800,
    period: spanOf(BigInt(Math.round(27.321661 * DAY))),
    zero: on(5.76),
  };
  for (const days of [0, 0.5, 3000, 1e9]) {
    expect(degreesRound(MOON, on(days)), `${days}`).toBeCloseTo(degreesRound(plain, on(days)), 9);
    expect(radiusAt(MOON, on(days))).toBe(plain.radius);
  }
  if (!('keys' in MOON)) throw new Error('It goes by keys.');
  for (const { date, period, radius } of MOON.keys) {
    // A second before a key and a second after it, it has come as far as it goes in two seconds.
    const [before, after] = [-1, 1].map((by) => addSpan(date.date, { days: 0, nanoseconds: by * 1e9 }));
    if (!before || !after) continue;
    const goes = (2e9 / Number(inOne(period))) * 360;
    const gone = asLongitude(degreesRound(MOON, after) - degreesRound(MOON, before));
    expect(gone / goes).toBeCloseTo(1, 7);
    for (const beside of [before, after]) expect(radiusAt(MOON, beside) / radius).toBeCloseTo(1, 12);
    expect(radiusAt(MOON, date.date)).toBe(radius);
    expect(periodAt(MOON, date.date)).toEqual(period);
  }
});

test('any round by keys is where the slow and exact sum says', () => {
  const lot = chances(147n);
  const count = { before: 0, between: 0, after: 0 };
  for (let round = 0; round < 400; round += 1) {
    // From keys that lie minutes apart to keys that lie billions of years apart.
    const reach = 10 ** lot.between(-3, 12.2);
    const any = (): ExactDate => on(Math.round(reach * lot.between(-1, 1) * 1e6) / 1e6);
    const dates = Array.from({ length: lot.whole(2, 7) }, any).toSorted((a, b) =>
      inOne(a) < inOne(b) ? -1 : 1,
    );
    if (dates.some((date, at) => at > 0 && inOne(date) === inOne(dates[at - 1] as ExactDate))) continue;
    const keys = dates.map((date) => ({
      date: known(date),
      radius: 10 ** lot.between(0, 20),
      period: spanOf(BigInt(Math.round(10 ** lot.between(9, 23)))),
    }));
    const orbit: Orbit = { keys, zero: any() };
    const turn: Turn = { keys: keys.map(({ date, period }) => ({ date, period })), zero: orbit.zero };
    for (let at = 0; at < 10; at += 1) {
      const date = any();
      const words = `${JSON.stringify(orbit)} on ${JSON.stringify(date)}`;
      expect(offTheSum(orbit, date), words).toBeLessThan(1e-9);
      expect(degreesRound(turn, date), words).toBe(degreesRound(orbit, date));
      const radius = toNumber(precise(exactRadius(orbit, date)));
      expect(Math.abs(radiusAt(orbit, date) / radius - 1), words).toBeLessThan(1e-9);
      const { least, most } = distancesOf(orbit);
      expect(radiusAt(orbit, date), words).toBeGreaterThanOrEqual(least);
      expect(radiusAt(orbit, date), words).toBeLessThanOrEqual(most);
      const isBefore = inOne(date) < inOne(dates[0] as ExactDate);
      count[isBefore ? 'before' : inOne(date) > inOne(dates.at(-1) as ExactDate) ? 'after' : 'between'] += 1;
    }
  }
  expect(Math.min(...Object.values(count))).toBeGreaterThan(200);
});

test('on a date that is told more finely than in nanoseconds, a quick round is where the exact sum says as well', () => {
  const lot = chances(148n);
  const nanoseconds = (count: number) => spanOf(BigInt(count));
  for (let round = 0; round < 300; round += 1) {
    const start = on(lot.whole(-1e12, 400));
    const later = addSpan(start, nanoseconds(lot.whole(1, 1e6)));
    // From a few nanoseconds to a thousandth of a second.
    const period = () => nanoseconds(Math.round(10 ** lot.between(0.3, 6)));
    const keys = [start, later].map((date) => ({ date: known(date), period: period() }));
    for (const turn of [
      { period: period(), zero: start },
      { keys, zero: start },
    ] satisfies Turn[]) {
      const finer = `${lot.whole(1, 1e9)}`.padStart(lot.whole(9, 46), '0');
      const date = addSpan(start, { days: 0, nanoseconds: lot.whole(-1e6, 2e6), finer });
      expect(date.finer).toBeDefined();
      const words = `${JSON.stringify(turn)} on ${JSON.stringify(date)}`;
      expect(offTheSum(turn, date), words).toBeLessThan(1e-9);
    }
  }
});

/** By how many degrees something lies off the place that the slow and exact sum gives it. */
function offTheSum(round: Orbit | Turn, date: ExactDate): number {
  const { over, under } = turnsSince(round, date);
  const exact = (360 * Number(((over % under) * 2n ** 60n) / under)) / 2 ** 60;
  return Math.abs(asLongitude(degreesRound(round, date) - exact));
}

test('the period at a date is the time of one round there, up to what its pace changes in that time', () => {
  for (const days of [-5, 0.5, 4, 9, 20]) {
    const date = on(days);
    const [half, period] = [inOne(periodAt(SLOWER, date)) / 2n, inOne(periodAt(SLOWER, date))];
    const [from, to] = [-half, half].map((by) => turnsSince(SLOWER, addSpan(date, spanOf(by))));
    if (!from || !to) continue;
    const turns = toNumber(precise(to)) - toNumber(precise(from));
    expect(turns, `${days}, ${period}`).toBeCloseTo(1, 1);
  }
  expect(spanBetween(on(1), on(2))).toEqual({ days: 1, nanoseconds: 0 });
});

/** Degrees as a longitude, from -180 up to 180. */
function asLongitude(degrees: number): number {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}
