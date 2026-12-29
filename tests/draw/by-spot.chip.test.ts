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
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/*
 * A picture from above that comes to its usual look spot by spot, on the software chip. A globe is all green today. The
 * face that looks at the eye was brown before 1400. The green came over it from the left to the right until 1600. A band
 * across it was always green, and a lake under that band went with the brown round it. A pond beside the lake dried long
 * before, so its floor was brown as well. On the other side the sea took a bay, and in the south it came over flat land as
 * the green did. Snow lies on a second band all year.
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
/** The middle of the pond, how far it reaches, and what share of the time was gone when it dried. */
const POND = { right: 0.3, up: LAKE, reach: 0.06, dried: 0.2 };
/** The bay, in the same way. It has been water since then. */
const BAY = { right: -0.33, up: LAKE, reach: 0.08, drowned: 0.3 };
/** The land further down than this drowned from the left to the right, together with the change to green. */
const FLAT = -0.55;
/** A shore counts as far as this from it. */
const NEAR = 0.045;
/** The year in which the sea of this world stands 100 m lower. */
const LOW_SEA = 1450;
/** The middle of the band with snow, in the same way. */
const SNOWY = 0.2;
/** A picture of the whole face, and one so close that finer tiles show today's ground. */
const [FAR, CLOSE] = [2.4e6, 1.2e6];

const today: MadeUpGround = ([, right, up]) => ({
  colour: [40, 110, 30],
  shore: Math.min(Math.hypot(right - BAY.right, up - BAY.up) - BAY.reach, up - FLAT),
  river: 1,
  road: 1,
  lean: [0, 0],
  dated: [Math.abs(up - SNOWY) < 0.06 ? 255 : 0, 128, 128, 0],
});
/**
 * An older look of the finer tiles, all purple. The green comes in over it after this year, and takes ten years for that. It
 * tells nothing of its waters, so its shores go by the ground before.
 */
const older: MadeUpGround = (way) => {
  const { dated: _, ...rest } = today(way);
  return { ...rest, colour: [140, 60, 170] };
};
const OLDER = 1560;
/** What share of the time is gone when the green comes to a place, by how far to the right that lies, in radii. */
const changedAt = (right: number) => Math.min(0.97, 0.5 + right);
const before: MadeUpGround = ([, right, up]) => {
  const fromLake = Math.hypot(right, up - LAKE) - REACH;
  const fromPond = Math.hypot(right - POND.right, up - POND.up) - POND.reach;
  const isByBay = Math.hypot(right - BAY.right, up - BAY.up) < BAY.reach + NEAR;
  const coloursCame = Math.abs(up - BAND) < 0.1 ? undefined : changedAt(right);
  return {
    colour: [200, 150, 80],
    shore: Math.min(fromLake, fromPond),
    river: 0,
    road: 0,
    lean: [0, 0],
    before: {
      shoreCame: isByBay
        ? BAY.drowned
        : fromPond < NEAR
          ? POND.dried
          : fromLake < NEAR || up < FLAT + NEAR
            ? coloursCame
            : undefined,
      // The land that the sea took kept its colours until then.
      coloursCame: isByBay ? BAY.drowned : coloursCame,
    },
  };
};

let browser: PinnedBrowser;
let world: World;
let changing: DrawnWorld;
let still: DrawnWorld;
let withOlder: DrawnWorld;
beforeAll(async () => {
  const folder = ownFolder();
  const finer = { face: 0, level: 1, x: 0, y: 0, across: 2, up: 2 };
  const now = drawSheets(folder, today, [...FACES_WHOLE, finer]);
  const drawnIn = (name: string, ground: MadeUpGround, sheet: OnSheet) => {
    const [drawn] = drawSheets(`${folder}/${name}`, ground, [sheet]) as [(typeof now)[0]];
    const { colour, ground: second, times } = drawn;
    const files = { colour: `${name}/${colour}`, ground: `${name}/${second}` };
    return { ...drawn, ...files, ...(times && { times: `${name}/${times}` }) };
  };
  const then = drawnIn('old', before, FACES_WHOLE[0] as OnSheet);
  const worldOf = (...recipe: Parameters<typeof pictureRecipe>) => {
    return worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, pictureRecipe(...recipe)]);
  };
  const sea = [
    { date: 1430, metres: 0 },
    { date: LOW_SEA, metres: -100 },
    { date: 1470, metres: 0 },
  ];
  const time = { sheets: { [now.length]: { before: { start: START, end: END } } }, sea };
  world = worldOf(folder, MAP, [...now, then], time);
  const inOrder = {
    [now.length]: { before: { start: START, end: END } },
    [now.length + 1]: { life: { end: OLDER } },
    // The usual look of the finer tiles comes in slowly after that.
    [now.length - 1]: { life: { start: OLDER }, takes: '10 years' },
  };
  const ofThree = worldOf(folder, MAP, [...now, then, drawnIn('older', older, finer)], { sheets: inOrder });
  const cooking = [cooked(world), cooked(worldOf(folder, MAP, now)), cooked(ofThree)] as const;
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  changing = await openDrawing(browser, await cooking[0], WINDOW);
  still = await openDrawing(browser, await cooking[1], WINDOW);
  withOlder = await openDrawing(browser, await cooking[2], WINDOW);
}, PATIENCE);
afterAll(() => browser?.close());

/** The date that a recipe means by a year, and so many days after it. */
function dateIn(year: number, days = 0): ExactDate {
  const { value: calendar } = calendarOf(world.release.calendar);
  const { value: given } = readGivenDate(year, calendar as Calendar);
  if (!given) throw new Error(`There is no year ${year}.`);
  return { ...given.date, day: given.date.day + days };
}

