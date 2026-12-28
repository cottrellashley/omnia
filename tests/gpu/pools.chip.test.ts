import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { colourOf, PICTURE, SLOTS } from './pools/slots.ts';

const WINDOW = { width: SLOTS * PICTURE.width, height: 1 + PICTURE.height };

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
      for (let down = 0; down < WINDOW.height; down += 1) {
        const at = 4 * (down * WINDOW.width + slot * PICTURE.width + across);
        const pixel = down === 0 ? 'numbers' : (down - 1) * PICTURE.width + across;
        expect([...data.subarray(at, at + 3)], `slot ${slot}, pixel ${pixel}`).toEqual(colourOf(slot, pixel));
      }
    }
  }
});

test('the engine keeps count of what it holds on the chip', async () => {
  // A slot of numbers takes 256 bytes however little it holds, because a chip reads from such steps only.
  expect(await shown.page.evaluate(() => globalThis.pools.held)).toEqual({
    numbers: SLOTS * 256,
    pictures: SLOTS * PICTURE.width * PICTURE.height * 4,
  });
});

test('what the layer does not allow is refused in plain words', async () => {
  expect(await shown.page.evaluate(() => globalThis.pools.refused)).toEqual({
    madeWhileDrawing:
      'createSampler was called while a picture was being drawn, and making something holds the picture up. ' +
      'Make it beforehand, where the pass is built.',
    tooLongForASlot: 'A slot of "numbers" holds 16 bytes, and was given 17.',
    notAWholePicture: 'A slot of "pictures" takes 24 bytes, and was given 23.',
    nameTaken: 'Two things on the chip are called "numbers". Give one another name.',
    passesOfOneName: 'Two passes have one name: late, late.',
  });
});
