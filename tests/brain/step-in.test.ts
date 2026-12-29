import { describe, expect, test } from 'vitest';
import type { View } from '../../contract/view.ts';
import { choose, stepIn, withoutPick, zoomTo } from '../../engine/brain/moves.ts';
import { insideOf, isNear, zoomedInside } from '../oracles/inside.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { JUMP, pixelsApart } from './apart.ts';
import { blockOf, knownIn, made } from './known.ts';
import { lotsOf } from './views.ts';

/* What a step in goes to, by decision notes D-0091 and D-0245. */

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
      const isIt = isNear(world, from, picked);
      count[isIt ? 'near' : 'far'] += 1;
      if (!isIt) {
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

  test('where nothing is picked it goes to what is inside: a ball in the middle, or what the first view is about', () => {
    const lots = lotsOf(world, 1602n);
    const count = {
      'to a ball': 0,
      'to one that is close already': 0,
      'to the first': 0,
      'not yet': 0,
      'to nothing': 0,
    };
    for (let at = 0; at < 2000; at += 1) {
      const from: View = lots.view();
      const inside = insideOf(world, from);
      const isBall = inside !== undefined && Number.isFinite(inside.width);
      const join = inside?.width ?? 0;
      const to = Math.max((isBall && lots.isSo() ? join : from.width) * lots.between(0.3, 1.2), smallest);
      if (to >= from.width) continue;
      const words = `to ${to} from ${JSON.stringify(from)}`;
      const next = stepIn(known, from, to);
      if (to >= join) {
        expect(next, words).toEqual({ view: zoomTo(known, from, to), times: 1 });
        count[inside ? 'not yet' : 'to nothing'] += 1;
        continue;
      }
      expect(next?.view.chosen, words).toBe(inside?.thing);
      if (from.width < join && isBall) {
        count['to one that is close already'] += 1;
        continue;
      }
      // What a click left over may be hundreds of widths deep. The last digits of that can be seen.
      if (Math.hypot(...(from.away?.by ?? [0])) > 10) continue;
      expect(pixelsApart(world, made(next).view, zoomedInside(world, from, to)), words).toBeLessThan(JUMP);
      count[isBall ? 'to a ball' : 'to the first'] += 1;
      // Nothing jumps where it goes over, and it does not matter how many steps lead there.
      const over = isBall ? made(zoomTo(known, from, join)) : from;
      const first = made(stepIn(known, from, over.width * (1 - 1e-12)));
      expect(pixelsApart(world, over, first.view), words).toBeLessThan(JUMP);
      const half = made(stepIn(known, from, Math.sqrt(from.width * to)));
      const again = made(stepIn(known, half.view, to * half.times));
      expect(half.times * again.times, words).toBeCloseTo(made(next).times, 12);
      expect(again.view.width / made(next).view.width, words).toBeCloseTo(1, 12);
      expect(pixelsApart(world, again.view, made(next).view), words).toBeLessThan(JUMP);
    }
    // In the middle of the second world lie two stars that go round each other, and no ball.
    for (const [what, times] of Object.entries(count)) {
      expect(times, what).toBeGreaterThan(
        name === 'one' || what.endsWith('first') || what.endsWith('nothing') ? 5 : -1,
      );
    }
  });

  test('it waits where a page is missing that says what the view is about', () => {
    const lots = lotsOf(world, 1603n);
    const nothing = { ...known, thing: () => undefined, outside: () => undefined };
    const from: View = { ...lots.view(), picked: lots.thing() };
    expect(stepIn(nothing, from, from.width / 2)).toBeUndefined();
  });
});
