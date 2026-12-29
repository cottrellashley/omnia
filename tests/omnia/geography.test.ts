import { expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import { isInside } from '../../contract/footprints.ts';
import type { Pair } from '../../contract/places.ts';
import { pairOf } from '../../contract/plane.ts';
import { timesRound } from '../../contract/shapes.ts';
import { project, projectArea, projectLine } from '../../engine/act/geography.ts';
import type { Surface } from '../../engine/act/notices.ts';

const globe: Surface = {
  thing: 'body',
  at: [0, 0, 0],
  radius: 0.3,
  axes: [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  perspective: 0,
};
const otherSide: Surface = {
  ...globe,
  axes: [
    [0, 0, -1],
    [-1, 0, 0],
    [0, 1, 0],
  ],
};

function line(points: readonly Pair[], surface = globe) {
  return projectLine({ surface }, 'body', points, 600, 600);
}

function area(points: readonly Pair[], surface = globe) {
  return projectArea({ surface }, 'body', points, 600, 600);
}

function covers(fills: ReturnType<typeof area>, x: number, y: number) {
  return fills.some((path) =>
    isInside(
      path.map(({ x, y }) => [x, y]),
      [x, y],
    ),
  );
}

test('a date-line crossing takes the short way and follows the great circle between its endpoints', () => {
  const a: Pair = [155, 35];
  const b: Pair = [-155, 35];
  const [x, , z] = directionOf(a);
  const middle = project({ surface: otherSide }, 'body', pairOf([x, 0, z]), 600, 600);
  const [path] = line([a, b], otherSide);
  expect(path?.[0]).toEqual(project({ surface: otherSide }, 'body', a, 600, 600));
  expect(path?.at(-1)).toEqual(project({ surface: otherSide }, 'body', b, 600, 600));
  expect(path?.[Math.floor(path.length / 2)]?.x).toBeCloseTo(300);
  expect(path?.[Math.floor(path.length / 2)]?.y).toBeCloseTo(middle?.y ?? NaN);
  expect(line([a, b])).toEqual([]);
});

test('two hidden endpoints can span the visible cap, but the back of a journey never becomes a chord', () => {
  const surface = { ...globe, perspective: 2 };
  const crossing = line(
    [
      [-80, 0],
      [80, 0],
    ],
    surface,
  );
  // The horizon lies at cos(longitude) = 0.6. Its radius in the picture is 180 / sqrt(1 - 0.6²).
  expect(crossing).toHaveLength(1);
  expect(crossing[0]?.[0]?.x).toBeCloseTo(75);
  expect(crossing[0]?.at(-1)?.x).toBeCloseTo(525);
  const longWay = line(
    [
      [20, 0],
      [120, 0],
      [-120, 0],
      [-20, 0],
    ],
    surface,
  );
  expect(longWay).toHaveLength(2);
  expect(longWay[0]?.every(({ x }) => x > 300)).toBe(true);
  expect(longWay[1]?.every(({ x }) => x < 300)).toBe(true);
});

test('a region can cover the entire close-up even when its border is outside the picture', () => {
  const close = { ...otherSide, radius: 100 };
  const ring = [
    [179, 1],
    [-179, 1],
    [-179, -1],
    [179, -1],
  ] as const;
  expect(line([...ring, ring[0]], close)).toEqual([]);
  const fills = area(ring, close);
  expect(fills).toHaveLength(1);
  for (const x of [1, 300, 599]) {
    for (const y of [1, 300, 599]) expect(covers(fills, x, y)).toBe(true);
  }
  const [across] = line(
    [
      [179, 0],
      [-179, 0],
    ],
    close,
  );
  expect(across?.[0]?.x).toBeCloseTo(0);
  expect(across?.at(-1)?.x).toBeCloseTo(600);
});

test('a ring with no visible edges can fill the whole curved cap without painting the sky', () => {
  const near = { ...globe, radius: 0.25, perspective: 3 };
  const ring = [
    [-65, 55],
    [65, 55],
    [65, -55],
    [-65, -55],
  ] as const;
  expect(line([...ring, ring[0]], near)).toEqual([]);
  const fills = area(ring, near);
  expect(covers(fills, 300, 300)).toBe(true);
  const radius = 150 / Math.sqrt(1 - 0.75 ** 2);
  for (let i = 0; i < 20; i++) {
    const x = Math.cos(i);
    const y = Math.sin(i);
    for (const d of [radius - 1, radius + 1])
      expect(covers(fills, 300 + d * x, 300 + d * y)).toBe(d < radius);
  }
  expect(area(ring, { ...near, axes: otherSide.axes })).toEqual([]);
});

test('a concave region joined only on the far side leaves two separate fills at the horizon', () => {
  const ring = [
    [60, 30],
    [120, 30],
    [120, -30],
    [60, -30],
    [60, -10],
    [110, -10],
    [110, 10],
    [60, 10],
  ] as const;
  for (const points of [ring, [...ring].reverse(), [...ring, ring[0]]]) {
    const fills = area(points);
    expect(fills).toHaveLength(2);
    expect(covers(fills, 465, 300)).toBe(false);
    expect(covers(fills, 300, 300)).toBe(false);
    for (const y of [240, 360]) {
      expect(covers(fills, 468, y)).toBe(true);
      expect(covers(fills, 472, y)).toBe(false);
    }
  }
});

test('perspective after a shift agrees with spherical containment, even with part of the globe behind the eye', () => {
  const surface: Surface = { ...globe, at: [0.45, 0, 0.6], radius: 0.5, perspective: 1 };
  const ring: Pair[] = [
    [-75, -8],
    [-75, 8],
    [0, 8],
    [0, -8],
  ];
  const normals = ring.map(directionOf);
  const fills = area(ring, surface);
  const answers = new Set<boolean>();
  for (let lon = -110; lon <= 0; lon += 4) {
    for (let lat = -40; lat <= 40; lat += 4) {
      const place: Pair = [lon, lat];
      const point = project({ surface }, 'body', place, 600, 600);
      if (!point) continue;
      const inside = timesRound(normals, directionOf(place)) !== 0;
      answers.add(inside);
      expect(covers(fills, point.x, point.y)).toBe(inside);
    }
  }
  expect(answers.size).toBe(2);
  for (const { x, y } of fills.flat()) {
    expect(x).toBeGreaterThanOrEqual(-1e-8);
    expect(y).toBeGreaterThanOrEqual(-1e-8);
    expect(Math.max(x, y)).toBeLessThanOrEqual(600 + 1e-8);
  }
});

test('nothing draws on another body, behind the eye, grazing from the far side or at an invalid place', () => {
  const ring: Pair[] = [
    [-10, 10],
    [10, 10],
    [10, -10],
    [-10, -10],
  ];
  const behind: Surface = { ...otherSide, at: [0, 0, 2], perspective: 1 };
  const tangent: Pair[] = [
    [90, 20],
    [120, 20],
    [120, -20],
    [90, -20],
  ];
  for (const draw of [projectLine, projectArea]) {
    expect(draw({}, 'body', ring, 600, 600)).toEqual([]);
    expect(draw({ surface: globe }, 'another', ring, 600, 600)).toEqual([]);
    expect(draw({ surface: globe }, 'body', ring, 600, 0)).toEqual([]);
    expect(draw({ surface: behind }, 'body', ring, 600, 600)).toEqual([]);
    expect(draw({ surface: globe }, 'body', tangent, 600, 600)).toEqual([]);
    for (const bad of [
      [NaN, 0],
      [181, 1],
      [0, 91],
      [170, 10],
    ] as const)
      expect(draw({ surface: globe }, 'body', [...ring, bad], 600, 600)).toEqual([]);
  }
  expect(line([[0, 0]])).toEqual([]);
  expect(
    area([
      [0, 0],
      [1, 0],
    ]),
  ).toEqual([]);
});
