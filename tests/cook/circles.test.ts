import { describe, expect, test } from 'vitest';
import { cross, directionOf, dot } from '../../contract/directions.ts';
import type { Circle } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import type { Direction } from '../../contract/tiles.ts';
import { blockOf } from '../../cook/block.ts';
import { circleRound } from '../../cook/globe/circle.ts';
import { outsideOf } from '../../cook/outside/outside.ts';
import { angleBetween, cornersOf, isInside, onTheirWay, toDirection } from '../oracles/distances.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { randomDate } from './places.ts';
import { placeFrom, type Random, randomOutline, randomPlace } from './shapes.ts';
import { cornersOn, sheetsIn } from './truth.ts';

/* The circle that the outside of a map gives round all that one plate carries in a layer. */

const DEGREES = 180 / Math.PI;

/** How many degrees the furthest of some places lies outside of a circle. It is less than 0 where all lie in it. */
function outsideBy({ middle, degrees }: Circle, places: readonly Direction[]): number {
  const from = toDirection(middle);
  return Math.max(...places.map((place) => angleBetween(from, place) * DEGREES)) - degrees;
}

/** Places on an outline: its corners, and many along each edge. */
function placesOn(corners: readonly Direction[]): Direction[] {
  const next = [...corners.slice(1), ...corners.slice(0, 1)];
  return Array.from({ length: 12 }, (_, at) => onTheirWay(corners, next, at / 12)).flat();
}

/** Some places inside of an outline that lies round a middle. */
function placesIn(random: Random, corners: readonly Direction[], middle: Pair): Direction[] {
  const places = Array.from({ length: 6 }, () => {
    return toDirection(placeFrom(middle, random(0, 360), random(0, 900) / 10));
  });
  return places.filter((place) => isInside(corners, place));
}

describe.each(WORLDS)('in world %s', (name) => {
  test('no outline reaches out of the circle of its layer and plate, at a key or between two', () => {
    const world = tinyWorld(name);
    const block = blockOf(world);
    const random = randomWholes(73n);
    let circles = 0;
    for (const sheet of sheetsIn(world)) {
      const { map, layer, plate = 'none' } = sheet;
      const outside = outsideOf(block, map.of).maps.find(({ name }) => name === map.name);
      const { carriers = [] } = outside?.layers.find(({ name }) => name === layer.name) ?? {};
      const { circle } = carriers.find((carrier) => carrier.plate === plate) ?? {};
      if (!circle) throw new Error(`Layer "${layer.name}" gives no circle for "${plate}".`);
      circles += 1;
      const keys = layer.keys.flatMap(({ date }) => (date ? [date.date] : []));
      for (const date of [...keys, ...Array.from({ length: 60 }, () => randomDate(random, sheet))]) {
        for (const corners of cornersOn(sheet, date)) {
          expect(outsideBy(circle, placesOn(corners))).toBeLessThan(1e-9);
          expect(outsideBy(circle, placesIn(random, corners, circle.middle))).toBeLessThan(1e-9);
        }
      }
    }
    expect(circles).toBe(sheetsIn(world).length);
  });
});

test('random outlines on their way to others keep within a circle that is little wider than it has to be', () => {
  const random = randomWholes(79n);
  let without = 0;
  for (let round = 0; round < 300; round += 1) {
    const [middle, reach, corners] = [randomPlace(random), random(1, 120), random(3, 9)];
    const [from, to] = [0, 1].map(() => randomOutline(random, middle, reach, corners)) as [Outline, Outline];
    const circle = circleRound([from, to]);
    const least = smallestRound([...from, ...to].map(directionOf));
    if (!circle) {
      without += 1;
      expect(least).toBeGreaterThan(80);
      continue;
    }
    expect(circle.degrees).toBeLessThan(1.06 * least + 0.02);
    const [longitude, latitude] = circle.middle;
    expect([longitude, latitude, circle.degrees].map((degrees) => Number(degrees.toFixed(2)))).toEqual([
      longitude,
      latitude,
      circle.degrees,
    ]);
    for (const share of [0, random(1, 1000) / 1000, 1]) {
      const between = onTheirWay(cornersOf(from), cornersOf(to), share);
      expect(outsideBy(circle, placesOn(between))).toBeLessThan(1e-9);
      expect(outsideBy(circle, placesIn(random, between, circle.middle))).toBeLessThan(1e-9);
    }
  }
  // Some of them reach too far for any circle.
  expect(without).toBeGreaterThan(10);
  expect(without).toBeLessThan(150);
});

