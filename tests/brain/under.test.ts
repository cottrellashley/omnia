import { beforeAll, describe, expect, test } from 'vitest';
import { sineAndCosine } from '../../contract/angles.ts';
import type { DeckPlace } from '../../contract/bridges.ts';
import type { Ground } from '../../contract/ground.ts';
import type { Pair } from '../../contract/places.ts';
import { type Offset, offsetOf, pairOf, wayTo } from '../../contract/plane.ts';
import { addSpan, type ExactDate, spanBetween } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { flightTo } from '../../engine/brain/flight.ts';
import { type Scene, sceneOf } from '../../engine/brain/scene.ts';
import type { Under } from '../../engine/brain/under.ts';
import type { Known } from '../../engine/plan/known.ts';
import { NAMES_OF_PARTS } from '../../kit/looks/parts.ts';
import { type Cooked, cooked } from '../cook/cooked.ts';
import { isDuring } from '../oracles/exists.ts';
import { ballAt, bodyUnder, placeOnGround } from '../oracles/ground.ts';
import { heightOf } from '../oracles/heights.ts';
import { madeOf } from '../oracles/made-of.ts';
import { carried } from '../oracles/plates.ts';
import { side } from '../oracles/sides.ts';
import {
  aside,
  type GroundToMeet,
  groundToMeet,
  type LineOfSight,
  lineOfSight,
  metUnder,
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
    world = name === 'street' ? worldOfMatter(name) : tinyWorld(name);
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
        const { stand, under: found } = sceneOf(known, view, WINDOW) as Scene;
        const under: Under = found();
        const where = `${JSON.stringify(view.angles.ground)} at ${width} m: ${JSON.stringify(truth)}`;
        expect(under.needs, where).toEqual([]);
        // Where nothing covers the ground, and off it as well, the ball says what it is made of.
        const isBare = !truth || truth.sort === 'bare ground';
        const material = isBare ? ofBall(view, truth && spotOn(line, truth.nearer)) : truth.material;
        expect(under.met?.material, where).toBe(material);
        seen.set(truth?.sort ?? 'nothing', (seen.get(truth?.sort ?? 'nothing') ?? 0) + 1);
        if (!under.met || !truth) continue;
        // The picture is told from near where its line of sight comes to the ground.
        const off = Math.abs(stand.nearer + under.met.nearer - truth.nearer);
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

/**
 * The place in the recipe of a bridge from which its deck runs straight to the next one, or nearly so, and how far it lies
 * from such a line at most, in metres. The deck of world one goes on smoothly. That of world two bends in its places alone.
 */
const STRAIGHT: Readonly<Record<TinyWorld, { readonly after: number; readonly off: number }>> = {
  one: { after: 1, off: 0.15 },
  two: { after: 3, off: 0.05 },
};

describe.each<TinyWorld>(['one', 'two'])('over the bridge of world %s', { timeout: 120_000 }, (name) => {
  const world = withParts(tinyWorld(name));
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
    const { stand, under: found } = sceneOf(known, view, WINDOW) as Scene;
    const under: Under = found();
    expect(under.needs).toEqual([]);
    const spot = spotOn(lineOfSight(world, view, ground), stand.nearer + (under.met?.nearer ?? 0));
    return { material: under.met?.material, over: Math.hypot(...spot) - told.radius, high };
  }

  /** A view whose line of sight goes through a place that lies so high over the ball. */
  function viewThrough(told: GroundToMeet, place: Offset, high: number, date: ExactDate): View {
    let [aim, view] = [place, viewOver(told, place, { body, date, width: 5 })];
    for (let round = 0; round < 3; round += 1) {
      const line = lineOfSight(world, view, ground);
      // Where the line is so high: the nearer one of the two places at which it goes through a ball of that size.
      const along = line.at.reduce((sum, axis, nth) => sum + axis * (line.toEye[nth] as number), 0);
      const inside = (told.radius + high) ** 2 - Math.hypot(...line.at) ** 2;
      const there = offsetOf(told.compass, spotOn(line, Math.sqrt(along ** 2 + inside) - along), told.radius);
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

  test('before it was built, the wheel leads to what lies under it', () => {
    const date = addSpan(start, { days: -400, nanoseconds: 0 });
    for (const share of shares) {
      const { material, over, high } = underDeckAt(share, date);
      expect(['roadway', 'stonework', 'beam']).not.toContain(material);
      expect(over).toBeLessThan(high - 1);
    }
  });
});

/** The place on a line of sight that lies so far before the middle of the picture, toward the eye. */
function spotOn({ at, toEye }: LineOfSight, nearer: number): LineOfSight['at'] {
  return [at[0] + nearer * toEye[0], at[1] + nearer * toEye[1], at[2] + nearer * toEye[2]];
}

/** The world, where each part of its ground is made of something that has its name. */
function withParts(world: World): World {
  const made = NAMES_OF_PARTS.map((name) => ({ name, material: name }));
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
