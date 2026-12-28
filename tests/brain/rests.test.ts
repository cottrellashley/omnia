import { describe, expect, test } from 'vitest';
import { planOf } from '../../engine/brain/plan.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, type Held, heldBy, knownIn, NOTHING_HELD, withAll } from './known.ts';
import { lotsOf, WINDOW } from './views.ts';

/*
 * What a plan rests on. The room lets go of everything else while the picture stands, so a plan that is made anew from
 * those pages alone has to come out as it was.
 */

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = finelyMapped(tinyWorld(name));
  const block = blockOf(world);

  test('a plan names every page that it was made from, however much of the block is held', () => {
    const lots = lotsOf(world, 181n);
    const count = { settled: 0, 'still coarse': 0, 'by the page of another thing': 0 };
    for (let at = 0; at < 1500; at += 1) {
      const view = lots.oneOf([lots.view, lots.viewInto, lots.viewOfGround])();
      // Some of what this picture asks for has come, and some of what others have left behind.
      let held: Held = NOTHING_HELD;
      for (let round = lots.whole(0, 5); round > 0; round -= 1) {
        const { needs } = planOf(knownIn(block, held), view, WINDOW);
        held = withAll(
          held,
          needs.filter(() => !lots.isSo(3)),
        );
      }
      for (let other = 0; other < 2; other += 1) {
        held = withAll(held, planOf(knownIn(block, held), lots.view(), WINDOW).needs);
      }
      const plan = planOf(knownIn(block, held), view, WINDOW);
      const words = JSON.stringify(view);
      expect(planOf(knownIn(block, heldBy(plan)), view, WINDOW), words).toEqual(plan);
      const { pages, directory } = plan.restsOn;
      expect(new Set(pages).size, words).toBe(pages.length);
      expect(new Set(directory.map((page) => JSON.stringify(page))).size, words).toBe(directory.length);
      count[plan.needs.length > 0 ? 'still coarse' : 'settled'] += 1;
      const isMissing = plan.needs.some((need) => 'directory' in need && need.directory.of === view.chosen);
      if (plan.eye && isMissing) count['by the page of another thing'] += 1;
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(20);
  });
});
