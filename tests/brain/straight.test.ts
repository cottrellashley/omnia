import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { addSpan, compareDates, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { type Flight, flightAtPace, flightTo, flownOn } from '../../engine/brain/flight.ts';
import { runTo } from '../../engine/brain/time.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { ballOf, placeOnGround } from '../oracles/ground.ts';
import { zoomed } from '../oracles/moves.ts';
import { inFull, type Picture, pictureOf } from '../oracles/picture.ts';
import { lengthOf, middleOf } from '../oracles/pin.ts';
import { divide, exactly, precise, toNumber } from '../oracles/precise.ts';
import { add, dot, scaled, subtract, type Vector } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { JUMP, pixelsApart } from './apart.ts';
import { farMoons } from './far-moons.ts';
import { blockOf, knownIn, made } from './known.ts';
import { type Lots, lotsOf } from './views.ts';

/*
 * A flight that leads straight from one thing in space to another, by decision note D-0091. What holds for every flight is
 * in `flight.test.ts`. Here is what makes a straight one: the eye turns to where it goes, and then goes forward.
 */

const { arrival, straight: turns } = limits.pictures;

const CASES: readonly [string, () => World][] = [
  ...WORLDS.map((name): [string, () => World] => [`tiny world ${name}`, () => tinyWorld(name)]),
  ['a world with moons round far planets', farMoons],
];

const HOUR = 3_600_000_000_000n;
const pacesOf = (...paces: readonly bigint[]) => paces.flatMap((pace) => [spanOf(pace), spanOf(-pace)]);
/** The paces of time at which things in space are seen to move, and are where they are. */
const SLOW = [STILL, ...pacesOf(1_000_000_000n, 60_000_000_000n, 2n * HOUR)];
const FAST = pacesOf(30n * 24n * HOUR, 365n * 24n * HOUR, 36_500n * 24n * HOUR);

describe.each(CASES)('%s', { timeout: 60_000 }, (_, worldOf) => {
  const world = worldOf();
  const known = knownIn(blockOf(world));
  const { start, present } = world.release;

  /** Everything in space that is a ball at the end of the block. */
  const balls = world.things.flatMap(({ id }) => {
    return ballOf(world, id, present) && !placeOnGround(world, id) ? [id] : [];
  });

  /** A view as a flight to something ends, from any other. */
  function arrivedAt(lots: Lots, to: Id, pace: Pace = STILL): View {
    const { date, ...view } = lots.view();
    const at = lots.isSo() ? present : date;
    return made(flightTo(known, { ...view, date: at, pace }, { to })).end;
  }

  /** Any straight flight, from any view that has room for the time that goes by on it. */
  function anyStraight(lots: Lots, pace: Pace = STILL): { from: View; to: Id; flight: Flight } {
    for (let tries = 0; tries < 2000; tries += 1) {
      const from = lots.isSo(4) ? { ...lots.view(), pace } : arrivedAt(lots, lots.thing(), pace);
      const last = addSpan(from.date, spanOf(toNanoseconds(pace) * 8n));
      if (compareDates(last, present) > 0 || compareDates(last, start) < 0) continue;
      const to = lots.thing();
      const flight = made(flightTo(known, from, { to }));
      if (flight.straight) return { from, to, flight };
    }
    throw new Error('No flight of 2,000 leads straight.');
  }

  /** The view so far on a flight, by as many pictures as somebody sees of it. */
  function* pictures(from: View, flight: Flight): Generator<{ view: View; time: number }> {
    const all = Math.round(flight.seconds * 60);
    let view = from;
    for (let picture = 1; picture <= all; picture += 1) {
      const run = { from: from.date, pictures: picture, aSecond: 60 };
      const { view: later } = made(runTo(known, view, run));
      view = made(flownOn(known, flight, later, (picture - 1) / all, picture / all));
      yield { view, time: picture / all };
    }
  }

  const inWords = (from: View, to: Id, time: number) =>
    `${time} of the time to ${to} from ${JSON.stringify(from)}`;

  /** Where the eye of a picture stands. */
  function eyeOf({ middle, high, eye, width, perspective }: Picture): Vector {
    return add(middle, scaled(eye[2], high + precise(exactly(width / perspective))));
  }

  /** Where the middle of a thing is, or of the body on whose ground it lies. */
  function placeIn(chosen: Id, date: View['date']): Vector {
    return middleOf(world, bodyOf(aboutAt(world, chosen, date).about), date);
  }

  function bodyOf(id: Id): Id {
    if (!placeOnGround(world, id)) return id;
    return bodyOf(world.things.find((thing) => thing.id === id)?.parent ?? id);
  }

  /** By how many degrees the eye looks past something. In a flat picture it stands nowhere, and looks past nothing. */
  function lookingPast(view: View, id: Id): number {
    const picture = pictureOf(world, view);
    if (picture.perspective === 0) return 0;
    const way = subtract(placeIn(id, view.date), eyeOf(picture));
    const cosine = -toNumber(divide(dot(way, picture.eye[2]), lengthOf(way)));
    return (Math.acos(Math.min(1, cosine)) * 180) / Math.PI;
  }

  /** How far apart the middles of two things are, or of the bodies on whose ground they lie. */
  function apartAt(one: Id, other: Id, date: View['date']): number {
    return toNumber(lengthOf(subtract(placeIn(one, date), placeIn(other, date))));
  }

  /** A date from which time can run for a while at every slow pace, and stays in the block. */
  const withRoom = addSpan(present, spanOf(-10n * 2n * HOUR));

  test('one between any two balls that lie far apart leads straight, with time at rest or slow, and never where they whirl', () => {
    const lots = lotsOf(world, 1601n);
    const count = { straight: 0, 'too close together': 0 };
    for (const [one, other] of balls.flatMap((one) => balls.map((other) => [one, other] as const))) {
      if (one === other) continue;
      const { radius } = made(ballOf(world, other, present));
      const from = { ...arrivedAt(lots, one), date: withRoom };
      const isFar = apartAt(one, other, from.date) > 4.01 * arrival.radii * radius;
      for (const pace of SLOW) {
        const { straight } = made(flightTo(known, { ...from, pace }, { to: other }));
        const words = `at ${JSON.stringify(pace)}, ${inWords(from, other, 0)}`;
        if (isFar) expect(straight, words).toBeDefined();
        count[isFar ? 'straight' : 'too close together'] += 1;
      }
    }
    expect(count.straight).toBeGreaterThan(20);
  });

  /** How many times the width doubles in a second as the eye rises, at the least. Slower than that would look like a stop. */
  const LEAST_PACE = 0.3;

  test('one from close over a ground rises straight up from it, turns meanwhile, and stands still at no time', () => {
    const lots = lotsOf(world, 1606n);
    let count = 0;
    for (let at = 0; at < 1500 && count < 25; at += 1) {
      const from: View = { ...lots.viewOfGround(), pace: STILL };
      const other = lots.oneOf(balls);
      const [here, there] = [from.chosen, other].map((id) => aboutAt(world, id, from.date));
      if (from.away || here?.state !== 'there' || there?.state !== 'there' || there.about !== other) continue;
      const [ground, goal] = [bodyOf(here.about), other].map((id) => ballOf(world, id, from.date));
      if (!ground || !goal || ground.from || goal.from) continue;
      const isClose = from.width < 0.09 * ground.radius;
      const isFar = apartAt(from.chosen, other, from.date) > 60 * Math.max(ground.radius, goal.radius);
      if (!isClose || !isFar) continue;
      const flight = made(flightTo(known, from, { to: other }));
      expect(flight.straight?.rises, inWords(from, other, 0)).toBeDefined();
      const { rises, leaves } = made(flight.straight);
      const { clear } = made(rises);
      let [before, isOver]: [View, boolean] = [from, false];
      for (const { view, time } of pictures(from, flight)) {
        const words = `${inWords(from, other, time)}, which goes over at ${made(leaves).over} of the way`;
        if (time <= clear) {
          // Up to there it is a zoom like any other.
          expect(pixelsApart(world, view, zoomed(world, from, view.width)), words).toBeLessThan(JUMP);
        }
        isOver ||= view.chosen !== from.chosen;
        if (!isOver && time > 0.1) {
          expect(60 * Math.log2(view.width / before.width), words).toBeGreaterThan(LEAST_PACE);
        }
        before = view;
      }
      expect(isOver, inWords(from, other, 1)).toBe(true);
      count += 1;
    }
    expect(count).toBeGreaterThan(8);
  });

  test('it turns to where it goes, and then has that in the middle of the picture all the way', () => {
    const lots = lotsOf(world, 1602n);
    for (const pace of [...SLOW, STILL, STILL, STILL]) {
      const { from, to, flight } = anyStraight(lots, pace);
      const { turned, sets, rises: { clear, rests } = { clear: 0, rests: 0 } } = made(flight.straight);
      let past = clear > 0 ? undefined : lookingPast(from, to);
      let before = past ?? 180;
      for (const { view, time } of pictures(from, flight)) {
        if (time < clear) continue;
        const words = `at ${JSON.stringify(pace)}, ${inWords(from, to, time)}`;
        const now = lookingPast(view, to);
        past ??= now;
        if (time < turned) expect(now, words).toBeLessThan(before + 0.5);
        else expect(now, words).toBeLessThan(0.02);
        before = now;
      }
      // Half of the way round takes so long, and less takes less. What is up may turn as well. The eye goes forward before
      // all of it is done. After a rise, the first picture may already show a little of the turn.
      const long = (turned - clear) * flight.seconds;
      const least = made(past) - (clear > 0 ? 0.5 : 0);
      expect(long).toBeGreaterThan(turns.turnsInSeconds * Math.sqrt(Math.max(0, least) / 180) - 1e-6);
      expect(long).toBeLessThan(turns.turnsInSeconds + 1e-6);
      const goes = clear + ((turned - clear) * turns.setsOffAtPercent) / 100;
      if (goes < 0.9 * rests || rests === 0) expect(sets).toBeCloseTo(goes, 9);
      else expect(sets).toBeLessThan(rests);
    }
  });

  test('it only ever goes away from the first thing, and then only ever nearer to the other one', () => {
    const lots = lotsOf(world, 1603n);
    const count = { 'past the first': 0, 'right at the other': 0 };
    for (let at = 0; at < 60; at += 1) {
      const { from, to, flight } = anyStraight(lots);
      const { leaves } = made(flight.straight);
      const steps = 40;
      // As a picture gets flat close over a ground, its eye goes back from there without end.
      const farFrom = (view: View, id: Id) => {
        const picture = pictureOf(world, view);
        if (picture.perspective < inFull() * (1 - 1e-12)) return undefined;
        return toNumber(lengthOf(subtract(placeIn(id, view.date), eyeOf(picture))));
      };
      let [view, isOver] = [from, !leaves];
      let first = farFrom(from, from.chosen);
      for (let step = 1; step <= steps; step += 1) {
        const next = made(flownOn(known, flight, view, (step - 1) / steps, step / steps));
        const words = inWords(from, to, step / steps);
        // The view is about the other thing from half-way on, and never about the first one again.
        const isNow = isOver || (next.chosen === to && next.chosen !== view.chosen);
        const [before, now] = [view, next].map((view) => farFrom(view, isNow ? to : from.chosen));
        if (now !== undefined && before !== undefined && isOver === isNow) {
          const slip = 1 + 1e-9;
          if (isNow) expect(now, words).toBeLessThanOrEqual(before * slip);
          else expect(now, words).toBeGreaterThanOrEqual(before / slip);
        }
        const far = farFrom(next, from.chosen);
        if (leaves && far !== undefined) {
          first ??= far;
          expect(far, words).toBeGreaterThan(first * (1 - 1e-9));
        }
        [view, isOver] = [next, isNow];
      }
      expect(isOver, inWords(from, to, 1)).toBe(true);
      count[leaves ? 'past the first' : 'right at the other'] += 1;
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(5);
  });

  test('another pace may set in on the way. The picture stays, and the end is well seen on the date that it has then', () => {
    const lots = lotsOf(world, 1604n);
    const count = { 'straight on': 0, 'out and in again': 0 };
    for (let at = 0; at < 60; at += 1) {
      const { from, to, flight } = anyStraight(lots, lots.oneOf(SLOW));
      const all = Math.round(flight.seconds * 60);
      const picture = lots.whole(0, all);
      const later = made(runTo(known, from, { from: from.date, pictures: picture, aSecond: 60 })).view;
      const pace = lots.oneOf([...SLOW, ...FAST]);
      const last = addSpan(later.date, spanOf(toNanoseconds(pace) * 8n));
      if (compareDates(last, present) > 0 || compareDates(last, start) < 0) continue;
      const view: View = { ...made(flownOn(known, flight, later, 0, picture / all)), pace };
      const run = { from: later.date, pictures: 0, aSecond: 60 };
      const next = made(flightAtPace(known, flight, view, picture / all, run));
      const words = `${inWords(from, to, picture / all)}, and then at ${JSON.stringify(pace)}`;
      const onward = (share: number) => made(flownOn(known, next.flight, view, next.gone, share));
      expect(pixelsApart(world, onward(Math.min(1, next.gone + 1e-11)), view), words).toBeLessThan(JUMP);
      count[next.flight.straight ? 'straight on' : 'out and in again'] += 1;

      const left = Math.round((1 - next.gone) * next.flight.seconds * 60);
      let now = view;
      for (let more = 1; more <= left; more += 1) {
        const { view: ran } = made(runTo(known, now, { ...run, pictures: more }));
        const [before, share] = [more - 1, more].map((gone) => next.gone + ((1 - next.gone) * gone) / left);
        now = made(flownOn(known, next.flight, ran, before as number, share as number));
      }
      if (left > 0) expect(now.date, words).toEqual(next.flight.end.date);
      expect(now.chosen, words).toBe(to);
      if (next.flight.straight) expect(pixelsApart(world, now, next.flight.end), words).toBeLessThan(JUMP);
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(5);
  });

  test('it waits where a page is missing that says where something lies', () => {
    const { from, flight } = anyStraight(lotsOf(world, 1605n));
    const nothing = { ...known, thing: () => undefined, outside: () => undefined };
    expect(flownOn(nothing, flight, from, 0, 0.5)).toBeUndefined();
    expect(flightAtPace(nothing, flight, from, 0.5)).toBeUndefined();
  });
});
