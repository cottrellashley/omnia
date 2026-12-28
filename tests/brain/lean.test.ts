import { describe, expect, test } from 'vitest';
import type { Building } from '../../contract/buildings.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import { TILT } from '../../contract/tilt.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { blockOf as blockInCook } from '../../cook/block.ts';
import { outsideOf } from '../../cook/outside/outside.ts';
import { type Hand, turnBy } from '../../engine/brain/hand.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { type Stand, seenIn, standOf } from '../../engine/brain/stand.ts';
import {
  type Axes,
  into,
  lengthOf,
  minus,
  outOf,
  plus,
  times,
  type Vector,
} from '../../engine/brain/vectors.ts';
import { groundUnder, placeOnGround, thingIn, widthsOfLean } from '../oracles/ground.ts';
import { heightOf } from '../oracles/heights.ts';
import { headingsOn } from '../oracles/lean.ts';
import { inFull, middleIn, pictureOf, risenAt, seenAt } from '../oracles/picture.ts';
import { middleOf, onGround, starAxes } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { dot, subtract } from '../oracles/vectors.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { JUMP, pixelsApart } from './apart.ts';
import { blockOf, knownIn, made, widthTo } from './known.ts';
import { chances, lotsOf, WINDOW } from './views.ts';

/* The eye leans back over the ground on the way in, and the heading of a piece of ground comes to the top of the picture. */

