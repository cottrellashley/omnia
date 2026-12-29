import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import {
  partAt,
  reachIn,
  type Settled,
  settledNear,
  type TownInTable,
  type TownsOnPage,
  townsLaidIn,
  townsLaidOut,
} from '../../contract/settled.ts';
import { randomWholes } from '../random.ts';

const RADIUS = 6_000_000;
const YEARS = [-3000, -500, 1, 1000, 1500, 2000];
const PARTS = ['the west', 'the east'];
/** A map of four by two cells: the west is the first part of the world, and the east the second. */
const PART_OF = Uint8Array.from([1, 1, 2, 2, 1, 1, 2, 2]);

function laid(towns: readonly TownInTable[]): TownsOnPage {
  const { words, bytes } = townsLaidOut({ years: YEARS, parts: PARTS }, towns, PART_OF);
  const written = new Uint8Array(bytes.flatMap((part) => [...part]));
  // The words of a page go through JSON on their way.
  const { value, fault } = townsLaidIn(JSON.parse(JSON.stringify(words)), written);
  if (!value) throw new Error(fault);
  return value;
}

/** The angle between two places, by another way than the contract takes. */
function metresApart([a, b]: Pair, [c, d]: Pair): number {
  const [from, to, turned] = [b, d, c - a].map((degrees) => (degrees * Math.PI) / 180) as [
    number,
    number,
    number,
  ];
  const half = Math.sin((to - from) / 2) ** 2 + Math.cos(from) * Math.cos(to) * Math.sin(turned / 2) ** 2;
  return 2 * RADIUS * Math.asin(Math.sqrt(half));
}

const furthest = ({ grew }: Pick<Settled, 'grew'>) => Math.max(...grew.map(({ reach }) => reach));

const OLD: TownInTable = { at: [12.5, 41.9], began: -752, reaches: [0, 500, 2000, 700, 700, 18_000] };
const LEFT: TownInTable = { at: [-98.8, 19.7], reaches: [0, 0, 1500, 1800, 0, 0] };
/** One that a mountain buried, and one that was a capital for nine years between two that are told. */
const BURIED: TownInTable = { at: [14.5, 40.7], began: -599, ended: 78, reaches: [0, 200, 460, 0, 0, 0] };
const BRIEF: TownInTable = { at: [43.2, 36.5], began: -712, ended: -704, reaches: [0, 980, 0, 0, 0, 0] };

describe('a town on a page', () => {
  test('comes back with its place, its years and its part of the world', () => {
    const [town, ...others] = settledNear(laid([OLD, LEFT]), RADIUS, [12.5, 41.9], 0);
    expect(others).toEqual([]);
    expect(town?.part).toBe('the east');
    expect(metresApart(town?.at ?? [0, 0], OLD.at)).toBeLessThan(5);
    expect(town?.grew.map(({ year }) => year)).toEqual([-752, -500, 1, 1000, 1500, 2000]);
    for (const [at, reach] of [40, 500, 2000, 700, 700, 18_000].entries()) {
      // One step of a byte is 6 in 100.
      expect(town?.grew[at]?.reach).toBeGreaterThan(reach / 1.03);
      expect(town?.grew[at]?.reach).toBeLessThan(reach * 1.03);
    }
  });

  test('grows evenly between its years, and stays as it is after the last', () => {
    const [town] = settledNear(laid([OLD]), RADIUS, OLD.at, 0) as [Settled];
    expect(reachIn(town, -753)).toBe(0);
    expect(reachIn(town, -752)).toBe(40);
    const [at500, at1000] = [reachIn(town, 1), reachIn(town, 1000)];
    expect(reachIn(town, 500.5)).toBeCloseTo((at500 + at1000) / 2, 6);
    expect(reachIn(town, 9000)).toBe(reachIn(town, 2000));
  });

  test('that everybody left has gone by the year that says so', () => {
    const [town] = settledNear(laid([LEFT]), RADIUS, LEFT.at, 0) as [Settled];
    expect(town.grew.map(({ year }) => year)).toEqual([1, 1000, 1500]);
    expect(reachIn(town, 0)).toBe(0);
    expect(reachIn(town, 1499)).toBeGreaterThan(0);
    expect(reachIn(town, 1500)).toBe(0);
    expect(reachIn(town, 2026)).toBe(0);
  });

  test('with a last year is whole until that year is over, and gone a year later', () => {
    const [town] = settledNear(laid([OLD, BURIED]), RADIUS, BURIED.at, 0) as [Settled];
    const whole = reachIn(town, 1);
    expect(whole).toBeGreaterThan(440);
    for (const year of [30, 78, 78.99]) expect(reachIn(town, year)).toBeCloseTo(whole, 6);
    expect(reachIn(town, 79.5)).toBeCloseTo(whole / 2, 6);
    expect(reachIn(town, 80)).toBe(0);
    expect(reachIn(town, 999)).toBe(0);
  });

  test('that came and went between two years grows until its last one', () => {
    const [town] = settledNear(laid([BRIEF]), RADIUS, BRIEF.at, 0) as [Settled];
    expect(town.grew.map(({ year }) => year)).toEqual([-712, -703, -702]);
    expect(reachIn(town, -713)).toBe(0);
    expect(reachIn(town, -712)).toBe(40);
    expect(reachIn(town, -703)).toBeGreaterThan(950);
    expect(reachIn(town, -500)).toBe(0);
  });

  test('keeps its number of chance when others join the list', () => {
    const chanceIn = (towns: readonly TownInTable[]) =>
      settledNear(laid(towns), RADIUS, OLD.at, 0)[0]?.chance;
    const own = chanceIn([OLD]);
    expect(own).toBeGreaterThanOrEqual(0);
    expect(own).toBeLessThan(1);
    expect(chanceIn([LEFT, OLD])).toBe(own);
    expect(settledNear(laid([LEFT]), RADIUS, LEFT.at, 0)[0]?.chance).not.toBe(own);
  });
});

