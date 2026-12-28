import { describe, expect, test, vi } from 'vitest';
import { stepOf } from '../../apps/rig/about.ts';
import { covered } from '../../apps/rig/first/line.ts';
import { askedOf, within } from '../../apps/rig/frames.ts';
import type { Shown } from '../../apps/rig/pictures.ts';
import { spreadOf } from '../../apps/rig/spread.ts';
import { stepsDuring } from '../../apps/rig/trials/held.ts';
import { randomWholes } from '../random.ts';

/* How readings are summed up. */

describe('a spread', () => {
  /** The smallest reading that at least so many of every hundred do not pass, found by asking each of them. */
  function slowly(readings: readonly number[], percent: number): number | undefined {
    const isEnough = (most: number) => {
      return 100 * readings.filter((one) => one <= most).length >= percent * readings.length;
    };
    return readings.filter(isEnough).sort((one, other) => one - other)[0];
  }

  test('says how many readings do not pass each of its numbers', () => {
    const random = randomWholes(3n);
    for (let round = 0; round < 300; round += 1) {
      const readings = Array.from({ length: random(1, 250) }, () => random(0, 400) / 8);
      expect(spreadOf(readings)).toEqual({
        count: readings.length,
        middle: slowly(readings, 50),
        p95: slowly(readings, 95),
        p99: slowly(readings, 99),
        most: Math.max(...readings),
      });
    }
  });

  test('sorts readings as numbers, and not as words', () => {
    expect(spreadOf([9, 10, 100])).toMatchObject({ middle: 10, most: 100 });
  });

  test('of nothing is refused, and so is one of something that is no number', () => {
    expect(() => spreadOf([])).toThrow('There is no reading to sum up.');
    expect(() => spreadOf([1, Number.NaN])).toThrow('There is no reading to sum up.');
  });
});

test('the time that files were on their way counts once where two overlap, and never after the end', () => {
  const random = randomWholes(4n);
  for (let round = 0; round < 300; round += 1) {
    const stretches = Array.from({ length: random(0, 7) }, () => {
      const from = random(0, 100);
      return [from, from + random(0, 40)] as const;
    });
    const end = random(0, 140);
    const moments = Array.from({ length: end }, (_, moment) => moment);
    const busy = moments.filter((moment) => stretches.some(([from, to]) => from <= moment && moment < to));
    expect(covered(stretches, end)).toBe(busy.length);
  }
});

test.for([
  { what: 'rounded to 100 microseconds', times: [0.1, 1.3, 0.7], step: 100_000 },
  { what: 'that counts every 41 nanoseconds', times: [0.000041, 0.00082, 0.123], step: 41 },
  { what: 'whose times are all alike', times: [0.5, 0.5, 0.5], step: 500_000 },
  { what: 'that has told nothing', times: [], step: 0 },
])('the step of a timer $what is found', ({ times, step }) => {
  expect(stepOf(times)).toBe(step);
});

describe('the pictures while the page is held', () => {
  const at = (...instants: number[]): Shown[] => instants.map((at, turn) => ({ at, turn }));

  test('are those with any part of the time between them in it', () => {
    expect(stepsDuring([100, 200], at(20, 60, 110, 150, 190, 240, 300))).toEqual([50, 40, 40, 50]);
  });

  test('leave the whole gap to be seen, though it began before and ended after', () => {
    expect(stepsDuring([100, 200], at(80, 260, 280))).toEqual([180]);
  });

  test('count once where two were seen at one instant', () => {
    expect(stepsDuring([100, 200], at(90, 120, 120, 210))).toEqual([30, 90]);
  });
});

describe('a page in a frame', () => {
  test('reads what the rig asks of it', () => {
    expect(askedOf('?thread=page&refresh=8.333&every=2&soonest=3&size=tiny')).toEqual({
      thread: 'page',
      isTiny: true,
      rhythm: { refresh: 8.333, every: 2, soonest: 3 },
    });
  });

  test('can be opened by hand, and then takes the ordinary', () => {
    expect(askedOf('')).toEqual({
      thread: 'worker',
      isTiny: false,
      rhythm: { refresh: 1000 / 60, every: 1 },
    });
  });

  test('is given up when it takes too long', async () => {
    vi.useFakeTimers();
    try {
      const waited = within(60_000, new Promise(() => {}));
      const refused = expect(waited).rejects.toThrow('It did not end within 60 s.');
      await vi.advanceTimersByTimeAsync(60_000);
      await refused;
      await expect(within(60_000, Promise.resolve('told'))).resolves.toBe('told');
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
