import { expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { directionIn, pixelAt, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import { TILT } from '../../contract/tilt.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { halvesOf } from '../../engine/brain/shares.ts';
import { tilesIn } from '../../engine/brain/tiles.ts';
import type { Sight } from '../../engine/plan/eye.ts';
import { fillsPicture, isNear, middleOn, type OnFace, onTiles } from '../../engine/plan/near.ts';
import type { AxesSeen, Spot } from '../../engine/plan/plan.ts';
import { blockOf, finelyMapped, knownIn } from '../brain/known.ts';
import { type Chances, chances, lotsOf, WINDOW } from '../brain/views.ts';
import { toNumber } from '../oracles/precise.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { type Close, closeTo, isUnder, LIES, type Place, STANDS, toPrecise, wayTo } from './near/close.ts';
import { byTheMiddle, byTheNearWay, type Miss } from './near/in-32-bits.ts';

/** How far pictures reach to the right and up from their middle: a laptop, a wide screen, and a phone held upright. */
const WINDOWS: readonly Pair[] = [
  [8 / 9, 1 / 2],
  [7 / 6, 1 / 2],
  [1 / 2, 13 / 12],
];

/** Pixels in the corners, on the edges and right beside the middle, as shares of that. */
const PIXELS: readonly Pair[] = [
  [1, 1],
  [-1, 1],
  [0.6, -1],
  [1, -0.3],
  [0.001, -0.002],
];

/** The pixels along the short side of a large screen. */
const SHORT = 1440;

/** From this radius on, a globe right in front of the eye is near in any window up to 21:9, however the eye leans. */
const SURELY_NEAR = 10.2;

/** The radius of a globe, in widths, as an eye comes ever closer to it. */
const RADII = [SURELY_NEAR, 230, 1e4, 1e6, 1e8, 1e11];

/** How a chip rounds: as well as it can, and as loosely as the rules of WGSL allow. */
const lot = chances(3n);
const ROUNDS: readonly Miss[] = [() => 0, () => lot.between(-1, 1)];

type PlaceUnder = (pixel: OnFace, close: Close, miss: Miss) => readonly [face: number, place: Place];

/**
 * How far places lie from the pixels that they are found for, in pixels of the picture. It is the most over so many globes
 * for each way that an eye may stand to the ground, over any place, an edge and a corner of a face.
 */
function furthest(globes: number, radius: number, placeUnder: PlaceUnder): number {
  const lot = chances(7n);
  let most = 0;
  for (const stand of STANDS) {
    for (const lies of LIES) {
      for (let n = 0; n < globes; n += 1) {
        const close = closeTo(lot, radius, stand, lies);
        for (const [aside, over] of WINDOWS) {
          for (const [right, up] of PIXELS) {
            const pixel: OnFace = [Math.fround(right * aside), Math.fround(up * over)];
            if (!isUnder(pixel, close.globe)) continue;
            for (const miss of ROUNDS) {
              most = Math.max(most, close.miss(pixel, ...placeUnder(pixel, close, miss)) * SHORT);
            }
          }
        }
      }
    }
  }
  return most;
}

test('the exact way to a place on a face is the direction that the contract gives it', () => {
  const lot = chances(1n);
  for (let n = 0; n < 60; n += 1) {
    const [face, right, up] = [n % 6, lot.share(), lot.share()];
    const way = wayTo(face, [toPrecise(right), toPrecise(up)]).map(toNumber);
    const direction = directionIn({ face, level: 0, x: 0, y: 0 }, right, up);
    for (const [axis, part] of direction.entries()) expect(way[axis]).toBeCloseTo(part, 14);
  }
});

test.for(RADII)('at a radius of %d widths each pixel gets its place on tiles of any level', (radius) => {
  const lot = chances(5n);
  // Beyond that, a pixel of a tile is stretched over more than a million of the picture.
  const coarsest = Array.from({ length: 25 }, (_, level) => level).find((level) => {
    return pixelAt(radius, level) * SHORT <= 1e6;
  }) as number;
  const off = furthest(6, radius, (pixel, { axes, globe }, miss) => {
    return byTheNearWay(axes, globe, lot.whole(coarsest, 25), pixel, miss);
  });
  expect(off, 'in pixels of the picture').toBeLessThan(0.1);
});

test('by the way from the middle of the globe the places are right until 160 widths, and lost close in', () => {
  const placeUnder: PlaceUnder = (pixel, { axes, globe }, miss) => byTheMiddle(axes, globe, pixel, miss);
  expect(furthest(10, SURELY_NEAR, placeUnder)).toBeLessThan(0.01);
  expect(furthest(10, 160, placeUnder)).toBeLessThan(0.1);
  expect(furthest(2, 1e4, placeUnder)).toBeGreaterThan(1);
});

const sightOf = (reach: Pair, perspective = 0): Sight => ({
  reach,
  pixels: [1, 1],
  perspective,
  drawn: 0,
  inked: 0,
});

/** A ball that an eye sees somewhere about the middle of its picture, and often with the middle on its ground. */
function ballSeen(lot: Chances, radius: number): Pick<Close['globe'], 'at' | 'radius'> {
  const [lean, round] = [(lot.share() * Math.PI) / 2, lot.share() * 2 * Math.PI];
  const [aside, away] = [radius * Math.sin(lean), -radius * Math.cos(lean)];
  const beside = () => (lot.isSo() ? 0 : lot.between(-1, 1) * lot.oneOf([1, radius]));
  return {
    at: [aside * Math.cos(round) + beside(), aside * Math.sin(round) + beside(), away + beside()],
    radius,
  };
}

/** The point of a ball that a place in the picture shows, or nothing where it shows none. */
function pointAt({ at, radius }: Pick<Close['globe'], 'at' | 'radius'>, [x, y]: Pair, perspective: number) {
  const way: Spot = [x * perspective, y * perspective, -1];
  const start: Spot = [x - at[0], y - at[1], -at[2]];
  const dot = (a: Spot, b: Spot) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const [a, b, c] = [dot(way, way), dot(start, way), dot(start, start) - radius * radius];
  const inside = b * b - a * c;
  if (inside < 0) return undefined;
  const deep = (-b - Math.sqrt(inside)) / a;
  // What lies beside the eye or behind it is not drawn.
  if (1 + perspective * deep <= 0) return undefined;
  return [x + deep * way[0], y + deep * way[1], -deep] as const;
}

test('of a globe that is near, no picture shows ground further off than half a radius', () => {
  const lot = chances(11n);
  const counted = { near: 0, 'not near': 0 };
  for (let n = 0; n < 6000; n += 1) {
    const globe = ballSeen(lot, 10 ** lot.between(0, 3));
    const reach = lot.oneOf(WINDOWS);
    const perspective = lot.isSo() ? 0 : lot.between(0, 0.83);
    if (!isNear(globe, sightOf(reach, perspective))) {
      counted['not near'] += 1;
      continue;
    }
    counted.near += 1;
    for (let one = 0; one < 20; one += 1) {
      const place: Pair = [reach[0] * lot.between(-1, 1), reach[1] * lot.between(-1, 1)];
      const point = pointAt(globe, place, perspective);
      if (!point) continue;
      expect(Math.hypot(...point), `ball ${n}`).toBeLessThanOrEqual(globe.radius * (0.5 + 1e-9));
    }
  }
  for (const [is, count] of Object.entries(counted)) expect(count, is).toBeGreaterThan(1000);
});

test('with the middle of the picture on the ground, a globe is near from a radius of 10.2 widths on', () => {
  for (let lean = 0; lean <= 90; lean += 1) {
    const [aside, away] = [Math.sin((lean * Math.PI) / 180), -Math.cos((lean * Math.PI) / 180)];
    for (const reach of WINDOWS) {
      for (const radius of [SURELY_NEAR, 100, 1e6, 1e11]) {
        const globe = { at: [0, radius * aside, radius * away] as const, radius };
        expect(isNear(globe, sightOf(reach)), `leaning by ${lean}, radius ${radius}`).toBe(true);
      }
    }
  }
  // An eye that looks along the ground sees the furthest. For one that looks straight down, less is enough.
  const wide = sightOf([7 / 6, 1 / 2]);
  expect(isNear({ at: [0, 10, 0], radius: 10 }, wide)).toBe(false);
  expect(isNear({ at: [0, 0, -2.7], radius: 2.7 }, wide)).toBe(true);
  expect(isNear({ at: [0, 0, -2.6], radius: 2.6 }, wide)).toBe(false);
});

/** The middles of some pixels of a picture, those in its corners among them. */
function pixelsOf([aside, over]: Pair, short: number): Pair[] {
  const lines = [-1, -0.5, 0, 0.5, 1];
  const inside = (half: number, share: number) => Math.fround(share * (half - 0.5 / short));
  return lines.flatMap((x) => lines.map((y): Pair => [inside(aside, x), inside(over, y)]));
}

const nameOf = ({ face, level, x, y }: Tile) => `${face}/${level}/${x}/${y}`;

test.for(WORLDS)(
  'in views of the world "%s" the tiles under the pixels are those that its plans look for',
  (name) => {
    const world = finelyMapped(tinyWorld(name), 2000);
    const [known, lots, halves] = [knownIn(blockOf(world)), lotsOf(world, 11n), halvesOf(WINDOW)];
    const counted = {
      'under an eye that leans in full': 0,
      'under one on its way there': 0,
      'beside the middle': 0,
    };
    for (let n = 0; n < 400; n += 1) {
      const { globes, eye } = planOf(known, lots.viewOfGround(), WINDOW);
      const { perspective = 0, tilt = 0 } = eye ?? {};
      // The pixels are found here as a flat picture has them. Close to the ground it is flat.
      if (perspective > 0) continue;
      for (const { at, radius, layers } of globes) {
        if (!isNear({ at, radius }, sightOf(halves))) continue;
        // An eye that leans has the middle of the globe straight below that of the picture, by as much as it leans.
        const beside = Math.hypot(at[0], at[1] - at[2] * Math.tan((tilt * Math.PI) / 180));
        const leans = tilt < TILT ? 'under one on its way there' : 'under an eye that leans in full';
        counted[beside > 1e-9 * radius ? 'beside the middle' : leans] += 1;
        for (const { axes, level } of layers) {
          // Those of them that hold nothing of the layer are not in the plan.
          const names = new Set(tilesIn({ axes, at, radius, halves, perspective }, level).map(nameOf));
          for (const pixel of pixelsOf(halves, WINDOW.down)) {
            if (!isUnder(pixel, { at, radius })) continue;
            const [face, place] = byTheNearWay(axes, { at, radius }, level, pixel, () => 0);
            const [x, y] = place.map((share) => {
              return Math.min(2 ** level - 1, Math.floor(toNumber(share) * 2 ** level));
            }) as [number, number];
            expect(names, `view ${n}, pixel ${pixel}`).toContain(nameOf({ face, level, x, y }));
          }
        }
      }
    }
    // While a picture is still on its way to what a click chose, what is under the eye does not lie in the middle.
    for (const [lies, count] of Object.entries(counted)) expect(count, lies).toBeGreaterThan(5);
  },
);

const UPRIGHT: AxesSeen = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

test('counted in pixels from the first tile, the middle of the picture stays where it is', () => {
  const lot = chances(9n);
  for (let n = 0; n < 200; n += 1) {
    const { axes, globe, face } = closeTo(lot, 10 ** lot.between(1, 9), STANDS[0], LIES[0]);
    const level = lot.whole(0, 25);
    const [x, y] = [lot.whole(0, 2 ** level), lot.whole(0, 2 ** level)];
    const middle = middleOn(axes, globe);
    const [whole, counted] = [
      onTiles(middle, { face, level, x: 0, y: 0 }),
      onTiles(middle, { face, level, x, y }),
    ];
    expect(counted.share).toEqual(whole.share);
    for (const way of [0, 1] as const) {
      expect(Number.isInteger(counted.pixel[way])).toBe(true);
      expect(counted.share[way]).toBeGreaterThanOrEqual(0);
      expect(counted.share[way]).toBeLessThan(1);
      expect(counted.pixel[way] + (way === 0 ? x : y) * TILE_PIXELS).toBe(whole.pixel[way]);
    }
  }
});

test('the middle of a face lies in the middle of its tiles, and no face has the number 6', () => {
  const middle = middleOn(UPRIGHT, { at: [0, 0, -1000], radius: 1000 });
  expect(middle).toEqual({ way: [-0, -0, 1], further: [0, -1, 1] });
  const tile = { level: 1, x: 1, y: 0 };
  expect(onTiles(middle, { face: 4, ...tile })).toEqual({ pixel: [0, 256], share: [0, 0] });
  expect(() => onTiles(middle, { face: 6, ...tile })).toThrow(/six faces/);
});

test('a ball fills a picture where every pixel sees it, in a flat view and in perspective', () => {
  const lot = chances(11n);
  const filled = { yes: 0, no: 0 };
  for (let n = 0; n < 4000; n += 1) {
    const reach = WINDOWS[n % WINDOWS.length] as Pair;
    const perspective = n % 2 === 0 ? 0 : lot.between(0.05, 1);
    const radius = 10 ** lot.between(-0.5, 2);
    // The middle of the picture lies about on its ground, somewhere over what the eye sees of it.
    const aside = [lot.between(-1, 1) * radius, lot.between(-1, 1) * radius] as const;
    const at: Spot = [...aside, -Math.sqrt(Math.max(0, radius ** 2 - aside[0] ** 2 - aside[1] ** 2))];
    /** Whether the way that a pixel looks comes to the ball, counted in steps from the eye or from far in front. */
    const sees = (right: number, up: number): boolean => {
      const eye: Spot = perspective > 0 ? [0, 0, 1 / perspective] : [right, up, 1e3];
      const way: Spot = [right - eye[0], up - eye[1], -eye[2]];
      const length = Math.hypot(...way);
      const toMiddle = [0, 1, 2].map((axis) => (at[axis] as number) - (eye[axis] as number));
      const ahead = [0, 1, 2].reduce((sum, axis) => {
        return sum + ((toMiddle[axis] as number) * (way[axis] as number)) / length;
      }, 0);
      return ahead > 0 && Math.hypot(...toMiddle) ** 2 - ahead ** 2 < radius ** 2;
    };
    if (perspective > 0 && Math.hypot(aside[0], aside[1], at[2] - 1 / perspective) < 1.001 * radius) continue;
    const steps = Array.from({ length: 13 }, (_, step) => step / 6 - 1);
    const all = steps.every((x) => steps.every((y) => sees(x * reach[0], y * reach[1])));
    filled[all ? 'yes' : 'no'] += 1;
    const sight = { reach, perspective } as Sight;
    expect(fillsPicture({ at, radius }, sight), `${at} with a radius of ${radius}`).toBe(all);
  }
  expect(Math.min(filled.yes, filled.no)).toBeGreaterThan(500);
});
