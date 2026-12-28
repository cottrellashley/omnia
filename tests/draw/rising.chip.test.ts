import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { giants } from './giants/giants.ts';
import { startBrowser } from './kept.ts';

/*
 * How the ground close by rises out of the picture from above, on the software chip. Each test draws one view twice, so
 * whatever differs comes from the rise alone, and not from the zoom.
 */

const PATIENCE = 120_000;
const WINDOW = { width: 320, height: 200 };
const { fromMetres, toMetres } = limits.pictures.groundRises;

let browser: PinnedBrowser;
let town: DrawnWorld;
beforeAll(async () => {
  const cooking = cooked(giants());
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  town = await openDrawing(browser, await cooking, WINDOW);
}, PATIENCE);
afterAll(() => browser?.close());

async function drawn(plan: Plan): Promise<Buffer> {
  await town.draw(plan);
  const { data } = PNG.sync.read(await town.page.screenshot());
  expect(town.faults).toEqual([]);
  return data;
}

/** The share of all pixels that differ in some colour by more than so many of 255 steps. */
function apart(one: Buffer, other: Buffer, steps: number): number {
  let count = 0;
  for (let pixel = 0; pixel < one.length; pixel += 4) {
    const differs = [0, 1, 2].map((at) => Math.abs((one[pixel + at] ?? 0) - (other[pixel + at] ?? 0)));
    if (Math.max(...differs) > steps) count += 1;
  }
  return count / (one.length / 4);
}

const risenTo = (plan: Plan, risen: number): Plan => ({
  ...plan,
  lands: plan.lands.map((land) => ({ ...land, risen })),
  stays: plan.stays.map((stays) => ({ ...stays, risen })),
});

describe('the ground close by', { timeout: PATIENCE }, () => {
  test('begins to rise without a step', async () => {
    const plan = town.planOf({ width: fromMetres - 1 });
    const [land] = plan.lands;
    expect(land?.risen).toBeGreaterThan(0);
    expect(land?.risen).toBeLessThan(1e-6);
    expect(plan.stays[0]?.pages.length).toBeGreaterThan(0);
    const before = await drawn({ ...plan, lands: [], stays: [] });
    expect(apart(before, await drawn(plan), 3)).toBe(0);
  });

  test('shows more and more of itself on the way', async () => {
    const shares: number[] = [];
    for (const share of [0.75, 0.5, 0.25]) {
      const plan = town.planOf({ width: toMetres + share * (fromMetres - toMetres) });
      shares.push(apart(await drawn({ ...plan, lands: [], stays: [] }), await drawn(plan), 8));
    }
    expect(shares).toEqual(shares.toSorted((one, other) => one - other));
    expect(shares[0]).toBeGreaterThan(0.01);
    expect(shares[2]).toBeGreaterThan(0.5);
  });

  test('ends its rise without a step', async () => {
    const plan = town.planOf({ width: toMetres });
    expect(plan.lands[0]?.risen).toBe(1);
    const [almost, risen] = [await drawn(risenTo(plan, 0.999_99)), await drawn(plan)];
    expect(apart(almost, risen, 3)).toBeLessThan(0.002);
  });
});
