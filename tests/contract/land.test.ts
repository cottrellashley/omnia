import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { readWorld } from '../../contract/world.ts';

/*
 * The land that people work, held against the known ground of the same globe. The two are records of their own, so a bad
 * example that holds one record cannot show this.
 */

const GOOD = { path: 'good.yaml', text: readFileSync(new URL('./good.yaml', import.meta.url), 'utf8') };

const PNG = 'png: maps/one.png, png hash: 0123456789abcdef0123456789abcdef';
const KNOWN = `
---
known ground: block:good/ball
start: 1000
mixes: [[{ kind: wood }]]
under ice: wood
kinds: { ${PNG} }
ice: [{ date: 1100, share: 0 }, { date: 1200, share: 1 }]
before: { start: 1000, step: 50 years, ice: 0.5 }
used: { kinds: [field, pasture], dates: [1500, 1600], ${PNG} }
climate: { ${PNG} }
towns: { table: maps/towns.csv, table hash: 0123456789abcdef0123456789abcdef, years: [1, 2], parts: [north, south], ${PNG} }
evidence: [{ source: block:good/source, sure: made up }]
`;

const USE = `name: plots, parts: [north, south], field: { least: 1000, most: 5000 }, crops: [{ cover: corn }], grazed: grass, \
lane: { cover: soil, wide: 3 }`;
const LAND = `{ farmed: field, grazed: pasture, villages: [{ parts: [north, south], apart: 2000, \
reach: { least: 50, most: 100 }, ground: soil }], uses: [{ ${USE} }] }`;

function faultsOf(land: string, known = KNOWN): readonly string[] | undefined {
  const text = `typical ground: block:good/ball
otherwise: land
covers:
  - { name: grass, look: grass, material: rock }
  - { name: corn, look: green corn, material: rock }
  - { name: soil, look: soil, material: rock }
kinds:
  - { name: wood, on: [land], covers: [{ cover: grass }] }
  - { name: field, on: [land], only known: true, covers: [{ cover: soil }] }
  - { name: pasture, on: [land], only known: true, covers: [{ cover: grass }] }
land: ${land}
evidence: [{ source: block:good/source, sure: made up }]
${known}`;
  return readWorld([GOOD, { path: 'land.yaml', text }]).faults?.map(({ said }) => said);
}

describe('land that people work', () => {
  test('is sound where the known ground tells of all that it names', () => {
    expect(faultsOf(LAND)).toBeUndefined();
  });

  test.for([
    [
      'needs known ground, because nobody else says how much was worked',
      LAND,
      '',
      'Nobody tells how much of the land of "block:good/ball" people worked. Write its known ground, or leave this out.',
    ],
    [
      'names a use that is known',
      LAND.replace('grazed: pasture', 'grazed: pastures'),
      KNOWN,
      'The known ground of "block:good/ball" has no use "pastures". Did you mean "pasture"?',
    ],
    [
      'names parts of the world that are known',
      LAND.replace('name: plots, parts: [north, south]', 'name: plots, parts: [north, sooth]'),
      KNOWN,
      'The known ground of "block:good/ball" has no part of the world "sooth". Did you mean "south"?',
    ],
    [
      'grows what the ground has a cover for',
      LAND.replace('cover: corn', 'cover: korn'),
      KNOWN,
      'There is no cover "korn" here. Did you mean "corn"?',
    ],
    [
      'ends after it has begun',
      LAND.replace('name: plots,', 'name: plots, from: 1800, until: 1700,'),
      KNOWN,
      'This is no later than the year from which it is known. Give a later one.',
    ],
    [
      'has no more between its fields than all bounds',
      LAND.replace(
        'lane:',
        'between: [{ cover: grass, wide: 2, share: 0.7 }, { cover: soil, wide: 1, share: 0.5 }], lane:',
      ),
      KNOWN,
      'These shares add up to 1.2. Give no more than 1.',
    ],
  ] as const)('%s', ([, land, known, said]) => {
    expect(faultsOf(land, known)).toEqual([said]);
  });
});
