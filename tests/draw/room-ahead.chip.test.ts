import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { giants } from './giants/giants.ts';
import { startBrowser } from './kept.ts';
import { seenFromAbove } from './straight.ts';

/*
 * A ground close by is drawn with seven large pictures inside the chip. Made all at once they hold up the picture that shows
 * the ground for the first time, and all that come after it.
 */

const PATIENCE = 120_000;
const WINDOW = { width: 400, height: 300 };
/** Those pictures, by their names on the chip. */
const LARGE = /cover|^the lamp$/;

let browser: PinnedBrowser;
let town: DrawnWorld;
let [far, near]: Plan[] = [];
beforeAll(async () => {
  const cooking = cooked(seenFromAbove(giants(), 40));
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  town = await openDrawing(browser, await cooking, WINDOW);
  const view = { chosen: 'block:giants/ball' } as const;
  [far, near] = [town.planOf({ ...view, width: 3e6 }), town.planOf({ ...view, width: 2000 })];
}, PATIENCE);
afterAll(() => browser?.close());

/** Those of them that are there, but for the one pixel that stands in for the picture of the lamp. */
function largeIn(held: Readonly<Record<string, number>>): string[] {
  return Object.keys(held).filter((name) => LARGE.test(name) && (held[name] ?? 0) > 4);
}

test('they are made one by one before the ground comes, and the picture is the same', {
  timeout: PATIENCE,
}, async () => {
  if (!far || !near) throw new Error('There are no plans.');
  expect(far.stays.length + far.lands.length).toBe(0);
  expect(near.stays.length + near.lands.length).toBeGreaterThan(0);
  const all = largeIn((await town.draw(near)).held);
  expect(all).toHaveLength(7);
  const atOnce = await town.page.screenshot();

  // Another drawing on the same chip, which has never shown a ground.
  const another = { byAnother: true };
  expect(largeIn((await town.draw(far, another)).held)).toEqual([]);
  for (let count = 1; count <= all.length; count += 1) {
    const { held } = await town.draw(far, { ...another, isGroundNear: true });
    expect(largeIn(held)).toHaveLength(count);
  }
  const { held } = await town.draw(near, another);
  expect(largeIn(held).toSorted()).toEqual(all.toSorted());
  expect(Buffer.compare(await town.page.screenshot(), atOnce)).toBe(0);
  expect(town.faults).toEqual([]);
});

test('with fewer pixels in a picture, none of them is made anew', { timeout: PATIENCE }, async () => {
  if (!near) throw new Error('There is no plan.');
  const whole = (await town.draw(near)).held;
  const [across, down] = [Math.round(0.8 * WINDOW.width), Math.round(0.8 * WINDOW.height)];
  const window = { ...near.window, quality: { across, down, pictures: 60 } };
  const fewer = (await town.draw({ ...near, window })).held;
  for (const name of largeIn(whole)) expect(fewer[name], name).toBe(whole[name]);
});
