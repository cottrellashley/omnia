import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Offset } from '../../contract/plane.ts';
import { TILT } from '../../contract/tilt.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cellsOf, changed, colourAt, pixelsOn, placesIn, shadowOf, TownFromAbove } from './from-above.ts';
import { startBrowser } from './kept.ts';

/*
 * The trees of a town in a picture that looks straight down on them. Two pictures are laid over each other that differ in
 * nothing but the date that the chip asks the trees about, so all that differs in them is trees and their shadows.
 */

const PATIENCE = 60_000;

let browser: PinnedBrowser;
let town: TownFromAbove;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  town = await TownFromAbove.open(browser);
}, PATIENCE);
afterAll(() => browser?.close());

describe('trees', { timeout: PATIENCE }, () => {
  test('are drawn where they stand, in the years that they stand there, and nothing else changes', async () => {
    const group = town.laid.ground.crowds
      .flatMap(({ groups }) => groups)
      .find((group) => 'stand' in group && group.life?.end);
    if (!group || !('stand' in group) || !group.life?.end)
      throw new Error('No trees of this world are ever felled.');
    const [first] = group.stand;
    if (!first) throw new Error('This group is empty.');
    const middle: Offset = [first[0], first[1]];
    const felled = group.life.end.date;
    const noon = town.noonOf(felled.day - 40, middle);
    const plan = town.planAt(middle, noon);
    const later = town.planAt(middle, { ...noon, day: felled.day + 40 });
    expect(plan.stays.flatMap(({ pages }) => pages).length).toBeGreaterThan(0);
    // Of the later date only what the chip asks the trees about. Each date counts their places from another one near the
    // middle of the picture, and a software chip puts every corner on a sixteenth of a pixel. So leaves would show anew.
    const askedLater = plan.stays.map((stays, at) => ({
      ...stays,
      pages: stays.pages.map((page, nth) => {
        const { page: name, now, reached } = later.stays[at]?.pages[nth] ?? page;
        expect(name).toBe(page.page);
        return { ...page, now, reached };
      }),
    }));
    const [grown, bare] = [await town.pictureOf(plan), await town.pictureOf({ ...plan, stays: askedLater })];

    const places = changed(grown, bare, middle);
    // Seen from right above, a crown covers its circle. The leaves at its rim leave some of it open.
    for (const [east, north, , wide] of group.stand) {
      const inside = places.filter(([x, y]) => Math.hypot(x - east, y - north) < wide / 2);
      expect(inside.length).toBeGreaterThan(0.5 * pixelsOn((Math.PI / 4) * wide * wide));
      const [red = 0, green = 0, blue = 0] = colourAt(grown, [east, north], middle);
      expect(green).toBeGreaterThan(red);
      expect(green).toBeGreaterThan(blue);
    }
    // All else that differs is their shadows. With them the lamp has less to look at, so its picture is laid out anew, and a
    // few pixels at the rims of other shadows change with that.
    const long = shadowOf(plan);
    expect(long).toBeLessThan(4);
    const far = places.filter(([x, y]) => {
      return group.stand.every(([east, north, high, wide]) => {
        return Math.hypot(x - east, y - north) > wide / 2 + long * high + 1;
      });
    });
    expect(far.length).toBeLessThan(0.002 * placesIn(middle).length);
  });

  test('go over into their leaves without a jump', async () => {
    const group = town.laid.ground.crowds.flatMap(({ groups }) => groups).find((group) => 'stand' in group);
    const [tree] = group && 'stand' in group ? group.stand : [];
    if (!tree) throw new Error('This world has no trees.');
    const [east, north, high, wide] = tree;
    const at: Offset = [east, north];
    const noon = town.noonOf(group?.life?.start.date.day ?? 9000, at);
    // The middle of the crown, as `grown_of` in `kit/shaders/trees.wgsl` has it.
    const up = high - Math.min(Math.max(high / 3, 0.425 * wide), wide);
    /** The colours of the crown where it is so many pixels wide, in cells that hold the same leaves at every width. */
    const crownAt = async (pixels: number) => {
      const plan = town.planAt(at, noon, (wide * 300) / pixels, up);
      // Crowns are painted for the slant that the eye has close by.
      expect(plan.eye?.tilt).toBe(TILT);
      return cellsOf(await town.pictureOf(plan), (0.6 * pixels) / 300, 6);
    };
    // It is painted as one picture up to 280 pixels, and from 420 on each of its leaves is drawn.
    const [painted, inLeaves] = [await crownAt(270), await crownAt(430)];
    for (const [cell, colour] of painted.entries()) {
      const apart = colour.map((part, nth) => Math.abs(part - (inLeaves[cell]?.[nth] as number)));
      expect(Math.max(...apart), `cell ${cell}`).toBeLessThan(32);
    }
    for (const part of [0, 1, 2]) {
      const [before, after] = [painted, inLeaves].map((cells) => {
        return cells.reduce((sum, colour) => sum + (colour[part] as number), 0) / cells.length;
      }) as [number, number];
      expect(Math.abs(after - before)).toBeLessThan(13);
    }
  });
});
