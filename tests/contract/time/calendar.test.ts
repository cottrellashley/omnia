import { expect, test } from 'vitest';
import { calendarOf } from '../../../contract/time/calendar.ts';
import { everyDay } from '../../oracles/time.ts';
import { randomWholes } from '../../random.ts';
import { gregorianFrom, LAST, RELEASE, randomDates, randomFiner, sound } from './made-up.ts';

const calendar = sound(calendarOf(RELEASE.calendar));

test('every day of 800 years follows the one before it, across year 0', () => {
  const counted = gregorianFrom('-400-01-01');
  let day = 0;
  for (const [year, month, dayOfMonth] of everyDay(-400, 399)) {
    const words = `${year}-${month}-${dayOfMonth}`;
    const [sign, digits] = [year < 0 ? '-' : '', String(Math.abs(year)).padStart(4, '0')];
    const shown = `${sign}${digits}-${String(month).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`;
    const { value } = counted.read(words);
    if (value?.from.day !== day || value.to.day !== day + 1) expect.fail(`${words} is not day ${day}`);
    if (counted.inWords(value.from) !== `${shown} 00:00:00`) expect.fail(`day ${day} is not ${shown}`);
    day += 1;
  }
  expect(day).toBe(2 * 146_097);
});

test('years far away are like the years near by, 400 years at a time', () => {
  const random = randomWholes(6n);
  for (let count = 0; count < 10_000; count += 1) {
    const [near, cycles] = [random(-400, 400), random(-34_500_000, 34_500_001)];
    const [here, there] = [near, near + cycles * 400].map((year) => sound(calendar.read(String(year))));
    expect((there?.from.day ?? 0) - (here?.from.day ?? 0)).toBe(cycles * 146_097);
    expect((there?.to.day ?? 0) - (here?.to.day ?? 0)).toBe(cycles * 146_097);
  }
});

// The counts are the ones that astronomers and computers use: day 2,299,161, day 2,440,588 and day 2,451,545.
test('the days between dates that others have counted come out the same', () => {
  const counted = gregorianFrom('2000-01-01');
  const days = ['1970-01-01', '1582-10-15', '1-1-1', '0-3-1'].map(
    (words) => sound(counted.read(words)).from.day,
  );
  expect(days).toEqual([-10_957, -152_384, -730_119, -730_425]);
});

test('to the calendar and back gives the same date', () => {
  const [dates, finer] = [randomDates(7n), randomFiner(17n)];
  for (const [at, whole] of dates.entries()) {
    for (const date of [whole, { ...whole, ...finer[at] }]) {
      const { from, to } = sound(calendar.read(calendar.inWords(date)));
      expect(from).toEqual(date);
      expect(to).toEqual(date);
    }
  }
});

test('a date is written to its last digit, and with no more digits than it needs', () => {
  const written = [
    { day: 0, nanoseconds: 0 },
    { day: 0, nanoseconds: 1 },
    { day: 0, nanoseconds: 1, finer: '25' },
    { day: 0, nanoseconds: 0, finer: `${'0'.repeat(26)}1` },
    { day: 0, nanoseconds: 52_205_250_000_000 },
    { day: -1, nanoseconds: LAST },
    { day: -43_897, nanoseconds: 0 },
    { day: -43_898, nanoseconds: 0 },
    RELEASE.first,
  ].map((date) => calendar.inWords(date));
  expect(written).toEqual([
    '0120-03-09 00:00:00',
    '0120-03-09 00:00:00.000000001',
    '0120-03-09 00:00:00.00000000125',
    '0120-03-09 00:00:00.000000000000000000000000000000000001',
    '0120-03-09 14:30:05.25',
    '0120-03-08 23:59:59.999999999',
    '0000-01-01 00:00:00',
    '-0001-12-31 00:00:00',
    '-13799999880-03-09 00:00:00',
  ]);
});

test('words name a whole year, a whole month, a whole day or one instant', () => {
  const at = (words: string) => sound(calendar.read(words));
  const midnight = (day: number) => ({ day, nanoseconds: 0 });
  expect(at('120')).toEqual({ from: midnight(-68), to: midnight(298) });
  expect(at('120-02')).toEqual({ from: midnight(-37), to: midnight(-8) });
  expect(at('120-03-09')).toEqual({ from: midnight(0), to: midnight(1) });
  const instant = { day: 0, nanoseconds: 52_200_000_000_000 };
  for (const words of ['120-03-09 14:30', '0120-3-9T14:30:00', ' 120-03-09 14:30:00.000 ']) {
    expect(at(words)).toEqual({ from: instant, to: instant });
  }
  expect(at('-0')).toEqual(at('0'));
  // Zeros at its end say nothing more, so the date is held without them.
  const finer = { ...instant, finer: '5' };
  expect(at('120-03-09 14:30:00.000000000500')).toEqual({ from: finer, to: finer });
});

