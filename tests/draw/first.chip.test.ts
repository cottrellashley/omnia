import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import {
  asksForGround,
  asksForNear,
  asksForPaint,
  asksForThrough,
  asksForWalls,
} from '../../engine/draw/asks.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { giants } from './giants/giants.ts';
import { startBrowser } from './kept.ts';

/* What a machine that has never seen the engine builds before the first picture, and what a later one waits for. */

const PATIENCE = 60_000;

declare global {
  /** All shaders in the order in which they were begun, and how many of those before each were not built yet by then. */
  var begun: { readonly label: string; readonly before: number }[];
  /** The labels of those that something was drawn with since this was last emptied. */
  var used: Set<string>;
}

let browser: PinnedBrowser;
let globe: DrawnWorld;
let town: DrawnWorld;
beforeAll(async () => {
  const cooking = [cooked(coarser(tinyWorld('one'), 4)), cooked(giants())] as const;
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  // A page that has drawn before has all its shaders, and would begin none.
  globe = await openDrawing(browser, await cooking[0], { width: 256, height: 180 }, noteWhatIsBuilt);
  town = await openDrawing(browser, await cooking[1], { width: 256, height: 180 });
}, PATIENCE);
afterAll(() => browser?.close());

/** Runs in a page before all else there. */
function noteWhatIsBuilt(): void {
  globalThis.begun = [];
  let open = 0;
  for (const kind of ['createRenderPipelineAsync', 'createComputePipelineAsync'] as const) {
    const build = GPUDevice.prototype[kind] as (how: GPUObjectDescriptorBase) => Promise<never>;
    GPUDevice.prototype[kind] = async function (this: GPUDevice, how: GPUObjectDescriptorBase) {
      globalThis.begun.push({ label: how.label ?? '', before: open });
      open += 1;
      const built = await build.call(this, how);
      open -= 1;
      return built;
    };
  }
}

test('the first picture waits for what draws a globe from space, and for nothing else', {
  timeout: PATIENCE,
}, async () => {
  await globe.draw(globe.planOf({}));
  expect(globe.faults).toEqual([]);
  const begun = await globe.page.evaluate(() => globalThis.begun);
  const labels = begun.map(({ label }) => label);
  // The ball takes the longest. What is built behind the pictures begins once that and all others are there.
  const ball = labels.indexOf('balls in the first looks, with a picture');
  const first = labels.slice(
    0,
    begun.findIndex(({ before }, at) => at > ball && before === 0),
  );
  expect(first.toSorted()).toEqual([
    'bake_cells',
    'bake_hills',
    'bake_ranges',
    'balls in the first looks, with a picture',
    'finish',
    'glare',
    'halve',
    'light',
    'marks',
    'orbits',
  ]);
  for (const later of [
    'balls, with a picture',
    'ink',
    'finish out of focus',
    'light on what stands',
    'light on what stands in a theme',
  ]) {
    expect(labels, later).toContain(later);
  }
});

/** What a plan can ask for, and which labels the shaders have that draw that. */
const PARTS: readonly (readonly [asks: (plan: Plan) => boolean, label: RegExp])[] = [
  [asksForNear, /^balls close by/],
  [asksForGround, /^cover, lay/],
  [asksForThrough, /^balls under their cover/],
  [asksForWalls, /^buildings close by$/],
  [asksForPaint, /^light.* in a theme$/],
];

test('a picture waits for what it is drawn with, and for nothing else', { timeout: PATIENCE }, async () => {
  await town.page.evaluate(() => {
    globalThis.used = new Set();
    const last = new WeakMap<GPURenderPassEncoder, string>();
    const { setPipeline, draw } = GPURenderPassEncoder.prototype;
    GPURenderPassEncoder.prototype.setPipeline = function (pipeline) {
      last.set(this, pipeline.label);
      setPipeline.call(this, pipeline);
    };
    GPURenderPassEncoder.prototype.draw = function (...how) {
      globalThis.used.add(last.get(this) ?? '');
      draw.call(this, ...how);
    };
  });
  const seen = PARTS.map(() => new Set<boolean>());
  for (const width of [3e7, 1e6, 60_000, 9000, 3000, 900, 200, 8]) {
    const plan = town.planOf({ width });
    await town.page.evaluate(() => globalThis.used.clear());
    await town.draw(plan, { theme: 'diorama' });
    const used = await town.page.evaluate(() => [...globalThis.used]);
    for (const [at, [asks, label]] of PARTS.entries()) {
      const isUsed = used.some((one) => label.test(one));
      expect(asks(plan), `${label}, at ${width} m: ${used.join('; ')}`).toBe(isUsed);
      seen[at]?.add(isUsed);
    }
  }
  expect(town.faults).toEqual([]);
  // Each of them was drawn with in some of these pictures, and left out in others.
  expect(seen.map(({ size }) => size)).toEqual(PARTS.map(() => 2));
});

test('the first knot builds the ejecta pipeline once, even across a rewind', {
  timeout: PATIENCE,
}, async () => {
  const plan = globe.planOf({});
  const spray = {
    of: 'block:one/home',
    axes: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
  } as const;
  const empty: Plan = { ...plan, ejecta: [{ ...spray, knots: [] }] };
  const knot = { at: [0, 0, 0.45], spread: 0.02, heat: 1, seed: 1, strength: 1, branch: 'contact' } as const;
  const impact: Plan = { ...plan, ejecta: [{ ...spray, knots: [knot] }] };
  const builds = () =>
    globe.page.evaluate(() => globalThis.begun.filter(({ label }) => label === 'ejecta').length);
  expect((await globe.draw(empty)).held.ejecta).toBeUndefined();
  expect(await builds()).toBe(0);
  const bytes = (await globe.draw(impact)).held.ejecta;
  expect(bytes).toBeGreaterThan(0);
  await globe.draw(plan);
  expect((await globe.draw(impact)).held.ejecta).toBe(bytes);
  expect(await builds()).toBe(1);
  expect(globe.faults).toEqual([]);
});
