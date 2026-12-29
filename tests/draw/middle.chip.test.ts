import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Offset } from '../../contract/plane.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { type Scene, sceneOf } from '../../engine/brain/scene.ts';
import { type MetUnder, underMiddle } from '../../engine/brain/under.ts';
import type { Known } from '../../engine/plan/known.ts';
import { NAMES_OF_PARTS } from '../../kit/looks/parts.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { knownFrom } from '../brain/cooked.ts';
import { randomWholes } from '../random.ts';
import { type Picture, TownFromAbove, WINDOW } from './from-above.ts';
import { startBrowser } from './kept.ts';

/*
 * What lies under the middle of a picture is worked out without the chip, and the chip draws the same. Here the one is held
 * against the other. The town is drawn as it is, and once more without its trees, carts, boats and people. Where the two
 * differ, somebody stands. The brain is asked about pixels all over the picture, each as if it were the middle of one.
 */

const PATIENCE = 90_000;
const random = randomWholes(1803n);
/** A day on which the trees of the town have all their leaves, and one on which they have none. */
const [SUMMER, WINTER] = [9000, 9130];

let browser: PinnedBrowser;
let town: TownFromAbove;
let empty: TownFromAbove;
let known: Known;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  town = await TownFromAbove.open(browser, withParts);
  empty = await TownFromAbove.open(browser, withoutCrowds);
  known = await knownFrom(town.whole);
}, PATIENCE);
afterAll(() => browser?.close());

/** Each part of the town is made of something that has its name. */
function withParts(world: World): World {
  const made = NAMES_OF_PARTS.map((name) => ({ name, material: name }));
  return onGround(world, { parts: made });
}

function withoutCrowds(world: World): World {
  return onGround(world, { crowds: [] });
}

function onGround(world: World, changes: object): World {
  const parts = world.parts.map((part) => (part.kind === 'ground' ? { ...part, ...changes } : part));
  return { ...world, parts };
}

/** What lies under a pixel of a picture, so many widths to the right of its middle and so many up. */
function under(
  { grounds, standing, yearOn, coldOn }: Scene,
  date: ExactDate,
  [right, up]: Offset,
): MetUnder | undefined {
  const [on] = grounds;
  if (!on) throw new Error('This picture has no ground.');
  const [x, y, z] = on.ball.at;
  const ball = { ...on.ball, at: [x - right, y - up, z] as const };
  const asked = () => standing().map((some) => ({ ...some, ball, sight: { ...some.sight, at: ball.at } }));
  const over = { balls: [ball], grounds: [{ ...on, ball }], asked, yearOn, coldOn };
  return underMiddle(known, date, over).met;
}

/** What somebody is made of who stands or goes by the many. A house and a bridge have other parts. */
const OF_CROWDS: readonly string[] = NAMES_OF_PARTS.filter(
  (name) => !['rim', 'unit', 'tank', 'roadway', 'stonework', 'beam'].includes(name),
);

/**
 * Whether a picture differs from another one at a pixel and at all those round it, or at none of them. Where the ink of an
 * outline runs, it does neither.
 */
function differsAt(one: Picture, other: Picture, [column, row]: Offset): boolean | undefined {
  const steps = [-2, -1, 0, 1, 2];
  const around = steps.flatMap((up) => steps.map((aside) => [column + aside, row + up] as const));
  const differ = around.filter(([x, y]) => {
    const at = 4 * (y * WINDOW.width + x);
    return [0, 1, 2].some((part) => Math.abs((one[at + part] as number) - (other[at + part] as number)) > 12);
  });
  return differ.length === 0 ? false : differ.length === around.length ? true : undefined;
}

/** A picture of the town, and what the brain knows of it. */
interface Looked {
  readonly place: Offset;
  readonly date: ExactDate;
  /** How wide it is, and how high its middle lies over the ground, in metres. */
  readonly width: number;
  readonly up: number;
}

function sceneAt({ place, date, width, up }: Looked): Scene {
  const view = { ...town.whole.world.release.firstView, ...town.viewAt(place, date, width, up) };
  const { width: across, height: down } = WINDOW;
  const quality = { across, down, pictures: 60 };
  const scene = sceneOf(known, view, { across, down, quality, beat: 0 });
  if (!scene) throw new Error('Nothing is known of this view.');
  return scene;
}

/**
 * Two ways to a lamp: from where the eye is, and from the side. Whatever stands in the picture stands there in the light of
 * both. Its shadow lies on another piece of the ground in each of them.
 */
const WAYS_TO_LAMP = [
  [0, 0, 1e9],
  [7e8, 0, 7e8],
] as const;

/** The town as it is, and without its crowds, in the light of each of those lamps. */
async function picturesOf({ place, date, width, up }: Looked): Promise<readonly (readonly Picture[])[]> {
  const pairs: Picture[][] = [];
  for (const at of WAYS_TO_LAMP) {
    const pair = [];
    for (const from of [town, empty]) {
      const plan = from.planAt(place, date, width, up);
      const lamps = plan.lamps.slice(0, 1).map((lamp) => ({ ...lamp, at }));
      pair.push(await from.pictureOf({ ...plan, lamps }));
    }
    pairs.push(pair);
  }
  return pairs;
}

