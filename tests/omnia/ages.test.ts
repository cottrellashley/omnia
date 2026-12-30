import { describe, expect, test } from 'vitest';
import { agesOf, localEarth, momentAt, momentsOn, type Tick, ticksOn } from '../../apps/omnia/ages.ts';
import { whenInWords } from '../../apps/omnia/words.ts';
import type { TimeEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  inNanoseconds,
  inSeconds,
  type Span,
  spanBetween,
  spanOfSteps,
} from '../../contract/time/dates.ts';
import type { FlowStep } from '../../contract/time/flow.ts';
import { dateAfter } from '../../contract/time/flowing.ts';
import type { LineOfTime } from '../../engine/act/notices.ts';
import { chances } from '../brain/views.ts';

/* The line of time: where a date stands on it, what took place on it, and which of that and which dates it names. */

const { value } = calendarOf({ name: 'gregorian', dayZero: '2000-01-01' });
const CALENDAR = value as Calendar;
const [START, PRESENT] = [read('-13787000000-01-01 00:00'), read('2026-12-28 12:00')];
const DATED = { release: { start: START, present: PRESENT }, calendar: CALENDAR };
/** The contract tells a moment as a life of so long. */
const A_MOMENT = { days: 0, nanoseconds: 1 };

/** A flow with a pace from each of some dates on. Between two of them the pace goes over evenly. */
function line(from: ExactDate, notches: readonly (readonly [years: number, aSecond: number])[]): LineOfTime {
  const flow = notches.map(
    ([years, aSecond]): FlowStep => ({ date: addSpan(from, inYears(years)), pace: inYears(aSecond) }),
  );
  return { of: 'block:made/up', within: ['block:made/all'], from, to: PRESENT, flow };
}

/** From a nanosecond a second at the Bang to 300 million years a second, as the recipe of the universe has it. */
const FROM_THE_BANG: LineOfTime = {
  of: 'block:made/all',
  within: [],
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
const OF_A_TOWN = line(read('1624-07-02 12:00'), [[0, 4]]);
/** A week goes by in a second at first, and then a year. */
const OF_A_HOUSE: LineOfTime = {
  ...OF_A_TOWN,
  from: read('1931-05-01 12:00'),
  flow: [
    { date: read('1931-05-01 12:00'), pace: { days: 7, nanoseconds: 0 } },
    { date: read('1932-05-01 12:00'), pace: inYears(1) },
  ],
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

/** Six hours later time runs as fast as before, and slower only from close by. */
const FROM_CLOSE_BY: LineOfTime = {
  ...OF_TODAY,
  flow: [
    ...OF_TODAY.flow,
    {
      date: read('2026-01-01 06:00'),
      pace: { days: 0, nanoseconds: 7200e9 },
      close: { within: 1000, pace: { days: 0, nanoseconds: 15e9 } },
    },
  ],
};

test.for([
  ['at one step', OF_TODAY],
  ['at two, the last of which tells how it runs from close by', FROM_CLOSE_BY],
] as const)('a year that passes by the hour leaves the ages before it their room: %s', ([, given]) => {
  const ages = agesOf(given);
  // To watch it takes more than an hour, and all that came before a few minutes.
  expect(watched(given, YEAR, PRESENT)).toBeGreaterThan(4000);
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
const ON_A_LAPTOP = { apart: 0.11, letter: 0.0047, mark: 0.0086 };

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
    // Whoever sees years go by reads years, and whoever sees days go by reads the day on which it began.
    ['of a young town', OF_A_TOWN, ['1624', '1700', '1800', '1850', '1900', '1950', 'Now']],
    ['of a house', OF_A_HOUSE, ['1 May 1931', '1950', '1975', '2000', 'Now']],
  ] as const)('are its ends and round ones between them: %s', ([, given, words]) => {
    const { ticks, marks } = ticksOn(given, agesOf(given), DATED, ON_A_LAPTOP);
    expect(ticks.map((tick) => tick.words)).toEqual(words);
    expect(marks).toEqual([]);
  });

  test('stand in their order, each at its own place, and as far apart as they are asked to', () => {
    for (const [, given] of LINES) {
      const ages = agesOf(given);
      for (const apart of [0.05, 0.1, 0.2, 0.5]) {
        const { ticks } = ticksOn(given, ages, DATED, { apart, letter: 0, mark: 0 });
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
        const { ticks } = ticksOn(given, ages, DATED, { apart: 0.02, letter, mark: 0 });
        lieBesideEachOther(ticks, letter);
      }
    }
  });
});

