import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { comeTo } from '../../contract/parts.ts';
import type { Orbit, Turn } from '../../contract/places.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  rightBefore,
  type Span,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import { periodAt, radiusAt } from '../../contract/turns.ts';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { landing } from '../../engine/brain/racing.ts';
import { goTo, runTo } from '../../engine/brain/time.ts';
import { isSettled, type OrbitSeen, type Plan, type Spot, type ThingSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { bodyUnder, groundUnder, placeOnGround, radiiOf, thingIn } from '../oracles/ground.ts';
import { joinOf } from '../oracles/pin.ts';
import { shorterWay } from '../oracles/sides.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { bodyAndLamp, dot, hourIn, long, minus, upIn } from './hours.ts';
import { blockOf, knownIn, made, NOTHING_HELD, wayTo, widthTo, withAll } from './known.ts';
import { instantsOf, type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * What a picture shows while its date races, by decision note D-0190. What it is about stands still at one hour of the
 * day and on one day of the year, and whatever goes round beside that becomes its ring.
 */

const { brightness, standsStill, becomesRing, hour } = limits.fastTime;
const { wayIn, changeOfPace } = limits.pictures;
const { endsInSeconds } = changeOfPace;
const PICTURES = 60;

test('a light that comes to a stand can pass its brightest twice in a round, and even so flashes no more than the gate allows', () => {
  expect(2 * standsStill.toRounds).toBeLessThanOrEqual(brightness.goneByCycles);
});

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const { start, present } = world.release;

  /** The body whose ground lies under what a view is about, if there is one. */
  function bodyOf({ chosen, date }: View): Id | undefined {
    return groundUnder(world, aboutAt(world, chosen, date).about, date)?.body;
  }

  /** The circles that the things on the way to one go round on. */
  function orbitsOnWay(id: Id): Orbit[] {
    return wayTo(world, id).flatMap((on) => {
      const { place } = thingIn(world, on);
      return place && 'orbit' in place ? [place.orbit] : [];
    });
  }

  /** How long a round takes at a date, in nanoseconds. */
  const once = (round: Orbit | Turn, date: ExactDate) => Number(toNanoseconds(periodAt(round, date)));

  /** Everything that makes a lamp go over the ground of a body. */
  function roundsUnder(body: Id): (Orbit | Turn)[] {
    const { turn } = thingIn(world, body).frame;
    return [...orbitsOnWay(body), ...(turn ? [turn] : [])];
  }

  /**
   * How many days go by over the ground of a body in each second of the block, at a date. From each date on which one of
   * its rounds has a key, that goes evenly to the next.
   */
  function daysASecond(body: Id, date: ExactDate): number {
    const keys = roundsUnder(body)
      .flatMap((round) => ('keys' in round ? round.keys.map((key) => key.date.date) : []))
      .toSorted(compareDates);
    const last = keys.findLast((key) => compareDates(key, date) <= 0);
    const next = keys.find((key) => compareDates(key, date) > 0);
    if (!last || !next) return daysWatched(body, last ?? next);
    const [gone, whole] = [date, next].map((at) => Number(toNanoseconds(spanBetween(last, at)))) as [
      number,
      number,
    ];
    return daysWatched(body, last) * (1 - gone / whole) + daysWatched(body, next) * (gone / whole);
  }

  const days = new Map<string, number>();

  /**
   * The same from a date on. It is found by watching the hour at one place at rest, over two rounds of whatever goes round
   * on the way there. It is 0 where no lamp goes over that ground.
   *
   * A ground that turns many times in such a round is watched after whole turns alone. Each turn is a day, but for as far
   * as the hour has moved on in the meantime.
   */
  function daysWatched(body: Id, since?: ExactDate): number {
    const name = JSON.stringify([body, since]);
    const known = days.get(name);
    if (known !== undefined) return known;
    const { life, frame } = thingIn(world, body);
    const end = life.end?.date ?? present;
    const lasts = (round: Orbit | Turn) => once(round, since ?? end);
    // Nobody has yet seen a galaxy go round.
    const rounds = orbitsOnWay(body)
      .map(lasts)
      .filter((period) => period < 1e21);
    const turn = frame.turn && lasts(frame.turn);
    const quickest = Math.min(...rounds) / 6;
    const turns = turn && rounds.length > 0 ? Math.floor(quickest / turn) : 0;
    const step = turn && turns > 0 ? turns * turn : Math.min(quickest, (turn ?? quickest) / 6);
    const steps = Math.floor((2 * Math.max(...rounds, turn ?? 0)) / step);
    const from = since ?? addSpan(end, spanOf(BigInt(-Math.round(2 * steps * step))));
    let [gone, before] = [0, hourAt(body, from)];
    for (let at = 1; before !== undefined && at <= steps; at += 1) {
      const now = hourAt(body, addSpan(from, spanOf(BigInt(Math.round(at * step)))));
      if (now === undefined)
        throw new Error(`${body} has no hour ${at * step} nanoseconds after ${JSON.stringify(from)}`);
      gone += 360 * turns + shorterWay(now - before);
      before = now;
    }
    const found = Math.abs(gone) < 1 ? 0 : Math.abs(gone) / 360 / ((steps * step) / 1e9);
    days.set(name, found);
    return found;
  }

  /** The hour at rest over the place at longitude 0 and latitude 0. Where no lamp is there is none. */
  function hourAt(body: Id, date: ExactDate): number | undefined {
    const { firstView, name } = world.release;
    const angles = { stars: [0, 0], ground: [0, 0] } as const;
    const width = 20 * Math.min(...radiiOf(world, body));
    const about = { release: name, chosen: body, pin: { follows: 'body' }, angles, date, width } as const;
    return hourIn(planOf(known, { ...firstView, ...about, pace: STILL }, WINDOW), body);
  }

  /** The pace at which something goes round so many times in a second of watching, on or back. */
  function paceFor(rounds: number, aSecond: number): Span {
    return spanOf(BigInt(Math.round((rounds / aSecond) * 1e9)));
  }

  /**
   * How long time takes to come to rest on the end of the release that it runs to, if its speed goes down evenly from a
   * view on. Once that is little, the picture goes over to how it looks there.
   */
  function secondsToEnd(date: ExactDate, pace: Span): number {
    const end = toNanoseconds(pace) < 0n ? start : present;
    return (2 * Number(toNanoseconds(spanBetween(date, end)))) / Number(toNanoseconds(pace));
  }

  /** A view of a ground that fills more than a little of the picture. */
  function overGround(lots: Lots): { readonly view: View; readonly body: Id } | undefined {
    const any = lots.viewOfGround();
    const { away: _, kept: __, ...view } = any;
    const body = bodyOf(view);
    if (!body) return undefined;
    // From half of the join on, the hour has come out in full.
    return { view: { ...view, width: Math.min(view.width, 0.5 * joinOf(world, view)) }, body };
  }

  test('at speed it is the same hour under the eye at every date, wherever that stands and however fast time runs', () => {
    const lots = lotsOf(world, 190n);
    let seen = 0;
    for (let at = 0; at < 400; at += 1) {
      const over = overGround(lots);
      if (!over) continue;
      const { view, body } = over;
      const days = daysASecond(body, view.date);
      if (days === 0) continue;
      const rounds = standsStill.toRounds * 10 ** lots.between(0, 9) * lots.oneOf([1, -1]);
      const pace = paceFor(rounds, days);
      if (secondsToEnd(view.date, pace) < endsInSeconds) continue;
      const past = hourIn(planOf(known, { ...view, pace }, WINDOW), body);
      if (past === undefined) continue;
      expect(past, JSON.stringify([view, pace])).toBeCloseTo(hour.degreesPastNoon, 6);
      seen += 1;
    }
    expect(seen).toBeGreaterThan(150);
  });

  /** How light it is under the eye, and how much of the disc is lit, each from 0 to 1. */
  function lightIn(plan: Plan, body: Id): readonly [under: number, disc: number] | undefined {
    const seen = bodyAndLamp(plan, body);
    if (!seen) return undefined;
    const rise = dot(seen.lamp, upIn(plan)) / long(seen.lamp);
    return [Math.max(0, rise), (1 + rise) / 2];
  }

  /** The most often that a light goes up and down again by a tenth or more, within any second of pictures. */
  function flashes(lights: readonly number[]): number {
    const turns: number[] = [];
    let [last, way] = [lights[0] ?? 0, 0];
    for (const [at, light] of lights.entries()) {
      const goes = Math.sign(light - last);
      if (Math.abs(light - last) >= 0.1) {
        if (way !== 0 && goes !== way) turns.push(at);
        [last, way] = [light, goes];
      } else if (goes === way) last = light;
    }
    return (
      Math.max(0, ...turns.map((from) => turns.filter((at) => at >= from && at < from + PICTURES).length)) / 2
    );
  }

  test('no picture at speed goes by a lamp whose page it does not ask for', () => {
    const block = blockOf(world);
    const lots = lotsOf(world, 211n);
    const onGrounds = world.things.filter(({ id }) => placeOnGround(world, id)).map(({ id }) => id);
    for (let at = 0; at < 400; at += 1) {
      const view: View = {
        ...lots.viewOf(lots.oneOf(onGrounds)),
        width: world.release.ruler.largest * 10 ** lots.between(-22, 0),
        pace: { days: lots.oneOf([1, -1]) * Math.round(10 ** lots.between(0, 6)), nanoseconds: 0 },
      };
      let held = NOTHING_HELD;
      let plan = planOf(knownIn(block, held), view, WINDOW);
      while (!isSettled(plan)) {
        held = withAll(held, plan.needs);
        plan = planOf(knownIn(block, held), view, WINDOW);
      }
      expect(plan, JSON.stringify(view)).toEqual(planOf(known, view, WINDOW));
    }
  });

  test('no light flashes more than three times in a second, however fast time runs on or back', () => {
    const lots = lotsOf(world, 191n);
    const count = { followed: 0, 'coming to a stand': 0, standing: 0 };
    for (let at = 0; at < 120; at += 1) {
      const any = lots.isSo(4) ? undefined : overGround(lots);
      const view = any?.view ?? lots.view();
      const body = bodyOf(view);
      const days = body ? daysASecond(body, view.date) : 0;
      if (!body || days === 0) continue;
      // Most of what could flash does so close to the pace at which it comes to a stand.
      const rounds = lots.isSo() ? lots.between(0.8, 2) : 10 ** lots.between(-1, 11);
      const running = { ...view, pace: paceFor(rounds * lots.oneOf([1, -1]), days) };
      const run = { from: view.date, aSecond: PICTURES };
      const lights = Array.from({ length: 1.5 * PICTURES }, (_, pictures) => {
        const now = made(runTo(known, running, { ...run, pictures })).view;
        // A run that has come to an end stands there, and is another picture.
        return now.pace === STILL ? undefined : lightIn(planOf(known, now, WINDOW), bodyOf(now) ?? body);
      }).filter((light) => light !== undefined);
      for (const each of [0, 1] as const) {
        const often = flashes(lights.map((light) => light[each]));
        expect(often, JSON.stringify(running)).toBeLessThanOrEqual(brightness.goneByCycles);
      }
      if (rounds < standsStill.fromRounds) count.followed += 1;
      else if (rounds < standsStill.toRounds) count['coming to a stand'] += 1;
      else count.standing += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(8);
  });

  /** Two pictures that show the same things in the same places, in the same light and as strong. */
  function expectSamePicture(plan: Plan, other: Plan, words: string, within = 1e-5): void {
    const isNear = (a: number, b: number) => {
      expect(Math.abs(a - b) / (1 + Math.abs(a)), words).toBeLessThan(within);
    };
    const isSame = (a: Spot, b: Spot) => isNear(long(minus(a, b)) / (1 + long(a)), 0);
    // What is as good as gone may be there in the one and not in the other.
    const isThere = ({ strength }: { readonly strength: number }) => strength > within;
    const [things, others] = [plan, other].map((side) => side.things.filter(isThere)) as [
      ThingSeen[],
      ThingSeen[],
    ];
    expect(others.map(({ thing }) => thing).sort(), words).toEqual(things.map(({ thing }) => thing).sort());
    for (const one of things) {
      const two = others.find(({ thing }) => thing === one.thing) as ThingSeen;
      isSame(one.at, two.at);
      isNear(one.strength, two.strength);
    }
    const [orbits, circles] = [plan, other].map((side) => side.orbits.filter(isThere));
    expect(circles?.map(({ of }) => of).sort(), words).toEqual(orbits?.map(({ of }) => of).sort());
    for (const one of orbits ?? []) {
      const two = circles?.find(({ of }) => of === one.of) as typeof one;
      isNear(one.strength, two.strength);
      isNear(one.even ?? 0, two.even ?? 0);
      // Where on its ring something was that has wholly become it tells nobody anything.
      if ((one.even ?? 0) < 1 - within) isSame(one.at, two.at);
    }
    expect(other.lamps.length, words).toBe(plan.lamps.length);
    for (const one of plan.lamps) {
      isSame(one.at, (other.lamps.find(({ thing }) => thing === one.thing) as typeof one).at);
    }
  }

  test('nothing jumps as time speeds up: not where anything begins to stand still, stands, or has become its ring', () => {
    const lots = lotsOf(world, 192n);
    let count = 0;
    for (let at = 0; at < 300; at += 1) {
      const view = lots.isSo() ? lots.view() : lots.viewInto();
      const body = bodyOf(view);
      const rounds = world.things.flatMap(({ place }) => (place && 'orbit' in place ? [place.orbit] : []));
      const each = [
        ...(body ? [daysASecond(body, view.date)] : []),
        ...rounds.map((round) => 1e9 / once(round, view.date)),
      ].filter((aSecond) => aSecond > 0);
      const [{ fromRounds, toRounds }, last] = [standsStill, becomesRing.toRounds];
      const pace = lots.oneOf([fromRounds, toRounds, last]) / lots.oneOf(each);
      const [slower, faster] = [1 - 1e-8, 1 + 1e-8].map((times) => {
        return planOf(known, { ...view, pace: paceFor(times * pace, 1) }, WINDOW);
      }) as [Plan, Plan];
      expectSamePicture(slower, faster, JSON.stringify([view, pace]));
      count += slower.things.length;
    }
    expect(count).toBeGreaterThan(300);
  });

  test('nothing jumps where a ground comes in front while time races', () => {
    const lots = lotsOf(world, 193n);
    let count = 0;
    for (let at = 0; at < 300; at += 1) {
      const { away: _, kept: __, ...view } = lots.isSo() ? lots.viewOfGround() : lots.view();
      const join = joinOf(world, view);
      if (!(join > 0) || join * 1.01 > world.release.ruler.largest) continue;
      const pace: Pace = {
        days: Math.floor(10 ** lots.between(0, 11)) * lots.oneOf([1, -1]),
        nanoseconds: 0,
      };
      const outside: View = { ...view, width: join * (1 + 1e-9), pace };
      const inside = widthTo(known, outside, join * (1 - 1e-9));
      const [out, into] = [outside, inside].map((side) => planOf(known, side, WINDOW)) as [Plan, Plan];
      if (out.eye?.frame === into.eye?.frame) continue;
      const words = JSON.stringify([outside, inside]);
      expectSamePicture(out, into, words);
      const body = bodyOf(view) as Id;
      const [before, after] = [out, into].map(({ things }) => {
        return things.find(({ thing }) => thing === body)?.ball?.axes;
      });
      for (const [on, axis] of (before ?? []).entries()) {
        expect(long(minus(axis, after?.[on] ?? [9, 9, 9])), words).toBeLessThan(1e-5);
      }
      count += 1;
    }
    expect(count).toBeGreaterThan(60);
  });

  test('nor where it comes or goes by the date, whether time stands, creeps or races', () => {
    const lots = lotsOf(world, 221n);
    const onGrounds = world.things.filter(({ id }) => placeOnGround(world, id));
    const count = { standing: 0, creeping: 0, racing: 0, 'over a thing': 0, 'over the body': 0 };
    for (let at = 0; at < 1200; at += 1) {
      const thing = lots.oneOf(onGrounds).id;
      const body = bodyUnder(world, thing) as Id;
      const phases = world.parts.flatMap((part) =>
        part.kind === 'body' && part.of === body ? part.phases : [],
      );
      const phase = lots.oneOf(phases);
      const edge = lots.isSo() ? phase.date?.date : comeTo(phase);
      if (!edge || compareDates(edge, start) <= 0 || compareDates(edge, present) >= 0) continue;
      const over = lots.oneOf(['over a thing', 'over the body'] as const);
      const { away: _, kept: __, ...any } = lots.viewOf(over === 'over a thing' ? thing : body);
      const kind = lots.oneOf(['standing', 'creeping', 'racing'] as const);
      const nanoseconds = { standing: 0, creeping: lots.between(1, 1e9), racing: 10 ** lots.between(16, 24) };
      const pace = spanOf(BigInt(Math.floor(nanoseconds[kind])) * lots.oneOf([1n, -1n]));
      const joins = [rightBefore(edge), edge].map((date) => joinOf(world, { ...any, date }));
      const [least, join] = [Math.min(...joins), Math.max(...joins)];
      if (join === 0) continue;
      // Right over a pole, the plate that carries it says which way is up.
      if (Math.abs(any.angles.stars[1]) === 90) continue;
      // From half of the join on, the hour has come out as far as the ground is there.
      const width = lots.between(Math.max(least, 1e-3 * join), join / 2);
      const last: View = { ...any, date: rightBefore(edge), width, pace };
      const first = goTo(known, last, edge)?.view as View;
      const [then, now] = [last, first].map((view) => planOf(known, view, WINDOW)) as [Plan, Plan];
      if (then.eye?.frame === now.eye?.frame) continue;
      expectSamePicture(then, now, JSON.stringify([last, first]));
      count[kind] += 1;
      count[over] += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(5);
  });

  test('whatever goes round too fast beside the way is its ring at every date, and nothing of itself', () => {
    const lots = lotsOf(world, 194n);
    let count = 0;
    for (let at = 0; at < 400; at += 1) {
      const { away: _, kept: __, ...any } = lots.viewInto();
      // The same place lies under the eye at both dates.
      const angles = { ...any.angles, ground: lots.side() };
      const view: View = { ...any, angles, pin: { follows: 'body' } };
      const beside = world.things.flatMap(({ id, parent, place }) => {
        return parent === view.chosen && place && 'orbit' in place ? [{ id, orbit: place.orbit }] : [];
      });
      if (beside.length === 0) continue;
      // So fast that a year of whatever lights it is too short to be followed as well.
      const pace: Pace = { days: Math.floor(10 ** lots.between(5, 9)), nanoseconds: 0 };
      const other = lots.date(view.chosen);
      if ([view.date, other].some((date) => secondsToEnd(date, pace) < endsInSeconds)) continue;
      const [now, then] = [view.date, other].map((date) => planOf(known, { ...view, date, pace }, WINDOW));
      for (const { id, orbit } of beside) {
        if (Number(toNanoseconds(pace)) / once(orbit, view.date) < becomesRing.toRounds) continue;
        const [ring, again] = [now, then].map((plan) => plan?.orbits.find(({ of }) => of === id));
        expect(now?.things.some(({ thing }) => thing === id)).toBe(false);
        if (!ring) continue;
        expect(ring.even).toBe(1);
        count += 1;
        // The thing itself may not be there at the other date.
        if (!again || again.strength !== ring.strength) continue;
        const words = JSON.stringify([view, other, pace]);
        // The ring may have been smaller at one of the two dates. It stands at the same place on both.
        const inRadii = ({ out: [x, y, z] }: OrbitSeen, date: ExactDate): Spot => {
          const radius = radiusAt(orbit, date) / view.width;
          return [x / radius, y / radius, z / radius];
        };
        expect(long(minus(inRadii(again, other), inRadii(ring, view.date))), words).toBeLessThan(1e-9);
      }
    }
    expect(count).toBeGreaterThan(20);
  });

  const instants = instantsOf(world);

  test('whoever stops time where it lands sees nothing move: it is the same hour, and the same day of the year', () => {
    const lots = lotsOf(world, 195n);
    const count = { hour: 0, season: 0, followed: 0, 'at the end': 0 };
    for (let at = 0; at < 600; at += 1) {
      const { away: _, kept: __, ...any } = lots.isSo(3) ? lots.view() : lots.viewOfGround();
      const pace: Pace = { days: Math.floor(10 ** lots.between(0, 9)) * lots.oneOf([1, -1]), nanoseconds: 0 };
      const view: View = { ...any, pace };
      const lands = landing(known, view);
      const words = JSON.stringify([view, lands]);
      expect(compareDates(lands, start), words).toBeGreaterThanOrEqual(0);
      expect(compareDates(lands, present), words).toBeLessThanOrEqual(0);
      if (secondsToEnd(view.date, pace) < endsInSeconds) {
        // Time ends within moments. So it comes to rest there, unless a person can follow all that goes round anyway.
        expect([view.date, pace.days < 0 ? start : present], words).toContainEqual(lands);
        count['at the end'] += 1;
        continue;
      }
      const { about } = aboutAt(world, view.chosen, view.date);
      // From further off, what the view is about is one of many that go round, and does not stand still.
      if (orbitsOnWay(about).some((orbit) => view.width > wayIn.toTimes * radiusAt(orbit, view.date)))
        continue;
      // While the ground under a thing comes or goes, the eye is on its way there or back.
      const isComing = [view.date, lands].some((date) => groundUnder(world, about, date)?.from !== undefined);
      if (isComing && placeOnGround(world, about)) continue;
      const speed = Math.abs(Number(toNanoseconds(pace)));
      const periods = orbitsOnWay(about).map((orbit) => once(orbit, view.date));
      const still = periods.filter((period) => speed / period > standsStill.fromRounds);
      const body = bodyOf(view);
      const days = body ? daysASecond(body, view.date) : 0;
      const isHeld = (days * speed) / 1e9 > standsStill.fromRounds;
      const moved = Math.abs(Number(toNanoseconds(spanBetween(view.date, lands))));
      if (still.length === 0 && !isHeld) {
        expect(lands, words).toEqual(view.date);
        count.followed += 1;
        continue;
      }
      // That is less than a round away of the slowest that stands still, and one more where the release ends.
      const day = days > 0 ? 1e9 / days : 0;
      expect(moved, words).toBeLessThan(1.1 * Math.max(0, ...still) * (still.length + 1) + 2.2 * day);
      if (hasInstantBetween(view.date, lands)) continue;
      const stopped = { ...made(goTo(known, view, lands)).view, pace: STILL };
      const [running, rests] = [view, stopped].map((side) => planOf(known, side, WINDOW)) as [Plan, Plan];
      const seen = body === undefined ? undefined : bodyAndLamp(running, body);
      const after = body === undefined ? undefined : bodyAndLamp(rests, body);
      if (!seen || !after) continue;
      const [way, other] = [seen.lamp, after.lamp].map((lamp) => lamp.map((part) => part / long(lamp)));
      const off = Math.hypot(...(way ?? []).map((part, on) => part - (other?.[on] ?? 9)));
      // The lamp itself may go round something as well, and is not on the way. No two places on its orbit lie further apart
      // than the long way across, and the way to it turns by twice that at most, as a share of both its distances together.
      const { place } = thingIn(world, seen.of);
      const across = place && 'orbit' in place ? 2 * radiusAt(place.orbit, view.date) : 0;
      const aside = (2 * across) / (long(seen.lamp) * running.width + long(after.lamp) * rests.width);
      // Whatever goes round has gone on by the time in which the hour comes, and what does not stand still by all of it.
      const slack = periods.reduce((sum, period) => {
        return sum + (7 * (still.includes(period) ? day : moved)) / period;
      }, 1e-4 + aside);
      expect(off, words).toBeLessThan(slack);
      count[still.length > 0 ? 'season' : 'hour'] += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(20);
  });

  /** A view so many seconds before the end of the release, while time slows down into that from a pace. */
  function slowingDown(view: View, pace: Span, seconds: number): View {
    const before = Number(toNanoseconds(pace));
    const speed = (before * seconds) / endsInSeconds;
    const [now, left] = [speed, (-speed * seconds) / 2].map((time) => spanOf(BigInt(Math.round(time))));
    return { ...view, pace: now as Pace, date: addSpan(before < 0 ? start : present, left as Span) };
  }

  /** The same view with a pair for the ground, as it has one once its date has moved. So one place stays under the eye. */
  function withGround(lots: Lots, view: View): View {
    return { ...view, angles: { ...view.angles, ground: view.angles.ground ?? lots.side() } };
  }

  test('while time slows down into its end, the light goes over to its last hour, and nothing swings round', () => {
    const lots = lotsOf(world, 196n);
    const STEPS = 60;
    let count = 0;
    for (let at = 0; at < 200; at += 1) {
      const any = lots.viewOfGround();
      const { away: _, kept: __, ...view }: View = { ...withGround(lots, any), date: present, pace: STILL };
      const body = bodyOf(view);
      const days = body ? daysASecond(body, present) : 0;
      if (!body || days === 0) continue;
      const end = { ...view, width: Math.min(view.width, 0.5 * joinOf(world, view)) };
      // While the ground under a thing comes or goes, the eye is on its way there or back.
      if (groundUnder(world, aboutAt(world, view.chosen, present).about, present)?.from) continue;
      const pace = paceFor(1.01 * standsStill.toRounds * 10 ** lots.between(0, 9), days);
      const hourOf = (now: View) => hourIn(planOf(known, now, WINDOW), body);
      const last = hourOf(end);
      if (last === undefined) continue;
      const words = JSON.stringify([end, pace]);
      const hours = Array.from({ length: STEPS }, (_, step) => {
        return hourOf(slowingDown(end, pace, endsInSeconds * (1 - step / STEPS))) as number;
      });
      // It sets out from the hour of every picture at speed, and is as good as there in the last one.
      expect(hours[0], words).toBeCloseTo(hour.degreesPastNoon, 6);
      const steps = [...hours, last].map((past, step) => shorterWay(past - (hours[step - 1] ?? past)));
      expect(Math.abs(steps.at(-1) as number), words).toBeLessThan(0.5);
      // All of the way goes to one side. No step is much larger than the others, and all of them are less than a round.
      const all = steps.reduce((sum, step) => sum + step, 0);
      expect(Math.abs(all), words).toBeLessThan(360);
      for (const step of steps) {
        expect(step * Math.sign(all), words).toBeGreaterThan(-1e-6);
        expect(Math.abs(step), words).toBeLessThan((1.6 * Math.abs(all)) / STEPS + 1e-6);
      }
      count += 1;
    }
    expect(count).toBeGreaterThan(60);
  });

  test('nothing jumps as time begins to slow down into an end, on the way there, or as it comes to rest', () => {
    const lots = lotsOf(world, 197n);
    let count = 0;
    for (let at = 0; at < 300; at += 1) {
      const {
        away: _,
        kept: __,
        ...view
      } = withGround(lots, lots.isSo() ? lots.viewOfGround() : lots.view());
      const isBack = lots.isSo(5);
      const pace: Pace = { days: Math.floor(10 ** lots.between(0, 9)) * (isBack ? -1 : 1), nanoseconds: 0 };
      const seconds = lots.oneOf([1, lots.between(0, 1)]) * endsInSeconds;
      const [before, after] = [1 + 1e-8, 1 - 1e-8].map((times) => {
        return planOf(known, slowingDown(view, pace, seconds * times), WINDOW);
      }) as [Plan, Plan];
      expectSamePicture(before, after, JSON.stringify([view, pace, seconds]));
      count += before.things.length;
      // What a person can follow goes on by itself, and is there by then. A ring shows its body again before that.
      const end = isBack ? start : present;
      const [last, rests] = [slowingDown(view, { days: isBack ? -9 : 9, nanoseconds: 0 }, 1e-4), view].map(
        (now) => planOf(known, now === view ? { ...view, date: end, pace: STILL } : now, WINDOW),
      ) as [Plan, Plan];
      expectSamePicture(last, rests, JSON.stringify([view, 'at rest']), 1e-4);
    }
    expect(count).toBeGreaterThan(300);
  });

  function hasInstantBetween(date: ExactDate, other: ExactDate): boolean {
    const [first, last] = [date, other].toSorted(compareDates) as [ExactDate, ExactDate];
    return instants.some((instant) => compareDates(first, instant) <= 0 && compareDates(instant, last) <= 0);
  }
});
