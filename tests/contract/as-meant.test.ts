import { describe, expect, test } from 'vitest';
import { kelvin, share, watts } from '../../contract/amounts.ts';
import { metres } from '../../contract/places.ts';
import { read } from '../../contract/reading.ts';
import { readRecipes } from '../../contract/recipes.ts';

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

function saidOf(text: string, reader: typeof metres): string {
  return read(reader, given(text)).faults?.[0]?.said ?? 'nothing';
}

function readFrom(text: string, reader: typeof metres): number | undefined {
  return read(reader, given(text)).value;
}

/** What stands under the one field of a recipe. */
function given(text: string): unknown {
  return Object.values(readRecipes(text).recipes[0]?.given ?? {})[0];
}
