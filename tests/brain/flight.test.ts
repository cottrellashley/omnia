import { describe, expect, test } from 'vitest';
import { linkOf, readLink } from '../../contract/link.ts';
import type { Id } from '../../contract/names.ts';
import { faultsOnWay } from '../../contract/opened.ts';
import type { Swarm } from '../../contract/swarms.ts';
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
import { ballAt, ballOf, placeOnGround } from '../oracles/ground.ts';
import { largestSize, ownWidth, sizeAt, sizeOf, widestOn, wideWith } from '../oracles/growth.ts';
import { headingsOn, tiltOf } from '../oracles/lean.ts';
import { zoomed } from '../oracles/moves.ts';
import { drawnAt, heightOfMiddle, middleIn, pictureOf, risenAt, seenAt } from '../oracles/picture.ts';
import { frameOf, groundAxes, groundOf, lengthOf, middleOf, onGround, starAxes } from '../oracles/pin.ts';
import { divide, exactly, ONE, precise, toNumber } from '../oracles/precise.ts';
import type { Spot } from '../oracles/rays.ts';
import { add, along, dot, scaled, subtract, type Vector } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { JUMP, PIXELS, pixelsApart } from './apart.ts';
import { blockOf, knownIn, made } from './known.ts';
import { type Lots, lotsOf } from './views.ts';

/* A flight, by decision note D-0091: over any two things, with time at rest and while it runs. */

const { arrival, flight: takes } = limits.pictures;

/** How much of a way is done after so much of its time. It starts and stops gently. */
const softly = (share: number) => share * share * (3 - 2 * share);

/** The sum of the products of two rows of numbers. */
const times = (one: Spot, other: Spot) => one[0] * other[0] + one[1] * other[1] + one[2] * other[2];

/**
 * The first tiny world with two planets as far out as Jupiter and Saturn, and a moon round each. From the one moon to the
 * other it is 1.65 billion km at the most of times: the distance of the paper on the scene graph of OpenSpace. Rings of
 * ice go round both planets.
 */
function farMoons(): World {
  const world = tinyWorld('one');
  const [giant, moon] = ['giant', 'moon'].map((name) => {
    return world.things.find(({ id }) => id === `block:one/${name}`);
  }) as [Thing, Thing];
  const placed = (thing: Thing, id: Id, parent: Id, radius: number, days: number): Thing => {
    if (!thing.place || !('orbit' in thing.place)) throw new Error(`"${thing.id}" goes round something.`);
    const orbit = { ...thing.place.orbit, radius, period: { days, nanoseconds: 0 } };
    return { ...thing, id, parent, place: { orbit } };
  };
  const { parent = '' } = giant;
  const more = [
    placed(giant, 'block:one/ringed', parent, 1.4335e12, 10_759),
    placed(moon, 'block:one/ringed-moon', 'block:one/ringed', 1.222e9, 16),
    placed(moon, 'block:one/giant-moon', giant.id, 6.71e8, 4),
  ];
  const balls = more.map(({ id }) => {
    const like = id === 'block:one/ringed' ? giant.id : moon.id;
    const part = world.parts.find(({ kind, of }) => kind === 'body' && of === like) as World['parts'][number];
    return { ...part, of: id };
  });
  const rings = [giant.id, 'block:one/ringed'].map((of) => ringsRound(world, of, giant.id));
  return { ...world, things: [...world.things, ...more], parts: [...world.parts, ...balls, ...rings] };
}

/** Rings round something that is as large as a ball of a world. They reach from two radii of that out to four. */
function ringsRound({ parts }: World, of: Id, like: Id): Swarm {
  const swarm = parts.find((part) => part.kind === 'swarm') as Swarm;
  const body = parts.find((part) => part.kind === 'body' && part.of === like);
  const radius = Math.max(...((body?.kind === 'body' && body.phases) || []).map(({ radius }) => radius));
  const { life: _, there: __, rounds: ___, ...plain } = swarm;
  return {
    ...plain,
    name: 'rings',
    of,
    look: 'ice rings',
    material: 'ice',
    count: 200_000,
    greatest: 20_000,
    each: { radius: { least: 0.0005 * radius, most: 0.005 * radius } },
    spread: { disc: { radius: 4 * radius, hole: 2 * radius, thick: 0.001 * radius } },
  };
}

const CASES: readonly [string, () => World][] = [
  ...WORLDS.map((name): [string, () => World] => [`tiny world ${name}`, () => tinyWorld(name)]),
  ['a world with moons round far planets', farMoons],
];

