import { expect, test } from 'vitest';
import { calendarOf } from '../../../contract/time/calendar.ts';
import { addSpan, spanBetween } from '../../../contract/time/dates.ts';
import { type GivenDate, readGivenDate } from '../../../contract/time/given.ts';
import { randomWholes } from '../../random.ts';
import { RELEASE, sound } from './made-up.ts';

const calendar = sound(calendarOf(RELEASE.calendar));
const HALF_A_DAY = 43_200_000_000_000;

test.for<[string, GivenDate, string, { days: number; nanoseconds: number }]>([
  ['a year of 366 days', 120, '0120-07-02 00:00:00', { days: 183, nanoseconds: 0 }],
  ['a year of 365 days', 121, '0121-07-02 12:00:00', { days: 182, nanoseconds: HALF_A_DAY }],
  ['a year in words', '121', '0121-07-02 12:00:00', { days: 182, nanoseconds: HALF_A_DAY }],
  ['a month', '120-02', '0120-02-15 12:00:00', { days: 14, nanoseconds: HALF_A_DAY }],
  ['a day', '120-03-09', '0120-03-09 12:00:00', { days: 0, nanoseconds: HALF_A_DAY }],
  ['a full date', '120-03-09 14:30:05', '0120-03-09 14:30:05', { days: 0, nanoseconds: 0 }],
  [
    'a year with a doubt',
    { year: -300_000_000, doubt: 2_000_000 },
    '-300000000-07-02 00:00:00',
    { days: 730_485_000, nanoseconds: 0 },
  ],
  ['a span', { from: 1200, to: 1250 }, '1225-07-02 00:00:00', { days: 9_314, nanoseconds: 0 }],
  [
    'a span whose best date is early',
    { from: 1200, to: 1250, best: 1210 },
    '1210-07-02 12:00:00',
    { days: 14_792, nanoseconds: HALF_A_DAY },
  ],
  [
    'a span whose best date is late',
    { from: 1200, to: 1250, best: '1245' },
    '1245-07-02 12:00:00',
    { days: 16_619, nanoseconds: HALF_A_DAY },
  ],
])('%s becomes one exact date and a doubt', ([, given, words, doubt]) => {
  const read = sound(readGivenDate(given, calendar));
  expect(calendar.inWords(read.date)).toBe(words);
  expect(read.doubt).toEqual(doubt);
});

test('the doubt reaches both ends of what the source says, and no further', () => {
  const random = randomWholes(9n);
  for (let count = 0; count < 10_000; count += 1) {
    const from = random(-13_800_000_000, 2_000);
    const to = random(from, 2_001);
    const { date, doubt } = sound(readGivenDate({ from, to }, calendar));
    const begins = sound(calendar.read(String(from))).from;
    const ends = sound(calendar.read(String(to))).to;
    expect(spanBetween(begins, date)).toEqual(doubt);
    expect(addSpan(date, doubt)).toEqual(ends);
  }
});

test('a middle that falls between two nanoseconds goes down, and the doubt still reaches the end', () => {
  const given = { from: '120-03-09 00:00', to: '120-03-09 00:00:00.000000005' };
  expect(readGivenDate(given, calendar)).toEqual({
    value: { date: { day: 0, nanoseconds: 2 }, doubt: { days: 0, nanoseconds: 3 } },
  });
});

test.for<[unknown, string]>([
  [1200.5, 'The date is 1200.5. Give a whole year, or a date in words.'],
  ['the ides', '"the ides" is no date of this calendar.'],
  [
    undefined,
    'The date is missing. Give a year, a date in words, a year with a doubt, as in { year: 1200, doubt: 5 }',
  ],
  [null, 'The date is null. Give a year'],
  [{ year: 1200 }, 'The date is {"year":1200}. Give a year'],
  [{ from: 1200, until: 1250 }, 'The date is {"from":1200,"until":1250}. Give a year'],
  [{ year: 1200.5, doubt: 5 }, 'The year is 1200.5. Beside a doubt, give a whole year.'],
  [{ year: 1200, doubt: 0 }, 'The doubt is 0. Give whole years, and at least 1.'],
  [{ year: 1200, doubt: -5 }, 'The doubt is -5. Give whole years, and at least 1.'],
  [{ year: 1200, doubt: 2.5 }, 'The doubt is 2.5. Give whole years, and at least 1.'],
  [
    { year: 1200, doubt: 9e15 },
    'The count of years is 9000000000000000. Give no more than 10,000,000,000,000.',
  ],
  [{ year: 1e14, doubt: 5 }, 'The year 100000000000000 is too far away to be exact.'],
  [{ from: 1200, to: undefined }, 'The date is missing. Give a whole year, or a date in words.'],
  [{ from: '1200-13', to: 1250 }, 'The month is 13. Give one from 1 to 12.'],
  [
    { from: 1250, to: 1200 },
    'The span runs from 1250 back to 1200. Give a "to" that does not start before the "from".',
  ],
  // The one year ends as the other starts, and that is no span either.
  [{ from: 1200, to: 1199 }, 'The span runs from 1200 back to 1199.'],
  [{ from: '1200-06', to: 1200 }, 'The span runs from "1200-06" back to 1200.'],
  [{ from: 1200, to: 1250, best: 1251 }, 'The best date, 1251, lies outside its span from 1200 to 1250.'],
  [
    { from: 1200, to: 1250, best: '1199-12-31' },
    'The best date, "1199-12-31", lies outside its span from 1200 to 1250.',
  ],
])('a wrong date in a recipe gets a plain message: %j', ([given, fault]) => {
  expect(readGivenDate(given, calendar).fault).toContain(fault);
});
