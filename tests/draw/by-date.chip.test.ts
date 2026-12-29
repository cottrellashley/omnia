import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  LAKE,
  numberOfDepth,
  numberOfFloor,
  numberOfLamps,
  numberOfLeaves,
  numberOfOldIce,
  numberOfSnow,
  SEASON,
} from '../../contract/ground-by-date.ts';
import type { Direction } from '../../contract/tiles.ts';
import { NANOSECONDS_A_SECOND, SECONDS_A_DAY } from '../../contract/time/dates.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { Painted } from '../../engine/shared/theme.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import {
  drawSheets,
  FACES_WHOLE,
  type ListsByDate,
  type MadeUpGround,
  ownFolder,
  pictureRecipe,
} from '../sheets.ts';
import { GLOBE, HOURS, RADIUS, SOURCE, worldOfYear, YEAR, ZERO } from '../worlds/year.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/*
 * A ground that changes with its date (D-0076), drawn out of a cooked world with one lamp. Its globe is land on which snow
 * lies while the lamp stands on the other side of the equator, and only its northern half has lamps of its own. Beside the
 * equator lies a belt to the north that old ice reaches, and one to the south that is a shallow sea without any snow. Its
 * water is full of mud near the equator, and clear further from it. Far to the south a lake goes round the globe. Round its
 * south pole lies water of which nothing is told. It has the numbers of land with lamps, as a light old look has them. Two
 * deep seas never freeze now. In an ice age the one in the north lies under ice all year, and the one in the south in winter.
 * Far to the north a cape reaches into a round bay. Its land is green in summer and like straw in winter.
 */

const PATIENCE = 120_000;
const [ACROSS, DOWN] = [120, 80] as const;
const sineOf = (degrees: number) => Math.sin((degrees * Math.PI) / 180);
const [BELT, CLEAR] = [sineOf(18), sineOf(12)];
const [LAKE_FROM, LAKE_TO, FAR_SOUTH] = [sineOf(-48), sineOf(-56), sineOf(-60)];
/** The middles of the two deep seas, in degrees north, and how far each goes on either side. */
const [NORTH_SEA, SOUTH_SEA, HALF] = [31, -33, 4] as const;
const isIn = (sea: number, north: number) => north > sineOf(sea - HALF) && north < sineOf(sea + HALF);
/** Where the tip of the cape lies, how wide its bay is from there on, and how far its shores turn to each side, in degrees. */
const [CAPE, BAY, TURN] = [52, 4, 25] as const;
/** How far inside the land a place near the cape lies, in radians. */
function inCape(way: Direction): number {
  const [x, east, z] = way;
  const north = z * sineOf(90 - CAPE) - x * sineOf(CAPE);
  const bay = (BAY * Math.PI) / 180;
  const within = -north * sineOf(TURN) - Math.abs(east) * sineOf(90 - TURN);
  return x > 0 ? Math.max(within, Math.hypot(east, north) - bay) : bay;
}
const ground: MadeUpGround = (way) => {
  const [, , north] = way;
  if (north > sineOf(CAPE - 2 * BAY)) {
    const shore = inCape(way);
    const [leaves, deep] = shore > 0 ? [numberOfLeaves(1), LAKE] : [numberOfFloor(0), numberOfDepth(2000)];
    return {
      ...{ colour: [90, 105, 60], shore, river: 1, road: 1, lean: [0, 0] },
      dated: [numberOfSnow(-1), leaves, deep, 0],
    };
  }
  const [isIced, isSea, isLake, isUntold] = [
    north > 0 && north < BELT,
    north < 0 && north > -BELT,
    north < LAKE_FROM && north > LAKE_TO,
    north < FAR_SOUTH,
  ];
  if (isIn(NORTH_SEA, north) || isIn(SOUTH_SEA, north)) {
    const staysFrom = isIn(NORTH_SEA, north) ? numberOfOldIce(0.5) : 0;
    return {
      ...{ colour: [90, 105, 60], shore: -1, river: 1, road: 1, lean: [0, 0] },
      dated: [numberOfSnow(-0.55), numberOfFloor(0), numberOfDepth(2000), staysFrom],
    };
  }
  const deep = isSea ? numberOfDepth(40) : isLake ? LAKE : numberOfLamps(north > 0 || isUntold ? 0.03 : 0);
  return {
    colour: [90, 105, 60],
    shore: isSea || isLake || isUntold ? -1 : 1,
    river: 1,
    road: 1,
    lean: [0, 0],
    dated: [
      numberOfSnow(isSea || isLake ? -1 : 0),
      numberOfFloor(isSea && north < -CLEAR ? 0.6 : 0),
      deep,
      isIced ? numberOfOldIce(0.5) : 0,
    ],
  };
};
/** Between 17,000 and 19,000 BC the most ice lies on this world, and its sea stands 100 m lower. */
const WITH_AN_ICE_AGE: ListsByDate = {
  ice: [
    { date: -21000, share: 0 },
    { date: -19000, share: 1 },
    { date: -17000, share: 1 },
    { date: -15000, share: 0 },
  ],
  sea: [
    { date: -21000, metres: 0 },
    { date: -19000, metres: -100 },
    { date: -17000, metres: -100 },
    { date: -15000, metres: 0 },
  ],
};
/** So many days after the zero of the calendar of the tests that is, in whole rounds of the globe. */
const ICE_AGE = -18_250 * YEAR;

