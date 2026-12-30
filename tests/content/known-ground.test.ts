import { beforeAll, expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import { type KnownGround, type KnownOnPage, knownAt } from '../../contract/known-ground.ts';
import { contentIn, unpacked } from '../../contract/page-file.ts';
import type { Pair } from '../../contract/places.ts';
import { blockOf, clearance } from '../../contract/reserves.ts';
import type { TypicalGround } from '../../contract/typical.ts';
import { pageOfKnown } from '../../cook/ground/known.ts';
import { kindsAt } from '../../kit/typical.ts';
import { randomWholes } from '../random.ts';
import { cosmos, dateOf } from './sky.ts';

/*
 * What the Earth's own record says of its ground, held against what anybody can look up: where the deserts and the great
 * woods lie, that the Sahara was green, that ice lay on Sweden, and where and when people farmed.
 */

let known: KnownOnPage;

beforeAll(async () => {
  const { name, file } = await pageOfKnown(cosmos.knownGrounds[0] as KnownGround);
  const { value: page } = await unpacked(file);
  const { value } = page ? await contentIn(name, page) : {};
  if (!value || !('known' in value)) throw new Error('This page does not come back from its file.');
  known = value.known;
});

function sharesAt(year: number, place: Pair): Record<string, number> {
  const here = knownAt(known, dateOf(`${year}`), place);
  return Object.fromEntries((here?.kinds ?? []).map(({ kind, share }) => [kind, share]));
}

const SAHARA: Pair = [10, 24];
const NILE: Pair = [31, 30.8];
const NEW_YORK: Pair = [-74, 40.9];

const MOST: readonly (readonly [string, Pair, number, readonly string[]])[] = [
  ['the Sahara today', SAHARA, 2020, ['stony desert', 'sand desert']],
  ['the Sahara of 7000 BC, when it was green', SAHARA, -7000, ['grassland', 'savanna']],
  ['the Amazon', [-62, -5], 2020, ['rain forest']],
  ['the Amazon in the ice age', [-62, -5], -22_000, ['rain forest']],
  ['the Congo', [22, 0], 1500, ['rain forest']],
  ['the woods of Siberia', [130, 63], 2020, ['larch wood']],
  ['the same place in the ice age', [130, 63], -22_000, ['cold steppe', 'tundra']],
  ['France in the ice age, where the mammoths grazed', [2.3, 48.8], -22_000, ['cold steppe']],
  ['France before the first farmers', [2.3, 48.8], -7000, ['broadleaf wood']],
  ['Sweden under the great ice', [15, 62], -22_000, ['ice sheet']],
  ['Sweden today', [15, 62], 2020, ['needle wood']],
  ['Chicago under the great ice', [-87.8, 42.2], -22_000, ['ice sheet']],
  ['Greenland', [-40, 72], 2020, ['ice sheet']],
  ['Antarctica', [60, -80], -400_000, ['ice sheet']],
  ['the north of Siberia', [100, 73], 2020, ['tundra']],
  ['the Serengeti', [35, -3], 1500, ['savanna']],
  ['the plains of Kansas before the plough', [-99, 38.5], 1800, ['grassland']],
  ['the corn of Iowa', [-94, 42], 2020, ['field']],
  ['the fields of the Ganges', [83, 26], 2020, ['field']],
  ['the Outback', [130, -25], 2020, ['dry shrub', 'stony desert', 'sand desert']],
];

test.for(MOST)('%s has the ground that it is known for', ([, place, year, kinds]) => {
  const [first] = knownAt(known, dateOf(`${year}`), place)?.kinds ?? [];
  expect(kinds).toContain(first?.kind);
});

test('people farmed the land of the Nile long before that of New York', () => {
  const fieldAt = (year: number, place: Pair) => sharesAt(year, place).field ?? 0;
  expect(fieldAt(-9000, NILE)).toBe(0);
  expect(fieldAt(1, NILE)).toBeGreaterThan(0.25);
  expect(fieldAt(1, NEW_YORK)).toBe(0);
  expect(fieldAt(1600, NEW_YORK)).toBeLessThan(0.02);
  expect(fieldAt(1850, NEW_YORK)).toBeGreaterThan(0.2);
  expect(sharesAt(1600, NEW_YORK).town ?? 0).toBeLessThan(0.01);
  expect(sharesAt(2020, NEW_YORK).town).toBeGreaterThan(0.4);
});

test('the coldest winters came with the ice, and the summers with it were cool', () => {
  const climateAt = (year: number, place: Pair) => knownAt(known, dateOf(`${year}`), place)?.climate;
  const [now, then] = [climateAt(2020, [2.3, 48.8]), climateAt(-22_000, [2.3, 48.8])];
  expect((now?.coldest ?? 0) - (then?.coldest ?? 0)).toBeGreaterThan(4);
  expect((now?.warmest ?? 0) - (then?.warmest ?? 0)).toBeGreaterThan(4);
});

test('nothing is known of the open sea, nor of a time before the maps', () => {
  expect(knownAt(known, dateOf('2020'), [-40, 30])).toBeUndefined();
  expect(knownAt(known, dateOf('-900000'), SAHARA)).toBeUndefined();
});

test('the shares are the whole of the ground everywhere, and the rule for the kinds takes each of them', () => {
  const typical = cosmos.typicalGrounds[0] as TypicalGround;
  const random = randomWholes(3n);
  for (let round = 0; round < 3000; round += 1) {
    const date = dateOf(`${random(0, 2) === 0 ? random(-800_000, 2020) : random(-12_000, 2020)}`);
    const place: Pair = [random(-1800, 1800) / 10, random(-895, 895) / 10];
    const here = knownAt(known, date, place);
    if (!here) continue;
    expect(here.kinds.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1, 9);
    if (!here.climate) continue;
    const laid = kindsAt(typical, { surface: 'land', climate: here.climate, date, known: here.kinds });
    expect(laid.map(({ of }) => of.name).sort()).toEqual(here.kinds.map(({ kind }) => kind).sort());
  }
});

test('Central Park stays open inside its border, with dated northern extension and buildable neighbours', () => {
  const open = (at: Pair, year: number) =>
    known.commons?.some(
      (c) =>
        c.start.date.day <= dateOf(`${year}-12-31`).day &&
        clearance(blockOf(c), directionOf(at), 6371000) <= 0,
    );
  expect(open([-73.9654, 40.7829], 1850)).toBe(false);
  expect(open([-73.9654, 40.7829], 1858)).toBe(true);
  expect(open([-73.95482, 40.79742], 1858)).toBe(false);
  expect(open([-73.95482, 40.79742], 2026)).toBe(true);
  expect(open([-73.974, 40.7829], 2026)).toBe(false);
});
