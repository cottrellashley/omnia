import { expect, test } from 'vitest';
import { addSpan, type ExactDate, SECONDS_A_DAY } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Rhythm } from '../../engine/plan/plan.ts';
import { groundAxes, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { dot, subtract } from '../oracles/vectors.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { WINDOW } from './views.ts';

/* How fast the days and the years of a body go by, held against where its lamp stands over its ground. */

const world = tinyWorld('one');
const known = knownIn(blockOf(world));
const { firstView } = world.release;
const [HOME, MOON, LAMP] = ['block:one/home', 'block:one/moon', 'block:one/sun'];

/** The date so many seconds after that of the first view. */
function after(seconds: number): ExactDate {
  const days = Math.floor(seconds / SECONDS_A_DAY);
  return addSpan(firstView.date, { days, nanoseconds: Math.round((seconds - days * SECONDS_A_DAY) * 1e9) });
}

/** Where the lamp stands over a body, along the axes of its ground: how far round, in turns, and how far north, as a sine. */
function lampOver(body: string, date: ExactDate): { readonly round: number; readonly north: number } {
  const way = subtract(middleOf(world, LAMP, date), middleOf(world, body, date));
  const [x, y, z] = groundAxes(world, body, date).map((axis) => toNumber(dot(axis, way))) as [
    number,
    number,
    number,
  ];
  return { round: Math.atan2(y, x) / (2 * Math.PI), north: z / Math.hypot(x, y, z) };
}

/** What a picture of the body says while so many seconds pass in each second of watching. */
function rhythmOf(body: string, pace: number): Rhythm | undefined {
  const chosen = choose(known, firstView, body) as View;
  const close = zoomTo(known, chosen, 1e7) as View;
  const days = Math.trunc(pace / SECONDS_A_DAY);
  const view = { ...close, pace: { days, nanoseconds: Math.round((pace - days * SECONDS_A_DAY) * 1e9) } };
  const seen = planOf(known, view, WINDOW).things.find(({ thing }) => thing === body);
  if (!seen?.ball) throw new Error(`${body} is no ball in a picture of it.`);
  return seen.ball.rhythm;
}

test('nothing is said of days while time stands still', () => {
  expect(rhythmOf(HOME, 0)).toBeUndefined();
});

test.for([HOME, MOON])(
  '%s has a day from noon to noon, and the years and the seasons that its light gives it',
  (body) => {
    const { days, years, lean } = rhythmOf(body, 1) as Rhythm;
    const [day, year] = [1 / days, 1 / years];
    const start = lampOver(body, after(0));
    // After whole days the lamp stands over the same meridian again. Over a year it runs ahead and falls behind a little, the
    // more so the further the axis leans.
    for (const count of [1, 100, Math.round(year / day)]) {
      const { round } = lampOver(body, after(count * day));
      const off = round - start.round;
      expect(Math.abs(off - Math.round(off)), `after ${count} days`).toBeLessThan(0.06);
    }
    const heights = Array.from({ length: 200 }, (_, at) => lampOver(body, after((at / 200) * year)).north);
    expect(Math.max(...heights)).toBeCloseTo(lean, 2);
    expect(Math.min(...heights)).toBeCloseTo(-lean, 2);
  },
);

test('time that runs back brings as many days', () => {
  expect(rhythmOf(HOME, -1e6)).toEqual(rhythmOf(HOME, 1e6));
});
