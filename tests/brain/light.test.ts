import { beforeAll, describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Phase } from '../../contract/parts.ts';
import type { Thing } from '../../contract/things.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { lightIn } from '../../engine/brain/light.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Here } from '../../engine/brain/round.ts';
import { UPRIGHT, type Vector } from '../../engine/brain/vectors.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { whatExists } from '../oracles/exists.ts';
import { shownInFront } from '../oracles/front.ts';
import { ballAt, thingIn } from '../oracles/ground.ts';
import { lengthOf, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { subtract } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn, withoutOthers } from './known.ts';
import { type Chances, chances, flattened, lotsOf, WINDOW } from './views.ts';

/** A ball for a test. All its lengths are in metres. */
interface TestBall {
  readonly thing: string;
  readonly at: Vector;
  readonly radius: number;
  readonly watts?: number;
}

/** What is there round a picture, as the brain holds it. Only what counts for light is said of it. */
function hereOf({ thing, at, radius, watts }: TestBall): Here {
  const outside: Outside = {
    id: thing,
    names: [],
    life: { start: { date: { day: 0, nanoseconds: 0 } } },
    frame: {},
    rank: 1,
    maps: [],
  } as unknown as Outside;
  const light = watts === undefined ? {} : { light: { watts, kelvin: 5800 } };
  const phase: Phase = { radius, look: 'plain', material: 'rock', surface: 'stable', ...light };
  const ball = { phase, share: 1, radius, flat: 0, ...light };
  const seen = { width: 1, widthRound: 1, share: 1, out: 1, shown: 1, whirl: 0, alive: 1 };
  return { outside, fixed: { axes: UPRIGHT, distance: 0 }, at, ball, ...seen };
}

/** A place anywhere in a ball. */
function placeIn(lot: Chances, { at, radius }: TestBall): Vector {
  for (;;) {
    const [x, y, z] = [0, 1, 2].map(() => lot.between(-1, 1)) as [number, number, number];
    if (Math.hypot(x, y, z) <= 1) return [at[0] + radius * x, at[1] + radius * y, at[2] + radius * z];
  }
}

/** How far the line from one place to another passes the middle of a ball by. */
function passes(from: Vector, to: Vector, { at }: TestBall): number {
  const way = to.map((share, on) => share - (from[on] ?? 0));
  const out = at.map((share, on) => share - (from[on] ?? 0));
  const long = way.reduce((sum, share) => sum + share * share, 0);
  const gone = way.reduce((sum, share, on) => sum + share * (out[on] ?? 0), 0) / long;
  const near = Math.min(1, Math.max(0, gone));
  return Math.hypot(...out.map((share, on) => share - near * (way[on] ?? 0)));
}

/** A lamp and a ball far apart, and a third that lies in or near the light between them. */
function threeBalls(lot: Chances): [lamp: TestBall, on: TestBall, third: TestBall] {
  const size = () => 10 ** lot.between(-3, 0);
  const lamp: TestBall = { thing: 'lamp', at: [0, 0, 0], radius: size(), watts: 1 };
  const on: TestBall = {
    thing: 'on',
    at: [lot.between(2, 5), lot.between(-1, 1), lot.between(-1, 1)],
    radius: size(),
  };
  const share = lot.between(-0.3, 1.3);
  const [from, to] = [placeIn(lot, lamp), placeIn(lot, on)];
  const beside = 10 ** lot.between(-3, 0.3);
  const at = from.map(
    (share_, axis) => share_ + share * ((to[axis] ?? 0) - share_) + beside * lot.between(-1, 1),
  );
  return [lamp, on, { thing: 'third', at: at as unknown as Vector, radius: size() }];
}

/**
 * How far a ball is from all light that goes from one ball to another, in metres. Less than 0 is so deep in it. The line
 * that comes closest to it runs between like places of the two, so only those are tried. The ball may lie close to one
 * of the two and a thousand times as far from the other, so shares of every size are tried from either end.
 */
