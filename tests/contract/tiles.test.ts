import { expect, test } from 'vitest';
import {
  type Direction,
  directionIn,
  finestPixel,
  levelFor,
  pixelAt,
  type Tile,
} from '../../contract/tiles.ts';
import { randomWholes } from '../random.ts';

const FACES = [0, 1, 2, 3, 4, 5];

/** Every tile of a level. */
function tilesAt(level: number): Tile[] {
  const steps = Array.from({ length: 2 ** level }, (_, at) => at);
  return FACES.flatMap((face) => steps.flatMap((y) => steps.map((x) => ({ face, level, x, y }))));
}

test('the middles of the faces lie along the axes, and north is up round the middle of the globe', () => {
  const middles = FACES.map((face) => directionIn({ face, level: 0, x: 0, y: 0 }, 0.5, 0.5));
  expect(middles).toEqual([
    [1, 0, 0],
    [0, 1, 0],
    [-1, 0, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ]);
  for (const face of [0, 1, 2, 3]) {
    const [bottom, top] = [0, 1].map((up) => directionIn({ face, level: 0, x: 0, y: 0 }, 0.5, up)[2]);
    expect(bottom).toBeCloseTo(-Math.SQRT1_2, 15);
    expect(top).toBeCloseTo(Math.SQRT1_2, 15);
  }
});

test('each face is seen from outside, with right to the right', () => {
  for (const face of FACES) {
    const at = (across: number, up: number) => directionIn({ face, level: 0, x: 0, y: 0 }, across, up);
    const [middle, right, top] = [at(0.5, 0.5), minus(at(1, 0.5), at(0, 0.5)), minus(at(0.5, 1), at(0.5, 0))];
    expect(dot(cross(right, top), middle)).toBeGreaterThan(1.9);
  }
});

test('tiles meet with no gap, on a face and from one face to the next', () => {
  for (const level of [0, 1, 2, 3, 4]) {
    const corners = new Set(
      tilesAt(level).flatMap((tile) => {
        return [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ].map(([across = 0, up = 0]) => directionIn(tile, across, up).join());
      }),
    );
    // A closed net of squares has two more corners than it has squares. One corner that did not match would add one.
    expect(corners.size).toBe(tilesAt(level).length + 2);
  }
});

test('equal steps along a face are equal angles', () => {
  const level = 4;
  const steps = Array.from({ length: 2 ** level }, (_, x) => {
    const tile = { face: 2, level, x, y: 2 ** level / 2 };
    return Math.acos(dot(directionIn(tile, 0, 0), directionIn(tile, 1, 0)));
  });
  for (const step of steps) expect(step).toBeCloseTo(Math.PI / 2 / 2 ** level, 12);
});

function minus(a: Direction, b: Direction): Direction {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dot(a: Direction, b: Direction): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Direction, b: Direction): Direction {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

test('the level for a pixel is the coarsest whose own pixels are no larger', () => {
  const random = randomWholes(41n);
  for (let round = 0; round < 1000; round += 1) {
    const radius = random(1, 10_000) * 10 ** random(0, 6);
    const pixel = radius / 2 ** random(0, 40) / random(1, 9);
    const level = levelFor(radius, pixel);
    // Two levels are apart by a factor of two, and the finest that there is has to serve for whatever is finer.
    expect(pixelAt(radius, level) <= pixel || pixelAt(radius, level) === finestPixel(radius)).toBe(true);
    if (level > 0) expect(pixelAt(radius, level - 1)).toBeGreaterThan(pixel);
    expect(levelFor(radius, pixelAt(radius, level))).toBe(level);
  }
  // At level 0 a face is a quarter of the way round, shared out over 256 pixels.
  expect(pixelAt(1024 / Math.PI, 0)).toBe(2);
  expect(pixelAt(1024 / Math.PI, 3)).toBe(0.25);
});
