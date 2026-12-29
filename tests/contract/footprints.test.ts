import { expect, test } from 'vitest';
import {
  areaOf,
  type Corners,
  crossingIn,
  holdsNothing,
  isInside,
  lengthOf,
  middleOfArea,
  shareWithin,
} from '../../contract/footprints.ts';
import type { Offset } from '../../contract/plane.ts';
import type { Random } from '../cook/shapes.ts';
import { randomWholes } from '../random.ts';

/** An outline round a middle whose corners come one after another on the way round it, so it never crosses itself. */
function roundIt(
  random: Random,
  [east, north]: Offset,
  corners: number,
  least: number,
  most: number,
): Offset[] {
  return Array.from({ length: corners }, (_, at) => {
    const way = ((at + random(0, 60) / 100) / corners) * 2 * Math.PI;
    const far = random(least * 100, most * 100) / 100;
    return [east + far * Math.cos(way), north + far * Math.sin(way)];
  });
}

/** Whether a place lies inside a line, by how many times the line goes round it. */
function goesRound(outline: Corners, [x, y]: Offset): boolean {
  let turned = 0;
  for (const [at, [aX, aY]] of outline.entries()) {
    const [bX, bY] = outline[(at + 1) % outline.length] as Offset;
    const by = Math.atan2(bY - y, bX - x) - Math.atan2(aY - y, aX - x);
    turned += by > Math.PI ? by - 2 * Math.PI : by < -Math.PI ? by + 2 * Math.PI : by;
  }
  return Math.abs(turned) > Math.PI;
}

test('a place lies inside a line that goes round it once', () => {
  const random = randomWholes(1202n);
  let inside = 0;
  for (let round = 0; round < 3000; round += 1) {
    const outline = roundIt(random, [random(-90, 90), random(-90, 90)], random(3, 14), 8, 20);
    const place: Offset = [random(-1100, 1100) / 10, random(-1100, 1100) / 10];
    const near: Offset = [
      (outline[0] as Offset)[0] + random(-150, 150) / 10,
      (outline[0] as Offset)[1] + random(-150, 150) / 10,
    ];
    for (const each of [place, near]) {
      expect(isInside(outline, each)).toBe(goesRound(outline, each));
      // Which way round the corners are told changes nothing.
      expect(isInside(outline.toReversed(), each)).toBe(goesRound(outline, each));
      if (isInside(outline, each)) inside += 1;
    }
  }
  expect(inside).toBeGreaterThan(500);
});

test('the middle of an area is where it would balance: the mean of all the places in it', () => {
  const random = randomWholes(1203n);
  for (let round = 0; round < 40; round += 1) {
    const outline = roundIt(random, [random(-90, 90), random(-90, 90)], random(3, 12), 8, 20);
    const [east, north] = middleOfArea(outline);
    let [all, x, y] = [0, 0, 0];
    for (let aside = -22; aside < 22; aside += 0.25) {
      for (let up = -22; up < 22; up += 0.25) {
        if (!goesRound(outline, [east + aside, north + up])) continue;
        all += 1;
        x += aside;
        y += up;
      }
    }
    expect(Math.hypot(x, y) / all).toBeLessThan(0.1);
  }
});

test('an outline crosses itself where two of its corners change places, and not where it only turns in and out', () => {
  const random = randomWholes(1200n);
  for (let round = 0; round < 500; round += 1) {
    const corners = random(4, 14);
    const outline = roundIt(random, [random(-900, 900), random(-900, 900)], corners, 8, 20);
    expect(crossingIn(outline)).toBeUndefined();
    const at = random(0, corners);
    const next = (at + 1) % corners;
    const slip = outline.with(at, outline[next] as Offset).with(next, outline[at] as Offset);
    // The place that is told lies on two walls of the outline that are not next to each other.
    const crossing = crossingIn(slip);
    if (!crossing) continue;
    const on = slip.filter((from, wall) => {
      const to = slip[(wall + 1) % corners] as Offset;
      const [long, there] = [
        Math.hypot(to[0] - from[0], to[1] - from[1]),
        Math.hypot(crossing[0] - from[0], crossing[1] - from[1]) +
          Math.hypot(crossing[0] - to[0], crossing[1] - to[1]),
      ];
      return there - long < 1e-9;
    });
    expect(on).toHaveLength(2);
  }
  expect(
    crossingIn([
      [0, 0],
      [10, 0],
      [0, 10],
      [10, 10],
    ]),
  ).toEqual([5, 5]);
  expect(
    crossingIn([
      [0, 0],
      [3, 0],
      [0, 3],
      [3, 3],
    ]),
  ).toEqual([1.5, 1.5]);
});

