import { expect, test } from 'vitest';
import { type ClimateMap, climateAt } from '../../contract/climates.ts';

const on = (day: number) => ({ day, nanoseconds: 0 });
const map = (day: number, coldest: readonly (readonly number[])[]): ClimateMap => {
  const date = { date: on(day) } as ClimateMap['date'];
  const rows = (add: number) => coldest.map((row) => row.map((cell) => cell + add));
  return { ...(date && { date }), coldest, warmest: rows(10), rain: rows(100) };
};

/** Two rows of four cells. Their middles lie at 45 degrees north and south, and at 135 and 45 degrees west and east. */
const FIRST = map(0, [
  [0, 1, 2, 3],
  [10, 11, 12, 13],
]);
const LATER = map(100, [
  [20, 21, 22, 23],
  [30, 31, 32, 33],
]);

test('in the middle of a cell the climate is that of the cell, and between two it goes over evenly', () => {
  const maps = [FIRST];
  expect(climateAt({ maps }, on(0), [-45, 45])).toEqual({ coldest: 1, warmest: 11, rain: 101 });
  expect(climateAt({ maps }, on(0), [0, 45]).coldest).toBe(1.5);
  expect(climateAt({ maps }, on(0), [-45, 0]).coldest).toBe(6);
});

test('the rows go round the globe, and end at its poles', () => {
  const maps = [FIRST];
  expect(climateAt({ maps }, on(0), [180, 45]).coldest).toBe(1.5);
  expect(climateAt({ maps }, on(0), [-180, 45]).coldest).toBe(1.5);
  expect(climateAt({ maps }, on(0), [-45, 90]).coldest).toBe(1);
  expect(climateAt({ maps }, on(0), [-45, -90]).coldest).toBe(11);
});

test('between two dates it goes over evenly, and beyond both ends it stays', () => {
  const maps = [FIRST, LATER];
  const coldest = (day: number) => climateAt({ maps }, on(day), [-45, 45]).coldest;
  expect([-50, 0, 25, 100, 500].map(coldest)).toEqual([1, 1, 6, 21, 21]);
});

test('one cell for each latitude serves as well', () => {
  const maps = [map(0, [[0], [10], [20]])];
  expect(climateAt({ maps }, on(0), [77, 0]).coldest).toBe(10);
});