/** Whether somebody of the crowds is drawn at a pixel. Where it lies beside an edge or in a shadow, nothing is said. */
function isDrawnAt(pairs: readonly (readonly Picture[])[], pixel: Offset): boolean | undefined {
  const differ = pairs.map(([full, bare]) => differsAt(full as Picture, bare as Picture, pixel));
  if (differ.includes(false)) return false;
  return differ.includes(undefined) ? undefined : true;
}

/** The brain is asked about at least so many pixels of a picture. */
const ENOUGH = 300;

/** Holds what the brain says of pixels all over a picture against the picture, and tells what it has found there. */
async function heldAgainstPicture(looked: Looked): Promise<ReadonlyMap<string, number>> {
  const { width: across, height: down } = WINDOW;
  const pairs = await picturesOf(looked);
  const scene = sceneAt(looked);
  const found = new Map<string, number>();
  const wrong: unknown[] = [];
  let asked = 0;
  // Between bare twigs half of all pixels lie beside an edge, so there it takes more of them.
  for (let round = 0; round < 400 || (asked < ENOUGH && round < 1200); round += 1) {
    const pixel: Offset = [random(2, across - 2), random(2, down - 2)];
    const isThere = isDrawnAt(pairs, pixel);
    if (isThere === undefined) continue;
    const met = under(scene, looked.date, [
      (pixel[0] + 0.5 - across / 2) / down,
      (down / 2 - pixel[1] - 0.5) / down,
    ]);
    const says = met !== undefined && OF_CROWDS.includes(met.material);
    if (met) found.set(met.material, (found.get(met.material) ?? 0) + 1);
    asked += 1;
    if (says !== isThere) wrong.push([pixel, met?.material]);
  }
  expect(asked).toBeGreaterThanOrEqual(ENOUGH);
  // Right at the rim of a crown there are leaves so thin that they are nearly all ink.
  expect(wrong.length, JSON.stringify(wrong)).toBeLessThan(0.02 * asked);
  return found;
}

describe('what lies under the middle of a picture', { timeout: PATIENCE }, () => {
  // The crown stays out of the picture of the stem. A tree gets its leaves by chance, and their shade lies beside them.
  test.each([
    ['the stem of a tree', SUMMER, [148.3, 118.8], 2, 0.5, 'bark', 30],
    ['the leaves of a tree', SUMMER, [72.4, 84.1], 4, 7.5, 'leaf', 200],
    // Here its crown is more than 900 pixels wide, so that its finest twigs are out as well.
    ['the branches of a bare tree', WINTER, [72.4, 84.1], 3.6, 7.5, 'bark', 40],
    // From further away there is nothing but ink between two of its needles.
    ['a fir', WINTER, [216.4, 71.3], 1.6, 13, 'needle', 100],
  ] as const)('is what the chip draws there: %s', async (_, day, place, width, up, part, many) => {
    const date = town.noonOf(day, place);
    const found = await heldAgainstPicture({ place, date, width, up });
    expect(found.get(part)).toBeGreaterThan(many);
  });

  test.each([
    ['a cart', [119.7, -46.5], 6, 0.7, 'paint', 30],
    ['somebody on foot', [6.73, -100], 2.4, 1.1, 'cloth', 15],
  ] as const)('is what the chip draws there: %s', async (_, place, width, up, part, many) => {
    const noon = town.noonOf(SUMMER, place);
    // The brain says when somebody passes there, and so the picture has to show them.
    const passes = Array.from({ length: 120 }, (_, second): Looked => {
      return { place, width, up, date: { ...noon, nanoseconds: noon.nanoseconds + second * 1e9 } };
    }).find((looked) => under(sceneAt(looked), looked.date, [0, 0])?.material === part);
    if (!passes) throw new Error('Nobody passes here for two minutes.');
    const found = await heldAgainstPicture(passes);
    expect(found.get(part)).toBeGreaterThan(many);
  });
});

/** How many of the pixels of two pictures differ. */
function apart(one: Picture, other: Picture): number {
  const pixels = Array.from({ length: WINDOW.width * WINDOW.height }, (_, pixel) => 4 * pixel);
  return pixels.filter((at) => {
    return [0, 1, 2].some((part) => Math.abs((one[at + part] ?? 0) - (other[at + part] ?? 0)) > 12);
  }).length;
}

describe('a picture with its middle high over the ground', { timeout: PATIENCE }, () => {
  test.each(['noonOf', 'midnightOf'] as const)(
    'shows that ground as from its street, at %s',
    async (hour) => {
      const [place, width]: [Offset, number] = [[119.7, -46.5], 20];
      const date = town[hour](9000, place);
      const onStreet = await town.pictureOf(town.planAt(place, date, width));
      for (const up of [7, 60, 300]) {
        // The eye leans back by 45 degrees. So whoever goes up, and as many metres back, looks at the same place.
        const back: Offset = [place[0], place[1] - up];
        const higher = up + town.heightAt(place) - town.heightAt(back);
        const overIt = await town.pictureOf(town.planAt(back, date, width, higher));
        expect(apart(onStreet, overIt), `${up} m up`).toBeLessThan(0.005 * WINDOW.width * WINDOW.height);
      }
    },
  );
});