let browser: PinnedBrowser;
let world: DrawnWorld;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const folder = ownFolder();
  const map = { of: GLOBE, source: SOURCE, detail: 1e5 };
  const recipe = pictureRecipe(folder, map, drawSheets(folder, ground, FACES_WHOLE), WITH_AN_ICE_AGE);
  world = await openDrawing(browser, await cooked(worldOfYear([recipe])), { width: ACROSS, height: DOWN });
}, PATIENCE);
afterAll(() => browser?.close());

/** The days on which the most snow lies on either half: so long after its lamp stood lowest there. */
const [NORTH_WHITE, SOUTH_WHITE] = [1 / 4, 3 / 4].map((lowest) => YEAR * (lowest + SEASON.snow)) as [
  number,
  number,
];
/** So far from the globe it looks natural, and so close it is in ink, as shares of its radius. */
const [NATURAL, IN_INK] = [0.5, 0.05];

/** The colour of the ground at a latitude, either where the lamp stands highest or on the other side of the globe. */
async function colourAt(
  days: number,
  latitude: number,
  side: 'day' | 'night',
  far: number,
  theme: Painted = 'ink',
) {
  const whole = Math.floor(days);
  const nanoseconds = Math.round((days - whole) * SECONDS_A_DAY) * NANOSECONDS_A_SECOND;
  const from = (longitude: number): Plan => {
    const angles = { stars: [0, 0], ground: [longitude, latitude] } as const;
    return world.planOf({ date: { day: ZERO + whole, nanoseconds }, angles, width: far * RADIUS });
  };
  const [x = 0, y = 0] = from(0).globes.find(({ of }) => of === GLOBE)?.dated?.lamp ?? [];
  const under = (Math.atan2(y, x) * 180) / Math.PI;
  await world.draw(from(side === 'day' ? under : under > 0 ? under - 180 : under + 180), { theme });
  const { data } = PNG.sync.read(await world.page.screenshot());
  expect(world.faults).toEqual([]);
  const at = 4 * ((DOWN / 2) * ACROSS + ACROSS / 2);
  return [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0] as const;
}

/** The cape on a day, as wide as a share of the radius of the globe. The lamp has come round to it. */
function capeOn(days: number, far: number): Plan {
  const at = (hours: number): Plan => {
    const angles = { stars: [0, 0], ground: [0, CAPE - 0.6] } as const;
    const nanoseconds = Math.round(hours * 3600) * NANOSECONDS_A_SECOND;
    return world.planOf({ date: { day: ZERO + days, nanoseconds }, angles, width: far * RADIUS });
  };
  const [x = 0, y = 0] = at(0).globes.find(({ of }) => of === GLOBE)?.dated?.lamp ?? [];
  // It goes round to the west.
  const toGo = (Math.atan2(y, x) / (2 * Math.PI) + 1) % 1;
  return at(toGo * HOURS);
}

