import { describe, expect, test } from 'vitest';
import {
  chipInWords,
  dateInWords,
  lengthInWords,
  lineInWords,
  linkRefused,
  paceInWords,
  refusalInWords,
  roundLength,
  settledInWords,
  speedInWords,
  stateInWords,
  timeInWords,
  waitInWords,
  whenInWords,
  withoutArticle,
} from '../../apps/omnia/words.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { addSpan, type ExactDate, type Span, spanOf, spanOfSteps } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import { tinyWorld } from '../worlds/worlds.ts';

const { value } = calendarOf({ name: 'gregorian', dayZero: '2000-01-01' });
const CALENDAR = value as Calendar;

test.for([
  [1.6e-35, '1.6 × 10⁻³⁵ m'],
  [1e-20, '10⁻²⁰ m'],
  [1.7e-15, '1.7 fm'],
  [5.3e-11, '53 pm'],
  [2.8e-10, '280 pm'],
  [4.5e-7, '450 nm'],
  [0.00012, '120 µm'],
  [0.003, '3 mm'],
  [0.0099, '9.9 mm'],
  [0.25, '25 cm'],
  [1, '1 m'],
  [54.04, '54 m'],
  [999.96, '1 km'],
  [1234, '1.23 km'],
  [4e7, '40,000 km'],
  [1.4996e11, '150 million km'],
  [1.48e13, '14.8 billion km'],
  [9e14, '900 billion km'],
  [9.5e14, '0.1 light years'],
  [9_460_730_472_580_800, '1 light year'],
  [1.4996e20, '15,900 light years'],
  [2.4e22, '2.54 million light years'],
  [8.8e26, '93 billion light years'],
] as const)('a width of %f m is %s', ([metres, words]) => {
  expect(lengthInWords(metres)).toBe(words);
});

test('a date is written as its calendar has it, to the second', () => {
  const nanoseconds = (14 * 3600 + 30 * 60 + 5) * 1e9;
  expect(dateInWords({ day: 0, nanoseconds: 0 }, CALENDAR)).toBe('2000-01-01 00:00:00');
  expect(dateInWords({ day: 0, nanoseconds: nanoseconds + 999_999_999 }, CALENDAR)).toBe(
    '2000-01-01 14:30:05',
  );
});

test.for([
  ['The Solar System', 'Solar System'],
  ['A house in SoHo', 'house in SoHo'],
  ['An age', 'age'],
  ['Andromeda', 'Andromeda'],
  ['Theia', 'Theia'],
  ['Our part of the universe', 'Our part of the universe'],
] as const)('%s is called %s where names stand in a row', ([name, short]) => {
  expect(withoutArticle(name)).toBe(short);
});

describe('a pace', () => {
  const seconds = (count: number): Span => spanOf(BigInt(Math.round(count * 1e9)));
  test.for([
    [STILL, 'It stands still'],
    [seconds(90), '1.5 minutes on each second'],
    [seconds(-7200), '2 hours back each second'],
    [{ days: 6, nanoseconds: 0 }, '6 days on each second'],
    [{ days: 14, nanoseconds: 0 }, '2 weeks on each second'],
    [{ days: -61, nanoseconds: 0 }, '2 months back each second'],
    [seconds(0.5), '500 milliseconds on each second'],
    [seconds(2e-6), '2 microseconds on each second'],
    [seconds(-1e-9), '1 nanosecond back each second'],
    [{ days: 13_800_000_000 * 366, nanoseconds: 0 }, '13.8 billion years on each second'],
  ] as const)('is told in the longest unit that it fills', ([pace, words]) => {
    expect(paceInWords(pace, CALENDAR)).toBe(words);
  });
});

