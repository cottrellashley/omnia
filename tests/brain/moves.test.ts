import { describe, expect, test } from 'vitest';
import { linkOf, readLink } from '../../contract/link.ts';
import { addSpan, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { turnBy } from '../../engine/brain/hand.ts';
import { straightUp } from '../../engine/brain/lean.ts';
import { choose } from '../../engine/brain/moves.ts';
import { type Stand, standOf } from '../../engine/brain/stand.ts';
import { goTo, runTo } from '../../engine/brain/time.ts';
import type { Spot } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { groundUnder, placeOnGround } from '../oracles/ground.ts';
import { widestOn } from '../oracles/growth.ts';
import { draggedBy, type Hand } from '../oracles/hand.ts';
import { clicked, dated, ran, zoomed } from '../oracles/moves.ts';
import { drawnAt, facesEye, type Picture, pictureOf } from '../oracles/picture.ts';
import { frameOf, groundOf, joinOf, middleOf } from '../oracles/pin.ts';
import { shorterWay } from '../oracles/sides.ts';
import type { Vector } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { GRAIN, JUMP, LEAST, PIXELS, pixelsApart } from './apart.ts';
import { answered, blockOf, dateTo, knownIn, made, widthTo } from './known.ts';
import { instantsOf, type Lots, lotsOf, roundTick, WINDOW, wayToGo } from './views.ts';

/** Over a ball, a picture begins to flatten once it is so many radii wide. */
const FLATTENS = limits.pictures.flattens.fromRadii;

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const { smallest, largest } = world.release.ruler;
  const stand = (view: View) => standOf(known, view) as Stand;

  /** One thing that a person does, as the brain does it and as the oracle does. */
  interface Move {
    readonly kind: 'click' | 'zoom' | 'date' | 'run' | 'turn' | 'slide';
    readonly mine: View;
    readonly exact: View;
  }

  function randomMove(lots: Lots, view: View): Move | undefined {
    switch (lots.whole(0, 6)) {
      case 0: {
        const id = lots.thing();
        const mine = id === view.chosen ? undefined : choose(known, view, id);
        return mine && { kind: 'click', mine, exact: clicked(world, view, id) };
      }
      case 1: {
        const date = lots.date(view.chosen);
        return { kind: 'date', mine: dateTo(known, world, view, date), exact: dated(world, view, date) };
      }
      case 2: {
        const days = Math.trunc(10 ** lots.between(-1, 12)) * lots.oneOf([1, -1]);
        const running = { ...view, pace: { days, nanoseconds: days < 0 ? 0 : 1 } };
        const pictures = lots.whole(0, 300);
        const moved = made(runTo(known, running, { from: view.date, pictures, aSecond: 60 }));
        return { kind: 'run', mine: answered(known, world, moved), exact: ran(world, running, 60, pictures) };
      }
      case 3: {
        const hand = randomHand(lots, 10 ** lots.between(-3, 0.3));
        const ground = frameOf(world, view) === 'ground' ? groundOf(world, view) : undefined;
        const kind = ground ? 'slide' : 'turn';
        // Closer than this, the degrees of a pair name a place no better than to a hundredth of a pixel. The two may round
        // it to other digits. And closer by far, a hand moves nothing.
        const close = ground ? view.width / ground.radius : 1;
        if (close < 1000 * GRAIN && close > 1e-14) return undefined;
        return {
          kind,
          mine: turnBy(known, view, WINDOW, hand),
          exact: draggedBy(world, view, hand, WINDOW),
        };
      }
      default: {
        const wide = lots.isSo(3) ? lots.width(view.chosen) : view.width * 2 ** lots.between(-5, 5);
        const width = Math.min(largest, Math.max(smallest, wide));
        return { kind: 'zoom', mine: widthTo(known, view, width), exact: zoomed(world, view, width) };
      }
    }
  }

  test('a click, a zoom, a drag, another date and a run of it do to a view what the oracle says, one after the other', () => {
    const lots = lotsOf(world, 77n);
    const count = { click: 0, zoom: 0, date: 0, run: 0, turn: 0, slide: 0 };
    for (let walk = 0; walk < 300; walk += 1) {
      let view = lots.isSo(3) ? lots.viewOfGround() : lots.view();
      for (let step = 0; step < 6; step += 1) {
        const before = frozen(view);
        const move = randomMove(lots, before);
        if (!move) continue;
        // Something further away than a thousand million widths is not reached from the picture as it stands.
        if (wayToGo(move.exact, pictureOf(world, before)) > 0.99e9) break;
        expectSameView(move, before);
        // Whatever a person does, the view can be held by a link. It opens on a still.
        expect(readLink(linkOf(move.mine))).toEqual({ value: { ...move.mine, pace: STILL } });
        count[move.kind] += 1;
        // Whatever a hand does while the date races is tested in `racing.test.ts`.
        view = { ...move.mine, pace: STILL };
      }
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(60);
  });

  /** Two views that say the same, up to what is rounded off, and that show the same picture. */
  function expectSameView({ kind, mine, exact }: Move, from: View): void {
    const words = `${kind} from ${JSON.stringify(from)}\nto ${JSON.stringify(mine)}\nand not to ${JSON.stringify(exact)}`;
    const { angles: _a, away: _b, kept, width, ...rest } = exact;
    expect(mine, words).toMatchObject(rest);
    expect(pixelsApart(world, mine, exact), words).toBeLessThan(JUMP);
    const [picture, aim] = [mine, exact].map((view) => pictureOf(world, view)) as [Picture, Picture];
    // What lies far away is known to as many digits, and to no more.
    const far = 1 + wayToGo(exact, aim) + wayToGo(from, aim);
    /** Two widths that are the same, up to what is rounded off. In perspective a click measures the width. */
    const expectAsWide = (one: number | undefined, other: number | undefined) => {
      if (one === undefined || other === undefined) expect(one, words).toBe(other);
      else expect(Math.abs(one / other - 1), words).toBeLessThan(1e-11 + far * 1e-15);
    };
    expectAsWide(mine.width, width);
    expect(mine.kept?.thing, words).toBe(kept?.thing);
    expectAsWide(mine.kept?.since, kept?.since);
    if (exact.pin.rides) {
      // The plate has to carry the place on to where the oracle has it on another date as well.
      const [later, exactLater] = [mine, exact].map((view) => ({ ...view, date: world.release.present }));
      expect(pixelsApart(world, later as View, exactLater as View), words).toBeLessThan(JUMP);
    }
    expect(Object.keys(mine.angles).sort(), words).toEqual(Object.keys(exact.angles).sort());
    expect(mine.pin, words).toEqual(exact.pin);
    // The two are as wide and as deep, and go on to be so as what is left over wears off.
    expectAsWide(picture.width, aim.width);
    expect(picture.perspective, words).toBeCloseTo(aim.perspective, 9);
    // Right over a pole, a longitude and a turn can say the same. So one of the two may have nothing left over there.
    const { height, ...pairs } = exact.angles;
    expect(mine.angles.height, words).toBe(height);
    const isOverPole = Object.values(pairs).some(([, latitude]) => 90 - Math.abs(latitude) < 1e-9);
    const [left, exactLeft] = [mine, exact].map(({ away }) => away ?? { since: 0, by: [0, 0, 0], turned: 0 });
    if (isOverPole || !left || !exactLeft) return;
    const off = left.by.map((share, at) => share * left.since - (exactLeft.by[at] ?? 9) * exactLeft.since);
    expect(Math.hypot(...off) / aim.width / far, words).toBeLessThan(1e-7);
    // That turns the edge of the picture by a thousandth of a pixel. Close to a pole the digits say no more.
    expect(Math.abs(shorterWay(left.turned - exactLeft.turned)), words).toBeLessThan(1e-4);
    const isLeft = Math.hypot(...exactLeft.by) > 1e-9 || Math.abs(exactLeft.turned) > 1e-4;
    if (isLeft && mine.away && exact.away) expectAsWide(mine.away.since, exact.away.since);
  }

  test('a tiny step of the zoom changes the picture by as little, over every join and turning point as well', () => {
    const lots = lotsOf(world, 5n);
    const step = 2 ** -30;
    let joins = 0;
    for (let at = 0; at < 800; at += 1) {
      const any = lots.view();
      // Half of all steps pass the join between the stars and the ground, where there is one.
      const join = lots.isSo() ? joinOf(world, any) : 0;
      const view = { ...any, width: join > 0 ? join * lots.oneOf([1, 1 - step / 2]) : any.width };
      const by = lots.isSo() ? 1 - step : 1 / (1 - step);
      const next = widthTo(known, view, Math.min(largest, Math.max(smallest, view.width * by)));
      if (frameOf(world, next) !== frameOf(world, view)) joins += 1;
      // A picture that has a long way to go moves by a share of that.
      const most = JUMP * Math.max(1, widthsToGo(view) + wayToGo(view, pictureOf(world, view)));
      expect(pixelsApart(world, view, next), JSON.stringify(view)).toBeLessThan(most);
    }
    expect(joins).toBeGreaterThan(50);
  });

  /** How many widths the eye still has to go over the ground to the thing that a click chose there. */
  function widthsToGo(view: View): number {
    const { ground } = stand(view);
    if (!ground?.of) return 0;
    const [right, up, toward] = ground.near.way;
    return (Math.hypot(right, up, toward - 1) * ground.ball.radius) / view.width;
  }

  test('a zoom just across the join between the stars and the ground, and back, gives the same picture', () => {
    const lots = lotsOf(world, 16n);
    const count = { stars: 0, ground: 0 };
    for (let at = 0; at < 1200; at += 1) {
      const any = lots.view();
      const join = joinOf(world, any);
      if (join === 0) continue;
      const isOut = lots.isSo();
      const [here, across] = [isOut ? 1 : 1 - 2 ** -40, isOut ? 1 - 2 ** -40 : 1].map((of) => of * join);
      const view: View = { ...any, width: here as number };
      const back = widthTo(known, widthTo(known, view, across as number), view.width);
      expect(pixelsApart(world, view, back), JSON.stringify(view)).toBeLessThan(JUMP);
      count[isOut ? 'stars' : 'ground'] += 1;
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(100);
  });

  test('a zoom far across that join and back gives the same view', () => {
    const lots = lotsOf(world, 6n);
    const count = { itself: 0, 'something else': 0, 'on the ground': 0 };
    for (let at = 0; at < 4000; at += 1) {
      const { away: _a, kept: _k, ...view } = lots.view();
      const { about } = aboutAt(world, view.chosen, view.date);
      const join = joinOf(world, view);
      if (join === 0) continue;
      const out = Math.min(widestOn(world, view.chosen, view.date), join * 2 ** lots.between(0, 9));
      const close = join * 2 ** -lots.between(1e-9, 9);
      const first: View = { ...view, width: out };
      const there = widthTo(known, first, close);
      const back = widthTo(known, there, out);
      if (placeOnGround(world, about) || placeOnGround(world, view.chosen)) {
        // While its ball changes, the eye is on its way to such a thing by the date too. Every visit takes it nearer.
        if (groundOf(world, first)?.from) continue;
        // Else the eye goes over the ground to the thing, and stays on that side of the body from then on.
        const over = widthTo(known, widthTo(known, there, join * 2 ** -9), out);
        const again = widthTo(known, widthTo(known, over, close), out);
        const { away: left, angles, ...rest } = over;
        expect(again, JSON.stringify(first)).toEqual({ ...rest, away: again.away, angles: again.angles });
        expect(pixelsApart(world, over, again), JSON.stringify(first)).toBeLessThan(JUMP / 100);
        // Close to a pole the last digits of a turn are lost.
        const more = shorterWay((again.away?.turned ?? 0) - (left?.turned ?? 0));
        expect(Math.abs(more), JSON.stringify([first, angles])).toBeLessThan(1e-5);
        count['on the ground'] += 1;
        continue;
      }
      // The place on the ground is known from then on, and waits. The pin has let go of a place that it had taken up. All
      // else is as it was, to the last digit.
      const { pin } = there;
      const words = JSON.stringify(first);
      expect(pin, words).toEqual({ follows: 'body' });
      expect(back, words).toEqual({
        ...first,
        pin,
        angles: { ...first.angles, ground: there.angles.ground },
      });
      expect(widthTo(known, back, close), words).toEqual(there);
      count[about === view.chosen ? 'itself' : 'something else'] += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(100);
  });

  test('no move leaves the ruler or the block', () => {
    const view = lotsOf(world, 12n).view();
    const { start, present } = world.release;
    for (const [end, by] of [
      [start, -1n],
      [present, 1n],
    ] as const) {
      const beyond = addSpan(end, spanOf(by));
      expect(goTo(known, view, beyond)?.view.date).toEqual(end);
      expect(goTo(known, view, end)?.view.date).toEqual(end);
    }
    expect(widthTo(known, { ...view, date: present }, largest * 2).width).toBe(largest);
    const widest = widestOn(world, view.chosen, start);
    expect(widest).toBeLessThan(largest / 100);
    expect(widthTo(known, { ...view, date: start }, largest * 2).width / widest).toBeCloseTo(1, 9);
    expect(widthTo(known, view, smallest / 2).width).toBe(smallest);
  });

  test('a tick of the clock changes nothing in the picture of what is there before and after it', () => {
    const lots = lotsOf(world, 9n);
    let count = 0;
    for (const instant of instantsOf(world)) {
      const [last, first] = roundTick(instant) as [ExactDate, ExactDate];
      for (const { id } of world.things) {
        const { about } = aboutAt(world, id, last);
        if (aboutAt(world, id, first).about !== about) continue;
        const width = Math.max(lots.width(id), 1);
        const view: View = { ...lots.view(), pin: { follows: 'body' }, chosen: id, date: last, width };
        // Where a ball is there at once, the eye is over a chosen thing on it at once as well. A picture close to the ball
        // is flat at once too, and the eye leans over it. It shows nothing else by then.
        const [before, after] = [last, first].map((date) => groundUnder(world, about, date));
        const flattens = FLATTENS * ((before ?? after)?.radius ?? 0);
        const isOver = placeOnGround(world, about) !== undefined || width < flattens;
        const isAtOnce = !before !== !after && !after?.from;
        if (isOver && isAtOnce) continue;
        const next = dateTo(known, world, view, first);
        if (isAtOnce && [view, next].some((either) => stand(either).tilt > 0)) continue;
        expect(pixelsApart(world, view, next), JSON.stringify(view)).toBeLessThan(JUMP);
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(100);
  });

  test('a drag turns the whole picture by no more than one turn for each width of it', () => {
    const lots = lotsOf(world, 10n);
    const count = { stars: 0, ground: 0, turned: 0 };
    for (let at = 0; at < 3000; at += 1) {
      const view = lots.view();
      const hand = randomHand(lots, 10 ** lots.between(-6, -0.5));
      const next = turnBy(known, view, WINDOW, hand);
      const [before, after] = [stand(view), stand(next)];
      // To choose the body of a thing that is let go turns nothing.
      const by = turnBetween(before.eye, after.eye);
      const most = 2 * Math.PI * Math.hypot(...hand);
      expect(by, JSON.stringify([view, hand])).toBeLessThan(most * (1 + 1e-6) + LEAST);
      count[before.frame] += 1;
      if (before.turned !== 0) count.turned += 1;
      // Among the stars it turns by all of that, but for a hand that goes to the side of a pole or over it.
      const latitude = Math.abs(before.from[1]);
      const isUpright = before.frame === 'stars' && before.top.isOwn && before.left.turned === 0;
      if (isUpright && latitude + 360 * Math.abs(hand[1]) < 90) {
        expect(by).toBeGreaterThan(2 * Math.PI * Math.abs(hand[1]) * (1 - 1e-6) - LEAST);
      }
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(300);
  });

  test('close to the ground, the place under the eye goes with the hand', () => {
    const lots = lotsOf(world, 15n);
    let count = 0;
    for (let at = 0; at < 3000; at += 1) {
      const { away: _, ...view } = lots.viewOfGround();
      const { frame, ground, from, tilt, turned: before } = stand(view);
      if (frame !== 'ground' || !ground || view.width > ground.ball.radius) continue;
      const hand = randomHand(lots, 10 ** lots.between(-6, -3));
      // To the side of a pole the place would have to go round it faster than a picture may turn.
      const level = Math.cos((from[1] * Math.PI) / 180);
      if (view.width / ground.ball.radius / level > Math.PI) continue;
      const next = turnBy(known, view, WINDOW, hand);
      if (next.chosen !== view.chosen) continue;
      const after = stand(next);
      // The place that was under the eye, as the axes of the ground have it, seen in the picture after the drag.
      // An eye that leans back has that place below the way that it looks from.
      const straight = straightUp(tilt);
      const along = (axis: Spot, way: Spot) => axis[0] * way[0] + axis[1] * way[1] + axis[2] * way[2];
      const under = ground.axes.map((axis) => along(axis, straight)) as [number, number, number];
      const [right = 0, up = 0] = [0, 1].map((way) => {
        const seen = after.ground?.axes.map((axis) => axis[way] ?? 0) as [number, number, number];
        const radius = ground.ball.radius / view.width;
        return radius * (along(under, seen) - (straight[way] ?? 0));
      });
      const off = Math.hypot(right - hand[0], up - hand[1]);
      const size = Math.hypot(...hand);
      const bent =
        (size * (view.width / ground.ball.radius) * Math.max(1, 1 / level)) / (straight[2] ?? 1) ** 2;
      // A place on the ground is known to some 16 digits of the radius.
      const rounded = (1e-15 * ground.ball.radius) / view.width / size;
      // On the way from a piece of ground to where north is up, the picture turns about its middle as it goes.
      const turned = (Math.abs(shorterWay(after.turned - before)) * Math.PI) / 180;
      expect(off / size, JSON.stringify([view, hand])).toBeLessThan(bent + turned + 1e-6 + 2 * rounded);
      count += 1;
    }
    expect(count).toBeGreaterThan(300);
  });

  test('a drag and the same drag back give the same picture', () => {
    const lots = lotsOf(world, 11n);
    const count = { stars: 0, ground: 0 };
    for (let at = 0; at < 3000; at += 1) {
      const view = lots.isSo(3) ? lots.viewOfGround() : lots.view();
      const hand = randomHand(lots, 10 ** lots.between(-4, -1));
      const there = turnBy(known, view, WINDOW, hand);
      const before = stand(view);
      // Where it lets something go, there is no way back. Neither is there from a pole, where a drag stops.
      const back = [-hand[0], -hand[1]] as const;
      if (there.chosen !== view.chosen || !isFreeOfPoles(before, hand)) continue;
      const off = turnBetween(before.eye, stand(turnBy(known, there, WINDOW, back)).eye);
      // Over another latitude of the ground, the same way back goes over fewer longitudes or over more of them.
      const bent = before.frame === 'stars' ? 0 : 20 * Math.PI * Math.hypot(...hand) ** 2;
      expect(off, JSON.stringify([view, hand])).toBeLessThan(bent + 1e-9);
      count[before.frame] += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(300);
  });

  /** Whether a drag stays well away from the poles of the thing whose up is at the top, on its way there and back. */
  function isFreeOfPoles({ above, top }: Stand, hand: Hand): boolean {
    const [, , up] = top.axes;
    const [, , side] = above;
    const high = up[0] * side[0] + up[1] * side[1] + up[2] * side[2];
    return Math.asin(Math.min(1, Math.abs(high))) + 2 * Math.PI * Math.hypot(...hand) < 1.5;
  }

  test('a thing on the ground stays chosen for as long as it can be seen, and then its body is', () => {
    const lots = lotsOf(world, 13n);
    const onGround = world.things.filter(({ id }) => placeOnGround(world, id));
    let letGo = 0;
    for (let walk = 0; walk < 100; walk += 1) {
      const { id, life } = lots.oneOf(onGround);
      const { body, radius } = groundUnder(world, id, life.start.date) ?? { body: '', radius: 1 };
      const { away: _, ...rest } = lots.view();
      let view: View = {
        ...rest,
        chosen: id,
        pin: { follows: 'body' },
        date: life.start.date,
        // Now and then it is so close that no pair of angles could follow the hand.
        width: radius * 10 ** (lots.isSo(5) ? lots.between(-29, -14.1) : lots.between(-4, 1.6)),
      };
      const hand = randomHand(lots, 0.1);
      for (let step = 0; step < 40; step += 1) {
        const next = turnBy(known, view, WINDOW, hand);
        const isSeen = isInPicture(next, id, body);
        expect(next.chosen).toBe(isSeen ? id : body);
        if (!isSeen) letGo += 1;
        if (!isSeen) break;
        view = next;
      }
    }
    expect(letGo).toBeGreaterThan(20);
  });

  /** Whether the middle of a thing on a ground lies in the picture, on the side of the ground that is seen. */
  function isInPicture(view: View, id: string, body: string): boolean {
    const picture = pictureOf(world, view);
    const [place, middle] = [id, body].map((of) => middleOf(world, of, view.date)) as [Vector, Vector];
    const [right, up] = drawnAt(picture, place) ?? [Number.POSITIVE_INFINITY, 0];
    const [aside, above] = [WINDOW.across / PIXELS / 2, WINDOW.down / PIXELS / 2];
    return facesEye(picture, place, middle) && Math.abs(right) <= aside && Math.abs(up) <= above;
  }

  test('a zoom, a date and a drag never change what is chosen, nor what another of them has set', () => {
    const lots = lotsOf(world, 14n);
    let view = lots.view();
    for (let step = 0; step < 10_000; step += 1) {
      const { chosen, layers, marks, pace } = view;
      const widest = widestOn(world, chosen, view.date) * (1 - 1e-12);
      const [date, width] = [lots.date(chosen), Math.min(lots.width(chosen), widest)];
      view = widthTo(known, view, width);
      expect(view).toMatchObject({ chosen, layers, marks, pace, width });
      view = made(goTo(known, view, date)).view;
      expect(view).toMatchObject({ chosen, layers, marks, pace, width, date });
      const id = lots.thing();
      view = choose(known, view, id) ?? view;
      // A click measures the width at the thing that it chooses.
      expect(view).toMatchObject({ chosen: id, layers, marks, pace, date });
      const { width: wide } = view;
      view = turnBy(known, view, WINDOW, randomHand(lots, 1));
      if (view.chosen === id) {
        expect(view).toMatchObject({ layers, marks, pace, width: wide, date });
        continue;
      }
      // Only something on the ground is let go, once a drag has taken it out of the picture. That is as good as a click.
      const body = placeOnGround(world, id) && groundUnder(world, id, date)?.body;
      expect(view).toMatchObject({ chosen: body, layers, marks, pace, date });
    }
  });
});

/** By how much one eye is turned against another, in radians. */
function turnBetween(eye: Stand['eye'], other: Stand['eye']): number {
  const apart = Math.hypot(
    ...eye.flatMap((axis, at) => axis.map((share, on) => share - (other[at]?.[on] ?? 0))),
  );
  return 2 * Math.asin(Math.min(1, apart / Math.sqrt(8)));
}

/** A hand that goes any way, by up to so many widths to each side and up or down. */
function randomHand(lots: Lots, size: number): Hand {
  return [size * lots.between(-1, 1), size * lots.between(-1, 1)];
}

/** The same, so that writing into any part of it stops the test. */
function frozen<Part>(part: Part): Part {
  if (typeof part === 'object' && part !== null) Object.values(Object.freeze(part)).forEach(frozen);
  return part;
}
