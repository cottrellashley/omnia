import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { shownInFront } from '../oracles/front.ts';
import { ballAt } from '../oracles/ground.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { lotsOf, sideWith, WINDOW } from './views.ts';

/*
 * What stands in front of the chosen thing goes clear on the way in, by decision note D-0081. That happens with a planet
 * and its moon. Here the eye looks at the one right through the middle of the other.
 */

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const bodies = new Set(world.parts.flatMap((part) => (part.kind === 'body' ? [part.of] : [])));
  const pairs = world.things.flatMap(({ id, parent }) => {
    return parent !== undefined && bodies.has(id) && bodies.has(parent) ? [{ moon: id, planet: parent }] : [];
  });

  /** One of the two is chosen, and is so many pixels across. The other stands before it. */
  function through(before: Id, chosen: Id, date: ExactDate, across: number): View {
    const { radius = 1 } = ballAt(world, chosen, date) ?? {};
    const angles = { stars: sideWith(world, chosen, before, chosen, date) };
    const width = (2 * radius * WINDOW.down) / across;
    const { firstView, name: release } = world.release;
    return { ...firstView, release, chosen, pin: { follows: 'body' }, angles, width, date };
  }

  test('a planet goes clear on the way in to its moon, and a moon on the way in to its planet', () => {
    const lots = lotsOf(world, 131n);
    const count = { whole: 0, 'going clear': 0, 'with tiles': 0, gone: 0 };
    for (let at = 0; at < 1000; at += 1) {
      const { moon, planet } = lots.oneOf(pairs);
      const [before, chosen] = lots.isSo() ? [moon, planet] : [planet, moon];
      const date = lots.date(moon);
      if (![moon, planet].every((id) => ballAt(world, id, date))) continue;
      // From a single pixel to eleven times as large as the picture.
      const view = through(before, chosen, date, 10 ** lots.between(0, 3.9));
      const words = `${before} before ${JSON.stringify(view)}`;
      const plan = planOf(known, view, WINDOW);
      const exact = shownInFront(world, view, before);
      const seen = plan.things.find(({ thing }) => thing === before);
      const hasTiles = plan.globes.some(({ of }) => of === before);
      count[exact === 1 ? 'whole' : exact > 0 ? 'going clear' : 'gone'] += 1;
      if (exact > 0) {
        // It may not have come out of the mark of its planet yet, so it can be fainter than that.
        expect(seen?.strength ?? 0, words).toBeLessThan(exact + 1e-9);
        if (hasTiles) count['with tiles'] += 1;
        continue;
      }
      // Once it is gone, no tile of it is asked for any more.
      const isAskedFor = plan.restsOn.directory.some(({ of }) => of === before);
      expect([seen, hasTiles, isAskedFor], words).toEqual([undefined, false, false]);
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(5);
  });
});
