import { expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { compassAt, type Offset, wayTo } from '../../contract/plane.ts';
import { levelFor, pixelAt, TILE_PIXELS } from '../../contract/tiles.ts';
import { farFrom, shapeOf } from './built.ts';

/** The middle of a face, so that a pixel to the right lies to the east, and one up lies to the north. */
const MIDDLE: Pair = [0, 0];
const [RADIUS, GAPS] = [1e6, 40];
const FINEST = levelFor(RADIUS, 10);
const PIXEL = pixelAt(RADIUS, FINEST);

const COMPASS = compassAt(MIDDLE);

function square(east: number, north: number, size: number): readonly Offset[] {
  return [
    [east, north],
    [east + size, north],
    [east + size, north + size],
    [east, north + size],
  ];
}

/** Whether so many metres to the east and to the north of the middle the ground belongs to the shape of some plans. */
function shapeRound(plans: readonly (readonly Offset[])[]) {
  const onBall = plans.map((outline) => outline.map((corner) => wayTo(COMPASS, corner, RADIUS)));
  const { isCovered } = shapeOf(onBall, { radius: RADIUS, gaps: GAPS, finest: FINEST });
  const half = (TILE_PIXELS * 2 ** FINEST) / 2;
  return (east: number, north: number) => {
    return isCovered(0, FINEST, half + Math.floor(east / PIXEL), half + Math.floor(north / PIXEL));
  };
}

test('a house that stands alone is its own shape', () => {
  const shape = shapeRound([square(0, 0, 200)]);
  expect(shape(100, 100)).toBe(true);
  for (const [east, north] of [
    [15, 100],
    [185, 100],
    [100, 15],
    [100, 185],
  ] as const) {
    expect(shape(east, north)).toBe(true);
  }
  for (const [east, north] of [
    [-15, 100],
    [215, 100],
    [100, -15],
    [100, 215],
    [-10, -10],
    [500, 500],
  ] as const) {
    expect(shape(east, north)).toBe(false);
  }
});

test('the ground between two houses belongs to them where they stand close, and not where they stand apart', () => {
  const close = shapeRound([square(0, 0, 100), square(125, 0, 100)]);
  expect(close(112, 50)).toBe(true);
  const apart = shapeRound([square(0, 0, 100), square(160, 0, 100)]);
  expect(apart(130, 50)).toBe(false);
  expect(apart(50, 50)).toBe(true);
  expect(apart(210, 50)).toBe(true);
});

test('a yard is left open where it is wider than a gap', () => {
  const walls = (yard: number): (readonly Offset[])[] => [
    [
      [0, 0],
      [yard + 60, 0],
      [yard + 60, 30],
      [0, 30],
    ],
    [
      [0, yard + 30],
      [yard + 60, yard + 30],
      [yard + 60, yard + 60],
      [0, yard + 60],
    ],
    [
      [0, 30],
      [30, 30],
      [30, yard + 30],
      [0, yard + 30],
    ],
    [
      [yard + 30, 30],
      [yard + 60, 30],
      [yard + 60, yard + 30],
      [yard + 30, yard + 30],
    ],
  ];
  expect(shapeRound(walls(100))(80, 80)).toBe(false);
  expect(shapeRound(walls(25))(42, 42)).toBe(true);
});

test('a coarser pixel is covered where two of the four in it are', () => {
  const onBall = [square(0, 0, 4 * PIXEL).map((corner) => wayTo(COMPASS, corner, RADIUS))];
  const { isCovered } = shapeOf(onBall, { radius: RADIUS, gaps: GAPS, finest: FINEST });
  const half = (TILE_PIXELS * 2 ** FINEST) / 2;
  const at = (level: number, column: number, row: number) => {
    const across = half / 2 ** (FINEST - level);
    return isCovered(0, level, across + column, across + row);
  };
  expect([at(FINEST, 0, 0), at(FINEST, 3, 3), at(FINEST, 4, 0), at(FINEST, -1, 0)]).toEqual([
    true,
    true,
    false,
    false,
  ]);
  expect([at(FINEST - 1, 1, 1), at(FINEST - 1, 2, 0)]).toEqual([true, false]);
  expect(at(FINEST - 2, 0, 0)).toBe(true);
  // One of its four is covered, and that is not enough.
  expect(at(FINEST - 3, 0, 0)).toBe(false);
});

test('a place knows how far it lies from a plan', () => {
  const corners = square(0, 0, 100).map(([e, n]) => wayTo(COMPASS, [e, n], RADIUS));
  const inMetres = corners.map(([x, y, z]) => [x * RADIUS, y * RADIUS, z * RADIUS] as const);
  const far = (east: number, north: number) => {
    const [x, y, z] = wayTo(COMPASS, [east, north], RADIUS);
    return farFrom(inMetres, [x * RADIUS, y * RADIUS, z * RADIUS]);
  };
  expect(far(50, 50)).toBe(0);
  expect(far(-30, 50)).toBeCloseTo(30, 3);
  expect(far(130, 140)).toBeCloseTo(50, 3);
});
