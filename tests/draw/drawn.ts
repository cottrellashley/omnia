import type { Page } from 'playwright-core';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser, Window } from '../../tools/browser/browser.ts';
import { knownFrom } from '../brain/cooked.ts';
import { type Cooked, fileOf } from '../cook/cooked.ts';
import type { Drawn, How } from './page/page.ts';

/** Gives the plan of a view that is the first view of a world but for what is said here. */
type PlanOf = (changes: Partial<View>) => Plan;

/** A cooked world whose pictures the pinned Chrome draws, with every page of it at hand. */
export interface DrawnWorld {
  /** The page that draws, for whatever else a test asks of it. */
  readonly page: Page;
  /** What has gone wrong on the page so far. */
  readonly faults: readonly string[];
  readonly planOf: PlanOf;
  /** Draws a plan on the whole page, and tells how long that took. */
  draw(plan: Plan, how?: How): Promise<Drawn>;
}

/**
 * Opens a page of its own for a world, in a window of this size. It may be one that an earlier file of tests has drawn on.
 * With something to run `first` it never is.
 */
export async function openDrawing(
  browser: PinnedBrowser,
  whole: Cooked,
  window: Window,
  first?: () => void,
): Promise<DrawnWorld> {
  const planOf = await planner(whole, window);
  const { width, height } = window;
  const { page, faults } = await browser.open('tests/draw/page/index.html', { width, height }, first);
  await page.route('**/pages/*', async (route) => {
    const name = route.request().url().split('/').at(-1) ?? '';
    await route.fulfill({ body: Buffer.from(fileOf(whole.shelf, name)) });
  });
  return {
    page,
    faults,
    planOf,
    draw: (plan, how = {}) => {
      return page.evaluate(({ plan, how }) => globalThis.drawing.draw(plan, how), { plan, how });
    },
  };
}

/** Plans the pictures of a cooked world in a window of this size. For that alone, no page has to be opened. */
export async function planner(whole: Cooked, { width, height }: Window): Promise<PlanOf> {
  const known = await knownFrom(whole);
  const size = { across: width, down: height };
  return (changes) => {
    const view: View = { ...whole.world.release.firstView, ...changes };
    return planOf(known, view, { ...size, quality: { ...size, pictures: 60 }, beat: 0 });
  };
}
