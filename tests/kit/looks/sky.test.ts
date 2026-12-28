import { describe, expect, test } from 'vitest';
import { addSpan, type ExactDate, SECONDS_A_DAY } from '../../../contract/time/dates.ts';
import { skyAt } from '../../../kit/looks/sky.ts';
import { randomWholes } from '../../random.ts';

/* Which clouds lie over a body at a date. */

const [DAY, YEAR] = [SECONDS_A_DAY, 365.25 * SECONDS_A_DAY];
/** The shortest span that a date knows. */
const TICK = { days: 0, nanoseconds: 1 };

const whole = randomWholes(5n);
/** Dates from today back to long before there was any sky. */
const DATES: readonly ExactDate[] = Array.from({ length: 300 }, (_, at) => {
  return { day: -whole(0, 10 ** (1 + (at % 12))), nanoseconds: whole(0, DAY * 1e9) };
});

describe('the sky at a date', () => {
  test('has at most two weathers, which together are one whole one', () => {
    for (const date of DATES) {
      const { strength, days, mean } = skyAt(date, 0);
      expect(strength[0] + strength[1]).toBeCloseTo(1, 12);
      expect(Math.min(...strength)).toBeGreaterThanOrEqual(0);
      // The winds draw the clouds out, and after some days nobody would take them for clouds.
      expect(Math.max(...days.map(Math.abs))).toBeLessThanOrEqual(3);
      expect(mean).toBe(0);
    }
  });

  test('never jumps, also where one weather makes room for the next one', () => {
    /** What is seen of each weather that is there at all. */
    const seen = (date: ExactDate) => {
      const { turned, days, strength } = skyAt(date, 0);
      return [0, 1].flatMap((which) => {
        const [turn = 0, ago = 0, share = 0] = [turned[which], days[which], strength[which]];
        return share > 1e-6 ? [{ turn, ago, share }] : [];
      });
    };
    let changes = 0;
    for (let day = -7; day < 40; day += 1) {
      for (const [before, after] of [
        [{ day, nanoseconds: DAY * 1e9 - 1 } as const, { day: day + 1, nanoseconds: 0 } as const],
        [{ day, nanoseconds: 0 } as const, addSpan({ day, nanoseconds: 0 }, TICK)],
      ] as const) {
        const [one, other] = [seen(before), seen(after)];
        expect(one).toHaveLength(other.length);
        for (const [at, { turn, ago, share }] of one.entries()) {
          expect(turn).toBeCloseTo(other[at]?.turn ?? Number.NaN, 12);
          expect(ago).toBeCloseTo(other[at]?.ago ?? Number.NaN, 9);
          expect(share).toBeCloseTo(other[at]?.share ?? Number.NaN, 9);
        }
      }
      if (
        skyAt({ day, nanoseconds: 0 }, 0).turned[0] !== skyAt({ day: day + 1, nanoseconds: 0 }, 0).turned[0]
      ) {
        changes += 1;
      }
    }
    expect(changes).toBeGreaterThan(10);
  });

  test('is another one from week to week', () => {
    const turns = Array.from({ length: 60 }, (_, at) => skyAt({ day: 7 * at, nanoseconds: 0 }, 0).turned[0]);
    expect(new Set(turns.map((turn) => turn.toFixed(3))).size).toBe(60);
    // About as many of them lie one way up as the other.
    expect(turns.filter((turn) => turn < 0).length).toBeGreaterThan(20);
    expect(turns.filter((turn) => turn > 0).length).toBeGreaterThan(20);
  });

  test('shows the mean of all weathers where they go by too fast to be seen', () => {
    const date = { day: 9860, nanoseconds: 0 };
    for (const pace of [0, DAY, 5 * DAY, -5 * DAY]) expect(skyAt(date, pace).mean).toBe(0);
    for (const pace of [10 * DAY, YEAR, 1e8 * YEAR, -YEAR]) expect(skyAt(date, pace).mean).toBe(1);
    const between = [6, 6.5, 7, 7.5, 8, 8.5, 9].map((days) => skyAt(date, days * DAY).mean);
    expect(between).toEqual([...between].sort((one, other) => one - other));
  });
});
