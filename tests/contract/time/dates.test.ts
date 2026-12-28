import { expect, test } from 'vitest';
import {
  addSpan,
  checkDate,
  compareDates,
  compareSpans,
  type ExactDate,
  isDuring,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../../contract/time/dates.ts';
import { inOne } from '../../oracles/time.ts';
import { LAST, RELEASE, randomDates } from './made-up.ts';

const TICK = { days: 0, nanoseconds: 1 };
const TICK_BACK = { days: -1, nanoseconds: LAST };

test.for<[string, ExactDate, ExactDate]>([
  ['a change of day', { day: 4, nanoseconds: LAST }, { day: 5, nanoseconds: 0 }],
  ['day 0', { day: -1, nanoseconds: LAST }, { day: 0, nanoseconds: 0 }],
  ['the first day of a release', { day: RELEASE.first.day - 1, nanoseconds: LAST }, RELEASE.first],
  ['its present instant', { ...RELEASE.present, nanoseconds: 34_199_999_999_999 }, RELEASE.present],
])('order and difference are exact one tick across %s', ([, before, after]) => {
  expect(compareDates(before, after)).toBeLessThan(0);
  expect(compareDates(after, before)).toBeGreaterThan(0);
  expect(compareDates(after, { ...after })).toBe(0);
  expect(spanBetween(before, after)).toEqual(TICK);
  expect(spanBetween(after, before)).toEqual(TICK_BACK);
  expect(addSpan(before, TICK)).toEqual(after);
  expect(addSpan(after, TICK_BACK)).toEqual(before);
});

test('order, difference and sum agree with plain arithmetic on one whole number', () => {
  const others = randomDates(2n);
  for (const [at, date] of randomDates(1n).entries()) {
    const other = others[at] ?? date;
    const span = spanBetween(date, other);
    expect(Math.sign(compareDates(date, other))).toBe(Number(inOne(date) > inOne(other)) * 2 - 1);
    expect(inOne(span)).toBe(inOne(other) - inOne(date));
    expect(addSpan(date, span)).toEqual(other);
    expect(toNanoseconds(span)).toBe(inOne(span));
    expect(spanOf(toNanoseconds(span))).toEqual(span);
  }
});

test('a thing is there from its first tick, and gone at the tick of its end', () => {
  const ends = randomDates(4n);
  for (const [at, date] of randomDates(3n).entries()) {
    const other = ends[at] ?? date;
    const [from, to] = compareDates(date, other) < 0 ? [date, other] : [other, date];
    const life = { from, to };
    const near = [
      addSpan(from, TICK_BACK),
      from,
      addSpan(from, TICK),
      addSpan(to, TICK_BACK),
      to,
      addSpan(to, TICK),
    ];
    expect(near.map((tick) => isDuring(tick, life))).toEqual([false, true, true, true, false, false]);
  }
});

test('a happening one tick long is there for that tick alone', () => {
  const from = { day: -1, nanoseconds: LAST };
  const life = { from, to: addSpan(from, TICK) };
  expect(isDuring(addSpan(from, TICK_BACK), life)).toBe(false);
  expect(isDuring(from, life)).toBe(true);
  expect(isDuring(addSpan(from, TICK), life)).toBe(false);
});

test('spans are ordered by their length, and one that runs back comes first', () => {
  const [back, none, tick, day] = [TICK_BACK, { days: 0, nanoseconds: 0 }, TICK, { days: 1, nanoseconds: 0 }];
  expect([day, tick, back, none].sort(compareSpans)).toEqual([back, none, tick, day]);
});

test('a part of a nanosecond is rounded down, before day 0 as well as after', () => {
  expect(spanOf(7n, 2n)).toEqual({ days: 0, nanoseconds: 3 });
  expect(spanOf(-7n, 2n)).toEqual({ days: -1, nanoseconds: LAST - 3 });
  expect(spanOf(-8n, 2n)).toEqual({ days: -1, nanoseconds: LAST - 3 });
  expect(spanOf(0n, 2n)).toEqual({ days: 0, nanoseconds: 0 });
});

// This is the one place in the repository where a date stands in a single decimal number, to show what that would lose.
test('a date built from one decimal number of years does not come back, and an exact date does', () => {
  const daysAYear = 365.2425;
  const inYears = ({ day, nanoseconds }: ExactDate) => (day + nanoseconds / (LAST + 1)) / daysAYear;
  const fromYears = (years: number) => {
    const day = Math.floor(years * daysAYear);
    return { day, nanoseconds: Math.floor((years * daysAYear - day) * (LAST + 1)) };
  };
  const lost = randomDates(5n).filter((date) => compareDates(fromYears(inYears(date)), date) !== 0);
  expect(lost.length).toBeGreaterThan(9_900);

  const halfAMinuteLater = addSpan(RELEASE.first, { days: 0, nanoseconds: 30_000_000_000 });
  expect(inYears(halfAMinuteLater)).toBe(inYears(RELEASE.first));
  expect(compareDates(RELEASE.first, halfAMinuteLater)).toBeLessThan(0);
});

test('a sum that goes further than whole numbers are exact is refused, and never rounded', () => {
  const far = { day: Number.MAX_SAFE_INTEGER, nanoseconds: LAST };
  expect(() => addSpan(far, TICK)).toThrow('This date is too far from day 0 to be exact.');
  expect(() => spanOf(2n ** 200n)).toThrow('This date is too far from day 0 to be exact.');
});

test('a date from outside is checked', () => {
  const link = JSON.parse(JSON.stringify(RELEASE.first));
  expect(checkDate(link)).toEqual({ value: RELEASE.first });
  expect(checkDate({ day: -0, nanoseconds: 0 })).toEqual({ value: { day: 0, nanoseconds: 0 } });
});

test.for<[unknown, string]>([
  [{ nanoseconds: 0 }, 'The day is missing. Give a whole number of days, counted from day 0 of the release.'],
  [{ day: 1.5, nanoseconds: 0 }, 'The day is 1.5. Give a whole number of days'],
  [{ day: '5', nanoseconds: 0 }, 'The day is "5". Give a whole number of days'],
  [{ day: 2 ** 53, nanoseconds: 0 }, 'The day is 9007199254740992. Give a whole number of days'],
  [null, 'The day is missing.'],
  [{ day: 5 }, 'The nanoseconds are missing. Give a whole number from 0 to 86,399,999,999,999'],
  [{ day: 5, nanoseconds: -1 }, 'The nanoseconds are -1. Give a whole number from 0 to 86,399,999,999,999'],
  [{ day: 5, nanoseconds: LAST + 1 }, 'The nanoseconds are 86400000000000.'],
])('a wrong date gets a plain message: %j', ([given, fault]) => {
  expect(checkDate(given).fault).toContain(fault);
});
