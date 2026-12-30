import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Ground } from '../../contract/ground.ts';
import { compassAt, type Offset, offsetOf, pairOf, wayTo } from '../../contract/plane.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { type Laid, laidIn } from '../cook/laid.ts';
import { heightOf } from '../oracles/heights.ts';
import { lineOfSight, spotAsHigh } from '../oracles/under-middle.ts';
import { worldOfMatter } from '../worlds/worlds.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/*
 * One line of sight, told by views that give the place in their middle another height. A flat picture is the same wherever
 * on that line its middle lies. So all of them are one picture, with the same ground, the same cover and the same shadows.
 */

const PATIENCE = 120_000;
const WINDOW = { width: 320, height: 200 };

let browser: PinnedBrowser;
let street: DrawnWorld;
let world: World;
let laid: Laid;
beforeAll(async () => {
  const cooking = cooked(worldOfMatter('street'));
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const whole = await cooking;
  street = await openDrawing(browser, whole, WINDOW);
  world = whole.world;
  laid = laidIn(whole.block)[0] as Laid;
}, PATIENCE);
afterAll(() => browser?.close());

/**
 * The plan of a picture whose line of sight comes to a place that lies so many metres over the ball. The view counts it from
 * another place on that line, which is at the height that it tells.
 */
function planThrough({ place, high }: Spot, width: number, height: number): Plan {
  const [compass, { radius }] = [compassAt(laid.middle), laid];
  let aim = place;
  for (let round = 0; ; round += 1) {
    const view: View = {
      ...world.release.firstView,
      chosen: 'block:street/ball',
      pin: { follows: 'body' },
      angles: { stars: [0, 0], ground: pairOf(wayTo(compass, aim, radius)), ...(height !== 0 && { height }) },
      width,
    };
    if (round === 4) return street.planOf(view);
    const spot = spotAsHigh(lineOfSight(world, view, laid.ground as Ground), radius, high);
    const there = offsetOf(compass, spot, radius);
    aim = [aim[0] + place[0] - there[0], aim[1] + place[1] - there[1]];
  }
}

interface Spot {
  readonly place: Offset;
  readonly high: number;
}

async function drawn(plan: Plan): Promise<Buffer> {
  expect(plan.needs).toEqual([]);
  await street.draw(plan);
  const { data } = PNG.sync.read(await street.page.screenshot());
  expect(street.faults).toEqual([]);
  return data;
}

/** The steps from a pixel to itself and to the eight round it, counted in pixels. */
const ROUND = [-1, 0, 1].flatMap((down) => [-1, 0, 1].map((right) => down * WINDOW.width + right));

/**
 * The share of the pixels of one picture that have a colour of their own: in some colour, all that lies round that place in
 * the other picture is further off than so many of 255 steps, and to one side.
 */
function strange(one: Buffer, other: Buffer, steps: number): number {
  const pixels = Array.from({ length: one.length / 4 }, (_, pixel) => pixel);
  const found = pixels.filter((pixel) => {
    return [0, 1, 2].some((colour) => {
      const own = one[4 * pixel + colour] ?? 0;
      const round = ROUND.map((step) => (other[4 * (pixel + step) + colour] ?? own) - own);
      return Math.min(...round) > steps || Math.max(...round) < -steps;
    });
  });
  return found.length / pixels.length;
}

/**
 * How far two pictures differ, as the larger share of the two. The cover is laid on the land by parts of a pixel, so a line
 * that is one pixel wide may lie between two rows of the other picture. A shift by two pixels would show.
 */
function apart(one: Buffer, other: Buffer, steps: number): number {
  return Math.max(strange(one, other, steps), strange(other, one, steps));
}

// The land there lies some 20 m over the ball, and the flat roof of the tower 45 m over that.
const PAVEMENT = { place: [-28, -14], over: 0 } as const;
const EDGE_OF_A_ROOF = { place: [28, 7], over: 45 } as const;

function spotOf({ place, over }: { readonly place: Offset; readonly over: number }): Spot {
  return { place, high: heightOf(laid.ground as Ground, 0, place) + over };
}

describe('a view that does not know how high the land is', { timeout: PATIENCE }, () => {
  test.each([
    ['the pavement', PAVEMENT],
    ['the edge of a roof', EDGE_OF_A_ROOF],
  ])('shows %s as one that knows it does', async (_, told) => {
    const spot = spotOf(told);
    // In the widest of them the middle is on its way to the land.
    for (const width of [600, 25, 1.5]) {
      const picture = await drawn(planThrough(spot, width, spot.high));
      for (const height of [0, -30]) {
        const other = await drawn(planThrough(spot, width, height));
        expect(apart(picture, other, 8), `${width} m, told ${height} m`).toBeLessThan(0.001);
      }
    }
  });

  test('two equal height observations give the same relief and lighting as one', async () => {
    const plan = planThrough(spotOf(PAVEMENT), 25, 0);
    const lands = plan.lands.map((land) => ({
      ...land,
      tiles: land.tiles.map((tile) => {
        if (!tile.heights) return tile;
        const half = { ...tile.heights, step: tile.heights.step / 2 };
        return { ...tile, heights: { ...half, beside: half } };
      }),
    }));
    expect(lands.some((land) => land.tiles.some((tile) => tile.heights?.beside))).toBe(true);
    const single = await drawn(plan);
    expect(apart(single, await drawn({ ...plan, lands }), 8)).toBeLessThan(0.001);
  });

  test('draws the land there, and not the bare ball under it', async () => {
    for (const width of [25, 1.5]) {
      const plan = planThrough(spotOf(PAVEMENT), width, 0);
      const picture = await drawn(plan);
      expect(apart(picture, await drawn({ ...plan, lands: [] }), 8), `${width} m`).toBeGreaterThan(0.2);
    }
  });
});
