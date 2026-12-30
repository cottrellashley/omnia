import { describe, expect, test } from 'vitest';
import type { Point } from '../../contract/places.ts';
import { seedIn, thrown } from '../../contract/seeds.ts';
import { AGAIN, FURTHEST, gathered, shiftOf } from '../../contract/webs.ts';
import { emptyPlacesRound } from '../oracles/webs.ts';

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
    ['sheet', SHEET, 2, 0.9],
    ['thread', THREAD, 3, 0.7],
    ['knot', KNOT, 4, 0.33],
  ] as const)('comes into a %s, or into another of the three', ([, whereTo, many, share]) => {
    const equallyFar = STARTS.map((start) => {
      const { place } = gathered(WEB, SEED, start, [whereTo, 0]);
      const near = emptyPlacesRound(inGrid(place)).map(({ square }) => square);
      return near.filter((square) => square - (near[0] as number) < 0.03).length;
    });
    const shareOf = (least: number) => equallyFar.filter((many) => many >= least).length / STARTS.length;
    expect(shareOf(many)).toBeGreaterThan(share);
    expect(shareOf(2)).toBeGreaterThan(0.85);
  });

  test('a partial fall turns into the thread, never overshoots and can be retraced in any order', () => {
    let bends = 0;
    for (const [index, start] of STARTS.slice(0, 120).entries()) {
      const draw = [thrown(38, index), thrown(42, index)] as const;
      const at = (progress: number) => gathered(WEB, SEED, start, draw, progress).place;
      const end = gathered(WEB, SEED, start, draw).place;
      const midway = at(0.45);
      expect(at(0)).toEqual(start);
      expect(at(1)).toEqual(end);
      const span = Math.hypot(...minus(end, start));
      let prior = span;
      for (const progress of [0.02, 0.18, 0.42, 0.79, 0.999]) {
        const here = at(progress);
        const left = Math.hypot(...minus(end, here));
        const gone = Math.hypot(...minus(here, start));
        expect(left).toBeLessThanOrEqual(prior + 1e-12);
        expect(gone).toBeLessThanOrEqual(span + 1e-12);
        if (progress === 0.42 && left + gone > 1.01 * span + 1e-12) bends += 1;
        prior = left;
      }
      expect(at(0.45)).toEqual(midway);
    }
    expect(bends).toBeGreaterThan(25);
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

test('two webs have other threads in the same grid, and no part of a web looks like the next', () => {
  const start: Point = [0.02, 0.01, -0.03];
  const [one, other] = [SEED, SEED + 1].map((seed) => gathered(WEB, seed, start, [THREAD, 0]).place) as [
    Point,
    Point,
  ];
  expect(Math.hypot(...minus(one, other))).toBeGreaterThan(0.01 * WEB.voids);
  // So many cubes on, the grid is the same, and is bent otherwise.
  const further = [start[0] + AGAIN * WEB.voids, start[1], start[2]] as const;
  const after = gathered(WEB, SEED, further, [THREAD, 0]).place;
  expect(Math.hypot(...minus(minus(after, further), minus(one, start)))).toBeGreaterThan(0.01 * WEB.voids);
});

/** Where a place of the web lies in the bent grid of `contract/webs.ts`, written once more from its description. */
function inGrid(place: Point): Point {
  const [x, y, z] = place.map((along) => along / WEB.voids) as unknown as Point;
  const wave = (one: number, other: number) => {
    return 0.22 * (Math.sin(1.1 * one + 0.7 * other) + 0.6 * Math.sin(2.3 * other - 1.7 * one));
  };
  const [right, up, on] = shiftOf(SEED);
  return [x + wave(y, z) + right, y + wave(z, x) + up, z + wave(x, y) + on];
}

function minus(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
