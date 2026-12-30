import { expect, test } from 'vitest';
import { pairOf } from '../../../contract/plane.ts';
import { seedIn } from '../../../contract/seeds.ts';
import { directionIn, type Tile } from '../../../contract/tiles.ts';
import type { TownPlan, TypicalTowns } from '../../../contract/towns.ts';
import { solidAt } from '../../../kit/templates/building/packed.ts';
import { areaOf } from '../../../kit/templates/building/polygon.ts';
import { solidsOnTile } from '../../../kit/templates/typical/town/blocks.ts';
import { laidOut } from '../../../kit/templates/typical/town/plan.ts';
import { onTileOf } from '../../../kit/templates/typical/town/stays.ts';
import { type TownHere, townOf } from '../../../kit/templates/typical/town/town.ts';
import { RADIUS } from './rules.ts';

const tile: Tile = { face: 1, level: 12, x: 2048, y: 2048 };
const here: TownHere = {
  at: pairOf(directionIn(tile, 0.5, 0.5)),
  grew: [[0, 12_000]],
  seed: 365,
  region: 'one',
  climate: { coldest: 0, warmest: 20, rain: 700 },
};
const same = (size: number) => ({ least: size, most: size });
const grid: TownPlan = {
  name: 'grid',
  often: 1,
  winds: 0,
  blocks: { long: 240, deep: 120 },
  plots: same(22),
  streets: 20,
  mainStreets: 20,
  full: { middle: 1, edge: 1 },
};
const rules: TypicalTowns = {
  of: 'block:test/ground',
  ground: 'village',
  grounds: [],
  regions: ['one'],
  styles: [{ name: 'stone', walls: 'plain', roof: { shape: 'flat', look: 'plain' }, floor: 3 }],
  houses: [
    {
      name: 'house',
      often: 1,
      style: 'stone',
      outline: 'square',
      stands: 'free',
      wide: same(8),
      deep: same(10),
      floors: same(2),
      lasts: { days: 20_000, nanoseconds: 0 },
    },
  ],
  plans: [grid],
  covers: [],
  evidence: [],
};

test.for([1, 2, 3])('detached houses keep their gaps, area and volume at level %i', (level) => {
  const town = laidOut(townOf(here, RADIUS), rules.plans);
  const first = town.quarterAt(0, 0);
  if (!first) throw new Error('The first quarter is missing.');
  const justOne = { ...town, quartersIn: () => [first] };
  const ground = { isOpen: () => true, heightAt: () => 0 };
  const when = { from: 50_000, to: 50_001 };
  const made = [...solidsOnTile(level)(rules, justOne, onTileOf(tile, RADIUS), ground, when)];
  // Two blocks, each with two fully occupied rows of ten 22 m plots.
  expect(made).toHaveLength([0, 40, 16, 4][level] as number);
  let roof = 0,
    volume = 0,
    front = 0;
  const [sine, cosine] = town.turn;
  for (const { shape } of made) {
    const { plan, height } = solidAt(shape, 0).solid;
    const area = Math.abs(areaOf(plan.outline));
    roof += area;
    volume += area * height;
    const along = plan.outline.map(([x, y]) => x * cosine + y * sine);
    front += Math.max(...along) - Math.min(...along);
  }
  // Allow for packed coordinates. The two coarser levels merge back-to-back rows.
  expect(roof / (40 * 8 * 10)).toBeCloseTo(1, 2);
  expect(volume / (40 * 8 * 10 * 6)).toBeCloseTo(1, 2);
  const share = front / (220 * (level === 1 ? 4 : 2));
  expect(share).toBeGreaterThan(0.25);
  expect(share).toBeLessThan(0.55);
});

test('neighbouring grids share edges and the same direction as the aerial net on both sides of town', () => {
  const when = (day: number) => ({ date: { day, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } });
  const early = { ...grid, winds: 1, life: { start: when(0), end: when(2000) } };
  const late = { ...grid, turned: 0, life: { start: when(2000) } };
  const town = townOf(
    {
      ...here,
      grew: [
        [0, 200],
        [100_000, 12_000],
      ],
    },
    RADIUS,
  );
  const changing = laidOut(town, [early, late]);
  const fixed = laidOut(town, [{ ...grid, turned: 0 }]);
  const directions = new Set<boolean>();
  for (const layout of [changing, fixed]) {
    const [sine, cosine] = layout.turn;
    const corner = (column: number, row: number) => {
      const place = layout.quarterAt(column, row)?.placeOf;
      if (!place) throw new Error('Missing quarter.');
      const [x, y] = place(0, 0);
      const [a, b] = place(1, 0);
      const across = Math.abs((a - x) * cosine + (b - y) * sine) < 1;
      // Signed groups and unsigned threshold, as in over_settlements.
      const seed = seedIn(seedIn(seedIn(here.seed, 14), Math.floor(column / 3)), Math.floor(row / 3));
      expect(across).toBe(layout === changing && seedIn(seed, 1) < 0x80000000);
      if (layout === changing) directions.add(across);
      return { at: place(0, 0), next: across ? place(0, 1) : place(1, 0) };
    };
    for (const row of [-8, 8]) {
      for (let column = -9; column <= 9; column++) {
        expect(corner(column, row).next).toEqual(corner(column + 1, row).at);
      }
    }
  }
  expect(directions.size).toBe(2);
});
