import { expect, test } from 'vitest';
import { type Reader, read } from '../../../contract/reading.ts';
import { addSpan } from '../../../contract/time/dates.ts';
import {
  date,
  duration,
  instant,
  isThere,
  type Life,
  lengthOfTime,
  life,
  onceRound,
  standTogether,
} from '../../../contract/time/life.ts';
import { gregorianFrom, LAST, RELEASE } from './made-up.ts';

const DATING = { calendar: gregorianFrom('2000-01-01'), present: RELEASE.present };
const HOUR = 3_600_000_000_000;

function sound<Value>(reader: Reader<Value>, given: unknown): Value {
  const { value, faults } = read(reader, given);
  if (faults) throw new Error(faults.map(({ said }) => said).join('\n'));
  return value;
}

test.for([
  ['1 second', 0, 1_000_000_000],
  ['90 minutes', 0, 1.5 * HOUR],
  ['23.9345 hours', 0, 86_164_200_000_000],
  ['31.7 hours', 1, 7.7 * HOUR],
  ['365.25636 days', 365, 22_149_504_000_000],
  // A year of the calendar is 365.2425 days in the mean, so four of them are 1,460.97 days.
  ['4 years', 1_460, 83_808_000_000_000],
  ['0.4 years', 146, 8_380_800_000_000],
  // As many digits may follow the point as a source gives. Orbits are known to more than nine.
  ['365.2563630040000 days', 365, 22_149_763_545_600],
  ['12345.123456789 years', 4_508_963, 65_159_964_547_128],
  // 374,347,972.149511556952 seconds, and the last three digits are less than a nanosecond.
  ['11.862615000001 years', 4_332, 63_172_149_511_556],
  // From a thousandth of a second on, half a nanosecond is rounded down, to the start of the one that it falls in.
  ['0.1234567890123456 seconds', 0, 123_456_789],
  ['2.5 x 10^3 seconds', 0, 2_500_000_000_000],
  ['0.000000001 seconds', 0, 1],
  ['-0.5 days', -1, 12 * HOUR],
  ['-1 second', -1, 86_399_000_000_000],
] as [words: string, days: number, nanoseconds: number][])('%s is exact', ([words, days, nanoseconds]) => {
  expect(sound(lengthOfTime(DATING), words)).toEqual({ days, nanoseconds });
});

test('a length of time falls to the start of its nanosecond', () => {
  // The mean year is 31,556,952 seconds, so a ten-millionth of one is 3,155,695,200 nanoseconds.
  expect(sound(lengthOfTime(DATING), '0.0000001 years')).toEqual({ days: 0, nanoseconds: 3_155_695_200 });
  // A ten-millionth of a minute is 6,000 nanoseconds, and a billionth is 60.
  expect(sound(lengthOfTime(DATING), '0.000000001 minutes')).toEqual({ days: 0, nanoseconds: 60 });
});

test.for([
  ['10^-36 seconds', `${'0'.repeat(26)}1`],
  ['3 x 10^-36 seconds', `${'0'.repeat(26)}3`],
  ['5.391247 x 10^-44 seconds', `${'0'.repeat(34)}5391247`],
  // What is finer than the finest step is rounded down as well.
  ['1.99 x 10^-54 seconds', `${'0'.repeat(44)}1`],
])('%s is exact, though it is far shorter than a nanosecond', ([words, finer]) => {
  expect(sound(lengthOfTime(DATING), words)).toEqual({ days: 0, nanoseconds: 0, finer });
});

test('what comes round takes longer than nothing, and a nanosecond at least', () => {
  expect(read(duration(DATING), '-3 days').faults?.[0]?.said).toContain('longer than nothing');
  expect(sound(duration(DATING), '3 days')).toEqual({ days: 3, nanoseconds: 0 });
  expect(sound(duration(DATING), '10^-36 seconds').finer).toHaveLength(27);
  expect(read(duration(DATING), '10^-60 seconds').faults?.[0]?.said).toContain('longer than nothing');

  expect(read(onceRound(DATING), '10^-36 seconds').faults?.[0]?.said).toContain(
    'This would come round in less than a nanosecond. Give a longer time, or let it keep still.',
  );
  expect(sound(onceRound(DATING), '3 days')).toEqual({ days: 3, nanoseconds: 0 });
  // Eight turns of a fast star take a whole number of nanoseconds only by chance, so each round is told in whole ones.
  expect(sound(onceRound(DATING), '0.0000014999 seconds')).toEqual({ days: 0, nanoseconds: 1_499 });
});

test('a thing is there from its first instant, and gone at the one where it ends', () => {
  const { start, end } = sound(life(DATING), { start: '1200-01-01 00:00', end: '1250-01-01 00:00' });
  const lived: Life = { start, ...(end && { end }) };
  const [before, after] = [
    { days: -1, nanoseconds: LAST },
    { days: 0, nanoseconds: 1 },
  ];
  const at = (edge = start) =>
    [before, { days: 0, nanoseconds: 0 }, after].map((tick) => addSpan(edge.date, tick));
  expect(at(start).map((date) => isThere(date, lived))).toEqual([false, true, true]);
  expect(at(end).map((date) => isThere(date, lived))).toEqual([true, false, false]);
  expect(at(end).map((date) => isThere(date, { start }))).toEqual([true, true, true]);
});

test('nothing is later than the present, and an instant to reckon from may be', () => {
  const later = '2100-01-01 00:00';
  expect(read(date(DATING), later).faults?.[0]?.said).toBe(
    `This is later than the present of the release, ${DATING.calendar.inWords(DATING.present)}.`,
  );
  expect(sound(date(DATING), DATING.calendar.inWords(DATING.present)).date).toEqual(DATING.present);
  expect(sound(instant(DATING), later)).toEqual({ day: 36_525, nanoseconds: 0 });
});

test.for([
  ['one is there after the other', { start: 1960, end: 1970 }, { start: 1980 }, false],
  ['one comes as the other goes', { start: 1960, end: '1970-05-01' }, { start: '1970-05-01' }, false],
  ['one comes before the other goes', { start: 1960, end: '1970-05-01' }, { start: '1970-04-20' }, true],
  ['one is there all through the other', { start: 1960 }, { start: 1970, end: 1980 }, true],
  // The end may lie five years and a half earlier, and the start half a year later.
  [
    'both may be true at once',
    { start: 1960, end: { from: 1970, to: 1980, best: 1975 } },
    { start: 1970 },
    false,
  ],
  [
    'no date is as far off',
    { start: 1960, end: { from: 1970, to: 1980, best: 1975 } },
    { start: 1968 },
    true,
  ],
] as [string, unknown, unknown, boolean][])(
  'two things stand together or not, where %s',
  ([, a, b, expected]) => {
    const [one, other] = [sound(life(DATING), a), sound(life(DATING), b)];
    expect(standTogether(one, other)).toBe(expected);
    expect(standTogether(other, one)).toBe(expected);
  },
);

test('what has no life of its own stands together with everything', () => {
  const past = sound(life(DATING), { start: 1960, end: 1970 });
  expect(standTogether(undefined, past)).toBe(true);
  expect(standTogether(past, undefined)).toBe(true);
  expect(standTogether(undefined, undefined)).toBe(true);
});
