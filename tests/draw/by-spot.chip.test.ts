import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { readGivenDate } from '../../contract/time/given.ts';
import type { World } from '../../contract/world.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import {
  drawSheets,
  FACES_WHOLE,
  type MadeUpGround,
  type OnSheet,
  ownFolder,
  pictureRecipe,
} from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { lampAt } from './by-hand.ts';
import { type DrawnWorld, openDrawing, planner } from './drawn.ts';
import { startBrowser } from './kept.ts';

/*
 * A picture from above that comes to its usual look spot by spot, on the software chip. A globe is all green today. The
 * face that looks at the eye was brown before 1400. The green came over it from the left to the right until 1600. A band
 * across it was always green, and a lake under that band went with the brown round it. Snow lies on a second band all year.
 */

const PATIENCE = 120_000;
const WINDOW = { width: 300, height: 300 };
/** The small world with a globe of bare rock, so that no air or cloud changes with the date as well. */
const SMALL = readFileSync(new URL('../cook/small/world.yaml', import.meta.url), 'utf8').replace(
  'look: sea, material: water',
  'look: bare rock, material: rock',
);
const MAP = { of: 'block:small/globe', source: 'block:small/made-up', detail: 1e4 };
const SUN = lampAt('sun', [300, 200, 900], 5);
const RADIUS = 1e6;
/** The time in which the spots change, in years. */
const [START, END] = [1400, 1600];
/** The band and the middle of the lake, by how far up they lie, in radii. The lake reaches so far. */
const [BAND, LAKE, REACH] = [0.4, -0.3, 0.15];
/** The middle of the band with snow, in the same way. */
const SNOWY = 0.2;
/** A picture of the whole face, and one so close that finer tiles show today's ground. */
const [FAR, CLOSE] = [2.4e6, 1.2e6];

const today: MadeUpGround = ([, , up]) => ({
  colour: [40, 110, 30],
  shore: 1,
  river: 1,
  road: 1,
  lean: [0, 0],
  dated: [Math.abs(up - SNOWY) < 0.06 ? 255 : 0, 128, 128, 0],
});
/** What share of the time is gone when the green comes to a place, by how far to the right that lies, in radii. */
const changedAt = (right: number) => Math.min(0.97, 0.5 + right);
const before: MadeUpGround = ([, right, up]) => {
  const shore = Math.hypot(right, up - LAKE) - REACH;
  const isAlways = Math.abs(up - BAND) < 0.1;
  return {
    colour: [200, 150, 80],
    shore,
    river: 0,
    road: 0,
    lean: [0, 0],
    before: { ownShore: shore < 0.1 ? 1 : 0, changed: isAlways ? undefined : changedAt(right) },
  };
};

let browser: PinnedBrowser;
let world: World;
let changing: DrawnWorld;
/** The same globe without what it looked like before. */
let still: World;
beforeAll(async () => {
  const folder = ownFolder();
  const now = drawSheets(folder, today, [
    ...FACES_WHOLE,
    { face: 0, level: 1, x: 0, y: 0, across: 2, up: 2 },
  ]);
  const [old] = drawSheets(`${folder}/old`, before, [FACES_WHOLE[0] as OnSheet]);
  const then = { ...(old as (typeof now)[0]), colour: `old/${old?.colour}`, ground: `old/${old?.ground}` };
  const worldOf = (...recipe: Parameters<typeof pictureRecipe>) => {
    return worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, pictureRecipe(...recipe)]);
  };
  const time = { sheets: { [now.length]: { before: { start: START, end: END } } } };
  world = worldOf(folder, MAP, [...now, then], time);
  still = worldOf(folder, MAP, now);
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  changing = await openDrawing(browser, await cooked(world), WINDOW);
}, PATIENCE);
afterAll(() => browser?.close());

/** The date that a recipe means by a year, and so many days after it. */
function dateIn(year: number, days = 0): ExactDate {
  const { value: calendar } = calendarOf(world.release.calendar);
  const { value: given } = readGivenDate(year, calendar as Calendar);
  if (!given) throw new Error(`There is no year ${year}.`);
  return { ...given.date, day: given.date.day + days };
}

