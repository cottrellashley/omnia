import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { compassAt, type Offset, pairOf, wayTo } from '../../contract/plane.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { type Laid, laidIn } from '../cook/laid.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/*
 * The trees of a town in a picture that looks straight down on them. Two pictures are laid over each other that differ in
 * nothing but the date that the chip asks the trees about, so all that differs in them is trees and their shadows.
 */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 400, height: 300 };
/** So many metres the short side shows. */
const WIDTH = 90;
const PATIENCE = 60_000;

let browser: PinnedBrowser;
let town: DrawnWorld;
let laid: Laid;
beforeAll(async () => {
  const cooking = cooked(seenFromAbove(coarser(tinyWorld('one'), 16)));
  browser = await startBrowser(REPOSITORY);
  const whole = await cooking;
  town = await openDrawing(browser, whole, WINDOW);
  laid = laidIn(whole.block)[0] as Laid;
}, PATIENCE);
afterAll(() => browser?.close());

/** The same world for an eye that still looks straight down from so near, with north up in every picture of its town. */
function seenFromAbove(world: World): World {
  const parts = world.parts.map((part) => {
    if (part.kind === 'body') return { ...part, tilt: { from: WIDTH / 10, to: WIDTH / 20 } };
    return part.kind === 'ground' ? { ...part, heading: 0 } : part;
  });
  return { ...world, parts };
}

/** The plan of a picture that looks straight down on a place of the town. */
function planAt(place: Offset, date: ExactDate): Plan {
  const ground: Pair = pairOf(wayTo(compassAt(laid.middle), place, laid.radius));
  return town.planOf({ angles: { stars: [0, 0], ground }, width: WIDTH, date });
}

/** A day of some year, by the hour that has the lamp highest over the town. */
function noonOf(day: number, place: Offset): ExactDate {
  const dates = Array.from({ length: 24 }, (_, hour) => ({ day, nanoseconds: hour * 3.6e12 }));
  return dates.reduce((best, date) => {
    return shadowOf(planAt(place, date)) < shadowOf(planAt(place, best)) ? date : best;
  });
}

/** How long the shadow of something is that is 1 m high. By night it goes on without an end. */
function shadowOf({ lamps }: Plan): number {
  const [x, y, z] = lamps[0]?.at ?? [0, 0, 0];
  return z > 0 ? Math.hypot(x, y) / z : Number.POSITIVE_INFINITY;
}

type Picture = Uint8Array;

async function pictureOf(plan: Plan): Promise<Picture> {
  await town.draw(plan);
  expect(town.faults).toEqual([]);
  return PNG.sync.read(await town.page.screenshot()).data;
}

/** The pixels that differ from one picture to the other, by where they lie on the ground, in metres from its middle. */
function changed(one: Picture, other: Picture, [east, north]: Offset): Offset[] {
  const { width, height } = WINDOW;
  return Array.from({ length: width * height }, (_, pixel) => pixel).flatMap((pixel): Offset[] => {
    const differs = [0, 1, 2].some((part) => {
      return Math.abs((one[4 * pixel + part] as number) - (other[4 * pixel + part] as number)) > 12;
    });
    if (!differs) return [];
    const [x, y] = [(pixel % width) + 0.5 - width / 2, height / 2 - Math.floor(pixel / width) - 0.5];
    return [[east + (x / height) * WIDTH, north + (y / height) * WIDTH]];
  });
}

/** The colour of a place on the ground in a picture that looks at another. */
function colourAt(picture: Picture, [east, north]: Offset, middle: Offset): readonly number[] {
  const { width, height } = WINDOW;
  const x = Math.floor(width / 2 + ((east - middle[0]) / WIDTH) * height);
  const y = Math.floor(height / 2 - ((north - middle[1]) / WIDTH) * height);
  const at = 4 * (y * width + x);
  return [picture[at] as number, picture[at + 1] as number, picture[at + 2] as number];
}

describe('trees', { timeout: PATIENCE }, () => {
  test('are drawn where they stand, in the years that they stand there, and nothing else changes', async () => {
    const group = laid.ground.crowds
      .flatMap(({ groups }) => groups)
      .find((group) => 'stand' in group && group.life?.end);
    if (!group || !('stand' in group) || !group.life?.end)
      throw new Error('No trees of this world are ever felled.');
    const [first] = group.stand;
    if (!first) throw new Error('This group is empty.');
    const middle: Offset = [first[0], first[1]];
    const felled = group.life.end.date;
    const noon = noonOf(felled.day - 40, middle);
    const plan = planAt(middle, noon);
    const later = planAt(middle, { ...noon, day: felled.day + 40 });
    expect(plan.stays.flatMap(({ pages }) => pages).length).toBeGreaterThan(0);
    // Of the later date only what the chip asks the trees about. Each date counts their places from another one near the
    // middle of the picture, and a software chip puts every corner on a sixteenth of a pixel. So leaves would show anew.
    const askedLater = plan.stays.map((stays, at) => ({
      ...stays,
      pages: stays.pages.map((page, nth) => {
        const { page: name, now, reached } = later.stays[at]?.pages[nth] ?? page;
        expect(name).toBe(page.page);
        return { ...page, now, reached };
      }),
    }));
    const [grown, bare] = [await pictureOf(plan), await pictureOf({ ...plan, stays: askedLater })];

    const places = changed(grown, bare, middle);
    // Seen from right above, a crown covers its circle. The leaves at its rim leave some of it open.
    for (const [east, north, , wide] of group.stand) {
      const inside = places.filter(([x, y]) => Math.hypot(x - east, y - north) < wide / 2);
      const pixels = Math.PI * ((wide / 2 / WIDTH) * WINDOW.height) ** 2;
      expect(inside.length).toBeGreaterThan(0.5 * pixels);
      const [red = 0, green = 0, blue = 0] = colourAt(grown, [east, north], middle);
      expect(green).toBeGreaterThan(red);
      expect(green).toBeGreaterThan(blue);
    }
    // All else that differs is their shadows. With them the lamp has less to look at, so its picture is laid out anew, and a
    // few pixels at the rims of other shadows change with that.
    const long = shadowOf(plan);
    expect(long).toBeLessThan(4);
    const far = places.filter(([x, y]) => {
      return group.stand.every(([east, north, high, wide]) => {
        return Math.hypot(x - east, y - north) > wide / 2 + long * high + 1;
      });
    });
    expect(far.length).toBeLessThan(0.002 * WINDOW.width * WINDOW.height);
  });
});