function fromLight(third: TestBall, on: TestBall, lamp: TestBall): number {
  const outside = (share: number) => {
    const middle = on.at.map((place, axis) => place + share * ((lamp.at[axis] ?? 0) - place));
    const wide = on.radius + share * (lamp.radius - on.radius);
    const out = third.at.map((place, axis) => place - (middle[axis] ?? 0));
    const far = Math.hypot(...out);
    const way = out.map((part) => (part / (far || 1)) * Math.min(1, far / wide));
    const [from, to] = [on, lamp].map(({ at, radius }) => {
      return at.map((place, axis) => place + radius * (way[axis] ?? 0)) as unknown as Vector;
    }) as [Vector, Vector];
    return passes(from, to, third) - third.radius;
  };
  let [least, best] = [Number.POSITIVE_INFINITY, 0.5];
  const tryAt = (share: number) => {
    const far = outside(Math.min(1, Math.max(0, share)));
    if (far < least) [least, best] = [far, share];
  };
  for (let step = 0; step <= 100; step += 1) {
    const share = 10 ** (-step / 10);
    tryAt(share);
    tryAt(1 - share);
  }
  // Then ever closer round the best of them.
  for (let wide = Math.min(best, 1 - best) / 2, round = 0; round < 4; wide /= 10, round += 1) {
    const middle = best;
    for (let step = -20; step <= 20; step += 1) tryAt(middle + (wide * step) / 20);
  }
  return least;
}

test('a ball throws a shadow on another exactly where it stands in some of the light of the lamp', () => {
  const lot = chances(81n);
  const count = { shadow: 0, none: 0, grazing: 0 };
  for (let round = 0; round < 2000; round += 1) {
    const [lamp, on, third] = threeBalls(lot);
    const { shadows } = lightIn([lamp, on, third].map(hereOf), 1, (thing) => thing === 'on');
    const isThrown = shadows.some(({ of }) => of === 'third');
    const words = JSON.stringify([lamp, on, third]);
    // Any line between the two that goes through it is light that it takes away.
    const rays = Array.from({ length: 60 }, () => [placeIn(lot, on), placeIn(lot, lamp)] as const);
    if (rays.some(([from, to]) => passes(from, to, third) < third.radius)) expect(isThrown, words).toBe(true);
    const far = fromLight(third, on, lamp);
    if (Math.abs(far) < 1e-6) count.grazing += 1;
    else expect(isThrown, words).toBe(far < 0);
    count[isThrown ? 'shadow' : 'none'] += 1;
  }
  expect(Math.min(count.shadow, count.none)).toBeGreaterThan(400);
  expect(count.grazing).toBeLessThan(20);
});

test('the four lamps that are brightest at the middle of the picture light it, the brightest first', () => {
  const lot = chances(82n);
  for (let round = 0; round < 200; round += 1) {
    const lamps = Array.from({ length: 9 }, (_, at): TestBall => {
      const place = [0, 1, 2].map(() => lot.between(-1, 1) * 10 ** lot.between(8, 12)) as unknown as Vector;
      return { thing: `lamp ${at}`, at: place, radius: 1e6, watts: 10 ** lot.between(24, 28) };
    });
    const bright = ({ at, watts = 0 }: TestBall) => watts / (at[0] ** 2 + at[1] ** 2 + at[2] ** 2);
    const slow = lamps.toSorted((a, b) => bright(b) - bright(a)).slice(0, 4);
    const found = lightIn(lamps.map(hereOf), 1, () => false).lamps;
    expect(found.map(({ thing }) => thing)).toEqual(slow.map(({ thing }) => thing));
  }
});

test('a lamp has as much glare as the light asks for that reaches the eye, whatever else shines', () => {
  const lot = chances(83n);
  const deep = 1 / (2 * Math.tan((limits.pictures.perspective.degrees / 2) * (Math.PI / 180)));
  const count = { none: 0, some: 0, whole: 0 };
  for (let round = 0; round < 2000; round += 1) {
    const [width, watts] = [10 ** lot.between(10, 18), 10 ** lot.between(22, 30)];
    const at = [0, 1, 2].map(() => lot.between(-0.4, 0.4) * width) as unknown as Vector;
    const lamp: TestBall = { thing: 'lamp', at, radius: 1e6, watts };
    const others = [1, 2].map((which) => ({ ...lamp, thing: `other ${which}`, watts: watts / 10 }));
    const glares = (width: number, ...more: TestBall[]) => {
      const { lamps } = lightIn([lamp, ...more].map(hereOf), width, () => false);
      return lamps.find(({ thing }) => thing === 'lamp')?.glares ?? Number.NaN;
    };
    const found = glares(width);
    // The light spreads out over a ball round the lamp, up to where the eye stands.
    const far = Math.hypot(at[0], at[1], at[2] - deep * width);
    const arrives = watts / (4 * Math.PI * far * far);
    const which = arrives <= 1e-7 ? 'none' : arrives >= 1e-4 ? 'whole' : 'some';
    if (which === 'none') expect(found).toBe(0);
    else if (which === 'whole') expect(found).toBeCloseTo(1, 12);
    else expect(found > 0 && found < 1).toBe(true);
    count[which] += 1;
    expect(glares(width, ...others)).toBe(found);
    // The further off the eye goes, the less there is, and never less at once.
    const further = glares(1.02 * width);
    expect(further).toBeLessThanOrEqual(found + 1e-12);
    if (at[2] < 0) expect(found - further).toBeLessThan(0.02);
  }
  expect(Math.min(...Object.values(count))).toBeGreaterThan(200);
});

