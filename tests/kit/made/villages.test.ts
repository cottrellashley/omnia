import { describe, expect, test } from 'vitest';
import { CELL, type TownsMade } from '../../../contract/made.ts';
import { pairOf } from '../../../contract/plane.ts';
import type { Settled } from '../../../contract/settled.ts';
import { directionIn, type Tile } from '../../../contract/tiles.ts';
import type { TownPlan } from '../../../contract/towns.ts';
import {
  type LandHere,
  settledOver,
  usedBy,
  usedRound,
  whileOver,
  yearAt,
} from '../../../kit/templates/typical/land/uses.ts';
import { townsInParts } from '../../../kit/templates/typical/town/near.ts';
import { type Block, laidOut, type Quarter } from '../../../kit/templates/typical/town/plan.ts';
import { type TownHere, townOf } from '../../../kit/templates/typical/town/town.ts';
import { randomWholes } from '../../random.ts';
import { RADIUS } from './rules.ts';

/*
 * The villages between the fields, told as towns are. When one was there is worked out twice: for all years at once, for its
 * houses, and for one stretch of years after the other, for its fields. Both have to say the same.
 */

const wholes = randomWholes(41n);

describe('a village', () => {
  test('has houses in just the years in which it has fields', () => {
    const years = [-3_000, 0, 1_000, 1_100, 1_700];
    const map = [360, 180, 90, 2] as const;
    let met = 0;
    for (let trial = 0; trial < 400; trial += 1) {
      const seed = wholes(0, 2 ** 31);
      const place = [0.5 + wholes(0, 100) / 100, -0.5 - wholes(0, 100) / 100] as const;
      const most = [0, 20, 90, 255][trial % 4] as number;
      const parts = Array.from({ length: 4 }, () =>
        years.map(() => [wholes(0, most + 1), wholes(0, most + 1)] as const),
      );
      const cells = parts.map((of) => of.map(([farmed, grazed]) => usedBy(farmed / 255, grazed / 255)));
      const whole = settledOver({ years, map, cells }, place, seed);
      const joined: [number, number][] = [];
      for (const [at, until] of years.slice(1).entries()) {
        const from = years[at] as number;
        const here: LandHere = {
          years: [from, until],
          villages: 0,
          map,
          barren: [],
          cells: parts.map((of) => {
            const [one, next] = [of[at], of[at + 1]] as [
              readonly [number, number],
              readonly [number, number],
            ];
            return [one[0], next[0], one[1], next[1]];
          }),
        };
        const { settled } = usedRound(here, { uses: [] }, place, seed);
        for (const span of whileOver(settled, (date) => yearAt(here, date))) {
          const [begins, ends] = [span.from ?? from, span.until ?? until];
          const last = joined.at(-1);
          if (last && last[1] === begins && begins === from) last[1] = ends;
          else joined.push([begins, ends]);
        }
      }
      expect(whole.length).toBe(joined.length);
      for (const [at, { from = years[0], until = years.at(-1) }] of whole.entries()) {
        expect(from).toBeCloseTo((joined[at] as [number, number])[0], 5);
        expect(until).toBeCloseTo((joined[at] as [number, number])[1], 5);
      }
      met += whole.length;
    }
    // Neither all of them nor none.
    expect(met).toBeGreaterThan(200);
  });
});

const PIECE: Tile = { face: 1, level: CELL, x: 2 ** (CELL - 1), y: 2 ** (CELL - 1) };
const MIDDLE = pairOf(directionIn(PIECE, 0.5, 0.5));

const village = (founded: number, left?: number): TownHere => ({
  at: MIDDLE,
  grew: [
    [founded, 100],
    ...(left === undefined
      ? []
      : ([
          [left - 1, 100],
          [left, 0],
        ] as const)),
  ],
  seed: 5,
  region: 'everywhere',
  climate: { coldest: 0, warmest: 20, rain: 700 },
  isVillage: true,
});

const TOWN: Settled = { at: MIDDLE, grew: [{ year: 10, reach: 500 }], chance: 0.5, part: 'everywhere' };