const DEGREE = Math.PI / 180;

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const [ground] = world.parts.filter((part) => part.kind === 'ground');
  if (!ground) throw new Error('Each tiny world has a town with a ground.');
  const date = world.release.present;
  const { body, radius } = groundUnder(world, ground.of, date) ?? { body: '', radius: 0 };
  const { ground: town } = placeOnGround(world, ground.of) ?? { ground: [0, 0] as const };
  const { from, to } = widthsOfLean(world, body);
  const stand = (view: View) => standOf(known, view) as Stand;

  /** The body seen from over a place on it, at its present. No plate has carried anything there. */
  const over = (place: Pair, width: number): View => ({
    ...world.release.firstView,
    release: world.release.name,
    chosen: body,
    pin: { follows: 'body' },
    angles: { stars: [0, 0], ground: place },
    width,
    date,
    pace: { days: 0, nanoseconds: 0 },
    layers: [],
    marks: [],
  });

  test('the eye looks straight down from afar, leans back between two widths, and never leans any further', () => {
    const tilts = Array.from(
      { length: 200 },
      (_, at) => stand(over([30, 20], from * 2 ** (1 - at / 20))).tilt,
    );
    expect(tilts[0]).toBe(0);
    expect(tilts.at(-1)).toBe(TILT);
    for (const [at, tilt] of tilts.slice(1).entries()) expect(tilt).toBeGreaterThanOrEqual(tilts[at] ?? 0);
    expect(stand(over([30, 20], from)).tilt).toBe(0);
    expect(stand(over([30, 20], to)).tilt).toBe(TILT);
    // Halfway through the doublings it has leaned back halfway.
    expect(stand(over([30, 20], Math.sqrt(from * to))).tilt).toBeCloseTo(TILT / 2, 9);
  });

  test('the place under the eye stays in the middle of the picture, however the eye leans', () => {
    const lots = chances(3n);
    for (let at = 0; at < 300; at += 1) {
      const place: Pair = [lots.between(-180, 180), lots.between(-80, 80)];
      const view = over(place, from * 2 ** lots.between(-20, 1));
      expect(seenOf(stand(view), stand({ ...view, width: 20 * from }).above[2], view.width)).toEqual([
        expect.closeTo(0, 5),
        expect.closeTo(0, 5),
      ]);
    }
  });

  test('a place that a view names stays in the middle at the height that it lies at, while the ground rises and after', () => {
    const lots = chances(12n);
    for (let at = 0; at < 300; at += 1) {
      const place: Pair = [lots.between(-180, 180), lots.between(-80, 80)];
      const height = lots.between(-400, 9000);
      const view = asHigh(over(place, from * 2 ** lots.between(-20, 1)), height);
      const [right, up] = seenAt(pictureOf(world, view), placeOf(view));
      expect(Math.hypot(right, up), JSON.stringify(view)).toBeLessThan(1e-6);
    }
  });

  test('once a drag has let go of a town that lies high, what is in the middle stays there on the way in', () => {
    const height = 2000;
    const raised = withRaised(world, ground.of, height);
    const seeing = knownIn(blockOf(raised));
    for (const width of [9000, 1000, 100]) {
      let view: View = { ...over(town, width), chosen: ground.of, angles: { stars: [0, 0] } };
      for (let step = 0; view.chosen !== body && step < 20; step += 1) {
        view = turnBy(seeing, view, WINDOW, [0.1, 0.05]);
      }
      expect([view.chosen, view.angles.height]).toEqual([body, height]);
      for (let step = 0; step <= 20; step += 1) {
        const closer = widthTo(seeing, view, width * 2 ** (-step / 4));
        const [right, up] = seenAt(pictureOf(raised, closer), placeOf(closer));
        expect(Math.hypot(right, up), `${width} m wide, after ${step} steps`).toBeLessThan(1e-6);
      }
    }
  });

  test('over a piece of ground its heading is up, and far from it north is', () => {
    const far: Pair = [town[0] + 40, town[1] > 0 ? town[1] - 40 : town[1] + 40];
    expect(stand(over(far, to)).turned).toBe(0);
    // Right over a pole, the longitude says which way north is. So the heading counts from there.
    expect(stand(over(town, to)).turned).toBeCloseTo(ground.heading, 9);
    expect(stand(over(town, from)).turned).toBe(0);
    const about: View = { ...over(town, 100), chosen: ground.of, angles: { stars: [0, 0] } };
    expect(stand(about).turned).toBeCloseTo(ground.heading, 9);
  });

  test('near a town, at any date, the eye leans and turns as the precise oracle says', () => {
    const lots = lotsOf(world, 6n);
    const count = { leaning: 0, 'between two ways up': 0 };
    for (let at = 0; at < 600; at += 1) {
      const width = from * 2 ** lots.between(-9, 0.5);
      const aside = (lots.between(-8, 8) * width) / radius / DEGREE;
      const place: Pair = [town[0] + aside, Math.min(90, town[1] - Math.abs(aside) * lots.share())];
      const chosen = lots.oneOf([body, ground.of]);
      const { away, ...any } = lots.viewOf(chosen);
      const view: View = {
        ...any,
        width,
        angles: { ...any.angles, ground: place },
        ...(away && { away: { ...away, since: width * 2 ** lots.between(-3, 3) } }),
      };
      const [mine, exact] = [stand(view), pictureOf(world, view)];
      const words = JSON.stringify(view);
      // A pair names a place to some 16 digits of the radius. Between two ways up, the turn is known no better than that.
      const digits = 1e-13 + (1e-14 * radius) / width;
      for (const which of ['eye', 'above'] as const) {
        const off = mine[which].flat().map((share, on) => share - toNumber(exact[which].flat()[on] ?? 0n));
        expect(Math.max(...off.map(Math.abs)), words).toBeLessThan(digits);
      }
      if (mine.tilt > 0) count.leaning += 1;
      const isBetween = mine.turned !== 0 && Math.abs(mine.turned - ground.heading) > 1e-6;
      if (mine.tilt === TILT && isBetween && !view.away) count['between two ways up'] += 1;
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(20);
  });

  test('nothing jumps on the way in, on the way out, or on a drag past a town', () => {
    const lots = chances(4n);
    const most = { zoom: 0, drag: 0 };
    let turned = 0;
    let view = over(town, from);
    for (let step = 0; step < 1000; step += 1) {
      if (step % 50 === 0) {
        const width = from * 2 ** lots.between(-9, 0.5);
        const aside = (lots.between(-8, 8) * width) / radius / DEGREE;
        view = over(
          [
            town[0] + aside / Math.max(0.2, Math.cos(town[1] * DEGREE)),
            Math.min(89, town[1] - Math.abs(aside)),
          ],
          width,
        );
      }
      const isZoom = lots.isSo();
      const hand: Hand = [lots.between(-0.01, 0.01), lots.between(-0.01, 0.01)];
      const next = isZoom
        ? widthTo(known, view, view.width * 2 ** (lots.oneOf([-1, 1]) / 64))
        : turnBy(known, view, WINDOW, hand);
      const [before, after] = [stand(view), stand(next)];
      const by = turnBetween(before.eye, after.eye) / DEGREE;
      const which = isZoom ? 'zoom' : 'drag';
      most[which] = Math.max(most[which], by);
      if (after.turned !== 0) turned += 1;
      view = next;
    }
    // A doubling of the width turns the picture by no more than about 160 degrees where it turns fastest, and a drag by a
    // whole width by no more than about 100.
    expect(most.zoom).toBeLessThan(160 / 64);
    expect(most.drag).toBeLessThan(1.5);
    expect(turned).toBeGreaterThan(300);
  });

  test.for([0, 40, 90, -135])(
    'what lies under the hand goes with it, wherever in the picture the hand is, where a click has left the picture turned by %i degrees',
    (turned) => {
      const lots = chances(5n);
      for (let at = 0; at < 500; at += 1) {
        // Far from the town, so that the picture does not turn as it goes.
        const place: Pair = [lots.between(-180, 180), lots.between(-50, 20)];
        const width = from * 2 ** lots.between(-8, 0);
        const away = { since: width, by: [0, 0, 0], turned } as const;
        const view: View = { ...over(place, width), ...(turned !== 0 && { away }) };
        const hand: Hand = [lots.between(-0.02, 0.02), lots.between(-0.02, 0.02)];
        const under: Hand = [lots.between(-0.5, 0.5), lots.between(-0.5, 0.5)];
        const [before, after] = [stand(view), stand(turnBy(known, view, WINDOW, hand))];
        expect(before.turned).toBeCloseTo(turned, 9);
        const way = placeAt(before, under, view.width);
        const [right, up] = seenOf(after, way, view.width);
        const off = Math.hypot(right - under[0] - hand[0], up - under[1] - hand[1]);
        // The ground falls away toward the edges of the picture. Where that is widest, the hand is off by a few hundredths.
        const bent = 0.001 + (1.5 * view.width) / radius;
        expect(off / Math.hypot(...hand), JSON.stringify([view, hand, under])).toBeLessThan(bent);
      }
    },
  );

  test('a click between ground over which the eye leans and something that flies low over it moves nothing', () => {
    // What flies is seen in perspective and never at a lean, and the ground is seen flat. No thing of these worlds flies so
    // low, so one is put there, right over the town.
    for (const high of [1e4, 1e5, 4e5]) {
      const [aloft, id] = [`block:${name}/aloft`, ground.of];
      const flown = withOneOver(world, id, aloft, radius + high);
      const seeing = knownIn(blockOf(flown));
      const clicked = (view: View, on: Id) => {
        const next = made(choose(seeing, view, on));
        expect(pixelsApart(flown, view, next), JSON.stringify([view, on])).toBeLessThan(JUMP);
        return next;
      };
      const on = clicked({ ...over(town, 2 * high), chosen: id }, aloft);
      const close = widthTo(seeing, on, 20);
      const back = clicked(close, id);
      const tilts: number[] = [];
      for (let step = 0; step <= 64; step += 1) {
        const view = widthTo(seeing, back, back.width * 2 ** (-step / 16));
        const { chosen, eye } = planOf(seeing, view, WINDOW);
        const place = seenAt(pictureOf(flown, view), middleIn(flown, view, id));
        expect(chosen.at, `${step} ${high}`).toEqual(place.map((share) => expect.closeTo(share, 6)));
        const { tilt = 0, perspective = 0 } = eye ?? {};
        tilts.push(tilt);
        // The eye leans by as much of its angle as the picture has lost of its perspective.
        const own = standOf(seeing, { ...over(town, view.width), chosen: id })?.tilt ?? 0;
        expect(tilt).toBeCloseTo(own * (1 - perspective / inFull()), 9);
      }
      expect(tilts[0]).toBeCloseTo(0, 9);
      expect(tilts[32]).toBeGreaterThan(1);
      const last = widthTo(seeing, back, back.width / 16);
      expect(last.away).toBeUndefined();
      expect(pixelsApart(flown, last, { ...over(town, last.width), chosen: id })).toBeLessThan(JUMP);
    }
  });

  test('the cook tells the eye of every piece of ground on a body', () => {
    const block = blockInCook(world);
    const told = world.things.flatMap(({ id }): Outside[] => {
      const outside = outsideOf(block, id);
      return outside.headings ? [outside] : [];
    });
    expect(told.map(({ id }) => id)).toEqual([body]);
    expect(told[0]?.headings).toEqual(headingsOn(world, body));
  });

  test('nothing on a piece of ground reaches higher than its heading says, and that is not far too high', () => {
    const { across, buildings, heights } = ground;
    const flat = placeOnGround(world, ground.of)?.height ?? 0;
    const steps = Array.from({ length: 101 }, (_, at) => (at / 100 - 0.5) * across);
    const seen = steps.flatMap((east) => steps.map((north) => heightOf(ground, flat, [east, north])));
    const tallest = (topOf: (building: Building) => number) => Math.max(0, ...buildings.map(topOf));
    const [{ highest } = { highest: 0 }] = headingsOn(world, body);
    expect(highest).toBeGreaterThan(Math.max(...seen) + tallest(({ height }) => height));
    // A relief rises over the heights of its recipe by less than a third of them. No roof here rises by more than its
    // building is wide, and what stands on one is no higher than 11 m.
    const wide = ({ outline }: Building) => {
      return Math.max(...outline.flatMap(([x, y]) => outline.map(([a, b]) => Math.hypot(a - x, b - y))));
    };
    const most = Math.max(...(heights?.rows.flat() ?? [flat]));
    const roofed = tallest((building) => building.height + wide(building));
    expect(highest).toBeLessThan((4 / 3) * most + roofed + 11);
  });

  const asHigh = (view: View, height: number): View => ({ ...view, angles: { ...view.angles, height } });

  /** The place that a view of the body names, risen as far as the ground has by then. */
  function placeOf({ angles: { ground = [0, 0], height = 0 }, width }: View) {
    return onGround(world, body, { ground, height: height * risenAt(width) }, date);
  }

  /** Where the place in some direction from the middle of the body is seen, in widths from the middle of the picture. */
  function seenOf(picture: Stand, way: Vector, width: number): Hand {
    const middle = seenIn(picture, picture.ground?.depth ?? 0) as Vector;
    const [right, up] = plus(middle, times(radius, into(picture.eye, way)));
    return [right / width, up / width];
  }

  /** The way from the middle of the body to the place on its near side that is seen at a spot of the picture. */
  function placeAt(picture: Stand, [right, up]: Hand, width: number): Vector {
    const middle = seenIn(picture, picture.ground?.depth ?? 0) as Vector;
    const [across, high] = [right * width - middle[0], up * width - middle[1]];
    const nearer = Math.sqrt(radius ** 2 - across ** 2 - high ** 2);
    return times(1 / radius, outOf(picture.eye, [across, high, nearer]));
  }
});