/**
 * The worlds in which bodies stand in each other's light. In the first tiny world the moon goes round in the plane of
 * the system here, so that it comes before the sun in every month and not once in many years.
 */
function worldOf(name: (typeof WORLDS)[number]): World {
  const world = tinyWorld(name);
  const things = world.things.map((thing): Thing => {
    const { place } = thing;
    if (thing.id !== 'block:one/moon' || !place || !('orbit' in place)) return thing;
    return { ...thing, place: { orbit: { ...place.orbit, lean: { by: 23.4, toward: -90 } } } };
  });
  return { ...world, things };
}

/** A body that stands before the middle of a lamp, as another body sees it. */
interface Shade {
  readonly on: Id;
  readonly of: Id;
  readonly lamp: Id;
  readonly date: ExactDate;
}

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = worldOf(name);
  const known = knownIn(blockOf(world));
  const bodies = world.parts.filter((part) => part.kind === 'body');

  /** The balls that are there at a date, each counted from the middle of one of them, so that no digits are lost. */
  function ballsAt(date: ExactDate): (from: Id) => TestBall[] {
    const there = new Set(whatExists(world, date).things);
    const balls = bodies.flatMap(({ of: thing }) => {
      const { radius, light } = ballAt(world, thing, date) ?? {};
      if (radius === undefined || !there.has(thing)) return [];
      return [{ thing, radius, middle: middleOf(world, thing, date), ...(light?.watts && { watts: 1 }) }];
    });
    return (from) => {
      const first = balls.find(({ thing }) => thing === from)?.middle ?? [];
      return balls.map(({ middle, ...ball }) => {
        const at = middle.map((share, axis) => toNumber(share - (first[axis] ?? 0n)));
        return { ...ball, at: at as unknown as Vector };
      });
    };
  }

  /** Shades of every sort, some of each, from a search through many dates. */
  let shades: readonly Shade[] = [];
  beforeAll(() => {
    shades = findShades();
  }, 60_000);

  function findShades(): Shade[] {
    const lots = lotsOf(world, 83n);
    const found = new Map<string, Shade[]>();
    for (let at = 0; at < 8000; at += 1) {
      const date = lots.date(lots.oneOf(bodies).of);
      const from = ballsAt(date);
      for (const { thing: on } of from('')) {
        const balls = from(on);
        for (const lamp of balls.filter(({ watts }) => watts !== undefined)) {
          for (const third of balls) {
            const three = [on, third.thing, lamp.thing] as const;
            const same = found.get(three.join()) ?? [];
            const isBefore = new Set(three).size === 3 && passes([0, 0, 0], lamp.at, third) < third.radius;
            if (!isBefore || same.length === 6) continue;
            found.set(three.join(), [...same, { on, of: third.thing, lamp: lamp.thing, date }]);
          }
        }
      }
    }
    return [...found.values()].flat();
  }

  test('a body that comes before a lamp throws its shadow, whether it is chosen, in the picture or neither', () => {
    const lots = lotsOf(world, 84n);
    expect(new Set(shades.map(({ on }) => on)).size).toBeGreaterThan(1);
    let [outside, clear, count] = [0, 0, 0];
    // The first world has few shades, so each is seen from four sides, and from near and far.
    for (const { on, of, lamp, date } of shades.flatMap((shade) => Array<Shade>(4).fill(shade))) {
      const { radius = 0 } = ballAt(world, on, date) ?? {};
      for (const chosen of [on, of, lamp]) {
        const start: View = {
          release: world.release.name,
          chosen: on,
          pin: { follows: 'body' },
          angles: { stars: lots.side() },
          width: Math.min(radius * 10 ** lots.between(0, 2), outFrom(of, date)),
          date,
          pace: STILL,
          layers: [],
          marks: [],
        };
        // Another thing is chosen by a click, so the picture stays as it is.
        const view = choose(known, lots.isSo() ? flattened(start) : start, chosen);
        if (!view) throw new Error(`"${chosen}" cannot be chosen.`);
        const plan = planOf(known, view, WINDOW);
        const words = `${of} before ${lamp} on ${on}, in ${JSON.stringify(view)}`;
        // None of the three has to be looked into for that, but for what the picture is about.
        expect(planOf(withoutOthers(known, world, view), view, WINDOW), words).toEqual(plan);
        // What lies neither in anything round the body nor round what is chosen is not known, and does not count.
        if (![of, lamp].every((id) => [on, chosen].some((from) => isKnownFrom(from, id)))) continue;
        const shadow = plan.shadows.find(
          (shadow) => shadow.on === on && shadow.of === of && shadow.lamp === lamp,
        );
        expect(shadow, words).toMatchObject({ strength: 1 });
        if (!plan.things.some(({ thing }) => thing === of)) outside += 1;
        // What stands in front goes clear, and still takes the light.
        if (shownInFront(world, view, of) === 0) clear += 1;
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(10);
    expect(Math.min(outside, clear)).toBeGreaterThan(3);
  });

  /** From so near on, a body has come out of the mark of what it goes round, wherever on its round it is. */
  function outFrom(id: Id, date: ExactDate): number {
    const { parent = id } = thingIn(world, id);
    const apart = lengthOf(subtract(middleOf(world, id, date), middleOf(world, parent, date)));
    return apart > 0n ? (limits.pictures.groundJoin.atRadii / 4) * toNumber(apart) : Number.POSITIVE_INFINITY;
  }

  /** Whether a thing lies on the way to another, or beside that way. */
  function isKnownFrom(id: Id, other: Id): boolean {
    const parentOf = (thing: Id) => world.things.find(({ id }) => id === thing)?.parent;
    const parent = parentOf(other);
    for (let at: Id | undefined = id; at !== undefined; at = parentOf(at))
      if (at === parent || at === other) return true;
    return false;
  }

  test('every shadow of a plan is one that the oracle finds, and none between two balls of the picture is missing', () => {
    const lots = lotsOf(world, 85n);
    const dates = shades.map(({ date }) => date);
    const count = { shadow: 0, none: 0 };
    for (let at = 0; at < 600; at += 1) {
      const date = lots.oneOf(dates);
      const chosen = lots.oneOf(bodies).of;
      const { radius = 1e7 } = ballAt(world, chosen, date) ?? {};
      // Of two balls in one picture, the one is often large in it and the other small.
      const width = radius * 10 ** lots.between(0, 4);
      const view: View = { ...lots.view(), chosen, pin: { follows: 'body' }, width, date };
      const { things, lamps, shadows } = planOf(known, view, WINDOW);
      const drawn = things.flatMap(({ thing, ball }) => (ball ? [thing] : []));
      const from = ballsAt(date);
      for (const on of drawn) {
        const balls = from(on);
        const ballOf = (id: Id) => balls.find(({ thing }) => thing === id) as TestBall;
        for (const { thing: lamp } of lamps) {
          for (const of of bodies.map(({ of }) => of)) {
            if (new Set([on, of, lamp]).size < 3 || !balls.some(({ thing }) => thing === of)) continue;
            const isThrown = shadows.some(
              (shadow) => shadow.on === on && shadow.of === of && shadow.lamp === lamp,
            );
            if (!isThrown && !drawn.includes(of)) continue;
            const far = fromLight(ballOf(of), ballOf(on), ballOf(lamp));
            // Right at the edge nobody can say.
            if (Math.abs(far) < 1e-3 * ballOf(of).radius) continue;
            expect(isThrown, `${of} before ${lamp} on ${on} in ${JSON.stringify(view)}`).toBe(far < 0);
            count[isThrown ? 'shadow' : 'none'] += 1;
          }
        }
      }
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(20);
  });
});