test('all towns that come near a place are found, and the one that reached furthest comes first', () => {
  const next = randomWholes(7n);
  const share = () => next(0, 2 ** 32) / 2 ** 32;
  const towns = Array.from({ length: 600 }, (): TownInTable => {
    const longitude = share() < 0.3 ? 179.5 + share() : 360 * share() - 180;
    return {
      at: [longitude > 180 ? longitude - 360 : longitude, share() < 0.2 ? 89 + share() : 160 * share() - 80],
      reaches: YEARS.map(() => (share() < 0.3 ? 0 : 50 + 60_000 * share() ** 4)),
    };
  }).filter(({ reaches }) => reaches.some((reach) => reach > 0));
  const page = laid(towns);
  const everywhere = settledNear(page, RADIUS, [0, 0], 4 * RADIUS);
  expect(everywhere).toHaveLength(towns.length);
  for (const place of [
    [180, 10],
    [-179.9, -30],
    [0, 90],
    [77, 89.5],
    [20, -45],
  ] as const) {
    const within = 900_000;
    const near = settledNear(page, RADIUS, place, within);
    expect(near.map(furthest)).toEqual(near.map(furthest).toSorted((a, b) => b - a));
    const true_ = everywhere.filter((town) => {
      // The straight way through the globe is shorter than that along it by less than one in a thousand here.
      return metresApart(town.at, place) <= (within + furthest(town)) * 1.001;
    });
    expect(near.length).toBeGreaterThan(0);
    expect(near.length).toBeLessThanOrEqual(true_.length);
    const surely = everywhere.filter((town) => metresApart(town.at, place) <= within + furthest(town));
    for (const town of surely) expect(near).toContainEqual(town);
  }
});

test('a place in no part of the world has no words for it', () => {
  const page = laid([OLD]);
  expect(partAt(page, [-180, 90])).toBe('the west');
  expect(partAt(page, [180, -90])).toBe('the west');
  expect(partAt({ ...page, partOf: new Uint8Array(8) }, [10, 10])).toBe('');
});

test('a page whose towns are cut short is refused', () => {
  const { words, bytes } = townsLaidOut({ years: YEARS, parts: PARTS }, [OLD], PART_OF);
  const written = new Uint8Array(bytes.flatMap((part) => [...part]));
  expect(townsLaidIn(words, written.slice(1)).fault).toBe(
    'The towns on this page should take 20 bytes, and they take 19.',
  );
});
