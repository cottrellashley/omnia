import { expect, test } from 'vitest';
import { addSpan, compareDates, type ExactDate, isDuring } from '../../../contract/time/dates.ts';
import { notchAt, shareGone } from '../../../contract/time/notches.ts';
import { precise, toNumber } from '../../oracles/precise.ts';
import { inOne } from '../../oracles/time.ts';
import { randomWholes } from '../../random.ts';
import { randomDates } from './made-up.ts';

const A_TICK = { days: 0, nanoseconds: 1 };
const A_TICK_BACK = { days: -1, nanoseconds: 86_399_999_999_999 };

/** Some of the random dates, each once and in order. */
function notchesFrom(dates: readonly ExactDate[]): ExactDate[] {
  return dates
    .toSorted(compareDates)
    .filter((date, at, all) => at === 0 || inOne(date) !== inOne(all[at - 1] ?? date));
}

test('what starts at one notch and ends at another is there exactly when it should be', () => {
  const random = randomWholes(21n);
  const dates = randomDates(22n);
  const notches = notchesFrom(dates.slice(0, 200));
  // Every notch is tried one tick before, on it, and one tick after, and many dates between them as well.
  const tried = [
    ...notches.flatMap((notch) => [addSpan(notch, A_TICK_BACK), notch, addSpan(notch, A_TICK)]),
    ...dates.slice(200),
  ];
  for (const date of tried) {
    const reached = notchAt(notches, date);
    const start = random(0, notches.length - 1);
    const end = random(start + 1, notches.length);
    const [from, to] = [notches[start], notches[end]] as [ExactDate, ExactDate];
    expect(start <= reached && reached < end).toBe(isDuring(date, { from, to }));
  }
});

test('before its first notch a page has reached none, and one with no notches never does', () => {
  const [first, ...later] = notchesFrom(randomDates(23n).slice(0, 5)) as [ExactDate, ...ExactDate[]];
  expect(notchAt([first, ...later], addSpan(first, A_TICK_BACK))).toBe(-1);
  expect(notchAt([], first)).toBe(-1);
});

test('the share that is gone is that of plain fractions, at both ends and between them', () => {
  const dates = randomDates(24n);
  for (let at = 0; at + 2 < dates.length; at += 3) {
    const [from, date, to] = dates.slice(at, at + 3).toSorted(compareDates) as [
      ExactDate,
      ExactDate,
      ExactDate,
    ];
    if (inOne(from) === inOne(to)) continue;
    const exact = toNumber(precise({ over: inOne(date) - inOne(from), under: inOne(to) - inOne(from) }));
    expect(Math.abs(shareGone(from, to, date) - exact)).toBeLessThanOrEqual(2 ** -52);
    expect(shareGone(from, to, from)).toBe(0);
    expect(shareGone(from, to, to)).toBe(1);
    expect(shareGone(from, to, addSpan(from, A_TICK_BACK))).toBe(0);
    expect(shareGone(from, to, addSpan(to, A_TICK))).toBe(1);
  }
});

test('while the date goes on, the share never goes back', () => {
  const [from, to] = [
    { day: -44_000_000, nanoseconds: 5 },
    { day: 7_000_000, nanoseconds: 1 },
  ];
  for (const middle of randomDates(25n).slice(0, 500)) {
    const date = {
      day: Math.round((middle.day / 5_040_346_500_000) * 44_000_000),
      nanoseconds: middle.nanoseconds,
    };
    expect(shareGone(from, to, addSpan(date, A_TICK))).toBeGreaterThanOrEqual(shareGone(from, to, date));
  }
});

test('a share between a date and itself is refused', () => {
  const date = { day: 3, nanoseconds: 0 };
  expect(() => shareGone(date, date, date)).toThrow('from one date to a later one');
});
