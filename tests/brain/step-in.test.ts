import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { addSpan } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { choose, stepIn, withoutPick, zoomTo } from '../../engine/brain/moves.ts';
import { goTo } from '../../engine/brain/time.ts';
import { homeAt, insideOf, isNear, zoomedInside } from '../oracles/inside.ts';
import { type TinyWorld, tinyWorld, WORLDS, withReach } from '../worlds/worlds.ts';
import { JUMP, pixelsApart } from './apart.ts';
import { blockOf, knownIn, made } from './known.ts';
import { lotsOf } from './views.ts';

/* What a step in goes to, by decision notes D-0091 and D-0245. */

/** The town in each tiny world. It lies on the ball of the first view, and nobody has said how far it reaches. */
const TOWNS: Readonly<Record<TinyWorld, Id>> = { one: 'block:one/town', two: 'block:two/เมือง' };

/** A tiny world whose first view leads into a town. In the second one that town lies on a pole, and went under long ago. */
function withTown(name: TinyWorld): World {
  const { release, ...world } = withReach(tinyWorld(name), TOWNS[name], 2e4);
  const { firstView } = release;
  const date = name === 'one' ? firstView.date : { day: -250_000, nanoseconds: 0 };
  return { ...world, release: { ...release, firstView: { ...firstView, date } } };
}

/** Each tiny world as it is, and with a town that a zoom in can lead into. */
const ALL = WORLDS.flatMap((name) => [
  { name, hasTown: false, words: name, world: tinyWorld(name) },
  { name, hasTown: true, words: `${name} with a town to go into`, world: withTown(name) },
]);

describe.each(ALL)('tiny world $words', { timeout: 60_000 }, ({ name, hasTown, world }) => {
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

  test('where nothing is picked it goes to what is inside: a ball in the middle, or home', () => {
    const lots = lotsOf(world, 1602n);
    const count = {
      'to a ball': 0,
      'to one that is close already': 0,
      home: 0,
      'home from the ball': 0,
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
      const isFromBall = from.chosen === world.release.firstView.chosen;
      count[isBall ? 'to a ball' : isFromBall ? 'home from the ball' : 'home'] += 1;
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
    const { home, 'home from the ball': fromBall, 'to nothing': toNothing, ...others } = count;
    for (const times of [home, toNothing]) expect(times).toBeGreaterThan(5);
    if (name === 'one')
      for (const [what, times] of Object.entries(others)) expect(times, what).toBeGreaterThan(5);
    if (hasTown) expect(fromBall).toBeGreaterThan(5);
    else expect(fromBall).toBe(0);
  });

  test('who goes far out from a place and comes in again is over that place, and on another date at home', () => {
    const lots = lotsOf(world, 1604n);
    const { firstView, start } = world.release;
    const { chosen } = firstView;
    const count = { again: 0, home: 0, 'no town yet': 0 };
    for (let at = 0; at < 300; at += 1) {
      const date = lots.date(chosen);
      const { away: _, ...from }: View = {
        ...firstView,
        angles: { stars: lots.side(), ground: lots.side() },
        date,
        width: firstView.width * 2 ** lots.between(-3, 1),
      };
      const out = zoomTo(known, from, firstView.width * lots.between(20, 1000));
      const back = out && stepIn(known, out, from.width);
      const words = JSON.stringify(from);
      expect(back?.view.chosen, words).toBe(chosen);
      expect(back?.view.angles.ground, words).toEqual(from.angles.ground);
      count.again += 1;
      const near = addSpan(firstView.date, { days: -lots.whole(1, 1000), nanoseconds: 0 });
      const other = lots.isSo() ? near : lots.isSo() ? start : lots.date(chosen);
      const later = out && goTo(known, out, other)?.view;
      const home = later && stepIn(known, later, from.width);
      const goal = insideOf(world, later ?? from)?.thing ?? chosen;
      expect(home?.view.chosen, words).toBe(goal);
      if (goal !== chosen) count.home += 1;
      else if (homeAt(world, other) === chosen) count['no town yet'] += 1;
    }
    expect(count.again).toBe(300);
    if (hasTown) expect(count.home).toBeGreaterThan(50);
    expect(count['no town yet']).toBeGreaterThan(20);
  });

  test('it waits where a page is missing that says what the view is about', () => {
    const lots = lotsOf(world, 1603n);
    const nothing = { ...known, thing: () => undefined, outside: () => undefined };
    const from: View = { ...lots.view(), picked: lots.thing() };
    expect(stepIn(nothing, from, from.width / 2)).toBeUndefined();
  });
});
