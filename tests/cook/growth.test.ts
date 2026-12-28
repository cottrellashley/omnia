import { describe, expect, test } from 'vitest';
import { acrossGrid, distanceOf, GUTTER } from '../../contract/grids.ts';
import type { Outline } from '../../contract/shapes.ts';
import { type Direction, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import { makeDrawer, seenFrom } from '../../cook/globe/grid.ts';
import {
  MOST_STRAY,
  type OnTheWay,
  ringsOnTheWay,
  stepsBetween,
  stepsGone,
  WHOLE_WAY,
} from '../../cook/globe/growth.ts';
import { squareOf } from '../../cook/globe/square.ts';
import { angleTo, cornersOf, isInside, onTheirWay } from '../oracles/distances.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { middleOfPixel, type Random, randomOutline, randomPlace, spotUnder } from './shapes.ts';

/** From one key of a layer to the next, with the outlines of both. */
interface Growth {
  readonly from: readonly Outline[];
  readonly to: readonly Outline[];
}

const draw = makeDrawer(acrossGrid(TILE_PIXELS));

function gridOf(layer: OnTheWay, { face, ...place }: Tile): Uint8Array {
  const drawn = draw(squareOf(place, TILE_PIXELS), seenFrom(face, ringsOnTheWay(layer)));
  if (typeof drawn !== 'string') return drawn;
  return new Uint8Array(acrossGrid(TILE_PIXELS) ** 2).fill(drawn === 'whole' ? 255 : 0);
}

/** The angle of a pixel at a level. */
const pixelAt = (level: number) => Math.PI / 2 / TILE_PIXELS / 2 ** level;

/** Blends two neighbouring keys at a random share, and looks at pixels round the true outline of that moment. */
function holdToTruth(random: Random, { from, to }: Growth, level: number, steps: number): void {
  const [step, share] = [random(0, steps), random(1, 1000) / 1000];
  const [before, after] = [stepsGone(step, steps), stepsGone(step + 1, steps)];
  const gone = (before + share * (after - before)) / WHOLE_WAY;
  const truth = from.map((outline, at) => onTheirWay(cornersOf(outline), cornersOf(to[at] as Outline), gone));
  const ring = truth[random(0, truth.length)] as Direction[];
  const edge = random(0, ring.length);
  const [start, end] = [ring.at(edge - 1), ring[edge]] as [Direction, Direction];
  const [onLine] = onTheirWay([start], [end], random(0, 1001) / 1000) as [Direction];
  const { tile, across, up } = spotUnder(onLine, level);
  const grids = [before, after].map((gone) => gridOf({ from, to, gone }, tile)) as [Uint8Array, Uint8Array];
  for (let look = 0; look < 12; look += 1) {
    const near = (place: number) => Math.floor(place * TILE_PIXELS) + GUTTER + random(-3, 4);
    const [column, row] = [near(across), near(1 - up)].map((at) => {
      return Math.max(0, Math.min(acrossGrid(TILE_PIXELS) - 1, at));
    }) as [number, number];
    const [one, other] = grids.map((grid) =>
      distanceOf(grid[row * acrossGrid(TILE_PIXELS) + column] as number),
    );
    const blend = (1 - share) * (one as number) + share * (other as number);
    const place = middleOfPixel(tile, TILE_PIXELS, column, row);
    const stray = Math.min(...truth.map((ring) => angleTo(ring, place))) / pixelAt(level);
    // The numbers of both keys may be 1/16 of a pixel off.
    if (stray < MOST_STRAY + 1 / 16) continue;
    const where = `${JSON.stringify(tile)} at ${column}, ${row}, ${share} after step ${step} of ${steps}`;
    expect(blend > 0, `${where}, ${stray} pixels from the line`).toBe(
      truth.some((ring) => isInside(ring, place)),
    );
  }
}

/** Every stretch between two keys of every layer that grows. */
function growthsIn(name: (typeof WORLDS)[number]): Growth[] {
  return tinyWorld(name).parts.flatMap((part) => {
    if (part.kind !== 'map on a globe') return [];
    return part.layers.flatMap(({ change, keys }) => {
      if (change !== 'grows') return [];
      const outlines = keys.map(({ shapes }) => shapes.map(({ outline }) => outline));
      return outlines.slice(1).map((to, at) => ({ from: outlines[at] as readonly Outline[], to }));
    });
  });
}

describe.each(WORLDS)('world %s', (name) => {
  test('between two keys that the cook adds, the blend shows the true outline to half a pixel', () => {
    const random = randomWholes(11n);
    for (const growth of growthsIn(name)) {
      for (const level of [0, 1, 2]) {
        const steps = stepsBetween(growth.from, growth.to, pixelAt(level));
        for (let at = 0; at < 12; at += 1) holdToTruth(random, growth, level, steps);
      }
    }
  });

  test('a coarser level needs fewer keys', () => {
    for (const { from, to } of growthsIn(name)) {
      const steps = [-2, 0, 1, 2].map((level) => {
        return stepsBetween(from, to, pixelAt(level));
      });
      expect(steps).toEqual(steps.toSorted((a, b) => a - b));
      expect(steps.at(-1)).toBeGreaterThan(2 * (steps[0] as number));
    }
  });
});

test('random outlines on their way to others are true between their keys', () => {
  const random = randomWholes(12n);
  for (let at = 0; at < 12; at += 1) {
    const [middle, corners] = [randomPlace(random), random(3, 7)];
    const [from, to] = [random(1, 12), random(1, 12)].map((furthest) => {
      return [randomOutline(random, middle, furthest, corners)];
    }) as [Outline[], Outline[]];
    const steps = stepsBetween(from, to, pixelAt(0));
    for (let look = 0; look < 6; look += 1) holdToTruth(random, { from, to }, 0, steps);
  }
});

test('what grows from a point, and what does not change at all, have their keys too', () => {
  const pole: Outline = Array.from({ length: 4 }, () => [0, 90]);
  const cap: Outline = [0, 90, 180, -90].map((longitude) => [longitude, 70]);
  expect(stepsBetween([cap], [cap], pixelAt(0))).toBe(1);
  expect(stepsBetween([], [], pixelAt(0))).toBe(1);
  const random = randomWholes(13n);
  const steps = stepsBetween([pole], [cap], pixelAt(0));
  for (let at = 0; at < 20; at += 1) holdToTruth(random, { from: [pole], to: [cap] }, 0, steps);
});
