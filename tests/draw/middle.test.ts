import { beforeAll, describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { nearestOver, numbersOf, sightOf } from '../../engine/plan/eye.ts';
import type { Known } from '../../engine/plan/known.ts';
import { bodyInTheMiddle, type Plan } from '../../engine/plan/plan.ts';
import { riseInTheMiddle } from '../../engine/shared/light.ts';
import { paintOn } from '../../engine/shared/paint.ts';
import { numbersOfShade, viewOfLamp } from '../../engine/shared/shade.ts';
import { seenIn } from '../../engine/shared/theme.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { knownFrom } from '../brain/cooked.ts';
import { WINDOW } from '../brain/views.ts';
import { cooked } from '../cook/cooked.ts';
import { withReach, worldOfMatter } from '../worlds/worlds.ts';

/*
 * What is drawn on a ground, and in its light, is worked out from the body in the middle of the picture. That has to be the
 * same body whether somebody has chosen it, or a town on it. A picture whose numbers are none is black, and says nothing.
 */

const [BALL, SPOT]: readonly [Id, Id] = ['block:wall/ball', 'block:wall/spot'];
/** How far the place on the ball reaches, in metres. */
const REACH = 0.5;
const JOIN = limits.pictures.groundJoin.atRadii * REACH;
/** Where the place lies on the ball, as its recipe says it. */
const PLACE = [20, 30] as const;
/** The side of the picture that the lamp has of the ground, in pixels. */
const SIDE = 2048;

let known: Known;
let firstView: View;
beforeAll(async () => {
  const whole = await cooked(withReach(worldOfMatter('wall'), SPOT, REACH));
  firstView = whole.world.release.firstView;
  known = await knownFrom(whole);
}, 60_000);

function planFor(chosen: Id, width: number): Plan {
  const angles = { ...firstView.angles, ground: PLACE };
  return planOf(known, { ...firstView, chosen, angles, pin: { follows: 'body' }, width }, WINDOW);
}

/** All that a picture takes from the body in its middle, with things that stand up to so many metres high on its ground. */
function takenFrom(plan: Plan, metres = 3): readonly number[] {
  const { across, down } = plan.window;
  const sight = seenIn('ink', sightOf(plan, [across, down]), plan);
  const high = metres / plan.width;
  const shade = viewOfLamp(plan, sight, [-high / 10, high], SIDE);
  return [
    ...numbersOf(sight, nearestOver(plan, sight, high)),
    riseInTheMiddle(plan),
    ...numbersOfShade(shade, SIDE),
    ...paintOn(plan, sight),
  ];
}

const widths = (from: number, to: number) => {
  const count = Math.ceil(4 * Math.log2(from / to));
  return Array.from({ length: count + 1 }, (_, at) => from * (to / from) ** (at / count));
};

describe('the body in the middle of a picture', () => {
  test('is the one that a town stands on, and the town is what the picture is about', () => {
    for (const width of widths(4 * JOIN, REACH)) {
      const plan = planFor(SPOT, width);
      expect(bodyInTheMiddle(plan)?.thing, `${width} m`).toBe(BALL);
      const { thing, on } = plan.centre ?? {};
      expect([thing, on], `${width} m`).toEqual(width < JOIN ? [SPOT, BALL] : [BALL, undefined]);
    }
  });

  test('gives the same picture of a place, whether the town there is chosen or its ball', () => {
    for (const width of widths(4 * JOIN, REACH)) {
      const [town, ball] = [takenFrom(planFor(SPOT, width)), takenFrom(planFor(BALL, width))];
      expect(town).toHaveLength(ball.length);
      for (const [at, number] of town.entries()) {
        const other = ball[at] as number;
        expect(Math.abs(number - other), `${at} at ${width} m`).toBeLessThan(
          1e-4 * Math.max(1, Math.abs(other)),
        );
      }
    }
  });

  test('never leaves a picture without its numbers, whatever is chosen and from however far', () => {
    for (const chosen of [BALL, SPOT, 'block:wall/lamp', 'block:wall/space'] as const) {
      for (const width of widths(1e12, REACH)) {
        const numbers = takenFrom(planFor(chosen, width));
        expect(numbers.every(Number.isFinite), `${chosen} at ${width} m`).toBe(true);
      }
    }
  });
});
