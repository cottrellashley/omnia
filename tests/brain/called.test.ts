import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { NameByDate } from '../../contract/things.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { type Called, calledAround, calledIn } from '../../engine/brain/called.ts';
import { flightTo } from '../../engine/brain/flight.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { type Plan, SIGN, type ThingSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { depthOfBall } from '../oracles/balls.ts';
import { ballAt, thingIn } from '../oracles/ground.ts';
import { insideOf } from '../oracles/inside.ts';
import { drawnAt, middleIn, pictureOf } from '../oracles/picture.ts';
import { lengthOf, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { inOne } from '../oracles/time.ts';
import { subtract } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn, wayTo } from './known.ts';
import { chances, flattened, type Lots, lotsOf, sideWith, WINDOW, wayToGo } from './views.ts';

/* What the things in a picture are called, and where. */

/** What a name may be off by, in widths of the picture: a thousandth of a pixel. */
const HAIR = 1 / 720 / 1000;

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));

  function anyView(lots: Lots): View {
    const any = lots.oneOf([lots.view, lots.viewInto, lots.viewOfGround])();
    const view = lots.isSo(4) ? flattened(any) : any;
    const next = (lots.isSo(3) && choose(known, view, lots.thing())) || view;
    return lots.isSo() ? { ...next, picked: lots.thing() } : next;
  }

  /** A view of a ball, with another one right behind it, where there are two at the date. */
  function viewOfTwo(lots: Lots): View {
    const { away: _, kept: __, ...view } = lots.view();
    const { date } = view;
    const balls = world.things.filter(({ id }) => ballAt(world, id, date));
    const before = balls.splice(lots.whole(0, balls.length || 1), 1)[0]?.id;
    if (before === undefined || balls.length === 0) return view;
    return {
      ...view,
      chosen: before,
      pin: { follows: 'body' },
      angles: { stars: sideWith(world, before, before, lots.oneOf(balls).id, date) },
      width: (ballAt(world, before, date)?.radius ?? 0) * 10 ** lots.between(0, 3),
    };
  }

  function namesOf(view: View): { readonly plan: Plan; readonly called: readonly Called[] } {
    const plan = planOf(known, view, WINDOW);
    return { plan, called: calledIn(known, plan, view) };
  }

  test('each name is the one of its date, and stands where the oracle draws the middle of its thing', () => {
    const lots = lotsOf(world, 301n);
    let count = 0;
    for (let at = 0; at < 1500; at += 1) {
      const view = anyView(lots);
      const picture = pictureOf(world, view);
      for (const { thing, name, at } of namesOf(view).called) {
        const words = `${thing} in ${JSON.stringify(view)}`;
        const { names } = thingIn(world, thing);
        expect(name, words).toBe((names.find((one) => holds(one, view.date)) ?? names[0])?.name);
        const [right, up] = drawnAt(picture, middleIn(world, view, thing)) ?? [Number.NaN, 0];
        const off = Math.hypot(at[0] - right, at[1] - up);
        const far = Math.hypot(right, up);
        expect(off, words).toBeLessThan(HAIR + far * 1e-6 + wayToGo(view, picture) * 1e-13);
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(1000);
  });

  function holds({ start, end }: Pick<NameByDate, 'start' | 'end'>, date: ExactDate): boolean {
    const at = inOne(date);
    return (!start || inOne(start.date) <= at) && (!end || at < inOne(end.date));
  }

  test('whatever is drawn has its name, but for what a ball hides, what the picture lies in and a mark that made room', () => {
    const lots = lotsOf(world, 302n);
    const count = { called: 0, hidden: 0, around: 0, 'no room': 0 };
    for (let at = 0; at < 1500; at += 1) {
      const view = lots.isSo(3) ? viewOfTwo(lots) : anyView(lots);
      const { plan, called } = namesOf(view);
      const names = new Map(called.map((one) => [one.thing, one]));
      expect(names.size).toBe(called.length);
      for (const seen of plan.things) {
        const words = `${seen.thing} in ${JSON.stringify(view)}`;
        const why = whyNot(plan, seen);
        if (why === 'nobody can tell') continue;
        const one = names.get(seen.thing);
        expect(one === undefined, `${words}: ${why}`).toBe(why !== undefined);
        if (why !== 'behind the eye') count[why ?? 'called'] += 1;
        if (!one) continue;
        const { strength, drawn, sign, clear = 1 } = seen;
        // The name goes with the ring that makes room, as far as there is a ring.
        const shown = strength * (drawn === 'contents' ? sign : 1);
        expect(one.strength).toBeCloseTo(shown * (1 - sign + sign * clear), 12);
        const isDisc = seen.drawn === 'ball' || seen.drawn === 'globe';
        if (!isDisc) expect(one.radius).toBe(seen.sign > 0 ? SIGN : 0);
        else expect(one.radius).toBeGreaterThan(seen.sign > 0 ? SIGN - HAIR : 0);
      }
    }
    for (const [why, times] of Object.entries(count)) expect(times, why).toBeGreaterThan(20);
  });

  /** Why a thing in the picture has no name. */
  function whyNot(
    { eye, things }: Plan,
    seen: ThingSeen,
  ): 'hidden' | 'around' | 'no room' | 'behind the eye' | 'nobody can tell' | undefined {
    const { perspective = 0 } = eye ?? {};
    const [right, up, toward] = seen.at;
    const less = 1 - perspective * toward;
    if (less <= 0) return 'behind the eye';
    if (seen.drawn === 'contents' && seen.sign === 0) return 'around';
    if (seen.sign === 1 && seen.clear === 0) return 'no room';
    /** How deep it lies behind the front of each ball that is drawn before it, in radii of that. */
    const depths = things.flatMap((ball) => {
      if (ball === seen || !ball.ball || ball.strength < 1) return [];
      const { at, radius } = ball;
      const far = perspective > 0 ? Math.hypot(at[0], at[1], 1 / perspective - at[2]) / radius : 9;
      const front = far < 1 ? 0 : depthOfBall([right / less, up / less], at, radius, perspective);
      // The numbers of a picture that is so much smaller than a ball do not say whether the eye is over it or in it.
      if (Math.abs(far - 1) < 1e-9) return at[2] < 0 ? [-toward / radius] : [];
      return front === undefined ? [] : [(front - toward) / radius];
    });
    if (depths.some((depth) => depth > 0.01)) return 'hidden';
    return depths.some((depth) => depth > 1e-4) ? 'nobody can tell' : undefined;
  }

  test('they come by their rank, and what a click has picked comes first', () => {
    const lots = lotsOf(world, 303n);
    let picked = 0;
    for (let at = 0; at < 1000; at += 1) {
      const view = anyView(lots);
      const { plan, called } = namesOf(view);
      const rankOf = (id: Id) => plan.things.find(({ thing }) => thing === id)?.rank ?? Number.NaN;
      const [first, ...others] = called;
      const isPicked = first !== undefined && first.thing === view.picked;
      if (isPicked) picked += 1;
      expect(others.map(({ thing }) => thing)).not.toContain(view.picked);
      const ranks = (isPicked ? others : called).map(({ thing }) => rankOf(thing));
      expect(ranks).toEqual(ranks.toSorted((one, other) => other - one));
    }
    expect(picked).toBeGreaterThan(20);
  });

  test('what lies round the thing in the picture is the way to it as far as it is there, and a flight to each comes to the width that is told', () => {
    const lots = lotsOf(world, 305n);
    let [count, notThere, beside] = [0, 0, 0];
    for (let at = 0; at < 400; at += 1) {
      const view = anyView(lots);
      const words = JSON.stringify(view);
      // Where a zoom goes on to another thing, the way to that is named.
      const goal = insideOf(world, view)?.thing ?? view.chosen;
      const way = wayTo(world, aboutAt(world, goal, view.date).about);
      const there = way.filter((id) => holds(thingIn(world, id).life, view.date));
      const named = there.filter((id) => thingIn(world, id).names);
      const around = calledAround(known, view);
      expect(around.map(({ thing }) => thing).toSorted(), words).toEqual(named.toSorted());
      expect(around.at(-1)?.thing, words).toBe(named.at(-1));
      notThere += way.length - there.length;
      for (const { thing, name, width, isElsewhere = false } of around) {
        const { names } = thingIn(world, thing);
        expect(name, words).toBe((names.find((one) => holds(one, view.date)) ?? names[0])?.name);
        const flight = flightTo(known, view, { to: thing });
        expect(flight?.end.width, `${thing} from ${words}`).toBe(width);
        // A planet is not in a picture so wide that has its moon in the middle.
        const next = way[way.indexOf(thing) + 1];
        const isBeside = next !== undefined && farApart(thing, next, view.date) > width / 2;
        expect(isElsewhere, `${thing} from ${words}`).toBe(isBeside);
        if (isBeside) beside += 1;
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(400);
    expect(notThere).toBeGreaterThan(20);
    expect(beside).toBeGreaterThan(20);
  });

  function farApart(one: Id, other: Id, date: ExactDate): number {
    return toNumber(lengthOf(subtract(middleOf(world, other, date), middleOf(world, one, date))));
  }
});

describe('in a picture that is made up', () => {
  const { release } = tinyWorld('one');
  const known = knownIn(blockOf(tinyWorld('one')));
  const plan = planOf(known, release.firstView, WINDOW);
  const chosen = plan.things.find(({ thing }) => thing === release.firstView.chosen);

  /** The names in a picture with such things in it, each of them made from the one in the middle. */
  function namesIn(perspective: number, things: readonly Partial<ThingSeen>[]): readonly Called[] {
    const made = things.map((thing) => ({ ...chosen, ...thing }));
    return calledIn(known, { ...plan, things: made, eye: { ...plan.eye, perspective } } as Plan, {});
  }

  test('the disc of a ball in the middle is as large as it is drawn, however near it comes', () => {
    const lot = chances(304n);
    for (let at = 0; at < 300; at += 1) {
      const perspective = lot.between(0.01, 1);
      const radius = 10 ** lot.between(-3, 0);
      const spot = [0, 0, lot.between(-20, 1 / perspective - 1.01 * radius)] as const;
      const [one] = namesIn(perspective, [{ drawn: 'ball', at: spot, radius, strength: 1 }]);
      const isDrawnAt = (times: number) => {
        return depthOfBall([(one?.radius ?? 0) * times, 0], spot, radius, perspective) !== undefined;
      };
      expect([isDrawnAt(1 - 1e-6), isDrawnAt(1 + 1e-6)]).toEqual([true, false]);
    }
    // An eye right at the surface sees nothing else.
    const [near] = namesIn(1, [{ drawn: 'ball', at: [0, 0, 0], radius: 1, strength: 1 }]);
    expect(near?.radius).toBe(Number.MAX_VALUE);
  });

  test('there are 40 names at most, those with the highest ranks', () => {
    const { atMost } = limits.pictures.names;
    expect(atMost).toBe(40);
    const ranks = Array.from({ length: 100 }, (_, at) => (at * 37) % 100);
    const called = namesIn(
      0.8,
      ranks.map((rank) => ({ drawn: 'mark', strength: 0.5, rank, at: [rank / 100, 0, 0] })),
    );
    expect(called.map(({ at: [right] }) => Math.round(100 * right))).toEqual(
      Array.from({ length: atMost }, (_, at) => 99 - at),
    );
  });
});