test('a slip of the pen is no crossing: a corner that lies 40 cm on the wrong side of a wall', () => {
  // The last corner should lie on the first wall, or over it.
  expect(
    crossingIn([
      [0, 0],
      [10, 0],
      [10, 8],
      [4, 8],
      [4, -0.4],
      [3, 8],
      [0, 8],
    ]),
  ).toBeUndefined();
  expect(
    crossingIn([
      [0, 0],
      [10, 0],
      [10, 8],
      [4, 8],
      [4, -0.6],
      [3, 8],
      [0, 8],
    ]),
  ).toBeDefined();
  // A yard that is told as a part of the outline, by a way in and out that is the same.
  const keyhole: Offset[] = [
    [0, 0],
    [20, 0],
    [20, 20],
    [10, 20],
    [10, 15],
    [5, 15],
    [5, 5],
    [15, 5],
    [15, 15],
    [10, 15],
    [10, 20],
    [0, 20],
  ];
  expect(crossingIn(keyhole)).toBeUndefined();
  expect(crossingIn(keyhole.with(4, [10.01, 15]).with(9, [9.99, 15]))).toBeUndefined();
});

test('how much of a yard lies within its building is what a count of many places says', () => {
  const random = randomWholes(1201n);
  for (let round = 0; round < 60; round += 1) {
    const outline = roundIt(random, [0, 0], random(4, 12), 10, 20);
    const yard = roundIt(random, [random(-20, 20), random(-20, 20)], random(3, 8), 3, 9);
    let [all, within] = [0, 0];
    for (let x = -30; x < 30; x += 0.4) {
      for (let y = -30; y < 30; y += 0.4) {
        if (!goesRound(yard, [x, y])) continue;
        all += 1;
        if (goesRound(outline, [x, y])) within += 1;
      }
    }
    expect(Math.abs(shareWithin(yard, outline) - within / all)).toBeLessThan(0.06);
  }
  // It touches the wall on one side, and lies 30 cm over it on the other.
  const house: Offset[] = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ];
  expect(
    shareWithin(
      [
        [4, 0],
        [6, 0],
        [6, 10.3],
        [4, 10.3],
      ],
      house,
    ),
  ).toBeGreaterThan(0.9);
});

test('corners in one row hold nothing, and a wall of a hand is no row', () => {
  const random = randomWholes(1202n);
  for (let round = 0; round < 200; round += 1) {
    const [x, y, east, north] = [0, 0, 0, 0].map(() => random(-1_000_000, 1_000_000) / 1000) as [
      number,
      number,
      number,
      number,
    ];
    const row = [0, 0.3, 1.7, 0.9].map((far): Offset => [x + far * east, y + far * north]);
    expect(holdsNothing(row)).toBe(true);
    const long = lengthOf(row);
    if (long < 1) continue;
    const [aside, ahead] = [-north / Math.hypot(east, north), east / Math.hypot(east, north)];
    expect(holdsNothing(row.with(2, [x + 1.7 * east + 0.1 * aside, y + 1.7 * north + 0.1 * ahead]))).toBe(
      false,
    );
  }
  expect(
    areaOf([
      [0, 0],
      [4, 0],
      [4, 3],
    ]),
  ).toBe(6);
  expect(
    areaOf([
      [4, 3],
      [4, 0],
      [0, 0],
    ]),
  ).toBe(-6);
});
