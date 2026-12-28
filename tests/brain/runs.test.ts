import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { addSpan, compareDates, spanBetween, spanOf } from '../../contract/time/dates.ts';
import { isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { turnBy } from '../../engine/brain/hand.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { goTo, type PlaceTakenUp, runTo } from '../../engine/brain/time.ts';
import { aboutAt } from '../oracles/about.ts';
import { placeOnGround } from '../oracles/ground.ts';
import { dated } from '../oracles/moves.ts';
import { frameOf, groundOf, joinOf, lengthOf } from '../oracles/pin.ts';
import { carried, plateUnder } from '../oracles/plates.ts';
import { toNumber } from '../oracles/precise.ts';
import { isPole, type Side, side, wayTo } from '../oracles/sides.ts';
import { inOne } from '../oracles/time.ts';
import { subtract } from '../oracles/vectors.ts';
import { materialsOf, tinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';
import { apartFromAbove, JUMP, pixelsApart } from './apart.ts';
import { answered, blockOf, dateTo, knownIn, made, widthTo } from './known.ts';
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
  function anyPace(lots: Lots, most: number): Pace {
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
        now = answered(known, world, made(runTo(known, now, { from: now.date, pictures, aSecond: 60 })));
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

  /** How far the middle of the chosen thing lies from that of the picture, in widths of it, however the eye leans. */
  function distanceOf(view: View): number | undefined {
    const plan = planOf(known, view, WINDOW);
    return plan.chosen.at && apartFromAbove(plan, plan.chosen.at);
  }

  test('an answer about the plate that comes 100 pictures late ends in the same view as one that comes at once', () => {
    const lots = lotsOf(world, 64n);
    const count = { asked: 0, answered: 0, zoomed: 0 };
    for (let at = 0; at < 800; at += 1) {
      const view = lots.isSo(4) ? { ...lots.view(), pace: anyPace(lots, 11.5) } : overGround(lots);
      let [soon, late] = [view, view];
      let question: PlaceTakenUp | undefined;
      for (let picture = 0; picture < 100; picture += 1) {
        const run = (now: View) => made(runTo(known, now, { from: now.date, pictures: 1, aSecond: 60 }));
        soon = answered(known, world, run(soon));
        const moved = run(late);
        [late, question] = [moved.view, moved.takenUp ?? question];
        // A zoom in between changes nothing of it, as long as it does not go over the join.
        const width = late.width * 2 ** lots.between(-0.3, 0.3);
        if (!lots.isSo(10) || frameOf(world, { ...late, width }) !== frameOf(world, late)) continue;
        [soon, late] = [soon, late].map((now) => widthTo(known, now, width)) as [View, View];
        count.zoomed += 1;
      }
      const then = question ? answered(known, world, { view: late, takenUp: question }) : late;
      expect(then, JSON.stringify([view, late, soon])).toEqual(soon);
      if (question) count.asked += 1;
      if (then !== late) count.answered += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(20);
  });

  test('so does one that comes after the date has gone somewhere and back, over the start or the end of the ground as well', () => {
    const lots = lotsOf(world, 67n);
    const count = { asked: 0, 'over an end': 0 };
    for (let at = 0; at < 1200; at += 1) {
      const view = overGround(lots);
      const first = made(goTo(known, view, lots.date(view.chosen)));
      if (!first.takenUp) continue;
      // The oracle knows at once which plate lies under the place.
      const there = dated(world, view, first.view.date);
      expect(pixelsApart(world, answered(known, world, first), there), JSON.stringify(view)).toBeLessThan(
        JUMP,
      );
      const back = made(goTo(known, first.view, view.date)).view;
      const soon = dated(world, there, view.date);
      const words = JSON.stringify([view, first.view.date]);
      const late = answered(known, world, first, back);
      expect(late.pin, words).toEqual(soon.pin);
      expect(pixelsApart(world, late, soon), words).toBeLessThan(JUMP);
      // It is the place that was under the eye before the date has moved at all.
      expect(pixelsApart(world, late, view), words).toBeLessThan(JUMP);
      count.asked += 1;
      if (frameOf(world, first.view) === 'stars') count['over an end'] += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(20);
  });

  test('once the pin has let go of its place, an answer about that changes nothing', () => {
    const lots = lotsOf(world, 66n);
    let count = 0;
    for (let at = 0; at < 300; at += 1) {
      const view = overGround(lots);
      const run = { from: view.date, pictures: 30, aSecond: 60 };
      const { view: now, takenUp } = made(runTo(known, view, run));
      if (!takenUp || frameOf(world, now) !== 'ground') continue;
      const after = lots.oneOf([
        () => choose(known, now, lots.thing()),
        () => turnBy(known, now, WINDOW, [0.1, 0.05]),
        () => widthTo(known, now, 1.01 * joinOf(world, now)),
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
      const pace = anyPace(lots, 12.5);
      const view: View = { ...(lots.isSo() ? overGround(lots) : lots.view()), pace };
      const aSecond = lots.oneOf([24, 60, 120]);
      let now = view;
      for (let pictures = 1; pictures <= 60; pictures += 1) {
        const moved = made(runTo(known, now, { from: view.date, pictures, aSecond }));
        now = answered(known, world, moved);
        if (isStill(now.pace)) break;
      }
      const isOver = compareDates(now.date, start) === 0 || compareDates(now.date, present) === 0;
      expect(now.pace, JSON.stringify(view)).toEqual(isOver ? STILL : pace);
      if (isOver) over += 1;
      const atOnce = dateTo(known, world, view, now.date);
      expect({ ...now, pace }, JSON.stringify(view)).toEqual(atOnce);
      const covered = (inOne(pace) * 60n) / BigInt(aSecond);
      if (!isOver) expect(inOne(now.date) - inOne(view.date)).toBe(covered);
    }
    expect(over).toBeGreaterThan(10);
  });
});

/*
 * A ball that does not turn, so that an eye among the stars and one over the ground stay on the same side of it. It has
 * ground from the third day to the eleventh, and a plate that carries land over it by 10 degrees a day.
 */
const STILL_BALL = worldIn([
  {
    path: 'still.yaml',
    text: [
      `
release: still
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1e-3, largest: 1e6 }
account: made up
first view: { chosen: block:still/ball, angles: { stars: [0, 0] }, width: 1 }
`,
      `
source: block:still/source
title: Worked by hand
licence: made for a test
credit: Nobody
`,
      `
thing: block:still/ball
names: [{ name: ball, language: en }]
life: { start: 1999-01-01 00:00 }
rank: 1
evidence: [{ source: block:still/source, sure: made up }]
`,
      `
part: body
of: block:still/ball
life: { start: 2000-01-03 00:00, end: 2000-01-11 00:00 }
phases: [{ radius: 0.05, look: plain, material: rock }]
evidence: [{ source: block:still/source, sure: made up }]
`,
      `
part: map on a globe
of: block:still/ball
life: { start: 2000-01-03 00:00, end: 2000-01-11 00:00 }
detail: 0.01
plates:
  - name: lid
    pole: [0, 90]
    turns: [{ date: 2000-01-03 00:00, by: 0 }, { date: 2000-01-11 00:00, by: 80 }]
layers:
  - name: land
    look: plain
    change: moves
    keys: [{ shapes: [{ plate: lid, outline: [[-60, -40], [60, -40], [60, 60], [-60, 60]] }] }]
evidence: [{ source: block:still/source, sure: made up }]
`,
    ].join('---'),
  },
  materialsOf('block:still/source', 'rock'),
]);

describe('a ball that does not turn, whose ground comes and goes', () => {
  const known = knownIn(blockOf(STILL_BALL));
  const day = (day: number) => ({ day, nanoseconds: 0 });
  const viewOn = (date: number, angles: View['angles']): View => ({
    ...STILL_BALL.release.firstView,
    angles,
    date: day(date),
  });

  test('where one move of the date brings the ground and takes it away, the stars are left where the plate has carried the eye', () => {
    const view = viewOn(1, { stars: [10, 20] });
    const after = dateTo(known, STILL_BALL, view, day(20));
    expect(after.angles.stars).toEqual([expect.closeTo(90, 9), expect.closeTo(20, 9)]);
    expect(pixelsApart(STILL_BALL, after, dated(STILL_BALL, view, day(20)))).toBeLessThan(JUMP);
  });

  test('an answer is not lost where the pair of the stars was set in the meantime', () => {
    const view = viewOn(5, { stars: [-100, 5], ground: [10, 20] });
    const first = made(goTo(known, view, day(20)));
    const back = made(goTo(known, first.view, day(5))).view;
    // The way back over the end of the ground sets the pair of the stars from the eye as it stands.
    expect(back.angles.stars).not.toEqual(view.angles.stars);
    const late = answered(known, STILL_BALL, first, back);
    expect(late.pin).toEqual({ follows: 'place', rides: 'lid' });
    const [longitude, latitude] =
      planOf(known, dateTo(known, STILL_BALL, late, day(9)), WINDOW).eye?.from ?? [];
    expect([longitude, latitude]).toEqual([expect.closeTo(50, 9), expect.closeTo(20, 9)]);
  });
});

/** How far two places on a globe lie apart, in degrees. */
function degreesApart(place: Side, other: Side): number {
  return (toNumber(lengthOf(subtract(wayTo(place), wayTo(other)))) * 180) / Math.PI;
}
