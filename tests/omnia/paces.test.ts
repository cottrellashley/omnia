import { describe, expect, test } from 'vitest';
import { pacesOf, stepped } from '../../apps/omnia/paces.ts';
import { paceInWords } from '../../apps/omnia/words.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { toNanoseconds } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';

const { value } = calendarOf({ name: 'gregorian', dayZero: '2000-01-01' });
const CALENDAR = value as Calendar;
const PACES = pacesOf(CALENDAR);
const [ON, BACK]: Pace[] = [
  { days: 0, nanoseconds: 1_000_000_000 },
  { days: -1, nanoseconds: 86_399_000_000_000 },
] as const;

const STEPS = [
  '1 second',
  '1 minute',
  '1 hour',
  '1 day',
  '1 week',
  '1 month',
  '1 year',
  '10 years',
  '100 years',
  '1,000 years',
  '10,000 years',
  '100,000 years',
  '1 million years',
  '10 million years',
  '100 million years',
];

test('the page offers named steps, from the fastest one back to the fastest one on, with the still between', () => {
  expect(PACES.map((pace) => paceInWords(pace, CALENDAR))).toEqual([
    ...STEPS.map((step) => `${step} back each second`).reverse(),
    'It stands still',
    ...STEPS.map((step) => `${step} on each second`),
  ]);
});

test('a step back covers exactly as much as the same step on', () => {
  const covered = PACES.map(toNanoseconds);
  expect(covered.toReversed()).toEqual(covered.map((each) => -each));
});

describe('faster and slower', () => {
  /** The steps that somebody takes who goes on in one way until there is none, in words. */
  function all(from: Pace, to: 'faster' | 'slower', last: Pace = ON as Pace): string[] {
    const words: string[] = [];
    for (let pace = stepped(PACES, from, to, last); pace; pace = stepped(PACES, pace, to, last)) {
      words.push(paceInWords(pace, CALENDAR));
    }
    return words;
  }

  test('go through every step the way that time runs, down to the still and never past it', () => {
    const [fastestBack, fastestOn] = [PACES[0] as Pace, PACES.at(-1) as Pace];
    const [on, back] = ['on', 'back'].map((way) => STEPS.map((step) => `${step} ${way} each second`));
    expect(all(STILL, 'faster')).toEqual(on);
    expect(all(STILL, 'faster', BACK)).toEqual(back);
    expect(all(fastestOn, 'slower')).toEqual([...(on ?? []).slice(0, -1).reverse(), 'It stands still']);
    expect(all(fastestBack, 'slower')).toEqual([...(back ?? []).slice(0, -1).reverse(), 'It stands still']);
    expect(all(STILL, 'slower')).toEqual([]);
  });

  test('come from a pace of its own to the step beside it', () => {
    const own = { days: 0, nanoseconds: 90_000_000_000 };
    const ownBack = { days: -1, nanoseconds: 86_400_000_000_000 - own.nanoseconds };
    const next = (pace: Pace, to: 'faster' | 'slower') => {
      const step = stepped(PACES, pace, to, ON as Pace);
      return step && paceInWords(step, CALENDAR);
    };
    expect([next(own, 'faster'), next(own, 'slower')]).toEqual([
      '1 hour on each second',
      '1 minute on each second',
    ]);
    expect([next(ownBack, 'faster'), next(ownBack, 'slower')]).toEqual([
      '1 hour back each second',
      '1 minute back each second',
    ]);
  });
});
