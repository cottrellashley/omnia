import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import {
  compareDates,
  type ExactDate,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import { periodAt, radiusAt } from '../../contract/turns.ts';
import type { View } from '../../contract/view.ts';
import { type PaceNow, runToPace, stoppedAt } from '../../engine/brain/changing.ts';
import { isChanging, type Run, roundsByOf, speedOf } from '../../engine/brain/clock.ts';
import { paceOf } from '../../engine/brain/flow.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { dateAfter, goTo } from '../../engine/brain/time.ts';
import type { OrbitSeen, Plan, Spot } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { groundUnder, thingIn } from '../oracles/ground.ts';
import { joinOf } from '../oracles/pin.ts';
import { shorterWay } from '../oracles/sides.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { dot, hourIn, long, minus } from './hours.ts';
import { blockOf, knownIn, made } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * What a picture shows while time goes over from one pace to another, by decision note D-0232. The light and all that goes
 * round swing over by and by. Until then each picture went by its own speed, and passed all that lies between the two paces
 * within a few pictures.
 */

const PICTURES = 60;
const DEGREES = 180 / Math.PI;
const { standsStill, becomesRing } = limits.fastTime;
const { endsInSeconds, turnsInSeconds } = limits.pictures.changeOfPace;

/**
 * So far a light may go in one picture, in degrees. One that goes round once a second goes 6 by itself, and a change takes
 * it 9 more where that is quickest. It takes it further where the light has gone on by itself meanwhile.
 */
const FURTHEST = 18;

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const { start, present } = world.release;

  /** Somebody who sets one pace after another, and the pictures that come of it. */
  class Watched {
    run: Run | undefined;
    view: View;
    constructor(view: View) {
      this.view = { ...view, pace: STILL };
    }
    get now(): PaceNow {
      const { run, view } = this;
      if (!run) return stoppedAt(view.date);
      const pace = paceOf(known, view);
      return { speed: speedOf(run, pace), roundsBy: roundsByOf(run, pace) };
    }
    set(pace: Pace): void {
      const { now } = this;
      this.view = { ...this.view, pace };
      this.run = runToPace(known, this.view, now, PICTURES);
    }
    next(): void {
      if (!this.run) return;
      this.run = { ...this.run, pictures: this.run.pictures + 1 };
      this.view = made(goTo(known, this.view, dateAfter(known, this.view, this.run))).view;
      if (isStill(this.view.pace) && !isChanging(this.run)) this.run = undefined;
    }
    get isChanging(): boolean {
      return this.run !== undefined && isChanging(this.run);
    }
    get plan(): Plan {
      const { view, now } = this;
      return planOf(
        known,
        this.isChanging ? { ...view, pace: now.speed, roundsBy: now.roundsBy } : view,
        WINDOW,
      );
    }
    /** Whether time is about to come to an end of the release. There the picture goes over to how it looks at that. */
    get isEnding(): boolean {
      const speed = Number(toNanoseconds(this.now.speed));
      const { date } = this.view;
      if (compareDates(date, start) <= 0 || compareDates(date, present) >= 0) return true;
      const left = (end: ExactDate) => (2 * Number(toNanoseconds(spanBetween(date, end)))) / speed;
      return speed !== 0 && left(speed < 0 ? start : present) < 1.1 * endsInSeconds;
    }
  }

  /** Each picture that comes while somebody sets one pace after another, for as long as no end of the release is near. */
  function* plansOf(watched: Watched, paces: readonly Pace[], lots: Lots): Generator<Plan> {
    yield watched.plan;
    for (const pace of paces) {
      watched.set(pace);
      for (let left = lots.whole(1, 100); left > 0; left -= 1) {
        watched.next();
        if (watched.isEnding) return;
        yield watched.plan;
      }
    }
  }

  function bodyOf({ chosen, date }: View): Id | undefined {
    return groundUnder(world, aboutAt(world, chosen, date).about, date)?.body;
  }

  interface OverGround {
    readonly view: View;
    readonly body: Id;
    /** How long that takes to turn round once, in nanoseconds. */
    readonly day: number;
  }

  /** A view of a ground that turns, so close that the hour has come out in full. */
  function overGround(lots: Lots): OverGround | undefined {
    const { away: _, kept: __, ...view } = lots.viewOfGround();
    const body = bodyOf(view);
    const turn = body && thingIn(world, body).frame.turn;
    if (!body || !turn) return undefined;
    const day = Number(toNanoseconds(periodAt(turn, view.date)));
    return { view: { ...view, width: Math.min(view.width, 0.5 * joinOf(world, view)) }, body, day };
  }

  /** So many rounds in a second of watching, of something that takes so many nanoseconds for one, and no more than can be. */
  function paceFor(rounds: number, once: number): Pace {
    return spanOf(BigInt(Math.round(Math.min(1e25, Math.max(-1e25, rounds * once)))));
  }

  /** So slow that a person can follow each day, or so fast that the light has come to a stand. Or time stops. */
  function anyRounds(lots: Lots): number {
    const { fromRounds, toRounds } = standsStill;
    const some = [0, lots.between(0.05, fromRounds), toRounds * 10 ** lots.between(0, 5)];
    return lots.oneOf(some) * lots.oneOf([1, 1, 1, -1]);
  }

  test('the light swings over and never flips, however often and however quickly somebody sets another pace', () => {
    const lots = lotsOf(world, 1301n);
    const count = { pictures: 0, swung: 0 };
    for (let at = 0; at < 45; at += 1) {
      const over = overGround(lots);
      if (!over) continue;
      const watched = new Watched(over.view);
      const paces = [anyRounds(lots), anyRounds(lots), anyRounds(lots)].map((rounds) =>
        paceFor(rounds, over.day),
      );
      const hours: number[] = [];
      for (const plan of plansOf(watched, paces, lots)) {
        const hour = bodyOf(watched.view) === over.body ? hourIn(plan, over.body) : undefined;
        if (hour === undefined) break;
        const words = JSON.stringify([over.view, watched.run]);
        expect(Math.abs(shorterWay(hour - (hours.at(-1) ?? hour))), words).toBeLessThan(FURTHEST);
        hours.push(hour);
      }
      count.pictures += hours.length;
      const [first = 0, last = 0] = [hours[0], hours.at(-1)];
      if (Math.abs(shorterWay(first - last)) > 30) count.swung += 1;
    }
    expect(count.pictures).toBeGreaterThan(2000);
    expect(count.swung).toBeGreaterThan(8);
  });

  test('time keeps the slower of the two paces for as long as the light swings over', () => {
    const lots = lotsOf(world, 1302n);
    const count = { first: 0, last: 0 };
    for (let at = 0; at < 60; at += 1) {
      const over = overGround(lots);
      if (!over) continue;
      const { view, day } = over;
      const watched = new Watched(view);
      const [slow, fast] = [lots.oneOf([0, lots.between(0.05, 0.9)]), lots.between(2, 50)];
      const speeds = [slow, fast].map((rounds) => paceFor(rounds, day)) as [Pace, Pace];
      for (const [pace, before] of [speeds, speeds.toReversed()] as [Pace, Pace][]) {
        // Time runs at the one, until nothing changes any more. Then somebody sets the other one.
        watched.set(before);
        while (watched.isChanging) watched.next();
        if (watched.isEnding || isStill(pace)) continue;
        watched.set(pace);
        const isFaster = pace === speeds[1];
        while (watched.isChanging) {
          const last = watched.now;
          watched.next();
          const { speed, roundsBy } = watched.now;
          const swings =
            JSON.stringify(roundsBy.map(({ counts }) => counts)) !==
            JSON.stringify(last.roundsBy.map(({ counts }) => counts));
          if (!swings || !watched.isChanging) continue;
          expect([last.speed, speed]).toContainEqual(speeds[0]);
          count[isFaster ? 'first' : 'last'] += 1;
        }
      }
    }
    expect(count.first).toBeGreaterThan(50);
    expect(count.last).toBeGreaterThan(50);
  });

  const onOrbits = world.things.flatMap(({ id, parent, place }) => {
    return parent && place && 'orbit' in place ? [{ id, parent, orbit: place.orbit }] : [];
  });

  test('what a view is about swings over on its orbit as well', () => {
    const lots = lotsOf(world, 1303n);
    let count = 0;
    for (let at = 0; at < 60; at += 1) {
      const { id, parent, orbit } = lots.oneOf(onOrbits);
      const { away: _, kept: __, ...any } = lots.viewOf(id);
      const { eccentricity = 0 } = orbit;
      const view: View = { ...any, width: 10 ** lots.between(-2, -1) * radiusAt(orbit, any.date) };
      const watched = new Watched(view);
      const round = Number(toNanoseconds(periodAt(orbit, view.date)));
      /** Where it lies on its orbit is seen by the way from there to what it goes round. */
      const wayIn = ({ things }: Plan): Spot | undefined => {
        const [it, middle] = [id, parent].map((id) => things.find(({ thing }) => thing === id));
        return it && middle && minus(middle.at, it.at);
      };
      // Where it comes nearest to that it goes so many times as fast as in the mean.
      const quickest = (1 + eccentricity) ** 2 / (1 - eccentricity ** 2) ** 1.5;
      const paces = [anyRounds(lots), anyRounds(lots)].map((rounds) => paceFor(rounds, round));
      let last: Spot | undefined;
      for (const plan of plansOf(watched, paces, lots)) {
        // Over a ground it is the hour that tells the way there.
        const way = plan.eye?.frame === 'stars' ? wayIn(plan) : undefined;
        if (way && last) {
          const turned = Math.acos(Math.min(1, dot(way, last) / (long(way) * long(last)))) * DEGREES;
          expect(turned, JSON.stringify([view, watched.run])).toBeLessThan(FURTHEST * quickest);
          count += 1;
        }
        last = way;
      }
    }
    expect(count).toBeGreaterThan(500);
  });

  test('a ring comes in by and by, and so it goes', () => {
    const lots = lotsOf(world, 1305n);
    // The quickest that anything goes over that takes half a second in all.
    const most = (1.1 * 1.5) / (turnsInSeconds * PICTURES);
    let count = 0;
    for (let at = 0; at < 60; at += 1) {
      const { away: _, kept: __, ...view } = lots.viewInto();
      const one = onOrbits.find(({ parent }) => parent === view.chosen);
      if (!one) continue;
      const watched = new Watched(view);
      const round = Number(toNanoseconds(periodAt(one.orbit, view.date)));
      const whole = becomesRing.toRounds;
      const paces = [2 * whole, 0.5, 100 * whole, 0].map((rounds) => paceFor(rounds, round));
      let last: OrbitSeen | undefined;
      for (const { orbits } of plansOf(watched, paces, lots)) {
        const ring = orbits.find((orbit) => orbit.of === one.id);
        if (ring && last) {
          const strongest = Math.max(ring.strength, last.strength);
          const comes = Math.abs((ring.even ?? 0) - (last.even ?? 0)) * strongest;
          expect(comes, JSON.stringify([view, one.id, watched.run])).toBeLessThan(most);
          count += 1;
        }
        last = ring;
      }
    }
    expect(count).toBeGreaterThan(500);
  });

  test('it takes no longer than the light has to go, and no time at all where nothing goes round', () => {
    const lots = lotsOf(world, 1304n);
    const root = world.things.find(({ parent }) => parent === undefined)?.id as Id;
    const wide: View = { ...lots.viewOf(root), width: world.release.ruler.largest / 10, date: present };
    const alone = new Watched(wide);
    alone.set({ days: -1e9, nanoseconds: 0 });
    expect(alone.run?.change?.turn?.halves).toBe(0);
    let count = 0;
    for (let at = 0; at < 60; at += 1) {
      const over = overGround(lots);
      if (!over) continue;
      const watched = new Watched(over.view);
      const before = hourIn(watched.plan, over.body);
      watched.set(paceFor(lots.between(2, 1000), over.day));
      const { halves = 0 } = watched.run?.change?.turn ?? {};
      expect(halves).toBeLessThanOrEqual(2 * turnsInSeconds * PICTURES);
      if (before === undefined || halves === 0) continue;
      while (watched.run && 2 * watched.run.pictures < halves) watched.next();
      const after = hourIn(watched.plan, over.body);
      if (watched.isEnding || after === undefined) continue;
      // Half of the way round takes the whole time. A season may have further to go than the hour.
      const apart = Math.abs(shorterWay(after - before)) / 180;
      expect(halves / (2 * turnsInSeconds * PICTURES)).toBeGreaterThan(apart - 0.05);
      count += 1;
    }
    expect(count).toBeGreaterThan(20);
  });
});
