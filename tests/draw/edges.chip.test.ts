import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Lamp, Spot } from '../../engine/plan/plan.ts';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { ballOf, lampOf, openPage } from './hand-made.ts';

/*
 * The edge of a ball that stands before a bright one. A pixel there holds the front one alone, and has to show some of both.
 * The oracle is the same picture with nine pixels for each of these.
 */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const PATIENCE = 120_000;
const [ACROSS, DOWN, FINER] = [160, 120, 3] as const;

let browser: PinnedBrowser;
let draw: Awaited<ReturnType<typeof openPage>>;
let drawFiner: typeof draw;
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
  draw = await openPage(browser, { width: ACROSS, height: DOWN });
  drawFiner = await openPage(browser, { width: ACROSS * FINER, height: DOWN * FINER });
}, PATIENCE);
afterAll(() => browser?.close());

const SUN = lampOf('sun', [2000, 1000, 20_000]);

interface Case {
  readonly name: string;
  readonly look: string;
  readonly at: Spot;
  readonly lamps: readonly Lamp[];
}

const CASES: readonly Case[] = [
  // Its edge comes nearly to the middle of the first pixels to its left, so it covers nearly half of each.
  { name: 'a moon before its planet', look: 'ice', at: [0.013, 0.007, 2], lamps: [SUN] },
  { name: 'a small star before a large one', look: 'star', at: [0.013, 0.007, 2], lamps: [] },
];

describe('no dark line runs round a ball that stands before a bright one', { timeout: PATIENCE }, () => {
  test.for(CASES)('$name', async ({ look, at, lamps }) => {
    const radius = 0.15;
    const ball = { look };
    const things = [ballOf('behind', [0, 0, -0.5], 0.45, { ball }), ballOf('front', at, radius, { ball })];
    const [own, finer] = [await draw({ things, lamps }), await drawFiner({ things, lamps })];

    // Where the ball shows, and how large, in pixels.
    const middle = [ACROSS / 2 + at[0] * DOWN, DOWN / 2 - at[1] * DOWN] as const;
    const shown = radius * DOWN;
    const pairs: { readonly is: number; readonly should: number }[] = [];
    for (let y = 0; y < DOWN; y += 1) {
      for (let x = 0; x < ACROSS; x += 1) {
        if (Math.abs(Math.hypot(x + 0.5 - middle[0], y + 0.5 - middle[1]) - shown) > 0.4) continue;
        let sum = 0;
        for (let part = 0; part < FINER ** 2; part += 1) {
          sum += finer(x * FINER + (part % FINER), y * FINER + Math.floor(part / FINER))[0];
        }
        pairs.push({ is: own(x, y)[0], should: sum / FINER ** 2 });
      }
    }
    expect(pairs.length).toBeGreaterThan(40);
    const mean = (of: 'is' | 'should') => pairs.reduce((sum, pair) => sum + pair[of], 0) / pairs.length;
    const share = mean('is') / mean('should');
    expect(share).toBeGreaterThan(0.9);
    expect(share).toBeLessThan(1.12);
    // A dark spot of the one behind may lie right beside the edge. So a few pixels may be darker, and no more than that.
    const dark = pairs.filter(({ is, should }) => is < 0.75 * should);
    expect(dark.length / pairs.length).toBeLessThan(0.08);
    // Where the box round a ball ends too soon, the outermost pixels show none of it.
    const bright = pairs.filter(({ is, should }) => is > 1.4 * should);
    expect(bright.length / pairs.length).toBeLessThan(0.02);
  });
});
