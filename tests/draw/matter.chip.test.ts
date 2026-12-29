import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { View } from '../../contract/view.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import type { How } from '../../tools/prove/page/drawer.ts';
import { cooked } from '../cook/cooked.ts';
import { apart, meanWhere, mostBetween, type Pixels } from '../specimen/pictures.ts';
import { withReach, worldOfMatter } from '../worlds/worlds.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/*
 * From the ground of a ball into the brick that it is made of, drawn by the engine itself out of the pages of the cook.
 * How the brick comes out of a surface is tested in `tests/specimen`. Here the ground, its light and its ink come with it.
 */

/** How long the software chip may take to build all that draws, on a busy machine, in milliseconds. */
const PATIENCE = 120_000;
const SIZE = { across: 320, down: 200 };

let browser: PinnedBrowser;
let world: DrawnWorld;
let firstView: View;
/** The reach of the first sample, in metres. */
let reach: number;
beforeAll(async () => {
  // The place says how far it reaches, as a brick in a wall does. So it is at the centre of all these pictures.
  const whole = await cooked(withReach(worldOfMatter('wall'), 'block:wall/spot', 0.5));
  firstView = whole.world.release.firstView;
  reach = whole.block.specimen('block:matter/brick/block').reach;
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  world = await openDrawing(browser, whole, { width: SIZE.across, height: SIZE.down });
  await world.page.waitForFunction(() => 'drawing' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

/** A picture that is so many reaches of the first sample wide. */
async function drawn(width: number, changes: Partial<View> = {}, how: How = {}): Promise<Pixels> {
  const plan = world.planOf({ ...changes, width: width * reach });
  expect(plan.needs).toEqual([]);
  await world.draw(plan, how);
  const { data } = PNG.sync.read(await world.page.screenshot());
  expect(world.faults).toEqual([]);
  return data;
}

describe('from the ground into the brick', { timeout: PATIENCE }, () => {
  test.each([
    ['while it lies in the ground', 20, 6],
    ['as it comes out', 6, 1.6],
  ])('nothing jumps %s, in or out', async (_, from, to) => {
    // The smaller steps are drawn in `tests/specimen`. From 20 reaches on the brick begins to show.
    const steps = 6;
    for (let nth = 0; nth <= steps; nth += 1) {
      const width = from * (to / from) ** (nth / steps);
      // One small step of the wheel.
      const [before, after] = [await drawn(width), await drawn(width / 1.004)];
      expect(mostBetween(before, after, SIZE, 20), `${width} reaches`).toBeLessThan(6);
    }
  });

  test('the brick has the colour of the ground while it lies in it, and its own once it stands alone', async () => {
    const middleOf = (picture: Pixels) => meanWhere((away) => away < 0.04, picture, SIZE);
    const isRound = (away: number) => away > 0.12 && away < 0.2;
    const cut = await drawn(9);
    expect(apart(middleOf(cut), meanWhere(isRound, cut, SIZE))).toBeLessThan(16);
    const alone = await drawn(2.2);
    const [red = 0, green = 0, blue = 0] = middleOf(alone);
    expect(red).toBeGreaterThan(1.3 * green);
    expect(green).toBeGreaterThan(blue);
    // Nothing is left of the ground round it but a dusk in its colour.
    const [r = 0, g = 0, b = 0] = meanWhere((away) => away > 0.6, alone, SIZE);
    expect(r).toBeLessThan(0.6 * red);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });

  test('the ground is the same for whoever chose the ball, and not the place on it', async () => {
    const angles = { ...firstView.angles, ground: [20, 30] } as const;
    for (const width of [100, 40]) {
      const place = await drawn(width);
      const ball = await drawn(width, { chosen: 'block:wall/ball', pin: { follows: 'body' }, angles });
      expect(Math.min(...meanWhere(() => true, place, SIZE)), `${width} reaches`).toBeGreaterThan(20);
      expect(mostBetween(place, ball, SIZE), `${width} reaches`).toBeLessThan(3);
    }
  });

  test('the ground keeps its light on the way in where the lamp stands low', async () => {
    // The lamp stands 50 degrees up over the one place, and 25 over the other. A drawn ground is as light at both, and one
    // that a camera sees is not.
    const lightAt = async (ground: readonly [number, number], reaches: number) => {
      const view = { chosen: 'block:wall/ball', angles: { ...firstView.angles, ground } } as const;
      const [red = 0, green = 0, blue = 0] = meanWhere(() => true, await drawn(reaches, view), SIZE);
      return red + green + blue;
    };
    const share = async (reaches: number) => {
      return (await lightAt([52.3, 30], reaches)) / (await lightAt([20, 30], reaches));
    };
    const before = await share(40);
    for (const reaches of [12, 8]) {
      const now = await share(reaches);
      expect(now / before, `${reaches} reaches`).toBeGreaterThan(0.85);
    }
  });

  test('a hand turns the brick', async () => {
    const turned = await drawn(1.7, { angles: { ...firstView.angles, sample: [-40, 20] } });
    expect(mostBetween(turned, await drawn(1.7), SIZE)).toBeGreaterThan(40);
  });
});