test.for([
  [190, 100],
  [200, 200],
  [499.9, 200],
  [500, 500],
  [999, 500],
  [1.3e3, 1e3],
  [7.7e8, 5e8],
  [2.4e13, 2e13],
  [9.5e15, 9_460_730_472_580_800],
  [3e26, 2e10 * 9_460_730_472_580_800],
  [1.6e-35, 1e-35],
] as const)('the longest round length up to %f m is %f m', ([atMost, length]) => {
  expect(roundLength(atMost) / length).toBeCloseTo(1, 12);
});

test('a length on the scale has one digit and zeros, and is more than two fifths of the most it can be', () => {
  for (let at = -350; at < 270; at += 1) {
    const atMost = 10 ** (at / 10);
    const length = roundLength(atMost);
    expect(length / atMost, `${atMost}`).toBeLessThan(1 + 1e-9);
    expect(length / atMost, `${atMost}`).toBeGreaterThan(0.39);
    expect(lengthInWords(length)).toMatch(
      /^([125][0,]*|0\.[125]|10[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+|[125] × 10[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+) [a-zµ]/,
    );
  }
});

describe('a moment', () => {
  const [start, present] = ['-13787000000-01-01 00:00', '2026-12-28 12:00'].map(read) as [
    ExactDate,
    ExactDate,
  ];
  const release = { start, present };
  const day = 24 * 3600;
  const ago = (years: number) => addSpan(present, CALENDAR.years(-years).value as Span);
  const old = (seconds: number) => addSpan(start, spanOf(BigInt(Math.round(seconds * 1e9))));
  const seconds = (count: number): Pace => spanOf(BigInt(Math.round(count * 1e9)));

  test.for([
    ['the first instant', start, STILL, 'The Big Bang'],
    ['a second later', old(1), STILL, '1 second after the Big Bang'],
    ['less than a second later', old(2.5e-6), STILL, '2.5 microseconds after the Big Bang'],
    [
      'less than a nanosecond later',
      addSpan(start, spanOfSteps(3n * 10n ** 10n)),
      STILL,
      '3 × 10⁻⁴⁴ seconds after the Big Bang',
    ],
    ['some minutes later', old(1200), STILL, '20 minutes after the Big Bang'],
    [
      '372,000 years later',
      addSpan(start, CALENDAR.years(372_000).value as Span),
      STILL,
      '372,000 years after the Big Bang',
    ],
    ['when the Earth began', ago(4_567_000_000), STILL, '4.57 billion years ago'],
    ['in the ice age', ago(20_500), STILL, '20,500 years ago'],
    ['before people counted days', read('-2559-06-01 12:00'), STILL, '2,560 BC'],
    ['in the first century', read('0079-08-24 12:00'), STILL, 'AD 79'],
    ['in the Middle Ages', read('1066-10-14 09:00'), STILL, '1066'],
    ['by the hour', read('1969-07-20 20:17'), STILL, '20 July 1969, 20:17 UTC'],
    ['at an hour a second', read('1969-07-20 20:17'), seconds(3600), '20 July 1969, 20:17 UTC'],
    ['at two days a second', read('1969-07-20 20:17'), seconds(2 * day), '20 July 1969'],
    ['at three months a second', read('1969-07-20 20:17'), seconds(-90 * day), '1969'],
    ['the present', present, STILL, '28 December 2026, 12:00 UTC'],
  ] as const)('is told as people say it: %s', ([, date, pace, words]) => {
    expect(whenInWords(date, release, CALENDAR, pace)).toBe(words);
  });

  function read(date: string): ExactDate {
    return CALENDAR.read(date).value?.from as ExactDate;
  }
});

test.for([
  [1e-36, '10⁻³⁶ seconds'],
  [2.5e-13, '2.5 × 10⁻¹³ seconds'],
  [3e-9, '3 nanoseconds'],
  [0.25, '250 milliseconds'],
  [1, '1 second'],
  [90, '1.5 minutes'],
  [86_400 * 9, '9 days'],
  [86_400 * 200, '200 days'],
  [86_400 * 365.2425 * 13_787e6, '13.8 billion years'],
] as const)('%f seconds are %s', ([seconds, words]) => {
  expect(timeInWords(seconds, CALENDAR)).toBe(words);
});

test('how fast time runs is told shortly, for the eye', () => {
  const pace = (count: number): Pace => spanOf(BigInt(Math.round(count * 1e9)));
  expect(speedInWords(STILL, CALENDAR)).toBe('Time stands still');
  expect(speedInWords(pace(86_400), CALENDAR)).toBe('1 day a second');
  expect(speedInWords(pace(-3 * 3600), CALENDAR)).toBe('3 hours back a second');
  expect(speedInWords(pace(1234 * 60), CALENDAR)).toBe('21 hours a second');
});

test('the state of the chosen thing says what the picture is about in its place', () => {
  const [chosen, other] = ['block:made/up', 'block:made/other'];
  expect(stateInWords({ state: 'there', about: chosen }, chosen)).toBe('It is there.');
  expect(stateInWords({ state: 'not there yet', about: chosen }, chosen)).toBe('It is not there yet.');
  expect(stateInWords({ state: 'not there yet', about: other }, chosen)).toBe(
    'It is not there yet. The picture is about block:made/other meanwhile.',
  );
  expect(stateInWords({ state: 'gone', about: chosen }, chosen)).toBe('It is gone.');
  expect(stateInWords({ state: 'gone', about: other }, chosen)).toBe(
    'It is gone. The picture is about block:made/other instead.',
  );
  expect(stateInWords({ state: 'became another', about: other }, chosen)).toBe(
    'It has become another thing, block:made/other.',
  );
});

test('a picture says whether it is settled, and why not', () => {
  expect((['yes', 'time runs', 'still coarse', 'not here yet'] as const).map(settledInWords)).toEqual([
    'It is settled.',
    'It is not settled, because time runs.',
    'It is still coarse. Finer parts of it are on their way.',
    'Nothing of it is here yet.',
  ]);
});

test('a chip is spoken of only where something is wrong with it', () => {
  expect(chipInWords({ chip: 'open' })).toBeUndefined();
  expect(chipInWords({ chip: 'lost', why: 'gone' })).toBe(
    'The graphics chip broke down. The picture comes back by itself.',
  );
  expect(chipInWords({ chip: 'missing', why: 'No adapter' })).toMatch(
    /Open this page in the newest Chrome or Edge.* The browser says: No adapter\.$/,
  );
  expect(chipInWords({ chip: 'misused', why: 'Wrong size.' })).toMatch(
    /not in this machine\. The browser says: Wrong size\.$/,
  );
});

test('the line is spoken of only while nothing comes over it', () => {
  expect(lineInWords({ line: 'sound' })).toBeUndefined();
  expect(lineInWords({ line: 'dead', why: 'No answer came' })).toMatch(
    /^Nothing comes over the line .* What went wrong: No answer came\.$/,
  );
});

test('a start that takes long says what it still waits for', () => {
  const waits = ([chip, world]: [boolean, boolean]) => {
    return / waits (.*?)\./.exec(waitInWords({ chip, world }))?.[1];
  };
  expect(waits([false, false])).toBe(
    'for the graphics chip of this machine and for the first page of the world',
  );
  expect(waits([true, false])).toBe('for the first page of the world');
  expect(waits([false, true])).toBe('for the graphics chip of this machine');
  expect(waits([true, true])).toBe('for what the first picture shows');
});

test('a refusal says what could not be done, and what is shown now', () => {
  const { firstView } = tinyWorld('one').release;
  expect(refusalInWords({ open: firstView }, false)).toBe(linkRefused(false));
  expect(linkRefused(false)).toBe('The link could not be opened, so this is the first view.');
  expect(linkRefused(true)).toBe('The link could not be opened, so nothing has changed.');
  expect(refusalInWords({ choose: 'block:made/up' }, true)).toBe('That thing could not be chosen.');
  expect(refusalInWords({ zoom: 2 }, true)).toBe('That could not be done.');
});