function viewOn(date: ExactDate, width = FAR) {
  return { date, width, angles: { stars: [0, 0], ground: [0, 0], height: 0 } } as const;
}

async function drawnOn(date: ExactDate, width = FAR): Promise<Buffer> {
  await changing.draw({ ...changing.planOf(viewOn(date, width)), lamps: [SUN] });
  const { data } = PNG.sync.read(await changing.page.screenshot());
  expect(changing.faults).toEqual([]);
  return data;
}

type Ground = 'brown' | 'green' | 'white' | 'neither';

/** Reads the ground at a place of the face, by how far it lies to the right and up from the middle, in radii. */
function groundIn(picture: Buffer, width: number): (right: number, up: number) => Ground {
  const pixels = (WINDOW.height / width) * RADIUS;
  return (right, up) => {
    const [column, row] = [
      Math.round(WINDOW.width / 2 + right * pixels),
      Math.round(WINDOW.height / 2 - up * pixels),
    ];
    const at = 4 * (row * WINDOW.width + column);
    const [red = 0, green = 0, blue = 0] = picture.subarray(at, at + 3);
    if (Math.min(red, green, blue) > 0.8 * Math.max(red, green, blue) && green > 190) return 'white';
    if (red > 1.3 * blue && red > green) return 'brown';
    return green > 1.5 * red ? 'green' : 'neither';
  };
}

/** The most that any pixel of two pictures differs in any colour, in steps of 255. */
function furthestApart(one: Buffer, other: Buffer): number {
  return one.reduce((most, value, at) => Math.max(most, Math.abs(value - (other[at] ?? 0))), 0);
}

describe('a globe that comes to its usual look spot by spot', { timeout: PATIENCE }, () => {
  test('shows each spot as it was until its own date, from afar and from close by', async () => {
    for (const year of [1300, 1450, 1500, 1550]) {
      const gone = Math.max(0, (year - START) / (END - START));
      for (const width of [FAR, CLOSE]) {
        const groundAt = groundIn(await drawnOn(dateIn(year), width), width);
        for (const right of [-0.35, -0.25, -0.15, 0.15, 0.25, 0.35]) {
          const left = changedAt(right) - gone;
          // A spot takes a while to go over.
          if (Math.abs(left) < 0.04) continue;
          expect(groundAt(right, 0), `${year}, ${right}`).toBe(left > 0 ? 'brown' : 'green');
          expect(groundAt(right, BAND), `${year}, ${right}, in the band`).toBe('green');
        }
        // Where there was water, the picture lets the rock under it show.
        const inLake = groundAt(0, LAKE);
        if (gone !== 0.5) expect(inLake, `${year}, in the lake`).toBe(gone < 0.5 ? 'neither' : 'green');
      }
    }
  });

  test('lies under the snow of its date, whether a spot has gone over or not', async () => {
    for (const width of [FAR, CLOSE]) {
      const groundAt = groundIn(await drawnOn(dateIn(1500), width), width);
      for (const right of [-0.25, 0.25]) expect(groundAt(right, SNOWY), `${width}, ${right}`).toBe('white');
      expect([groundAt(-0.25, 0), groundAt(0.25, 0)]).toEqual(['green', 'brown']);
    }
  });

  test('has no step where the time begins or ends, and then looks as if it had never been otherwise', async () => {
    const [first, begun] = [await drawnOn(dateIn(START, -9)), await drawnOn(dateIn(START, 9))];
    expect(furthestApart(first, begun)).toBeLessThanOrEqual(2);
    const [last, there] = [await drawnOn(dateIn(END, -9)), await drawnOn(dateIn(END, 9))];
    expect(furthestApart(last, there)).toBeLessThanOrEqual(2);
    // What is planned in the same way is drawn in the same way. Only the roots of the two worlds have other names.
    const planned = [changing.planOf, await planner(await cooked(still), WINDOW)].map((planOf) => {
      return { ...planOf(viewOn(dateIn(END, 9))), restsOn: undefined };
    });
    expect(planned[0]).toEqual(planned[1]);
  });
});
