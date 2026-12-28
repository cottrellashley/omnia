import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { pixelAt, TILE_PIXELS } from '../../contract/tiles.ts';
import type { OnFace } from '../../engine/plan/near.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { chances } from '../brain/views.ts';
import { ONE, type Precise, precise, toNumber } from '../oracles/precise.ts';
import { type Asked, firstFor, type OnTile, readBack, type Told, written } from './near/asked.ts';
import { type Close, closeTo, isUnder, LIES, type Place, placeOf, STANDS } from './near/close.ts';

/** The pixels along the short side of the picture. */
const SHORT = 1440;

const lot = chances(21n);
/** Four pixels of a grid: any four, or such as lie round an outline. */
const four = () => {
  const [low, high] = lot.isSo() ? [0, 256] : [120, 136];
  return [0, 1, 2, 3].map(() => lot.whole(low, high));
};

/** A level whose pixels are stretched over no more than a million of the picture. */
function anyLevel(radius: number): number {
  const level = lot.whole(0, 25);
  return pixelAt(radius, level) * SHORT <= 1e6 ? level : anyLevel(radius);
}

/** Pixels anywhere in a wide picture or in a high one, with the middle of it anywhere, by an edge and by a corner. */
function pixelsUnder(count: number): Asked[] {
  const asked: Asked[] = [];
  while (asked.length < count) {
    const radius = 10 ** lot.between(Math.log10(10.2), 11);
    const close = closeTo(lot, radius, lot.oneOf(STANDS), lot.oneOf(LIES));
    const level = anyLevel(radius);
    for (let n = 0; n < 4; n += 1) {
      const pixel = [lot.between(-1.2, 1.2), lot.between(-1.1, 1.1)].map(Math.fround) as unknown as OnFace;
      if (!isUnder(pixel, close.globe)) continue;
      asked.push({ close, pixel, level, levels: lot.whole(0, level + 1), four: four() });
    }
  }
  return asked;
}

/** Pixels that lie on the very line where two faces meet, and on the point where three do. */
function pixelsBetweenFaces(count: number): Asked[] {
  const asked: Asked[] = [];
  while (asked.length < count) {
    const radius = 10 ** lot.between(Math.log10(10.2), 8);
    const close = closeTo(lot, radius, lot.oneOf(STANDS), 'by a corner');
    const level = Math.max(8, anyLevel(radius));
    const far = precise({ over: BigInt(lot.whole(0, 1000)), under: BigInt(Math.ceil(2000 * radius)) });
    for (const corner of [0n, far]) {
      for (const isUp of [false, true]) {
        // The corner that is next to the middle of the picture, and a place on each of the two edges that end there.
        const ends = cornerBy(close);
        const along: Place = isUp ? [ends[0], inward(ends[1], corner)] : [inward(ends[0], corner), ends[1]];
        const pixel = close.seen(close.face, along).map(Math.fround) as unknown as OnFace;
        asked.push({ close, pixel, level, levels: 0, four: four() });
      }
    }
  }
  return asked;
}

const inward = (end: Precise, by: Precise): Precise => (end === 0n ? by : end - by);

/** The corner of its face that the middle of the picture lies by. */
function cornerBy(close: Close): Place {
  const corners: Place[] = [0n, ONE].flatMap((right) => [0n, ONE].map((up): Place => [right, up]));
  const far = (corner: Place) => Math.hypot(...close.seen(close.face, corner));
  return corners.reduce((least, corner) => (far(corner) < far(least) ? corner : least));
}

let browser: PinnedBrowser;
let shown: OpenPage;
let asked: readonly Asked[];
let between: readonly Asked[];
let told: readonly Told[];
beforeAll(async () => {
  between = pixelsBetweenFaces(800);
  asked = [...between, ...pixelsUnder(3000)];
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/plan/near/index.html', { width: 16, height: 16 });
  await shown.page.waitForFunction(() => 'places' in globalThis);
  const answers = await shown.page.evaluate((words) => globalThis.places(words), [...written(asked)]);
  told = readBack(new Uint32Array(answers).buffer);
});
afterAll(() => browser?.close());

