import { describe, expect, test } from 'vitest';
import type { MapOnGlobe } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { type Direction, directionIn, type Tile } from '../../contract/tiles.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View, Window } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { randomWholes } from '../random.ts';
import { above } from '../sights.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { clicked, zoomed } from './moves.ts';
import { pictureOf, seenAt } from './picture.ts';
import { groundAxes, middleOf, sideFrom } from './pin.ts';
import { carried } from './plates.ts';
import { toNumber } from './precise.ts';
import { wayTo } from './sides.ts';
import { insideOf, levelFor, tilesFor, tilesSeen } from './tiles.ts';

const DEGREE = Math.PI / 180;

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

test('agrees with a globe that is looked at point by point', { timeout: 60_000 }, () => {
  const random = randomWholes(5n);
  const share = () => random(0, 1_000_001) / 1_000_000;
  const steps = 24;
  for (let round = 0; round < 40; round += 1) {
    const level = round % 4;
    const place: Pair = [share() * 360 - 180, share() * 180 - 90];
    // Every other picture is in perspective, with the eye close to the globe or some way from it.
    const eyeAt = round % 8 < 4 ? undefined : 0.1 + 3 * share() ** 2;
    const sight = above(place, 0.05 + share(), 0.05 + share(), 0, 0, eyeAt);
    const seen = new Set(inShort(tilesSeen(sight, level)));
    // The points of a tile lie so far apart that anything larger than this holds one of them.
    const apart = Math.PI / 2 / 2 ** level / steps;
    for (const tile of tilesAt(level)) {
      const [name = ''] = inShort([tile]);
      const closest = Math.max(...pointsOf(tile, steps).map((point) => insideOf(sight, point)));
      if (closest >= 0) expect(seen).toContain(name);
      if (closest < -apart) expect(seen).not.toContain(name);
    }
  }
});

test.for([
  { from: 'straight above', lean: 0, after: 27, before: 87, most: 110 },
  { from: 'the fixed tilt', lean: 45, after: 36, before: 117, most: 145 },
])(
  'a picture from $from holds about $after tiles after a change of level, and about $before before the next',
  (seen) => {
    const random = randomWholes(6n);
    const counts = (pixel: number) => {
      // The picture is 1280 pixels across and 720 down, and a pixel of level 7 is the measure.
      const size = ((Math.PI / 2 / 2 ** 7 / 256) * pixel) / 2;
      return Array.from({ length: 200 }, () => {
        const latitude = Math.asin(random(-1000, 1001) / 1000) / DEGREE;
        return tilesSeen(above([random(-180, 180), latitude], 1280 * size, 720 * size, seen.lean), 7).length;
      });
    };
    const mean = (all: readonly number[]) => all.reduce((sum, count) => sum + count, 0) / all.length;
    const [after, before] = [counts(1), counts(1.999)];
    expect(Math.abs(mean(after) - seen.after)).toBeLessThan(1.5);
    expect(Math.abs(mean(before) - seen.before)).toBeLessThan(3);
    expect(Math.max(...before)).toBeLessThanOrEqual(seen.most);
  },
);

