import { describe, expect, test } from 'vitest';
import type { Range } from '../../contract/amounts.ts';
import { fullnessAt } from '../../contract/laws.ts';
import {
  amountAt,
  amountOfAll,
  type Cell,
  cellsUnder,
  cutOf,
  firstCells,
  greaterThan,
  howManyOver,
  IN_CELL,
  type Member,
  membersOf,
  type Rule,
} from '../../contract/members.ts';
import { seedIn, thrown } from '../../contract/seeds.ts';

const LIGHT = { watts: { least: 1, most: 1000 }, kelvin: { least: 3000, most: 9000 } };
const ROUNDS = { way: 'at one speed', period: { days: 1000, nanoseconds: 0 }, radius: 20 } as const;

const RULES: readonly (readonly [string, Rule])[] = [
  ['a ball', { seed: 5, count: 30_000, each: { light: LIGHT }, spread: { ball: { radius: 7, half: 1.4 } } }],
  [
    'a disc whose bands go round',
    {
      seed: 5,
      count: 100_000,
      each: { light: LIGHT },
      spread: { disc: { radius: 40, hole: 4, half: 17, thick: 2 } },
      rounds: ROUNDS,
    },
  ],
  ['a web', { seed: 9, count: 20_000, each: { light: LIGHT }, spread: { web: { radius: 50, voids: 8 } } }],
];

describe.each(RULES)('the members of %s', (_, rule) => {
  const cut = cutOf(rule);
  const cells = allCells(rule);
  const members = cells.flatMap((cell) => membersOf(rule, cut, cell));

  test('are as many as the recipe says, but for a few', () => {
    // The last level holds only so many as are left, and each of its cells throws for that. Of a web, those are left out
    // that lie in the corners of the cube round it.
    const off = Math.abs(members.length - rule.count) / rule.count;
    expect(off).toBeLessThan(cut.law.sort === 'web' ? 1 / 50 : 1 / 1000);
  });

  test('each have a rank of their own, and there are as many greater ones as that says', () => {
    if (cut.law.sort === 'web') return;
    const ranks = members.map(({ rank }) => rank).sort((a, b) => a - b);
    for (const at of [0, 1, 2, 3, 4]) {
      const place = Math.floor((ranks.length * (at + 0.5)) / 5);
      // They are thrown, each into a strip of its own, so there may be a few more or fewer.
      expect(Math.abs((ranks[place] as number) - place)).toBeLessThan(2 * cut.bands * 8 ** 3);
    }
    expect(Math.max(...ranks)).toBeLessThan(rule.count);
  });

  test('come in the order of their rank in each cell', () => {
    for (const cell of cells) {
      const ranks = membersOf(rule, cut, cell).map(({ rank }) => rank);
      expect(ranks).toEqual(ranks.toSorted((a, b) => a - b));
      const [first, next] = [greaterThan(cut, cell.level), greaterThan(cut, cell.level + 1)];
      expect(ranks.every((rank) => rank >= first && rank < next)).toBe(true);
    }
  });

  test('lie as close together as the law of their spread says', () => {
    // Boxes of the same size: how many lie in each, and how many should.
    const side = 0.25;
    const boxes = new Map<string, number>();
    for (const { place } of members) {
      const box = place.map((along) => Math.floor(along / side)).join(' ');
      boxes.set(box, (boxes.get(box) ?? 0) + 1);
    }
    // What a web gathers lies in sheets and threads, so there only the larger parts are held against the law.
    if (cut.law.sort === 'web') return;
    let [off, looked] = [0, 0];
    for (const [box, many] of boxes) {
      const low = box.split(' ').map((one) => Number(one) * side) as [number, number, number];
      const steps = 24;
      let share = 0;
      for (let at = 0; at < steps ** 3; at += 1) {
        const inBox = [at % steps, Math.floor(at / steps) % steps, Math.floor(at / steps ** 2)];
        const place = low.map((from, axis) => from + (((inBox[axis] as number) + 0.5) / steps) * side);
        share += fullnessAt(cut.law, place as [number, number, number]) * (side / steps) ** 3;
      }
      const should = share * rule.count;
      if (should < 200) continue;
      looked += 1;
      off += (many - should) ** 2 / should;
    }
    // Where they are thrown, the squares of these come to 1 on the whole. In cells that hold equally many it is less.
    expect(looked).toBeGreaterThan(8);
    expect(off / looked).toBeLessThan(2);
  });

  test('do not change with the day that somebody asks, and all change with the seed', () => {
    const again = allCells(rule).flatMap((cell) => membersOf(rule, cut, cell));
    expect(again).toEqual(members);
    const other = { ...rule, seed: rule.seed + 1 };
    const others = new Set(allCells(other).flatMap((cell) => membersOf(other, cut, cell).map(placed)));
    expect(members.filter((member) => others.has(placed(member)))).toEqual([]);
  });
});