/** The whole pixels from the lower left of the face. */
function pixelsFrom({ tile, pixel }: OnTile, { x, y }: { readonly x: number; readonly y: number }): OnFace {
  return [(x + tile[0]) * TILE_PIXELS + pixel[0], (y + tile[1]) * TILE_PIXELS + pixel[1]];
}

test('the shader gives each pixel its place on the tiles, also between two faces and three', () => {
  expect(shown.faults).toEqual([]);
  expect(told.length).toBe(asked.length);
  let most = 0;
  const faces = new Set<number>();
  for (const [at, one] of asked.entries()) {
    const { face, place, share } = told[at] as Told;
    const { close, level, pixel } = one;
    const pixels = pixelsFrom(place, firstFor(one, face));
    for (const way of [0, 1] as const) {
      // It never leaves the tiles of the face.
      expect(pixels[way], `point ${at}`).toBeGreaterThanOrEqual(0);
      expect(pixels[way], `point ${at}`).toBeLessThan(TILE_PIXELS * 2 ** level);
      expect(place.pixel[way], `point ${at}`).toBeGreaterThanOrEqual(0);
      expect(place.pixel[way], `point ${at}`).toBeLessThan(TILE_PIXELS);
    }
    const found = placeOf(level, pixels, place.share);
    most = Math.max(most, close.miss(pixel, face, found) * SHORT);
    if (face !== close.face) faces.add(at);
    // The coarse looks are read by the share alone, which is as exact as one number can be.
    for (const way of [0, 1] as const) {
      expect(Math.abs(share[way] - toNumber(found[way])), `point ${at}`).toBeLessThan(5e-7);
    }
  }
  expect(most, 'the furthest off, in pixels of the picture').toBeLessThan(0.1);
  // Some of them lie on another face than the middle of the picture does.
  expect(faces.size).toBeGreaterThan(300);
});

test('it finds the same place on the tile that lies any number of levels over it', () => {
  for (const [at, one] of asked.entries()) {
    const { face, place, over } = told[at] as Told;
    const pixels = pixelsFrom(place, firstFor(one, face));
    const above = pixelsFrom(over, { x: 0, y: 0 });
    for (const way of [0, 1] as const) {
      const by = 2 ** one.levels;
      expect(above[way], `point ${at}, ${one.levels} levels over it`).toBe(Math.floor(pixels[way] / by));
      const share = (pixels[way] % by) / by + place.share[way] / by;
      expect(over.share[way], `point ${at}, ${one.levels} levels over it`).toBeCloseTo(share, 6);
    }
  }
});

test('it names the four pixels of a grid round a place, and what they say there', () => {
  for (const [at, { four: given }] of asked.entries()) {
    const { place, four, steps } = told[at] as Told;
    // The middles of the four, and the place between them, in pixels from the upper left of the tile.
    const [right, down] = [place.pixel[0] + place.share[0], 256 - place.pixel[1] - place.share[1]];
    expect(four.first[0] + 0.5 + four.share[0], `point ${at}`).toBeCloseTo(right, 5);
    expect(four.first[1] + 0.5 + four.share[1], `point ${at}`).toBeCloseTo(down, 5);
    for (const share of four.share) {
      expect(share).toBeGreaterThanOrEqual(0);
      expect(share).toBeLessThanOrEqual(1);
    }
    // They are given from the lower left on, against the clock.
    const [lowerLeft, lowerRight, upperRight, upperLeft] = given as [number, number, number, number];
    const [x, y] = four.share;
    const top = upperLeft * (1 - x) + upperRight * x - 127.5;
    const bottom = lowerLeft * (1 - x) + lowerRight * x - 127.5;
    const exact = [
      top * (1 - y) + bottom * y,
      (upperRight - upperLeft) * (1 - y) + (lowerRight - lowerLeft) * y,
      top - bottom,
    ];
    // Close to an outline all of them are small numbers. So what is told there is that much more exact.
    const largest = Math.max(...given.map((number) => Math.abs(number - 127.5)));
    for (const [which, number] of exact.entries()) {
      expect(Math.abs((steps[which] as number) - number), `point ${at}`).toBeLessThan(4e-7 * largest);
    }
  }
});
