import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/* What a machine that has never seen the engine builds before the first picture. */

const PATIENCE = 60_000;

declare global {
  /** The labels of all shaders, in the order in which they were begun. */
  var begun: string[];
}

let browser: PinnedBrowser;
let globe: DrawnWorld;
beforeAll(async () => {
  const cooking = cooked(coarser(tinyWorld('one'), 4));
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  globe = await openDrawing(browser, await cooking, { width: 256, height: 180 });
}, PATIENCE);
afterAll(() => browser?.close());

test('the first picture waits for what draws a globe from space, and for nothing else', {
  timeout: PATIENCE,
}, async () => {
  await globe.page.evaluate(() => {
    globalThis.begun = [];
    for (const kind of ['createRenderPipelineAsync', 'createComputePipelineAsync'] as const) {
      const build = GPUDevice.prototype[kind] as (how: GPUObjectDescriptorBase) => Promise<never>;
      GPUDevice.prototype[kind] = function (this: GPUDevice, how: GPUObjectDescriptorBase) {
        globalThis.begun.push(how.label ?? '');
        return build.call(this, how);
      };
    }
  });
  await globe.draw(globe.planOf({}));
  expect(globe.faults).toEqual([]);
  const begun = await globe.page.evaluate(() => globalThis.begun);
  // It is the first of those that are built behind the pictures.
  const first = begun.slice(0, begun.indexOf('balls close by, with a picture'));
  expect(first.toSorted()).toEqual([
    'bake_cells',
    'bake_hills',
    'bake_ranges',
    'balls, with a picture',
    'finish',
    'glare',
    'halve',
    'light',
    'marks',
    'orbits',
  ]);
  for (const later of [
    'ink',
    'finish out of focus',
    'light on what stands',
    'light on what stands in a theme',
  ]) {
    expect(begun, later).toContain(later);
  }
});
