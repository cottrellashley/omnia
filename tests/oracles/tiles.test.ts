import { describe, expect, test } from 'vitest';
import type { MapOnGlobe } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { type Direction, directionIn, type Tile } from '../../contract/tiles.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View, Window } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { levelFor, type Sight, tilesFor, tilesSeen } from './tiles.ts';

const DEGREE = Math.PI / 180;

/** A globe seen from straight above a place. The picture reaches so many radii to each side, and up and down. */
function above([longitude, latitude]: Pair, across: number, high: number): Sight {
  const [cosine, sine] = [Math.cos(longitude * DEGREE), Math.sin(longitude * DEGREE)];
  const [level, rise] = [Math.cos(latitude * DEGREE), Math.sin(latitude * DEGREE)];
  return {
    eye: [
      [-sine, cosine, 0],
      [-rise * cosine, -rise * sine, level],
      [level * cosine, level * sine, rise],
    ],
    edges: { left: -across, right: across, bottom: -high, top: high },
  };
}

/** Tiles in short: the face, then the count from the left and the count from the bottom. */
function inShort(tiles: readonly Tile[]): string[] {
  return tiles.map(({ face, x, y }) => `${face}: ${x} ${y}`).sort();
}

/** The latitude at which three faces meet, at longitude 45. Its tangent is one over the root of 2. */
const CORNER = Math.atan(Math.SQRT1_2) / DEGREE;

test('a whole globe shows its near faces', () => {
  const faces = (from: Pair) => tilesSeen(above(from, 2, 1.2), 0).map(({ face }) => face);
  expect(faces([0, 0])).toEqual([0, 1, 3, 4, 5]);
  expect(faces([180, 0])).toEqual([1, 2, 3, 4, 5]);
  expect(faces([0, 90])).toEqual([0, 1, 2, 3, 4]);
  // From above a corner of the cube three faces are seen whole, and the edges of the other three.
  expect(faces([45, CORNER])).toEqual([0, 1, 2, 3, 4, 5]);
});

test('a small picture shows the tile under it, or those that meet there', () => {
  // At level 3 a face is eight tiles across, of 11.25 degrees each. Its middle is where four of them meet.
  const under = (place: Pair) => inShort(tilesSeen(above(place, 0.01, 0.01), 3));
  expect(under([0, 0])).toEqual(['0: 3 3', '0: 3 4', '0: 4 3', '0: 4 4']);
  expect(under([5, 5])).toEqual(['0: 4 4']);
  expect(under([-95, -5])).toEqual(['3: 3 3']);
  // Three faces meet at a corner of the cube, and there four tiles become three.
  expect(under([45, CORNER])).toEqual(['0: 7 7', '1: 0 7', '4: 7 0']);
  // The pole is the middle of its own face.
  expect(under([123, 90])).toEqual(['4: 3 3', '4: 3 4', '4: 4 3', '4: 4 4']);
});

test('a picture that lies beside the globe shows no tile', () => {
  const beside = above([0, 0], 1, 1);
  expect(tilesSeen({ ...beside, edges: { left: 1.1, right: 3, bottom: -1, top: 1 } }, 2)).toEqual([]);
});

test('the level is the coarsest that is as sharp as the picture', () => {
  // The design reckons with a globe of 6,371 km. A quarter of the way round it is 10,007.5 km, which is 39 km to a
  // pixel at level 0. Nineteen halvings later it is 7.46 cm, and 54 m over 720 pixels are 7.5 cm.
  const at = (width: number) => levelFor(6.371e6, width / 720);
  expect(at(2.82e7)).toBe(0);
  expect(at(2.8e7)).toBe(1);
  expect(at(54)).toBe(19);
  expect(at(53)).toBe(20);
});

test('agrees with a globe that is looked at point by point', () => {
  const random = randomWholes(5n);
  const share = () => random(0, 1_000_001) / 1_000_000;
  const steps = 24;
  for (let round = 0; round < 40; round += 1) {
    const level = round % 4;
    const place: Pair = [share() * 360 - 180, share() * 180 - 90];
    const sight = above(place, 0.05 + share(), 0.05 + share());
    const seen = new Set(inShort(tilesSeen(sight, level)));
    // The points of a tile lie so far apart that anything larger than this holds one of them.
    const apart = Math.PI / 2 / 2 ** level / steps;
    for (const tile of tilesAt(level)) {
      const [name = ''] = inShort([tile]);
      const closest = Math.max(...pointsOf(tile, steps).map((point) => within(sight, point)));
      if (closest >= 0) expect(seen).toContain(name);
      if (closest < -apart) expect(seen).not.toContain(name);
    }
  }
});

