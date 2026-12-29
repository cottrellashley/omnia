import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Box, CoverSeen } from '../../engine/plan/eye.ts';
import { boxOf, coverOver, heldByCover } from '../../engine/plan/land.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { LAID } from '../../kit/shaders/pieces.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { giants } from './giants/giants.ts';
import { startBrowser } from './kept.ts';

/*
 * What covers hilly ground close by, on the software chip. The cover is drawn beforehand, as if all ground were level, and as
 * high as the middle of the picture. So on a hill, much of what a picture shows of it lies beside the picture.
 */

const PATIENCE = 120_000;
const WINDOW = { width: 320, height: 200 };
const { groundRises } = limits.pictures;

/** The hills stand so many times as high as those of the town of giants. */
const HILLS = 6;
/** A place on the side of the highest of them that looks toward the eye, and how high the ground lies there, in metres. */
const [EAST, NORTH, HIGH] = [2000, 2000, 340 * HILLS] as const;
/** A place of the bare ball behind the town. The eye sees it over the top of that hill. */
const BEHIND = 7200;
const RADIUS = 6e6;

let browser: PinnedBrowser;
let town: DrawnWorld;
beforeAll(async () => {
  const cooking = cooked(giants({ hills: HILLS }));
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
  const pixels = Array.from({ length: one.length / 4 }, (_, pixel) => pixel);
  const differ = pixels.filter((pixel) => {
    return [0, 1, 2].some((colour) => {
      return Math.abs((one[4 * pixel + colour] ?? 0) - (other[4 * pixel + colour] ?? 0)) > steps;
    });
  });
  return differ.length / pixels.length;
}

/** The view of a place of the town, so many metres east and north of its middle, for an eye that looks north. */
function planAt([east, north]: readonly [number, number], height: number, width: number): Plan {
  const degrees = (metres: number) => ((metres / RADIUS) * 180) / Math.PI;
  const ground = [degrees(east), degrees(north)] as const;
  return town.planOf({ chosen: 'block:giants/ball', width, angles: { stars: [0, 0], ground, height } });
}

const reach = [WINDOW.width / WINDOW.height / 2, 0.5] as const;
const showing = (plan: Plan, shown: Box): Plan => {
  return { ...plan, lands: plan.lands.map((land) => ({ ...land, shown })) };
};

/** How the pictures of the cover lie over a picture, and all that anybody may read of them, as the stage has it. */
function coverOf(plan: Plan): { readonly cover: CoverSeen; readonly all: Box } {
  const beside = LAID.looksAside + 2;
  const sight = { reach, pixels: [WINDOW.width, WINDOW.height] as const };
  const cover = coverOver(plan, sight, { reaches: LAID.reaches, beside });
  const [left, bottom, right, top] = heldByCover({ reach, cover }, LAID.reaches);
  const less = beside / WINDOW.height / cover.fine;
  return { cover, all: [left, bottom + less, right, top - less] };
}

describe('what covers hilly ground', { timeout: PATIENCE }, () => {
  // The eye leans back by 45 degrees. So it sees a hill where the level ground would be that lies as far behind it as the hill
  // is high. Whoever comes in from afar has that ground in the middle of the picture, and knows of no hill. The brain finds it.
  test.each([3000, 1000, 400])('is the same if nobody knows how high it lies, %s m wide', async (width) => {
    const [known, unknown] = [planAt([EAST, NORTH], HIGH, width), planAt([EAST, NORTH + HIGH], 0, width)];
    // A line may move by a part of a pixel, because the ground is laid to a whole one.
    expect(apart(await drawn(known), await drawn(unknown), 24)).toBeLessThan(0.01);
  });

  // The hill stands before what is in the middle of the picture, and much higher. Only the part of the cover is drawn that
  // somebody reads.
  test.each([groundRises.toMetres + 1500, groundRises.toMetres, 2500, 1000])(
    'is there in all of the picture, %s m wide',
    async (width) => {
      const plan = planAt([EAST, BEHIND], 0, width);
      const { cover, all } = coverOf(plan);
      const whole = showing(plan, all);
      expect(coverOf(whole).cover.up).toBeCloseTo(cover.up, 9);
      expect(coverOf(whole).cover.fine).toBeCloseTo(cover.fine, 9);
      const shown = await drawn(plan);
      expect(apart(shown, await drawn(whole), 0)).toBe(0);
      // Were the picture told that all of the land is level, the foot of the hill would stand there bare.
      if (width === 1000)
        expect(apart(shown, await drawn(showing(plan, boxOf(reach))), 3)).toBeGreaterThan(0.1);
    },
  );
});
