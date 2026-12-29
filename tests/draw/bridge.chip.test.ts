import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Bridge } from '../../contract/bridges.ts';
import type { Offset } from '../../contract/plane.ts';
import type { World } from '../../contract/world.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { lyingOf } from '../cook/laid.ts';
import { changed, colourAt, type Picture, pixelsOn, shadowOf, TownFromAbove } from './from-above.ts';
import { startBrowser } from './kept.ts';

/*
 * The bridge of a town in pictures that look straight down on it. Two of them are laid over each other that differ in
 * nothing but the date that the chip asks about. So all that differs in them is the bridge, its shadow, and the ford that it
 * takes the place of.
 */

const PATIENCE = 60_000;
/** So far to the right of the middle its one row of cables hangs, clear of the line between its lanes. It is black. */
const [ASIDE, BLACK] = [2.2, '#202020'];

let browser: PinnedBrowser;
let town: TownFromAbove;
let bridge: Bridge;
let middle: Offset;
let plan: Plan;
let [before, after]: readonly Picture[] = [];
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  town = await TownFromAbove.open(browser, hungInTheMiddle);
  bridge = town.laid.ground.bridges[0] as Bridge;
  middle = bridge.along[2]?.at as Offset;
  const opens = bridge.life?.start.date.day as number;
  const noon = town.noonOf(opens + 40, middle);
  plan = town.planAt(middle, noon);
  const earlier = town.planAt(middle, { ...noon, day: opens - 40 });
  // Of the earlier date only what the chip asks who is there about.
  const stays = plan.stays.map((stays, at) => ({
    ...stays,
    pages: stays.pages.map((page, nth) => {
      const { now, reached } = earlier.stays[at]?.pages[nth] ?? page;
      return { ...page, now, reached };
    }),
  }));
  [before, after] = [await town.pictureOf({ ...plan, stays }), await town.pictureOf(plan)];
}, PATIENCE);
afterAll(() => browser?.close());

function hungInTheMiddle(world: World): World {
  const parts = world.parts.map((part) => {
    if (part.kind !== 'ground') return part;
    const cables = { heldBy: ['cables'], aside: [ASIDE], colour: BLACK } as const;
    return { ...part, bridges: part.bridges.map((bridge) => ({ ...bridge, ...cables })) };
  });
  return { ...world, parts };
}

/** A place on the ground under the main span: so far from its middle along it, and so far to the right. */
function under(along: number, aside: number): Offset {
  const [from, to] = [bridge.along[1]?.at, bridge.along[3]?.at] as [Offset, Offset];
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [x, y] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  return [middle[0] + along * x + aside * y, middle[1] + along * y - aside * x];
}

const seen = (picture: Picture | undefined, place: Offset) => colourAt(picture as Picture, place, middle);
const light = (colour: readonly number[]) => colour.reduce((sum, part) => sum + part, 0);

describe('a bridge', { timeout: PATIENCE }, () => {
  test('lies over the river from the day on that it opens, as wide as the recipe says', () => {
    for (let along = -12; along <= 12; along += 1.5) {
      for (const aside of [-3.8, -1, 1, 3.8]) {
        const [red = 0, , blue = 0] = seen(after, under(along, aside));
        expect(Math.abs(red - blue), `${along} ${aside}`).toBeLessThan(40);
      }
      const [red = 0, , blue = 0] = seen(before, under(along, 3.8));
      expect(blue - red).toBeGreaterThan(40);
      const far = seen(after, under(along, 5.6));
      expect((far[2] as number) - (far[0] as number)).toBeGreaterThan(40);
    }
  });

  test('throws its shadow as far off as its deck lies high', () => {
    const [lamp] = plan.lamps;
    if (!lamp) throw new Error('Nothing lights this town.');
    const [x, y] = lamp.at;
    const long = shadowOf(plan);
    const high = (bridge.along[2]?.height as number) - lyingOf(town.laid).heightAt(middle);
    // How far the shadow of the middle of the deck lies to its left, away from the lamp.
    const right = under(0, 1).map((one, axis) => one - (middle[axis] as number)) as [number, number];
    const off = ((x * right[0] + y * right[1]) / Math.hypot(x, y)) * high * long;
    const ends = off + bridge.width / 2;
    expect(ends).toBeGreaterThan(bridge.width / 2 + 3);
    for (const along of [-12, -6, 0, 6, 12]) {
      const left = (aside: number) => {
        return light(seen(after, under(along, 0 - aside))) / light(seen(before, under(along, 0 - aside)));
      };
      for (const inside of [1, 2, 3]) expect(left(ends - inside)).toBeLessThan(0.92);
      for (const outside of [1, 2, 3]) expect(Math.abs(left(ends + outside) - 1)).toBeLessThan(0.03);
    }
  });

  test('has a cable without a gap from tower to tower', () => {
    const across = Array.from({ length: 13 }, (_, at) => ASIDE - 0.9 + 0.15 * at);
    for (let along = -30; along <= 30; along += 0.3) {
      const darkest = Math.min(...across.map((aside) => light(seen(after, under(along, aside)))));
      const road = light(seen(after, under(along, ASIDE + 1.5)));
      expect(darkest / road, `${along.toFixed(1)} m from the middle`).toBeLessThan(0.75);
    }
  });

  test('changes nothing on the side of the lamp but its own place', () => {
    const [east, north] = under(0, 1);
    const right = [east - middle[0], north - middle[1]] as const;
    const asides = changed(before as Picture, after as Picture, middle).map((place) => {
      return (place[0] - middle[0]) * right[0] + (place[1] - middle[1]) * right[1];
    });
    expect(asides.length).toBeGreaterThan(pixelsOn(400));
    // Its towers reach furthest to the side. The bridge bends a little, and its shadow falls to the left.
    const tower = (bridge.width + 0.19 * 20) / 2 + 3;
    expect(asides.filter((aside) => aside > tower)).toEqual([]);
  });
});
