import { expect, test } from 'vitest';
import {
  ALL_ICE,
  type KnownOnPage,
  knownAt,
  mapsLaidIn,
  mapsLaidOut,
  NEVER,
  type WorldMap,
} from '../../contract/known-ground.ts';
import type { Pair } from '../../contract/places.ts';
import { workedAt } from '../../engine/brain/countryside.ts';
import { randomWholes } from '../random.ts';

/*
 * A small globe of four by two cells. The middles of its cells lie at 45 degrees north and south, and at 135 and 45 degrees
 * west and east. Its first cell in the north goes from wood to steppe in the cold, the next lies under the ice then, and
 * the third was green for some time. The fourth is sea.
 */

const on = (day: number) => ({ day, nanoseconds: 0 });
const date = (day: number) => ({ date: on(day), doubt: { days: 0, nanoseconds: 0 } });
const map = (...cells: readonly number[]) => Uint8Array.from(cells) as WorldMap;
const none = map(0, 0, 0, 0, 0, 0, 0, 0);

const WOOD = 1;
const STEPPE = 2;
const DESERT = 3;
const MIXED = 4;

const KNOWN: KnownOnPage = {
  start: date(-1000),
  mixes: [
    [{ kind: 'wood', share: 1 }],
    [{ kind: 'steppe', share: 1 }],
    [{ kind: 'desert', share: 1 }],
    [
      { kind: 'wood', share: 0.25 },
      { kind: 'steppe', share: 0.75 },
    ],
  ],
  underIce: 'ice sheet',
  ice: [
    { share: 0, date: date(-1000) },
    { share: 1, date: date(-600) },
    { share: 0, date: date(-200) },
  ],
  before: { start: date(-200), step: { days: 1, nanoseconds: 0 }, ice: 0.5 },
  used: { kinds: ['field', 'town'], notOn: ['desert'], dates: [date(0), date(100), date(200)] },
  maps: {
    kinds: [
      map(WOOD, WOOD, DESERT, 0, WOOD, WOOD, WOOD, MIXED),
      map(0, 0, STEPPE, 0, 0, 0, 0, 0),
      map(0, 0, 100, 0, 0, 0, 0, 0),
      map(STEPPE, STEPPE, DESERT, STEPPE, WOOD, WOOD, WOOD, MIXED),
      map(ALL_ICE / 2, ALL_ICE / 4, NEVER, ALL_ICE / 2, NEVER, NEVER, NEVER, NEVER),
      map(NEVER, ALL_ICE / 2, NEVER, NEVER, NEVER, NEVER, NEVER, NEVER),
    ],
    used: [
      none,
      map(0, 0, 0, 0, 31, 0, 0, 0),
      map(0, 0, 0, 0, 31, 0, 0, 0),
      none,
      none,
      map(0, 0, 0, 0, 31, 0, 0, 0),
    ],
    climate: [
      map(90, 95, 120, 0, 110, 110, 110, 110),
      map(70, 75, 110, 0, 105, 105, 105, 105),
      map(118, 120, 135, 0, 125, 125, 125, 125),
      map(105, 110, 130, 0, 120, 120, 120, 120),
      map(80, 80, 20, 0, 100, 100, 100, 100),
      map(60, 60, 20, 0, 80, 80, 80, 80),
    ],
  },
};

const FIRST: Pair = [-135, 45];
const UNDER_ICE: Pair = [-45, 45];
const GREEN: Pair = [45, 45];
const AT_SEA: Pair = [135, 45];
const FARMED: Pair = [-135, -45];

function sharesAt(day: number, place: Pair): Record<string, number> {
  const known = knownAt(KNOWN, on(day), place);
  return Object.fromEntries((known?.kinds ?? []).map(({ kind, share }) => [kind, share]));
}

test('a place goes to its ground of the cold as the ice grows, and back as it melts', () => {
  expect(sharesAt(-1000, FIRST)).toEqual({ wood: 1 });
  expect(sharesAt(-600, FIRST)).toEqual({ steppe: 1 });
  expect(sharesAt(0, FIRST)).toEqual({ wood: 1 });
  // Half of it has gone over where the ice is as much as the map says.
  expect(sharesAt(-800, FIRST).wood).toBeCloseTo(0.5, 9);
  expect(sharesAt(-400, FIRST).steppe).toBeCloseTo(0.5, 9);
});

