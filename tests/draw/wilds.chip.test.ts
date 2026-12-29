import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { inWinter } from './in-winter.ts';
import { startBrowser } from './kept.ts';
import { placeOnWild, WILDS, type Wild, wilds } from './wilds/wilds.ts';

/*
 * Ground that nobody has built on, such as ice, dunes and bare rock, in the whole drawing on the software chip.
 */

const PATIENCE = 180_000;
const WINDOW = { width: 320, height: 200 };

let browser: PinnedBrowser;
let world: DrawnWorld;
beforeAll(async () => {
  const cooking = cooked(wilds());
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  world = await openDrawing(browser, await cooking, WINDOW);
}, PATIENCE);
afterAll(() => browser?.close());

/**
 * Draws one of these grounds, so many metres to the east of its middle, and gives how light each pixel is, to 255. With
 * `on` it is drawn as on another day.
 */
async function lightOn(
  name: Wild,
  width: number,
  east = 0,
  on: (plan: Plan) => Plan = (plan) => plan,
): Promise<readonly number[]> {
  const plan = on(world.planOf({ ...placeOnWild(name, [east, 0]), width }));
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
  test.each(WILDS)(
    'has something to show, and stays where it is while the view moves over it: %s',
    async (name) => {
      const [width, steps] = [40, 12];
      const before = await lightOn(name, width);
      expect(detail(before)).toBeGreaterThan(3);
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
      const [own, ...others] = [steps, 0, steps - 4, steps + 4].map(apart) as [
        number,
        number,
        number,
        number,
      ];
      for (const other of others) expect(own).toBeLessThan(other / 3);
    },
  );

  // Elsewhere the wind draws its strokes over water, whatever the water looks like by itself.
  test('the open sea has white crests of its own close by, and hardly any from high up', async () => {
    const white = (picture: readonly number[]) => picture.filter((light) => light > 190).length;
    const close = white(await lightOn('open sea', 700));
    expect(close / (WINDOW.width * WINDOW.height)).toBeGreaterThan(0.002);
    expect(white(await lightOn('open sea', 3000))).toBeLessThan(close / 10);
  });
});

describe('the winter on such ground', { timeout: PATIENCE }, () => {
  const frost = (plan: Plan) => inWinter(plan, { snow: true, ice: true });
  /** The share of a picture that is as light as snow. Hardly any bare rock is, not even in the sun. */
  const white = (picture: readonly number[]) =>
    picture.filter((light) => light > 215).length / picture.length;

  test('adds nothing to ice', async () => {
    for (const name of ['ice', 'pack ice', 'ice floes'] as const) {
      expect(await lightOn(name, 300, 0, frost)).toEqual(await lightOn(name, 300));
    }
  });

  test('covers bare rock and dry grass', async () => {
    for (const name of ['bare rock', 'wild grass'] as const) {
      expect(white(await lightOn(name, 300))).toBeLessThan(0.1);
      expect(white(await lightOn(name, 300, 0, frost))).toBeGreaterThan(0.9);
    }
  });

  test('gives the open sea the floes and the open cracks of pack ice', async () => {
    const [sea, frozen, ice] = [
      await lightOn('open sea', 600),
      await lightOn('open sea', 600, 0, frost),
      await lightOn('pack ice', 600),
    ];
    expect(white(sea)).toBeLessThan(0.05);
    expect(Math.abs(mean(frozen) - mean(ice))).toBeLessThan(15);
    expect(detail(frozen)).toBeGreaterThan(detail(ice) / 2);
  });
});
