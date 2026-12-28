import { describe, expect, test } from 'vitest';
import type { View } from '../../contract/view.ts';
import { turnBy } from '../../engine/brain/hand.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import { goTo, type Moved, type PlaceTakenUp, placeAfter, runTo } from '../../engine/brain/time.ts';
import type { Known } from '../../engine/plan/known.ts';
import { aboutAt } from '../oracles/about.ts';
import { dated, zoomed } from '../oracles/moves.ts';
import { frameOf, joinOf } from '../oracles/pin.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { JUMP, pixelsApart } from './apart.ts';
import { answered, blockOf, dateTo, knownIn, made } from './known.ts';
import { lotsOf, WINDOW } from './views.ts';

/*
 * What a move does while a page that it needs is not here. It gives nothing, and whoever asked for it makes it once the
 * page has come. So a move is the same however late the pages come, and none sets a pair of angles without knowing what
 * the view is about.
 */

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  /** Before the first page has come, nothing is known of any thing. */
  const nothing: Known = {
    ...known,
    thing: () => undefined,
    outside: () => undefined,
    children: () => undefined,
    tiles: () => undefined,
  };

  test('before the first page of a view is here, no move changes anything of it', () => {
    const lots = lotsOf(world, 21n);
    for (let at = 0; at < 300; at += 1) {
      const view = { ...lots.view(), pace: { days: 1, nanoseconds: 0 } };
      const [width, date] = [lots.width(view.chosen), lots.date()];
      expect(zoomTo(nothing, view, width)).toBeUndefined();
      expect(turnBy(nothing, view, WINDOW, [0.1, 0.1])).toBe(view);
      const isStill = date.day === view.date.day && date.nanoseconds === view.date.nanoseconds;
      expect(goTo(nothing, view, date)).toEqual(isStill ? { view } : undefined);
      const run = { from: { ...world.release.start }, pictures: 60, aSecond: 60 };
      expect(runTo(nothing, { ...view, date: world.release.present }, run)).toBeUndefined();
      const id = lots.thing();
      expect(choose(nothing, view, id)).toBe(id === view.chosen ? view : undefined);
    }
  });

  test('a link that is zoomed out of before its first page, and into again after it, shows the same place', () => {
    const lots = lotsOf(world, 22n);
    let count = 0;
    for (let at = 0; at < 600; at += 1) {
      const { away: _a, kept: _k, ...rest } = lots.viewOfGround();
      // As soon as somebody has dragged the ground, or the globe has turned, the two pairs of a link differ.
      const angles = { stars: lots.side(), ground: lots.side() };
      const link: View = { ...rest, pin: { follows: 'body' }, angles };
      if (frameOf(world, link) !== 'ground' || aboutAt(world, link.chosen, link.date).state !== 'there')
        continue;
      const out = joinOf(world, link) * 1.5;
      // The door makes the move once the page is here.
      const there = zoomTo(nothing, link, out) ?? (zoomTo(known, link, out) as View);
      const back = zoomTo(known, there, link.width) as View;
      expect(pixelsApart(world, link, back), JSON.stringify(link)).toBeLessThan(2 * JUMP);
      count += 1;
    }
    expect(count).toBeGreaterThan(100);
  });

  test('with the page of a thing just clicked still on its way, a move is the one that it is with that page, or none', () => {
    const lots = lotsOf(world, 23n);
    const count = { made: 0, none: 0, zoomed: 0 };
    for (let at = 0; at < 1500; at += 1) {
      const { away: _a, kept: _k, ...any } = lots.isSo() ? lots.viewOfGround() : lots.view();
      const view: View = { ...any, pin: { follows: 'body' } };
      if (aboutAt(world, view.chosen, view.date).state !== 'there') continue;
      // Its outside is on the page of its parent. What stands in for it is on its own.
      const without: Known = {
        ...known,
        thing: (id) => (id === view.chosen ? undefined : known.thing(id)),
      };
      const words = JSON.stringify(view);
      const width = lots.width(view.chosen);
      expect(zoomTo(without, view, width), words).toEqual(zoomTo(known, view, width));
      count.zoomed += 1;
      const date = lots.date(view.chosen);
      const moved = goTo(without, view, date);
      if (moved) expect(moved, words).toEqual(goTo(known, view, date));
      // While the thing is there, the page of its parent is enough.
      const isThere = aboutAt(world, view.chosen, date).state === 'there';
      expect(moved !== undefined, words).toBe(isThere);
      if (isThere) {
        count.made += 1;
        continue;
      }
      count.none += 1;
      // Once the page is here, the date goes there and comes back to the same picture.
      const back = dateTo(known, world, dateTo(known, world, view, date), view.date);
      expect(pixelsApart(world, view, back), words).toBeLessThan(JUMP);
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(100);
  });

  test('an answer about a plate that comes while no page is here changes nothing, and holds once it is given again', () => {
    const lots = lotsOf(world, 24n);
    let count = 0;
    for (let at = 0; at < 1500; at += 1) {
      const { away: _a, kept: _k, ...any } = lots.viewOfGround();
      const view: View = { ...any, pin: { follows: 'body' } };
      const moved = goTo(known, view, lots.date(view.chosen));
      if (!moved?.takenUp) continue;
      const words = JSON.stringify(view);
      const early = answered(nothing, world, moved);
      expect(early, words).toBe(moved.view);
      const again = answered(known, world, { ...moved, view: early });
      expect(pixelsApart(world, again, dated(world, view, moved.view.date)), words).toBeLessThan(JUMP);
      if (again.pin.rides) count += 1;
    }
    expect(count).toBeGreaterThan(30);
  });

  test('an answer about a plate that comes after more dates and zooms gives the view that it would have given at once', () => {
    const lots = lotsOf(world, 25n);
    const count = { onPlate: 0, turnedBack: 0 };
    for (let at = 0; at < 1500; at += 1) {
      const { away: _a, kept: _k, ...any } = lots.viewOfGround();
      const view: View = { ...any, pin: { follows: 'body' } };
      let [soon, late]: [View, View] = [view, view];
      let place: PlaceTakenUp | undefined;
      const way: unknown[] = [view];
      for (let step = 0; step < 4; step += 1) {
        const date = lots.date(view.chosen);
        soon = dated(world, soon, date);
        const moved: Moved = made(goTo(known, late, date));
        place = placeAfter(place, late, moved);
        late = moved.view;
        // A zoom over the join would let go of the place.
        const [width, join] = [late.width * 2 ** lots.between(-2, 2), joinOf(world, late)];
        if (width < join === late.width < join) {
          [soon, late] = [zoomed(world, soon, width), made(zoomTo(known, late, width))];
        }
        way.push([date, late.width]);
        if (!place) continue;
        const then = answered(known, world, { view: late, takenUp: place });
        const words = JSON.stringify(way);
        expect(pixelsApart(world, then, soon), words).toBeLessThan(JUMP);
        expect(then.pin, words).toEqual(soon.pin);
        if (then.pin.rides) count.onPlate += 1;
        if ((place.from?.length ?? 0) > 1) count.turnedBack += 1;
      }
    }
    expect(count.onPlate).toBeGreaterThan(100);
    expect(count.turnedBack).toBeGreaterThan(100);
  });
});