describe.each(CASES)('%s', { timeout: 60_000 }, (_, worldOf) => {
  const world = worldOf();
  const known = knownIn(blockOf(world));
  const { ruler, start, present } = world.release;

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
        if (!lamp || !flight.turn) continue;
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

  test('one to a width is a zoom, and nothing else', () => {
    const lots = lotsOf(world, 1507n);
    for (let at = 0; at < 200; at += 1) {
      const from: View = { ...lots.view(), pace: STILL };
      const width = lots.width(from.chosen) * lots.oneOf([1, 1e-9, 1e9]);
      const flight = made(flightTo(known, from, { width }));
      const half = made(flownOn(known, flight, from, 0, 0.5));
      const last = made(flownOn(known, flight, half, 0.5, 1));
      const words = `to ${width} from ${JSON.stringify(from)}`;
      expect(pixelsApart(world, last, zoomed(world, from, width)), words).toBeLessThan(JUMP);
      expect(last.chosen, words).toBe(from.chosen);
      const middle = Math.sqrt(from.width * last.width);
      expect(half.width / middle, words).toBeCloseTo(1, 9);
    }
  });

  /** A pair of angles says where a place lies to some billionths of a metre. In a view as wide as this nobody sees that. */
  const CLOSEST = 0.01;

  /** How far from the middle of a ball its ground lies in a picture, where that has the place in its middle. */
  function farOut(view: View, body: Id): number {
    const { radius } = ballAt(world, body, view.date) ?? { radius: 0 };
    return radius + heightOfMiddle(world, view) * risenAt(view.width);
  }

  /**
   * The way from the middle of a ball to what a picture shows of its ground at a spot, along the axes of that ground.
   * Nothing, where the line of sight goes by beside it.
   */
  function wayUnder(view: View, body: Id, [right, up]: readonly [number, number]): Spot | undefined {
    const picture = pictureOf(world, view);
    const { eye, perspective, width } = picture;
    const middle = seenAt(picture, middleOf(world, body, view.date));
    const from = [right - middle[0], up - middle[1], 0 - middle[2]] as const;
    const line = [-perspective * right, -perspective * up, 1] as const;
    const [square, half] = [times(line, line), times(from, line)];
    const under = half ** 2 - square * (times(from, from) - (farOut(view, body) / width) ** 2);
    if (under < 0) return undefined;
    const toward = (Math.sqrt(under) - half) / square;
    if (perspective * toward >= 1) return undefined;
    const seen = from.map((at, nth) => at + toward * (line[nth] as number)) as unknown as Spot;
    const long = Math.sqrt(times(seen, seen));
    return groundAxes(world, body, view.date).map((axis) => {
      return times(seen, eye.map((way) => toNumber(dot(way, axis))) as unknown as Spot) / long;
    }) as unknown as Spot;
  }

  /** Where a picture draws the place on the ground of a ball to which such a way leads. */
  function drawnOn(view: View, body: Id, way: Spot): readonly [number, number] | undefined {
    const far = way.map((share) => precise(exactly(share * farOut(view, body)))) as unknown as Vector;
    const place = add(middleOf(world, body, view.date), along(groundAxes(world, body, view.date), far));
    return drawnAt(pictureOf(world, view), place);
  }

  /**
   * Whether the eye looks down about on a pole while a heading on that ground counts in part. Up goes round the pole there
   * as the eye goes by, so not every place can be held.
   */
  function isRoundPole(view: View, body: Id): boolean {
    if (headingsOn(world, body).length === 0 || tiltOf(world, view, 1) === 45) return false;
    const [, , toEye] = pictureOf(world, view).above;
    const [, , pole] = groundAxes(world, body, view.date);
    return Math.acos(Math.min(1, Math.abs(toNumber(dot(toEye, pole))))) * farOut(view, body) < view.width;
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
      const isDeep = from.away?.perspective !== undefined || from.away?.before !== undefined;
      const way = body && !isDeep ? wayUnder(from, body, spot) : undefined;
      const isClear = Math.min(from.width, width) > CLOSEST && !(body && isRoundPole(from, body));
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
      if (body && !isClear) continue;
      expect(view.chosen, words).toBe(way ? body : from.chosen);
      if (way) count[pictureOf(world, from).perspective > 0 ? 'from afar' : 'close by'] += 1;
      else count[!body ? 'over no ground' : isDeep ? 'left deep' : 'beside it'] += 1;
      // What a click left over goes in a zoom that comes from further out, and at once it does not.
      if (from.away) continue;
      const end = way ? flight.end : zoomed(world, from, width);
      expect(pixelsApart(world, view, end), words).toBeLessThan(JUMP);
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(8);
  });

  test('it takes longer the further it leads, and never too long', () => {
    const lots = lotsOf(world, 1508n);
    for (let at = 0; at < 200; at += 1) {
      const { flight } = anyFlight(lots);
      expect(flight.seconds).toBeGreaterThanOrEqual(takes.seconds);
      expect(flight.seconds).toBeLessThanOrEqual(takes.atMostSeconds);
      const { from, end } = flight;
      const least = Math.abs(Math.log2(end.width / from)) / takes.doublings;
      expect(flight.seconds).toBeGreaterThan(Math.min(takes.atMostSeconds, takes.seconds + least) - 1e-9);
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