/** The most that the colour of land changes from one pixel of a picture to the next, out of reach of the ink of its shore. */
async function steepestOn(plan: Plan): Promise<number> {
  await world.draw(plan, { theme: 'ink' });
  const { data } = PNG.sync.read(await world.page.screenshot());
  expect(world.faults).toEqual([]);
  const at = (x: number, y: number) => [...data.subarray(4 * (y * ACROSS + x)).subarray(0, 3)];
  /** Water has more blue than red, and ink is dark. */
  const isLand = (x: number, y: number) => {
    const [red = 0, green = 0, blue = 0] = at(x, y);
    return green > 100 && red > blue + 30;
  };
  const near = [-3, -2, -1, 0, 1, 2, 3, 4];
  const steps: number[] = [];
  for (let y = 3; y < DOWN - 4; y += 1) {
    for (let x = 3; x < ACROSS - 4; x += 1) {
      if (!near.every((down) => near.every((aside) => isLand(x + aside, y + down)))) continue;
      for (const next of [at(x + 1, y), at(x, y + 1)]) {
        steps.push(...at(x, y).map((light, part) => Math.abs(light - (next[part] ?? 0))));
      }
    }
  }
  // Of six for each spot, so that a good part of the picture was land.
  expect(steps.length).toBeGreaterThan(6 * 500);
  return Math.max(...steps);
}

