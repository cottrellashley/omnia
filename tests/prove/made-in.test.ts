import { expect, test } from 'vitest';
import type { Known } from '../../engine/plan/known.ts';
import { byDay } from '../../tools/prove/by-day.ts';
import { inWords, madeIn } from '../../tools/prove/made-in.ts';
import { openRelease } from '../../tools/prove/release.ts';
import { WINDOW } from '../../tools/prove/steps.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { worldWithMadeGround } from '../worlds/worlds.ts';

// In that world a warm wood stands at the place, and no recipe tells of any ground there.
const WOODS = { on: 'block:one/home', at: [-12, 30], day: '2000-06-21' } as const;

test('it is told what ground the engine made in a picture, and whether nothing covers that', async () => {
  const { shelf, world } = await cooked(coarser(worldWithMadeGround(), 4));
  const release = await openRelease(shelf, world.release.name);
  const { view } = await byDay(release, WOODS);
  const planned = (width: number) => release.planned({ ...view, width }, WINDOW);

  const near = await planned(500);
  const found = madeIn(near, release.known);
  expect(found?.covers).toBeGreaterThan(0);
  expect(found?.crowds).toBeGreaterThan(0);
  expect(found && inWords(found)).toContain(`${found?.covers} pages`);

  // The same picture, had every page of it come to nothing.
  const bare: Known = { ...release.known, stays: () => undefined };
  expect(madeIn(near, bare)).toEqual({ covers: 0, crowds: 0 });
  expect(inWords({ covers: 0, crowds: 3 })).toContain('NOTHING COVERS');

  // From so far off it is the globe that shows.
  expect(madeIn(await planned(1e6), release.known)).toBeUndefined();
}, 120_000);