test('a place that the ice reaches goes to its ground of the cold first, and under the ice after that', () => {
  expect(sharesAt(-870, UNDER_ICE)).toEqual({ steppe: 1 });
  expect(sharesAt(-600, UNDER_ICE)).toEqual({ 'ice sheet': 1 });
  expect(sharesAt(0, UNDER_ICE)).toEqual({ wood: 1 });
});

test('the ground before lies there from when the ice is little until its last step', () => {
  expect(sharesAt(-600, GREEN)).toEqual({ desert: 1 });
  expect(sharesAt(-190, GREEN)).toEqual({ steppe: 1 });
  expect(sharesAt(-100, GREEN)).toEqual({ steppe: 0.5, desert: 0.5 });
  expect(sharesAt(-90, GREEN)).toEqual({ desert: 1 });
});

test('kinds that lie side by side share the place, the largest first', () => {
  const [first, second] = knownAt(KNOWN, on(0), [135, -45])?.kinds ?? [];
  expect(first).toEqual({ kind: 'steppe', share: 0.75 });
  expect(second).toEqual({ kind: 'wood', share: 0.25 });
});

test('a use takes its share of the ground, and grows evenly from one of its dates to the next', () => {
  expect(sharesAt(0, FARMED)).toEqual({ wood: 1 });
  expect(sharesAt(-100, FARMED)).toEqual({ wood: 1 });
  expect(sharesAt(25, FARMED).field).toBeCloseTo(0.25, 9);
  expect(sharesAt(25, FARMED).wood).toBeCloseTo(0.75, 9);
  expect(sharesAt(100, FARMED)).toEqual({ field: 1 });
});

test('nobody puts barren ground to a use, and the rest of a place is used as much as the map says', () => {
  const valley = [
    { kind: 'desert', share: 0.6 },
    { kind: 'wood', share: 0.4 },
  ];
  const mixes = [...KNOWN.mixes, valley];
  const [own, ...others] = KNOWN.maps.kinds as [WorldMap, ...WorldMap[]];
  const half = own.map((mix, cell) => (cell === 4 ? mixes.length : mix));
  const known = { ...KNOWN, mixes, maps: { ...KNOWN.maps, kinds: [half, ...others] } };
  const at = (day: number) => knownAt(known, on(day), FARMED)?.kinds;
  expect(at(0)).toEqual(valley);
  expect(at(50)?.map(({ kind }) => kind)).toEqual(['desert', 'wood', 'field']);
  expect(at(50)?.[2]?.share).toBeCloseTo(0.2, 9);
  expect(at(100)).toEqual([
    { kind: 'desert', share: 0.6 },
    { kind: 'field', share: 0.4 },
  ]);
});

test('uses that come to more than the whole ground give way to each other', () => {
  expect(sharesAt(200, FARMED)).toEqual({ field: 0.5, town: 0.5 });
  expect(sharesAt(5000, FARMED)).toEqual({ field: 0.5, town: 0.5 });
});

test('nothing is known before the start, and where the maps show no dry land', () => {
  expect(knownAt(KNOWN, on(-1001), FIRST)).toBeUndefined();
  expect(knownAt(KNOWN, on(0), AT_SEA)).toBeUndefined();
  // What falls dry in the cold is land then.
  expect(sharesAt(-600, AT_SEA)).toEqual({ steppe: 1 });
});

test('beside the sea all of the ground is told of, and not less of it', () => {
  expect(sharesAt(0, [100, 45])).toEqual({ desert: 1 });
  expect(sharesAt(0, [100, 0]).desert).toBeGreaterThan(0);
  expect(sum(sharesAt(0, [100, 0]))).toBeCloseTo(1, 12);
});

test('the climate goes over with the ice, and is never told from the sea', () => {
  expect(knownAt(KNOWN, on(-1000), FIRST)?.climate).toEqual({ coldest: -10, warmest: 18, rain: 800 });
  expect(knownAt(KNOWN, on(-600), FIRST)?.climate).toEqual({ coldest: -30, warmest: 5, rain: 450 });
  expect(knownAt(KNOWN, on(-800), FIRST)?.climate).toEqual({ coldest: -20, warmest: 11.5, rain: 625 });
  expect(knownAt(KNOWN, on(0), [100, 45])?.climate).toEqual({ coldest: 20, warmest: 35, rain: 50 });
});