describe('a ground that changes with its date', { timeout: PATIENCE }, () => {
  test.each([
    ['as it looks', NATURAL],
    ['in ink', IN_INK],
  ])('is white in the winter of its own half of the globe, %s', async (_, far) => {
    for (const [latitude, white, bare] of [
      [40, NORTH_WHITE, SOUTH_WHITE],
      [-40, SOUTH_WHITE, NORTH_WHITE],
    ] as const) {
      const [winter, summer] = [
        await colourAt(white, latitude, 'day', far),
        await colourAt(bare, latitude, 'day', far),
      ];
      // Snow has as much blue as red. The land has less of it.
      expect(winter[2]).toBeGreaterThan(summer[2] + 40);
      expect(Math.abs(winter[0] - winter[2])).toBeLessThan(30);
      expect(summer[1]).toBeGreaterThan(summer[2] + 15);
    }
  });

  test.each([
    ['as it looks', NATURAL],
    ['in ink', IN_INK],
  ])('lies under old ice in an ice age, with a dry floor where the sea was shallow, %s', async (_, far) => {
    // In the summer of the north, so that no snow lies there.
    const seenAt = (when: number, latitude: number) => colourAt(when + SOUTH_WHITE, latitude, 'day', far);
    const [land, ice] = [await seenAt(0, 8), await seenAt(ICE_AGE, 8)];
    expect(ice[2]).toBeGreaterThan(land[2] + 60);
    expect(Math.abs(ice[0] - ice[2])).toBeLessThan(30);
    const [sea, floor] = [await seenAt(0, -8), await seenAt(ICE_AGE, -8)];
    expect(sea[2]).toBeGreaterThan(sea[0] + 20);
    expect(floor[0]).toBeGreaterThan(floor[2] + 10);
    // A lake keeps its water while the sea is low.
    const [before, after] = [await seenAt(0, -52), await seenAt(ICE_AGE, -52)];
    expect(before[2]).toBeGreaterThan(before[0] + 20);
    for (const [part, colour] of after.entries())
      expect(Math.abs(colour - (before[part] ?? 0))).toBeLessThan(8);
  });

  test.each([
    ['as it looks', NATURAL],
    ['in ink', IN_INK],
  ])(
    'freezes in an ice age where the sea is open now, and stays white where it is told to, %s',
    async (_, far) => {
      const [whitest, barest] = [1 / 4, 3 / 4].map((lowest) => YEAR * (lowest + SEASON.ice)) as [
        number,
        number,
      ];
      const isWhite = ([red, , blue]: readonly [number, number, number]) =>
        red > 110 && Math.abs(red - blue) < 60;
      for (const [latitude, winter, summer, stays] of [
        [NORTH_SEA, whitest, barest, true],
        [SOUTH_SEA, barest, whitest, false],
      ] as const) {
        for (const day of [winter, summer]) {
          expect(isWhite(await colourAt(day, latitude, 'day', far)), `${latitude} today`).toBe(false);
        }
        expect(isWhite(await colourAt(ICE_AGE + winter, latitude, 'day', far)), `${latitude}, winter`).toBe(
          true,
        );
        expect(isWhite(await colourAt(ICE_AGE + summer, latitude, 'day', far)), `${latitude}, summer`).toBe(
          stays,
        );
      }
    },
  );

  test.each([0.05, 0.02])('has no edges of its own on a narrow cape, from %s radii', async (far) => {
    // When the lamp comes back to the north, that land is like straw and the water beside it tells of no leaves.
    const [straw, green] = [
      await steepestOn(capeOn(YEAR / 2, far)),
      await steepestOn(capeOn((3 / 4) * YEAR, far)),
    ];
    // In summer nothing changes it, and only the grain of the paper is left.
    expect(straw).toBeLessThan(2 * green);
  });

  test('shows the floor of a clear sea, and none through mud that is no deeper', async () => {
    const [mud, clear] = [
      await colourAt(SOUTH_WHITE, -8, 'day', NATURAL),
      await colourAt(SOUTH_WHITE, -15, 'day', NATURAL),
    ];
    expect(clear[1]).toBeGreaterThan(mud[1] + 50);
    // Red is the first to go on its way through the water.
    expect(clear[1]).toBeGreaterThan(clear[0] + 40);
  });

  test('has no ice and no lamps on water of which nothing is told', async () => {
    // On the first day the most ice lies on water in the south, and the lamp has come up again.
    const frozen = YEAR * (3 / 4 + SEASON.ice);
    const [sea, night] = [
      await colourAt(frozen, -64, 'day', NATURAL),
      await colourAt(NORTH_WHITE, -64, 'night', NATURAL),
    ];
    // Ice is as bright as snow. Deep water is dark and blue.
    expect(Math.max(...sea)).toBeLessThan(100);
    expect(sea[2]).toBeGreaterThan(1.5 * sea[0]);
    expect(Math.max(...night)).toBeLessThan(30);
  });

  test('shines by night where it has lamps, and is dark where it has none', async () => {
    // The closer the eye is, the less of the glow of a town is left (D-0235).
    for (const [far, brighter] of [
      [NATURAL, 60],
      [IN_INK, 40],
    ] as const) {
      const [lit, dark] = [
        await colourAt(SOUTH_WHITE, 25, 'night', far),
        await colourAt(NORTH_WHITE, -25, 'night', far),
      ];
      expect(lit[0]).toBeGreaterThan(dark[0] + brighter);
      // Their light is warm.
      expect(lit[0]).toBeGreaterThan(lit[2] + 30);
    }
  });

  test('shines by day as well in a theme where it is always night, and in no other', async () => {
    // Each half has its summer, so that no snow lies on it.
    const byDay = async (theme: Painted) => [
      await colourAt(SOUTH_WHITE, 25, 'day', IN_INK, theme),
      await colourAt(NORTH_WHITE, -25, 'day', IN_INK, theme),
    ];
    const [town = [], land = []] = await byDay('nocturne');
    expect(town[0]).toBeGreaterThan((land[0] ?? 0) + 40);
    const [asEver = [], bare = []] = await byDay('ink');
    for (const [part, light] of bare.entries()) expect(Math.abs((asEver[part] ?? 0) - light)).toBeLessThan(3);
  });
});
