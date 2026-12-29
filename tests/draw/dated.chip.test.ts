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
import { drawSheets, FACES_WHOLE, type MadeUpGround, ownFolder, pictureRecipe } from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { lampAt } from './by-hand.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/*
 * Pictures from above that change with the date, on the software chip. A globe is all green at first, all brown from 1400
 * to 1600 and green again, and each change takes 50 years. The green itself comes in over an older map from 1250 to 1350.
 */

const PATIENCE = 120_000;
const WINDOW = { width: 200, height: 200 };
/** The small world with a globe of bare rock, so that no air or cloud changes with the date as well. */
const SMALL = readFileSync(new URL('../cook/small/world.yaml', import.meta.url), 'utf8').replace(
  'look: sea, material: water',
  'look: bare rock, material: rock',
);
const MAP = { of: 'block:small/globe', source: 'block:small/made-up', detail: 1e4 };

/** A globe of nothing but land, and all of it of one colour. */
const plain = (colour: readonly [number, number, number]): MadeUpGround => {
  return () => ({ colour, shore: 1, river: 1, road: 1, lean: [0, 0] });
};

const SUN = lampAt('sun', [300, 200, 900], 5);

let browser: PinnedBrowser;
let world: World;
let globe: DrawnWorld;
beforeAll(async () => {
  const folder = ownFolder();
  const green = drawSheets(folder, plain([40, 110, 30]), FACES_WHOLE);
  const brown = drawSheets(`${folder}/old`, plain([190, 110, 60]), FACES_WHOLE).map((sheet) => {
    return { ...sheet, colour: `old/${sheet.colour}`, ground: `old/${sheet.ground}` };
  });
  const inTime = { life: { start: 1400, end: 1600 }, takes: '50 years' };
  const recipe = pictureRecipe(folder, MAP, [...green, ...brown], {
    life: { start: 1250 },
    takes: '100 years',
    sheets: Object.fromEntries(brown.map((_, at) => [green.length + at, inTime])),
  });
  world = worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, recipe]);
  const cooking = cooked(world);
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  globe = await openDrawing(browser, await cooking, WINDOW);
}, PATIENCE);
afterAll(() => browser?.close());

/** The date that a recipe means by a year, and so many days after it. */
function dateIn(year: number, days = 0): ExactDate {
  const { value: calendar } = calendarOf(world.release.calendar);
  const { value: given } = readGivenDate(year, calendar as Calendar);
  if (!given) throw new Error(`There is no year ${year}.`);
  return { ...given.date, day: given.date.day + days };
}

async function drawnOn(date: ExactDate): Promise<Buffer> {
  await globe.draw({ ...globe.planOf({ date, width: 2.4e6 }), lamps: [SUN] });
  const { data } = PNG.sync.read(await globe.page.screenshot());
  expect(globe.faults).toEqual([]);
  return data;
}

/** The light of a small part of the globe beside its middle, for each colour. */
function lightOf(picture: Buffer): readonly number[] {
  const sum = [0, 0, 0];
  for (let row = 70; row < 80; row += 1) {
    for (let column = 115; column < 125; column += 1) {
      for (const part of [0, 1, 2]) {
        const shown = (picture[4 * (row * WINDOW.width + column) + part] ?? 0) / 255;
        sum[part] = (sum[part] ?? 0) + (shown <= 0.04045 ? shown / 12.92 : ((shown + 0.055) / 1.055) ** 2.4);
      }
    }
  }
  return sum.map((light) => light / 100);
}

/** The most that any pixel of two pictures differs in any colour, in steps of 255. */
function furthestApart(one: Buffer, other: Buffer): number {
  return one.reduce((most, value, at) => Math.max(most, Math.abs(value - (other[at] ?? 0))), 0);
}

describe('a globe whose ground changes', { timeout: PATIENCE }, () => {
  test('goes over from the one look into the other, and back, in even steps of light', async () => {
    for (const [before, after] of [
      [1400, 1450],
      [1600, 1650],
    ] as const) {
      const from = lightOf(await drawnOn(dateIn(before, -1)));
      const to = lightOf(await drawnOn(dateIn(after, 1)));
      const red = [from[0], to[0]] as [number, number];
      expect(Math.abs(red[1] - red[0])).toBeGreaterThan(0.1);
      const gone: number[] = [];
      for (const years of [10, 25, 40]) {
        const now = lightOf(await drawnOn(dateIn(before + years)))[0] as number;
        gone.push((now - red[0]) / (red[1] - red[0]));
      }
      // A film shows light a little otherwise than it falls, so a share of the way is not quite that share of the light.
      for (const [at, share] of [0.2, 0.5, 0.8].entries()) expect(gone[at]).toBeCloseTo(share, 0.7);
      expect(gone).toEqual(gone.toSorted((one, other) => one - other));
    }
  });

  test('has no step where a change begins or ends', async () => {
    for (const year of [1400, 1450, 1600, 1650]) {
      const [before, after] = [await drawnOn(dateIn(year, -9)), await drawnOn(dateIn(year, 9))];
      expect(furthestApart(before, after), `${year}`).toBeLessThanOrEqual(2);
    }
  });
});

test('a picture comes in over an older map without a step, and hides it in the end', {
  timeout: PATIENCE,
}, async () => {
  const [before, first] = [await drawnOn(dateIn(1250, -9)), await drawnOn(dateIn(1250, 9))];
  expect(furthestApart(before, first)).toBeLessThanOrEqual(2);
  const half = await drawnOn(dateIn(1300));
  const [last, there] = [await drawnOn(dateIn(1350, -9)), await drawnOn(dateIn(1350, 9))];
  expect(furthestApart(last, there)).toBeLessThanOrEqual(2);
  // It comes in evenly for an eye, which tells tones apart nearly as the roots of their light lie.
  const [old, now, own] = [before, half, there].map((picture) => Math.sqrt(lightOf(picture)[2] ?? 0)) as [
    number,
    number,
    number,
  ];
  expect(Math.abs(own - old)).toBeGreaterThan(0.05);
  expect((now - old) / (own - old)).toBeCloseTo(0.5, 0.7);
  // Nothing of the older map shows through: long after it, the globe is as it is without it.
  expect(furthestApart(there, await drawnOn(dateIn(1390)))).toBeLessThanOrEqual(1);
});