describe('what took place', () => {
  const [ALL, PLANET, MOON, STAR]: readonly Id[] = [
    'block:made/all',
    'block:made/planet',
    'block:made/moon',
    'block:made/star',
  ];
  /** The planet goes round the star, and the moon round the planet. */
  const ofThePlanet: LineOfTime = { ...OF_A_PLANET, of: PLANET as Id, within: [ALL as Id, STAR as Id] };
  const ages = agesOf(ofThePlanet);

  /** Something that began so many years after the planet did, and went on for so many. */
  function past(name: string, from: number, given: Partial<TimeEntry> & { years?: number } = {}): TimeEntry {
    const { years, ...rest } = given;
    const start = addSpan(OF_A_PLANET.from, inYears(from));
    const end = addSpan(start, years === undefined ? A_MOMENT : inYears(years));
    const doubt = { days: 0, nanoseconds: 0 };
    return {
      id: `block:made/${name.toLowerCase().replaceAll(' ', '-')}`,
      names: [{ name, language: 'en' }],
      life: { start: { date: start, doubt }, end: { date: end, doubt } },
      where: 'everywhere',
      rank: 50,
      begins: [],
      ends: [],
      ...rest,
    };
  }
  /** Something at a thing, with the way that leads to it. */
  const at = (...way: (Id | undefined)[]): Partial<TimeEntry> => {
    return { where: { thing: way.at(-1) as Id }, way: way as Id[] };
  };

  test('is named on the line of what it belongs to', () => {
    const all = [
      past('Everywhere', 1e9, { rank: 90 }),
      past('On its star', 1e9, { ...at(ALL, STAR), rank: 80 }),
      past('On the planet', 1e9, at(ALL, STAR, PLANET)),
      past('On its moon', 1e9, { ...at(ALL, STAR, PLANET, MOON), rank: 60 }),
      past('On another planet', 1e9, at(ALL, STAR, 'block:made/other')),
      past('At another star', 1e9, at(ALL, 'block:made/other-star')),
      past('Before the planet', -1e6),
      past('On its first day', 0, at(ALL, STAR, PLANET)),
      past('After now', 4.6e9),
    ];
    // What took place in the planet or in its moon comes first, however much the rest matters.
    expect(momentsOn(ofThePlanet, ages, all).map(({ name }) => name)).toEqual([
      'On its moon',
      'On the planet',
      'On its first day',
      'Everywhere',
      'On its star',
    ]);
    // What took place everywhere took place in the whole.
    const ofAll: LineOfTime = { ...ofThePlanet, of: ALL as Id, within: [] };
    expect(
      momentsOn(ofAll, ages, all)
        .map(({ name }) => name)
        .slice(0, 3),
    ).toEqual(['Everywhere', 'On its star', 'On its moon']);
  });

  test('a region sees its own events and shared history without removing distant marks', () => {
    const earth = 'block:cosmos/earth';
    const line = { ...ofThePlanet, of: earth };
    const moments = momentsOn(line, ages, [
      past('Shared', 1e9, { years: 2e9 }),
      past('Inlet', 1.5e9, {
        ...at(ALL, STAR, earth),
        years: 1e9,
        where: { thing: earth, ground: [179.95, 58], width: 40000 },
      }),
      past('Flood', 2e9, {
        ...at(ALL, STAR, earth),
        where: { thing: earth, ground: [-74, 40.6], plate: 'none' },
      }),
    ]);
    const share = moments.find(({ name }) => name === 'Flood')?.share ?? -1;
    const caption = (longitude: number, latitude: number, width: number) =>
      momentAt(moments, share, localEarth(earth, [longitude, latitude], width))?.name;
    expect(caption(-74, 40.6, 1000)).toBe('Flood');
    expect(caption(-179.9, 58, 1000)).toBe('Inlet');
    expect(caption(-113, 41, 850000)).toBe('Shared');
    expect(caption(-113, 41, 20000000)).toBe('Flood');
    expect(localEarth(PLANET, [-74, 40], 40000)).toBeUndefined();
    expect(localEarth(earth, undefined, 40000)).toBeUndefined();
  });

  test('stands at its date, or in the middle of the room that it takes', () => {
    const [short, long, on] = momentsOn(ofThePlanet, ages, [
      past('A moment', 2e9, { rank: 9 }),
      past('An age', 2e9, { years: 1e9, rank: 8 }),
      // What goes on to this day has no end.
      past('A long age', 2e9, { rank: 7, life: { start: past('', 2e9).life.start } }),
    ]);
    const [from, to] = [2e9, 3e9].map((years) => ages.shareOf(addSpan(OF_A_PLANET.from, inYears(years))));
    expect(short?.share).toBe(from);
    expect(short?.date).toEqual(addSpan(OF_A_PLANET.from, inYears(2e9)));
    expect(long?.share).toBeCloseTo(((from as number) + (to as number)) / 2, 12);
    expect(on?.share).toBeCloseTo(((from as number) + 1) / 2, 12);
    for (const moment of [long, on]) {
      expect(ages.shareOf(moment?.date as ExactDate)).toBeCloseTo(moment?.share as number, 8);
    }
  });

  test('says how far off its date may have been as well', () => {
    const doubt = inYears(5e6);
    const [{ life }] = [past('', 2e9)];
    const [moment, age] = momentsOn(ofThePlanet, ages, [
      past('A moment', 2e9, { rank: 9, life: { ...life, start: { ...life.start, doubt } } }),
      past('An age', 2e9, { years: 1e9, rank: 8 }),
    ]);
    expect(moment?.doubt).toEqual(doubt);
    // Any date in an age is one of it.
    const off = inNanoseconds(age?.doubt as Span) / inNanoseconds(inYears(5e8));
    expect(off).toBeGreaterThan(0.9);
    expect(off).toBeLessThanOrEqual(1);
  });

  test('is told of while it goes on, and for 3 seconds of watching at the least', () => {
    const moments = momentsOn(ofThePlanet, ages, [
      past('An age', 1e9, { years: 2e9 }),
      past('A moment in it', 2e9),
      past('Another age', 1e9, { years: 1e9 }),
    ]);
    const told = (years: number, seconds = 0) => {
      const date = dateAfter(ofThePlanet.flow, addSpan(OF_A_PLANET.from, inYears(years)), seconds);
      return momentAt(moments, ages.shareOf(date))?.name;
    };
    expect(told(9e8)).toBeUndefined();
    // Two began at once. The longer one goes on to be told of, so that the words do not change halfway.
    expect(told(1e9)).toBe('An age');
    expect(told(1.99e9)).toBe('An age');
    expect([told(2e9), told(2e9, 2.9), told(2e9, 3.1)]).toEqual([
      'A moment in it',
      'A moment in it',
      'An age',
    ]);
    expect(told(3.01e9)).toBeUndefined();
  });

  test('is told of for as long on a line that gives today less room', () => {
    const today: LineOfTime = { ...ofThePlanet, flow: OF_TODAY.flow };
    const ages = agesOf(today);
    const day = read('2026-06-21 00:00');
    const zero = { days: 0, nanoseconds: 0 };
    const life = { start: { date: day, doubt: zero }, end: { date: addSpan(day, A_MOMENT), doubt: zero } };
    const moments = momentsOn(today, ages, [past('On a day of the last year', 0, { life })]);
    // Two hours go by in a second there.
    const told = (hour: string) => momentAt(moments, ages.shareOf(read(`2026-06-21 ${hour}`)))?.name;
    expect([told('00:01'), told('05:59'), told('06:01')]).toEqual([
      'On a day of the last year',
      'On a day of the last year',
      undefined,
    ]);
  });

  test('has no name at the end of the line, where time stands still for as long as somebody looks', () => {
    const moments = momentsOn(ofThePlanet, ages, [
      past('Still going on', 4e9, { life: { start: past('', 4e9).life.start } }),
      past('Only just over', 4.5669999e9),
    ]);
    expect(moments.map(({ name }) => name).toSorted()).toEqual(['Only just over', 'Still going on']);
    expect(momentAt(moments, 1 - 1e-9)?.name).toBe('Only just over');
    expect(momentAt(moments, 1)).toBeUndefined();
  });

  test('comes before round dates, the most important first, and what has no room is a mark', () => {
    const happened = [
      past('The planet forms', 0, { rank: 90 }),
      past('Close to that', 2.4e9, { rank: 60 }),
      past('The great one', 2.2e9, { rank: 80 }),
      past('Upon it', 2.2001e9, { rank: 70 }),
      past('Far from all', 4.45e9, { rank: 10 }),
    ];
    const { ticks, marks } = ticksOn(
      ofThePlanet,
      ages,
      DATED,
      ON_A_LAPTOP,
      momentsOn(ofThePlanet, ages, happened),
    );
    expect(ticks.map(({ words, moment }) => [words, moment !== undefined])).toEqual([
      ['The planet forms', true],
      ['The great one', true],
      ['Far from all', true],
      ['1 million years ago', false],
      ['Now', false],
    ]);
    // Two marks would lie over each other, so only the first of what lies there has one.
    expect(marks.map(({ name }) => name)).toEqual(['Close to that']);
  });

  test('leaves no words over others, and no mark on another, wherever it lies', () => {
    const lots = chances(402n);
    for (let round = 0; round < 60; round += 1) {
      const happened = Array.from({ length: 30 }, (_, at) =>
        past(`Moment ${'m'.repeat(at % 12)}`, lots.between(0, 4.56e9), { rank: lots.between(0, 100) }),
      );
      const moments = momentsOn(ofThePlanet, ages, happened);
      const letter = 0.0047;
      const { ticks, marks } = ticksOn(
        ofThePlanet,
        ages,
        DATED,
        { apart: 0.05, letter, mark: 0.01 },
        moments,
      );
      lieBesideEachOther(ticks, letter);
      expect(ticks[0]?.words).toBe(whenInWords(OF_A_PLANET.from, DATED.release, CALENDAR));
      const places = [...ticks, ...marks].map(({ share }) => share).toSorted((a, b) => a - b);
      for (const [at, place] of places.entries()) {
        if (at > 0) expect(place - (places[at - 1] as number)).toBeGreaterThanOrEqual(0.01);
      }
      // Whatever got neither lies upon something that got one, and the first of all has its name on the line.
      const shown = new Set([...ticks.flatMap(({ moment }) => moment ?? []), ...marks]);
      for (const moment of moments) {
        const nearest = Math.min(...places.map((place) => Math.abs(place - moment.share)));
        expect(shown.has(moment) || nearest < 0.01).toBe(true);
      }
    }
  });
});

/** Whether the words of ticks lie beside each other, with room for two letters between them. */
function lieBesideEachOther(ticks: readonly Tick[], letter: number): void {
  const ends = ticks.map(({ share, words }) => {
    const wide = words.length * letter;
    const from = share === 0 ? 0 : share === 1 ? 1 - wide : share - wide / 2;
    return [from, from + wide] as const;
  });
  for (const [at, [, end]] of ends.entries()) {
    const next = ends[at + 1];
    if (next) expect(next[0] - end).toBeGreaterThan(2 * letter);
  }
}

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
