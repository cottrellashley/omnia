import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { pixelAt } from '../../contract/tiles.ts';
import { addSpan, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import { periodAt } from '../../contract/turns.ts';
import type { View } from '../../contract/view.ts';
import { turnBy } from '../../engine/brain/hand.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { isSettled, type Plan, SIGN, type Spot, type ThingSeen } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { besidePicture, beyond } from '../oracles/balls.ts';
import { whatExists } from '../oracles/exists.ts';
import { shownInFront } from '../oracles/front.ts';
import { ballAt, bodyUnder, groundUnder, placeOnGround, thingIn } from '../oracles/ground.ts';
import { leftOfMark } from '../oracles/past.ts';
import {
  drawnAt,
  eyeOverPlace,
  leftSince,
  middleIn,
  type Picture,
  pictureOf,
  seenAt,
  widthAt,
} from '../oracles/picture.ts';
import { frameOf, groundAxes, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { type Axes, dot, subtract, type Vector } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn, NOTHING_HELD, wayTo, widthTo, withAll } from './known.ts';
import { extentOf, flattened, type Lots, lotsOf, WINDOW, wayToGo } from './views.ts';

/** What a picture may be off by, in widths of it, from what is rounded off. It is far less than a pixel. */
const HAIR = limits.pictures.pin.atMostPixels / 720 / 1000;
/** How far a picture reaches from its middle, in widths. */
const [ASIDE, ABOVE] = [WINDOW.across, WINDOW.down].map((side) => side / WINDOW.down / 2) as [number, number];

/** How much of each of two ways a third one is made of, and how long the rest is that neither of them has. */
function partsOf(way: Spot, one: Spot, two: Spot): readonly [one: number, two: number, left: number] {
  const times = (a: Spot, b: Spot) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const [both, ofOne, ofTwo] = [times(one, two), times(way, one), times(way, two)];
  const [square, other] = [times(one, one), times(two, two)];
  const room = square * other - both * both;
  const parts = [(other * ofOne - both * ofTwo) / room, (square * ofTwo - both * ofOne) / room] as const;
  const left = way.map((part, on) => part - parts[0] * (one[on] ?? 0) - parts[1] * (two[on] ?? 0));
  return [...parts, Math.hypot(...left)];
}

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const block = blockOf(world);
  const known = knownIn(block);
  const bodies = new Set(world.parts.flatMap((part) => (part.kind === 'body' ? [part.of] : [])));

  /** Any view, or one after a click. That one still shows much of what was chosen before, and may have no depth yet. */
  function anyView(lots: Lots): View {
    const any = lots.oneOf([lots.view, lots.viewInto, lots.viewOfGround])();
    const view = lots.isSo() ? flattened(any) : any;
    const next = lots.isSo(3) ? choose(known, view, lots.thing()) : undefined;
    if (!next?.kept) return next ?? view;
    // It may have been kept by an earlier click, at another width.
    return { ...next, kept: { ...next.kept, since: lots.since(next.width) } };
  }

  test('all that is shown is there at the date, where the oracle sees it and as large as it is', () => {
    const lots = lotsOf(world, 41n);
    const count = { thing: 0, ball: 0, orbit: 0, lamp: 0, globe: 0, surface: 0, 'about a place on it': 0 };
    for (let at = 0; at < 1500; at += 1) {
      const view = anyView(lots);
      const { date } = view;
      const words = JSON.stringify(view);
      const { width, chosen, centre, things, orbits, lamps, shadows, globes } = planOf(known, view, WINDOW);
      const there = new Set(whatExists(world, date).things);
      const picture = pictureOf(world, view);
      expect(width / picture.width, words).toBeCloseTo(1, 12);
      const expectAt = (id: Id, spot: Spot) => {
        expect(there.has(id), `${id} is not there in ${words}`).toBe(true);
        const exact = spotOf(view, picture, id);
        const far = Math.hypot(...exact);
        const off = Math.hypot(...spot.map((share, on) => share - (exact[on] ?? 0)));
        // From one moon to the next, a place is a difference of two that are counted from what they go round. After a
        // click, all places are counted from what it chose, however far away that is.
        expect(off, `${id} in ${words}`).toBeLessThan(HAIR + far * 1e-9 + wayToGo(view, picture) * 1e-15);
      };
      const expectBall = (id: Id, radius: number) => {
        const { radius: exact = 0 } = ballAt(world, id, date) ?? {};
        expect(radius / (exact / width), `${id} in ${words}`).toBeCloseTo(1, 12);
      };
      for (const { thing, at, radius, ball } of things) {
        count.thing += 1;
        expectAt(thing, at);
        if (!ball) continue;
        count.ball += 1;
        expectBall(thing, radius);
        expect(ball.axes.flat()).toEqual(axesOf(picture.eye, thing, date).map((way) => closeTo(way)));
      }
      for (const { of, at, out, along } of orbits) {
        count.orbit += 1;
        expectAt(of, at);
        // After any share of its round the thing is elsewhere on the same line: so much of the one way from the middle of its
        // orbit and so much of the other as the cosine and the sine of one angle say. At first it goes toward the second.
        for (const share of [0.2, 0.55, 0.9]) {
          const goes = wayAfter(share, of, view, picture);
          const [cosine, sine, left] = partsOf(
            goes.map((part, on) => part + (out[on] ?? 0)) as unknown as Spot,
            out,
            along,
          );
          expect(left / Math.hypot(...out, ...along), `${of} in ${words}`).toBeLessThan(1e-9);
          expect(Math.hypot(cosine, sine), `${of} in ${words}`).toBeCloseTo(1, 6);
          if (share < 0.5) expect(sine, `${of} in ${words}`).toBeGreaterThan(0);
        }
      }
      // The light and the ink of a picture go by the ball in its middle. So over a ground it is always the body that has it.
      if (centre?.stage === 'surface') {
        count.surface += 1;
        if (chosen.about && placeOnGround(world, chosen.about)) count['about a place on it'] += 1;
        expect(things.find(({ thing }) => thing === centre.thing)?.ball, words).toBeDefined();
      }
      for (const { thing, at, radius } of lamps) {
        count.lamp += 1;
        expectAt(thing, at);
        expectBall(thing, radius);
      }
      for (const { of, on, lamp, at, radius } of shadows) {
        expectAt(of, at);
        expectBall(of, radius);
        expect(new Set([of, on, lamp]).size).toBe(3);
        expect([on, lamp].every((id) => there.has(id))).toBe(true);
      }
      for (const { of, at, radius, layers } of globes) {
        count.globe += 1;
        expectAt(of, at);
        expectBall(of, radius);
        // Its tiles are as fine as the view is wide at the side of it that faces the eye.
        const pixel = widthAt(world, picture, of, date) / WINDOW.quality.down;
        const { radius: large = 0 } = ballAt(world, of, date) ?? {};
        for (const { level, stretched } of layers) {
          expect((stretched * pixel) / pixelAt(large, level), words).toBeCloseTo(1, 9);
        }
      }
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(20);
  });

  /** Where the oracle sees the middle of a thing. */
  function spotOf(view: View, picture: Picture, id: Id): Spot {
    return seenAt(picture, middleIn(world, view, id));
  }

  /** The way from where something on an orbit is to where it is after a share of its round, as a picture shows it. */
  function wayAfter(share: number, id: Id, { date }: View, { eye, width }: Picture): Spot {
    const { parent = id, place } = thingIn(world, id);
    if (!place || !('orbit' in place)) throw new Error(`"${id}" goes round nothing.`);
    const round = Number(toNanoseconds(periodAt(place.orbit, date)));
    const [now, then] = [date, addSpan(date, spanOf(BigInt(Math.round(share * round))))].map((at) => {
      return subtract(middleOf(world, id, at), middleOf(world, parent, at));
    }) as [Vector, Vector];
    return eye.map((axis) => toNumber(dot(subtract(then, now), axis)) / width) as unknown as Spot;
  }

  function axesOf(eye: Axes, id: Id, date: View['date']): number[] {
    return groundAxes(world, id, date).flatMap((axis) => eye.map((way) => toNumber(dot(axis, way))));
  }

  test('what lies more than 32 pixels from the middle of what it lies in shows, unless it stands in front', () => {
    const lots = lotsOf(world, 42n);
    const count = { 'in full': 0, 'by what a click has kept': 0, 'going clear': 0, clear: 0 };
    for (let at = 0; at < 3000; at += 1) {
      const view = anyView(lots);
      const { chosen, kept, date } = view;
      const there = new Set(whatExists(world, date).things);
      const [way, other] = [chosen, kept?.thing ?? chosen].map((thing) => {
        return wayTo(world, aboutAt(world, thing, date).about);
      }) as [Id[], Id[]];
      const picture = pictureOf(world, view);
      const plan = planOf(known, view, WINDOW);
      for (const { id, parent } of world.things) {
        // Only what lies in something on the way to the subject is known, or on the way to what a click has kept. What
        // lies beyond that is part of its marks.
        const along = [way, other].find((along) => parent !== undefined && along.includes(parent));
        if (parent === undefined || !along || !there.has(id)) continue;
        const isOut = [...along.slice(1, along.indexOf(parent) + 1), id].every((inner) => {
          return there.has(inner) && isFarFromParent(inner, date, picture);
        });
        const [right, up] = drawnAt(picture, middleIn(world, view, id)) ?? [Number.POSITIVE_INFINITY, 0];
        if (!isOut || isSeenFromTheSide(id, view, picture)) continue;
        if (Math.abs(right) > ASIDE || Math.abs(up) > ABOVE) continue;
        const seen = plan.things.find(({ thing }) => thing === id);
        const words = `${id} in ${JSON.stringify(view)}`;
        // What stands in front goes clear, and what lies on a ground goes with its body.
        const front = shownInFront(world, view, placeOnGround(world, id) ? (bodyUnder(world, id) ?? id) : id);
        const since = leftSince(kept?.since ?? view.width, view.width);
        const strength = along === way ? 1 : since;
        count[along === way ? 'in full' : 'by what a click has kept'] += 1;
        if (front < 1) count[front > 0 ? 'going clear' : 'clear'] += 1;
        // The mark of what lies too far out goes as well, unless somebody has picked or marked it. A ball that shows how
        // large it is stays. There are few of either here, and past.test.ts looks at many.
        const { radius = 0 } = ballAt(world, id, date) ?? {};
        const isBall = radius >= widthAt(world, picture, id, date) / 720;
        const isMeant = id === view.picked || view.marks.some(({ thing }) => thing === id);
        const went = [{ way, share: 1 }, ...(other === way ? [] : [{ way: other, share: since }])];
        const past = isBall || isMeant ? 1 : leftOfMark(world, picture, date, { id, parent }, went);
        const off = (seen?.strength ?? 0) - strength * (seen?.drawn === 'contents' ? 1 : front * past);
        expect(Math.abs(off), words).toBeLessThan(1e-9 + wayToGo(view, picture) * 1e-15);
      }
    }
    expect(count['in full']).toBeGreaterThan(500);
    expect(count['by what a click has kept']).toBeGreaterThan(25);
    expect(count['going clear']).toBeGreaterThan(10);
    expect(count.clear).toBeGreaterThan(25);
  });

  /**
   * Whether a thing has left the mark of what it lies in, as wide as the view is at that. All that lies in what is no ball
   * leaves it together.
   */
  function isFarFromParent(id: Id, date: View['date'], picture: Picture): boolean {
    const parent = wayTo(world, id).at(-2) ?? id;
    const { body, reach = 0 } = known.outside(parent) ?? {};
    const [inner, outer] = [id, parent].map((of) => middleOf(world, of, date));
    if (!inner || !outer) return false;
    const apart = Math.hypot(...inner.map((share, at) => toNumber(share - (outer[at] ?? 0n))));
    return Math.max(apart, body ? 0 : reach) > (widthAt(world, picture, parent, date) / WINDOW.down) * 32.1;
  }

  /** Whether a thing on the ground lies near the edge of its body, as the eye sees that, or behind it. */
  function isSeenFromTheSide(id: Id, { date }: View, picture: Picture): boolean {
    const under = placeOnGround(world, id) && groundUnder(world, id, date);
    if (!under) return false;
    const [place, middle] = [id, under.body].map((of) => middleOf(world, of, date)) as [Vector, Vector];
    return eyeOverPlace(picture, place, middle) < 0.1;
  }

  test('nothing pops: a tiny step of the zoom, or of a drag, changes what is drawn by as little', () => {
    const lots = lotsOf(world, 43n);
    const { smallest, largest } = world.release.ruler;
    const count = { mark: 0, ball: 0, globe: 0, contents: 0 };
    for (let at = 0; at < 4000; at += 1) {
      const view = anyView(lots);
      const step = 1 - 2 ** -32;
      const width = Math.min(largest, Math.max(smallest, view.width * (lots.isSo() ? step : 1 / step)));
      const deep = depthOfGround(view);
      const drag = 1e-10;
      const next = lots.isSo(3) ? turnBy(known, view, WINDOW, [drag, -drag]) : widthTo(known, view, width);
      const [before, after] = [view, next].map((side) => planOf(known, side, WINDOW)) as [Plan, Plan];
      const words = JSON.stringify([view, next]);
      const far = deep + wayToGo(view, extentOf(before));
      expectAlmostSame(before, after, { view, far, words });
      expectAlmostSame(after, before, { view, far, words });
      for (const { drawn } of before.things) count[drawn] += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(100);
  });

  /** How many widths of the picture the middle of a body lies under its ground, where that is in front. */
  function depthOfGround(view: View): number {
    const { about } = aboutAt(world, view.chosen, view.date);
    const { radius = 0 } = groundUnder(world, about, view.date) ?? {};
    return frameOf(world, view) === 'ground' ? radius / pictureOf(world, view).width : 0;
  }

  /** How much a thing may change in a step that is a billionth of a doubling or less. */
  const LITTLE = 1e-6;

  /** Where the picture has far to go, or turns about something deep under it, it moves by a share of that. */
  function expectAlmostSame(plan: Plan, other: Plan, { view, far, words }: Step): void {
    const little = LITTLE * (1 + far);
    /** How many times as wide the view is at a thing as it is at the middle of the picture. */
    const wideAt = (id: Id) => {
      const picture = pictureOf(world, view);
      return widthAt(world, picture, id, view.date) / picture.width;
    };
    for (const thing of plan.things) {
      const again = other.things.find((seen) => seen.thing === thing.thing);
      if (!again) {
        const isHardlySeen = thing.strength * Math.max(thing.sign, thing.ball ? 1 : 0) < little;
        const isGone = isHardlySeen || isAtEdge(thing, plan.eye?.perspective ?? 0, little);
        expect(isGone, `${thing.thing} pops in ${words}`).toBe(true);
        continue;
      }
      const off = Math.hypot(...thing.at.map((share, on) => share - (again.at[on] ?? 0)));
      expect(off, words).toBeLessThan(little + LITTLE * Math.hypot(...thing.at));
      expect(Math.abs(thing.radius / again.radius - 1) || 0, words).toBeLessThan(LITTLE);
      // A ball comes with a disc of two pixels, in the middle of a sign that is larger.
      const isTiny = ({ thing, radius }: ThingSeen) => {
        return radius < (1.001 / WINDOW.down) * wideAt(thing) * (1 + little);
      };
      if (thing.ball && !again.ball) expect(isTiny(thing), words).toBe(true);
      if (thing.ball && again.ball)
        expect(Math.abs(thing.strength - again.strength), words).toBeLessThan(little);
      // The sign goes where the ball has grown over all of it.
      const isCovered = [thing, again].some(({ thing: id, ball, radius, sign }) => {
        return ball && sign === 0 && radius >= SIGN * wideAt(id) * (1 - LITTLE);
      });
      const signs = Math.abs(thing.strength * thing.sign - again.strength * again.sign);
      if (!isCovered) expect(signs, `${thing.thing} in ${words}`).toBeLessThan(little);
    }
    for (const orbit of plan.orbits) {
      const again = other.orbits.find(({ of }) => of === orbit.of);
      const gone = Math.abs(orbit.strength - (again?.strength ?? 0));
      if (again) expect(gone, words).toBeLessThan(little);
    }
    for (const { into, gone } of plan.crossings) {
      const again = other.crossings.find((crossing) => crossing.into === into);
      const isEnd = gone < little || gone > 1 - little;
      if (again || !isEnd) expect(Math.abs(gone - (again?.gone ?? 0)), words).toBeLessThan(little);
    }
    for (const { of, gone } of plan.globes) {
      const again = other.globes.find((globe) => globe.of === of);
      // A globe goes where its ball leaves the picture, or where nothing of its tiles is drawn yet.
      const isGone = gone < little || !other.things.some(({ thing }) => thing === of);
      if (again || !isGone) expect(Math.abs(gone - (again?.gone ?? 0)), words).toBeLessThan(little);
    }
  }

  /** Whether a thing only just reaches into the picture: as large as it is, or with the sign that is drawn for it. */
  function isAtEdge({ at, radius, sign }: ThingSeen, perspective: number, little: number): boolean {
    const isJustIn = (beside: number, reaches: number) => {
      return Math.abs(beside - reaches) < little + LITTLE * reaches;
    };
    if (isJustIn(besidePicture(at, perspective, [ASIDE, ABOVE]), radius)) return true;
    const [right, up] = at.map((share) => share / (1 - perspective * at[2])) as [number, number, number];
    return sign > 0 && isJustIn(Math.hypot(beyond(right, ASIDE), beyond(up, ABOVE)), SIGN);
  }

  test('the ground under the eye is drawn at every width, down to a tenth of a millimetre', () => {
    const lots = lotsOf(world, 47n);
    let count = 0;
    for (let at = 0; at < 40; at += 1) {
      const view = lots.viewOfGround();
      const body = bodyUnder(world, view.chosen);
      if (frameOf(world, { ...view, width: 1000 }) !== 'ground' || body === undefined) continue;
      for (let width = 1000; width > 1e-4; width *= 0.93) {
        const { globes } = planOf(known, widthTo(known, view, width), WINDOW);
        expect(
          globes.map(({ of }) => of),
          JSON.stringify([view, width]),
        ).toContain(body);
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(1000);
  });

  test('a plan is plain data: it comes back from its text as it was', () => {
    const lots = lotsOf(world, 44n);
    for (let at = 0; at < 500; at += 1) {
      const plan = planOf(known, anyView(lots), WINDOW);
      expect(JSON.parse(JSON.stringify(plan))).toEqual(plan);
    }
  });

  test('with nothing held, a plan asks for what it needs until the picture is settled, and never shows what is not so', () => {
    const lots = lotsOf(world, 45n);
    let globes = 0;
    for (let at = 0; at < 600; at += 1) {
      const view = lots.isSo() ? anyView(lots) : lots.viewOfGround();
      const whole = planOf(known, view, WINDOW);
      let held = NOTHING_HELD;
      let answers = 0;
      for (; answers < 8; answers += 1) {
        const plan = planOf(knownIn(block, held), view, WINDOW);
        if (isSettled(plan)) break;
        expectPartOf(plan, whole, JSON.stringify(view));
        // Whatever is asked for is not held, and nothing is asked for twice.
        const asked = plan.needs.map((need) => JSON.stringify(need));
        expect(new Set(asked).size).toBe(asked.length);
        const { pages, directory } = held;
        held = withAll(held, plan.needs);
        expect(held.pages.size + held.directory.size).toBe(pages.size + directory.size + asked.length);
      }
      expect(planOf(knownIn(block, held), view, WINDOW)).toEqual(whole);
      // The page of the thing, then what lies round it and the directory of its map, and then the tiles.
      expect(answers).toBeLessThan(5);
      if (whole.globes.length > 0) globes += 1;
    }
    expect(globes).toBeGreaterThan(200);
  });

  /** What a plan shows while pages are missing is a part of what the whole plan shows, and says the same of it. */
  function expectPartOf(plan: Plan, whole: Plan, words: string): void {
    expect(plan.date).toEqual(whole.date);
    if (!plan.eye) {
      expect(plan.chosen.state, words).toMatch(/not known yet|not in the release/);
      expect(plan.things).toEqual([]);
      return;
    }
    expect(plan.width).toBe(whole.width);
    expect(plan.chosen, words).toEqual(whole.chosen);
    expect(plan.eye, words).toEqual(whole.eye);
    for (const { thing, at, radius, strength } of plan.things) {
      expect(whole.things, words).toContainEqual(expect.objectContaining({ thing, at, radius, strength }));
    }
  }

  test('a body is drawn as a ball and never as what lies in it', () => {
    const lots = lotsOf(world, 46n);
    for (let at = 0; at < 500; at += 1) {
      const view = lots.view();
      const picture = pictureOf(world, view);
      for (const { thing, drawn } of planOf(known, view, WINDOW).things) {
        const { radius } = (bodies.has(thing) && ballAt(world, thing, view.date)) || {};
        const isBall = radius !== undefined;
        const small = isBall && radius < widthAt(world, picture, thing, view.date) / WINDOW.down;
        const kinds = isBall ? (small ? ['mark'] : ['ball', 'globe']) : ['mark', 'contents'];
        expect(kinds, `${thing} in ${JSON.stringify(view)}`).toContain(drawn);
      }
    }
  });
});

/** A step from one view to the next: the view before it, how far that has to go, and what a message says of it. */
interface Step {
  readonly view: View;
  readonly far: number;
  readonly words: string;
}

function closeTo(share: number): unknown {
  return expect.closeTo(share, 9);
}
