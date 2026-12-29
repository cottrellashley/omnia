import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Offset } from '../../contract/plane.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { giants } from './giants/giants.ts';
import { overTown } from './giants/over.ts';
import { startBrowser } from './kept.ts';

/*
 * How the ground close by comes out of the picture from above, and how it goes over into its ball along its rim, on the
 * software chip. Each test draws one view twice, so whatever differs comes from the ground alone, and not from the zoom.
 */

const PATIENCE = 120_000;
const WINDOW = { width: 320, height: 200 };
const { groundRises, coverShows } = limits.pictures;

let browser: PinnedBrowser;
let town: DrawnWorld;
beforeAll(async () => {
  const cooking = cooked(giants());
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  town = await openDrawing(browser, await cooking, WINDOW);
}, PATIENCE);
afterAll(() => browser?.close());

/** Draws a plan as a view that stands has it, or as one that `follows` others while something moves. */
async function drawn(plan: Plan, follows = false): Promise<Buffer> {
  await town.draw(plan, { follows });
  const { data } = PNG.sync.read(await town.page.screenshot());
  expect(town.faults).toEqual([]);
  return data;
}

/** By how many of 255 steps each pixel differs, in the colour that differs most. */
function stepsBetween(one: Buffer, other: Buffer): readonly number[] {
  return Array.from({ length: one.length / 4 }, (_, pixel) => {
    const differs = [0, 1, 2].map((colour) => {
      return Math.abs((one[4 * pixel + colour] ?? 0) - (other[4 * pixel + colour] ?? 0));
    });
    return Math.max(...differs);
  });
}

/** The share of all pixels that differ in some colour by more than so many of 255 steps. */
function apart(one: Buffer, other: Buffer, steps: number): number {
  const all = stepsBetween(one, other);
  return all.filter((differs) => differs > steps).length / all.length;
}

const withoutGround = (plan: Plan): Plan => ({ ...plan, lands: [], stays: [] });

const risenTo = (plan: Plan, risen: number): Plan => ({
  ...plan,
  lands: plan.lands.map((land) => ({ ...land, risen })),
  stays: plan.stays.map((stays) => ({ ...stays, risen })),
});

const coveredTo = (plan: Plan, covered: number): Plan => ({
  ...plan,
  lands: plan.lands.map((land) => ({ ...land, covered })),
});

/** The same ground, whose hills stand so many times higher over its lowest places. */
function steeper(plan: Plan, times: number): Plan {
  const lands = plan.lands.map((land) => {
    const [low, high] = land.between;
    const tiles = land.tiles.map(({ heights, ...tile }) => {
      return { ...tile, ...(heights && { heights: { ...heights, step: times * heights.step } }) };
    });
    return { ...land, between: [low, low + times * (high - low)] as const, tiles };
  });
  return { ...plan, lands };
}

/** The same plan, told that its ground lies between two other heights. */
const reaching = (plan: Plan, between: readonly [low: number, high: number]): Plan => ({
  ...plan,
  lands: plan.lands.map((land) => ({ ...land, between })),
});

