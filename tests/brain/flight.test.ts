import { describe, expect, test } from 'vitest';
import { directionOf, dot as dotOf } from '../../contract/directions.ts';
import { linkOf, readLink } from '../../contract/link.ts';
import type { Id } from '../../contract/names.ts';
import { faultsOnWay } from '../../contract/opened.ts';
import type { Thing } from '../../contract/things.ts';
import { addSpan, compareDates, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { type Flight, flightTo, flownOn } from '../../engine/brain/flight.ts';
import { runTo } from '../../engine/brain/time.ts';
import { groundUnder, wayTo } from '../../engine/brain/tree.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { ballOf, placeOnGround } from '../oracles/ground.ts';
import { largestSize, ownWidth, sizeAt, sizeOf, widestOn, wideWith } from '../oracles/growth.ts';
import { insideOf } from '../oracles/inside.ts';
import { clicked, zoomed } from '../oracles/moves.ts';
import { middleIn, pictureOf, seenAt } from '../oracles/picture.ts';
import { frameOf, groundOf, lengthOf, middleOf, onGround, starAxes } from '../oracles/pin.ts';
import { divide, ONE, toNumber } from '../oracles/precise.ts';
import { dot, scaled, subtract, type Vector } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { JUMP, PIXELS, pixelsApart } from './apart.ts';
import { farMoons } from './far-moons.ts';
import { blockOf, knownIn, made } from './known.ts';
import { CLOSEST, spotsIn } from './spots.ts';
import { type Lots, lotsOf } from './views.ts';

/* A flight, by decision note D-0091: over any two things, with time at rest and while it runs. */

const { arrival, flight: takes, straight: turns } = limits.pictures;

/** How much of a way is done after so much of its time. It starts and stops gently. */
const softly = (share: number) => share * share * (3 - 2 * share);

const CASES: readonly [string, () => World][] = [
  ...WORLDS.map((name): [string, () => World] => [`tiny world ${name}`, () => tinyWorld(name)]),
  ['a world with moons round far planets', farMoons],
];

describe.each(CASES)('%s', { timeout: 60_000 }, (_, worldOf) => {
  const world = worldOf();
  const known = knownIn(blockOf(world));
  const { ruler, start, present } = world.release;
  const { groundIn, wayUnder, drawnOn, asideIn, isRoundPole } = spotsIn(world);

  /** A view, and a thing that somebody flies to from there. Often the view stands where another flight has ended. */
  function anyFlight(
    lots: Lots,
    pace: Pace = STILL,
    mayBe: (from: View) => boolean = () => true,
  ): { from: View; to: Id; flight: Flight } {
    const drawn = { ...lots.view(), pace };
    if (!mayBe(drawn)) return anyFlight(lots, pace, mayBe);
    const other = lots.isSo() ? flightTo(known, drawn, { to: lots.thing() })?.end : undefined;
    const from = other ? { ...other, date: drawn.date } : drawn;
    const to = lots.thing();
    return { from, to, flight: made(flightTo(known, from, { to })) };
  }

  const inWords = (from: View, to: Id, share: number) =>
    `${share} of the way to ${to} from ${JSON.stringify(from)}`;

  test('it ends where the thing is well seen: a ball from its lit side, a place from above, all else from over its level', () => {
    const lots = lotsOf(world, 1501n);
    const ringed = new Set(
      world.parts.flatMap(({ kind, name, of }) => {
        return kind === 'swarm' && name === 'rings' ? [of] : [];
      }),
    );
    const count = {
      'a lit ball': 0,
      'a place on a ground': 0,
      'what is no ball': 0,
      ...(ringed.size > 0 && { 'a ball with rings': 0 }),
    };
    for (let at = 0; at < 600; at += 1) {
      const { from, to, flight } = anyFlight(lots);
      const { end } = flight;
      const words = inWords(from, to, 1);
      const { about } = aboutAt(world, to, from.date);
      expect(end.chosen, words).toBe(to);
      const picture = pictureOf(world, end);
      const middle = middleOf(world, about, end.date);
      const place = placeOnGround(world, about);
      const ball = ballOf(world, about, end.date);
      const widest = widestOn(world, to, end.date);
      const isOnRuler = end.width > ruler.smallest && end.width < widest * (1 - 1e-9);
      if (place) {
        // While a ground comes or goes under it, the eye is on its way there.
        const ground = groundUnder(wayTo(known, about) ?? [], end.date);
        if (frameOf(world, end) !== 'ground' || ground?.ball.from) continue;
        const [right, up] = seenAt(picture, middleIn(world, end, about));
        expect(Math.hypot(right, up), words).toBeLessThan(1e-6);
        count['a place on a ground'] += 1;
      } else if (ball) {
        const { width, perspective, high } = picture;
        if (isOnRuler) {
          expect((width / perspective + toNumber(high)) / ball.radius, words).toBeCloseTo(arrival.radii, 9);
        }
        const lamp = brightestFor(about, end);
        // Over a ground that is in front already, the eye stays where it is.
        if (!lamp || !(flight.turn || flight.straight)) continue;
        const way = subtract(middleOf(world, lamp, end.date), middle);
        const [, , up] = starAxes(world, about);
        const [toLamp, toEye] = [scaled(way, divide(ONE, lengthOf(way))), picture.eye[2]];
        if (ringed.has(about)) {
          // The eye sees the side of the rings that is lit, and the lamp stands beside it as over any other ball.
          const [lit, over] = [toLamp, toEye].map((to) => asDegrees(Math.asin(toNumber(dot(to, up)))));
          expect(over, words).toBeCloseTo(arrival.degreesOverRings * Math.sign(lit as number), 6);
          const [one, other] = [toLamp, toEye].map((to) => subtract(to, scaled(up, dot(to, up))));
          expect(degreesBetween(one as Vector, other as Vector), words).toBeCloseTo(
            arrival.degreesBesideLamp,
            6,
          );
          count['a ball with rings'] = (count['a ball with rings'] ?? 0) + 1;
          continue;
        }
        const most = arrival.degreesBesideLamp + arrival.degreesOverLamp / 4;
        expect(degreesBetween(toLamp, toEye), words).toBeLessThan(most);
        count['a lit ball'] += 1;
      } else {
        const { reach, parent } = world.things.find(({ id }) => id === about) as Thing;
        const own = reach?.sizes ? toNumber(sizeAt(world, about, end.date)) : sizeOf(world, about);
        // The whole is seen where it fills the picture once it has swelled up.
        const isWhole = reach?.sizes && parent === undefined;
        const size = isWhole ? largestSize(world, about) * (widest / ruler.largest) : own;
        if (size > 0 && isOnRuler) {
          expect((2 * size) / end.width, words).toBeCloseTo(arrival.percentOfPicture / 100, 9);
        }
        if (about !== to) continue;
        expect(Math.abs(end.angles.stars[1]), words).toBeGreaterThan(arrival.degreesOverLevel - 1e-6);
        count['what is no ball'] += 1;
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(20);
  });

  const asDegrees = (angle: number) => (angle * 180) / Math.PI;

  function degreesBetween(one: Vector, other: Vector): number {
    const cosine = toNumber(dot(one, other)) / (toNumber(lengthOf(one)) * toNumber(lengthOf(other)));
    return asDegrees(Math.acos(Math.min(1, cosine)));
  }

  /** What gives a thing the most light, of all in the world that is a ball. A lamp itself is lit by nothing. */
  function brightestFor(id: Id, { date }: View): Id | undefined {
    const lamps = world.things.flatMap((thing) => {
      const { watts = 0 } = ballOf(world, thing.id, date)?.light ?? {};
      return watts > 0 ? [{ id: thing.id, watts }] : [];
    });
    if (lamps.some((lamp) => lamp.id === id)) return undefined;
    const middle = middleOf(world, id, date);
    const bright = lamps.map(({ id, watts }) => {
      return { id, bright: watts / toNumber(lengthOf(subtract(middleOf(world, id, date), middle))) ** 2 };
    });
    return bright.sort((one, other) => other.bright - one.bright)[0]?.id;
  }

  test('the last picture is that of its end, and nothing is left over there', () => {
    const lots = lotsOf(world, 1502n);
    for (let at = 0; at < 300; at += 1) {
      const { from, to, flight } = anyFlight(lots);
      const steps = [0, lots.share(), lots.share(), 1].sort((one, other) => one - other);
      const last = steps.slice(1).reduce((view, share, at) => {
        return made(flownOn(known, flight, view, steps[at] as number, share));
      }, from);
      const words = inWords(from, to, 1);
      expect(last, words).toMatchObject({ chosen: to, width: flight.end.width, date: from.date });
      expect(last.away, words).toBeUndefined();
      expect(pixelsApart(world, last, flight.end), words).toBeLessThan(JUMP);
    }
  });

  test('to a thing that somebody wants to see just so wide it comes just so close', () => {
    const lots = lotsOf(world, 1512n);
    for (let trial = 0; trial < 150; trial += 1) {
      const { from, to, flight: other } = anyFlight(lots);
      const width = Math.min(widestOn(world, to, from.date), other.end.width * 10 ** lots.between(-4, 0.5));
      const flight = made(flightTo(known, from, { to, width }));
      const steps = [0, lots.share(), 1];
      const last = steps.slice(1).reduce((view, share, at) => {
        return made(flownOn(known, flight, view, steps[at] as number, share));
      }, from);
      const words = `${width} wide, ${inWords(from, to, 1)}`;
      expect(last, words).toMatchObject({ chosen: to, width: flight.end.width });
      expect(last.width / Math.max(width, ruler.smallest), words).toBeCloseTo(1, 9);
      expect(pixelsApart(world, last, flight.end), words).toBeLessThan(JUMP);
    }
  });

  function faultsOf(view: View) {
    const [way, wayToKept] = [view.chosen, view.kept?.thing].map((id) => (id && wayTo(known, id)) || []);
    return faultsOnWay(view, way ?? [], wayToKept ?? []);
  }

  test('the view goes out, and then only in, and every picture on the way can be opened as a link', () => {
    const lots = lotsOf(world, 1503n);
    for (let at = 0; at < 100; at += 1) {
      const { from, to, flight } = anyFlight(lots);
      if (faultsOf(from).length > 0) continue;
      let [view, isIn] = [from, false];
      for (let step = 1; step <= 40; step += 1) {
        const next = made(flownOn(known, flight, view, (step - 1) / 40, step / 40));
        const words = inWords(from, to, step / 40);
        const slip = 1 + 1e-12;
        if (isIn) expect(next.width, words).toBeLessThan(view.width * slip);
        if (next.width * slip < view.width) isIn = true;
        expect(next.width, words).toBeGreaterThan(Math.min(from.width, flight.end.width) / slip);
        expect(readLink(linkOf(next)), words).toEqual({ value: next });
        expect(faultsOf(next), words).toEqual([]);
        view = next;
      }
    }
  });

  test('it leads the same way however many pictures it has', () => {
    const lots = lotsOf(world, 1504n);
    for (let at = 0; at < 300; at += 1) {
      const { from, to, flight } = anyFlight(lots);
      const [first, last] = [lots.share(), lots.share()].sort((one, other) => one - other) as [
        number,
        number,
      ];
      const half = made(flownOn(known, flight, from, 0, first));
      const [inTwo, atOnce] = [
        made(flownOn(known, flight, half, first, last)),
        made(flownOn(known, flight, from, 0, last)),
      ];
      const words = `${first} and ${inWords(from, to, last)}`;
      expect(inTwo.chosen, words).toBe(atOnce.chosen);
      expect(inTwo.width, words).toBe(atOnce.width);
      expect(pixelsApart(world, inTwo, atOnce), words).toBeLessThan(JUMP);
    }
  });

  /**
   * So small a share of a flight moves the picture by less than a hundredth of what counts as a jump, where what a click
   * left over is not many thousands of pictures wide or deep.
   */
  const TINY = 1e-11;

  function hasLittleLeft(from: View): boolean {
    const { away, chosen, date } = from;
    if (!away) return true;
    const { about } = aboutAt(world, chosen, date);
    const place = placeOnGround(world, about);
    const middle = place ? onGround(world, about, place, date) : middleOf(world, about, date);
    // At the width of the click all of it counts.
    const picture = pictureOf(world, { ...from, width: away.since });
    const deeper = Math.abs(Math.log2(picture.width / away.since));
    return Math.hypot(...seenAt(picture, middle)) < 1000 && deeper < 10;
  }

  /** At which share of a flight something about its view becomes another, between two shares. */
  function whereItChanges(
    way: (share: number) => View,
    from: number,
    to: number,
    of: (view: View) => unknown,
  ) {
    const before = of(way(from));
    let [low, high] = [from, to];
    for (let halved = 0; halved < 60; halved += 1) {
      const middle = (low + high) / 2;
      if (of(way(middle)) === before) low = middle;
      else high = middle;
    }
    return high;
  }

  test('nothing jumps where it goes over from the one thing to the other, nor where a ground comes in front or goes', () => {
    const lots = lotsOf(world, 1505n);
    const count = { 'over to the other': 0, 'a ground comes in front, or goes': 0, 'on the way': 0 };
    for (let at = 0; at < 100; at += 1) {
      const { from, to, flight } = anyFlight(lots, STILL, hasLittleLeft);
      const parts = 12;
      let view = from;
      for (let part = 0; part < parts; part += 1) {
        const [here, there] = [part / parts, (part + 1) / parts];
        const way = (share: number) => made(flownOn(known, flight, view, here, share));
        const next = way(there);
        const looksAt = [
          ...(next.chosen !== view.chosen
            ? [['over to the other', whereItChanges(way, here, there, ({ chosen }) => chosen)] as const]
            : []),
          ...(frameOf(world, next) !== frameOf(world, view)
            ? [
                [
                  'a ground comes in front, or goes',
                  whereItChanges(way, here, there, (view) => frameOf(world, view)),
                ] as const,
              ]
            : []),
          ['on the way', here + lots.share() / parts] as const,
        ];
        for (const [what, share] of looksAt) {
          const [one, other] = [way(Math.max(here, share - TINY)), way(Math.min(there, share + TINY))];
          expect(pixelsApart(world, one, other), `${what}, ${inWords(from, to, share)}`).toBeLessThan(JUMP);
          count[what] += 1;
        }
        view = next;
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(20);
  });

  /** The named steps of time, and still. */
  const DAY = 86_400_000_000_000n;
  const PACES = [1n, 10n ** 9n, 3600n * 10n ** 9n, DAY, 30n * DAY, 365n * DAY, 36_500n * DAY].flatMap(
    (pace) => [spanOf(pace), spanOf(-pace)],
  );

  test('nothing jumps while time runs, at any pace, and the date runs as it does without a flight', () => {
    const lots = lotsOf(world, 1506n);
    const count = { over: 0 };
    for (const pace of PACES) {
      for (let at = 0; at < 8; at += 1) {
        // Well within the release, so that time does not come to an end of it.
        const isRoom = ({ date }: View) => {
          const last = addSpan(date, spanOf(toNanoseconds(pace) * 5n));
          return compareDates(last, present) < 0 && compareDates(last, start) > 0;
        };
        const { from, to, flight } = anyFlight(lots, pace, (from) => isRoom(from) && hasLittleLeft(from));
        const pictures = Math.ceil(flight.seconds * 60);
        let view = from;
        for (let picture = 1; picture <= pictures; picture += 1) {
          const { view: later } = made(
            runTo(known, view, { from: from.date, pictures: picture, aSecond: 60 }),
          );
          const [before, now] = [(picture - 1) / pictures, picture / pictures];
          const way = (share: number) => made(flownOn(known, flight, later, before, share));
          const next = way(now);
          expect(next.date).toEqual(
            made(runTo(known, from, { from: from.date, pictures: picture, aSecond: 60 })).view.date,
          );
          if (next.chosen !== later.chosen) {
            const over = whereItChanges(way, before, now, ({ chosen }) => chosen);
            const [one, other] = [way(Math.max(before, over - TINY)), way(over)];
            const words = `at ${JSON.stringify(pace)}, ${inWords(later, to, over)}`;
            expect(pixelsApart(world, one, other), words).toBeLessThan(JUMP);
            count.over += 1;
          }
          view = next;
        }
        expect(view.chosen, inWords(from, to, 1)).toBe(to);
        // A whole that grows has done so to the very date, and the last picture may miss the end of the time by a half.
        const { width, date } = flight.end;
        const wide = wideWith(world, to, ownWidth(world, to, width, date), view.date);
        expect(view.width / wide, inWords(from, to, 1)).toBeCloseTo(1, 11);
      }
    }
    expect(count.over).toBeGreaterThan(20);
  });

  test('one to a width is a zoom, and on the way in it comes to whatever a hand comes to that zooms so far', () => {
    const lots = lotsOf(world, 1507n);
    const count = { 'a zoom': 0, 'over on the way': 0, 'over at once': 0 };
    for (let at = 0; at < 1000; at += 1) {
      const from: View = { ...lots.view(), pace: STILL };
      const width = lots.width(from.chosen) * lots.oneOf([1, 1e-9, 1e9]);
      const flight = made(flightTo(known, from, { width }));
      const half = made(flownOn(known, flight, from, 0, 0.5));
      const last = made(flownOn(known, flight, half, 0.5, 1));
      const words = `to ${width} from ${JSON.stringify(from)}`;
      const inner = insideOf(world, from);
      const isOver = inner !== undefined && last.width < Math.min(from.width, inner.width);
      const before = zoomed(world, from, isOver ? Math.min(from.width, inner.width) : width);
      const wanted = isOver ? zoomed(world, clicked(world, before, inner.thing), last.width) : before;
      expect(last.width / zoomed(world, from, width).width, words).toBeCloseTo(1, 12);
      expect(last.chosen, words).toBe(wanted.chosen);
      // What the two things differ by is left over on the way from the one to the other, and wears off.
      const isGone = !isOver || (!last.away && !wanted.away);
      if (isGone) expect(pixelsApart(world, last, wanted), words).toBeLessThan(JUMP);
      expect(half.width / Math.sqrt(from.width * last.width), words).toBeCloseTo(1, 9);
      if (!isOver) {
        count['a zoom'] += 1;
        continue;
      }
      if (!hasLittleLeft(from) || (Number.isFinite(inner.width) && from.width < inner.width)) continue;
      // Nothing jumps there.
      const way = (share: number) => made(flownOn(known, flight, from, 0, share));
      const isAtOnce = way(0).chosen !== from.chosen;
      const over = whereItChanges(way, 0, 1, ({ chosen }) => chosen);
      const [one, other] = isAtOnce ? [from, way(0)] : [way(over - TINY), way(over + TINY)];
      expect([one.chosen, other.chosen], words).toEqual([from.chosen, inner.thing]);
      expect(pixelsApart(world, one, other), words).toBeLessThan(JUMP);
      count[isAtOnce ? 'over at once' : 'over on the way'] += 1;
    }
    // In the middle of the second world lies no ball.
    for (const [what, times] of Object.entries(count)) {
      if (what !== 'over on the way' || insideAnyBall()) expect(times, what).toBeGreaterThan(5);
    }
  });

  /** Whether a ball lies in the middle of anything that is none itself. */
  function insideAnyBall(): boolean {
    const { firstView: view } = world.release;
    return world.things.some(({ id }) => Number.isFinite(insideOf(world, { ...view, chosen: id })?.width));
  }

  test('one to a spot takes what lies there on the ground straight to the middle, and is about that ground', () => {
    const lots = lotsOf(world, 1510n);
    const count = { 'close by': 0, 'from afar': 0, 'left deep': 0, 'over no ground': 0, 'beside it': 0 };
    for (let at = 0; at < 600; at += 1) {
      const from: View = { ...(lots.isSo(4) ? lots.view() : lots.viewOfGround()), pace: STILL };
      const spot = [lots.between(-0.8, 0.8), lots.between(-0.45, 0.45)] as const;
      const width = from.width * lots.oneOf([1, 0.3, 0.02]);
      const flight = made(flightTo(known, from, { spot: { at: spot, width } }));
      const words = `to ${spot} of ${JSON.stringify(from)}`;
      const { body } = (frameOf(world, from) === 'ground' && groundOf(world, from)) || {};
      // A click from space can leave a picture close to the ground that still looks past it, as deep as one from space.
      const isDeep = !groundIn(from);
      const way = body && !isDeep ? wayUnder(from, body, spot) : undefined;
      const isWide = Math.min(from.width, width) > CLOSEST;
      const isClear = isWide && !(body && isRoundPole(from, body));
      let [view, before] = [from, 0];
      for (const share of [lots.between(0, 0.5), lots.between(0.5, 1), 1]) {
        view = made(flownOn(known, flight, view, before, share));
        before = share;
        if (!body || !way || !isClear) continue;
        // It goes by the same shares as the width does.
        const left = 1 - softly(share);
        const [right = 9, up = 9] = drawnOn(view, body, way) ?? [];
        const off = Math.hypot(right - left * spot[0], up - left * spot[1]);
        expect(off * PIXELS, `${share} of the way ${words}`).toBeLessThan(JUMP);
      }
      expect(view.width, words).toBe(flight.end.width);
      if (body && !isWide) continue;
      expect(view.chosen, words).toBe(way ? body : from.chosen);
      if (!way) count[!body ? 'over no ground' : isDeep ? 'left deep' : 'beside it'] += 1;
      if (body && !isClear) continue;
      if (way) count[pictureOf(world, from).perspective > 0 ? 'from afar' : 'close by'] += 1;
      // What a click left over goes in a zoom that comes from further out, and at once it does not.
      if (from.away) continue;
      const end = way ? flight.end : zoomed(world, from, width);
      expect(pixelsApart(world, view, end), words).toBeLessThan(JUMP);
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(8);
  });

  describe('one to a place on the ground of a body', () => {
    const { groundJoin } = limits.pictures;
    const balls = world.parts.flatMap((part) => (part.kind === 'body' ? [part.of] : []));

    /** A flight from anywhere to right over a place at which nothing stands, so close that its ground is in front. */
    function anyToPlace(lots: Lots, near = false) {
      for (;;) {
        const drawn: View = { ...(near ? lots.viewOfGround() : lots.view()), pace: STILL };
        const { away: _, ...bare } = drawn;
        const from: View = near && lots.isSo() ? bare : drawn;
        const [on, at] = [near ? groundIn(drawn)?.body : lots.oneOf(balls), lots.side()];
        const ground = on && groundUnder(wayTo(known, on) ?? [], from.date);
        // A ground that comes or goes under it, or a ball that is not there, is told by the flights to things.
        if (!on || !ground || ground.body.id !== on || ground.ball.from) continue;
        const width = groundJoin.atRadii * ground.ball.radius * 10 ** -lots.between(0.5, 5);
        if (width < ruler.smallest || width > widestOn(world, on, from.date)) continue;
        const flight = made(flightTo(known, from, { place: { on, at, width } }));
        const words = `to ${at} on ${on}, ${width} wide, from ${JSON.stringify(from)}`;
        return { from, on, at, width, radius: ground.ball.radius, flight, words };
      }
    }

    const wayOf = (at: readonly [number, number]) => directionOf(at) as unknown as [number, number, number];
    const isOverPole = ([, latitude]: readonly [number, number]) => Math.abs(latitude) > 89;

    test('it ends right over that place, and nothing is left over', () => {
      const lots = lotsOf(world, 1511n);
      for (let trial = 0; trial < 150; trial += 1) {
        const { from, on, at, width, flight, words } = anyToPlace(lots, trial % 3 === 0);
        const steps = [0, lots.share(), lots.share(), 1].sort((one, other) => one - other);
        const last = steps.slice(1).reduce((view, share, nth) => {
          return made(flownOn(known, flight, view, steps[nth] as number, share));
        }, from);
        expect(last, words).toMatchObject({ chosen: on, width, date: from.date });
        expect(frameOf(world, last), words).toBe('ground');
        expect(last.away, words).toBeUndefined();
        const [right, up] = made(drawnOn(last, on, wayOf(at)));
        // A pair of angles names a place to some billionths of a metre.
        const grain = 1e-7 / width;
        expect(Math.hypot(right, up), words).toBeLessThan(JUMP / PIXELS + grain);
        expect(readLink(linkOf(last)), words).toEqual({ value: last });
        if (!isOverPole(at)) expect(pixelsApart(world, last, flight.end), words).toBeLessThan(JUMP);
      }
    });

    test('it leads the same way however many pictures it has, and nothing jumps', () => {
      const lots = lotsOf(world, 1512n);
      const count = { 'over to the other': 0, 'a ground comes in front, or goes': 0, 'on the way': 0 };
      for (let trial = 0; trial < 80; trial += 1) {
        const { from, at, flight, words } = anyToPlace(lots, trial % 3 === 0);
        if (!hasLittleLeft(from) || isOverPole(at)) continue;
        const parts = 12;
        let view = from;
        for (let part = 0; part < parts; part += 1) {
          const [here, there] = [part / parts, (part + 1) / parts];
          const way = (share: number) => made(flownOn(known, flight, view, here, share));
          const next = way(there);
          const looksAt = [
            ...(next.chosen !== view.chosen
              ? [['over to the other', whereItChanges(way, here, there, ({ chosen }) => chosen)] as const]
              : []),
            ...(frameOf(world, next) !== frameOf(world, view)
              ? [
                  [
                    'a ground comes in front, or goes',
                    whereItChanges(way, here, there, (view) => frameOf(world, view)),
                  ] as const,
                ]
              : []),
            ['on the way', here + lots.share() / parts] as const,
          ];
          for (const [what, share] of looksAt) {
            const [one, other] = [way(Math.max(here, share - TINY)), way(Math.min(there, share + TINY))];
            expect(pixelsApart(world, one, other), `${what}, at ${share} ${words}`).toBeLessThan(JUMP);
            count[what] += 1;
          }
          view = next;
        }
        const atOnce = made(flownOn(known, flight, from, 0, 0.75));
        const inTwo = made(flownOn(known, flight, made(flownOn(known, flight, from, 0, 0.375)), 0.375, 0.75));
        expect(pixelsApart(world, inTwo, atOnce), words).toBeLessThan(JUMP);
      }
      for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(20);
    });

    test('over one ground it goes no higher than it has to, and the place comes into the picture and stays there', () => {
      const lots = lotsOf(world, 1513n);
      let count = 0;
      for (let trial = 0; trial < 120; trial += 1) {
        const { from, on, at, width, radius, flight, words } = anyToPlace(lots, true);
        const under = wayUnder(from, on, [0, 0]);
        if (!under || from.away) continue;
        const far = 2 * radius * Math.sin(Math.acos(Math.min(1, Math.max(-1, dotOf(under, wayOf(at))))) / 2);
        const needs = Math.max(from.width, width, 2.5 * far);
        const join = groundJoin.atRadii * radius;
        if (flight.turn) {
          expect(needs, words).toBeGreaterThan(0.99 * join);
          continue;
        }
        let [view, widest, last] = [from, 0, Number.POSITIVE_INFINITY];
        for (let step = 1; step <= 16; step += 1) {
          view = made(flownOn(known, flight, view, (step - 1) / 16, step / 16));
          widest = Math.max(widest, view.width);
          // On the far side of the globe it goes to the edge of the disc first.
          if (view.width === widest || asideIn(view, on, wayOf(at)) > 45) continue;
          // From the top on the place is in the picture. It is seen shortened where the eye leans, so it may seem to come a
          // little nearer before it does.
          const off = Math.hypot(...made(drawnOn(view, on, wayOf(at))));
          expect(off, `step ${step} ${words}`).toBeLessThan(Math.min(0.75, 1.05 * last + 0.002));
          last = off;
        }
        expect(widest, words).toBeLessThan(1.01 * needs);
        count += 1;
      }
      expect(count).toBeGreaterThan(20);
    });

    test('it waits where a page is missing that says where the body lies', () => {
      const { from, on, at, width, flight } = anyToPlace(lotsOf(world, 1514n));
      const nothing = { ...known, thing: () => undefined, outside: () => undefined };
      expect(flightTo(nothing, from, { place: { on, at, width } })).toBeUndefined();
      expect(flownOn(nothing, flight, from, 0, 0.5)).toBeUndefined();
    });
  });

  test('it takes longer the further it leads, and never too long', () => {
    const lots = lotsOf(world, 1508n);
    for (let at = 0; at < 200; at += 1) {
      const { from: view, to, flight } = anyFlight(lots);
      const { from, end, seconds, straight } = flight;
      // One that leads straight turns first to where it goes. From close over a ground it rises before that.
      const { sets = 0, rises: { clear, rests } = { clear: 0, rests: 0 } } = straight ?? {};
      const [waits, rising] = [seconds * sets, seconds * rests];
      expect(waits - seconds * clear).toBeLessThan(
        (turns.turnsInSeconds * turns.setsOffAtPercent) / 100 + 1e-9,
      );
      expect(rising).toBeLessThan(takes.atMostSeconds + 1e-9);
      if (rests > 0) expect(waits).toBeLessThan(rising);
      const words = inWords(view, to, 1);
      expect(seconds - waits, words).toBeGreaterThan(takes.seconds - 1e-9);
      expect(seconds - waits, words).toBeLessThan(takes.atMostSeconds + 1e-9);
      // A straight one goes by how far the eye is from both things, and not by how wide the picture is.
      if (straight) continue;
      const least = Math.abs(Math.log2(end.width / from)) / takes.doublings;
      expect(seconds, words).toBeGreaterThan(Math.min(takes.atMostSeconds, takes.seconds + least) - 1e-9);
    }
  });

  test('it waits where a page is missing that says where something lies', () => {
    const lots = lotsOf(world, 1509n);
    const nothing = { ...known, thing: () => undefined, outside: () => undefined };
    const { from, to } = anyFlight(lots);
    expect(flightTo(nothing, from, { to })).toBeUndefined();
    const flight = made(flightTo(known, from, { to }));
    expect(flownOn(nothing, flight, from, 0, 0.5)).toBeUndefined();
  });
});
