import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { THEMES, type Theme } from '../../contract/theme.ts';
import { sightOf } from '../../engine/plan/eye.ts';
import type { Painted } from '../../engine/shared/theme.ts';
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
async function pictureIn(theme: Painted, radii: number): Promise<{ drawn: number; pixels: Buffer }> {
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

/** How far two pictures lie apart, as the mean over all their colours, of 255. */
function apart(one: Buffer, other: Buffer): number {
  let sum = 0;
  for (const [at, value] of one.entries()) sum += Math.abs(value - (other[at] ?? 0));
  return sum / one.length;
}

test('one theme goes over into another step by step', { timeout: PATIENCE }, async () => {
  const STEPS = 4;
  const whole = new Map<Theme, Buffer>();
  for (const theme of THEMES) whole.set(theme, (await pictureIn(theme, 0.05)).pixels);
  // In a ring of all of them each comes in once, and goes out once.
  for (const [nth, from] of THEMES.entries()) {
    const to = THEMES[(nth + 1) % THEMES.length] as Theme;
    const pictures: Buffer[] = [];
    for (let step = 0; step < STEPS; step += 1) {
      const gone = step / STEPS;
      const shares = [
        { theme: from, counts: 1 - gone },
        { theme: to, counts: gone },
      ];
      pictures.push((await pictureIn(shares, 0.05)).pixels);
    }
    const last = whole.get(to) as Buffer;
    // Nothing of a theme shows in the picture in which it is asked for.
    expect(pictures[0]?.equals(whole.get(from) as Buffer), from).toBe(true);
    const all = apart(pictures[0] as Buffer, last);
    const steps = pictures.map((picture, at) => apart(picture, pictures[at + 1] ?? last));
    // Even would be a quarter for each of them. No step may take more than half of the way.
    expect(Math.max(...steps) / all, `${from} to ${to}`).toBeLessThan(0.5);
  }
});
