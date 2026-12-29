import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { compassAt, type Offset, pairOf, wayTo } from '../../contract/plane.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { type Laid, laidIn } from '../cook/laid.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { giants } from './giants/giants.ts';
import { startBrowser } from './kept.ts';
import { seenFromAbove } from './straight.ts';

/*
 * What ink and colour lays on the ground: shadows, the paint and the ink of a shore. The town has a tower of 700 m, and the
 * pictures look straight down on it, from so close by that a hundredth of the tower fills them.
 */

const PATIENCE = 120_000;
const WINDOW = { width: 400, height: 300 };

let browser: PinnedBrowser;
let town: DrawnWorld;
let laid: Laid;
beforeAll(async () => {
  const cooking = cooked(seenFromAbove(giants(), 40));
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const whole = await cooking;
  town = await openDrawing(browser, whole, WINDOW);
  laid = laidIn(whole.block)[0] as Laid;
}, PATIENCE);
afterAll(() => browser?.close());

/** The plan of a picture that looks straight down on a place, so many metres east and north of the middle of the town. */
function planAt(place: Offset, width: number): Plan {
  const ground: Pair = pairOf(wayTo(compassAt(laid.middle), place, laid.radius));
  return town.planOf({ chosen: 'block:giants/ball', angles: { stars: [0, 0], ground }, width });
}

/** How light each pixel is, from 0 to 1, row by row from the top. */
async function pictureOf(plan: Plan): Promise<(x: number, y: number) => number> {
  await town.draw(plan);
  expect(town.faults).toEqual([]);
  const { data } = PNG.sync.read(await town.page.screenshot());
  return (x, y) => {
    const at = 4 * (y * WINDOW.width + x);
    return (0.3 * (data[at] ?? 0) + 0.55 * (data[at + 1] ?? 0) + 0.15 * (data[at + 2] ?? 0)) / 255;
  };
}

const COLUMNS = Array.from({ length: WINDOW.width }, (_, x) => x);
const ROWS = Array.from({ length: WINDOW.height }, (_, y) => y);

describe('on the ground close by', { timeout: PATIENCE }, () => {
  test('a straight roof throws a shadow with a straight edge, however high a tower near by is', async () => {
    // The southern edge of a flat roof 250 m up lies 1,200 m south of the middle, and its shadow about 200 m further on.
    const east = 250;
    const wide = 600;
    const far = await pictureOf(planAt([east, -1400], wide));
    const [dark, light] = [far(200, 100), far(200, 280)];
    expect(light).toBeGreaterThan(1.3 * dark);
    const middle = (dark + light) / 2;
    const row = ROWS.find((y) => y > 100 && far(200, y) > middle) ?? 0;
    const south = -1400 + (0.5 - row / WINDOW.height) * wide;

    const close = await pictureOf(planAt([east, south], 40));
    // The first light pixel of a column says where the shadow ends in it, and the one before how much of it is dark.
    const [shade, sun] = [close(200, 5), close(200, 295)];
    const ends = COLUMNS.map((x) => {
      const y = ROWS.find((y) => close(x, y) > (shade + sun) / 2) ?? Number.NaN;
      return y + 0.5 + ((shade + sun) / 2 - close(x, y)) / Math.max(close(x, y) - close(x, y - 1), 0.05);
    });
    const mean = (of: readonly number[]) => of.reduce((sum, one) => sum + one, 0) / of.length;
    const [x, y] = [mean(COLUMNS), mean(ends)];
    const slope =
      mean(COLUMNS.map((at, nth) => (at - x) * ((ends[nth] ?? 0) - y))) /
      mean(COLUMNS.map((at) => (at - x) ** 2));
    const off = ends.map((end, nth) => Math.abs(end - y - slope * (nth - x)));
    expect(Math.max(...off)).toBeLessThan(0.75);
  });

  test('all of it stays where it lies while the view slides', async () => {
    for (const [place, width] of [
      [[600, -1300], 900],
      [[-1500, -1700], 1800],
      [[250, -1400], 120],
    ] as const) {
      const [right, down] = [37, 23];
      const pixel = width / WINDOW.height;
      const before = await pictureOf(planAt(place, width));
      const after = await pictureOf(planAt([place[0] + right * pixel, place[1] - down * pixel], width));
      let [compared, differ] = [0, 0];
      for (const y of ROWS.slice(0, -down)) {
        for (const x of COLUMNS.slice(0, -right)) {
          compared += 1;
          if (Math.abs(after(x, y) - before(x + right, y + down)) > 0.03) differ += 1;
        }
      }
      expect(differ / compared, `${width} m`).toBeLessThan(0.004);
    }
  });

  test('the strokes on water move on the beat, and nothing on the land does', async () => {
    // Land in the upper part, and the river in the lower one.
    const plan = planAt([-1700, -1650], 700);
    const [began, later] = [
      await pictureOf(plan),
      await pictureOf({ ...plan, window: { ...plan.window, beat: 0.25 } }),
    ];
    const isLand = (x: number, y: number) => ROWS.slice(0, y + 12).every((row) => began(x, row) > 0.6);
    let [land, water] = [0, 0];
    let [moved, changed] = [0, 0];
    for (const x of COLUMNS) {
      for (const y of [10, 40, 70, 100]) {
        if (!isLand(x, y)) continue;
        land += 1;
        moved = Math.max(moved, Math.abs(later(x, y) - began(x, y)));
      }
      for (const y of [240, 260, 280]) {
        water += 1;
        if (Math.abs(later(x, y) - began(x, y)) > 0.01) changed += 1;
      }
    }
    expect(land).toBeGreaterThan(500);
    expect(moved).toBeLessThan(0.005);
    expect(changed / water).toBeGreaterThan(0.5);
  });

  test('a line of ink lies along a shore, on its land', async () => {
    const seen = await pictureOf(planAt([-1700, -1650], 700));
    // The picture shows light land above and the darker river below, and its shore runs through all of it. The line is one
    // pixel wide. Where it lies on two pixels, each of them has a part of it.
    const darker = COLUMNS.map((x) => {
      const first = ROWS.find((y) => seen(x, y) < 0.6) ?? 0;
      return Math.min(seen(x, first), seen(x, first + 1)) / seen(x, first + 4);
    });
    const mean = darker.reduce((sum, one) => sum + one, 0) / darker.length;
    expect(mean).toBeLessThan(0.8);
    expect(darker.filter((one) => one < 0.98).length / darker.length).toBeGreaterThan(0.95);
  });
});