/** The smallest circle round a few places, in degrees: it goes through two of them or through three, so all are tried. */
function smallestRound(places: readonly Direction[]): number {
  const middles = places.flatMap((one, at) => {
    return places.slice(at + 1).flatMap((other, next) => {
      const third = places.slice(at + next + 2);
      return [plus(one, other), ...third.flatMap((last) => bothSides(minus(other, one), minus(last, one)))];
    });
  });
  const degrees = middles.map((middle) => {
    const size = Math.hypot(...middle);
    const furthest = Math.min(...places.map((place) => dot(middle, place) / size));
    return Math.acos(Math.max(-1, Math.min(1, furthest))) * DEGREES;
  });
  return Math.min(...degrees);
}

/** Straight out of a plane, on either side. */
function bothSides(a: Direction, b: Direction): Direction[] {
  return [cross(a, b), cross(b, a)];
}

function plus([x, y, z]: Direction, [toX, toY, toZ]: Direction): Direction {
  return [x + toX, y + toY, z + toZ];
}

function minus([x, y, z]: Direction, [toX, toY, toZ]: Direction): Direction {
  return [x - toX, y - toY, z - toZ];
}

test('what goes all round the globe has no circle', () => {
  const round = (latitude: number): Outline =>
    [-90, 0, 90, 179].map((longitude): Pair => [longitude, latitude]);
  expect(circleRound([round(0)])).toBeUndefined();
  expect(circleRound([round(40), round(-40)])).toBeUndefined();
  expect(circleRound([round(5)])).toEqual({
    middle: [expect.any(Number), expect.closeTo(90, 0)],
    degrees: 85,
  });
});

test.each<[where: string, outline: Outline, circle: Circle]>([
  [
    'round a pole',
    [
      [0, 80],
      [90, 80],
      [-180, 80],
      [-90, 80],
    ],
    { middle: [-180, 90], degrees: 10 },
  ],
  [
    'over the seam of the longitudes',
    [
      [170, 10],
      [-170, 10],
      [-170, -10],
      [170, -10],
    ],
    { middle: [-180, 0], degrees: 14.11 },
  ],
  [
    'to the west of the first longitude',
    [
      [-30, 0],
      [-10, 0],
      [-20, 1],
    ],
    { middle: [-20, 0], degrees: 10.01 },
  ],
])('a circle %s lies where it was worked out by hand', (_, outline, circle) => {
  const found = circleRound([outline]);
  const from = directionOf(found?.middle ?? [0, 0]);
  expect(angleBetween(from, directionOf(circle.middle)) * DEGREES).toBeLessThan(0.02 * circle.degrees);
  expect(found?.degrees).toBeGreaterThanOrEqual(circle.degrees - 0.01);
  expect(found?.degrees).toBeLessThan(1.02 * circle.degrees);
  expect(Math.abs(found?.middle[0] ?? 999)).toBeLessThanOrEqual(180);
  expect(found?.middle[0]).not.toBe(180);
});

test('an outline that is still a point has a circle all the same', () => {
  const point: Pair = [12.3456, -45.6789];
  const circle = circleRound([[point, point, point]]);
  expect(circle?.degrees).toBeLessThanOrEqual(0.02);
  expect(outsideBy(circle as Circle, [toDirection(point)])).toBeLessThan(1e-9);
});
