import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Offset } from '../../contract/plane.ts';
import type { World } from '../../contract/world.ts';
import { numberOfCrowd } from '../../kit/looks/crowds.ts';
import { crownsFor, PAINTED_FIRST } from '../../kit/looks/plants.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { openDrawing } from './drawn.ts';
import { changed, pixelsOn, TownFromAbove, townToDraw, WINDOW } from './from-above.ts';
import { startBrowser } from './kept.ts';
import { seenFromAbove } from './straight.ts';

/*
 * The crowns of the trees of towns are painted before the first picture. Those of all other plants are painted once one of
 * them comes near, and pictures go on meanwhile.
 */

const PATIENCE = 120_000;
/** Before this day only the broad tree stands there. */
const GROWS = 9000;
const [BROAD, SCALED]: [Offset, Offset] = [
  [52, 0],
  [90, 30],
];
const [HIGH, WIDE] = [20, 8];

let browser: PinnedBrowser;
let town: TownFromAbove;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const whole = await cooked(seenFromAbove(withTwoTrees(townToDraw()), 90, { from: 1, to: 0.5 }));
  // On a page of its own, nobody has asked for any other plant before.
  town = new TownFromAbove(whole, await openDrawing(browser, whole, WINDOW, () => {}));
}, PATIENCE);
afterAll(() => browser?.close());

/** The same world with nothing on its ground but two trees. */
function withTwoTrees(world: World): World {
  const start = { date: { day: GROWS, nanoseconds: 0 } };
  const parts = world.parts.map((part) => {
    if (part.kind !== 'ground') return part;
    const crowds = [
      { name: 'broad', look: 'broadleaf', groups: [{ stand: [[...BROAD, 9, 7]] }] },
      { name: 'scaled', look: 'scale tree', groups: [{ life: { start }, stand: [[...SCALED, HIGH, WIDE]] }] },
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
});
