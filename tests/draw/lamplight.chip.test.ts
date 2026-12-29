import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Offset } from '../../contract/plane.ts';
import type { Life } from '../../contract/time/life.ts';
import type { World } from '../../contract/world.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { heightOf } from '../oracles/heights.ts';
import { type Picture, riseOf, TownFromAbove, townToDraw, WIDTH, WINDOW } from './from-above.ts';
import { startBrowser } from './kept.ts';

/*
 * A house by night, beside a street that was not there from its first day on. Two pictures are held against each other, from
 * before the street came and from after it. So all that differs on the wall of the house is the light of the street lamps.
 */

const PATIENCE = 60_000;
/** The southern wall of a house of 1704 stands on the line between these two corners, and is 12.5 m high. */
const CORNERS: readonly [Offset, Offset] = [
  [-34, 10],
  [-14, 12],
];
/** The pictures look at a place on that wall, so many metres over the ground. They are so narrow that the eye leans back. */
const MIDDLE: Offset = [-24, 11];
const HIGH = 6;
const NARROW = WIDTH / 4;

const comes = lifeOfPark(townToDraw());

let browser: PinnedBrowser;
let town: TownFromAbove;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  town = await TownFromAbove.open(browser, withNewStreet);
}, PATIENCE);
afterAll(() => browser?.close());

/** The same world, where a wide street with lamps comes with the park. North is up in the pictures of its town. */
function withNewStreet(world: World): World {
  const parts = world.parts.map((part) => {
    if (part.kind !== 'ground') return part;
    const roads = part.layers.find(({ look }) => look === 'road');
    const [long] = roads?.shapes ?? [];
    if (!roads || !long) throw new Error('This town has no road.');
    const street = { ...roads, look: 'asphalt', shapes: [{ ...long, width: 20, life: comes }] };
    return { ...part, layers: [...part.layers.filter((layer) => layer !== roads), street], heading: 0 };
  });
  return { ...world, parts };
}

function lifeOfPark({ parts }: World): Life {
  const layers = parts.flatMap((part) => (part.kind === 'ground' ? part.layers : []));
  const life = layers.find(({ look }) => look === 'grass')?.shapes[0]?.life;
  if (!life) throw new Error('The park of this town has been there for ever.');
  return life;
}

/** How light the wall is so many metres over the ground, all along it. */
async function lightOn(plan: Plan): Promise<(high: number) => readonly number[]> {
  const picture = await town.pictureOf(plan);
  const at = plan.things.find(({ thing }) => thing === plan.centre?.thing)?.at ?? [0, 0, -1];
  const [, up, toward] = at.map((part) => -part / Math.hypot(...at)) as [number, number, number];
  const [[west, south], [east, north]] = CORNERS;
  const pixels = WINDOW.height / NARROW;
  const [foot, middle] = [CORNERS[0], MIDDLE].map((place) => {
    return heightOf(town.laid.ground, town.laid.flat, place);
  }) as [number, number];
  return (high) => {
    return Array.from({ length: 60 }, (_, step) => {
      const share = (step + 2) / 64;
      const [x, y] = [west + share * (east - west) - MIDDLE[0], south + share * (north - south) - MIDDLE[1]];
      const column = Math.floor(WINDOW.width / 2 + x * pixels);
      const row = Math.floor(WINDOW.height / 2 - (y * toward + (foot - middle + high - HIGH) * up) * pixels);
      const pixel = 4 * (row * WINDOW.width + column);
      return ((picture[pixel] ?? 0) + (picture[pixel + 1] ?? 0) + (picture[pixel + 2] ?? 0)) / 3;
    });
  };
}

test('the lamps of a street light the houses beside it, most at their feet', {
  timeout: PATIENCE,
}, async () => {
  const [before, after] = [-200, 200].map((days) => {
    return town.planAt(MIDDLE, town.midnightOf(comes.start.date.day + days, MIDDLE), NARROW, HIGH);
  }) as [Plan, Plan];
  expect(Math.max(riseOf(before), riseOf(after))).toBeLessThan(-0.1);
  const [dark, lit] = [await lightOn(before), await lightOn(after)];
  /** How much lighter the bare wall is at a height. A lit window is as light as ever, and more than a fifth of it is wall. */
  const lighter = (high: number) => {
    const without = dark(high);
    const more = lit(high).map((light, nth) => light - (without[nth] as number));
    return more.sort((a, b) => b - a)[Math.floor(more.length / 5)] as number;
  };
  // Lower down is the front of a shop, which gives light itself.
  const more = [4.5, 6.5, 9, 11.5].map(lighter);
  expect(more[0]).toBeGreaterThan(50);
  for (const [nth, higher] of more.slice(1).entries()) expect(higher).toBeLessThan(more[nth] as number);
  expect(more.at(-1)).toBeLessThan(0.5 * (more[0] as number));
});

// The first lamps of all stand in the towns. So a street has its whole light once there are a few of all lamps on the globe.
test('a street gives as much light as there are lamps in its year', { timeout: PATIENCE }, async () => {
  const plan = town.planAt(MIDDLE, town.midnightOf(comes.start.date.day + 200, MIDDLE), NARROW, HIGH);
  /** The mean light of the bare wall a little over the street, while such a share of all lamps is lit. */
  const lightWith = async (lit: number | undefined) => {
    const stays = plan.stays.map((one) => ({ ...one, ...(lit !== undefined && { lit }) }));
    const along = (await lightOn({ ...plan, stays }))(4.5);
    return along.reduce((sum, light) => sum + light, 0) / along.length;
  };
  const [none, first, some, all] = [
    await lightWith(0),
    await lightWith(0.03),
    await lightWith(0.06),
    await lightWith(undefined),
  ];
  expect(some).toBe(all);
  expect(all - none).toBeGreaterThan(30);
  expect((first - none) / (all - none)).toBeGreaterThan(0.3);
  expect((first - none) / (all - none)).toBeLessThan(0.7);
});

// The street reaches a little under the house. A house that has only just come out of the ground looks like that ground, and
// lamps light it. What is sunk in full lies under the ground by a tenth of its height.
test('a house that rises by night begins with the light of its ground', { timeout: PATIENCE }, async () => {
  const plan = town.planAt(MIDDLE, town.midnightOf(comes.start.date.day + 200, MIDDLE), NARROW, HIGH);
  const pages = plan.stays.flatMap(({ pages }) => pages);
  // The house stands in the middle of the picture, and its page comes nearest to that. How many more pages there are
  // depends on how full each of them may be.
  const aside = ({ near }: (typeof pages)[number]) => Math.hypot(near.at[0], near.at[1]);
  const [house] = pages.toSorted((a, b) => aside(a) - aside(b));
  expect(house).toBeDefined();
  const withHouse = (sunk: number): Plan => ({
    ...plan,
    stays: plan.stays.map((stays) => {
      return { ...stays, pages: stays.pages.map((page) => (page === house ? { ...page, sunk } : page)) };
    }),
  });
  const [under, begun, risen] = [
    await town.pictureOf(withHouse(0.92)),
    await town.pictureOf(withHouse(0.908)),
    await town.pictureOf(plan),
  ];
  /** The share of all numbers of a picture that differ from those of another by more than so many of 255 steps. */
  const apart = (one: Picture, other: Picture, steps: number) => {
    return one.filter((light, at) => Math.abs(light - (other[at] as number)) > steps).length / one.length;
  };
  expect(apart(under, risen, 30)).toBeGreaterThan(0.1);
  // Were it as dark as a roof without a lamp, a dark patch would lie on the street at once, five times as large as this.
  expect(apart(under, begun, 12)).toBeLessThan(0.01);
});