test('a picture holds about 30 tiles after a change of level, and about 85 before the next', () => {
  const random = randomWholes(6n);
  const counts = (pixel: number) => {
    // The picture is 1280 pixels across and 720 down, and a pixel of level 7 is the measure.
    const size = ((Math.PI / 2 / 2 ** 7 / 256) * pixel) / 2;
    return Array.from({ length: 200 }, () => {
      const latitude = Math.asin(random(-1000, 1001) / 1000) / DEGREE;
      return tilesSeen(above([random(-180, 180), latitude], 1280 * size, 720 * size), 7).length;
    });
  };
  const mean = (all: readonly number[]) => all.reduce((sum, count) => sum + count, 0) / all.length;
  const [after, before] = [counts(1), counts(1.999)];
  expect(mean(after)).toBeGreaterThan(25);
  expect(mean(after)).toBeLessThan(32);
  expect(mean(before)).toBeGreaterThan(80);
  expect(mean(before)).toBeLessThan(90);
  expect(Math.max(...before)).toBeLessThan(130);
});

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);
  const map = mapIn(world);
  const { present, firstView } = world.release;
  const radius = { one: 6.371e6, two: 9.26e6 }[name];

  test('takes the level from the picture, down to the finest that the map has', () => {
    const levels = (width: number, share = 1) => {
      const view: View = { ...firstView, chosen: map.of, angles: { stars: [0, 0], ground: [50, 20] }, width };
      return [...new Set(tilesFor(world, view, windowOf(share), map).map(({ level }) => level))];
    };
    // At level 0 a pixel is a quarter of the way round over 256, or 0.0061 of the radius.
    expect(levels(720 * 0.0062 * radius)).toEqual([0]);
    expect(levels(720 * 0.006 * radius)).toEqual([1]);
    // Where colour and light are worked at half the size, a pixel is twice as large.
    expect(levels(720 * 0.006 * radius, 0.5)).toEqual([0]);
    // Both maps are three halvings deep.
    expect(levels(1000)).toEqual([3]);
  });

  test('shows the same tiles on every date, because the ground holds still', () => {
    const tilesOn = (day: number) => {
      const view: View = {
        ...firstView,
        chosen: map.of,
        angles: { stars: [0, 0], ground: [50, 20] },
        width: radius,
        date: { day, nanoseconds: 1 },
        pace: STILL,
      };
      return inShort(tilesFor(world, view, windowOf(1), map));
    };
    const now = tilesOn(present.day - 1);
    expect(now.length).toBeGreaterThan(20);
    expect(tilesOn(present.day - 123_456)).toEqual(now);
    // It is what a globe shows that is seen from straight above the ground pair.
    const [across, high] = [1280 / 720 / 2, 1 / 2];
    expect(now).toEqual(inShort(tilesSeen(above([50, 20], across, high), 3)));
  });

  test('needs a tile only where it lies over the ground that the map is of', () => {
    const needsTiles = (chosen: string) => {
      return tilesFor(world, { ...firstView, chosen, width: radius }, windowOf(1), map).length > 0;
    };
    const [system, moon, town] = {
      one: ['block:one/system', 'block:one/moon', 'block:one/town'],
      two: ['block:two/δίδυμοι', 'block:two/하나', 'block:two/เมือง'],
    }[name] as [string, string, string];
    expect([map.of, system, moon, town].map(needsTiles)).toEqual([true, false, false, true]);
  });
});

function windowOf(share: number): Window {
  const quality = { across: 1280 * share, down: 720 * share, pictures: 60 };
  return { across: 1280, down: 720, quality, beat: 0 };
}

function mapIn({ parts }: World): MapOnGlobe {
  const [map] = parts.flatMap((part) => (part.kind === 'map on a globe' ? part : []));
  if (!map) throw new Error('This world has no map.');
  return map;
}

function tilesAt(level: number): Tile[] {
  const steps = Array.from({ length: 2 ** level }, (_, at) => at);
  return [0, 1, 2, 3, 4, 5].flatMap((face) => {
    return steps.flatMap((y) => steps.map((x) => ({ face, level, x, y })));
  });
}

/** Points spread evenly over a tile, its sides among them. */
function pointsOf(tile: Tile, steps: number): Direction[] {
  const shares = Array.from({ length: steps + 1 }, (_, at) => at / steps);
  return shares.flatMap((across) => shares.map((up) => directionIn(tile, across, up)));
}

/** How far inside a picture a point of the globe lies. Less than 0 is outside. */
function within({ eye: [right, up, toEye], edges }: Sight, point: Direction): number {
  const along = (way: Direction) => point[0] * way[0] + point[1] * way[1] + point[2] * way[2];
  const [x, y] = [along(right), along(up)];
  return Math.min(along(toEye), x - edges.left, edges.right - x, y - edges.bottom, edges.top - y);
}
