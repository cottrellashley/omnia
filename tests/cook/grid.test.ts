import { describe, expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import { acrossGrid, distanceOf, GUTTER, LOOK_PIXELS } from '../../contract/grids.ts';
import type { Pair } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import { TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import { type Drawn, makeDrawer, seenFrom } from '../../cook/globe/grid.ts';
import { ringOf } from '../../cook/globe/ring.ts';
import { squareOf } from '../../cook/globe/square.ts';
import { angleTo, cornersOf, isInside } from '../oracles/distances.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { middleOfPixel, type Random, randomOutline, randomPlace, spotUnder } from './shapes.ts';

const drawTile = makeDrawer(acrossGrid(TILE_PIXELS));
const drawLook = makeDrawer(acrossGrid(LOOK_PIXELS));

function drawn(outlines: readonly Outline[], { face, ...place }: Tile, pixels: number): Drawn {
  const draw = pixels === TILE_PIXELS ? drawTile : drawLook;
  return draw(squareOf(place, pixels), seenFrom(face, outlines.map(ringOf)));
}

/** The number of a pixel. Its column runs from the left and its row from the top, both of them over the gutter too. */
function numberAt(grid: Drawn, pixels: number, column: number, row: number): number {
  if (typeof grid === 'string') return grid === 'whole' ? 255 : 0;
  return grid[row * acrossGrid(pixels) + column] as number;
}

/** What the oracle says of the middle of a pixel: its distance from the outlines in pixels, more than 0 inside. */
function trueDistance(outlines: readonly Outline[], tile: Tile, pixels: number, column: number, row: number) {
  const place = middleOfPixel(tile, pixels, column, row);
  const corners = outlines.map(cornersOf);
  const pixel = Math.PI / 2 / pixels / 2 ** tile.level;
  const distance = Math.min(...corners.map((ring) => angleTo(ring, place))) / pixel;
  return corners.some((ring) => isInside(ring, place)) ? distance : -distance;
}

/** Holds random pixels of a tile against the oracle: the side exactly, and the distance to half a step. */
function compare(random: Random, outlines: readonly Outline[], tile: Tile, pixels: number, count: number) {
  const grid = drawn(outlines, tile, pixels);
  for (let at = 0; at < count; at += 1) {
    const [column, row] = [random(0, acrossGrid(pixels)), random(0, acrossGrid(pixels))];
    const told = distanceOf(numberAt(grid, pixels, column, row));
    const truth = trueDistance(outlines, tile, pixels, column, row);
    const where = `${JSON.stringify(tile)} at ${column}, ${row}: ${told}, and in truth ${truth}`;
    // On the line itself no number can tell the side, and there the oracle cannot either.
    if (Math.abs(truth) > 1e-6) expect(told > 0, where).toBe(truth > 0);
    const furthest = distanceOf(255);
    const held = Math.max(-furthest, Math.min(furthest, truth));
    expect(Math.abs(told - held), where).toBeLessThanOrEqual(1 / 16 + 1e-6);
  }
}

describe.each(WORLDS)('world %s', (name) => {
  test('the grids of every key agree with the oracle, at every level', () => {
    const random = randomWholes(8n);
    for (const part of tinyWorld(name).parts) {
      if (part.kind !== 'map on a globe') continue;
      for (const { keys } of part.layers) {
        for (const { shapes } of keys) {
          const outlines = shapes.map(({ outline }) => outline);
          const corners = outlines.flat();
          if (corners.length === 0) continue;
          for (const level of [0, 1, 2, 3]) {
            const corner = corners[random(0, corners.length)] as Pair;
            compare(random, outlines, spotUnder(directionOf(corner), level).tile, TILE_PIXELS, 40);
          }
          compare(random, outlines, { face: random(0, 6), level: 0, x: 0, y: 0 }, LOOK_PIXELS, 40);
        }
      }
    }
  });
});

test('the grids of random outlines agree with the oracle, near them and far from them', () => {
  const random = randomWholes(23n);
  for (let at = 0; at < 150; at += 1) {
    const middle = randomPlace(random);
    const outlines = Array.from({ length: random(1, 4) }, () => {
      return randomOutline(random, middle, random(1, 80), random(3, 12));
    });
    const corner = (outlines[0] as Outline)[0] as Pair;
    const place = at % 3 === 0 ? randomPlace(random) : corner;
    compare(
      random,
      outlines,
      spotUnder(directionOf(place), random(0, 7)).tile,
      at % 5 === 0 ? LOOK_PIXELS : TILE_PIXELS,
      12,
    );
  }
});

test('an outline that crosses itself is filled wherever it goes round', () => {
  const random = randomWholes(5n);
  for (let at = 0; at < 60; at += 1) {
    // Corners in no order at all make a line that crosses itself many times.
    const middle = randomPlace(random);
    const outline = Array.from({ length: 5 }, () => {
      return (randomOutline(random, middle, 35, 3) as Outline)[random(0, 3)] as Pair;
    });
    compare(random, [outline], spotUnder(directionOf(middle), random(0, 3)).tile, TILE_PIXELS, 12);
  }
});

test('corners at round places, where the rows of the faces meet, leave no tile on the wrong side', () => {
  const random = randomWholes(6n);
  const crossing: Outline = [
    [-90, 0],
    [-60, 0],
    [-60, 40],
    [-120, 30],
  ];
  const cap: Outline = [
    [0, 45],
    [90, 45],
    [180, 45],
    [-90, 45],
  ];
  const eighth: Outline = [
    [0, 0],
    [90, 0],
    [0, 90],
  ];
  for (const outline of [crossing, cap, eighth]) {
    for (const face of [0, 1, 2, 3, 4, 5]) {
      compare(random, [outline], { face, level: 0, x: 0, y: 0 }, TILE_PIXELS, 40);
      compare(random, [outline], { face, level: 1, x: random(0, 2), y: random(0, 2) }, TILE_PIXELS, 20);
    }
  }
});

test('two tiles that meet say the same of the ground that both of them hold', () => {
  const outline: Outline = [
    [-30, -20],
    [30, -25],
    [25, 30],
    [-20, 25],
  ];
  const [left, right] = [0, 1].map((x) => drawn([outline], { face: 0, level: 1, x, y: 0 }, TILE_PIXELS)) as [
    Drawn,
    Drawn,
  ];
  for (let row = 0; row < acrossGrid(TILE_PIXELS); row += 1) {
    for (let column = 0; column < 2 * GUTTER; column += 1) {
      const there = numberAt(left, TILE_PIXELS, TILE_PIXELS + column, row);
      expect(numberAt(right, TILE_PIXELS, column, row)).toBe(there);
    }
  }
});
