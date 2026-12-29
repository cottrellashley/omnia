import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { idOf } from '../../contract/ids.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';
import { placeOfWild, WILDS, wilds } from './wilds/wilds.ts';

/*
 * Ground that nobody has built on, such as ice, dunes and bare rock, in the whole drawing on the software chip.
 */

const PATIENCE = 180_000;
const WINDOW = { width: 320, height: 200 };
const METRE = 180 / Math.PI / 6.371e6;

let browser: PinnedBrowser;
let world: DrawnWorld;
beforeAll(async () => {
  const cooking = cooked(wilds());
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  world = await openDrawing(browser, await cooking, WINDOW);
}, PATIENCE);
afterAll(() => browser?.close());

/** Draws one of these grounds, so many metres to the east of its middle, and gives how light each pixel is, to 255. */
async function lightOn(name: string, width: number, east = 0): Promise<readonly number[]> {
  const [x, y] = placeOfWild(name);
  const plan = world.planOf({
    chosen: idOf(`block:wilds/${name.replaceAll(' ', '-')}`),
    angles: { stars: [0, 0], ground: [x + (east * METRE) / Math.cos((y * Math.PI) / 180), y] },
    width,
  });
  expect(plan.stays[0]?.pages.length).toBeGreaterThan(0);
  await world.draw(plan);
  const { data } = PNG.sync.read(await world.page.screenshot());
  expect(world.faults).toEqual([]);
  return Array.from({ length: WINDOW.width * WINDOW.height }, (_, pixel) => {
    const [red, green, blue] = data.subarray(4 * pixel, 4 * pixel + 3) as unknown as [number, number, number];
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  });
}

const mean = (all: readonly number[]) => all.reduce((sum, one) => sum + one, 0) / all.length;

/** By how many steps the pixels of a picture differ from their mean, on the whole. */
function detail(picture: readonly number[]): number {
  const middle = mean(picture);
  return Math.sqrt(mean(picture.map((one) => (one - middle) ** 2)));
}

describe('ground that nobody has built on', { timeout: PATIENCE }, () => {
  test.each(WILDS)('has something to show at every width: %s', async (name) => {
    for (const width of [3000, 300, 30, 3]) {
      expect(detail(await lightOn(name, width)), `at ${width} m`).toBeGreaterThan(3);
    }
  });

  test.each(WILDS)('stays where it is while the view moves over it: %s', async (name) => {
    const [width, steps] = [40, 12];
    const before = await lightOn(name, width);
    const after = await lightOn(name, width, (steps * width) / WINDOW.height);
    /** How much the two differ round the middle, if the ground went so many pixels to the left. */
    const apart = (moved: number) => {
      const differs: number[] = [];
      for (let row = 90; row < 110; row += 1) {
        for (let column = 100; column < 200; column += 1) {
          const at = row * WINDOW.width + column;
          differs.push(Math.abs((before[at + moved] ?? 0) - (after[at] ?? 0)));
        }
      }
      return mean(differs);
    };
    const [own, ...others] = [steps, 0, steps - 4, steps + 4].map(apart) as [number, number, number, number];
    for (const other of others) expect(own).toBeLessThan(other / 3);
  });
});