test('a picture and all the coarser tiles over it fit into 256 slots, and those of two dates do not', () => {
  const random = randomWholes(65n);
  // A level has just come, so its tiles are as small in the picture as they ever are. That is when they are the most.
  const size = ((Math.PI / 2 / 2 ** 12 / 256) * 1.999) / 2;
  const held = Array.from({ length: 200 }, () => {
    const latitude = Math.asin(random(-1000, 1001) / 1000) / DEGREE;
    const tiles = tilesSeen(above([random(-180, 180), latitude], 1280 * size, 720 * size, 45), 12);
    const over = tiles.flatMap(({ face, level, x, y }) => {
      return Array.from(
        { length: level },
        (_, up) => `${face} ${up} ${x >> (level - up)} ${y >> (level - up)}`,
      );
    });
    return tiles.length + new Set(over).size;
  });
  expect(Math.max(...held)).toBeGreaterThan(200);
  expect(Math.max(...held)).toBeLessThanOrEqual(232);
  expect(2 * Math.min(...held)).toBeGreaterThan(256);
});

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);
  const map = mapIn(world);
  const { present, firstView } = world.release;
  const radius = { one: 6.371e6, two: 9.26e6 }[name];
  const town = { one: 'block:one/town', two: 'block:two/เมือง' }[name];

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
    // It is what a globe shows that is seen from straight above the ground pair. The short side of the picture is a radius
    // and takes in 45 degrees, so the eye stands 1.2 radii above the ground.
    const [across, high] = [1280 / 720 / 2, 1 / 2];
    const eyeAt = 1 / 2 / Math.tan(22.5 * DEGREE);
    expect(now).toEqual(inShort(tilesSeen(above([50, 20], across, high, 0, 0, eyeAt), 3)));
  });

  test('needs a tile only where it lies over the ground that the map is of', () => {
    const needsTiles = (chosen: string) => {
      return tilesFor(world, { ...firstView, chosen, width: radius }, windowOf(1), map).length > 0;
    };
    const [system, moon] = {
      one: ['block:one/system', 'block:one/moon'],
      two: ['block:two/δίδυμοι', 'block:two/하나'],
    }[name] as [string, string];
    expect([map.of, system, moon, town].map(needsTiles)).toEqual([true, false, false, true]);
  });

  /** A view of the globe from beside the town, before the town is clicked. */
  const beside: View = {
    ...firstView,
    chosen: map.of,
    angles: { stars: [20, 30], ground: name === 'one' ? [-10, 25] : [50, 70] },
    width: radius,
  };

  test('needs the tiles that the picture shows, on the way from one place to another as well', () => {
    const after = clicked(world, beside, town);
    expect(listOf(after)).toEqual(listOf(beside));
    for (const times of [2, 1, 1 / 2, 1 / 8]) expectTilesOfPicture(zoomed(world, after, radius * times));
  });

  test('needs the tiles that the picture shows, among the stars as well', () => {
    const outside = limits.pictures.groundJoin.atRadii * radius;
    const away = { since: outside, by: [0.01, -0.005, 0], turned: 50 } as const;
    // The globe is seen from high over its north. That shows five of its faces, and no part of the sixth.
    const out: View = { ...beside, angles: { stars: [20, 80] }, width: outside, away };
    expect(listOf(out)).toEqual(tilesAtPoints(out));
    expect(listOf(out)).toHaveLength(5);
    // The picture is the same on both sides of the join, and so are its tiles.
    expect(listOf(zoomed(world, out, outside * (1 - 2 ** -53)))).toEqual(listOf(out));
  });

  test('needs for a plate the tiles of the globe as it lies when that has turned by 0', () => {
    const date = { day: present.day - 120_000_000_000, nanoseconds: 1 };
    const view: View = { ...beside, width: radius / 2, date };
    for (const { name: plate } of map.plates) {
      expect(listOf(view, plate)).not.toEqual(listOf(view));
      expectTilesOfPicture(view, plate);
    }
  });

  function listOf(view: View, plate?: string): string[] {
    return inShort(tilesFor(world, view, windowOf(1), map, plate));
  }

  /** Every tile that lies at a point of the picture is needed. */
  function expectTilesOfPicture(view: View, plate?: string): void {
    const needed = listOf(view, plate);
    expect(needed).toEqual(expect.arrayContaining(tilesAtPoints(view, plate)));
    // Where the picture lies whole on the globe, none is needed that lies neither in it nor in a margin round it.
    const placeAt = placesIn(view, plate);
    const corners = [-1, 1].flatMap((x) =>
      [-1, 1].map((y) => placeAt((x * 1.1 * 1280) / 720 / 2, (y * 1.1) / 2)),
    );
    if (corners.includes(undefined)) return;
    expect(tilesAtPoints(view, plate, 1.1)).toEqual(expect.arrayContaining(needed));
  }

  /** The tiles that lie at points spread evenly over a picture, or over so many times as much. Each of them once. */
  function tilesAtPoints(view: View, plate?: string, times = 1): string[] {
    const { across, down } = windowOf(1);
    const placeAt = placesIn(view, plate);
    const [{ level } = { level: 0 }] = tilesFor(world, view, windowOf(1), map, plate);
    // The points lie less than a tenth of a radius apart.
    const count = Math.max(32, Math.ceil((20 * view.width) / radius));
    const steps = Array.from({ length: count + 1 }, (_, at) => (at / count - 0.5) * times);
    const tiles = steps.flatMap((x) => {
      const places = steps.map((y) => placeAt((x * across) / down, y));
      return inShort(places.flatMap((place) => (place ? [tileOver(place, level)] : [])));
    });
    return [...new Set(tiles)].sort();
  }

  /** Which place of the globe lies at a point of a picture, as the map is cut. The points are in widths from the middle. */
  function placesIn(view: View, plate?: string): (right: number, up: number) => Direction | undefined {
    const { date } = view;
    const picture = pictureOf(world, view);
    const { width, perspective } = picture;
    const [aside, high, toward] = seenAt(picture, middleOf(world, map.of, date));
    // Each axis of the picture points to a place of the globe. The map has it where it lies when its plate has turned by 0.
    const [right, up, toEye] = picture.eye.map((way): Direction => {
      const place = sideFrom(groundAxes(world, map.of, date), [picture.eye[0], picture.eye[1], way]);
      const [x, y, z] = wayTo(carried(world, map.of, place, plate, date, 'back'));
      return [toNumber(x), toNumber(y), toNumber(z)];
    }) as [Direction, Direction, Direction];
    return (toRight, upward) => {
      // A line goes from the eye through that point of the picture. The first place that it meets on the globe is seen.
      const [x, y, z] = [toRight - aside, upward - high, -toward].map((far) => (far * width) / radius) as [
        number,
        number,
        number,
      ];
      const [a, b] = [-perspective * toRight, -perspective * upward];
      const long = Math.hypot(a, b, 1);
      const closest = (x * a + y * b + z) / long;
      const before = Math.sqrt(1 - (x * x + y * y + z * z - closest * closest)) - closest;
      const isBehindEye = (before / long) * perspective * radius > width;
      if (Number.isNaN(before) || isBehindEye) return undefined;
      const [toX, toY, toZ] = [x + (before * a) / long, y + (before * b) / long, z + before / long];
      const far = (axis: 0 | 1 | 2) => toX * right[axis] + toY * up[axis] + toZ * toEye[axis];
      return [far(0), far(1), far(2)];
    };
  }
});

/** The tile of a level that a place lies in. This goes the other way round than `directionIn`. */
function tileOver(place: Direction, level: number): Tile {
  const toward = (point: Direction) => point[0] * place[0] + point[1] * place[1] + point[2] * place[2];
  const ahead = (face: Tile) => toward(directionIn(face, 0.5, 0.5));
  const face = tilesAt(0).reduce((best, other) => (ahead(other) > ahead(best) ? other : best));
  // The middle of each edge lies an eighth of the way round from the middle of the face.
  const count = (edge: Direction) => {
    const angle = Math.atan2(Math.SQRT2 * toward(edge) - ahead(face), ahead(face));
    return Math.floor((angle / (Math.PI / 2) + 0.5) * 2 ** level);
  };
  return { ...face, level, x: count(directionIn(face, 1, 0.5)), y: count(directionIn(face, 0.5, 1)) };
}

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
