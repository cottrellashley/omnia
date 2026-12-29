import { expect, test } from 'vitest';
import type { Ground } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';
import { blockOf } from '../../cook/block.ts';
import { bordersOf } from '../../cook/ground/borders.ts';
import { breadthOf, cornersOf, lengthOf as lengthOfLine, stripAlong } from '../../cook/ground/lines.ts';
import { type DrawnKey, drawKey } from '../../cook/map/drawing.ts';
import { keysOf } from '../../cook/map/keys.ts';
import { mapsToCut } from '../../cook/map/sheets.ts';
import { drawnInSteps } from '../../cook/map/spread.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { withLargerTown } from './cooked.ts';

/* How the lines of a piece of ground are made, where its shapes end, and how the work on them is cut up. */

const SQUARE: Offset[] = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];
const moved = (shape: readonly Offset[], by: Offset): Offset[] => {
  return shape.map(([east, north]) => [east + by[0], north + by[1]]);
};

test('a line is as long as the ways between its corners', () => {
  expect(lengthOfLine([])).toBe(0);
  expect(lengthOfLine([[3, 4]])).toBe(0);
  expect(lengthOfLine(SQUARE)).toBe(30);
});

test('a square is as broad as its side, and a long strip as two of its widths', () => {
  expect(breadthOf(SQUARE)).toBe(10);
  expect(breadthOf(SQUARE.toReversed())).toBe(10);
  const strip = SQUARE.map(([east, north]): Offset => [east * 1_000, north]);
  expect(breadthOf(strip)).toBeCloseTo(20, 1);
  // What has no inside is as broad as nothing.
  for (const none of [
    [],
    SQUARE.slice(0, 1),
    SQUARE.slice(0, 2),
    [SQUARE[0], SQUARE[0], SQUARE[0]] as Offset[],
  ]) {
    expect(Math.abs(breadthOf(none))).toBe(0);
  }
});

test('a shape by itself ends at each of its edges', () => {
  const borders = bordersOf([SQUARE, moved(SQUARE, [30, 0])]);
  expect(borders).toHaveLength(8);
  expect(borders[0]).toEqual([
    [0, 10],
    [0, 0],
  ]);
});

test('where two shapes overlap, neither ends inside the other', () => {
  const borders = bordersOf([SQUARE, moved(SQUARE, [5, 5])]);
  expect(lengthOf(borders)).toBeCloseTo(60, 9);
  for (const [from, to] of borders) {
    const [east, north] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    expect(east > 5 && east < 10 && north > 5 && north < 10, `${east}, ${north}`).toBe(false);
  }
});

test('a line that two shapes share is no end of either', () => {
  expect(lengthOf(bordersOf([SQUARE, moved(SQUARE, [10, 0])]))).toBeCloseTo(60, 9);
  expect(lengthOf(bordersOf([SQUARE, moved(SQUARE, [10, 4])]))).toBeCloseTo(68, 9);
  // The same shape twice ends where it does once, however often that is told.
  const twice = new Set(bordersOf([SQUARE, SQUARE]).map((border) => JSON.stringify(border)));
  expect(twice.size).toBe(4);
  expect(bordersOf([])).toEqual([]);
});

test('the ends of random shapes are just where one side is covered and the other is not', () => {
  const random = randomWholes(157n);
  for (let round = 0; round < 40; round += 1) {
    const shapes = Array.from({ length: 12 }, () => {
      const line = Array.from({ length: 3 }, (): Offset => [random(0, 1000) / 10, random(0, 1000) / 10]);
      return random(0, 2) === 0 ? line : stripAlong(line, random(10, 80) / 10, 0.05);
    });
    const borders = bordersOf(shapes);
    // Along a way through them all, what is covered changes at each border and nowhere else.
    const north = random(0, 1000) / 10 + 0.0123;
    const meetings = borders.flatMap(([from, to]) => {
      if (from[1] > north === to[1] > north) return [];
      return [from[0] + ((north - from[1]) / (to[1] - from[1])) * (to[0] - from[0])];
    });
    meetings.sort((a, b) => a - b);
    const stops = [-50, ...meetings, 150];
    for (const [at, stop] of stops.entries()) {
      const next = stops[at + 1];
      if (next === undefined || next - stop < 1e-3) continue;
      const middle: Offset = [(stop + next) / 2, north];
      expect(
        shapes.some((shape) => isRound(shape, middle)),
        `round ${round} at ${middle}`,
      ).toBe(at % 2 === 1);
    }
  }
});

