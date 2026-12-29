import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { growthIn, longOf, PICTURES } from '../../kit/looks/plants.ts';
import { CROWNS } from '../../kit/shaders/pieces.ts';
import { leavesOf } from '../../kit/templates/crowd/sprays.ts';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { Kept } from './crowns/page.ts';

/*
 * The leaves of a crown that a visitor sees one by one from close by. Where they lie in clumps the chip picks them out of all
 * the leaves of the crown, and leaves out those that no eye would find behind the others. Where they lie along stalks it
 * keeps all of them.
 */

const PATIENCE = 60_000;
/** The picture of a crown ends there. */
const REACHES = 1.15;
const pictures = Array.from({ length: PICTURES }, (_, picture) => picture);
const inClumps = pictures.filter((picture) => growthIn(picture).lies === 'in clumps');
const onStalks = pictures.filter((picture) => growthIn(picture).lies !== 'in clumps');

let browser: PinnedBrowser;
let crowns: readonly (readonly Kept[])[];
let held: readonly number[];
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const { page, faults } = await browser.open('tests/draw/crowns/index.html', { width: 64, height: 64 });
  await page.waitForFunction(() => 'keptLeaves' in globalThis);
  crowns = await page.evaluate(() => globalThis.keptLeaves());
  held = await page.evaluate(() => globalThis.heldForCrowns());
  expect(faults).toEqual([]);
}, PATIENCE);
afterAll(() => browser?.close());

describe('the leaves of a crown that show from outside', { timeout: PATIENCE }, () => {
  test('all have room', () => {
    expect(crowns).toHaveLength(CROWNS.many);
    for (const picture of inClumps) expect(crowns[picture]?.length).toBeLessThan(CROWNS.shown);
  });

  test('are a part of them all where they lie in clumps, and lie all over the crown', () => {
    const cells = 8;
    for (const picture of inClumps) {
      const leaves = crowns[picture] as readonly Kept[];
      expect(leaves.length).toBeGreaterThan(4000);
      expect(leaves.length).toBeLessThan(CROWNS.strips / 3);
      // Half a leaf may still show at the edge of the picture.
      expect(Math.max(...leaves.flat().map(Math.abs))).toBeLessThan(REACHES + 0.025);
      const cellOf = ([right, up]: Kept) => {
        return cells * Math.floor(((up + 1) / 2) * cells) + Math.floor(((right + 1) / 2) * cells);
      };
      // A crown is ragged, and a flat one leaves more of the square open.
      expect(new Set(leaves.map(cellOf)).size).toBeGreaterThan(0.45 * cells ** 2);
    }
  });

  test('are all that there are where they lie along stalks, each where the brain has it', () => {
    for (const picture of onStalks) {
      const leaves = crowns[picture] as readonly Kept[];
      const long = longOf(growthIn(picture).tall);
      const own = [...leavesOf(picture)].map(({ place: [right, ahead, up] }): Kept => {
        return [right, (ahead + up) / Math.SQRT2 / long];
      });
      expect(leaves.length).toBe(own.length);
      const furthest = leaves.map(([right, up], at) => {
        const [x, y] = own[at] as Kept;
        return Math.hypot(right - x, up - y);
      });
      // The chip counts with fewer digits. Of a cushion of moss that is a tenth of a millimetre.
      expect(Math.max(0, ...furthest)).toBeLessThan(0.002);
    }
  });
});

test('those of the trees of towns take a part of the room of all, and leave it once all are painted', () => {
  const [first, both, all] = held as [number, number, number];
  const share = CROWNS.first / CROWNS.many;
  expect(first / all).toBeCloseTo(share, 2);
  expect(both).toBe(first + all);
});
