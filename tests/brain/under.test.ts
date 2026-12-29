import { beforeAll, describe, expect, test } from 'vitest';
import { sineAndCosine } from '../../contract/angles.ts';
import type { Ground } from '../../contract/ground.ts';
import type { Pair } from '../../contract/places.ts';
import { type Offset, pairOf, wayTo } from '../../contract/plane.ts';
import { addSpan, type ExactDate, spanBetween } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { sceneOf } from '../../engine/brain/scene.ts';
import type { Under } from '../../engine/brain/under.ts';
import type { Known } from '../../engine/plan/known.ts';
import { type Cooked, cooked } from '../cook/cooked.ts';
import { isDuring } from '../oracles/exists.ts';
import { ballAt, bodyUnder } from '../oracles/ground.ts';
import { heightOf } from '../oracles/heights.ts';
import {
  aside,
  type GroundToMeet,
  groundToMeet,
  lineOfSight,
  metUnder,
  type UnderMiddle,
} from '../oracles/under-middle.ts';
import { randomWholes } from '../random.ts';
import { type TinyWorld, tinyWorld, worldOfMatter } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';
import { WINDOW } from './views.ts';

/*
 * What lies under the middle of a picture. The brain finds it in the pages that the cook has written, and an oracle finds
 * it in the recipes, by going down the line of sight in steps of 5 cm.
 */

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
        const near = (
          [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ] as const
        ).map(([right, up]) => {
          return metUnder(told, aside(line, [EDGE * right, EDGE * up]));
        });
        if (!near.every((other) => isSame(other, truth)) || (truth?.edge ?? ground.detail) < ground.detail) {
          left += 1;
          continue;
        }
        const under = sceneOf(known, view, WINDOW)?.under() as Under;
        const where = `${JSON.stringify(view.angles.ground)} at ${width} m: ${JSON.stringify(truth)}`;
        expect(under.needs, where).toEqual([]);
        expect(under.met?.material, where).toBe(truth?.material);
        seen.set(truth?.sort ?? 'nothing', (seen.get(truth?.sort ?? 'nothing') ?? 0) + 1);
        if (!under.met || !truth) continue;
        expect(Math.abs(under.met.nearer - truth.nearer), where).toBeLessThan(0.1);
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
});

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
