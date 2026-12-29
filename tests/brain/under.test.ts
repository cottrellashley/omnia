import { beforeAll, describe, expect, test } from 'vitest';
import { sineAndCosine } from '../../contract/angles.ts';
import type { DeckPlace } from '../../contract/bridges.ts';
import type { Ground } from '../../contract/ground.ts';
import { apartAt } from '../../contract/heights.ts';
import type { Pair } from '../../contract/places.ts';
import { type Offset, offsetOf, pairOf, wayTo } from '../../contract/plane.ts';
import { pixelAt } from '../../contract/tiles.ts';
import {
  addSpan,
  type ExactDate,
  rightBefore,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import type { Life } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { flightTo } from '../../engine/brain/flight.ts';
import { landsRead } from '../../engine/brain/land.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { type Scene, sceneOf } from '../../engine/brain/scene.ts';
import { type Stand, seenIn, standOf } from '../../engine/brain/stand.ts';
import { underMiddle } from '../../engine/brain/under.ts';
import type { Vector } from '../../engine/brain/vectors.ts';
import type { Known } from '../../engine/plan/known.ts';
import { NAMES_OF_PARTS } from '../../kit/looks/parts.ts';
import { type Cooked, coarser, cooked } from '../cook/cooked.ts';
import { isDuring } from '../oracles/exists.ts';
import { ballAt, bodyUnder, placeOnGround } from '../oracles/ground.ts';
import { heightOf } from '../oracles/heights.ts';
import { madeOf } from '../oracles/made-of.ts';
import { risenAt } from '../oracles/picture.ts';
import { carried } from '../oracles/plates.ts';
import { side } from '../oracles/sides.ts';
import {
  aside,
  coarseLandUnder,
  type GroundToMeet,
  groundToMeet,
  type LineOfSight,
  landUnder,
  lineOfSight,
  metUnder,
  middleTold,
  spotAsHigh,
  spotOn,
  type UnderMiddle,
} from '../oracles/under-middle.ts';
import { randomWholes } from '../random.ts';
import { type TinyWorld, tinyWorld, worldOfMatter } from '../worlds/worlds.ts';
import { PIXELS } from './apart.ts';
import { knownFrom } from './cooked.ts';
import { WINDOW } from './views.ts';

/*
 * What lies under the middle of a picture. The brain finds it in the pages that the cook has written, and an oracle finds
 * it in the recipes, by going down the line of sight in steps of 5 cm.
 */

/**
 * How far off the heights in a page may put the place where a line comes to the bare ground, in metres. All that is covered
 * lies on level ground in these worlds. The bare ground slopes, and a page tells its heights only every few metres.
 */
const ON_A_SLOPE = 0.4;

describe.each<TinyWorld | 'street'>(['street', 'one', 'two'])('in world %s', { timeout: 120_000 }, (name) => {
  let whole: Cooked;
  let known: Known;
  let ground: Ground;
  let world: World;
  let dates: readonly ExactDate[];
  beforeAll(async () => {
    world = coarser(name === 'street' ? worldOfMatter(name) : tinyWorld(name), 4);
    whole = await cooked(world);
    known = await knownFrom(whole);
    ground = world.parts.find((part) => part.kind === 'ground') as Ground;
    dates = datesOf(world, ground);
  });

  test('it is what the line of sight comes to first', () => {
    const random = randomWholes(211n);
    const share = () => random(0, 1 << 30) / (1 << 30);
    const body = bodyUnder(world, ground.of) ?? ground.of;
    const seen = new Map<string, number>();
    const { plate } = placeOnGround(world, ground.of) ?? {};
    /** What the ball is made of at a place of its ground. Without one it is the place that the view has in its middle. */
    const ofBall = ({ date, angles }: View, spot: LineOfSight['at'] | undefined) => {
      const atRest = spot && side(pairOf(spot));
      const place = atRest ? carried(world, body, atRest, plate, date) : side(angles.ground ?? [0, 0]);
      return madeOf(world, body, place, date)?.material;
    };
    let left = 0;
    for (const date of dates) {
      const told: GroundToMeet = groundToMeet(world, ground, ballAt(world, body, date)?.radius ?? 0, date);
      for (let round = 0; round < 100; round += 1) {
        const width = 0.5 * 40 ** share();
        const view = viewOver(told, randomPlace(told, share), { body, date, width });
        const line = lineOfSight(world, view, ground);
        const truth = metUnder(told, line);
        // Close to an edge, a hair decides which of two it is. So such a place says nothing. The lines of the cover are drawn
        // no closer than the detail of the ground.
        const near = BESIDE.map(([right, up]) => metUnder(told, aside(line, [EDGE * right, EDGE * up])));
        if (!near.every((other) => isSame(other, truth)) || (truth?.edge ?? ground.detail) < ground.detail) {
          left += 1;
          continue;
        }
        const scene = sceneOf(known, view, WINDOW) as Scene;
        const under = scene.under();
        const where = `${JSON.stringify(view.angles.ground)} at ${width} m: ${JSON.stringify(truth)}`;
        expect(under.needs, where).toEqual([]);
        // Where nothing covers the ground, and off it as well, the ball says what it is made of.
        const isBare = !truth || truth.sort === 'bare ground';
        const material = isBare ? ofBall(view, truth && spotOn(line, truth.nearer)) : truth.material;
        expect(under.met?.material, where).toBe(material);
        seen.set(truth?.sort ?? 'nothing', (seen.get(truth?.sort ?? 'nothing') ?? 0) + 1);
        if (!under.met || !truth) continue;
        // Close by the picture has its middle on the land, and the oracle where the view tells it.
        const off = Math.abs(scene.stand.nearer + under.met.nearer - truth.nearer);
        expect(off, where).toBeLessThan(isBare ? ON_A_SLOPE : 0.1);
        for (const axis of [0, 1, 2] as const) {
          expect(Math.abs((under.met.out[axis] ?? 0) - truth.out[axis]), where).toBeLessThan(0.01);
        }
        expect(under.met.colour === undefined, where).toBe(truth.colour === undefined);
        for (const [nth, light] of (under.met.colour ?? []).entries()) {
          const shown = Number.parseInt((truth.colour as string).slice(1 + 2 * nth, 3 + 2 * nth), 16) / 255;
          expect(Math.abs(shownOf(light) - shown), where).toBeLessThan(STEP_OF_COLOUR);
        }
      }
    }
    // Each sort was met often enough to say something, and few places lay too near to an edge.
    for (const [sort, least] of LEAST[name]) expect(seen.get(sort) ?? 0, sort).toBeGreaterThanOrEqual(least);
    expect(left).toBeLessThan(110);
  });

  test('a flat picture has its middle on the land from close by, however high its view tells the place there', () => {
    const random = randomWholes(219n);
    const share = () => random(0, 1 << 30) / (1 << 30);
    const body = bodyUnder(world, ground.of) ?? ground.of;
    const met = { asTold: 0, onItsWay: 0, onLand: 0, rising: 0, lifted: 0, besides: 0, coarse: 0 };
    const far: number[] = [];
    const { finest = 0, coarsest = 0 } = known.outside(ground.of)?.ground?.heights ?? {};
    for (const date of dates) {
      const told: GroundToMeet = groundToMeet(world, ground, ballAt(world, body, date)?.radius ?? 0, date);
      const { compass, radius } = told;
      for (let round = 0; round < 100; round += 1) {
        // From far up, where the ground begins to rise, down to a few grains of sand.
        const width = 0.01 * 1.2e6 ** share();
        const height = share() < 0.3 ? 0 : 500 * share() - 200;
        const { angles, ...rest } = viewOver(told, randomPlace(told, share), { body, date, width });
        const view: View = { ...rest, angles: { ...angles, ...(height !== 0 && { height }) } };
        const where = `${JSON.stringify(view.angles)} at ${width} m`;
        const [scene, stand] = [sceneOf(known, view, WINDOW) as Scene, standOf(known, view) as Stand];
        const { perspective, ground: seen } = scene.stand;
        const [now, before] = [scene.stand, stand].map((one) => seenIn(one, seen?.depth ?? 0) as Vector) as [
          Vector,
          Vector,
        ];
        // It rests on no page that the picture does not draw its land from anyway.
        const drawnFrom = new Set(landsRead(known, view, WINDOW, scene.grounds).restsOn.pages);
        expect(
          scene.toldBy.pages.filter((page) => !drawnFrom.has(page)),
          where,
        ).toEqual([]);
        // Nothing goes to the right or up by that, and all goes back from the eye as far as the middle comes to it.
        expect([now[0], now[1]], where).toEqual([before[0], before[1]]);
        expect(before[2] - now[2], where).toBeCloseTo(scene.stand.nearer - stand.nearer, 6);
        if (perspective > 0) continue;
        const [line, risen] = [lineOfSight(world, view, ground), risenAt(width)];
        // From further off the picture draws the land from coarser tiles. They hold its mean, as `heights.test.ts` proves.
        const level = levelOfLand(radius, width);
        const isDrawn = ground.across >= (2 * A_SQUARE * width) / PIXELS && level >= coarsest;
        const isCoarse = isDrawn && level < finest;
        const land = isCoarse
          ? coarseLandUnder(told, line, risen, apartAt(radius, level))
          : (landUnder(told, line, risen) ?? Number.NaN);
        const beside = Math.hypot(...offsetOf(compass, spotOn(line, land), radius)) - ground.across / 2;
        // Along the very rim a hair decides whether the middle still lies on the ground.
        if (Math.abs(beside) < 1) continue;
        if (beside > 0 || risen === 0 || !isDrawn) {
          expect(scene.stand.nearer, where).toBe(0);
          met.besides += 1;
          continue;
        }
        const { nearer } = scene.stand;
        // Between the heights that a page holds, the land goes by a curve and not as the recipe says. It may be off by an
        // eighth of a pixel of its tiles, and by half as much again along a line that leans by 45 degrees.
        const asNear = (1.5 / 8) * pixelAt(radius, Math.min(level, finest));
        expect(nearer, where).toBeGreaterThan(middleTold(land - asNear, width) - 1e-6);
        expect(nearer, where).toBeLessThan(middleTold(land + asNear, width) + 1e-6);
        far.push(Math.abs(nearer - middleTold(land, width)));
        const goes = nearer / land;
        met[goes === 0 ? 'asTold' : goes < 0.99 ? 'onItsWay' : 'onLand'] += 1;
        if (risen < 1) met.rising += 1;
        if (height !== 0) met.lifted += 1;
        if (isCoarse) met.coarse += 1;
      }
    }
    // On most of the land that curve is as good as the recipe.
    expect(far.sort((one, other) => one - other)[far.length >> 1]).toBeLessThan(0.05);
    expect(met.onLand).toBeGreaterThan(100);
    expect(met.onItsWay).toBeGreaterThan(3);
    expect(met.asTold).toBeGreaterThan(20);
    expect(met.lifted).toBeGreaterThan(80);
    expect(met.besides).toBeGreaterThan(5);
    expect(met.coarse).toBeGreaterThan(30);
  });

  test('the middle goes up with the land of a town that begins while time runs', () => {
    const { ground: outside, life } = known.outside(ground.of) ?? {};
    const { start } = outside?.life ?? (life as Life);
    const body = bodyUnder(world, ground.of) ?? ground.of;
    const pace = { days: 365, nanoseconds: 0 };
    const risenTo = new Set<number>();
    for (let picture = 1; picture <= 32; picture += 1) {
      const date = addSpan(start.date, spanOf(toNanoseconds(pace) * BigInt(picture), 60n));
      const told: GroundToMeet = groundToMeet(world, ground, ballAt(world, body, date)?.radius ?? 0, date);
      const view: View = { ...viewOver(told, [10, 10], { body, date, width: 200 }), pace };
      // As the land is drawn, so the middle lies.
      const [{ risen = 0 } = {}] = planOf(known, view, WINDOW).lands;
      const land = landUnder(told, lineOfSight(world, view, ground), risen) ?? Number.NaN;
      const { stand } = sceneOf(known, view, WINDOW) as Scene;
      expect(stand.nearer, `picture ${picture}`).toBeGreaterThan(middleTold(land - 0.05, view.width) - 1e-6);
      expect(stand.nearer, `picture ${picture}`).toBeLessThan(middleTold(land + 0.05, view.width) + 1e-6);
      risenTo.add(risen);
    }
    expect(risenTo.size).toBeGreaterThan(20);
    expect(Math.max(...risenTo)).toBe(1);
  });

  test('a flight to a spot of the picture comes to the very wall, roof or ground that was seen there', () => {
    const random = randomWholes(216n);
    const share = () => random(0, 1 << 30) / (1 << 30);
    const body = bodyUnder(world, ground.of) ?? ground.of;
    const seen = new Map<string, number>();
    for (const date of dates) {
      const told: GroundToMeet = groundToMeet(world, ground, ballAt(world, body, date)?.radius ?? 0, date);
      const { compass, radius } = told;
      for (let round = 0; round < 50; round += 1) {
        // The view is to have one place in its middle, and another one lies so far aside of that.
        const width = 30 * 70 ** share();
        const at = [share() - 0.5, share() - 0.5] as const;
        const place = lineOfSight(
          world,
          viewOver(told, randomPlace(told, share), { body, date, width }),
          ground,
        );
        const { at: middle } = fromGround(told, aside(place, [-at[0] * width, -at[1] * width]));
        const view = viewOver(told, offsetOf(compass, middle, radius), { body, date, width });
        const line = fromGround(
          told,
          aside(lineOfSight(world, view, ground), [at[0] * width, at[1] * width]),
        );
        const truth = metUnder(told, line);
        // An eye that has gone on round the ball looks down a little otherwise. That is less than a pixel.
        const edge = EDGE + width / PIXELS / 4;
        const near = BESIDE.map(([right, up]) => metUnder(told, aside(line, [edge * right, edge * up])));
        if (!truth || !near.every((other) => isSame(other, truth))) continue;
        const flight = flightTo(known, view, { spot: { at, width: 28 } });
        const where = `${at} of ${JSON.stringify(view.angles.ground)} at ${width} m: ${JSON.stringify(truth)}`;
        expect(flight?.end.width, where).toBe(28);
        const end = lineOfSight(world, flight?.end as View, ground);
        const met = metUnder(told, end);
        expect(isSame(met, truth), `${where} and then ${JSON.stringify(met)}`).toBe(true);
        const [is, was] = [spotOn(end, met?.nearer ?? Number.NaN), spotOn(line, truth.nearer)];
        const apart = is.map((axis, nth) => axis - (was[nth] as number));
        expect((Math.hypot(...apart) / width) * PIXELS, where).toBeLessThan(0.25);
        seen.set(truth.sort, (seen.get(truth.sort) ?? 0) + 1);
      }
    }
    for (const [sort, least] of LEAST[name]) {
      expect(seen.get(sort) ?? 0, sort).toBeGreaterThanOrEqual(Math.floor(least / 5));
    }
  });
});

/** How many pixels a square of the net that the land is drawn as may be across. */
const A_SQUARE = 8;

/** The level at which a picture draws the land: the coarsest whose squares are no larger than that. */
function levelOfLand(radius: number, width: number): number {
  let level = 0;
  while (apartAt(radius, level) > (A_SQUARE * width) / PIXELS) level += 1;
  return level;
}

/**
 * The place in the recipe of a bridge from which its deck runs straight to the next one, or nearly so, and how far it lies
 * from such a line at most, in metres. The deck of world one goes on smoothly. That of world two bends in its places alone.
 */
const STRAIGHT: Readonly<Record<TinyWorld, { readonly after: number; readonly off: number }>> = {
  one: { after: 1, off: 0.15 },
  two: { after: 3, off: 0.05 },
};

describe.each<TinyWorld>(['one', 'two'])('over the bridge of world %s', { timeout: 120_000 }, (name) => {
  const world = withParts(coarser(tinyWorld(name), 4));
  const ground = world.parts.find((part) => part.kind === 'ground') as Ground;
  const [bridge] = ground.bridges as [Ground['bridges'][number]];
  const body = bodyUnder(world, ground.of) ?? ground.of;
  const start = bridge.life?.start.date as ExactDate;
  let known: Known;
  beforeAll(async () => {
    known = await knownFrom(await cooked(world));
  });

  /** What lies under the middle where the line of sight goes through a place on the deck, and how high over the ball. */
  function underDeckAt(share: number, date: ExactDate) {
    const { after } = STRAIGHT[name];
    const [from, to] = bridge.along.slice(after) as [DeckPlace, DeckPlace];
    const between = (one: number, other: number) => one + share * (other - one);
    const high = between(from.height, to.height);
    const place: Offset = [between(from.at[0], to.at[0]), between(from.at[1], to.at[1])];
    const told = groundToMeet(world, ground, ballAt(world, body, date)?.radius ?? 0, date);
    const view = viewThrough(told, place, high, date);
    const scene = sceneOf(known, view, WINDOW) as Scene;
    const under = scene.under();
    expect(under.needs).toEqual([]);
    const nearer = scene.stand.nearer + (under.met?.nearer ?? 0);
    const spot = spotOn(lineOfSight(world, view, ground), nearer);
    return { material: under.met?.material, over: Math.hypot(...spot) - told.radius, high };
  }

  /** A view whose line of sight goes through a place that lies so high over the ball. */
  function viewThrough(told: GroundToMeet, place: Offset, high: number, date: ExactDate): View {
    let [aim, view] = [place, viewOver(told, place, { body, date, width: 5 })];
    for (let round = 0; round < 3; round += 1) {
      const line = lineOfSight(world, view, ground);
      const there = offsetOf(told.compass, spotAsHigh(line, told.radius, high), told.radius);
      aim = [aim[0] + place[0] - there[0], aim[1] + place[1] - there[1]];
      view = viewOver(told, aim, { body, date, width: 5 });
    }
    return view;
  }

  // Near a tower the eye would see that, because it leans.
  const shares = Array.from({ length: 41 }, (_, nth) => 0.3 + (0.4 * nth) / 40);

  test('the wheel leads down to its road, as high as the recipe tells the deck', () => {
    const date = addSpan(start, { days: 400, nanoseconds: 0 });
    for (const share of shares) {
      const { material, over, high } = underDeckAt(share, date);
      expect(material, `${share}`).toBe('roadway');
      expect(Math.abs(over - high), `${share}`).toBeLessThan(STRAIGHT[name].off);
    }
  });

  test('a borrowed page of the bridge cannot lead into its road one tick before it opened', () => {
    const date = addSpan(start, { days: 400, nanoseconds: 0 });
    const [from, to] = bridge.along.slice(STRAIGHT[name].after) as [DeckPlace, DeckPlace];
    const place: Offset = [(from.at[0] + to.at[0]) / 2, (from.at[1] + to.at[1]) / 2];
    const told = groundToMeet(world, ground, ballAt(world, body, date)?.radius ?? 0, date);
    const view = viewThrough(told, place, (from.height + to.height) / 2, date);
    const scene = sceneOf(known, view, WINDOW) as Scene;
    // Keep the same line through the deck and give the reader pages whose slice starts on opening day.
    const asked = () =>
      scene.standing().map((one) => ({
        ...one,
        pages: one.pages.map((page) => ({ ...page, dates: { from: start, to: date } })),
      }));
    const at = (date: ExactDate) => underMiddle(known, date, { ...scene, asked }).met?.material;
    expect(at(start)).toBe('roadway');
    expect(at(rightBefore(start))).not.toBe('roadway');
  });

  test('before it was built, the wheel leads to what lies under it', () => {
    const date = addSpan(start, { days: -400, nanoseconds: 0 });
    for (const share of shares) {
      const { material, over, high } = underDeckAt(share, date);
      expect(['roadway', 'stonework', 'beam']).not.toContain(material);
      expect(over).toBeLessThan(high - 1);
    }
  });
});

describe('the needles of a fir', { timeout: 120_000 }, () => {
  // A place in the crown of one of the firs of world one, and how high it lies over the foot of the tree.
  const [place, up]: [Offset, number] = [[216.4, 71.3], 13];

  test.each([
    ['lead into what the ground says of them', ['needle', 'leaf', 'bark'], 'needle'],
    ['count as leaves where it says nothing of them', ['leaf', 'bark'], 'leaf'],
  ])('%s', async (_, names, leads) => {
    const world = withParts(coarser(tinyWorld('one'), 16), names);
    const known = await knownFrom(await cooked(world));
    const ground = world.parts.find((part) => part.kind === 'ground') as Ground;
    const body = bodyUnder(world, ground.of) ?? ground.of;
    const date: ExactDate = { day: 9000, nanoseconds: 0 };
    const told = groundToMeet(world, ground, ballAt(world, body, date)?.radius ?? 0, date);
    const found = new Map<string, number>();
    for (const right of [-1.6, -0.8, 0, 0.8, 1.6]) {
      for (const further of [-1.6, -0.8, 0, 0.8, 1.6]) {
        const view = viewOver(told, [place[0] + right, place[1] + further], { body, date, width: 2 });
        const height = heightOf(ground, told.flat, place) + up;
        const raised = { ...view, angles: { ...view.angles, height } };
        const under = (sceneOf(known, raised, WINDOW) as Scene).under();
        expect(under.needs).toEqual([]);
        if (under.met) found.set(under.met.material, (found.get(under.met.material) ?? 0) + 1);
      }
    }
    expect(found.get(leads) ?? 0, JSON.stringify([...found])).toBeGreaterThan(5);
    // Beside the tree the ground is bare, and that leads into the rock of the ball.
    expect([...found.keys()].filter((name) => ![leads, 'bark', 'rock'].includes(name))).toEqual([]);
  });
});

/** The world, where each of these parts of its ground is made of something that has its name. */
function withParts(world: World, names: readonly string[] = NAMES_OF_PARTS): World {
  const made = names.map((name) => ({ name, material: name }));
  return {
    ...world,
    parts: world.parts.map((part) => (part.kind === 'ground' ? { ...part, parts: made } : part)),
  };
}

/** The same line of sight, told from where it comes to the ball that all heights are counted from. */
function fromGround({ radius }: GroundToMeet, line: LineOfSight): LineOfSight {
  const far = Math.hypot(...line.at);
  const up = line.at.reduce((sum, axis, nth) => sum + (axis / far) * (line.toEye[nth] as number), 0);
  return { ...line, at: spotOn(line, (radius - far) / up) };
}

/** How often each sort of surface has to be met at least, in 300 looks at a world. */
const LEAST: Readonly<Record<TinyWorld | 'street', readonly (readonly [UnderMiddle['sort'], number])[]>> = {
  street: [
    ['wall', 40],
    ['slope', 10],
    ['bare ground', 20],
    ['cover', 5],
    ['deck', 5],
  ],
  one: [
    ['wall', 20],
    ['slope', 5],
    ['bare ground', 50],
    ['cover', 1],
    ['deck', 3],
  ],
  two: [
    ['wall', 30],
    ['slope', 40],
    ['bare ground', 40],
  ],
};

/** Some dates in the life of a town, and with them the present where it still stands then. */
function datesOf({ things, release: { present } }: World, { of }: Ground): ExactDate[] {
  const { life } = things.find(({ id }) => id === of) ?? {};
  const [start, end] = [life?.start.date ?? present, life?.end?.date ?? present];
  const { days } = spanBetween(start, end);
  return [0.35, 0.8, 1].map((share) =>
    addSpan(start, { days: Math.floor(share * (days - 1)), nanoseconds: 0 }),
  );
}

/** Whether two lines come to one and the same surface. */
function isSame(one: UnderMiddle | undefined, other: UnderMiddle | undefined): boolean {
  if (!one || !other) return one === other;
  const apart = Math.hypot(...one.out.map((axis, nth) => axis - (other.out[nth] as number)));
  return one.sort === other.sort && one.material === other.material && apart < 0.01;
}

/** So far to each side of the line, in metres, the same has to lie there. */
const EDGE = 0.06;
const BESIDE = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

/** A page keeps red and blue in 32 steps, so a colour is off by half a step at most, and by a hair more from rounding. */
const STEP_OF_COLOUR = 0.5 / 31 + 0.5 / 255;

/** How a screen is told so much light, from 0 to 1. */
function shownOf(light: number): number {
  return light <= 0.003_130_8 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055;
}

/** A place on a ground from which the line of sight comes to one of its buildings, more often than not. */
function randomPlace({ ground, date, flat }: GroundToMeet, share: () => number): Offset {
  const { across, heading } = ground;
  const there = ground.buildings.filter(({ life }) => !life || isDuring(life, date));
  const building = share() < 0.8 ? there[Math.floor(share() * there.length)] : undefined;
  if (!building) return [across * (share() - 0.5), across * (share() - 0.5)];
  const [east = 0, north = 0] = ([0, 1] as const).map((axis) => {
    const all = building.outline.map((corner) => corner[axis]);
    const [least, most] = [Math.min(...all), Math.max(...all)];
    return least + share() * (most - least);
  });
  // The eye leans back by 45 degrees, away from the way that is up in the picture.
  const high = heightOf(ground, flat, [east, north]) + 1.1 * share() * building.height;
  const [toEast, toNorth] = sineAndCosine(heading);
  return [east + high * toEast, north + high * toNorth];
}

/** A view of the body that a ground lies on, with a place of that ground in its middle. */
function viewOver(
  { compass, radius }: GroundToMeet,
  place: Offset,
  { body, date, width }: { readonly body: View['chosen']; readonly date: ExactDate; readonly width: number },
): View {
  const pair: Pair = pairOf(wayTo(compass, place, radius));
  return {
    release: '',
    chosen: body,
    pin: { follows: 'body' },
    angles: { stars: pair, ground: pair },
    width,
    date,
    pace: { days: 0, nanoseconds: 0 },
    layers: [],
    marks: [],
  };
}