/** What the parts of a piece are told in some days: every part has a village of its own, and one more that was left. */
function toldIn(from: number, to: number, settled: readonly Settled[]): TownsMade | undefined {
  const villages = Array.from({ length: 256 }, (_, part) => [
    { ...village(1_000), seed: part },
    village(-5_000, 200),
  ]);
  return townsInParts(
    PIECE,
    { from, to },
    { settled, villages, radius: RADIUS, dayOf: (year) => 365 * year },
  );
}

const inPart = (made: TownsMade | undefined, part: number): readonly TownHere[] => {
  const number = made?.parts[part] ?? 0;
  return number === 0 ? [] : JSON.parse(made?.texts[number] as string).all;
};

describe('what the parts of a piece are told of its villages', () => {
  test('is each village in the days in which it is there', () => {
    expect(inPart(toldIn(100, 150, []), 7).map(({ grew }) => grew[0]?.[0])).toEqual([-5_000]);
    expect(toldIn(300, 400, [])).toBeUndefined();
    expect(inPart(toldIn(900, 1_100, []), 7).map(({ seed }) => seed)).toEqual([7]);
  });

  test('has room for a text of its own for every part', () => {
    const made = toldIn(1_200, 1_300, []);
    expect(new Set(made?.parts).size).toBe(256);
    for (const part of [0, 100, 255]) expect(inPart(made, part)[0]?.seed).toBe(part);
    expect(made?.withTowns).toBe(0);
  });

  test('names a town before the villages, and says which parts have one', () => {
    const made = toldIn(4_000, 4_100, [TOWN]);
    const withTown = [...(made?.parts ?? [])].filter((number) => number <= (made?.withTowns ?? 0));
    expect(withTown.length).toBe(4);
    for (const [part, number] of (made?.parts ?? []).entries()) {
      const all = inPart(made, part);
      expect(all[0]?.isVillage).toBe(number <= (made?.withTowns ?? 0) ? undefined : true);
      expect(all.at(-1)?.seed).toBe(part);
    }
    // A tile that is larger than a part is told of the towns alone.
    expect(JSON.parse(made?.texts[0] as string).all.length).toBe(1);
  });
});

describe('the plan of a town', () => {
  /** Straight streets, and blocks of 200 by 120 metres. */
  const PLAN: TownPlan = {
    name: 'even',
    often: 1,
    winds: 0,
    blocks: { long: 200, deep: 120 },
    plots: { least: 15, most: 20 },
    streets: 4,
    mainStreets: 10,
    full: { middle: 1, edge: 1 },
  };
  const quarterOf = (plan: TownPlan, seed: number): Quarter => {
    const town = townOf({ ...village(0), seed }, RADIUS);
    return laidOut(town, [plan]).quarterAt(0, 0) as Quarter;
  };

  test('has houses round a square that is smaller than its block', () => {
    const { blocks, long, wide } = quarterOf({ ...PLAN, square: 30 }, 5);
    const metres = ({ along, across }: Block) => [
      (along[1] - along[0]) * long,
      (across[1] - across[0]) * wide,
    ];
    const [square, ...others] = blocks;
    expect(metres(square as Block).map(Math.round)).toEqual([30, 30]);
    expect(others.some(({ isSquare }) => isSquare)).toBe(false);
    // With its square, the block is as large as it was without.
    const areaOf = (all: readonly Block[]) => all.map(metres).reduce((sum, [x = 0, y = 0]) => sum + x * y, 0);
    expect(areaOf(blocks)).toBeCloseTo(areaOf(quarterOf(PLAN, 5).blocks), 3);
  });

  test('gives all of a block to a square that leaves no room beside it', () => {
    const { blocks } = quarterOf({ ...PLAN, square: 400 }, 5);
    expect(blocks.filter(({ isSquare }) => isSquare).length).toBe(1);
    expect(blocks.length).toBe(quarterOf(PLAN, 5).blocks.length);
  });

  test('is turned another way for each town', () => {
    const wayOf = (seed: number) => {
      const { placeOf } = quarterOf(PLAN, seed);
      const [[x, y], [toX, toY]] = [placeOf(0, 0), placeOf(1, 0)];
      return Math.round(((toX - x) / Math.hypot(toX - x, toY - y)) * 1e4);
    };
    const far = [0.1, 0.5, 0.9].map((chance) => Math.round(chance * 2 ** 24));
    expect(new Set([1, 2, 3, ...far].map(wayOf)).size).toBe(6);
  });
});
