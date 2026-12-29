import { describe, expect, test } from 'vitest';
import { agesOf, ticksOn } from '../../apps/omnia/ages.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  inSeconds,
  spanBetween,
  spanOfSteps,
} from '../../contract/time/dates.ts';
import type { FlowStep } from '../../contract/time/flow.ts';
import type { LineOfTime } from '../../engine/act/notices.ts';
import { chances } from '../brain/views.ts';

/* The line of time: where a date stands on it, and which dates it names. */

const { value } = calendarOf({ name: 'gregorian', dayZero: '2000-01-01' });
const CALENDAR = value as Calendar;
const [START, PRESENT] = [read('-13787000000-01-01 00:00'), read('2026-12-28 12:00')];
const DATED = { release: { start: START, present: PRESENT }, calendar: CALENDAR };

/** A flow with a pace from each of some dates on. Between two of them the pace goes over evenly. */
function line(from: ExactDate, notches: readonly (readonly [years: number, aSecond: number])[]): LineOfTime {
  const flow = notches.map(
    ([years, aSecond]): FlowStep => ({ date: addSpan(from, inYears(years)), pace: inYears(aSecond) }),
  );
  return { of: 'block:made/up', from, to: PRESENT, flow };
}

/** From a nanosecond a second at the Bang to 300 million years a second, as the recipe of the universe has it. */
const FROM_THE_BANG: LineOfTime = {
  of: 'block:made/all',
  from: START,
  to: PRESENT,
  flow: [
    { date: START, pace: { days: 0, nanoseconds: 1 } },
    { date: addSpan(START, inYears(3e8)), pace: inYears(3e8) },
  ],
};
/** The same from a billionth of a billionth of a billionth of a nanosecond a second on. */
const FROM_THE_FIRST_INSTANTS: LineOfTime = {
  ...FROM_THE_BANG,
  flow: [{ date: START, pace: spanOfSteps(10n ** 18n) }, ...FROM_THE_BANG.flow.slice(1)],
};
const OF_A_PLANET = line(addSpan(PRESENT, inYears(-4.567e9)), [
  [0, 1e6],
  [4e9, 5e7],
  [4.5669e9, 1000],
]);
/** The same planet, on which time runs by the hour from the beginning of the last year on. */
const YEAR = read('2026-01-01 00:00');
const OF_TODAY: LineOfTime = {
  ...OF_A_PLANET,
  flow: [...OF_A_PLANET.flow.slice(0, 2), { date: YEAR, pace: { days: 0, nanoseconds: 7200e9 } }],
};
const LINES: readonly (readonly [string, LineOfTime])[] = [
  ['from the Bang', FROM_THE_BANG],
  ['from the first instants after the Bang', FROM_THE_FIRST_INSTANTS],
  ['of a planet', OF_A_PLANET],
  ['of a planet today', OF_TODAY],
];

describe.for(LINES)('a line of time %s', ([, given]) => {
  const ages = agesOf(given);

  test('goes from one end to the other, and holds dates outside of it at its ends', () => {
    expect([ages.shareOf(given.from), ages.shareOf(given.to)]).toEqual([0, 1]);
    expect(ages.shareOf(addSpan(given.from, inYears(-1)))).toBe(0);
    for (const [share, end] of [
      [0, given.from],
      [-0.5, given.from],
      [1, given.to],
      [7, given.to],
    ] as const) {
      expect(ages.dateAt(share)).toEqual(end);
    }
  });

  test('has a place for each date, and gives the date at each place', () => {
    const lots = chances(401n);
    let before = { share: 0, date: given.from };
    for (const share of Array.from({ length: 300 }, () => lots.between(0, 1)).toSorted((a, b) => a - b)) {
      const date = ages.dateAt(share);
      // From a thousandth of a second after the start on, a date is rounded to the nanosecond.
      expect(ages.shareOf(date)).toBeCloseTo(share, 8);
      expect(compareDates(before.date, date)).toBeLessThanOrEqual(0);
      before = { share, date };
    }
  });

  test('gives each second of watching the same room', () => {
    // Along the line the pace is how far the date goes for each share of it. Some small steps show that.
    const steps = [0.1, 0.35, 0.6, 0.85].map((share) => {
      const [from, to] = [ages.dateAt(share), ages.dateAt(share + 1e-4)];
      return { seconds: watched(given, from, to), share };
    });
    for (const { seconds, share } of steps) {
      expect(seconds / (steps[0]?.seconds ?? 1), `at ${share}`).toBeCloseTo(1, 2);
    }
  });
});

test('the first second after the Bang has a good part of its line', () => {
  const ages = agesOf(FROM_THE_BANG);
  const [second, year] = [addSpan(START, { days: 0, nanoseconds: 1e9 }), addSpan(START, inYears(1))];
  expect(ages.shareOf(second)).toBeGreaterThan(0.15);
  expect(ages.shareOf(year)).toBeGreaterThan(0.3);
  expect(ages.shareOf(addSpan(START, inYears(1e9)))).toBeLessThan(0.7);
});

