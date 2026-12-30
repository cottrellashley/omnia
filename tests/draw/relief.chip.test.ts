import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { expect, test } from 'vitest';
import type { Plan } from '../../engine/plan/plan.ts';
import { cooked } from '../cook/cooked.ts';
import { drawSheets, FACES_WHOLE, type MadeUpGround, ownFolder, pictureRecipe } from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

const GLOBE = 'block:small/globe';
const RADIUS = 1e6;
const ACROSS = 240;
const DOWN = 160;
const WIDE = 20_000;
const CLOSE = 2_000;

// All the base maps say this is a flat green plain. Only the supplied survey can put
// a mountain here. The crest is exactly on a tile boundary at every zoom level.
const plain: MadeUpGround = () => ({ colour: [70, 110, 50], shore: 1, river: 1, road: 1, lean: [0, 0] });

/** Mean light in a strip across the middle of the view. The limits are in metres from the crest. */
function light(pixels: Buffer, width: number, from: number, to: number) {
  let total = 0;
  let count = 0;
  for (let x = 0; x < ACROSS; x++) {
    const east = ((x + 0.5 - ACROSS / 2) * width) / DOWN;
    if (east < from || east >= to) continue;
    for (let y = DOWN / 4; y < (3 * DOWN) / 4; y++) {
      const i = 4 * (y * ACROSS + x);
      total += (pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0);
      count += 3;
    }
  }
  return total / count;
}

test('the same surveyed ridge lies between its bright and shaded slopes on the way in and out', {
  timeout: 120_000,
}, async () => {
  const browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  try {
    const folder = ownFolder();
    const small = {
      path: `${folder}/world.yaml`,
      text: readFileSync(new URL('../cook/small/world.yaml', import.meta.url), 'utf8'),
    };
    const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
    const recipe = pictureRecipe(folder, map, drawSheets(folder, plain, FACES_WHOLE));
    const whole = await cooked(worldIn([small, recipe]));
    // The reader lives in a browser page of its own so no network terrain or other test can supply a tile.
    const { page, faults, planOf } = await openDrawing(
      browser,
      whole,
      { width: ACROSS, height: DOWN },
      () => {},
    );
    // Resolve the same drawer that the proof page uses inside the browser. Its in-memory
    // reader can then be passed directly to the real GPU drawing, without a test-only flag.
    const drawer = await page.evaluateHandle<typeof import('../../tools/prove/page/drawer.ts')>(
      'import("/tools/prove/page/drawer.ts")',
    );
    const paint = await drawer.evaluateHandle(
      async ({ openDrawer }, { thing, radius }) => {
        const canvas = document.querySelector('canvas') as HTMLCanvasElement;
        canvas.width = innerWidth;
        canvas.height = innerHeight;
        const first = Promise.withResolvers<void>();
        const terrain = {
          thing,
          async read(z: number, x: number) {
            await first.promise;
            const tile = new Float32Array(256 * 256);
            for (let col = 0; col < 256; col++) {
              const east = ((x + (col + 0.5) / 256) / 2 ** z - 0.5) * (2 * Math.PI * radius);
              tile[col] = Math.max(0, 1350 - 0.55 * Math.abs(east));
            }
            for (let row = 1; row < 256; row++) tile.copyWithin(row * 256, 0, 256);
            return tile;
          },
        };
        const options = { terrain, style: { bright: 12 } };
        const { draw, hold, drawing, chip } = await openDrawer(canvas, options);
        const context = canvas.getContext('webgpu') as GPUCanvasContext;
        return async (plan: Plan, show: boolean) => {
          if (show) first.resolve();
          const held = await hold(plan);
          for (let frame = 0; frame < 100; frame++) {
            await draw(plan, held, () => context.getCurrentTexture());
            await chip.device.queue.onSubmittedWorkDone();
            await new Promise(requestAnimationFrame);
            if (!show || !drawing.hasMore) return;
          }
          throw new Error('Tile arrivals or zoom fades never finished.');
        };
      },
      { thing: GLOBE, radius: RADIUS },
    );
    const picture = async (width: number, show = true, coarse = false) => {
      const full = planOf({ angles: { stars: [0, 0], ground: [0, 0] }, width });
      // A dated tile can be absent while the coarse colour and the independent heights are both held.
      const plan = coarse ? { ...full, globes: full.globes.map((g) => ({ ...g, pictured: 0 })) } : full;
      await paint.evaluate((draw, { plan, show }) => draw(plan, show), { plan, show });
      const pixels = PNG.sync.read(await page.screenshot()).data;
      expect(faults).toEqual([]);
      return pixels;
    };
    const flat = await picture(WIDE, false);
    const wide = await picture(WIDE);
    const parent = await picture(WIDE, true, true);
    const close = await picture(CLOSE);
    const again = await picture(WIDE);
    const contrast = (pixels: Buffer, width: number) =>
      light(pixels, width, -700, -200) - light(pixels, width, 200, 700);
    // The survey cannot pass simply by tinting the whole globe. The plain beyond the
    // foot of the ridge has no gradient and must retain the map's own colour.
    const plainLight = (pixels: Buffer) => light(pixels, WIDE, 3500, 8000);
    expect(Math.abs(plainLight(flat) - plainLight(wide))).toBeLessThan(3);
    expect(Math.abs(contrast(flat, WIDE))).toBeLessThan(3);
    expect(contrast(wide, WIDE)).toBeGreaterThan(20);
    expect(contrast(parent, WIDE)).toBeGreaterThan(20);
    expect(contrast(close, CLOSE)).toBeGreaterThan(20);
    expect(again.equals(wide)).toBe(true);
    await page.close();
  } finally {
    await browser.close();
  }
});