/** By how much one eye is turned against another, in radians. */
function turnBetween(eye: Axes, other: Axes): number {
  const apart = Math.hypot(...eye.map((axis, at) => lengthOf(minus(axis, other[at] ?? axis))));
  return 2 * Math.asin(Math.min(1, apart / Math.sqrt(8)));
}

/** The same world with something on the ground raised to a height. */
function withRaised(world: World, id: Id, height: number): World {
  const things = world.things.map((thing) => {
    const { place } = thing;
    return thing.id === id && place && 'ground' in place ? { ...thing, place: { ...place, height } } : thing;
  });
  return { ...world, things };
}

/** The same world with one thing more, right over something on the ground and so far from the middle of its body. */
function withOneOver(world: World, on: Id, id: Id, far: number): World {
  const { parent, place: _, becomes: __, reach: ___, ...like } = thingIn(world, on);
  const { present: date } = world.release;
  const body = groundUnder(world, on, date)?.body ?? on;
  const way = subtract(middleOf(world, on, date), middleOf(world, body, date));
  const [x = 0, y = 0, z = 0] = starAxes(world, body).map((axis) => toNumber(dot(axis, way)));
  const point = times(far / Math.hypot(x, y, z), [x, y, z]);
  const { life } = thingIn(world, body);
  return { ...world, things: [...world.things, { ...like, id, parent: body, place: { point }, life }] };
}
