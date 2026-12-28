import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { addSpan, compareDates, spanBetween, spanOf } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { turnBy } from '../../engine/brain/hand.ts';
import { choose, zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { type PlaceTakenUp, runTo } from '../../engine/brain/time.ts';
import { aboutAt } from '../oracles/about.ts';
import { placeOnGround } from '../oracles/ground.ts';
import { frameOf, groundOf, joinOf, lengthOf } from '../oracles/pin.ts';
import { carried, plateUnder } from '../oracles/plates.ts';
import { toNumber } from '../oracles/precise.ts';
import { isPole, type Side, side, wayTo } from '../oracles/sides.ts';
import { inOne } from '../oracles/time.ts';
import { subtract } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { JUMP, pixelsApart } from './apart.ts';
import { answered, blockOf, dateTo, knownIn } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * What another date does to a view, and a run of the date. What is chosen stays, and so does the place under the eye.
 * The two sides of an instant are tested in `moves.test.ts`, and who stands in for whom in `lost.test.ts`.
 */

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const { start, present } = world.release;

  /** Every sort of pin that a view of a thing can have. */
  function pinsOf(chosen: Id): View['pin'][] {
    const maps = world.parts.filter((part) => part.kind === 'map on a globe' && part.of === chosen);
    const plates = maps.flatMap((map) => (map.kind === 'map on a globe' ? map.plates : []));
    const places = plates.map(({ name }): View['pin'] => ({ follows: 'place', rides: name }));
    return [{ follows: 'body' }, { follows: 'place' }, ...places];
  }

  /**
   * Right over a pole, a pair says which way is up as well. The pair of another frame may not be able to say that: the one
   * on a plate, or the one on something that stands in and has poles of its own. So where the date brings that frame in
   * front, the way there and back may turn the picture round its middle. Decision note D-0025 says so.
   */
  function losesItsTop(view: View): boolean {
    const { chosen, pin, date, angles } = view;
    const inFront = frameOf(world, view);
    const isAnother = inFront === 'ground' && aboutAt(world, chosen, date).about !== chosen;
    return Math.abs(angles[inFront]?.[1] ?? 0) === 90 && (isAnother || pin.rides !== undefined);
  }

  test('another date and back gives the same picture, for every thing and each sort of pin, with something left over or not', () => {
    const lots = lotsOf(world, 61n);
    let left = 0;
    for (const { id } of world.things) {
      for (const pin of pinsOf(id)) {
        for (let at = 0; at < 70; at += 1) {
          const any = lots.viewOf(id);
          const view: View = { ...any, pin, angles: { ground: lots.side(), ...any.angles } };
          if (losesItsTop(view)) continue;
          const there = dateTo(known, world, view, lots.date(id));
          const back = dateTo(known, world, there, view.date);
          const words = `${JSON.stringify(view)} by way of ${JSON.stringify(there)} to ${JSON.stringify(back)}`;
          expect(pixelsApart(world, view, back), words).toBeLessThan(JUMP);
          if (view.away) left += 1;
        }
      }
    }
    expect(left).toBeGreaterThan(100);
  });

  /** A pace in either direction, slow or fast. */
  function anyPace(lots: Lots, most: number): View['pace'] {
    return { days: Math.trunc(10 ** lots.between(0, most)) * lots.oneOf([1, -1]), nanoseconds: 0 };
  }

  /** A view with the ground of its chosen body in front, whose pin follows that body. */
  function overGround(lots: Lots): View {
    for (;;) {
      const { away: _a, kept: _k, ...view } = lots.viewOfGround();
      const isOver = frameOf(world, view) === 'ground' && !placeOnGround(world, view.chosen);
      if (isOver) return { ...view, pin: { follows: 'body' }, pace: anyPace(lots, 11.5) };
    }
  }

  test('while the date runs, the place under the eye stays there, with the plate that carries it', () => {
    const lots = lotsOf(world, 62n);
    const count = { 'on a plate': 0, 'on none': 0 };
    for (let at = 0; at < 300; at += 1) {
      const view = overGround(lots);
      const { body } = groundOf(world, view) ?? { body: view.chosen };
      const place = side(planOf(known, view, WINDOW).eye?.from ?? [0, 0]);
      // Right over a pole it is the pole that stays there, and no plate carries that.
      const plate = isPole(place) ? undefined : plateUnder(world, body, place, view.date);
      const rock = carried(world, body, place, plate, view.date, 'back');
      let now = view;
      for (let pictures = 1; pictures <= 300; pictures *= 3) {
        now = answered(known, world, runTo(known, now, { from: now.date, pictures, aSecond: 60 }));
        if (frameOf(world, now) !== 'ground') break;
        const under = side(planOf(known, now, WINDOW).eye?.from ?? [0, 0]);
        const expected = carried(world, body, rock, plate, now.date);
        expect(degreesApart(under, expected), JSON.stringify([view, now])).toBeLessThan(1e-9);
        if (compareDates(now.date, view.date) !== 0) count[plate ? 'on a plate' : 'on none'] += 1;
      }
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(50);
  });

  test('so does a thing that was clicked: it keeps its distance from the middle, on a plate as well', () => {
    const lots = lotsOf(world, 63n);
    const onGround = world.things.filter(({ id }) => placeOnGround(world, id)?.plate);
    let [clicks, moved] = [0, 0];
    for (let at = 0; at < 3000 && clicks < 60; at += 1) {
      const { id, life } = lots.oneOf(onGround);
      const { days } = spanBetween(life.start.date, life.end?.date ?? present);
      const date = addSpan(life.start.date, { days: lots.whole(0, days), nanoseconds: 0 });
      const view = { ...overGround(lots), date };
      const next = frameOf(world, view) === 'ground' ? choose(known, view, id) : undefined;
      const first = next && distanceOf(next);
      if (!next || first === undefined || first > 1) continue;
      clicks += 1;
      for (const share of [0.1, 0.5, 1]) {
        const other = lots.isSo() ? life.start.date : addSpan(life.end?.date ?? present, spanOf(-1n));
        const by = spanBetween(date, other);
        const then = addSpan(date, { days: Math.trunc(by.days * share), nanoseconds: 0 });
        const now = dateTo(known, world, next, then);
        expect(distanceOf(now), JSON.stringify([next, now])).toBeCloseTo(first, 9);
        moved += 1;
      }
    }
    expect(moved).toBeGreaterThan(100);
  });

  /** How far the middle of the chosen thing lies from that of the picture, in widths of it. */
  function distanceOf(view: View): number | undefined {
    const { at } = planOf(known, view, WINDOW).chosen;
    return at && Math.hypot(at[0], at[1]);
  }

  test('an answer about the plate that comes 100 pictures late ends in the same view as one that comes at once', () => {
    const lots = lotsOf(world, 64n);
    const count = { asked: 0, answered: 0, zoomed: 0 };
    for (let at = 0; at < 800; at += 1) {
      const view = lots.isSo(4) ? { ...lots.view(), pace: anyPace(lots, 11.5) } : overGround(lots);
      let [soon, late] = [view, view];
      let question: PlaceTakenUp | undefined;
      for (let picture = 0; picture < 100; picture += 1) {
        const run = (now: View) => runTo(known, now, { from: now.date, pictures: 1, aSecond: 60 });
        soon = answered(known, world, run(soon));
        const moved = run(late);
        [late, question] = [moved.view, moved.takenUp ?? question];
        // A zoom in between changes nothing of it, as long as it does not go over the join.
        const width = late.width * 2 ** lots.between(-0.3, 0.3);
        if (!lots.isSo(10) || frameOf(world, { ...late, width }) !== frameOf(world, late)) continue;
        [soon, late] = [soon, late].map((now) => zoomTo(known, now, width)) as [View, View];
        count.zoomed += 1;
      }
      const then = question ? answered(known, world, { view: late, takenUp: question }) : late;
      expect(then, JSON.stringify([view, late, soon])).toEqual(soon);
      if (question) count.asked += 1;
      if (then !== late) count.answered += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(20);
  });

  test('once the pin has let go of its place, an answer about that changes nothing', () => {
    const lots = lotsOf(world, 66n);
    let count = 0;
    for (let at = 0; at < 300; at += 1) {
      const view = overGround(lots);
      const { view: now, takenUp } = runTo(known, view, { from: view.date, pictures: 30, aSecond: 60 });
      if (!takenUp || frameOf(world, now) !== 'ground') continue;
      const after = lots.oneOf([
        () => choose(known, now, lots.thing()),
        () => turnBy(known, now, WINDOW, [0.1, 0.05]),
        () => zoomTo(known, now, 1.01 * joinOf(world, now)),
      ])();
      // A click on what is chosen already is none.
      if (!after || after === now) continue;
      expect(after.pin).toEqual({ follows: 'body' });
      expect(answered(known, world, { view: after, takenUp })).toBe(after);
      count += 1;
    }
    expect(count).toBeGreaterThan(50);
  });

  test('a run of the date comes to the same picture by picture as at once, and is over at either end', () => {
    const lots = lotsOf(world, 65n);
    let over = 0;
    for (let at = 0; at < 200; at += 1) {
      const view = { ...(lots.isSo() ? overGround(lots) : lots.view()), pace: anyPace(lots, 12.5) };
      const aSecond = lots.oneOf([24, 60, 120]);
      let now = view;
      for (let pictures = 1; pictures <= 60; pictures += 1) {
        const moved = runTo(known, now, { from: view.date, pictures, aSecond });
        now = answered(known, world, moved);
        if (now.pace.days === 0) break;
      }
      const isOver = compareDates(now.date, start) === 0 || compareDates(now.date, present) === 0;
      expect(now.pace, JSON.stringify(view)).toEqual(isOver ? STILL : view.pace);
      if (isOver) over += 1;
      const atOnce = dateTo(known, world, view, now.date);
      expect({ ...now, pace: view.pace }, JSON.stringify(view)).toEqual(atOnce);
      const covered = (inOne(view.pace) * 60n) / BigInt(aSecond);
      if (!isOver) expect(inOne(now.date) - inOne(view.date)).toBe(covered);
    }
    expect(over).toBeGreaterThan(10);
  });
});

/** How far two places on a globe lie apart, in degrees. */
function degreesApart(place: Side, other: Side): number {
  return (toNumber(lengthOf(subtract(wayTo(place), wayTo(other)))) * 180) / Math.PI;
}
