import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { choose, stepIn, withoutPick, zoomTo } from '../../engine/brain/moves.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { ballOf, placeOnGround } from '../oracles/ground.ts';
import { drawnAt, pictureOf, widthAt } from '../oracles/picture.ts';
import { lengthOf, middleOf, onGround } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { subtract, type Vector } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { JUMP, pixelsApart } from './apart.ts';
import { blockOf, knownIn, made } from './known.ts';
import { lotsOf } from './views.ts';

/* What a step in goes to, by decision note D-0091. */

const { picked: near, groundJoin } = limits.pictures;

describe.each(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const { smallest } = world.release.ruler;

  test('it goes to what a click has picked, where that is near enough', () => {
    const lots = lotsOf(world, 1601n);
    const count = { near: 0, far: 0 };
    for (let at = 0; at < 600; at += 1) {
      const picked = lots.thing();
      const from: View = { ...lots.view(), picked };
      if (from.chosen === picked) continue;
      const words = `to ${picked} from ${JSON.stringify(from)}`;
      const to = Math.max(from.width * lots.between(0.5, 1), smallest);
      const next = stepIn(known, from, to);
      const picture = pictureOf(world, from);
      const { about } = aboutAt(world, picked, from.date);
      const at = drawnAt(picture, placeOf(about, from.date));
      const isNear =
        at !== undefined &&
        Math.hypot(...at) <= near.timesAsFar &&
        widthAt(world, picture, about, from.date) <= near.timesAsFar * picture.width;
      count[isNear ? 'near' : 'far'] += 1;
      if (!isNear) {
        expect(next, words).toEqual({ view: zoomTo(known, from, to), times: 1 });
        continue;
      }
      expect(next?.view.chosen, words).toBe(picked);
      expect(next?.view.picked, words).toBeUndefined();
      // It is a click, and then a zoom. The tests of a click say that the picture stays in that.
      const clicked = made(choose(known, from, picked));
      const times = clicked.width / from.width;
      expect(next, words).toEqual({ view: zoomTo(known, withoutPick(clicked), to * times), times });
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(20);
  });

  /** Where the middle of something lies, or its place on a ground. */
  function placeOf(id: Id, date: ExactDate): Vector {
    const place = placeOnGround(world, id);
    return place ? onGround(world, id, place, date) : middleOf(world, id, date);
  }

  /** The ball that lies in the middle of something which is none itself, however deep. */
  function ballInMiddle(id: Id, { date }: View): Id | undefined {
    if (ballOf(world, id, date)) return undefined;
    const middle = middleOf(world, id, date);
    return world.things.find((thing) => {
      const { about, state } = aboutAt(world, thing.id, date);
      if (state !== 'there' || about !== thing.id || !ballOf(world, about, date)) return false;
      return isIn(thing.id, id) && toNumber(lengthOf(subtract(middleOf(world, about, date), middle))) === 0;
    })?.id;
  }

  function isIn(id: Id, other: Id): boolean {
    const parent = world.things.find((thing) => thing.id === id)?.parent;
    return parent !== undefined && (parent === other || isIn(parent, other));
  }

  test('where nothing is picked it goes to the ball in the middle of a system, as that comes in front', () => {
    const lots = lotsOf(world, 1602n);
    const count = { 'over the join': 0, 'close already': 0, 'not yet': 0, none: 0 };
    for (let at = 0; at < 2000; at += 1) {
      const from: View = lots.view();
      const { about } = aboutAt(world, from.chosen, from.date);
      const ball = about === from.chosen ? ballInMiddle(about, from) : undefined;
      const join = groundJoin.atRadii * ((ball && ballOf(world, ball, from.date)?.radius) || 0);
      const to = Math.max((ball && lots.isSo() ? join : from.width) * lots.between(0.3, 1.2), smallest);
      if (to >= from.width) continue;
      const words = `to ${to} from ${JSON.stringify(from)}`;
      const next = stepIn(known, from, to);
      if (to >= join) {
        expect(next, words).toEqual({ view: zoomTo(known, from, to), times: 1 });
        count[ball ? 'not yet' : 'none'] += 1;
        continue;
      }
      expect(next?.view.chosen, words).toBe(ball);
      if (from.width < join) {
        count['close already'] += 1;
        continue;
      }
      count['over the join'] += 1;
      // Nothing jumps where it goes over, and it does not matter how many steps lead there.
      const inside = join * (1 - 1e-12);
      const over = made(stepIn(known, from, inside));
      expect(pixelsApart(world, made(zoomTo(known, from, join)), over.view), words).toBeLessThan(JUMP);
      const half = made(stepIn(known, from, Math.sqrt(from.width * to)));
      const again = made(stepIn(known, half.view, to * half.times));
      expect(half.times * again.times, words).toBeCloseTo(made(next).times, 12);
      expect(again.view.width / made(next).view.width, words).toBeCloseTo(1, 12);
      expect(pixelsApart(world, again.view, made(next).view), words).toBeLessThan(JUMP);
    }
    for (const [what, times] of Object.entries(count))
      expect(times, what).toBeGreaterThan(name === 'one' ? 5 : -1);
  });

  test('it waits where a page is missing that says what the view is about', () => {
    const lots = lotsOf(world, 1603n);
    const nothing = { ...known, thing: () => undefined, outside: () => undefined };
    const from: View = { ...lots.view(), picked: lots.thing() };
    expect(stepIn(nothing, from, from.width / 2)).toBeUndefined();
  });
});
