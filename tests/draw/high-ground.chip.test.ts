import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Ground } from '../../contract/ground.ts';
import type { Id } from '../../contract/names.ts';
import { compassAt, type Offset, offsetOf, pairOf, wayTo } from '../../contract/plane.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { ballAt } from '../oracles/ground.ts';
import { heightOf } from '../oracles/heights.ts';
import { lineOfSight } from '../oracles/under-middle.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { giants } from './giants/giants.ts';
import { startBrowser } from './kept.ts';

/*
 * The land of the giants, as high as a high range. A view that says how high its middle lies looks at it from near by. A
 * view that does not say so has its middle far down inside the land, and shows the very same.
 */

const PATIENCE = 120_000;
const WINDOW = { width: 400, height: 300 };
const BALL: Id = 'block:giants/ball';

const world = withRaised(giants(), 2000);
const ground = world.parts.find((part) => part.kind === 'ground') as Ground;
const { present: date, firstView } = world.release;
const radius = ballAt(world, BALL, date)?.radius ?? 0;
const compass = compassAt([0, 0]);

let browser: PinnedBrowser;
let town: DrawnWorld;
beforeAll(async () => {
  const cooking = cooked(world);
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  town = await openDrawing(browser, await cooking, WINDOW);
}, PATIENCE);
afterAll(() => browser?.close());

/** A view over a place, so many metres east and north of the middle of the town. */
function over(place: Offset, width: number, height?: number): Partial<View> {
  const pair = pairOf(wayTo(compass, place, radius));
  const angles = { stars: pair, ground: pair, ...(height !== undefined && { height }) };
  return { chosen: BALL, pin: { follows: 'body' }, angles, width };
}

/** The view that says nothing of a height, and whose line of sight comes to a place so high over the ball. */
function through(place: Offset, width: number, high: number): Partial<View> {
  let aim = place;
  for (let round = 0; round < 3; round += 1) {
    const { at, toEye } = lineOfSight(world, { ...firstView, ...over(aim, width) }, ground);
    // Where the line is so high: the nearer one of the two places at which it goes through a ball of that size.
    const along = at.reduce((sum, axis, nth) => sum + axis * (toEye[nth] ?? 0), 0);
    const nearer = Math.sqrt(along ** 2 + (radius + high) ** 2 - Math.hypot(...at) ** 2) - along;
    const [x = 0, y = 0, z = 0] = at.map((axis, nth) => axis + nearer * (toEye[nth] ?? 0));
    const there = offsetOf(compass, [x, y, z], radius);
    aim = [aim[0] + place[0] - there[0], aim[1] + place[1] - there[1]];
  }
  return over(aim, width);
}

/** How light each pixel is, from 0 to 1, row by row from the top. */
async function pictureOf(plan: Plan): Promise<readonly number[]> {
  await town.draw(plan);
  expect(town.faults).toEqual([]);
  const { data } = PNG.sync.read(await town.page.screenshot());
  return Array.from({ length: WINDOW.width * WINDOW.height }, (_, nth) => {
    const [red = 0, green = 0, blue = 0] = data.subarray(4 * nth, 4 * nth + 3);
    return (0.3 * red + 0.55 * green + 0.15 * blue) / 255;
  });
}

describe('land that lies 2 km high', { timeout: PATIENCE }, () => {
  test.each([1500, 300, 30])(
    'looks the same in a view %i m wide that knows nothing of its height',
    async (width) => {
      // The northern shore of the river.
      const place: Offset = [-1924, -1558];
      const high = heightOf(ground, 0, place);
      const told = await pictureOf(town.planOf(over(place, width, high)));
      const untold = await pictureOf(town.planOf(through(place, width, high)));
      const differ = told.filter((light, nth) => Math.abs(light - (untold[nth] ?? 0)) > 0.03).length;
      expect(differ / told.length).toBeLessThan(0.01);
      // It is no empty picture: water and land lie in it.
      expect(Math.max(...told) - Math.min(...told)).toBeGreaterThan(0.1);
    },
  );
});

/** The same world with its ground so many metres higher, and all that stands on it. */
function withRaised({ things, parts, ...world }: World, by: number): World {
  return {
    ...world,
    things,
    parts: parts.map((part) => {
      if (part.kind !== 'ground' || !part.heights) return part;
      const { apart, rows } = part.heights;
      return { ...part, heights: { apart, rows: rows.map((row) => row.map((high) => high + by)) } };
    }),
  };
}