test('the eight cells under one fill it, and hold equally many', () => {
  for (const [, rule] of RULES) {
    const { law } = cutOf(rule);
    for (const cell of allCells(rule).slice(0, 80)) {
      const eight = cellsUnder(law, cell);
      expect(new Set(eight.map(({ seed }) => seed)).size).toBe(8);
      const roomIn = ({ from, to }: Pick<Cell, 'from' | 'to'>) => {
        return to.reduce((room, end, which) => room * (end - (from[which] as number)), 1);
      };
      for (const one of eight) {
        expect(one).toMatchObject({ level: cell.level + 1, band: cell.band });
        expect(roomIn(one) / roomIn(cell)).toBeCloseTo(1 / 8, 12);
        for (const which of [0, 1, 2] as const) {
          expect(one.from[which]).toBeGreaterThanOrEqual(cell.from[which]);
          expect(one.to[which]).toBeLessThanOrEqual(cell.to[which]);
        }
        // No two of them share any room.
        for (const other of eight) {
          if (other === one) continue;
          expect([0, 1, 2].some((which) => apart(one, other, which as 0 | 1 | 2))).toBe(true);
        }
      }
    }
  }
});

describe('an amount', () => {
  const ranges: readonly (readonly [Range, number])[] = [
    [{ least: 1, most: 1000 }, 5000],
    [{ least: 2, most: 3 }, 900],
    // It falls just as fast as the rank grows, so that every halving gives as much as the one before.
    [{ least: 0.001, most: 1 }, 1000],
    [{ least: 1e24, most: 4e30 }, 1e5],
  ];

  test.for(ranges)('goes from the most for the greatest to the least for the last: %o', ([range, count]) => {
    expect(amountAt(range, count, 0)).toBe(range.most);
    expect(amountAt(range, count, count - 1) / range.least).toBeCloseTo(1, 9);
    for (const rank of [0, 3, 77, 500]) {
      expect(howManyOver(range, count, amountAt(range, count, rank))).toBeCloseTo(
        rank === 0 ? 0 : rank + 1,
        6,
      );
    }
    expect(howManyOver(range, count, range.most * 2)).toBe(0);
    expect(howManyOver(range, count, range.least / 2)).toBe(count);
  });

  test.for(ranges)('of all together is the sum of all: %o', ([range, count]) => {
    let sum = 0;
    // The amount that lies between two ranks is that of the place in between.
    for (let rank = 0; rank < count - 1; rank += 1) sum += amountAt(range, count, rank + 0.5);
    expect(amountOfAll(range, count) / sum).toBeCloseTo(1, 1);
  });
});

describe('what a seed gives', () => {
  test('never changes, for the pictures of all who come back rest on it', () => {
    expect([seedIn(0, 0), seedIn(0, 1), seedIn(4_294_967_295, 4_294_967_295), seedIn(12, -3)]).toEqual([
      1684164658, 3653269916, 2578835075, 749815655,
    ]);
  });

  test('is spread evenly from 0 to 1, in whatever order it is asked', () => {
    const tenths = new Array<number>(10).fill(0);
    for (let seed = 0; seed < 200; seed += 1) {
      for (let at = 0; at < 100; at += 1) {
        const number = thrown(seed, at);
        expect(number).toBeGreaterThanOrEqual(0);
        expect(number).toBeLessThan(1);
        tenths[Math.floor(number * 10)] = (tenths[Math.floor(number * 10)] as number) + 1;
      }
    }
    for (const many of tenths) expect(Math.abs(many - 2000)).toBeLessThan(180);
  });
});

/** Every cell of a swarm, from the first level to the last that holds a member. */
function allCells(rule: Rule): readonly Cell[] {
  const cut = cutOf(rule);
  const all: Cell[] = [];
  let level = firstCells(rule, cut);
  while (level.length > 0) {
    all.push(...level);
    const next = (level[0] as Cell).level + 1;
    level = greaterThan(cut, next) < cut.count ? level.flatMap((cell) => cellsUnder(cut.law, cell)) : [];
  }
  expect(all.length * IN_CELL).toBeGreaterThanOrEqual(rule.count);
  return all;
}

function apart(one: Cell, other: Cell, which: 0 | 1 | 2): boolean {
  return one.to[which] <= other.from[which] || other.to[which] <= one.from[which];
}

function placed({ place }: Member): string {
  return place.join(' ');
}
