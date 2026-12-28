import { expect, test } from 'vitest';
import { largestGround } from '../../contract/fit/ground.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { NO_LAMP } from '../../engine/plan/space.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn, made } from './known.ts';
import { WINDOW } from './views.ts';

/* A body that only throws light back is a point of light from afar, and a ball from close by. */

/** A steady zoom makes so many pictures while the view halves. */
const A_DOUBLING = 60 / limits.content.growing.doublingsPerSecond;

/** So many pixels of radius a body has when nothing is left of its point, in a picture 720 pixels high. */
const AS_BALL = 3;

/**
 * From one picture to the next the tone of a point may change by so much, where 1 is white. The middle of the brightest one
 * would come to nearly 2. So it takes 20 pictures at least from nothing to there.
 */
const A_STEP = 0.09;

/** The tone that a screen gives to an amount of light, and an eye sees. */
const toneOf = (light: number) => (light < 0.0031308 ? 12.92 * light : 1.055 * light ** (1 / 2.4) - 0.055);

test.for(WORLDS)('in world %s a body goes over from its point into its ball without a step', (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const start = { ...world.release.firstView, release: name };
  const furthest = made(zoomTo(known, start, world.release.ruler.largest));
  let [came, gone] = [0, 0];
  for (const { id } of world.things) {
    const largest = largestGround(known.outside(id)?.body?.phases ?? []);
    if (largest === 0) continue;
    const chosen = made(choose(known, furthest, id));
    let before: Map<string, number> | undefined;
    // From where its ball is far less than a pixel to where it has a dozen of them.
    for (let radii = 72_000; radii > 60; radii *= 2 ** (-1 / A_DOUBLING)) {
      const plan = planOf(known, made(zoomTo(known, chosen, radii * largest)), WINDOW);
      const now = lightsIn(plan);
      const pixels = 720 * shownRadius(plan, id);
      if (pixels > AS_BALL) expect(now.has(id), `${id}, ${pixels} pixels`).toBe(false);
      // What lies in the middle of the picture cannot come or go over its edge. The others can.
      const [is, was] = [now.get(id) ?? 0, before?.get(id) ?? 0];
      if (before) {
        expect(Math.abs(toneOf(is) - toneOf(was)), `${id}, ${pixels} pixels`).toBeLessThan(A_STEP);
        if (was === 0 && is > 0) came += 1;
        if (was > 0 && is === 0) gone += 1;
      }
      before = now;
    }
  }
  expect(Math.min(came, gone)).toBeGreaterThan(0);
});

/** The radius of a ball as a picture shows it, by how far it is from the eye: in shares of the short side. */
function shownRadius({ things, eye }: Plan, id: string): number {
  const { radius = 0, at = [0, 0, 0] } = things.find(({ thing }) => thing === id) ?? {};
  return radius / (1 - (eye?.perspective ?? 0) * at[2]);
}

/** How bright each body is that shows as a point and gives no light, where 1 is as much as a white pixel gives. */
function lightsIn({ points, exposure, eye, width }: Plan): Map<string, number> {
  return new Map(
    points.flatMap(({ of, at: [right, up, toward], watts, strength, isLamp }) => {
      if (isLamp || !eye) return [];
      const far = width * Math.hypot(right, up, 1 / eye.perspective - toward);
      return [[of, strength * Math.min(NO_LAMP, (exposure * watts) / (4 * Math.PI * far ** 2))] as const];
    }),
  );
}