test('the shares are always the whole of the ground, and never jump from place to place or from date to date', () => {
  const random = randomWholes(11n);
  for (let step = 0; step < 2000; step++) {
    const day = random(-1000, 300);
    const place: Pair = [random(-180, 180), random(-90, 90)];
    const here = sharesAt(day, place);
    if (Object.keys(here).length === 0) continue;
    expect(sum(here)).toBeCloseTo(1, 9);
    const beside = sharesAt(day, [place[0] + 0.01, Math.min(90, place[1] + 0.01)]);
    expect(largestStep(here, beside)).toBeLessThan(0.01);
    expect(largestStep(here, sharesAt(day + 1, place))).toBeLessThan(0.2);
  }
});

test('it goes round the globe, and ends at its poles', () => {
  expect(sharesAt(0, [180, 45])).toEqual(sharesAt(0, [-180, 45]));
  expect(sharesAt(50, [180, -45])).toEqual(sharesAt(50, [-180, -45]));
  expect(sharesAt(0, [-135, 90])).toEqual(sharesAt(0, FIRST));
  expect(sharesAt(50, [-135, -90])).toEqual(sharesAt(50, FARMED));
});

test('maps that are laid out for a page come back as they were', () => {
  const laid = mapsLaidOut(KNOWN.used, KNOWN.maps);
  const written = Uint8Array.from(laid.flatMap((map) => [...map]));
  // A map of a use is written as what it adds, so fields that stay are nothing but noughts.
  expect(laid[8]).toEqual(none);
  const across = { kinds: 4, used: 4, climate: 4 };
  expect(mapsLaidIn(KNOWN.used, across, written)).toEqual({ value: KNOWN.maps });
  expect(mapsLaidIn(KNOWN.used, across, written.slice(1)).fault).toMatch(/should take 144 bytes/);
});

function sum(shares: Record<string, number>): number {
  return Object.values(shares).reduce((sum, share) => sum + share, 0);
}

function largestStep(one: Record<string, number>, other: Record<string, number>): number {
  const kinds = [...Object.keys(one), ...Object.keys(other)];
  return Math.max(...kinds.map((kind) => Math.abs((one[kind] ?? 0) - (other[kind] ?? 0))));
}

test('aerial land use retains source endpoints through the date line, seeks and rewinds', () => {
  expect(workedAt(KNOWN, FARMED, on(-1), 'field')).toBeUndefined();
  const first = workedAt(KNOWN, FARMED, on(25), 'field');
  const late = workedAt(KNOWN, FARMED, on(75), 'field');
  if (!first || !late) throw new Error('Expected dated land');
  expect(first.cells).toBe(late.cells);
  expect(first.gone).toBeCloseTo(0.25);
  expect(late.gone).toBeCloseTo(0.75);
  const point = (longitude: number, day: number) => {
    const area = workedAt(KNOWN, [longitude, -45], on(day), 'field');
    if (!area) throw new Error('No area');
    const { column, row, cells, across, gone } = area;
    const x = (longitude / 360 + 0.5) * across - 0.5 - column;
    const offset = 2 * (16 * (1 - row) + Math.floor(x));
    const read = (at: number) => (cells[at] ?? 0) * (1 - gone) + (cells[at + 1] ?? 0) * gone;
    return read(offset) + (x - Math.floor(x)) * (read(offset + 2) - read(offset));
  };
  expect(point(-135, 75)).toBeCloseTo(0.75);
  expect(point(180, 100)).toBeCloseTo(point(-180, 100));
  expect(point(180, 100)).toBeCloseTo(0.5);
  // The second map now shows a town. Only the farmed use counts.
  expect(point(-135, 200)).toBeCloseTo(1);
  expect(workedAt(KNOWN, FARMED, on(200), 'unmapped')).toBeUndefined();
  expect(point(-135, 25)).toBeCloseTo(0.25);
});
