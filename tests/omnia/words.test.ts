import { describe, expect, test } from 'vitest';
import {
  chipInWords,
  dateInWords,
  lengthInWords,
  lineInWords,
  linkRefused,
  paceInWords,
  refusalInWords,
  settledInWords,
  stateInWords,
  waitInWords,
} from '../../apps/omnia/words.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { type Span, spanOf } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import { tinyWorld } from '../worlds/worlds.ts';

const { value } = calendarOf({ name: 'gregorian', dayZero: '2000-01-01' });
const CALENDAR = value as Calendar;

test.for([
  [1.6e-35, '1.6 × 10^-35 m'],
  [0.00012, '1.2 × 10^-4 m'],
  [0.003, '3 mm'],
  [0.0099, '9.9 mm'],
  [0.25, '25 cm'],
  [1, '1 m'],
  [54.04, '54 m'],
  [999.96, '1 km'],
  [1234, '1.23 km'],
  [4e7, '40,000 km'],
  [9.99e9, '9,990,000 km'],
  [1e10, '1 × 10^10 m'],
  [1.4996e20, '1.5 × 10^20 m'],
  [8.8e26, '8.8 × 10^26 m'],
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

describe('a pace', () => {
  const seconds = (count: number): Span => spanOf(BigInt(Math.round(count * 1e9)));
  test.for([
    [STILL, 'It stands still'],
    [seconds(90), '1.5 minutes on each second'],
    [seconds(-7200), '2 hours back each second'],
    [{ days: 6, nanoseconds: 0 }, '6 days on each second'],
    [{ days: 14, nanoseconds: 0 }, '2 weeks on each second'],
    [{ days: -61, nanoseconds: 0 }, '2 months back each second'],
    [seconds(0.5), '0.5 seconds on each second'],
    [seconds(2e-6), '2 × 10^-6 seconds on each second'],
    [{ days: 13_800_000_000 * 366, nanoseconds: 0 }, '13.8 billion years on each second'],
  ] as const)('is told in the longest unit that it fills', ([pace, words]) => {
    expect(paceInWords(pace, CALENDAR)).toBe(words);
  });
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