test('a year that passes by the hour leaves the ages before it their room', () => {
  const ages = agesOf(OF_TODAY);
  // To watch it takes more than an hour, and all that came before a few minutes.
  expect(watched(OF_TODAY, YEAR, PRESENT)).toBeGreaterThan(4000);
  expect(ages.shareOf(YEAR)).toBeCloseTo(15 / 16, 9);
  // Within that year each day has the same room again.
  const [spring, autumn] = [read('2026-03-01 00:00'), read('2026-10-30 00:00')].map(ages.shareOf) as [
    number,
    number,
  ];
  expect(spring - ages.shareOf(YEAR)).toBeCloseTo((59 / 361.5) * (1 / 16), 6);
  expect(1 - autumn).toBeCloseTo((59.5 / 361.5) * (1 / 16), 6);
});

/** A line some 1,160 pixels long. */
const ON_A_LAPTOP = { apart: 0.11, letter: 0.0047 };

describe('the dates that a line names', () => {
  test.for([
    [
      'from the Bang',
      FROM_THE_BANG,
      [
        'The Big Bang',
        '1 second after',
        '1 year after',
        '1 million years after',
        '10 billion years ago',
        '5 billion years ago',
        'Now',
      ],
    ],
    [
      'from the first instants after the Bang',
      FROM_THE_FIRST_INSTANTS,
      [
        'The Big Bang',
        '10⁻²⁰ seconds after',
        '10⁻¹⁰ seconds after',
        '1 second after',
        '1,000 years after',
        '10 billion years ago',
        'Now',
      ],
    ],
    [
      'of a planet',
      OF_A_PLANET,
      ['4.57 billion years ago', '1 billion years ago', '10 million years ago', 'Now'],
    ],
    [
      'of a town',
      line(read('-0752-04-21 00:00'), [[0, 20]]),
      ['753 BC', 'AD 1', 'AD 500', '1000', '1500', 'Now'],
    ],
  ] as const)('are its ends and round ones between them: %s', ([, given, words]) => {
    const ticks = ticksOn(given, agesOf(given), DATED, ON_A_LAPTOP);
    expect(ticks.map((tick) => tick.words)).toEqual(words);
  });

  test('stand in their order, each at its own place, and as far apart as they are asked to', () => {
    for (const [, given] of LINES) {
      const ages = agesOf(given);
      for (const apart of [0.05, 0.1, 0.2, 0.5]) {
        const ticks = ticksOn(given, ages, DATED, { apart, letter: 0 });
        expect([ticks[0]?.share, ticks.at(-1)?.share]).toEqual([0, 1]);
        for (const [at, { share }] of ticks.entries()) {
          const next = ticks[at + 1];
          if (next) expect(next.share - share).toBeGreaterThanOrEqual(apart);
        }
      }
    }
  });

  test('have words that lie beside each other, and never over each other', () => {
    for (const [, given] of LINES) {
      const ages = agesOf(given);
      for (const letter of [0.002, 0.005, 0.01]) {
        const ends = ticksOn(given, ages, DATED, { apart: 0.02, letter }).map(({ share, words }) => {
          const wide = words.length * letter;
          const from = share === 0 ? 0 : share === 1 ? 1 - wide : share - wide / 2;
          return [from, from + wide] as const;
        });
        for (const [at, [, end]] of ends.entries()) {
          const next = ends[at + 1];
          if (next) expect(next[0] - end).toBeGreaterThan(2 * letter);
        }
      }
    }
  });
});

/** How many seconds of watching lie between two dates, summed over many small steps of the flow. */
function watched({ flow }: LineOfTime, from: ExactDate, to: ExactDate): number {
  const all = inSeconds(spanBetween(from, to));
  const steps = 200;
  let seconds = 0;
  for (let at = 0; at < steps; at += 1) {
    const share = (at + 0.5) / steps;
    const since = inSeconds(spanBetween(START, from)) + share * all;
    seconds += all / steps / paceAt(flow, since);
  }
  return seconds;
}

/** The pace so many seconds after the Bang. */
function paceAt(flow: readonly FlowStep[], since: number): number {
  const notches = flow.map(({ date, pace }) => ({
    since: inSeconds(spanBetween(START, date)),
    pace: inSeconds(pace),
  }));
  const at = Math.max(
    0,
    notches.findLastIndex((notch) => notch.since <= since),
  );
  const [one, next] = [notches[at], notches[at + 1]];
  if (!one) return 1;
  if (!next) return one.pace;
  const gone = (since - one.since) / (next.since - one.since);
  return one.pace + gone * (next.pace - one.pace);
}

function read(date: string): ExactDate {
  return CALENDAR.read(date).value?.from as ExactDate;
}

function inYears(count: number) {
  const span = CALENDAR.years(Math.round(count)).value;
  if (!span) throw new Error(`${count} years cannot be counted.`);
  return span;
}
