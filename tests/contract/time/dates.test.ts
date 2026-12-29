import { expect, test } from 'vitest';
import {
  addSpan,
  checkDate,
  compareDates,
  compareSpans,
  type ExactDate,
  goneOn,
  inNanoseconds,
  inSeconds,
  inSteps,
  isDuring,
  nanosecondsInDigits,
  reversed,
  rightBefore,
  type Span,
  spanBetween,
  spanOf,
  spanOfSteps,
  toNanoseconds,
} from '../../../contract/time/dates.ts';
import { dateInFinest, FINEST, inFinest, inOne } from '../../oracles/time.ts';
import { LAST, RELEASE, randomDates, randomFiner } from './made-up.ts';

const TICK = { days: 0, nanoseconds: 1 };
const TICK_BACK = { days: -1, nanoseconds: LAST };

/** The last digit that a date can have, and the date right before a whole nanosecond. */
const [FIRST_DIGIT, NINES] = [`${'0'.repeat(44)}1`, '9'.repeat(45)];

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

test('order, difference and sum are exact as well where a date is finer than a nanosecond', () => {
  const [dates, others, finer, more] = [
    randomDates(12n),
    randomDates(13n),
    randomFiner(14n),
    randomFiner(15n),
  ];
  for (const [at, whole] of dates.entries()) {
    const date: ExactDate = { ...whole, ...finer[at] };
    // Every other pair lies in one nanosecond, so that what is finer settles the order.
    const other: ExactDate = { ...(at % 2 === 0 ? whole : (others[at] ?? whole)), ...more[at] };
    const span = spanBetween(date, other);
    expect(Math.sign(compareDates(date, other))).toBe(Number(inFinest(date) - inFinest(other) > 0n) * 2 - 1);
    expect(inFinest(span)).toBe(inFinest(other) - inFinest(date));
    expect(inSteps(span)).toBe(inFinest(span));
    expect(inFinest(reversed(span))).toBe(-inFinest(span));
    expect(addSpan(date, span)).toEqual(other);
    expect(addSpan(other, reversed(span))).toEqual(date);
    expect(rightBefore(date)).toEqual(dateInFinest(inFinest(date) - 1n));
  }
});

test('what lies right before a date is as close as time is fine, across the start of a day as well', () => {
  expect(rightBefore({ day: 5, nanoseconds: 0 })).toEqual({ day: 4, nanoseconds: LAST, finer: NINES });
  expect(rightBefore({ day: 5, nanoseconds: 7, finer: FIRST_DIGIT })).toEqual({ day: 5, nanoseconds: 7 });
  expect(rightBefore({ day: 5, nanoseconds: 7, finer: '1' })).toEqual({
    day: 5,
    nanoseconds: 7,
    finer: `0${'9'.repeat(44)}`,
  });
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
  const short = (finer: string): Span => ({ ...none, finer });
  const inOrder = [
    back,
    { ...back, finer: '9' },
    none,
    short(FIRST_DIGIT),
    short('09'),
    short('1'),
    short('12'),
    tick,
  ];
  expect(inOrder.toReversed().sort(compareSpans)).toEqual(inOrder);
});

test('a part of a nanosecond is rounded down, before day 0 as well as after', () => {
  expect(spanOf(7n, 2n)).toEqual({ days: 0, nanoseconds: 3 });
  expect(spanOf(-7n, 2n)).toEqual({ days: -1, nanoseconds: LAST - 3 });
  expect(spanOf(-8n, 2n)).toEqual({ days: -1, nanoseconds: LAST - 3 });
  expect(spanOf(0n, 2n)).toEqual({ days: 0, nanoseconds: 0 });
});

test('a span is counted in the finest steps while it is shorter than a thousandth of a second, whichever way it runs', () => {
  expect(spanOfSteps(1n)).toEqual({ days: 0, nanoseconds: 0, finer: FIRST_DIGIT });
  expect(spanOfSteps(-1n)).toEqual({ days: -1, nanoseconds: LAST, finer: NINES });
  expect(spanOfSteps(FINEST, 3n)).toEqual({ days: 0, nanoseconds: 0, finer: '3'.repeat(45) });
  expect(spanOfSteps(-FINEST, 3n)).toEqual({ days: -1, nanoseconds: LAST, finer: `${'6'.repeat(44)}6` });
  const thousandth = 1_000_000n * FINEST;
  expect(spanOfSteps(thousandth - 1n)).toEqual({ days: 0, nanoseconds: 999_999, finer: NINES });
  expect(spanOfSteps(thousandth + 1n)).toEqual({ days: 0, nanoseconds: 1_000_000 });
  expect(spanOfSteps(1n - thousandth)).toEqual({
    days: -1,
    nanoseconds: LAST - 999_999,
    finer: FIRST_DIGIT,
  });
  expect(spanOfSteps(-thousandth - 1n)).toEqual({ days: -1, nanoseconds: LAST - 1_000_000 });
});

test('a date that has gone on for a thousandth of a second does without what is finer than a nanosecond', () => {
  const from: ExactDate = { day: 5, nanoseconds: 7, finer: '25' };
  expect(goneOn(from, { days: 0, nanoseconds: 999_999, finer: '5' })).toEqual({
    day: 5,
    nanoseconds: 1_000_006,
    finer: '75',
  });
  expect(goneOn(from, { days: 0, nanoseconds: 1_000_000 })).toEqual({ day: 5, nanoseconds: 1_000_007 });
  expect(goneOn(from, reversed({ days: 0, nanoseconds: 1, finer: '25' }))).toEqual({
    day: 5,
    nanoseconds: 6,
  });
});

test('a span as one decimal number is right to its last digits, however short it is', () => {
  const short: Span = { days: 0, nanoseconds: 0, finer: `${'0'.repeat(26)}3` };
  const seconds = [short, reversed(short), { days: 2, nanoseconds: 500_000_000 }].map(inSeconds);
  expect(seconds.map((number) => number.toPrecision(15))).toEqual(
    [3e-36, -3e-36, 172_800.5].map((number) => number.toPrecision(15)),
  );
  const nanoseconds = [short, reversed(short), { days: 0, nanoseconds: 7, finer: '25' }].map(inNanoseconds);
  expect(nanoseconds.map((number) => number.toPrecision(15))).toEqual(
    [3e-27, -3e-27, 7.25].map((number) => number.toPrecision(15)),
  );
});

test('the nanoseconds of a date stand in digits, and what is finer after a point', () => {
  expect(nanosecondsInDigits({ nanoseconds: 7 })).toBe('7');
  expect(nanosecondsInDigits({ nanoseconds: 7, finer: '025' })).toBe('7.025');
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
  expect(checkDate({ day: 5, nanoseconds: 7, finer: '2500' })).toEqual({
    value: { day: 5, nanoseconds: 7, finer: '25' },
  });
  expect(checkDate({ day: 5, nanoseconds: 7, finer: '00' })).toEqual({ value: { day: 5, nanoseconds: 7 } });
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
  [
    { day: 5, nanoseconds: 0, finer: 25 },
    'What is finer than a nanosecond is 25. Give the digits after the point, and 45 of them at most.',
  ],
  [{ day: 5, nanoseconds: 0, finer: '1'.repeat(46) }, 'and 45 of them at most.'],
])('a wrong date gets a plain message: %j', ([given, fault]) => {
  expect(checkDate(given).fault).toContain(fault);
});
