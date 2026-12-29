import { expect, test } from 'vitest';
import { read } from '../../contract/reading.ts';
import { amountAt } from '../../tools/past/draws.ts';
import { known } from '../../tools/past/facts.ts';
import { builtUp } from '../../tools/past/reach.ts';
import { habits, region } from './made-up.ts';

test('an observed zero changes only the intervals that touch it', () => {
  const { value: series } = read(known, [
    [1700, 12],
    [1750, 48],
    [1800, 0],
    [1850, 0],
    [1900, 48],
    [1950, 12],
  ]);
  if (!series) throw new Error('The region must accept a count of zero.');
  for (const [year, amount] of series) expect(amountAt(series, year)).toBe(amount);
  expect(amountAt(series, 1725)).toBe(24);
  expect(amountAt(series, 1762.5)).toBe(36);
  expect(amountAt(series, 1825)).toBe(0);
  expect(amountAt(series, 1862.5)).toBe(12);
  expect(amountAt(series, 1925)).toBe(24);
});

test('a count of zero before settlement leaves later surveys of the town usable', () => {
  const [shore] = region.lands;
  if (!shore) throw new Error('The fixture needs a land.');
  const land = {
    ...shore,
    people: [
      [1650, 0],
      [1700, 100],
      [1800, 400],
    ],
    hectaresBuiltUp: [
      [1700, 8],
      [1800, 32],
    ],
  } as const;
  expect(builtUp(land, 32, habits)).toEqual([
    [1650, 0],
    [1700, 8],
    [1800, 32],
  ]);
});

test('surveys with zero people or zero hectares give area but cannot give a density for other years', () => {
  const land = {
    name: 'shore',
    areas: [],
    people: [
      [1700, 100],
      [1725, 200],
      [1750, 150],
      [1775, 0],
      [1800, 400],
      [1825, 700],
      [1850, 0],
    ],
    hectaresBuiltUp: [
      [1700, 10],
      [1725, 0],
      [1775, 6],
      [1800, 10],
      [1850, 0],
    ],
  } as const;
  // The two usable densities, 10 and 40, give 20 people per hectare in 1750.
  expect(builtUp(land, 0, habits)).toEqual([
    [1700, 10],
    [1725, 0],
    [1750, 7.5],
    [1775, 6],
    [1800, 10],
    [1825, 17.5],
    [1850, 0],
  ]);
});

test('where no survey gives a density, estimates follow the area surveys', () => {
  const land = {
    name: 'shore',
    areas: [],
    people: [
      [1700, 0],
      [1750, 100],
      [1800, 0],
    ],
    hectaresBuiltUp: [
      [1700, 0],
      [1800, 8],
    ],
  } as const;
  expect(builtUp(land, 8, habits)).toEqual([
    [1700, 0],
    [1750, 4],
    [1800, 8],
  ]);
  const empty = builtUp(
    {
      name: 'empty',
      areas: [],
      people: [
        [1700, 0],
        [1800, 0],
      ],
    },
    0,
    habits,
  );
  expect(empty.every(([, area]) => area === 0)).toBe(true);
});
