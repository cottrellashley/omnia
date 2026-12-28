import { expect, test } from 'vitest';
import type { Direction } from '../../contract/tiles.ts';
import { tilesPassed } from '../../cook/cover/passed.ts';
import { ringOf } from '../../cook/globe/ring.ts';
import { wordOf } from '../../cook/map/entries.ts';
import { angleTo, cornersOf, onTheirWay } from '../oracles/distances.ts';
import { randomWholes } from '../random.ts';
import { randomOutline, randomPlace, spotUnder } from './shapes.ts';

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
    const passed = tilesPassed([ringOf(outline)], level);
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