async function drawnOn(
  date: ExactDate,
  width = FAR,
  globe = changing,
  ground: readonly [east: number, north: number] = [0, 0],
  how?: Parameters<DrawnWorld['draw']>[1],
): Promise<Buffer> {
  const angles = { stars: [0, 0], ground, height: 0 } as const;
  await globe.draw({ ...globe.planOf({ date, width, angles }), lamps: [SUN] }, how);
  const { data } = PNG.sync.read(await globe.page.screenshot());
  expect(globe.faults).toEqual([]);
  return data;
}

type Ground = 'brown' | 'green' | 'white' | 'purple' | 'neither';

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
    if (red > 1.3 * green && blue > 1.3 * green) return 'purple';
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

  test('lets a shore go long before the colours of the land round it', async () => {
    const looks = { 1300: 'neither', 1420: 'neither', 1470: 'brown', 1530: 'brown', 1590: 'green' };
    for (const [year, look] of Object.entries(looks)) {
      for (const width of [FAR, CLOSE]) {
        const groundAt = groundIn(await drawnOn(dateIn(Number(year)), width), width);
        expect(groundAt(POND.right, POND.up), `${year}, ${width}`).toBe(look);
      }
    }
  });

  test('lets only the shores go so where finer tiles have an older look of their own', async () => {
    // Before the sea takes the bay its floor is as brown as the ground before, because the older look has no colours for it.
    const looks = [
      { year: 1300, land: 'purple', inBay: 'brown', inPond: 'neither', inLake: 'neither' },
      { year: 1490, land: 'purple', inBay: 'neither', inPond: 'purple', inLake: 'neither' },
      { year: 1590, land: 'green', inBay: 'neither', inPond: 'green', inLake: 'green' },
    ];
    for (const { year, land, inBay, inPond, inLake } of looks) {
      const groundAt = groundIn(await drawnOn(dateIn(year), CLOSE, withOlder), CLOSE);
      expect([groundAt(-0.2, 0), groundAt(0.3, 0)], `${year}`).toEqual([land, land]);
      const inWaters = [BAY, POND, { right: 0, up: LAKE }].map(({ right, up }) => groundAt(right, up));
      expect(inWaters, `${year}, in the bay, the pond and the lake`).toEqual([inBay, inPond, inLake]);
    }
  });

  test('draws the line of a shore as boldly while the sea comes over flat land', async () => {
    // So close by that a ground is drawn in ink. In the middle of the picture the sea has just come over half of the land.
    const width = 1e5;
    const south = 0.01;
    const up = FLAT - south;
    const pixels = (WINDOW.height / width) * RADIUS;
    const ground = [0, (Math.asin(up) * 180) / Math.PI] as const;
    const picture = await drawnOn(dateIn(1504), width, changing, ground, { theme: 'ink' });
    const greyAt = (column: number, row: number) => {
      const at = 4 * (Math.round(row) * WINDOW.width + Math.round(column));
      return ((picture[at] ?? 0) + (picture[at + 1] ?? 0) + (picture[at + 2] ?? 0)) / 3;
    };
    /** The darkest that a line gets on its way across this many rows or columns, with the ground on either side of it. */
    const darkest = (
      across: readonly [from: number, to: number],
      grey: (at: number, aside: number) => number,
    ) => {
      const greys = [];
      for (let at = across[0]; at < across[1]; at += 1) {
        for (let aside = -30; aside <= 30; aside += 1) greys.push(grey(at, aside));
      }
      return Math.min(...greys);
    };
    // The one runs from north to south through the middle. The other lies over it from west to east, and has not moved for long.
    const moves = darkest([200, 240], (row, aside) => greyAt(WINDOW.width / 2 + aside, row));
    const shore = WINDOW.height / 2 - south * pixels;
    const stands = darkest([40, 80], (column, aside) => greyAt(column, shore + aside));
    expect(moves, `against ${stands}`).toBeLessThan(stands + 12);
  });

  test('keeps an old lake full while the sea stands low', async () => {
    // The picture of today says nothing of the water there. So nothing says that it was shallow enough to fall dry.
    const at =
      4 * (Math.round(WINDOW.height / 2 - (LAKE * WINDOW.height * RADIUS) / FAR) * WINDOW.width + 150);
    const lakeIn = async (year: number) => [...(await drawnOn(dateIn(year))).subarray(at, at + 3)];
    const [full, low] = [await lakeIn(1425), await lakeIn(LOW_SEA)];
    low.forEach((value, colour) => {
      expect(Math.abs(value - (full[colour] ?? 0)), `${full} and ${low}`).toBeLessThanOrEqual(2);
    });
  });

  test('lies under the snow of its date, whether a spot has gone over or not', async () => {
    for (const width of [FAR, CLOSE]) {
      const groundAt = groundIn(await drawnOn(dateIn(1500), width), width);
      for (const right of [-0.25, 0.25]) expect(groundAt(right, SNOWY), `${width}, ${right}`).toBe('white');
      expect([groundAt(-0.25, 0), groundAt(0.25, 0)]).toEqual(['green', 'brown']);
    }
  });

  test('has no step where the time begins or ends, and then looks as if it had never been otherwise', async () => {
    // The first spots begin to change at once. In two days of 200 years they get so little further that a step would show.
    const [first, begun] = [await drawnOn(dateIn(START, -1)), await drawnOn(dateIn(START, 1))];
    expect(furthestApart(first, begun)).toBeLessThanOrEqual(2);
    const [last, there] = [await drawnOn(dateIn(END, -1)), await drawnOn(dateIn(END, 1))];
    expect(furthestApart(last, there)).toBeLessThanOrEqual(2);
    expect(furthestApart(there, await drawnOn(dateIn(END, 1), FAR, still))).toBeLessThanOrEqual(2);
  });
});
