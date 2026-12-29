import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Offset } from '../../contract/plane.ts';
import type { World } from '../../contract/world.ts';
import { numberOfCrowd } from '../../kit/looks/crowds.ts';
import { crownsFor, PAINTED_FIRST } from '../../kit/looks/plants.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { openDrawing } from './drawn.ts';
import { changed, type Picture, pixelsOn, TownFromAbove, townToDraw, WINDOW } from './from-above.ts';
import { startBrowser } from './kept.ts';
import { seenFromAbove } from './straight.ts';

/*
 * The crowns of the trees of towns are painted before the first picture. Those of all other plants are painted once one of
 * them comes near, and pictures go on meanwhile.
 */

const PATIENCE = 120_000;
/** Before this day only the broad tree stands there. */
const GROWS = 9000;
const BROAD: Offset = [52, 0];
const SCALED: Offset = [90, 30];
const PALM: Offset = [20, 40];
const [HIGH, WIDE] = [20, 8];

let browser: PinnedBrowser;
let town: TownFromAbove;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const whole = await cooked(seenFromAbove(withThreePlants(townToDraw()), 90, { from: 1, to: 0.5 }));
  // On a page of its own, nobody has asked for any other plant before.
  town = new TownFromAbove(whole, await openDrawing(browser, whole, WINDOW, () => {}));
}, PATIENCE);
afterAll(() => browser?.close());

/** The same world with nothing on its ground but three plants. */
function withThreePlants(world: World): World {
  const start = { date: { day: GROWS, nanoseconds: 0 } };
  const parts = world.parts.map((part) => {
    if (part.kind !== 'ground') return part;
    const crowds = [
      { name: 'broad', look: 'broadleaf', groups: [{ stand: [[...BROAD, 9, 7]] }] },
      { name: 'scaled', look: 'scale tree', groups: [{ life: { start }, stand: [[...SCALED, HIGH, WIDE]] }] },
      { name: 'palm', look: 'palm', groups: [{ life: { start }, stand: [[...PALM, 12, 5]] }] },
    ];
    return { ...part, buildings: [], bridges: [], crowds };
  });
  return { ...world, parts } as World;
}

describe('the crowns of plants', { timeout: PATIENCE }, () => {
  test('of towns are the first ones, and there are more', () => {
    const takes = (name: string) => crownsFor(numberOfCrowd(name) as number);
    for (const name of ['broadleaf', 'conifer']) expect(takes(name)).toBeLessThanOrEqual(PAINTED_FIRST);
    expect(takes('scale tree')).toBeGreaterThan(PAINTED_FIRST);
    expect(takes('car')).toBe(0);
  });

  test('of another age are painted once one comes near, and leave the first ones as they were', async () => {
    const before = town.planAt(BROAD, town.noonOf(GROWS - 40, BROAD), 24);
    const broad = await town.pictureOf(before);
    const after = town.planAt(SCALED, town.noonOf(GROWS + 40, SCALED), 60);
    const [scaled, bare] = [await town.pictureOf(after), await town.pictureOf({ ...after, stays: [] })];
    const crown = changed(scaled, bare, SCALED).filter(([x, y]) => {
      return Math.hypot(x - SCALED[0], y - SCALED[1]) < WIDE / 2;
    });
    expect(crown.length).toBeGreaterThan(0.1 * pixelsOn((Math.PI / 4) * WIDE * WIDE));
    expect(await town.pictureOf(before)).toEqual(broad);
  });

  test('have leaves as narrow as a palm, and no vein finer than a pixel flickers on them', async () => {
    const [east, north] = PALM;
    const close: Offset = [east, north - 0.1];
    const plan = town.planAt(close, town.noonOf(GROWS + 40, PALM), 0.13, 10.5);
    const picture = await town.pictureOf(plan);
    // Leaves and their stalks fill it. Nearly every pixel is about as light as one of those beside it, on each side.
    expect(flips(picture)).toBeLessThan(0.03);
  });
});

/** How many pixels are lighter than both of those beside them, or darker, as a share of all. */
function flips(picture: Picture): number {
  const { width, height } = WINDOW;
  const light = (x: number, y: number) => {
    const at = 4 * (y * width + x);
    return ((picture[at] as number) + (picture[at + 1] as number) + (picture[at + 2] as number)) / 3;
  };
  let many = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const here = light(x, y);
      const beside = [
        [light(x - 1, y), light(x + 1, y)],
        [light(x, y - 1), light(x, y + 1)],
      ].map(
        ([one = 0, other = 0]) =>
          Math.min(Math.abs(here - one), Math.abs(here - other)) * Math.sign((here - one) * (here - other)),
      );
      if (beside.some((step) => step > 6)) many += 1;
    }
  }
  return many / (width * height);
}
