import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { CROWNS } from '../../kit/shaders/pieces.ts';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { Kept } from './crowns/page.ts';

/*
 * The leaves of a crown that a visitor sees one by one from close by. The chip picks them out of all the leaves of the
 * crown, and leaves out those that no eye would find behind the others.
 */

const PATIENCE = 60_000;

let browser: PinnedBrowser;
let crowns: readonly (readonly Kept[])[];
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const { page, faults } = await browser.open('tests/draw/crowns/index.html', { width: 64, height: 64 });
  await page.waitForFunction(() => 'keptLeaves' in globalThis);
  crowns = await page.evaluate(() => globalThis.keptLeaves());
  expect(faults).toEqual([]);
}, PATIENCE);
afterAll(() => browser?.close());

describe('the leaves of a crown that show from outside', { timeout: PATIENCE }, () => {
  test('all have room', () => {
    expect(crowns).toHaveLength(CROWNS.many);
    for (const leaves of crowns) expect(leaves.length).toBeLessThan(CROWNS.shown);
  });

  test('are a part of them all, and lie all over it', () => {
    const cells = 8;
    for (const leaves of crowns) {
      expect(leaves.length).toBeGreaterThan(4000);
      expect(leaves.length).toBeLessThan(CROWNS.strips / 3);
      // The picture of a crown ends there, and half a leaf may still show in it.
      expect(Math.max(...leaves.flat().map(Math.abs))).toBeLessThan(1.15 + 0.025);
      const cellOf = ([right, up]: Kept) => {
        return cells * Math.floor(((up + 1) / 2) * cells) + Math.floor(((right + 1) / 2) * cells);
      };
      // A crown is ragged, and those that run to a point leave more of the square open.
      expect(new Set(leaves.map(cellOf)).size).toBeGreaterThan(0.45 * cells ** 2);
    }
  });
});
