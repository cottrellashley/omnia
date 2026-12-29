import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import {
  BYTES_A_MAP,
  CELLS_ACROSS,
  CELLS_DOWN,
  climateBetween,
  onGrid,
} from '../../contract/climate-page.ts';
import type { ClimateMap } from '../../contract/climates.ts';
import { directionOf } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { chances } from '../brain/views.ts';

/*
 * The climate that a shader reads, held against the one that the brain reads out of the same maps. The colour of a land
 * from afar goes by the first and the ground close by by the second, so the two have to say the same (D-0251).
 */

let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/kit/climate/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'climate' in globalThis);
}, 60_000);
afterAll(() => browser?.close());

/** A made-up map: warm round the equator and cold at the poles, with a dry side and a wet one, on every date another. */
function madeUp(nth: number): ClimateMap {
  const rows = (of: (longitude: number, latitude: number) => number) => {
    return Array.from({ length: CELLS_DOWN }, (_, row) => {
      const latitude = 90 - (row + 0.5) * 5;
      return Array.from({ length: CELLS_ACROSS }, (_, column) => of(-180 + (column + 0.5) * 5, latitude));
    });
  };
  const wave = (longitude: number, times: number) =>
    Math.sin(((longitude + 40 * nth) * times * Math.PI) / 180);
  const warmest = (longitude: number, latitude: number) =>
    34 - 0.4 * Math.abs(latitude) + 6 * wave(longitude, 2);
  return {
    warmest: rows(warmest),
    coldest: rows((longitude, latitude) => warmest(longitude, latitude) - 0.5 * Math.abs(latitude) - nth),
    rain: rows(
      (longitude, latitude) => 2400 * Math.cos((latitude * Math.PI) / 180) * (1 + 0.9 * wave(longitude, 1)),
    ),
  };
}

test('a shader reads the climate that the brain reads, at any place and between any two dates', async () => {
  const held = onGrid({ maps: [0, 1, 2].map(madeUp) });
  expect(held.cells.length).toBe(3 * BYTES_A_MAP);
  const lots = chances(251n);
  const anywhere = (): Pair => [360 * lots.share() - 180, 180 * lots.share() - 90];
  // Close to both poles, the middle of the first cell, and both sides of the line where one day becomes the next.
  const edges: Pair[] = [
    [0, 89.9],
    [77, -89.9],
    [-177.5, 87.5],
    [-180, 3],
    [180, 3],
    [179.99, -41],
    [-179.99, -41],
  ];
  const places = [...edges, ...Array.from({ length: 1000 }, anywhere)];
  const asked = places.map((place, nth) => {
    return { place, before: nth % 3, after: (nth + (nth % 2)) % 3, gone: lots.share() };
  });
  const questions = asked.map(({ place, ...maps }) => ({ at: directionOf(place), ...maps }));
  const answers = await shown.page.evaluate(
    ({ cells, questions }) => globalThis.climate.ask(cells, questions),
    { cells: [...held.cells], questions },
  );
  expect(shown.faults).toEqual([]);
  for (const [nth, { place, ...maps }] of asked.entries()) {
    const { coldest, warmest, rain } = climateBetween(held, maps, place);
    const [cold = NaN, warm = NaN, wet = NaN] = answers[nth] ?? [];
    const where = `at ${place}, ${JSON.stringify(maps)}`;
    // A chip counts the shares between two cells in steps of a 256th.
    expect(Math.abs(cold - coldest), where).toBeLessThan(0.1);
    expect(Math.abs(warm - warmest), where).toBeLessThan(0.1);
    expect(Math.abs(wet - rain), where).toBeLessThan(12);
  }
});