test('a way covers each place that is near enough to its line, and no other', () => {
  const random = randomWholes(163n);
  for (let round = 0; round < 300; round += 1) {
    const line = Array.from(
      { length: random(2, 6) },
      (): Offset => [random(0, 400) / 10, random(0, 400) / 10],
    );
    const apart = cornersOf(line, { bends: 'sharply', isClosed: false, most: 0.01 });
    if (apart.length < 2) continue;
    const half = random(5, 80) / 10;
    const strip = stripAlong(apart, half, 0.01);
    for (let place = 0; place < 40; place += 1) {
      const at: Offset = [random(-100, 500) / 10 + 0.013, random(-100, 500) / 10 + 0.017];
      const far = Math.min(...apart.slice(1).map((to, from) => farFrom(at, apart[from] as Offset, to)));
      if (Math.abs(far - half) > 0.011)
        expect(isRound(strip, at), `${JSON.stringify(line)} at ${at}`).toBe(far < half);
    }
  }
});

test.each(WORLDS)(
  'the pages of world %s are the same, however the work on its ground is cut up',
  async (name) => {
    const world = withLargerTown(tinyWorld(name), 64);
    const { of } = world.parts.find((part) => part.kind === 'ground') as Ground;
    const cut = mapsToCut(blockOf(world)).find(({ map }) => map.of === of);
    if (!cut) throw new Error('The town has no map.');
    for (const { layer, carrier } of cut.sheets) {
      for (const { shows } of keysOf(layer, carrier, cut.lasts, [])) {
        for (const level of [0, cut.finest - 3, cut.finest]) {
          const key = { of, part: 'ground', layer: layer.name, shows, level };
          const drawnBy = (most: number) => {
            return drawnInSteps(key, async (piece) => (await drawKey(piece)).drawn, most);
          };
          const [inOne, ...inMore] = [await drawnBy(1e9), await drawnBy(60), await drawnBy(1)];
          for (const drawn of inMore) expect(wordsOf(drawn, level)).toEqual(wordsOf(inOne, level));
          // Where no line is much shorter than a pixel, it is what one step makes of them all.
          if (level === cut.finest)
            expect(wordsOf(inOne, level)).toEqual(wordsOf((await drawKey(key)).drawn, level));
        }
      }
    }
  },
);

/** What a key shows on the tiles of its level, in words and in one order. */
function wordsOf({ tiles, whole }: DrawnKey, level: number): string[] {
  const covered = whole.reduce((sum, tile) => sum + 4 ** (level - tile.level), 0);
  return [...tiles.map(({ tile, page }) => `${JSON.stringify(tile)} ${page}`).sort(), `${covered} are whole`];
}

function lengthOf(borders: readonly (readonly [Offset, Offset])[]): number {
  return borders.reduce((sum, [from, to]) => sum + Math.hypot(to[0] - from[0], to[1] - from[1]), 0);
}

/** Whether an outline goes round a place, by all the angles under which its edges are seen from there. */
function isRound(outline: readonly Offset[], [east, north]: Offset): boolean {
  const angles = outline.map((to, at) => {
    const from = outline.at(at - 1) as Offset;
    const turn = Math.atan2(to[1] - north, to[0] - east) - Math.atan2(from[1] - north, from[0] - east);
    return turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI));
  });
  return Math.round(angles.reduce((sum, angle) => sum + angle, 0) / (2 * Math.PI)) !== 0;
}

function farFrom(place: Offset, from: Offset, to: Offset): number {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const share = ((place[0] - from[0]) * x + (place[1] - from[1]) * y) / (x * x + y * y);
  const near = Math.min(1, Math.max(0, share));
  return Math.hypot(place[0] - from[0] - near * x, place[1] - from[1] - near * y);
}
