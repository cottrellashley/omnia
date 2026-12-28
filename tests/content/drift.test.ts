import { expect, test } from 'vitest';
import type { MapOnGlobe, PlateTurn } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { timesRound } from '../../contract/shapes.ts';
import type { Direction } from '../../contract/tiles.ts';
import { addSpan, compareDates, type ExactDate, type Span } from '../../contract/time/dates.ts';
import { angleBetween, cornersOf, toDirection } from '../oracles/distances.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { randomWholes } from '../random.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

/*
 * The continents on their way through 1.8 billion years, held against what anybody can look up: which lands lay against
 * each other, and when they parted.
 */

const EARTH = inCosmos('earth');
const RADIUS = 6371;

function mapCalled(name: string): MapOnGlobe {
  const map = cosmos.parts.find(
    (part) => part.kind === 'map on a globe' && part.of === EARTH && part.name === name,
  );
  if (map?.kind !== 'map on a globe') throw new Error(`The Earth has no map "${name}".`);
  return map;
}

/** The outlines of a map at one of its keys, by the plate that carries each. */
function landOn(name: string, key: number): { plate: string; corners: Direction[] }[] {
  const shapes = mapCalled(name).layers[0]?.keys.at(key)?.shapes ?? [];
  return shapes.map(({ plate = 'none', outline }) => ({ plate, corners: cornersOf(outline) }));
}

const LAST_LANDS = landOn('living land', -1);

/** Where a place of today lay at a date. */
function lay(place: Pair, date: ExactDate): Pair {
  const under = LAST_LANDS.find(({ corners }) => timesRound(corners, toDirection(place)) !== 0);
  if (!under) throw new Error(`There is no land at ${place.join(', ')}.`);
  return inDegrees(carried(cosmos, EARTH, side(place), under.plate, date));
}

/** How far apart two places of today lay at a date, in kilometres. */
function apart(one: Pair, other: Pair, date: ExactDate): number {
  return angleBetween(toDirection(lay(one, date)), toDirection(lay(other, date))) * RADIUS;
}

const [BRAZIL, CAMEROON]: [Pair, Pair] = [
  [-37.5, -8],
  [11.5, 4],
];
const [NEW_YORK, MOROCCO]: [Pair, Pair] = [
  [-74.5, 42],
  [-7, 32],
];
const [SOUTH_AUSTRALIA, ANTARCTICA]: [Pair, Pair] = [
  [139, -32],
  [140, -69],
];
const INDIA: Pair = [79, 21];

test('before the Atlantic opened, Brazil lay beside Cameroon and New York beside Morocco', () => {
  const [together, now] = [dateOf('-200000000'), dateOf('-5500')];
  expect(apart(BRAZIL, CAMEROON, together)).toBeLessThan(1200);
  expect(apart(BRAZIL, CAMEROON, now)).toBeGreaterThan(5000);
  expect(apart(NEW_YORK, MOROCCO, together)).toBeLessThan(2200);
  expect(apart(NEW_YORK, MOROCCO, now)).toBeGreaterThan(5500);
});

test('Australia left Antarctica, and India went north until it met Asia', () => {
  expect(apart(SOUTH_AUSTRALIA, ANTARCTICA, dateOf('-100000000'))).toBeLessThan(1700);
  expect(apart(SOUTH_AUSTRALIA, ANTARCTICA, dateOf('-5500'))).toBeGreaterThan(3900);
  const latitudes = ['-120000000', '-70000000', '-50000000', '-20000000', '-5500'].map((year) => {
    return lay(INDIA, dateOf(year))[1];
  });
  expect(latitudes).toEqual(latitudes.toSorted((a, b) => a - b));
  expect(latitudes[1]).toBeLessThan(-15);
});

test('no land ever leaps: the middle of a plate goes no further than 250 km in a million years', () => {
  const plates = mapCalled('land without life').plates;
  expect(plates.length).toBeGreaterThan(40);
  for (const { name, turns } of plates) {
    const corners = LAST_LANDS.flatMap((land) => (land.plate === name ? land.corners : []));
    const middle = middleOf(corners);
    for (const [at, turn] of turns.slice(1).entries()) {
      const before = turns[at] as PlateTurn;
      const [one, other] = [before, turn].map((turn) => turned(middle, turn)) as [Direction, Direction];
      const years = (turn.date.date.day - before.date.date.day) / 365.2425;
      const far = angleBetween(one, other) * RADIUS;
      expect(far / (years / 1_000_000), `${name} from turn ${at}`).toBeLessThan(250);
    }
  }
});

function middleOf(corners: readonly Direction[]): Direction {
  const sum = [0, 1, 2].map((axis) => corners.reduce((sum, way) => sum + (way[axis] as number), 0));
  const [x, y, z] = sum as [number, number, number];
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
}

/** A direction after a turn, by the sum that Rodrigues found for it. */
function turned(way: Direction, { pole, by }: PlateTurn): Direction {
  const [axis, angle] = [toDirection(pole), (by * Math.PI) / 180];
  const along = axis[0] * way[0] + axis[1] * way[1] + axis[2] * way[2];
  const aside: Direction = [
    axis[1] * way[2] - axis[2] * way[1],
    axis[2] * way[0] - axis[0] * way[2],
    axis[0] * way[1] - axis[1] * way[0],
  ];
  const [x, y, z] = way.map((value, at) => {
    const own = (axis[at] as number) * along * (1 - Math.cos(angle));
    return value * Math.cos(angle) + (aside[at] as number) * Math.sin(angle) + own;
  }) as [number, number, number];
  return [x, y, z];
}

test('one map follows the other, and the last one ends once the picture of today is all there', () => {
  const [bare, living, today] = [
    mapCalled('land without life'),
    mapCalled('living land'),
    mapCalled('today'),
  ];
  expect(bare.life?.end?.date).toEqual(living.life?.start.date);
  // The picture comes in over the lands of old. Were they to end before it is there, a person would see the bare sea.
  const isThere = addSpan(today.life?.start.date as ExactDate, today.picture?.takes as Span);
  expect(living.life?.end?.date).toEqual(isThere);
  for (const { name, turns } of bare.plates) {
    const last = turns.at(-1);
    expect(last?.by, name).toBe(0);
    expect(compareDates(last?.date.date as ExactDate, isThere), name).toBeLessThanOrEqual(0);
  }
});

test('the land grows from age to age, and at last covers 29 parts in 100 of the globe', () => {
  const random = randomWholes(1809n);
  const places = Array.from({ length: 700 }, () => {
    const [longitude, sine] = [random(0, 360_000) / 1000 - 180, random(0, 20_001) / 10_000 - 1];
    return toDirection([longitude, (Math.asin(sine) * 180) / Math.PI]);
  });
  const share = (lands: readonly { corners: Direction[] }[]) => {
    return (
      places.filter((place) => lands.some(({ corners }) => timesRound(corners, place) !== 0)).length /
      places.length
    );
  };
  const shares = [landOn('land without life', 0), landOn('land without life', 4), LAST_LANDS].map(share);
  expect(shares).toEqual(shares.toSorted((a, b) => a - b));
  expect(shares[0]).toBeLessThan(0.08);
  expect(shares[2]).toBeGreaterThan(0.25);
  expect(shares[2]).toBeLessThan(0.33);
});
