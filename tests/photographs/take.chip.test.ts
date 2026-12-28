import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Window } from '../../contract/view.ts';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { randomViews } from '../random-views.ts';
import { howItDiffers } from './compare.ts';
import { REPOSITORY } from './last.ts';
import { LIST, type Listed } from './list.ts';
import type { Picture } from './pixels.ts';
import { takePhotograph } from './take.ts';

const [ball] = LIST as readonly [Listed];

/** A page that is not the page of a photograph. */
const OFFERS_NONE = 'tests/gpu/ball/index.html';

let browser: PinnedBrowser;
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
});
afterAll(() => browser?.close());

describe('a photograph', { timeout: 20_000 }, () => {
  // A chip copies rows in steps of 64 pixels. A row of 320 fills them, and one of 101 does not.
  test.for([
    {
      across: 320,
      down: 180,
      first: () => {
        GPU.prototype.getPreferredCanvasFormat = () => 'rgba8unorm';
      },
    },
    {
      across: 101,
      down: 57,
      first: () => {
        GPU.prototype.getPreferredCanvasFormat = () => 'bgra8unorm';
      },
    },
  ])('holds the pixels that the engine drew, at $across x $down', async ({ across, down, first }) => {
    const window: Window = { ...ball.told.window, across, down };
    const now = await takePhotograph(browserWith(first), { page: ball.page, told: { window } });
    expect(howItDiffers(await ballOnScreen(across, down), now)).toBeUndefined();
  });

  test('is the same when nothing has changed, in one launch of the browser and in the next', async () => {
    const second = await startBrowser(REPOSITORY);
    try {
      const once = await takePhotograph(browser, ball);
      for (const from of [browser, second]) {
        expect(howItDiffers(once, await takePhotograph(from, ball))).toBeUndefined();
      }
    } finally {
      await second.close();
    }
  });

  test('is drawn by a page that was told the whole view and the whole window', async () => {
    // It draws nothing here, and gives back what it was told.
    const echoing = browserWith(() => {
      globalThis.photograph = async (told) => ({ ...told, across: 1, down: 1, pixels: new Uint8Array(4) });
    });
    for (const view of randomViews(5n, 5)) {
      const told = { ...ball.told, view };
      expect(await takePhotograph(echoing, { page: OFFERS_NONE, told })).toMatchObject(told);
    }
  });

  test('is refused in plain words when its page offers none, complains, or draws in other colours', async () => {
    await expect(takePhotograph(browser, { ...ball, page: OFFERS_NONE })).rejects.toThrow(
      `${OFFERS_NONE} offers no picture, for it sets no globalThis.photograph.`,
    );
    const complaining = browserWith(() => console.warn('The chip was asked for too much.'));
    await expect(takePhotograph(complaining, ball)).rejects.toThrow(
      `${ball.page} drew a picture, and complained.\nThe chip was asked for too much.`,
    );
    const finer = browserWith(() => {
      GPU.prototype.getPreferredCanvasFormat = () => 'rgba16float';
    });
    await expect(takePhotograph(finer, ball)).rejects.toThrow(
      'A photograph holds 8 bits for each colour, and not rgba16float.',
    );
  });
});

/** The browser, with something that runs on each page before anything of the page does. */
function browserWith(first: () => void): PinnedBrowser {
  return { ...browser, open: (path, window) => browser.open(path, window, first) };
}

/** The same ball on a page that shows it, as the browser puts it on a screen where nothing is scaled. */
async function ballOnScreen(width: number, height: number): Promise<Picture> {
  const { page } = await browser.open('tests/gpu/ball/index.html?thread=page', { width, height });
  const isDrawn = async () => (await globalThis.ball.whatHappened()).some((one) => 'drawn' in one);
  await page.waitForFunction(isDrawn);
  // The first picture may not have reached the screen yet. Once another is drawn, it has.
  await page.waitForFunction(isDrawn);
  const { data } = PNG.sync.read(await page.screenshot());
  await page.close();
  return { across: width, down: height, pixels: data };
}
