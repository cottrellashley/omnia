import { describe, expect, test } from 'vitest';
import { kelvin, share, watts } from '../../contract/amounts.ts';
import { nearest } from '../../contract/nearest.ts';
import { metres } from '../../contract/places.ts';
import { type Reader, read } from '../../contract/reading.ts';
import { readRecipes } from '../../contract/recipes.ts';
import { gregorian } from '../../contract/time/gregorian.ts';
import { date, duration } from '../../contract/time/life.ts';

/* What a message tells an author to write has to be read, and has to be the number that the author meant. */

const LENGTHS: readonly (readonly [string, number])[] = [
  ['0,001', 0.001],
  ['1,5', 1.5],
  ['1.000.000,5', 1_000_000.5],
  ['12,000,000', 12e6],
  ['12 000 000', 12e6],
  ['12_000.5', 12_000.5],
  ['1.5 x 10^-10', 1.5e-10],
  ['1.5×10⁻¹⁰', 1.5e-10],
  ['1,5 * 10**6', 1.5e6],
  ['10^21', 1e21],
  ['1 mm', 0.001],
  ['1.1 cm', 0.011],
  ['3km', 3_000],
  ['3 x 10^5 km', 3e8],
  ['2e3 kilometres', 2e6],
  ['0.5 nm', 5e-10],
  ['7 µm', 7e-6],
  ['7 metres', 7],
  ['"5"', 5],
];

const OTHERS = [
  ['3.8 x 10^26 W', 3.8e26, watts],
  ['100 kW', 1e5, watts],
  ['5772 K', 5772, kelvin],
  ['40%', 0.4, share],
  ['0,5', 0.5, share],
] as const;

describe('a number in other words', () => {
  test.for([...LENGTHS.map(([words, meant]) => [words, meant, metres] as const), ...OTHERS])(
    '%s is refused, and the message says how to write it',
    ([words, meant, reader]) => {
      const said = saidOf(`reach: ${words}`, reader);
      const [, advised] = /Write (\S+?)(?: without quotes)?\.$/.exec(said) ?? [];
      expect(readFrom(`reach: ${advised}`, reader)).toBe(meant);
    },
  );

  test('three digits after one comma can be two numbers, and both are named', () => {
    expect(saidOf('reach: 1,234', metres)).toMatch(/Write 1234 or 1\.234\.$/);
    // Nobody writes a nothing before thousands, and more than all is no share.
    expect(saidOf('reach: 0,234', metres)).toMatch(/Write 0\.234\.$/);
    expect(saidOf('reach: 1,000', share)).toMatch(/Write 1\.000\.$/);
  });

  test.for(['10 parsecs', '20 °C', 'about 5 m', '3 to 5 km'])(
    '%s has no number that can be named, so nobody is told to leave the unit off',
    (words) => {
      expect(saidOf(`reach: ${words}`, metres)).toMatch(/Work it out in metres, and write the number alone/);
    },
  );

  test.for(['big', '-5 mm', '0 km'])('%s gets the advice of the field alone', (words) => {
    expect(saidOf(`reach: ${words}`, metres)).toMatch(/Give metres, more than 0\.$/);
  });
});

const { value: calendar } = gregorian('1900-01-01');
if (!calendar) throw new Error('This calendar has that day.');
const dating = { calendar };

/** Dates as people write them, and each way in which a recipe may write the same. */
const DATES: readonly (readonly [string, ...string[]])[] = [
  ['1 BC', '0'],
  ['753 BCE', '-752'],
  ['AD 79', '79'],
  ['1200 CE', '1200'],
  ['"-13,787,000,000"', '-13787000000'],
  ['66 Ma', '-66000000', '{ year: -66000000, doubt: 1000000 }'],
  ['4.5 billion years ago', '-4500000000', '{ year: -4500000000, doubt: 1000000 }'],
  ['15 April 1912', '1912-04-15'],
  ['1st Sept. 1912', '1912-09-01'],
  ['"April 5, 1912"', '1912-04-05'],
  ['May 1912', '1912-05'],
  ['15.04.1912', '1912-04-15'],
  ['04/15/1912', '1912-04-15'],
  ['5/4/1912', '1912-04-05', '1912-05-04'],
  ['1200–1300', '{ from: 1200, to: 1300 }'],
  ['-1200 to -1100', '{ from: -1200, to: -1100 }'],
  ['12th century', '{ from: 1101, to: 1200 }'],
  ['circa 1200', '{ year: 1200, doubt: 10 }'],
];

describe('a date in other words', () => {
  test.for(DATES)('%s is refused, and the message says how to write it', ([words, ...ways]) => {
    const said = saidOf(`date: ${words}`, date(dating));
    for (const way of ways) {
      expect(said).toContain(way);
      expect(readFrom(`date: ${way}`, date(dating))).toBeDefined();
    }
  });

  test.for(['31/31/1912', 'spring 1912', 'Octember 1912', 'long ago', '0 BC', '13.13.1300', '?'])(
    '%s is no date in any words, so nothing is guessed',
    (words) => {
      expect(saidOf(`date: "${words}"`, date(dating))).toMatch(/Write the year first, as in 120, /);
    },
  );
});

describe('a length of time in other words', () => {
  test.for([
    ['30d', '30 days'],
    ['27.3 Days', '27.3 days'],
    ['5 weeks', '35 days'],
    ['1e6 years', '1000000 years'],
    ['2.5 million years', '2500000 years'],
    ['0.5 Myr', '500000 years'],
    ['"1,000.5 years"', '1000.5 years'],
    ['23:56:04', '86164 seconds'],
    ['23h 56m', '1436 minutes'],
  ] as const)('%s is refused, and the message says to write %s', ([words, way]) => {
    expect(saidOf(`period: ${words}`, duration(dating))).toMatch(new RegExp(` Write ${way}\\.$`));
    expect(readFrom(`period: ${way}`, duration(dating))).toBeDefined();
  });

  test.for(['1e40 years', '1 fortnight', 'a day', '88 days 3 hours'])('%s is not guessed', (words) => {
    expect(saidOf(`period: ${words}`, duration(dating))).toMatch(/as in 23\.5 hours\.$/);
  });
});

describe('a word that is nearly right', () => {
  const known = ['jumps', 'grows', 'names', 'to', 'house-1', 'house-2', 'Rome'];

  test.for([
    ['Jumps', 'jumps'],
    ['jump', 'jumps'],
    ['jummps', 'jumps'],
    ['grwos', 'grows'],
    ['nanes', 'names'],
    ['TO', 'to'],
    ['rome', 'Rome'],
  ] as const)('%s was meant as %s', ([word, meant]) => {
    expect(nearest(word, known)).toBe(meant);
  });

  // Two letters are too few to tell a slip by, and two houses of a street differ in a digit alone.
  test.for(['jumping', 'so', 'house-3', 'jumps', '', 'gorws up'])('%s was not meant as another', (word) => {
    expect(nearest(word, known)).toBeUndefined();
  });
});

function saidOf(text: string, reader: Reader<unknown>): string {
  return read(reader, given(text)).faults?.[0]?.said ?? 'nothing';
}

function readFrom(text: string, reader: Reader<unknown>): unknown {
  return read(reader, given(text)).value;
}

/** What stands under the one field of a recipe. */
function given(text: string): unknown {
  return Object.values(readRecipes(text).recipes[0]?.given ?? {})[0];
}
