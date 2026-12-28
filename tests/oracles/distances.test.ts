import { expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import { placeFrom, randomPlace } from '../cook/shapes.ts';
import { randomWholes } from '../random.ts';
import { angleTo, cornersOf, isInside, onTheirWay, toDirection } from './distances.ts';
import { isInside as isInsideByAreas } from './outlines.ts';

const DEGREE = Math.PI / 180;

/** A square on the longitudes and the latitudes, whose upper and lower edges bow toward its pole. */
const SQUARE: Outline = [
  [10, 10],
  [40, 10],
  [40, 30],
  [10, 30],
];

const isIn = (outline: Outline, place: Pair) => isInside(cornersOf(outline), toDirection(place));

test('the inside is the smaller side, whichever way round the corners are written', () => {
  for (const outline of [SQUARE, SQUARE.toReversed()]) {
    expect(isIn(outline, [25, 20])).toBe(true);
    // Halfway along its upper edge, the shortest way goes up to a latitude of 30.87 degrees.
    expect(isIn(outline, [25, 30.8])).toBe(true);
    expect(isIn(outline, [25, 30.9])).toBe(false);
    expect(isIn(outline, [-155, -20])).toBe(false);
  }
  const mostOfTheGlobe: Outline = [
    [0, -10],
    [90, -10],
    [180, -10],
    [-90, -10],
  ];
  expect(isIn(mostOfTheGlobe, [0, 80])).toBe(false);
  expect(isIn(mostOfTheGlobe, [0, -80])).toBe(true);
});

test('where an outline crosses itself, all that it goes round is inside', () => {
  const eight: Outline = [
    [0, 0],
    [20, 20],
    [20, 0],
    [0, 20],
  ];
  expect(isIn(eight, [3, 10])).toBe(true);
  expect(isIn(eight, [17, 10])).toBe(true);
  expect(isIn(eight, [10, 3])).toBe(false);
  // The points of a star, and its middle, which the line goes round twice.
  const star: Outline = [0, 144, 288, 72, 216].map((way): Pair => {
    return [20 * Math.sin(way * DEGREE), 20 * Math.cos(way * DEGREE)];
  });
  expect(isIn(star, [0, 0])).toBe(true);
  expect(isIn(star, [0, 17])).toBe(true);
  expect(isIn(star, [12, 12])).toBe(false);
});

test('walking puts each place on the side that the areas put it on, however often an outline crosses itself', () => {
  const random = randomWholes(83n);
  const near = (middle: Pair) => placeFrom(middle, random(0, 360), random(0, 30_000) / 1000);
  const counts = { in: 0, out: 0 };
  for (let round = 0; round < 150; round += 1) {
    const middle = randomPlace(random);
    const outline = Array.from({ length: random(3, 9) }, () => near(middle));
    for (const place of Array.from({ length: 8 }, () => near(middle))) {
      const isInIt = isIn(outline, place);
      expect(isInsideByAreas(outline, place)).toBe(isInIt);
      counts[isInIt ? 'in' : 'out'] += 1;
    }
  }
  expect(Math.min(counts.in, counts.out)).toBeGreaterThan(200);
});

test('the angle to an outline is that to its nearest edge or corner', () => {
  const corners = cornersOf(SQUARE);
  expect(angleTo(corners, toDirection([10, 5])) / DEGREE).toBeCloseTo(5, 9);
  expect(angleTo(corners, toDirection([10, 20])) / DEGREE).toBeCloseTo(0, 6);
  // The nearest point of a line from pole to pole lies on a quarter turn from its pole.
  const toSide = Math.asin(Math.cos(20 * DEGREE) * Math.sin(5 * DEGREE)) / DEGREE;
  expect(angleTo(corners, toDirection([45, 20])) / DEGREE).toBeCloseTo(toSide, 9);
});

test('a corner on its way goes at one speed along the shortest way', () => {
  const [[x, y, z] = [0, 0, 0]] = onTheirWay(cornersOf([[0, 0]]), cornersOf([[90, 0]]), 1 / 3);
  expect([x, y, z]).toEqual([
    expect.closeTo(Math.cos(30 * DEGREE), 12),
    expect.closeTo(Math.sin(30 * DEGREE), 12),
    0,
  ]);
});
