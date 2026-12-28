import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import { randomWholes } from '../random.ts';
import { isInside } from './outlines.ts';

/** Land from 30 west to 60 east, with a bay that opens to the north. */
const BAY: Outline = [
  [-30, -40],
  [60, -40],
  [60, 50],
  [40, 50],
  [40, 0],
  [0, 0],
  [0, 50],
  [-30, 50],
];
const CAP: Outline = [
  [0, 60],
  [90, 60],
  [180, 60],
  [-90, 60],
];

describe('inside an outline', () => {
  test.for<[place: Pair, isIn: boolean]>([
    [[-10, 20], true],
    [[50, 20], true],
    [[20, -10], true],
    // In the bay, beyond each side, and right across the globe.
    [[20, 20], false],
    [[-40, 0], false],
    [[70, 0], false],
    [[20, -60], false],
    [[-160, 10], false],
    [[130, 20], false],
  ])('%j lies in the land round a bay: %s', ([place, isIn]) => {
    expect(isInside(BAY, place)).toBe(isIn);
    // It does not matter which way round the outline goes, nor where it starts.
    expect(isInside(BAY.toReversed(), place)).toBe(isIn);
    expect(isInside([...BAY.slice(3), ...BAY.slice(0, 3)], place)).toBe(isIn);
  });

  test('a cap round a pole holds the pole, and the other pole lies outside', () => {
    const over = [
      [0, 90],
      [123, 90],
      [45, 80],
      [-180, 61],
    ] as const;
    expect(over.map((place) => isInside(CAP, place))).toEqual([true, true, true, true]);
    // The shortest way from one corner to the next goes closer by the pole than the corners themselves do.
    const under = [
      [45, 60.5],
      [0, 59],
      [0, -90],
      [30, -80],
    ] as const;
    expect(under.map((place) => isInside(CAP, place))).toEqual([false, false, false, false]);
  });

  test('an outline over the seam of the longitudes is like any other', () => {
    const seam: Outline = [
      [170, -10],
      [-170, -10],
      [-170, 10],
      [170, 10],
    ];
    const places = [
      [-180, 0],
      [175, 5],
      [-175, -5],
      [165, 0],
      [-165, 0],
      [0, 0],
    ] as const;
    expect(places.map((place) => isInside(seam, place))).toEqual([true, true, true, false, false, false]);
  });

  test('it agrees with a flat map on which every shortest way is straight', () => {
    const random = randomWholes(47n);
    const degrees = (least: number, most: number) => random(least * 1000, most * 1000) / 1000;
    const counts = { in: 0, out: 0 };
    for (let round = 0; round < 300; round += 1) {
      const middle: Pair = [degrees(-180, 180), degrees(-90, 90)];
      // The corners stand round the middle at random distances, so the outline has bays and heads of its own.
      const corners = Array.from({ length: random(3, 12) }, () => random(0, 360_000) / 1000).toSorted(
        (a, b) => a - b,
      );
      const outline = corners.map((toward) => from(middle, toward, degrees(5, 60)));
      // Where half of the way round holds no corner, the middle may lie outside, and an edge may leave the map.
      const gaps = corners.map((toward, at) => (corners[at + 1] ?? (corners[0] ?? 0) + 360) - toward);
      if (Math.max(...gaps) > 170) continue;
      for (let of = 0; of < 20; of += 1) {
        const place = from(middle, degrees(0, 360), degrees(0, 180));
        const isIn = isInsideFlat(outline, middle, place);
        expect(isInside(outline, place)).toBe(isIn);
        counts[isIn ? 'in' : 'out'] += 1;
      }
    }
    expect(Math.min(counts.in, counts.out)).toBeGreaterThan(200);
  });
});

type Way = readonly [x: number, y: number, z: number];

const DEGREE = Math.PI / 180;

/** East, north and up at a place, along the axes of the globe. */
function axesAt([longitude, latitude]: Pair): readonly [east: Way, north: Way, up: Way] {
  const [sine, cosine] = [Math.sin(longitude * DEGREE), Math.cos(longitude * DEGREE)];
  const [high, level] = [Math.sin(latitude * DEGREE), Math.cos(latitude * DEGREE)];
  return [
    [-sine, cosine, 0],
    [-high * cosine, -high * sine, level],
    [level * cosine, level * sine, high],
  ];
}

/** The place that lies so many degrees away from another, in a direction that is counted from east toward north. */
function from(place: Pair, toward: number, away: number): Pair {
  const [east, north, up] = axesAt(place);
  const [right, ahead, high] = [
    Math.sin(away * DEGREE) * Math.cos(toward * DEGREE),
    Math.sin(away * DEGREE) * Math.sin(toward * DEGREE),
    Math.cos(away * DEGREE),
  ];
  const [x, y, z] = ([0, 1, 2] as const).map((axis) => {
    return right * east[axis] + ahead * north[axis] + high * up[axis];
  }) as [number, number, number];
  return [Math.atan2(y, x) / DEGREE, Math.asin(Math.min(1, Math.max(-1, z))) / DEGREE];
}

/** The same question on the flat map that is seen from the middle of the globe. It shows half of the globe. */
function isInsideFlat(outline: Outline, middle: Pair, place: Pair): boolean {
  const [east, north, up] = axesAt(middle);
  const onMap = (of: Pair): [x: number, y: number, isAhead: boolean] => {
    const [, , way] = axesAt(of);
    const along = (axis: Way) => way[0] * axis[0] + way[1] * axis[1] + way[2] * axis[2];
    return [along(east) / along(up), along(north) / along(up), along(up) > 0];
  };
  const [x, y, isAhead] = onMap(place);
  if (!isAhead) return false;
  // A line from the place to the right crosses the outline an odd number of times.
  const crossed = outline.filter((corner, at) => {
    const [x1, y1] = onMap(corner);
    const [x2, y2] = onMap(outline[at + 1] ?? outline[0] ?? corner);
    return y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1);
  });
  return crossed.length % 2 === 1;
}
