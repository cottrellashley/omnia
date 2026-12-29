import { describe, expect, test } from 'vitest';
import type { Building, RoofStyle, Style } from '../../../contract/buildings.ts';
import type { Offset } from '../../../contract/plane.ts';
import {
  lineOfRoof,
  type Placed,
  type Shaped,
  solidOf,
} from '../../../kit/templates/building/from-recipe.ts';

const outline: Offset[] = [
  [90, 46],
  [110, 46],
  [110, 54],
  [90, 54],
];
const style = (roof: Partial<RoofStyle> = {}, more: Partial<Style> = {}): Style => {
  return { name: 'house', walls: 'punched', roof: { shape: 'gabled', look: 'tiles', ...roof }, ...more };
};
const building = (more: Partial<Building> = {}): Building => {
  return { style: 'house', outline, height: 6, ...more };
};
const solid = (more?: Partial<Building>, roof?: Partial<RoofStyle>, ground = (_: Offset) => 0) => {
  return solidOf(building(more), style(roof), ground) as Placed;
};

describe('a solid out of a recipe', () => {
  test('is told from the middle of the building, whichever way round its corners come', () => {
    const { place, solid: made } = solid();
    expect(place).toEqual([100, 50]);
    expect(made.plan.outline).toEqual([
      [-10, -4],
      [10, -4],
      [10, 4],
      [-10, 4],
    ]);
    const other = solid({ outline: outline.toReversed() });
    expect(new Set(other.solid.plan.outline.map(String))).toEqual(new Set(made.plan.outline.map(String)));
  });

  test('goes on into the ground as far as the ground falls away under it, and a little more', () => {
    // It falls by 1 m in 10 toward the west, so by 1 m from the middle to the lowest corner.
    const slope = solid({}, {}, ([east]) => east / 10);
    expect([slope.ground, slope.solid.foot]).toEqual([10, 2]);
    expect(solid().solid.foot).toBe(1);
    expect(solid({ from: 3 }).solid).toMatchObject({ from: 3, foot: 0 });
  });

  test('gets its roof from how steep the style is, along the longer way', () => {
    const height = (roof: Partial<RoofStyle>, more?: Partial<Building>) => {
      return lineOfRoof(building(more), style(roof).roof).height;
    };
    expect(height({ pitch: 45 })).toBeCloseTo(4, 12);
    expect(height({ shape: 'hipped', pitch: 45 })).toBeCloseTo(4, 12);
    expect(height({ shape: 'pyramid', pitch: 45 })).toBeCloseTo(4, 12);
    expect(height({ shape: 'shed', pitch: 45 })).toBeCloseTo(8, 12);
    expect(height({ shape: 'dome' })).toBeCloseTo(4, 12);
    expect(height({ shape: 'flat' })).toBe(0);
    expect(height({})).toBeCloseTo(4 / Math.sqrt(3), 12);
    // Across its longer way, a roof as steep rises further.
    expect(height({ pitch: 45 }, { along: 0 })).toBeCloseTo(10, 12);
    expect(height({ pitch: 45 }, { roofHeight: 2.5 })).toBe(2.5);
    expect(solid().solid.roof.along).toBe(90);
    expect(solid({ along: 45 }).solid.roof.along).toBe(45);
  });

  test('has a roof that goes round over its wings only where it says so and stands round one yard', () => {
    const yard = [
      [93, 49],
      [107, 49],
      [107, 51],
      [93, 51],
    ] as const;
    const roofOf = (more: Partial<Shaped>, shape: RoofStyle['shape'] = 'gabled') => {
      const { solid } = solidOf(
        { outline, height: 6, ...more },
        style({ shape, pitch: 45 }),
        () => 0,
      ) as Placed;
      return solid.roof;
    };
    // Its wings are 3 metres deep, so its ridge lies a metre and a half over the walls.
    const round = { yards: [yard], roofGoesRound: true };
    expect(roofOf(round)).toMatchObject({ goesRound: true, height: 1.5 });
    expect(roofOf(round, 'hipped')).toMatchObject({ goesRound: true, height: 1.5 });
    expect(roofOf({ ...round, roofHeight: 2 })).toMatchObject({ goesRound: true, height: 2 });
    // One roof over all of it rises over half of its width, and the yard is a hole in it.
    expect(roofOf({ yards: [yard] })).toMatchObject({ height: 4 });
    for (const other of [
      roofOf({ yards: [yard] }),
      roofOf({ roofGoesRound: true }),
      roofOf(round, 'shed'),
      roofOf({ ...round, yards: [yard.slice(1)] }),
      roofOf({ ...round, yards: [yard, yard.map(([x, y]): Offset => [x, y + 1.5])] }),
    ]) {
      expect(other).not.toHaveProperty('goesRound');
    }
  });

  test('with a cut roof has a level top, as wide as the recipe says and as far to a side', () => {
    const cut = (more?: Partial<Building>) => solid(more, { shape: 'cut', pitch: 45 }).solid.roof;
    // Half as wide as its foot where nobody says it. So its slopes go up half as far as those of a pyramid.
    expect(cut()).toMatchObject({ shape: 'cut', leans: [0, 0] });
    expect(cut().top).toBeCloseTo(0.5, 2);
    expect(cut().height).toBeCloseTo(2, 1);
    expect(cut({ roofTop: 0.75 }).height).toBeCloseTo(1, 1);
    expect(cut({ roofTop: 0.75 }).top).toBeCloseTo(0.75, 2);
    expect(cut({ roofTop: 0.8, leans: [0.5, -0.31] }).leans).toEqual([0.5, -0.3125]);
    // A top is never the whole of its foot, and never nothing.
    expect(cut({ roofTop: 0.9999 }).top).toBeLessThan(1);
    expect(cut({ roofTop: 0.0001 }).top).toBeGreaterThan(0);
    // No other roof has a level top or leans.
    expect(solid().solid.roof).toMatchObject({ top: 0, leans: [0, 0] });
  });

  test('has no walls that end under its foot, however low the recipe makes them', () => {
    const { from, height } = solid({ from: 3, height: 3.001 }).solid;
    expect(height).toBeGreaterThan(from);
  });

  test('is not made for something that nobody can see', () => {
    const speck: Offset[] = [
      [0, 0],
      [0.01, 0],
      [0, 0.01],
    ];
    expect(solidOf(building({ outline: speck }), style(), () => 0)).toBeUndefined();
  });

  test('has a chance of its own, which stays the same', () => {
    const chanceOf = (east: number) =>
      solid({ outline: outline.map(([x, y]): Offset => [x + east, y]) }).solid.chance;
    const chances = Array.from({ length: 200 }, (_, at) => chanceOf(12 * at - 1200));
    expect(chances).toEqual(Array.from({ length: 200 }, (_, at) => chanceOf(12 * at - 1200)));
    expect(new Set(chances).size).toBeGreaterThan(100);
    for (const chance of chances) expect(chance).toBeGreaterThanOrEqual(0);
    for (const chance of chances) expect(chance).toBeLessThan(256);
  });
});
