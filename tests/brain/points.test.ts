import { expect, test } from 'vitest';
import { largestGround } from '../../contract/fit/ground.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn, made } from './known.ts';
import { WINDOW } from './views.ts';

/* A body that only throws light back is a point of light from afar, and a ball from close by. */

/** A steady zoom makes so many pictures while the view halves. */
const A_DOUBLING = 60 / limits.content.growing.doublingsPerSecond;

/** So many pixels of radius a body has when nothing is left of its point, in a picture 720 pixels high. */
const AS_BALL = 3;

test.for(WORLDS)('in world %s a body goes over from its point into its ball without a step', (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const start = { ...world.release.firstView, release: name };
  const furthest = made(zoomTo(known, start, world.release.ruler.largest));
  let gone = 0;
  for (const { id } of world.things) {
    const largest = largestGround(known.outside(id)?.body?.phases ?? []);
    if (largest === 0) continue;
    const chosen = made(choose(known, furthest, id));
    let before: number | undefined;
    // From where its ball is far less than a pixel to where it has a dozen of them.
    for (let radii = 7200; radii > 60; radii *= 2 ** (-1 / A_DOUBLING)) {
      const plan = planOf(known, made(zoomTo(known, chosen, radii * largest)), WINDOW);
      const seen = plan.things.find(({ thing }) => thing === id);
      const point = plan.points.find(({ of }) => of === id);
      if (!seen || point?.isLamp) break;
      const [now, pixels] = [point?.strength ?? 0, 720 * seen.radius];
      const where = `${id}, ${pixels} pixels`;
      if (before !== undefined) expect(Math.abs(now - before), where).toBeLessThan(0.1);
      if (pixels > AS_BALL) expect(now, where).toBe(0);
      if (before && now === 0) gone += 1;
      before = now;
    }
  }
  expect(gone).toBeGreaterThan(0);
});