describe('the ground close by', { timeout: PATIENCE }, () => {
  test('begins to rise without a step', async () => {
    const plan = town.planOf({ width: groundRises.fromMetres - 1 });
    const [land] = plan.lands;
    expect(land?.risen).toBeGreaterThan(0);
    expect(land?.risen).toBeLessThan(1e-6);
    expect(plan.stays[0]?.pages.length).toBeGreaterThan(0);
    const before = await drawn(withoutGround(plan));
    expect(apart(before, await drawn(plan), 3)).toBe(0);
  });

  test('shows more and more of itself on the way', async () => {
    const shares: number[] = [];
    for (const width of [10_000, 7000, 5500]) {
      const plan = town.planOf({ width });
      shares.push(apart(await drawn(withoutGround(plan)), await drawn(plan), 8));
    }
    expect(shares).toEqual(shares.toSorted((one, other) => one - other));
    // At first there are only its houses, and at last its streets as well.
    expect(shares[0]).toBeGreaterThan(0.002);
    expect(shares[0]).toBeLessThan(0.05);
    expect(shares[2]).toBeGreaterThan(0.5);
  });

  test('ends its rise without a step', async () => {
    const plan = town.planOf({ width: groundRises.toMetres });
    expect(plan.lands[0]?.risen).toBe(1);
    const [almost, risen] = [await drawn(risenTo(plan, 0.999_99)), await drawn(plan)];
    expect(apart(almost, risen, 3)).toBeLessThan(0.002);
  });

  // The houses stand in the picture from above by then, and nobody sees yet what covers their ground.
  test('keeps the picture from above between its houses until its cover is to show', async () => {
    const plan = town.planOf({ width: coverShows.fromMetres });
    const [bare, early, late] = [
      await drawn(coveredTo(plan, 1e-9)),
      await drawn(plan),
      await drawn(coveredTo(plan, 1)),
    ];
    const [before, after] = [stepsBetween(bare, early), stepsBetween(bare, late)];
    const mean = (steps: readonly number[]) => steps.reduce((sum, one) => sum + one, 0) / steps.length;
    expect(mean(before)).toBeLessThan(mean(after) / 4);
    expect(mean(after)).toBeGreaterThan(8);
  });

  // The ball that shows through the cover has a quarter of the pixels then. That takes some of its finest detail.
  test('looks the same while the view moves, but for a little detail between its houses', async () => {
    for (const width of [9000, coverShows.fromMetres]) {
      const plan = town.planOf({ width });
      const [stands, moves] = [await drawn(plan), await drawn(plan, true)];
      expect(apart(stands, moves, 0), `at ${width} m`).toBeGreaterThan(0.1);
      expect(apart(stands, moves, 40), `at ${width} m`).toBeLessThan(0.02);
      const light = (data: Buffer) => data.reduce((sum, one) => sum + one, 0) / data.length;
      // At ten places of the town it was lighter by 0.26 to 0.51 steps.
      expect(Math.abs(light(stands) - light(moves)), `at ${width} m`).toBeLessThan(0.6);
    }
    // Once the cover is there in full, nothing shows through it.
    const covered = town.planOf({ width: 400 });
    expect(apart(await drawn(covered), await drawn(covered, true), 0)).toBe(0);
  });

  // The ball is laid as high as the cover that it shows through. A view of a hill may say how high that lies, and is laid up
  // there then. One that says nothing is laid at the level of the ball. The same hill lies under the same spot of the ball.
  test.each([7000, 5500])(
    'has the same ball under its cover, however high it is laid, %s m wide',
    async (width) => {
      const over = overTown(giants());
      const hill: Offset = [-3000, 4000];
      const high = over.high(hill);
      const [low, up] = [town.planOf(over.untold(hill, width)), town.planOf(over.told(hill, width, high))];
      const laidAt = ({ things, lands: [land] }: Plan) => {
        const { at = [0, 0, 0], radius = 0 } = things.find(({ thing }) => thing === land?.on) ?? {};
        return (Math.hypot(...at) - radius) * width;
      };
      expect(laidAt(low)).toBeCloseTo(0, 1);
      expect(laidAt(up)).toBeCloseTo(high * (up.lands[0]?.risen ?? 0), 1);
      expect(apart(await drawn(low), await drawn(up), 12)).toBeLessThan(0.01);
    },
  );

  test('ends the coming of its cover without a step', async () => {
    const plan = town.planOf({ width: coverShows.toMetres });
    expect(plan.lands[0]?.covered).toBe(1);
    const [almost, covered] = [await drawn(coveredTo(plan, 0.999_99)), await drawn(plan)];
    expect(apart(almost, covered, 3)).toBeLessThan(0.002);
  });

  // Of the cover, only the part is drawn that somebody reads. High land shows cover from past the edge of the picture.
  test.each([groundRises.toMetres + 1500, groundRises.toMetres, 2500, 400])(
    'shows all of its cover, %s m wide',
    async (width) => {
      const plan = steeper(town.planOf({ width }), 3);
      const shown = await drawn(plan);
      expect(apart(shown, await drawn(reaching(plan, [-9, 9])), 0)).toBe(0);
      // Were the picture told that all of the land is low, some of it would stand there bare.
      if (width === 400) expect(apart(shown, await drawn(reaching(plan, [-9, -9])), 3)).toBeGreaterThan(0.01);
    },
  );

  // The ball is 6,000 km from its middle to its ground, and the town reaches 6 km from its own. The eye leans by 45 degrees.
  test.each([3000, 600])('goes over into its ball along its rim, %s m wide', async (width) => {
    const [soft, rim] = [width / 5, 6000];
    const west = rim - soft / 2;
    const ground = [((0 - west) / 6e6) * (180 / Math.PI), 0] as const;
    const plan = town.planOf({ chosen: 'block:giants/ball', width, angles: { stars: [0, 0], ground } });
    expect(plan.lands[0]?.risen).toBe(1);
    const differs = stepsBetween(await drawn(withoutGround(plan)), await drawn(plan));

    // Ring after ring of the ground, each as wide as a sixth of what goes over. The last one is all that lies past the rim.
    const rings = Array.from({ length: 8 }, () => [] as number[]);
    for (const [pixel, steps] of differs.entries()) {
      const aside = (pixel % WINDOW.width) + 0.5 - WINDOW.width / 2;
      const above = WINDOW.height / 2 - Math.floor(pixel / WINDOW.width) - 0.5;
      const metre = WINDOW.height / width;
      const far = Math.hypot(aside / metre - west, (above / metre) * Math.SQRT2);
      rings[Math.max(0, Math.min(7, Math.ceil(((far - rim) / soft) * 6) + 6))]?.push(steps);
    }
    const means = rings.map((steps) => steps.reduce((sum, one) => sum + one, 0) / steps.length);
    const [inside = 0] = means;
    expect(inside).toBeGreaterThan(20);
    for (const [at, mean] of means.slice(1).entries()) {
      const before = means[at] ?? 0;
      expect(mean, `rings differ by ${means.join(', ')}`).toBeLessThan(before + 1);
      expect(before - mean, `rings differ by ${means.join(', ')}`).toBeLessThan(inside / 3);
    }
    // No line of ink runs along the rim, and past it there is the ball alone. A ball under a ground is drawn in squares, and
    // a chip lays each corner on a part of a pixel. That moves nothing by more than these few steps.
    expect(Math.max(...(rings[6] ?? []))).toBeLessThan(30);
    expect(Math.max(...(rings[7] ?? []))).toBeLessThanOrEqual(3);
  });
});
