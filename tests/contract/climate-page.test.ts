import { expect, test } from 'vitest';
import {
  asPage,
  BYTES_A_CELL,
  BYTES_A_MAP,
  CELLS_ACROSS,
  CELLS_DOWN,
  climateBetween,
  climateHeldAt,
  fromPage,
  mapsAt,
  onGrid,
} from '../../contract/climate-page.ts';
import { type ClimateMap, climateAt } from '../../contract/climates.ts';
import type { Pair } from '../../contract/places.ts';
import { randomWholes } from '../random.ts';

/*
 * The climate of a globe on its page. The records themselves are read by `climateAt`, which goes over them number by number.
 * It serves here as the oracle for what is read out of the bytes.
 */

const on = (day: number) => ({ day, nanoseconds: 0 });
const whole = randomWholes(41n);

/** A map on so many cells, each of them drawn by lot. */
function drawn(day: number | undefined, down = CELLS_DOWN, across = CELLS_ACROSS): ClimateMap {
  const rows = (cell: (row: number, column: number) => number) => {
    return Array.from({ length: down }, (_, row) => {
      return Array.from({ length: across }, (_, column) => cell(row, column));
    });
  };
  const coldest = rows(() => whole(-900, 300) / 10);
  const date = day === undefined ? undefined : ({ date: on(day) } as ClimateMap['date']);
  return {
    ...(date && { date }),
    coldest,
    warmest: rows((row, column) => (coldest[row]?.[column] as number) + whole(0, 400) / 10),
    rain: rows(() => whole(0, whole(1, 8000))),
  };
}

const MAPS = [drawn(0), drawn(1000), drawn(1500), drawn(9000)];

/** How far the rain on a page may be from that of the record: half a step, which is wider the more it rains. */
const offBy = (rain: number) => Math.sqrt(rain / 8) + 0.7;

test('at a thousand places and dates the bytes tell the climate of the record, to half a degree', () => {
  const held = onGrid({ maps: MAPS });
  for (let round = 0; round < 1000; round += 1) {
    const date = on(whole(-500, 9500));
    const place: Pair = [whole(-1800, 1800) / 10, whole(-900, 900) / 10];
    const [told, true_] = [climateHeldAt(held, date, place), climateAt({ maps: MAPS }, date, place)];
    expect(Math.abs(told.coldest - true_.coldest)).toBeLessThanOrEqual(0.5 + 1e-9);
    expect(Math.abs(told.warmest - true_.warmest)).toBeLessThanOrEqual(0.5 + 1e-9);
    // Each of the cells round a place may be off by its own half step, and none of them has more rain than this.
    expect(Math.abs(told.rain - true_.rain)).toBeLessThanOrEqual(offBy(8000));
  }
});

test('the drier a place is, the finer its rain is told', () => {
  for (const rain of [0, 1, 7, 40, 111, 250, 900, 2400, 8000]) {
    const cells = [[rain]];
    const held = onGrid({ maps: [{ coldest: [[0]], warmest: [[0]], rain: cells }] });
    expect(Math.abs(climateHeldAt(held, on(0), [12, 34]).rain - rain)).toBeLessThanOrEqual(offBy(rain));
  }
  const wettest = onGrid({ maps: [{ coldest: [[0]], warmest: [[0]], rain: [[60_000]] }] });
  expect(climateHeldAt(wettest, on(0), [0, 0]).rain).toBe(8128);
});

test('a record on other cells is read at the middle of each cell of the page', () => {
  const maps = [drawn(undefined, 5, 7)];
  const held = onGrid({ maps });
  for (let row = 0; row < CELLS_DOWN; row += 5) {
    for (let column = 0; column < CELLS_ACROSS; column += 7) {
      const place: Pair = [
        ((column + 0.5) * 360) / CELLS_ACROSS - 180,
        90 - ((row + 0.5) * 180) / CELLS_DOWN,
      ];
      const [told, true_] = [climateHeldAt(held, on(0), place), climateAt({ maps }, on(0), place)];
      expect(Math.abs(told.coldest - true_.coldest)).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(Math.abs(told.rain - true_.rain)).toBeLessThanOrEqual(offBy(true_.rain));
    }
  }
});

test('the rows go round the globe, and nothing lies beyond its poles', () => {
  const held = onGrid({ maps: MAPS });
  const at = (...place: Pair) => climateHeldAt(held, on(700), place);
  for (const latitude of [-90, -88, -12.5, 0, 41, 89, 90]) {
    expect(at(180, latitude)).toEqual(at(-180, latitude));
    expect(at(270, latitude)).toEqual(at(-90, latitude));
  }
  expect(at(10, 90)).toEqual(at(10, 87.5));
  expect(at(10, -90)).toEqual(at(10, -87.5));
});

test('a date lies between two maps, and before the first and after the last there is only one', () => {
  const { dates } = onGrid({ maps: MAPS });
  const between = (day: number) => mapsAt({ dates }, on(day));
  expect(between(-3)).toEqual({ before: 0, after: 0, gone: 0 });
  expect(between(0)).toEqual({ before: 0, after: 1, gone: 0 });
  expect(between(250)).toEqual({ before: 0, after: 1, gone: 0.25 });
  expect(between(1000)).toEqual({ before: 1, after: 2, gone: 0 });
  expect(between(9000)).toEqual({ before: 3, after: 3, gone: 0 });
  expect(between(77_000)).toEqual({ before: 3, after: 3, gone: 0 });
});

test('a first map without a date holds up to the date of the second, as it does in the record', () => {
  const maps = [drawn(undefined), drawn(10), drawn(30)];
  const held = onGrid({ maps });
  for (const day of [-900, 9, 10, 15, 30, 31]) {
    const place: Pair = [-62.5, 7.5];
    const off = climateHeldAt(held, on(day), place).coldest - climateAt({ maps }, on(day), place).coldest;
    expect(Math.abs(off)).toBeLessThanOrEqual(0.5 + 1e-9);
  }
});

test('whoever finds the maps once reads many places of one date', () => {
  const held = onGrid({ maps: MAPS });
  const maps = mapsAt(held, on(1200));
  for (const place of [
    [-74, 41],
    [179, -89],
    [0, 0],
  ] as const) {
    expect(climateBetween(held, maps, place)).toEqual(climateHeldAt(held, on(1200), place));
  }
});

test('what was written on a page is read again to the byte', () => {
  const held = onGrid({ maps: MAPS });
  expect(held.cells).toHaveLength(4 * BYTES_A_MAP);
  expect(BYTES_A_MAP).toBe(36 * 72 * BYTES_A_CELL);
  const { list, grids } = asPage(held);
  expect(fromPage(JSON.parse(JSON.stringify(list)), grids)).toEqual({ value: held });
});

test('a page that was cut short says so', () => {
  const { list, grids } = asPage(onGrid({ maps: MAPS }));
  expect(fromPage(list, grids.subarray(1))).toEqual({
    fault: 'This page should hold 4 maps of 7776 bytes, and it holds 31103 bytes.',
  });
});
