import { describe, expect, test } from 'vitest';
import type { Point } from '../../contract/places.ts';
import { seedIn, thrown } from '../../contract/seeds.ts';
import { FURTHEST, gathered } from '../../contract/webs.ts';

const WEB = { sort: 'web', voids: 0.05 } as const;
const SEED = 77;

/** What starts out at some places all over a web. */
const STARTS: readonly Point[] = Array.from({ length: 600 }, (_, one) => {
  return [0, 1, 2].map((axis) => 1.6 * thrown(5, 3 * one + axis) - 0.8) as unknown as Point;
});

/** Numbers that send something into a sheet, a thread and a knot, and one that leaves it where it is. */
const [SHEET, THREAD, KNOT, NOWHERE] = [0.1, 0.5, 0.8, 0.99];

describe('something in a web', () => {
  test('stays where it is, or moves by less than one empty place', () => {
    for (const start of STARTS) {
      expect(gathered(WEB, SEED, start, [NOWHERE, 0]).place).toEqual(start);
      for (const whereTo of [SHEET, THREAD, KNOT]) {
        const { place } = gathered(WEB, SEED, start, [whereTo, 0]);
        expect(Math.hypot(...minus(place, start))).toBeLessThanOrEqual(FURTHEST * WEB.voids * (1 + 1e-9));
      }
    }
  });

  test.for([
    ['sheet', SHEET, 2, 0.75],
    ['thread', THREAD, 3, 0.7],
    ['knot', KNOT, 4, 0.4],
  ] as const)('comes into a %s, as far from as many empty places', ([, whereTo, many, share]) => {
    let [came, looked] = [0, 0];
    for (const start of STARTS) {
      // It moves along the bent grid, and the way there is counted from where that puts its start.
      const from = bent(start.map((along) => along / WEB.voids) as unknown as Point);
      const { place: come } = gathered(WEB, SEED, start, [whereTo, 0]);
      const way = minus(come, start).map((along) => along / WEB.voids);
      if (Math.hypot(...way) === 0) continue;
      const place = from.map((along, axis) => along + (way[axis] as number)) as unknown as Point;
      looked += 1;
      const near = squaresTo(place, from).slice(0, many);
      if (Math.max(...near) - Math.min(...near) < 1e-6) came += 1;
    }
    // Some overshoot it, into the next empty place. Where it is too far to go, the sheet or the thread before it is taken.
    expect(looked).toBeGreaterThan(300);
    expect(came / looked).toBeGreaterThan(share);
  });

  test('never stays far behind', () => {
    for (const start of STARTS.slice(0, 100)) {
      const { place: all } = gathered(WEB, SEED, start, [THREAD, 0]);
      const { place: least } = gathered(WEB, SEED, start, [THREAD, 1]);
      const [far, near] = [Math.hypot(...minus(all, start)), Math.hypot(...minus(least, start))];
      expect(near).toBeCloseTo(0.45 * far, 9);
    }
  });
});

test('a web has threads and empty places: its fullest tenth holds far more than if all lay evenly', () => {
  const [side, many] = [0.0125, 40_000];
  const inFullestTenth = (isGathered: boolean) => {
    const boxes = new Map<string, number>();
    for (let one = 0; one < many; one += 1) {
      const own = seedIn(9, one);
      const start = [0, 1, 2].map((axis) => 0.24 * thrown(own, axis) - 0.12) as unknown as Point;
      const { place } = gathered(WEB, SEED, start, [isGathered ? thrown(own, 3) : NOWHERE, thrown(own, 4)]);
      if (place.some((along) => Math.abs(along) > 0.075)) continue;
      const box = place.map((along) => Math.floor(along / side)).join(' ');
      boxes.set(box, (boxes.get(box) ?? 0) + 1);
    }
    const held = [...boxes.values()].sort((a, b) => b - a);
    const all = held.reduce((sum, one) => sum + one, 0);
    return held.slice(0, Math.round((0.15 / side) ** 3 / 10)).reduce((sum, one) => sum + one, 0) / all;
  };
  const [gatheredIn, evenly] = [inFullestTenth(true), inFullestTenth(false)];
  expect(evenly).toBeLessThan(0.2);
  expect(gatheredIn).toBeGreaterThan(1.7 * evenly);
});

/**
 * How far the empty places round a place are, as the web counts: the square of the way, less the more the larger one is.
 * It counts through every cube of the grid that lies near where something started, and so takes long.
 */
function squaresTo(place: Point, start: Point): readonly number[] {
  const squares: number[] = [];
  for (let x = -1; x <= 1; x += 1) {
    for (let y = -1; y <= 1; y += 1) {
      for (let z = -1; z <= 1; z += 1) {
        const cube = [x, y, z].map((step, axis) => Math.floor(start[axis] as number) + step) as [
          number,
          number,
          number,
        ];
        const own = cube.reduce((seed, along) => seedIn(seed, along), SEED);
        const middle = cube.map((from, axis) => from + thrown(own, axis)) as unknown as Point;
        squares.push(Math.hypot(...minus(middle, place)) ** 2 - 0.7 * thrown(own, 3));
      }
    }
  }
  return squares.sort((a, b) => a - b);
}

/** The bent grid of `contract/webs.ts`, written once more from its description. */
function bent([x, y, z]: Point): Point {
  const wave = (one: number, other: number) => {
    return 0.22 * (Math.sin(1.1 * one + 0.7 * other) + 0.6 * Math.sin(2.3 * other - 1.7 * one));
  };
  return [x + wave(y, z), y + wave(z, x), z + wave(x, y)];
}

function minus(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
