import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { planOf } from '../../engine/brain/plan.ts';
import { GROUND_JOIN } from '../../engine/brain/widths.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { Plan, ThingSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type Cooked, cooked } from '../cook/cooked.ts';
import { drawSheets, FACES_WHOLE, ownFolder, pictureRecipe } from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';
import { WINDOW } from './views.ts';

/* A body that has a picture of its ground shows it from afar, long before tiles take the place of its ball. */

const GLOBE = 'block:small/globe';
const RADIUS = 1e6;
/** The picture begins to come out at a view so many radii wide, and has done so at a third of that. */
const BEGINS = 8 * GROUND_JOIN;
/** A steady zoom makes so many pictures while the view halves. */
const A_DOUBLING = 60 / limits.content.growing.doublingsPerSecond;

const isTileOf = (level: number) => (tile: { readonly tile: { readonly level: number } }) =>
  tile.tile.level === level;

describe('a body with a picture of its ground', () => {
  let [pictured, bare]: [Cooked?, Cooked?] = [];
  let known: Known;
  beforeAll(async () => {
    const small = {
      path: 'small.yaml',
      text: readFileSync(new URL('../cook/small/world.yaml', import.meta.url), 'utf8'),
    };
    const folder = ownFolder();
    const land = { colour: [200, 60, 20], shore: 1, river: 1, road: 1, lean: [0, 0] } as const;
    const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
    const recipe = pictureRecipe(
      folder,
      map,
      drawSheets(folder, () => land, FACES_WHOLE),
    );
    pictured = await cooked(worldIn([small, recipe]));
    bare = await cooked(worldIn([small]));
    known = await knownFrom(pictured);
  }, 60_000);

  /** What a view of the globe shows that is so many of its radii wide. */
  function planAt(radii: number, of = known): Plan {
    const view = { ...(pictured as Cooked).world.release.firstView, width: radii * RADIUS };
    return planOf(of, view, WINDOW);
  }

  /** What the plan of such a view tells of the globe itself. */
  const seenAt = (radii: number, of = known) => {
    return planAt(radii, of).things.find(({ thing }) => thing === GLOBE) as ThingSeen;
  };

  test('has its coarse picture from however far off, out of a page that the picture rests on', () => {
    for (const radii of [500, 300, 46, 0.9 * GROUND_JOIN, 5, 0.5]) {
      const { coarse } = seenAt(radii).ball ?? {};
      expect(coarse?.come, `${radii} radii`).toBe(1);
      expect(planAt(radii).restsOn.pages, `${radii} radii`).toContain(coarse?.page);
    }
  });

  test('has the colour of all its ground as a point too', () => {
    const light = [200, 60, 20].map((number) => ((number / 255 + 0.055) / 1.055) ** 2.4);
    const [near, far] = [seenAt(300), seenAt(1e5)];
    expect(far.ball).toBeUndefined();
    for (const tone of [near.ball?.tone, far.afar?.tone]) {
      expect(tone?.come).toBe(1);
      for (const part of [0, 1, 2]) expect(tone?.shares[part]).toBeCloseTo(light[part] as number, 2);
    }
  });

  test('shows it evenly more on the way in, and all of it before its tiles take over', () => {
    let before = 0;
    let [partly, whole] = [0, 0];
    for (let radii = 2 * BEGINS; radii > GROUND_JOIN; radii *= 2 ** (-1 / A_DOUBLING)) {
      const [globe] = planAt(radii).globes;
      const where = `${radii} radii`;
      if (radii >= BEGINS) {
        expect(globe, where).toBeUndefined();
        continue;
      }
      const now = globe?.pictured ?? 0;
      expect(globe?.gone, where).toBe(0);
      expect(now, where).toBeGreaterThanOrEqual(before);
      expect(now - before, where).toBeLessThan(0.06);
      if (radii < BEGINS / 3) expect(now, where).toBe(1);
      if (now === 1) whole += 1;
      else partly += 1;
      before = now;
    }
    expect(Math.min(partly, whole)).toBeGreaterThan(10);
  });

  test('has nothing else from tiles that far away, and asks for no more than the coarsest ones of its picture', async () => {
    const none = await knownFrom(pictured as Cooked, () => true);
    for (const radii of [300, 200, 100, 50]) {
      const [globe] = planAt(radii).globes;
      expect(globe?.layers).toEqual([]);
      const tiles = globe?.picture?.tiles ?? [];
      expect(tiles.length).toBeGreaterThan(0);
      expect(tiles.length).toBeLessThanOrEqual(6);
      expect(tiles.every(isTileOf(0))).toBe(true);
      const { needs } = planAt(radii, none);
      expect(needs.length).toBeGreaterThan(0);
      expect(needs.filter((need) => !('picture' in need))).toEqual([]);
    }
    // Its other layers come once the crossing has begun.
    expect(planAt(0.9 * GROUND_JOIN).globes[0]?.layers.length).toBeGreaterThan(0);
  });

  test('is a plain ball that far away without one', async () => {
    const without = await knownFrom(bare as Cooked);
    for (const radii of [300, 100, 46]) expect(planAt(radii, without).globes).toEqual([]);
    expect(planAt(0.9 * GROUND_JOIN, without).globes).toHaveLength(1);
    for (const radii of [300, 5]) {
      const { ball } = seenAt(radii, without);
      expect(ball).toBeDefined();
      expect(ball).not.toHaveProperty('coarse');
      expect(ball).not.toHaveProperty('tone');
    }
  });
});