test('where day 0 falls moves every date by the same days, and changes nothing else', () => {
  const moved = gregorianFrom('-5000-12-31');
  const { day: days } = sound(calendar.read('-5000-12-31')).from;
  for (const date of randomDates(8n).slice(0, 1_000)) {
    expect(moved.inWords({ ...date, day: date.day - days })).toBe(calendar.inWords(date));
  }
});

test('400 years at their mean length take as many days as any 400 years do', () => {
  expect(calendar.years(400)).toEqual({ value: { days: 146_097, nanoseconds: 0 } });
  expect(calendar.years(1)).toEqual({ value: { days: 365, nanoseconds: 20_952_000_000_000 } });
  // A count may be a fraction, and is rounded only once. A third of a year is 10,518,984 seconds.
  expect(calendar.years(1n, 3n)).toEqual({ value: { days: 121, nanoseconds: 64_584_000_000_000 } });
  expect(calendar.years(-1n, 8n)).toEqual({ value: { days: -46, nanoseconds: 29_781_000_000_000 } });
  expect(calendar.years(0.5).fault).toBe('The count of years is 0.5. Give a whole number.');
  expect(calendar.years(1e15).fault).toBe(
    'The count of years is 1000000000000000. Give no more than 10,000,000,000,000.',
  );
  expect(calendar.years(-100_000_000_000_005n, 10n).fault).toContain('is -10000000000000.5.');
});

test('every date of the furthest years is exact, from the furthest day 0', () => {
  const far = gregorianFrom('-10000000000000-01-01');
  const lastInstant = '10000000000000-12-31 23:59:59.999999999';
  expect(far.inWords(sound(far.read(lastInstant)).from)).toBe(lastInstant);
});

test.for<[string, string]>([
  [
    'the ides',
    '"the ides" is no date of this calendar. Write the year first, as in 120, 120-03, 120-03-09 or',
  ],
  ['', '"" is no date of this calendar.'],
  ['09.03.120', '"09.03.120" is no date of this calendar.'],
  ['120.5', '"120.5" is no date of this calendar.'],
  ['120-03-09 14', '"120-03-09 14" is no date of this calendar.'],
  ['120-13', 'The month is 13. Give one from 1 to 12.'],
  ['120-00-09', 'The month is 0. Give one from 1 to 12.'],
  ['121-02-29', 'February of the year 121 has 28 days, so it has no day 29.'],
  ['-100-02-29', 'February of the year -100 has 28 days, so it has no day 29.'],
  ['120-04-00', 'April of the year 120 has 30 days, so it has no day 0.'],
  ['120-03-09 24:00', 'The hour is 24. Give one from 0 to 23.'],
  ['120-03-09 14:60', 'The minute is 60. Give one from 0 to 59.'],
  ['120-03-09 23:59:60', 'The second is 60. Give one from 0 to 59.'],
  [
    '10000000000001',
    'The year 10000000000001 is too far away to be exact. Stay within 10,000,000,000,000 years.',
  ],
])('words that name no date get a plain message: %j', ([words, fault]) => {
  expect(calendar.read(words).fault).toContain(fault);
});

test.for<[string, string, string]>([
  ['martian', '120-03-09', 'There is no calendar "martian". Name one of these: gregorian.'],
  [
    'gregorian',
    '120-03-32',
    'Day 0 cannot be placed. March of the year 120 has 31 days, so it has no day 32.',
  ],
  ['gregorian', '120-03', 'Day 0 cannot be placed at "120-03". Name one day, as in 120-03-09.'],
  [
    'gregorian',
    '120-03-09 14:30',
    'Day 0 cannot be placed at "120-03-09 14:30". Name one day, as in 120-03-09.',
  ],
])('a release with no such calendar gets a plain message: %j from %j', ([name, dayZero, fault]) => {
  expect(calendarOf({ name, dayZero })).toEqual({ fault });
});
