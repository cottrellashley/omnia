import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { LookSeen, Plan, Shadow, ThingSeen } from '../../engine/plan/plan.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { ballAt, ballWith, lampAt, planByHand, SIDE } from './by-hand.ts';

/* Balls, drawn on the software chip from plans that are written by hand. */

/** How long the software chip may take to build all that draws, on a busy machine, in milliseconds. */
const PATIENCE = 60_000;

let browser: PinnedBrowser;
let open: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  open = await browser.open('tests/draw/page/index.html', { width: SIDE, height: SIDE });
  await open.page.waitForFunction(() => 'drawing' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

type Colour = readonly number[];

/** The colours of a picture, so many pixels to the right of its middle and above it. */
async function drawn(plan: Plan): Promise<(right: number, up: number) => Colour> {
  await open.page.evaluate((plan) => globalThis.drawing.draw(plan), plan);
  const { data } = PNG.sync.read(await open.page.screenshot());
  expect(open.faults).toEqual([]);
  return (right, up) => {
    const first = 4 * ((SIDE / 2 - 1 - up) * SIDE + SIDE / 2 + right);
    return [...data.subarray(first, first + 3)];
  };
}

const sun = lampAt('sun', [300, 200, 900], 5);

describe('a ball with many layers', { timeout: PATIENCE }, () => {
  const it = ballAt('it', [0, 0, 0], 0.4);
  const axes = it.ball?.axes ?? [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  const layer = (name: string, look: string): LookSeen => {
    return {
      map: 'ground',
      layer: name,
      look,
      axes,
      faces: Array.from({ length: 6 }, () => ({ now: 'whole' })),
    };
  };
  const under = Array.from({ length: 24 }, (_, at) => layer(`${at}`, at % 2 ? 'sea' : 'land'));

  test.for(['ice', 'sea', 'land'])('shows the uppermost, which is %s', async (look) => {
    const top = layer('top', look);
    const seen = async (it: ThingSeen) => {
      const at = await drawn(planByHand({ things: [it], lamps: [sun] }));
      return [at(0, 0), at(90, 40), at(-60, 120), at(20, -150)];
    };
    const colours = await seen(ballWith(it, { layers: [top] }));
    expect(await seen(ballWith(it, { layers: [...under, top] }))).toEqual(colours);
    expect(Math.max(...colours.flat())).toBeGreaterThan(20);
  });
});

test('air gives no light where something else stands before the lamp', { timeout: PATIENCE }, async () => {
  // The edge of this ball runs through the middle of the picture, and its air is 20 pixels high.
  const it = ballWith(ballAt('it', [0, -3, 0], 3), { look: 'sea' });
  const lamps = [lampAt('sun', [0, 900, 400], 5)];
  const before: Shadow = {
    on: it.thing,
    of: 'block:hand/moon',
    lamp: 'block:hand/sun',
    at: [0, 45, 20],
    radius: 20,
    strength: 1,
  };
  const inLight = await drawn(planByHand({ things: [it], lamps }));
  const [air, ground] = [inLight(0, 3), inLight(0, -30)];
  expect(Math.min(air[2] ?? 0, ground[2] ?? 0)).toBeGreaterThan(40);
  const inShadow = await drawn(planByHand({ things: [it], lamps, shadows: [before] }));
  expect(Math.max(...inShadow(0, 3))).toBeLessThan(4);
  expect(Math.max(...inShadow(0, -30))).toBeLessThan((ground[2] ?? 0) / 2);
});
