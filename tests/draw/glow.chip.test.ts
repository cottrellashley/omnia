import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { meanWhere, mostBetween, type Pixels } from '../specimen/pictures.ts';
import { worldOfMatter } from '../worlds/worlds.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/*
 * From a glow that fills all of space into what it is made of, drawn by the engine itself out of the pages of the cook. An
 * eye within such a glow has nothing to hold on to. So nothing may jump, and nothing may be dark against the light.
 */

/** How long the software chip may take to build all that draws, on a busy machine, in milliseconds. */
const PATIENCE = 120_000;
const SIZE = { across: 320, down: 200 };

let browser: PinnedBrowser;
let world: DrawnWorld;
/** The reach of the first sample, in metres. */
let reach: number;
beforeAll(async () => {
  const whole = await cooked(worldOfMatter('young'));
  reach = whole.block.specimen('block:matter/space/first-atoms').reach;
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  world = await openDrawing(browser, whole, { width: SIZE.across, height: SIZE.down });
  await world.page.waitForFunction(() => 'drawing' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

/** A picture that is so many reaches of the first sample wide. */
async function drawn(width: number): Promise<Pixels> {
  const plan = world.planOf({ width: width * reach });
  expect(plan.needs).toEqual([]);
  await world.draw(plan);
  const { data } = PNG.sync.read(await world.page.screenshot());
  expect(world.faults).toEqual([]);
  return data;
}

/** How bright each pixel looks to an eye. */
const brightness = (picture: Pixels) => {
  return Array.from({ length: picture.length / 4 }, (_, nth) => {
    const [red = 0, green = 0, blue = 0] = picture.subarray(4 * nth);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  });
};

const light = (picture: Pixels, isWanted: (away: number) => boolean) => {
  return Math.max(...meanWhere(isWanted, picture, SIZE));
};

describe('from a glow into the atoms that it shines through', { timeout: PATIENCE }, () => {
  test('they shine out of the glow first, and none of it is darker before it goes', async () => {
    const glow = await drawn(60);
    expect(light(glow, (away) => away < 0.1)).toBeGreaterThan(80);
    for (const width of [40, 25, 17]) {
      const picture = brightness(await drawn(width));
      const darker = brightness(glow).findIndex((bright, at) => (picture[at] as number) < bright - 4);
      expect(darker, `${width} reaches`).toBe(-1);
    }
    // By then they show.
    expect(mostBetween(await drawn(17), glow, SIZE, 4)).toBeGreaterThan(6);
  });

  test('it opens from the middle outward, and in the end to the corners', async () => {
    const glow = await drawn(60);
    const left = async (width: number, isWanted: (away: number) => boolean) => {
      return light(await drawn(width), isWanted) / light(glow, isWanted);
    };
    const [between, corners] = [(away: number) => away > 0.3 && away < 0.36, (away: number) => away > 0.85];
    expect(await left(5, between)).toBeLessThan(0.8);
    expect(await left(5, corners)).toBeGreaterThan(0.95);
    expect(await left(1.5, corners)).toBeLessThan(0.3);
  });

  test('nothing jumps on the way in', async () => {
    const steps = 14;
    for (let nth = 0; nth <= steps; nth += 1) {
      const width = 45 * (1.5 / 45) ** (nth / steps);
      // One small step of the wheel.
      const [before, after] = [await drawn(width), await drawn(width / 1.004)];
      expect(mostBetween(before, after, SIZE, 20), `${width} reaches`).toBeLessThan(6);
    }
  });
});
