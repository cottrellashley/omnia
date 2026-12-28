import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { numberOfLamps, numberOfSnow, SEASON } from '../../contract/ground-by-date.ts';
import { NANOSECONDS_A_SECOND, SECONDS_A_DAY } from '../../contract/time/dates.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { drawSheets, FACES_WHOLE, type MadeUpGround, ownFolder, pictureRecipe } from '../sheets.ts';
import { GLOBE, RADIUS, SOURCE, worldOfYear, YEAR, ZERO } from '../worlds/year.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';

/*
 * A ground that changes with its date (D-0076), drawn out of a cooked world with one lamp. All of its globe is land on which
 * snow lies while the lamp stands on the other side of the equator. Only its northern half has lamps of its own.
 */

const PATIENCE = 120_000;
const [ACROSS, DOWN] = [120, 80] as const;
const ground: MadeUpGround = ([, , north]) => ({
  colour: [90, 105, 60],
  shore: 1,
  river: 1,
  road: 1,
  lean: [0, 0],
  dated: [numberOfSnow(0), 128, numberOfLamps(north > 0 ? 0.03 : 0), 0],
});

let browser: PinnedBrowser;
let world: DrawnWorld;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const folder = ownFolder();
  const map = { of: GLOBE, source: SOURCE, detail: 1e5 };
  const recipe = pictureRecipe(folder, map, drawSheets(folder, ground, FACES_WHOLE));
  world = await openDrawing(browser, await cooked(worldOfYear([recipe])), { width: ACROSS, height: DOWN });
}, PATIENCE);
afterAll(() => browser?.close());

/** The days on which the most snow lies on either half: so long after its lamp stood lowest there. */
const [NORTH_WHITE, SOUTH_WHITE] = [1 / 4, 3 / 4].map((lowest) => YEAR * (lowest + SEASON.snow)) as [
  number,
  number,
];
/** So far from the globe it looks natural, and so close it is in ink, as shares of its radius. */
const [NATURAL, IN_INK] = [0.5, 0.05];

/** The colour of the ground at a latitude, either where the lamp stands highest or on the other side of the globe. */
async function colourAt(days: number, latitude: number, side: 'day' | 'night', far: number) {
  const whole = Math.floor(days);
  const nanoseconds = Math.round((days - whole) * SECONDS_A_DAY) * NANOSECONDS_A_SECOND;
  const from = (longitude: number): Plan => {
    const angles = { stars: [0, 0], ground: [longitude, latitude] } as const;
    return world.planOf({ date: { day: ZERO + whole, nanoseconds }, angles, width: far * RADIUS });
  };
  const [x = 0, y = 0] = from(0).globes.find(({ of }) => of === GLOBE)?.dated?.lamp ?? [];
  const under = (Math.atan2(y, x) * 180) / Math.PI;
  await world.draw(from(side === 'day' ? under : under > 0 ? under - 180 : under + 180));
  const { data } = PNG.sync.read(await world.page.screenshot());
  expect(world.faults).toEqual([]);
  const at = 4 * ((DOWN / 2) * ACROSS + ACROSS / 2);
  return [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0] as const;
}

describe('a ground that changes with its date', { timeout: PATIENCE }, () => {
  test.each([
    ['as it looks', NATURAL],
    ['in ink', IN_INK],
  ])('is white in the winter of its own half of the globe, %s', async (_, far) => {
    for (const [latitude, white, bare] of [
      [40, NORTH_WHITE, SOUTH_WHITE],
      [-40, SOUTH_WHITE, NORTH_WHITE],
    ] as const) {
      const [winter, summer] = [
        await colourAt(white, latitude, 'day', far),
        await colourAt(bare, latitude, 'day', far),
      ];
      // Snow has as much blue as red. The land has less of it.
      expect(winter[2]).toBeGreaterThan(summer[2] + 40);
      expect(Math.abs(winter[0] - winter[2])).toBeLessThan(30);
      expect(summer[1]).toBeGreaterThan(summer[2] + 15);
    }
  });

  test('shines by night where it has lamps, and is dark where it has none', async () => {
    for (const far of [NATURAL, IN_INK]) {
      const [lit, dark] = [
        await colourAt(SOUTH_WHITE, 25, 'night', far),
        await colourAt(NORTH_WHITE, -25, 'night', far),
      ];
      expect(lit[0]).toBeGreaterThan(dark[0] + 60);
      // Their light is warm.
      expect(lit[0]).toBeGreaterThan(lit[2] + 30);
    }
  });
});
