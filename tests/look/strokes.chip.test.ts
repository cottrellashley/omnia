import { resolve } from 'node:path';
import type { Page } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Strays } from '../../apps/rig/strays.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { Asked, Broken } from './strokes/page.ts';

/*
 * The strokes of the moving town, followed through its film. The pen itself writes down where it draws, on the chip, and
 * each place is worked out a second time from the town. Only the strokes are drawn, so the size of the screen costs
 * nothing.
 */

const REPOSITORY = resolve(import.meta.dirname, '../..');
/** How long the town may take to be made on a busy machine, in milliseconds. */
const PATIENCE = 60_000;
/** From one picture to the next, in seconds. It is twice as long as on a laptop, so a stroke has more time to jump. */
const STEP = 1 / 30;

let browser: PinnedBrowser;
let page: Page;
let faults: readonly string[];
beforeAll(async () => {
  browser = await startBrowser(REPOSITORY);
  const opened = await browser.open('tests/look/strokes/index.html', { width: 320, height: 200 });
  ({ page, faults } = opened);
  await page.waitForFunction(() => 'strokes' in globalThis, undefined, { timeout: PATIENCE });
}, PATIENCE);
afterAll(() => browser?.close());

function follow(asked: Asked): Promise<Strays> {
  return page.evaluate((given) => globalThis.strokes.follow(given), asked);
}

const { strayAtMostPixels, jumpAtMostPixels } = limits.pictures.strokes;
/**
 * A hand wavers by about half a pixel of a screen 1,600 pixels high, and never by more. Here it is told as the limits
 * are.
 */
const WAVER = (0.55 * limits.pictures.size.highPixels) / 1600;

describe('the strokes of the moving town', { timeout: PATIENCE }, () => {
  test.for([
    { what: 'come closer through three changes of level, with tiles that come late', from: 5.5, to: 8.5 },
    { what: 'come closer to the square', from: 49, to: 51 },
    { what: 'draw away from the wall', from: 67, to: 69 },
  ])('hold to their things while they $what', async ({ from, to }) => {
    const { stray, jump } = await follow({ from, to, step: STEP });
    expect(faults).toEqual([]);
    expect(stray.count).toBeGreaterThan(3000);
    expect(stray.p95).toBeLessThanOrEqual(strayAtMostPixels);
    expect(stray.most).toBeLessThanOrEqual(WAVER);
    expect(jump.most).toBeLessThanOrEqual(jumpAtMostPixels);
  });

  test('are caught when they are fixed to the screen, and not to their things', async () => {
    const { stray, jump } = await follow({ from: 5.5, to: 6, step: STEP, isStuck: true });
    expect(stray.p95).toBeGreaterThan(10 * strayAtMostPixels);
    expect(jump.most).toBeGreaterThan(2 * jumpAtMostPixels);
  });
});

describe('the broken line of a typical thing', { timeout: PATIENCE }, () => {
  /** The shortest piece of such a line, in pixels, as the shader has it. */
  const PIECE = 34;

  /** Where the gaps of a line lie, from 0 at its start to 1 at its end. */
  async function gapsOf(line: Broken): Promise<readonly number[]> {
    const downs = await page.evaluate((given) => globalThis.strokes.broken(given), line);
    const isGap = downs.map((down) => down < 0.5);
    const edges = isGap.flatMap((is, at) => (is === (isGap[at - 1] ?? false) ? [] : [at / downs.length]));
    // The first and last of each pair of edges are where the pen is lifted and set down again.
    return edges.flatMap((edge, nth) => (nth % 2 === 0 ? [(edge + (edges[nth + 1] ?? 1)) / 2] : []));
  }

  test.for([0, 1.1, 2.9, 5.3])('keeps every gap at its place as the eye comes closer (%d)', async (turn) => {
    let before: readonly number[] = [];
    for (let pieces = 1; pieces <= 40; pieces *= 1.19) {
      const gaps = await gapsOf({ pieces, turn });
      const nearest = before.map((gap) => Math.min(...gaps.map((other) => Math.abs(other - gap))));
      expect(Math.max(0, ...nearest) * pieces * PIECE).toBeLessThan(0.5);
      expect(gaps.length).toBeGreaterThanOrEqual(before.length);
      before = gaps;
    }
    expect(before.length).toBeGreaterThan(20);
  });

  test('is cut into pieces that are neither short dots nor long lines', async () => {
    for (const pieces of [2, 3, 5, 8, 13, 31]) {
      const gaps = await gapsOf({ pieces, turn: 2.2 });
      const ends = [0, ...gaps, 1];
      const lengths = ends.slice(1).map((end, nth) => (end - (ends[nth] ?? 0)) * pieces * PIECE);
      expect(Math.min(...lengths)).toBeGreaterThan(15);
      expect(Math.max(...lengths)).toBeLessThan(100);
    }
  });

  test('is one whole line where it is too short for a gap', async () => {
    expect(await gapsOf({ pieces: 0.9, turn: 2.2 })).toEqual([]);
  });
});
