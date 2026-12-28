import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { shownInFront } from '../oracles/front.ts';
import { ballAt } from '../oracles/ground.ts';
import { drawnAt, inFull, pictureOf } from '../oracles/picture.ts';
import { lengthOf, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { subtract } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { flattened, lotsOf, sideWith, WINDOW } from './views.ts';

/*
 * What stands in front of the chosen thing goes clear on the way in. In a flat picture it does so by the width, by decision
 * note D-0081. In perspective it does so where the eye would fly into it, by D-0090. Both happen with a planet and its moon.
 * Here the eye looks at the one right through the middle of the other.
 */

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const bodies = new Set(world.parts.flatMap((part) => (part.kind === 'body' ? [part.of] : [])));
  const pairs = world.things.flatMap(({ id, parent }) => {
    return parent !== undefined && bodies.has(id) && bodies.has(parent) ? [{ moon: id, planet: parent }] : [];
  });

  /** One of the two is chosen, in a view of some width. The other stands before it. */
  function through(before: Id, chosen: Id, date: ExactDate, width: number): View {
    const angles = { stars: sideWith(world, chosen, before, chosen, date) };
    const { firstView, name: release } = world.release;
    return { ...firstView, release, chosen, pin: { follows: 'body' }, angles, width, date };
  }

  /** The width at which the eye stands so many radii of one thing before it, on the way in to another. */
  function widthFrom(before: Id, chosen: Id, date: ExactDate, radii: number): number {
    const [near, far] = [before, chosen].map((id) => ballAt(world, id, date)?.radius ?? 1) as [
      number,
      number,
    ];
    const between = subtract(middleOf(world, before, date), middleOf(world, chosen, date));
    // From so close by, the middle of the picture lies on the side of the chosen ball that faces the eye.
    return inFull() * (toNumber(lengthOf(between)) + radii * near - far);
  }

  test.for(['flat', 'deep'])(
    'in a %s picture a planet goes clear on the way in to its moon, and a moon on the way in to its planet',
    (sort) => {
      const lots = lotsOf(world, 131n);
      const count = { whole: 0, 'going clear': 0, 'with tiles': 0, gone: 0 };
      for (let at = 0; at < 1000; at += 1) {
        const { moon, planet } = lots.oneOf(pairs);
        const [before, chosen] = lots.isSo() ? [moon, planet] : [planet, moon];
        const date = lots.date(moon);
        const ball = ballAt(world, chosen, date);
        if (!ball || !ballAt(world, before, date)) continue;
        // From a single pixel to eleven times as large as the picture.
        const wide = (2 * ball.radius * WINDOW.down) / 10 ** lots.between(0, 3.9);
        const isNearIt = sort === 'deep' && lots.isSo();
        const width = isNearIt ? widthFrom(before, chosen, date, lots.between(1.1, 8)) : wide;
        const seenFrom = through(before, chosen, date, width);
        const view = sort === 'flat' ? flattened(seenFrom) : seenFrom;
        const words = `${before} before ${JSON.stringify(view)}`;
        const plan = planOf(known, view, WINDOW);
        const seen = plan.things.find(({ thing }) => thing === before);
        const hasTiles = plan.globes.some(({ of }) => of === before);
        // The eye may be past it already, with nothing of it in sight.
        const isPassed = drawnAt(pictureOf(world, view), middleOf(world, before, date)) === undefined;
        const exact = isPassed ? 0 : shownInFront(world, view, before);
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
    },
  );
});
