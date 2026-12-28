import { describe, expect, test } from 'vitest';
import { linkOf, readLink } from '../../contract/link.ts';
import type { Id } from '../../contract/names.ts';
import { isStill } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { turnBy } from '../../engine/brain/hand.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import { isSettled, type Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { placeOnGround } from '../oracles/ground.ts';
import { widestOn } from '../oracles/growth.ts';
import { frameOf, joinOf } from '../oracles/pin.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, dateTo, type Held, knownIn, NOTHING_HELD, withAll, wordOf } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * Gate 1: a settled picture follows from the view and the window alone. One view is reached by three routes. Each of
 * them has shown other pictures on its way, and has held and lost other pages. The plans at its end are equal field by
 * field.
 */

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const { present } = world.release;
  const block = blockOf(world);
  /** All of it, held at once. */
  const known = knownIn(block);

  /** Where a person is on a route, and what the line has brought until then. */
  interface Stop {
    readonly view: View;
    readonly held: Held;
  }

  /** One thing that a person does. The page of a thing from a list has to come before it can be chosen. */
  function step({ view, held }: Stop, does: (known: Known, view: View) => View | undefined): Stop {
    const next = does(knownIn(block, held), view);
    if (next) return { view: next, held };
    throw new Error(`Nothing came of a step from ${JSON.stringify(view)}`);
  }

  function chosenFromList({ view, held }: Stop, of: Id): Stop {
    const page = { release: world.release.name, holds: 'thing', of } as const;
    const directory = new Set([...held.directory, wordOf(page)]);
    return step({ view, held: { ...held, directory } }, (known, view) => choose(known, view, of));
  }

  /** Waits until everything has come that a picture asks for. */
  function settled({ view, held }: Stop): { readonly plan: Plan; readonly stop: Stop } {
    let now = held;
    for (let answer = 0; answer < 8; answer += 1) {
      const plan = planOf(knownIn(block, now), view, WINDOW);
      if (isSettled(plan)) return { plan, stop: { view, held: now } };
      now = withAll(now, plan.needs);
    }
    throw new Error(`After eight answers this view asks for more: ${JSON.stringify(view)}`);
  }

  /** Looks at a picture, and forgets some of what it does not rest on, as the fixed room does. */
  function lookedAt(stop: Stop, lots: Lots): Stop {
    const { plan, stop: now } = settled(stop);
    const rests = new Set<string>([...plan.restsOn.pages, ...plan.restsOn.directory.map(wordOf)]);
    const kept = (page: string) => rests.has(page) || !lots.isSo(3);
    const { pages, directory } = now.held;
    return {
      view: now.view,
      held: { pages: new Set([...pages].filter(kept)), directory: new Set([...directory].filter(kept)) },
    };
  }

  /**
   * So many times as wide, or as narrow where the ruler ends before that on the date. So far from the width of a click,
   * nothing of it counts. A zoom over a join may leave a turn over itself, and then it goes on, further each time.
   */
  function farAway(stop: Stop, times = 32): Stop {
    const { width, chosen, date } = stop.view;
    const far = width * times <= widestOn(world, chosen, date) ? width * times : width / times;
    const there = step(stop, (known, view) => zoomTo(known, view, far));
    return there.view.away || there.view.kept ? farAway(there, times * times) : there;
  }

  /** A view to come to, with a pair of angles for each frame. */
  interface Target {
    readonly view: View;
    /** On a chosen thing on the ground the eye stands over that thing, and no side is left to choose. */
    readonly isOver: boolean;
  }

  function anyTarget(lots: Lots): Target {
    const { away: _a, kept: _k, ...any } = lots.isSo(3) ? lots.viewOfGround() : lots.view();
    const { chosen } = any;
    const date = lots.isSo(4) ? present : any.date;
    const { about } = aboutAt(world, chosen, date);
    const at = placeOnGround(world, about) && world.things.find(({ id }) => id === about)?.parent;
    const radii = world.parts.flatMap((part) => {
      return part.kind === 'body' && part.of === at ? part.phases.map(({ radius }) => radius) : [];
    });
    const join = limits.pictures.groundJoin.atRadii * Math.min(...radii);
    // The eye goes over the ground to such a thing, and comes there at a 16th of the join.
    const width =
      at && any.width < join * 2 ? Math.min(any.width, join / limits.pictures.leftOver.times) : any.width;
    const day = () => 10 ** lots.between(-2, 8) * lots.oneOf([1, -1]);
    const pace = lots.isSo(4) ? { days: Math.trunc(day()), nanoseconds: 0 } : any.pace;
    const view: View = { ...any, angles: { ground: lots.side(), ...any.angles }, date, width, pace };
    const isOver = at !== undefined && frameOf(world, view) === 'ground';
    // The pin holds a place only where the body itself is what one looks at.
    return { view: isOver ? { ...view, pin: { follows: 'body' } } : view, isOver };
  }

  /** Some view of another thing. It may still have something left over of a click. */
  function elsewhere({ view: { chosen, layers, marks, pace } }: Target, lots: Lots): Stop {
    for (;;) {
      const view = lots.view();
      if (view.chosen !== chosen) return { view: { ...view, layers, marks, pace }, held: NOTHING_HELD };
    }
  }

  /**
   * The eye on the side from which a target is seen in a frame, and the pin on the place under it if the target has it so.
   * Drags bring it there, and this sets the last digits, which no hand can do. The place under the eye lies as high as
   * that of the target.
   */
  function turned({ view, held }: Stop, { view: { pin, angles } }: Target): Stop {
    const frame = frameOf(world, view);
    const { height: _h, ...pairs } = view.angles;
    const { height } = frame === 'ground' ? angles : view.angles;
    const turned = { ...pairs, [frame]: angles[frame], ...(height !== undefined && { height }) };
    return { view: { ...view, pin, angles: turned }, held };
  }

  /** So far out that nothing is left of a click, nor of a join. There among the stars the eye goes to the side of the target. */
  function outside(stop: Stop, target: Target): Stop {
    const far = farAway(stop);
    const join = joinOf(world, far.view);
    const isOut = far.view.width >= join;
    return turned(isOut ? far : step(far, (known, view) => zoomTo(known, view, 32 * join)), target);
  }

  /** From some other view to a target: first the way through the world and then the date, or first the date. */
  function route(target: Target, isDateFirst: boolean, lots: Lots): Plan {
    const { view: to, isOver } = target;
    const dated = (stop: Stop) => step(stop, (known, view) => dateTo(known, world, view, to.date));
    const over = (stop: Stop) => (isOver ? stop : turned(stop, target));
    let stop = chosenFromList(lookedAt(elsewhere(target, lots), lots), to.chosen);
    if (isDateFirst) stop = lookedAt(dated(stop), lots);
    // A drag may let go of a thing on the ground, and then that is chosen from a list again.
    stop = step(stop, (known, view) => {
      return turnBy(known, view, WINDOW, [lots.between(-1, 1), lots.between(-1, 1)]);
    });
    if (stop.view.chosen !== to.chosen) stop = chosenFromList(stop, to.chosen);
    stop = lookedAt(outside(stop, target), lots);
    stop = step(stop, (known, view) => zoomTo(known, view, to.width));
    // Right over a pole, a zoom over a join may leave a turn over. Then the way comes from the other side of that join.
    if (stop.view.away) stop = step(farAway(stop, 1 / 32), (known, view) => zoomTo(known, view, to.width));
    if (!isDateFirst) {
      stop = dated(lookedAt(over(stop), lots));
      // On the date that it comes from the ruler may have ended before the target, and then the zoom goes on from here.
      if (stop.view.width !== to.width) stop = step(stop, (known, view) => zoomTo(known, view, to.width));
    }
    // The ground may have carried the eye along with the date, and here it goes back to its side.
    return settled(over(stop)).plan;
  }

  test('three routes to 1,000 random views give plans that are equal field by field', () => {
    const lots = lotsOf(world, 31n);
    const count = { globe: 0, stars: 0, pace: 0, 'something else': 0, 'on the ground': 0 };
    for (let at = 0; at < 1000; at += 1) {
      const target = anyTarget(lots);
      const { view, isOver } = target;
      const plan = planOf(known, view, WINDOW);
      const words = JSON.stringify(view);
      // A link opens on a still, with nothing held at all.
      const { value: opened } = readLink(linkOf(view));
      if (!opened) throw new Error(`No view comes back from the link of ${words}`);
      const byLink = settled({ view: { ...opened, pace: view.pace }, held: NOTHING_HELD }).plan;
      expect(byLink, words).toEqual(plan);
      expect(route(target, false, lots), words).toEqual(plan);
      expect(route(target, true, lots), words).toEqual(plan);
      if (plan.globes.length > 0) count.globe += 1;
      if (plan.eye?.frame === 'stars') count.stars += 1;
      if (!isStill(view.pace)) count.pace += 1;
      if (plan.chosen.state !== 'there') count['something else'] += 1;
      if (isOver) count['on the ground'] += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(25);
  });

  test('a view with a click still left over, or a place in the middle, opens from its link as it was', () => {
    const lots = lotsOf(world, 32n);
    const count = { away: 0, kept: 0, place: 0, globe: 0 };
    for (let at = 0; at < 1000; at += 1) {
      const view = lots.isSo(3) ? lots.viewOfGround() : lots.view();
      const { value: opened } = readLink(linkOf(view));
      if (!opened) throw new Error(`No view comes back from the link of ${JSON.stringify(view)}`);
      const plan = planOf(known, view, WINDOW);
      expect(settled({ view: opened, held: NOTHING_HELD }).plan, JSON.stringify(view)).toEqual(plan);
      if (view.away) count.away += 1;
      if (view.pin.follows === 'place') count.place += 1;
      if (view.kept) count.kept += 1;
      if (plan.globes.length > 0) count.globe += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(50);
  });

  test('a plan is the same whichever page has told of its things before', () => {
    const lots = lotsOf(world, 33n);
    const used = knownIn(blockOf(world));
    for (const { id } of world.things) {
      // While the page of a thing is missing, others tell what it is, and each has a record of its own.
      const byOthers = { ...used, thing: (of: Id) => (of === id ? undefined : used.thing(of)) };
      planOf(byOthers, lots.viewOf(id), WINDOW);
    }
    const fresh = knownIn(blockOf(world));
    for (let at = 0; at < 300; at += 1) {
      const view = lots.view();
      expect(planOf(used, view, WINDOW), JSON.stringify(view)).toEqual(planOf(fresh, view, WINDOW));
    }
  });
});
