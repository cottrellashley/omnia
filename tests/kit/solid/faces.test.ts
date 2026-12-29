import { describe, expect, test } from 'vitest';
import type { Point } from '../../../contract/places.ts';
import { pageOfSpecimen } from '../../../cook/specimen/page.ts';
import { solidRound, wornBox } from '../../../cook/specimen/solids.ts';
import { facesOf, MOST_FACES, solidBehind } from '../../../kit/templates/solid/faces.ts';
import { type Chances, chances } from '../../brain/views.ts';
import { openedSpecimen, sampleOf } from '../../cook/samples.ts';
import { type SideOfSolid, throughSides } from '../../oracles/matter.ts';

/*
 * The solids of a sample as triangles. The page tells a solid by its flat sides, so the oracle asks each of those, for one
 * line at a time.
 */

interface Told {
  readonly radius: number;
  readonly sides: readonly SideOfSolid[];
}

const anyWay = (lot: Chances): Point => {
  const [x, y, z] = [lot.between(-1, 1), lot.between(-1, 1), lot.between(-1, 1)];
  const long = Math.hypot(x, y, z) || 1;
  return [x / long, y / long, z / long];
};

/** A box with more sides cut off it at random. Some of those miss it, and then they are no side of it. */
function cutAnyhow(lot: Chances): Told {
  const box = ([x, y, z]: Point): SideOfSolid[] => [
    { out: [1, 0, 0], far: x },
    { out: [-1, 0, 0], far: x },
    { out: [0, 1, 0], far: y },
    { out: [0, -1, 0], far: y },
    { out: [0, 0, 1], far: z },
    { out: [0, 0, -1], far: z },
  ];
  const half: Point = [lot.between(0.05, 1), lot.between(0.05, 1), lot.between(0.05, 1)];
  const more = Array.from({ length: lot.whole(0, 27) }, () => ({
    out: anyWay(lot),
    far: lot.between(0.02, 1.4) * Math.min(...half),
  }));
  return { radius: Math.hypot(...half), sides: [...box(half), ...more] };
}

/** One that the cook makes, round some corners or as a worn block. */
function cooked(lot: Chances, seed: number): Told {
  if (lot.isSo()) {
    const box: Point = [lot.between(0.3, 1), lot.between(0.3, 1), lot.between(0.3, 1)];
    return wornBox({ box, worn: lot.between(0, 0.1), broken: lot.between(0, 0.14), seed }, 'A block');
  }
  const corners = Array.from({ length: lot.whole(4, 13) }, (): Point => {
    return [lot.between(-1, 1), lot.between(-0.3, 0.3), lot.between(-0.8, 0.8)];
  });
  return solidRound(corners, 'A stone');
}

const SOLIDS: readonly Told[] = Array.from({ length: 120 }, (_, nth) => {
  const lot = chances(BigInt(nth + 1));
  return nth % 2 === 0 ? cutAnyhow(lot) : cooked(lot, nth);
});

/** The sides as a page holds them: four numbers for each, in 32 bits. */
const written = ({ sides }: Told) => new Float32Array(sides.flatMap(({ out, far }) => [...out, far]));

type Triangle = readonly [Point, Point, Point];
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function trianglesOf({ corners, triangles }: ReturnType<typeof solidBehind>): Triangle[] {
  const corner = (at: number) => corners.slice(3 * at, 3 * at + 3) as unknown as Point;
  return Array.from({ length: triangles.length / 3 }, (_, nth) => {
    return triangles.slice(3 * nth, 3 * nth + 3).map(corner) as unknown as Triangle;
  });
}

/** How far along a line the triangles lie that face its start. A line goes into a solid without a hollow only once. */
function facedAlong(start: Point, way: Point, all: readonly Triangle[]): number[] {
  return all.flatMap(([a, b, c]) => {
    const out = cross(minus(b, a), minus(c, a));
    const toward = dot(way, out);
    if (toward >= 0) return [];
    const at = dot(minus(a, start), out) / toward;
    const place: Point = [start[0] + at * way[0], start[1] + at * way[1], start[2] + at * way[2]];
    const isIn = [
      [a, b],
      [b, c],
      [c, a],
    ].every(
      ([from, to]) => dot(cross(minus(to as Point, from as Point), minus(place, from as Point)), out) >= 0,
    );
    return isIn ? [at] : [];
  });
}

