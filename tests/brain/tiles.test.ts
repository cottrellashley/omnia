import { expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { type Direction, directionIn, FACES, levelFor, type Tile } from '../../contract/tiles.ts';
import {
  type Among,
  areFew,
  beginsAt,
  isTileSeen,
  type Sight,
  tilesDownTo,
  tilesIn,
  tilesUpTo,
} from '../../engine/brain/tiles.ts';
import { type Axes, eachInto, lookingFrom, turnedLeft, UPRIGHT } from '../../engine/brain/vectors.ts';
import { inFull } from '../../engine/brain/widths.ts';
import { insideOf, type Sight as SightOfOracle, tilesSeen } from '../oracles/tiles.ts';
import { type Chances, chances } from './views.ts';

/** The latitude at which three faces of the cube round a globe meet, at longitude 45. */
const CORNER = (Math.atan(Math.SQRT1_2) * 180) / Math.PI;

/** A globe in a picture, once as the brain is told of it and once as the oracle is. */
interface Sights {
  readonly mine: Sight;
  readonly exact: SightOfOracle;
  /** The level that is as sharp as the picture. */
  readonly level: number;
}

/** Any side that a globe may be seen from, with the picture turned by any angle. */
function randomEye(lot: Chances): Axes {
  const side: Pair = [
    lot.isSo(4) ? lot.oneOf([-180, -90, -45, 0, 45, 90]) : lot.between(-180, 180),
    lot.isSo(4) ? lot.oneOf([-90, -45, 0, CORNER, 45, 90]) : (Math.asin(lot.between(-1, 1)) * 180) / Math.PI,
  ];
  return turnedLeft(lookingFrom(side), lot.isSo(3) ? 0 : lot.between(-180, 180));
}

/**
 * Any globe in any picture: from any side, larger or smaller than the picture, in its middle or beside it. A third of the
 * pictures are flat, and a third are flattening over the globe. In the others the eye stands anywhere outside the globe, as
 * close to its ground as a thousandth of its radius.
 */
function randomSights(lot: Chances): Sights {
  const eye = randomEye(lot);
  const sort = lot.oneOf(['flat', 'flattening', 'deep'] as const);
  const radius = 10 ** lot.between(-1.7, sort === 'flat' ? 4 : 1);
  const halves = lot.oneOf<Pair>([
    [8 / 9, 1 / 2],
    [1 / 2, 1 / 2],
    [1 / 2, 1.1],
    [1.2, 1 / 2],
  ]);
  const beside = [0, 1].map(() => (lot.isSo() ? 0 : lot.between(-0.6, 0.6))) as [number, number];
  const perspective = { flat: 0, flattening: inFull() * 10 ** lot.between(-12, 0), deep: inFull() }[sort];
  const far = radius * (1 + 10 ** lot.between(-3, 2));
  const at = sort === 'deep' ? fromEye(1 / perspective, far, lot) : ([...beside, -radius] as const);
  const [aside, up, toward] = at;
  /** How wide the picture is at the ground under the eye. */
  const wide = sort === 'flat' ? 1 : perspective * (Math.hypot(aside, up, 1 / perspective - toward) - radius);
  const level = Math.min(levelFor(radius, wide / 720), lot.whole(0, 24));
  return sightsOf(eye, radius, halves, at, level, perspective);
}

/** A globe whose middle lies so far to the right, up and toward the eye. Its picture is flat, or in some perspective. */
function sightsOf(
  eye: Axes,
  radius: number,
  halves: Pair,
  [aside, up, toward]: Direction,
  level: number,
  perspective = 0,
): Sights {
  const stands = [-aside / radius, -up / radius, (1 / perspective - toward) / radius] as const;
  return {
    mine: { axes: eachInto(eye, UPRIGHT), at: [aside, up, toward], radius, halves, perspective },
    exact: {
      eye,
      edges: {
        left: (-halves[0] - aside) / radius,
        right: (halves[0] - aside) / radius,
        bottom: (-halves[1] - up) / radius,
        top: (halves[1] - up) / radius,
      },
      ...(perspective > 0 && { from: { stands, edgesAt: -toward / radius } }),
    },
    level,
  };
}

/** A place so far from an eye that stands so many widths before the picture: straight before it, or beside the line of sight. */
function fromEye(stands: number, far: number, lot: Chances): Direction {
  const [off, round] = [lot.isSo() ? 0 : lot.between(0, 1.6), lot.between(0, 2 * Math.PI)];
  const aside = far * Math.sin(off);
  return [aside * Math.cos(round), aside * Math.sin(round), stands - far * Math.cos(off)];
}

test('the tiles that a picture shows are those of the oracle, on its own level and on coarser ones', {
  timeout: 60_000,
}, () => {
  const lot = chances(91n);
  let [tiles, touched] = [0, 0];
  for (let at = 0; at < 1500; at += 1) {
    const { mine, exact, level } = randomSights(lot);
    for (const one of new Set([level, lot.whole(0, level + 1)])) {
      const count = expectThoseOfOracle(mine, exact, one, 1e-9);
      tiles += count.tiles;
      touched += count.touched;
    }
  }
  expect(tiles).toBeGreaterThan(30_000);
  expect(touched).toBeLessThan(tiles / 100);
});

/** Compares the tiles of a level. What the brain leaves out reaches less far into the picture than a hair, in radii. */
function expectThoseOfOracle(mine: Sight, exact: SightOfOracle, level: number, hair: number) {
  const [found, all] = [tilesIn(mine, level), tilesSeen(exact, level)];
  const [names, others] = [found, all].map((tiles) => new Set(tiles.map(inShort))) as [
    Set<string>,
    Set<string>,
  ];
  const words = `${JSON.stringify(mine)} at level ${level}`;
  expect(
    [...names].filter((name) => !others.has(name)),
    words,
  ).toEqual([]);
  expect(names.size).toBe(found.length);
  const left = all.filter((tile) => !names.has(inShort(tile)));
  // The oracle lists what the picture only touches as well. Nothing of such a tile can be seen.
  for (const tile of left) expect(deepest(exact, tile), `${inShort(tile)} of ${words}`).toBeLessThan(hair);
  return { tiles: all.length, touched: left.length };
}

/** Pictures of a laptop, of a phone that is held upright, and of a screen that is far wider than it is high. */
const WINDOWS: readonly Pair[] = [
  [1280, 720],
  [390, 844],
  [2560, 1080],
];

function halvesIn([across, down]: Pair): Pair {
  const short = 2 * Math.min(across, down);
  return [across / short, down / short];
}

test.for(WINDOWS)('close to the ground as well, in a picture of %i x %i', { timeout: 60_000 }, (window) => {
  const lot = chances(93n);
  const count = { tiles: 0, touched: 0 };
  for (let at = 0; at < 1000; at += 1) {
    const radius = 10 ** lot.between(3, 9);
    // The middle of the picture may lie anywhere on the globe but near its edge, where the tiles are too many to list.
    const [aside, up] = [0, 1].map(() => (lot.isSo() ? 0 : lot.between(-0.6, 0.6) * radius)) as [
      number,
      number,
    ];
    const sharp = levelFor(radius, 1 / Math.min(...window));
    const level = sharp - lot.whole(0, 4);
    const { mine, exact } = sightsOf(randomEye(lot), radius, halvesIn(window), [aside, up, -radius], level);
    // That is a hundredth of a pixel, or less.
    const { tiles, touched } = expectThoseOfOracle(mine, exact, level, 1e-5 / radius);
    count.tiles += tiles;
    count.touched += touched;
  }
  expect(count.tiles).toBeGreaterThan(5000);
  expect(count.touched).toBeLessThan(count.tiles / 100);
});

/** Any place close to the ground, with a level of which the picture shows a few tiles. */
function anySights(lot: Chances): Sights & { readonly radius: number } {
  const radius = 10 ** lot.between(1, 6);
  const leans = [0, 1].map(() => (lot.isSo() ? 0 : lot.between(-0.6, 0.6) * radius)) as [number, number];
  const deep = Math.sqrt(radius * radius - leans[0] ** 2 - leans[1] ** 2);
  const level = levelFor(radius, 1 / 720) - lot.whole(0, 3);
  const halves = halvesIn(lot.oneOf(WINDOWS));
  return { ...sightsOf(randomEye(lot), radius, halves, [...leans, -deep], level), radius };
}

/** The tiles round one of a level, on its own face. */
function besideOf({ face, level, x, y }: Tile): Tile[] {
  const near = [-1, 0, 1].flatMap((right) =>
    [-1, 0, 1].map((up) => ({ face, level, x: x + right, y: y + up })),
  );
  return near.filter((tile) => Math.min(tile.x, tile.y) >= 0 && Math.max(tile.x, tile.y) < 2 ** level);
}

test('one tile by itself is seen where the oracle says so', { timeout: 60_000 }, () => {
  const lot = chances(95n);
  const count = { seen: 0, beside: 0 };
  for (let at = 0; at < 600; at += 1) {
    const { mine, exact, level } = lot.isSo(4) ? randomSights(lot) : anySights(lot);
    const seen = new Set(tilesSeen(exact, level).map(inShort));
    const all = new Map(
      tilesSeen(exact, level)
        .flatMap(besideOf)
        .map((tile) => [inShort(tile), tile]),
    );
    for (const [name, tile] of all) {
      const words = `${name} of ${JSON.stringify(mine)}`;
      count[seen.has(name) ? 'seen' : 'beside'] += 1;
      if (isTileSeen(mine, tile)) expect(seen.has(name), words).toBe(true);
      else if (seen.has(name)) expect(deepest(exact, tile), words).toBeLessThan(1e-9);
    }
  }
  expect(count.seen).toBeGreaterThan(5_000);
  expect(count.beside).toBeGreaterThan(5_000);
});

test('a tile begins as far out as the edge of the picture that would only just show it', {
  timeout: 60_000,
}, () => {
  const lot = chances(96n);
  let beside = 0;
  for (let at = 0; at < 150; at += 1) {
    const { mine, level, radius } = anySights(lot);
    for (const tile of tilesIn({ ...mine, halves: [2 * mine.halves[0], 2 * mine.halves[1]] }, level)) {
      const out = beginsAt(mine, tile);
      const shows = (times: number) => {
        const halves = [mine.halves[0] * times, mine.halves[1] * times] as const;
        return tilesIn({ ...mine, halves }, level).some((one) => inShort(one) === inShort(tile));
      };
      // A tile bends a little. By so much it may begin sooner or later than a flat one.
      const bends = (2 * radius * (Math.PI / 2 / 2 ** level) ** 2) / Math.min(...mine.halves) + 1e-9;
      const words = `${inShort(tile)} of ${JSON.stringify(mine)}, ${out} out`;
      expect(shows(out + bends), words).toBe(true);
      if (out <= bends) continue;
      expect(shows(out - bends), words).toBe(false);
      beside += 1;
    }
  }
  expect(beside).toBeGreaterThan(1_000);
});

test('so does a tile that is far larger than the picture', { timeout: 60_000 }, () => {
  const lot = chances(97n);
  const count = { on: 0, beside: 0 };
  for (let at = 0; at < 20_000; at += 1) {
    const { mine, radius } = anySights(lot);
    // What is near the picture bends a little as well, and more so on a small globe.
    const bends = 60 / radius;
    if (bends > 0.3) continue;
    // Such a tile bends by more than a tenth of the way to the edge of the picture. It may be a whole side of the globe.
    const level = lot.whole(0, Math.floor(Math.log2(radius) / 2));
    const seenIn = (times: number) => {
      const halves = [mine.halves[0] * times, mine.halves[1] * times] as const;
      return new Map(tilesIn({ ...mine, halves }, level).map((tile) => [inShort(tile), tile]));
    };
    for (const [name, tile] of seenIn(2)) {
      const out = beginsAt(mine, tile);
      const words = `${name} of ${JSON.stringify(mine)}, ${out} out`;
      expect(seenIn(out + bends).has(name), words).toBe(true);
      if (out > bends) expect(seenIn(out - bends).has(name), words).toBe(false);
      count[out > bends ? 'beside' : 'on'] += 1;
    }
  }
  expect(count.on).toBeGreaterThan(10_000);
  expect(count.beside).toBeGreaterThan(100);
});

test.for(WINDOWS)(
  'on the way in from 2 km to 30 m no part of a picture of %i x %i is without its tile',
  (window) => {
    const lot = chances(94n);
    const halves = halvesIn(window);
    for (let zoom = 0; zoom < 30; zoom += 1) {
      const eye = randomEye(lot);
      // One power of ten a second, at 60 pictures a second.
      for (let width = 2000; width > 30; width *= 10 ** (-1 / 60)) {
        const radius = 6.371e6 / width;
        const level = levelFor(radius, 1 / Math.min(...window));
        const { mine } = sightsOf(eye, radius, halves, [0, 0, -radius], level);
        const listed = new Set(tilesIn(mine, level).map(inShort));
        const bare = pointsOf(mine).filter((point) => !listed.has(inShort(tileUnder(point, level))));
        expect(bare, `${width} m across at level ${level}, seen as ${JSON.stringify(eye)}`).toEqual([]);
      }
    }
  },
);

/** Points spread evenly over a picture whose middle is that of a globe, as places of the globe under them. */
function pointsOf({ axes, radius, halves }: Sight): Direction[] {
  const shares = Array.from({ length: 9 }, (_, at) => (at - 4) / 4.01);
  return shares.flatMap((aside) => {
    return shares.map((up): Direction => {
      const [x, y] = [(aside * halves[0]) / radius, (up * halves[1]) / radius];
      const near = Math.sqrt(1 - x * x - y * y);
      const along = (axis: 0 | 1 | 2) => axes[axis][0] * x + axes[axis][1] * y + axes[axis][2] * near;
      return [along(0), along(1), along(2)];
    });
  });
}

/** The tile of a level that a place lies in, or right beside. A face is cut into equal angles, each way from its middle. */
function tileUnder(place: Direction, level: number): Tile {
  const along = (way: Direction) => place[0] * way[0] + place[1] * way[1] + place[2] * way[2];
  const face = FACES.reduce((best, { middle }, at) => {
    return along(middle) > along(FACES[best]?.middle ?? middle) ? at : best;
  }, 0);
  const { middle, right, up } = FACES[face] as (typeof FACES)[number];
  const count = (way: Direction) => {
    const share = Math.atan2(along(way), along(middle)) / (Math.PI / 2) + 0.5;
    // What lies right between two faces may come out a hair beyond the one that is taken.
    return Math.min(2 ** level - 1, Math.max(0, Math.floor(share * 2 ** level)));
  };
  return { face, level, x: count(right), y: count(up) };
}

test('the tiles come from the middle of the picture outward, so what matters most is asked for first', () => {
  const lot = chances(92n);
  for (let at = 0; at < 300; at += 1) {
    const { mine, exact, level } = randomSights(lot);
    const far = tilesIn(mine, level).map((tile) => farFromMiddle(exact, directionIn(tile, 0.5, 0.5)));
    for (const [at, next] of far.slice(1).entries()) {
      expect(next).toBeGreaterThan((far[at] ?? 0) * (1 - 1e-9) - 1e-9);
    }
  }
});

test('whether a picture shows more tiles than it may is known without a list of them', () => {
  const lot = chances(95n);
  const count = { few: 0, many: 0 };
  for (let at = 0; at < 1500; at += 1) {
    const { mine, level } = randomSights(lot);
    const all = tilesIn(mine, level);
    // Often the very number that there are, or one less.
    const most = lot.isSo() ? Math.max(0, all.length - lot.whole(0, 2)) : lot.whole(0, 200);
    const among: Among = { shareOf: () => 'all', most };
    const words = `${JSON.stringify(mine)} at level ${level}, and ${most} at most`;
    expect(areFew(mine, level, among), words).toBe(all.length <= most);
    expect(tilesUpTo(mine, level, among), words).toEqual(all.length <= most ? all : undefined);
    count[all.length <= most ? 'few' : 'many'] += 1;
  }
  expect(Math.min(count.few, count.many)).toBeGreaterThan(300);
});

test('one search finds the tiles of every level, without those that nobody wants and all that lie in them', () => {
  const lot = chances(96n);
  const over = ({ face, level, x, y }: Tile): Tile => ({ face, level: level - 1, x: x >> 1, y: y >> 1 });
  let [found, leftOut] = [0, 0];
  for (let at = 0; at < 400; at += 1) {
    const { mine, level } = randomSights(lot);
    const salt = lot.whole(0, 1000);
    // Any fixed choice of about nine tiles in ten.
    const isWanted = ({ face, level, x, y }: Tile) => (face + 3 * level + 7 * x + 13 * y + salt) % 10 > 0;
    const isIn = (tile: Tile): boolean => isWanted(tile) && (tile.level === 0 || isIn(over(tile)));
    const levels = tilesDownTo(mine, level, { shareOf: () => 'all', most: 0 }, isWanted);
    expect(levels).toHaveLength(level + 1);
    for (const [at, tiles] of levels.entries()) {
      const all = tilesIn(mine, at);
      expect(tiles, `${JSON.stringify(mine)} at level ${at}`).toEqual(all.filter(isIn));
      found += tiles.length;
      leftOut += all.length - tiles.length;
    }
  }
  expect(Math.min(found, leftOut)).toBeGreaterThan(1000);
});

function inShort({ face, level, x, y }: Tile): string {
  return `${face} ${level} ${x} ${y}`;
}

/** How far from the middle of the picture a point of a globe is drawn, in radii. What is not before the eye is the furthest. */
function farFromMiddle({ eye, edges, from }: SightOfOracle, point: Direction): number {
  const { left, right, bottom, top } = edges;
  const [aside = 0, up = 0, toward = 0] = eye.map((way) => {
    return way[0] * point[0] + way[1] * point[1] + way[2] * point[2];
  });
  const less = from ? (from.stands[2] - toward) / (from.stands[2] - from.edgesAt) : 1;
  return less > 0 ? Math.hypot(aside - (left + right) / 2, up - (bottom + top) / 2) / less : 1e50;
}

/** How far inside a picture the point of a tile lies that lies furthest inside, in radii. Less than 0 is outside. */
function deepest(sight: SightOfOracle, tile: Tile): number {
  const within = (across: number, up: number) => insideOf(sight, directionIn(tile, across, up));
  // It is looked for on a net of points, and then on a finer one round the best of them, and so on.
  let [across, up, wide] = [0.5, 0.5, 0.5];
  let best = Number.NEGATIVE_INFINITY;
  for (; wide > 1e-9; wide /= 3) {
    const [middle, height] = [across, up];
    for (let step = 0; step < 17 * 17; step += 1) {
      const inTile = (from: number, at: number) => Math.min(1, Math.max(0, from + (wide * (at - 8)) / 8));
      const [x, y] = [inTile(middle, step % 17), inTile(height, Math.floor(step / 17))];
      const far = within(x, y);
      if (far > best) [best, across, up] = [far, x, y];
    }
  }
  return best;
}
