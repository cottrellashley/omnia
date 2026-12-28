import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { THEMES, type Theme } from '../../contract/theme.ts';
import { sightOf } from '../../engine/plan/eye.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/* What a theme paints, and what it leaves alone. */

const PATIENCE = 60_000;
/** A date with land, sea and ice on the globe. */
const DATE = { day: 9860, nanoseconds: 32_400_000_000_000 };

let browser: PinnedBrowser;
let globe: DrawnWorld;
beforeAll(async () => {
  const cooking = cooked(coarser(tinyWorld('one'), 4));
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  globe = await openDrawing(browser, await cooking, { width: 256, height: 180 });
}, PATIENCE);
afterAll(() => browser?.close());

/** The picture of the globe in a theme, at a width that counts in radii of it. Beside it, how far it is drawn. */
async function pictureIn(theme: Theme, radii: number): Promise<{ drawn: number; pixels: Buffer }> {
  const { radius } = globe.planOf({ width: 1 }).globes[0] ?? { radius: 0 };
  const plan = globe.planOf({ width: radii * radius, date: DATE });
  await globe.draw(plan, { theme });
  const { data, width, height } = PNG.sync.read(await globe.page.screenshot());
  expect(globe.faults).toEqual([]);
  return { drawn: sightOf(plan, [width, height]).drawn, pixels: data };
}

test('from space a globe is the same in every theme, to the last pixel', { timeout: PATIENCE }, async () => {
  for (const radii of [3, 0.32]) {
    const { drawn, pixels } = await pictureIn('ink', radii);
    expect(drawn).toBe(0);
    for (const theme of THEMES) {
      expect(pixels.equals((await pictureIn(theme, radii)).pixels), theme).toBe(true);
    }
  }
});

test('close to the ground no two themes are the same', { timeout: PATIENCE }, async () => {
  const pictures: Buffer[] = [];
  for (const theme of THEMES) pictures.push((await pictureIn(theme, 0.05)).pixels);
  for (const [nth, picture] of pictures.entries()) {
    const others = pictures.filter((_, other) => other !== nth);
    expect(
      others.some((other) => other.equals(picture)),
      THEMES[nth],
    ).toBe(false);
  }
});
