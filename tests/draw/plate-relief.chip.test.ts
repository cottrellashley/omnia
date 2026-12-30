import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { expect, test } from 'vitest';
import type { Plan } from '../../engine/plan/plan.ts';
import type { ElevationSource } from '../../engine/stages/surface/elevation.ts';
import { cooked } from '../cook/cooked.ts';
import { worldIn } from '../worlds/worlds.ts';
import { openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

const ACROSS = 240;
const DOWN = 160;
const THING = 'block:small/globe';

// Replace the tiny island by a land sheet. The centre moves from 52° E
// to 12° E between the last two dates, always at 12° N.
const land = `part: map on a globe
name: moving land
of: ${THING}
detail: 4000
plates:
  - name: moving
    pole: [0, 90]
    turns: [{date: 1998, by: 40}, {date: 1999, by: 40}, {date: 2000, by: 0}]
layers:
  - name: land
    look: land
    material: rock
    change: moves
    keys:
      - shapes:
          - plate: moving
            outline: [[0, 0], [24, 0], [24, 24], [0, 24]]
evidence: [{ source: block:small/made-up, sure: made up }]
`;

function light(pixels: Buffer, column: number) {
  let sum = 0;
  for (let y = DOWN / 2 - 8; y < DOWN / 2 + 8; y++) {
    for (let x = column - 8; x < column + 8; x++) {
      const at = (y * ACROSS + x) * 4;
      sum += (pixels[at] ?? 0) + (pixels[at + 1] ?? 0) + (pixels[at + 2] ?? 0);
    }
  }
  return sum / (3 * 16 * 16);
}

test('a dated ridge follows the moving land without a present-day picture', {
  timeout: 120_000,
}, async () => {
  const browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  try {
    const small = readFileSync(new URL('../cook/small/world.yaml', import.meta.url), 'utf8');
    // Remove the fixed island and its tower while keeping the calendar, planet and materials.
    const text = small.replace(/^part: map on a globe[\s\S]+?(?=^---\nmaterial: rock)/m, land);
    const whole = await cooked(worldIn([{ path: 'world.yaml', text }]));
    const { page, faults, planOf } = await openDrawing(
      browser,
      whole,
      { width: ACROSS, height: DOWN },
      () => {},
    );
    const drawer = await page.evaluateHandle<typeof import('../../tools/prove/page/drawer.ts')>(
      'import("/tools/prove/page/drawer.ts")',
    );
    const paint = await drawer.evaluateHandle(async ({ openDrawer }, thing) => {
      const canvas = document.querySelector('canvas') as HTMLCanvasElement;
      canvas.width = innerWidth;
      canvas.height = innerHeight;
      const columns = 360,
        rows = 180;
      const maps = new Uint8Array(3 * columns * rows);
      // 1998 has a high plateau around 12° E in plate coordinates. In
      // 1999 and 2000 the whole map is low, as are all fine survey tiles.
      for (let y = 75; y < 81; y++) {
        const start = (2 * rows + y) * columns + 190;
        maps.fill(180, start, start + 4);
      }
      const terrain: ElevationSource = {
        thing,
        async read() {
          return new Float32Array(256 * 256);
        },
        ages: {
          columns,
          rows,
          count: 3,
          firstDay: 0,
          stepDays: -365,
          async read() {
            return maps;
          },
        },
      };
      const options = { terrain, style: { bright: 12 } };
      const { draw, hold, drawing, chip } = await openDrawer(canvas, options);
      const context = canvas.getContext('webgpu') as GPUCanvasContext;
      return async (plan: Plan) => {
        const held = await hold(plan);
        for (let frame = 0; frame < 100; frame++) {
          await draw(plan, held, () => context.getCurrentTexture());
          await chip.device.queue.onSubmittedWorkDone();
          await new Promise(requestAnimationFrame);
          if (!drawing.hasMore) return;
        }
        throw new Error('Relief did not settle.');
      };
    }, THING);
    async function frame(day: number, longitude: number) {
      const plan = planOf({
        angles: { stars: [0, 0], ground: [longitude, 12] },
        date: { day, nanoseconds: 0 },
        width: 160_000,
      });
      const globe = plan.globes.find((g) => g.of === THING);
      expect(globe?.picture).toBeUndefined();
      expect(globe?.layers.some((layer) => layer.plate === 'moving')).toBe(true);
      await paint.evaluate((draw, p) => draw(p), plan);
      const pixels = PNG.sync.read(await page.screenshot()).data;
      expect(faults).toEqual([]);
      return pixels;
    }
    const high = await frame(-730, 52);
    const low = await frame(-365, 52);
    // Age zero reuses the texture slot of the oldest map.
    const now = await frame(0, 12);
    const again = await frame(-730, 52);
    // Only the plateau brightens. A date-wide change of exposure would also light the nearby plain.
    const centre = ACROSS / 2;
    expect(light(high, centre) - light(low, centre)).toBeGreaterThan(30);
    expect(light(high, centre) - light(now, centre)).toBeGreaterThan(30);
    expect(Math.abs(light(high, 30) - light(low, 30))).toBeLessThan(4);
    expect(again.equals(high)).toBe(true);
    await page.close();
  } finally {
    await browser.close();
  }
});
