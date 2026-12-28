import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import {
  ACROSS,
  BRICKS,
  colourInBrick,
  colourInSheet,
  colourOf,
  PICTURE,
  SHEETS,
  SIDE,
  SLOTS,
} from './pools/slots.ts';

/** A row for the numbers and the rows of the pictures, with the bricks and the sheets below them. */
const TOP = 1 + PICTURE.height;
const WINDOW = { width: SLOTS * PICTURE.width, height: TOP + BRICKS + SHEETS };

let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/gpu/pools/index.html', WINDOW);
  await shown.page.waitForFunction(() => 'pools' in globalThis);
});
afterAll(() => browser?.close());

test('each slot holds what was written to it, and nothing of another', async () => {
  expect(shown.faults).toEqual([]);
  const { data } = PNG.sync.read(await shown.page.screenshot());
  for (let slot = 0; slot < SLOTS; slot += 1) {
    for (let across = 0; across < PICTURE.width; across += 1) {
      for (let down = 0; down < TOP; down += 1) {
        const at = 4 * (down * WINDOW.width + slot * PICTURE.width + across);
        const pixel = down === 0 ? 'numbers' : (down - 1) * PICTURE.width + across;
        expect([...data.subarray(at, at + 3)], `slot ${slot}, pixel ${pixel}`).toEqual(colourOf(slot, pixel));
      }
    }
  }
});

test('each brick of a pile holds what was written to it, along all three of its sides', async () => {
  const { data } = PNG.sync.read(await shown.page.screenshot());
  for (let brick = 0; brick < BRICKS; brick += 1) {
    for (let pixel = 0; pixel < SIDE ** 3; pixel += 1) {
      const at = 4 * ((TOP + brick) * WINDOW.width + pixel);
      expect([...data.subarray(at, at + 3)], `brick ${brick}, pixel ${pixel}`).toEqual(
        colourInBrick(brick, pixel),
      );
    }
  }
});

test('a pool with more slots than a texture has layers holds each of them apart', async () => {
  const { data } = PNG.sync.read(await shown.page.screenshot());
  for (let sheet = 0; sheet < SHEETS; sheet += 1) {
    for (let pixel = 0; pixel < PICTURE.width * PICTURE.height; pixel += 1) {
      const at = 4 * ((TOP + BRICKS + sheet) * WINDOW.width + pixel);
      expect([...data.subarray(at, at + 3)], `sheet ${sheet}, pixel ${pixel}`).toEqual(
        colourInSheet(sheet, pixel),
      );
    }
  }
});

test('the engine keeps count of what it holds on the chip', async () => {
  // A slot of numbers takes 256 bytes however little it holds, because a chip reads from such steps only.
  expect(await shown.page.evaluate(() => globalThis.pools.held)).toEqual({
    'on its way to the chip': 2 ** 23,
    numbers: SLOTS * 256,
    pictures: SLOTS * PICTURE.width * PICTURE.height * 4,
    bricks: BRICKS * SIDE ** 3 * 4,
    // The last layer has room for more than it is given, and that counts as well.
    sheets: Math.ceil(SHEETS / ACROSS ** 2) * ACROSS ** 2 * PICTURE.width * PICTURE.height * 4,
  });
});

test('what the layer does not allow is refused in plain words', async () => {
  expect(await shown.page.evaluate(() => globalThis.pools.refused)).toEqual({
    madeWhileDrawing:
      'createSampler was called while a picture was being drawn, and making something holds the picture up. ' +
      'Make it beforehand, where the pass is built.',
    tooLongForASlot: 'A slot of "numbers" holds 16 bytes, and was given 17.',
    notAWholePicture: 'A slot of "pictures" takes 24 bytes, and was given 23.',
    notAWholeBrick: 'A slot of "bricks" takes 32 bytes, and was given 31.',
    tooManyLayers:
      '"wall" has 257 slots, and a texture has 256 layers at most. ' +
      'Lay 2 slots across in each layer, and let its shader find them there.',
    nameTaken: 'Two things on the chip are called "numbers". Give one another name.',
    passesOfOneName: 'Two passes have one name: late, late.',
  });
});
