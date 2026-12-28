import { expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import type { Direction } from '../../contract/tiles.ts';
import { tilesPassed } from '../../cook/cover/passed.ts';
import { edgesOf, ringOf } from '../../cook/globe/ring.ts';
import { wordOf } from '../../cook/map/entries.ts';
import { angleTo, cornersOf, onTheirWay } from '../oracles/distances.ts';
import { randomWholes } from '../random.ts';
import { type Random, randomOutline, randomPlace, spotUnder } from './shapes.ts';

test('the tiles that an outline passes are those that a walk along it finds, each with a place on every edge there', () => {
  const random = randomWholes(103n);
  for (let round = 0; round < 40; round += 1) {
    const [level, corners] = [random(0, 6), random(3, 8)];
    const outline = randomOutline(random, randomPlace(random), random(1, 80), corners);
    const ends = cornersOf(outline);
    const edges = ends.map((end, at) => {
      return { start: ends.at(at - 1) as Direction, end, walked: new Set<string>() };
    });
    const starts = edges.map(({ start }) => start);
    // Many times as many steps as there are tiles along the longest way.
    const steps = 400 * 2 ** level;
    for (let step = 0; step <= steps; step += 1) {
      const places = onTheirWay(starts, ends, step / steps);
      for (const [at, { walked }] of edges.entries())
        walked.add(wordOf(spotUnder(places[at] as Direction, level).tile));
    }
    const passed = tilesPassed(edgesOf(ringOf(outline)), level);
    for (const { start, end, walked } of edges) {
      for (const tile of walked) {
        const isMarked = passed.get(tile)?.some((place) => angleTo([start, end], place) < 1e-7);
        expect(isMarked, `${tile} of ${JSON.stringify(outline)}`).toBe(true);
      }
    }
    // A corner of a tile can be cut off by less than one small step, but hardly ever.
    const walked = new Set(edges.flatMap(({ walked }) => [...walked]));
    expect(passed.size - walked.size).toBeLessThanOrEqual(1);
    for (const [tile, places] of passed) {
      for (const place of places) {
        expect(wordOf(spotUnder(place, level).tile)).toBe(tile);
        expect(angleTo(ends, place)).toBeLessThan(1e-7);
      }
    }
  }
});

/** Where the lines of a face run together or its sides meet: the middles of all six faces, two sides and a corner. */
const HARD_PLACES: readonly Pair[] = [
  [0, 0],
  [90, 0],
  [180, 0],
  [-90, 0],
  [0, 90],
  [0, -90],
  [45, 0],
  [0, 45],
  [45, 35.264],
];

/** Seven corners round a place. Round a pole they are counted by their longitudes, because no way from there is north. */
function outlineRound(random: Random, middle: Pair, furthest: number): Outline {
  const [, latitude] = middle;
  if (Math.abs(latitude) < 90) return randomOutline(random, middle, furthest, 7);
  return [-170, -130, -70, -20, 40, 80, 150].map((longitude) => {
    return [longitude, Math.sign(latitude) * (90 - (furthest * random(200, 1000)) / 1000)];
  });
}

test.each(HARD_PLACES)(
  'round %f, %f an edge is cut only where it goes from one tile into the next',
  (...middle) => {
    const random = randomWholes(109n);
    for (const [level, far] of [
      [10, 0.3],
      [12, 0.02],
      [12, 1e-5],
    ] as const) {
      const outline = outlineRound(random, middle, far);
      const passed = tilesPassed(edgesOf(ringOf(outline)), level);
      const pieces = [...passed.values()].flat().length;
      // It comes into each tile once for each edge, but for some that run along a side of it.
      expect(pieces, `level ${level}, ${far} degrees`).toBeLessThan(3 * (passed.size + outline.length));
      for (const [tile, places] of passed) {
        const [face, , x, y] = tile.split(' ').map(Number);
        for (const place of places) {
          const spot = spotUnder(place, level);
          // Right on a side, the last bit of a sum says which of the two tiles it is.
          const isOnSide = Math.min(spot.across, spot.up, 1 - spot.across, 1 - spot.up) < 1e-6;
          if (!isOnSide) expect(spot.tile).toMatchObject({ face, x, y });
        }
      }
    }
  },
);