describe('the triangles of what lies behind some flat sides', () => {
  test('close it on all sides, and every one of them faces outward', () => {
    for (const told of SOLIDS) {
      const { triangles } = solidBehind(written(told), told.radius);
      const edges = new Map<string, number>();
      for (let nth = 0; nth < triangles.length; nth += 3) {
        const [a, b, c] = triangles.slice(nth, nth + 3);
        for (const edge of [`${a} ${b}`, `${b} ${c}`, `${c} ${a}`])
          edges.set(edge, (edges.get(edge) ?? 0) + 1);
      }
      // Whoever goes along an edge has one triangle on the left, and one on the right that has it the other way round.
      for (const [edge, count] of edges) {
        expect(count).toBe(1);
        expect(edges.get(edge.split(' ').reverse().join(' '))).toBe(1);
      }
      const holds = trianglesOf(solidBehind(written(told), told.radius)).reduce(
        (sum, [a, b, c]) => sum + dot(a, cross(b, c)) / 6,
        0,
      );
      expect(holds).toBeGreaterThan(0);
    }
  });

  test('are met by a line of sight where every side says that it goes in', () => {
    let met = 0;
    for (const [nth, told] of SOLIDS.entries()) {
      const lot = chances(BigInt(1000 + nth));
      const triangles = trianglesOf(solidBehind(written(told), told.radius));
      for (let line = 0; line < 60; line += 1) {
        const way = anyWay(lot);
        const aside = anyWay(lot).map((part) => part * told.radius * lot.between(0, 0.7)) as unknown as Point;
        const start = aside.map(
          (part, axis) => part - 3 * told.radius * (way[axis] as number),
        ) as unknown as Point;
        const through = throughSides(start, way, told.sides);
        const faced = facedAlong(start, way, triangles);
        // One that only just touches a corner may be met by the one and missed by the other.
        if (through && through[1] - through[0] < 1e-4) continue;
        if (!through) {
          expect(faced).toEqual([]);
          continue;
        }
        met += 1;
        // Where it goes in just at an edge, it may meet the triangles on both sides of that.
        expect(faced.length).toBeGreaterThan(0);
        for (const at of faced) {
          const place = start.map((part, axis) => part + at * (way[axis] as number)) as unknown as Point;
          const before = Math.max(...told.sides.map(({ out, far }) => dot(place, out) - far));
          expect(Math.abs(before)).toBeLessThan(2e-5 * told.radius);
          expect(at).toBeCloseTo(through[0], 3);
        }
      }
    }
    expect(met).toBeGreaterThan(2000);
  });

  test('have just the corners that a stone was given, where all of those stick out', () => {
    const given: Point[] = [
      [0, 0, 0],
      [0.1, 0, 0],
      [0, 0.1, 0],
      [0, 0, 0.1],
      [0.07, 0.07, 0.07],
    ];
    const told = solidRound(given, 'A stone');
    const { corners } = solidBehind(written(told), told.radius);
    const found = Array.from({ length: corners.length / 3 }, (_, nth) => {
      return corners.slice(3 * nth, 3 * nth + 3).map((part, axis) => part + (told.middle[axis] as number));
    });
    expect(found).toHaveLength(given.length);
    for (const corner of given) {
      const nearest = Math.min(
        ...found.map((other) => Math.hypot(...minus(other as unknown as Point, corner))),
      );
      expect(nearest).toBeLessThan(1e-7);
    }
  });

  test('are none where the sides hold nothing', () => {
    const sides = [1, 0, 0, -0.5, -1, 0, 0, -0.5, 0, 1, 0, 1, 0, -1, 0, 1, 0, 0, 1, 1, 0, 0, -1, 1];
    expect(solidBehind(sides, 2)).toEqual({ corners: [], triangles: [] });
  });
});

const FOUR = 'solid: { corners: [[0, 0, 0], [0.1, 0, 0], [0, 0.1, 0], [0, 0, 0.1]] }';

test('a page has the triangles of all solids that are drawn whole, piece by piece', async () => {
  const { header, specimen } = await openedSpecimen(
    await pageOfSpecimen(
      sampleOf(`
  - made of:
      - { ball: { radius: 0.05 }, wash: "#aa0000" }
      - { ${FOUR}, wash: "#0000aa" }
  - made of:
      - { ${FOUR}, wash: "#0000aa", clear: 0.5 }
      - { ${FOUR}, wash: "#0000aa" }
      - { ${FOUR}, wash: "#00aa00" }
    copies: [{ row: { count: 3, step: [0.3, 0, 0] } }]
  - made of: [{ block: { box: [0.2, 0.2, 0.2], worn: 0.01 }, wash: "#808080" }]
    in the way: is cut
  - made of: [{ dots: { count: 5, within: 0.01 }, wash: "#ffffff" }]`),
    ),
  );
  const { corners, triangles, pieces } = facesOf(header, specimen);
  expect(pieces).toEqual([
    // The ball is drawn in its own way.
    { own: [0, 12], isAll: false },
    // What is clear is drawn later, and copies come from the same triangles.
    { own: [12, 24], isAll: true },
    // A knife shows the inside of a block, so its sides are asked one by one.
    { own: [36, 0], isAll: false },
    { own: [36, 0], isAll: true },
  ]);
  expect(triangles).toHaveLength(36);
  const forms = Array.from({ length: corners.length / 4 }, (_, nth) => corners[4 * nth + 3]);
  expect(forms).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2]);
  const places = Array.from({ length: 4 }, (_, nth) => [...corners.slice(4 * nth, 4 * nth + 3)]);
  const given = [
    [0, 0, 0],
    [0.1, 0, 0],
    [0, 0.1, 0],
    [0, 0, 0.1],
  ];
  for (const corner of given) {
    expect(
      Math.min(
        ...places.map((place) => Math.hypot(...place.map((part, axis) => part - (corner[axis] as number)))),
      ),
    ).toBeLessThan(1e-7);
  }
  expect(MOST_FACES.corners).toBeLessThan(2 ** 16);
});
