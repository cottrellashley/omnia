import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  depthOf,
  floorOf,
  LAKE,
  numberOfDepth,
  numberOfFloor,
  numberOfLamps,
  numberOfLeaves,
  numberOfMud,
  numberOfOldIce,
  numberOfSnow,
  SEASON,
  snowOf,
  UNCHANGING,
} from '../../contract/ground-by-date.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { Asked } from './drawn/page.ts';

/*
 * What the date does to a ground (D-0076). The chip is asked, and its answers are held against a year that is gone through
 * day by day. No picture is drawn.
 */

let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/kit/drawn/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'look' in globalThis);
}, 60_000);
afterAll(() => browser?.close());

type Four = readonly [number, number, number, number];

async function ask(asked: Asked, questions: readonly (readonly number[])[]): Promise<Four[]> {
  const answers = await shown.page.evaluate(
    ({ asked, questions }) => globalThis.look.ask(asked, questions, 'ink'),
    { asked, questions },
  );
  expect(shown.faults).toEqual([]);
  return answers.map(([one = 0, two = 0, three = 0, four = 0]) => [one, two, three, four]);
}

/** So far a lamp goes up and down over a globe that leans as the Earth does. */
const HIGH = Math.sin((23.44 * Math.PI) / 180);
/** How high it stands over the equator, once this share of a year has gone since it stood there on its way to the north. */
const stands = (year: number) => HIGH * Math.sin(2 * Math.PI * year);
/** Every fifth day of a year, as shares of it. */
const YEAR = Array.from({ length: 73 }, (_, at) => at / 73);
const seasonAt = (year: number) => [stands(year), stands(year - 1 / 4)] as const;
const bright = ([red, green, blue]: readonly number[]) =>
  0.3 * (red ?? 0) + 0.55 * (green ?? 0) + 0.15 * (blue ?? 0);
/** The number of a file as a shader reads it. */
const read = (number: number) => number / 255;

describe('snow and ice', () => {
  test('follow the lamp as late as they are told to, and lie on either side of the equator in its own winter', async () => {
    for (const [kind, late] of [
      [0, SEASON.snow],
      [1, SEASON.ice],
    ] as const) {
      const ask_at = (north: number) =>
        ask(
          'stood',
          YEAR.map((year) => [...seasonAt(year), north, kind]),
        );
      const [north, south] = [await ask_at(0.7), await ask_at(-0.4)];
      for (const [at, year] of YEAR.entries()) {
        expect(north[at]?.[0]).toBeCloseTo(stands(year - late), 5);
        expect(south[at]?.[0]).toBeCloseTo(-stands(year - late), 5);
      }
    }
  });

  test('cover a place on as many days as its number was made from', async () => {
    for (const days of [15, 40, 90, 180, 270, 340]) {
      // The lamp stands lower than this on so many days.
      const number = read(numberOfSnow(-HIGH * Math.cos((Math.PI * days) / 365)));
      const over = async (evened: number) => {
        const told = await ask(
          'covered',
          YEAR.map((year) => [number, (1 - evened) * stands(year), evened, 0, 0, 0, HIGH]),
        );
        return told.reduce((sum, [covered]) => sum + covered, 0) / told.length;
      };
      expect(Math.abs(365 * (await over(0)) - days)).toBeLessThan(9);
      // At speed a place is as white as that share of the year.
      expect(Math.abs(365 * (await over(1)) - days)).toBeLessThan(5);
    }
  });

  test('never lie where a place never has any, always where it always has, and longer in an ice age', async () => {
    const covered = async (number: number, ice = 0) => {
      const told = await ask(
        'covered',
        YEAR.map((year) => [read(number), stands(year), 0, ice, 1, 0.1]),
      );
      return told.map(([much]) => much);
    };
    expect(Math.max(...(await covered(0)))).toBe(0);
    expect(Math.min(...(await covered(255)))).toBe(1);
    const sum = (numbers: readonly number[]) => numbers.reduce((sum, number) => sum + number, 0);
    const half = numberOfSnow(-0.1);
    expect(sum(await covered(half, 0.7))).toBeGreaterThan(sum(await covered(half)) + 5);
  });

  test('lie in the winters of an ice age where the number tells of a place that is nearly cold enough', async () => {
    const days = async (stood: number, ice: number) => {
      const told = await ask(
        'covered',
        YEAR.map((year) => [read(numberOfSnow(stood)), stands(year), 0, ice, 0, 0]),
      );
      return (365 * told.reduce((sum, [much]) => sum + much, 0)) / told.length;
    };
    // No lamp ever stands so low, so none of the three has snow now.
    for (const stood of [-0.48, -0.55, -0.7]) expect(await days(stood, 0)).toBe(0);
    const [near, further, far] = [await days(-0.48, 0.7), await days(-0.55, 0.7), await days(-0.7, 0.7)];
    expect(near).toBeGreaterThan(60);
    expect(further).toBeGreaterThan(20);
    expect(further).toBeLessThan(near);
    expect(far).toBe(0);
    // It comes by and by, with the ice.
    expect(await days(-0.48, 0.35)).toBeLessThan(near / 2);
  });

  test('make fields white and leave woods dark, and change nothing of what is white already', async () => {
    const [wood, field, ice] = [
      [0.02, 0.035, 0.015],
      [0.13, 0.15, 0.07],
      [0.86, 0.88, 0.9],
    ] as const;
    const told = await ask(
      'snow_on',
      [wood, field, ice].flatMap((colour) => [0, 1].map((much) => [...colour, much])),
    );
    const [bare, snowy, open, white, before, after] = told.map(bright) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(bare).toBeCloseTo(bright(wood), 5);
    expect(snowy).toBeGreaterThan(3 * bare);
    expect(white).toBeGreaterThan(0.7);
    expect(snowy).toBeLessThan(0.4 * white);
    expect(open).toBeCloseTo(bright(field), 5);
    expect(after).toBeCloseTo(before, 5);
  });
});

describe('leaves', () => {
  const green = [0.06, 0.1, 0.03] as const;

  test('are green in one half of the year, and turn to straw in the other', async () => {
    const over = (loses: number) => {
      return ask(
        'leaves',
        YEAR.map((year) => [...green, read(numberOfLeaves(loses)), ...seasonAt(year)]),
      );
    };
    const greenness = ([red, leaf]: Four) => leaf / red;
    const [north, south, never] = [await over(1), await over(-1), await over(0)];
    const at = (list: readonly Four[], year: number) => list[Math.round(73 * year)] as Four;
    // The lamp stands highest a quarter of a year on, and the leaves come out a month later.
    const [summer, winter] = [1 / 4 + SEASON.leaves, 3 / 4 + SEASON.leaves];
    expect(greenness(at(north, summer))).toBeCloseTo(green[1] / green[0], 2);
    expect(greenness(at(north, winter))).toBeLessThan(0.75);
    expect(greenness(at(south, winter))).toBeCloseTo(green[1] / green[0], 2);
    expect(greenness(at(south, summer))).toBeLessThan(0.75);
    // Straw is a little lighter than the leaf was.
    expect(bright(at(north, winter))).toBeGreaterThan(bright(green));
    for (const colour of never) {
      for (const [which, part] of green.entries()) expect(colour[which]).toBeCloseTo(part, 5);
    }
  });
});

describe('water and lamps', () => {
  /** What is seen of a floor at places of which so much is told, once the sea has fallen by so many metres. */
  const floors = (places: readonly (readonly [share: number, deep: number, fallen?: number])[]) => {
    const asked = places.map(([share, deep, fallen = 0]) => [read(numberOfFloor(share)), read(deep), fallen]);
    return ask('floor_of_water', asked);
  };

  test('a floor is seen by how clear its water is and not by how deep, and the red of it goes first', async () => {
    const shares = [1, 0.8, 0.5, 0.2, 0.05, 0.01, 0];
    const told = await floors(shares.map((share) => [share, numberOfDepth(12)]));
    for (const [at, [red, green, blue, deep]] of told.entries()) {
      expect(Math.abs(deep - 12)).toBeLessThan(0.8);
      expect(Math.abs(green - 0.3 * (shares[at] as number))).toBeLessThan(0.003);
      if (at === 0) continue;
      expect(green).toBeLessThan(told[at - 1]?.[1] as number);
      if (green > 0) expect(red).toBeLessThan(green);
      if (green > 0) expect(blue).toBeGreaterThan(green * 0.8);
    }
    // Mud hides a floor under two metres of water. A place that tells of lamps says nothing of a floor.
    const [mud, bridge] = await floors([
      [0, numberOfDepth(2)],
      [0.5, numberOfLamps(0.2)],
    ]);
    for (const hidden of [mud, bridge]) expect(Math.max(...(hidden as Four).slice(0, 3))).toBeLessThan(1e-6);
  });

  test('a little mud makes water green, and where it is thick the water is brown', async () => {
    const shares = [0, 0.05, 0.3, 1];
    const mud = await ask(
      'mud_in_water',
      shares.map((share) => [read(numberOfMud(share))]),
    );
    const [none, thin, , thick] = mud as [Four, Four, Four, Four];
    expect(none[2]).toBeCloseTo(0.06, 6);
    for (const [at, light] of mud.map(bright).entries()) {
      if (at > 0) expect(light).toBeGreaterThan(bright(mud[at - 1] as Four));
    }
    expect(thin[1] - none[1]).toBeGreaterThan(2 * (thin[0] - none[0]));
    expect(thick[0]).toBeGreaterThan(1.2 * thick[1]);
    expect(thick[1]).toBeGreaterThan(1.6 * thick[2]);
    // Where a floor is seen there is none.
    const [clear] = await ask('mud_in_water', [[read(numberOfFloor(0.4))]]);
    expect(clear).toEqual(none);
  });

  test('as the sea falls its water gets shallower and more of its floor is seen, but a lake stays as it is', async () => {
    const falls = [0, 20, 40, 60, 79, 100];
    const told = await floors(falls.map((fallen) => [0.001, numberOfDepth(80), fallen]));
    for (const [at, [, green, , deep]] of told.entries()) {
      expect(Math.abs(deep - Math.max(0, 80 - (falls[at] as number)))).toBeLessThan(0.8);
      if (at > 0) expect(green).toBeGreaterThan(told[at - 1]?.[1] as number);
    }
    // Under no water at all the floor is as bright as sand, and at its usual height next to nothing is seen of it.
    expect(told.at(-1)?.[1]).toBeCloseTo(0.3, 3);
    expect(told[0]?.[1]).toBeLessThan(0.001);
    const own = await floors([
      [0.2, LAKE, 0],
      [0.2, LAKE, 120],
      [0.2, numberOfDepth(3000), 0],
      [0.2, numberOfDepth(3000), 120],
    ]);
    for (const [at, answer] of own.entries()) expect(answer, `${at}`).toEqual(own[0]);
    expect(own[0]?.[3]).toBe(160);
  });

  test('lamps shine by night alone, the brighter the more light there is, and all go out where none is lit', async () => {
    const [NIGHT, DAY] = [-0.5, 0.2];
    /** How many times as bright as they are lamps look, for the whole of a globe in view and in a street. */
    const [AFAR, CLOSE] = [10, 1];
    /** How many of them are lit by day as well. */
    const NONE = 0;
    const shine = async (questions: readonly (readonly number[])[]) =>
      (await ask('town_lamps', questions)).map(bright);
    const lights = [0, 0.006, 0.02, 0.1, 0.5, 1].map((light) => read(numberOfLamps(light)));
    const night = await shine(lights.map((number) => [number, NIGHT, 1, NONE, AFAR]));
    expect(night[0]).toBe(0);
    for (const [at, light] of night.slice(1).entries()) expect(light).toBeGreaterThan(night[at] as number);
    expect(Math.max(...(await shine(lights.map((number) => [number, DAY, 1, NONE, AFAR]))))).toBe(0);
    expect(Math.max(...(await shine(lights.map((number) => [number, NIGHT, 0, NONE, AFAR]))))).toBe(0);
    // In a theme that has them lit by day as well they shine as they do by night.
    const byDay = await shine(lights.map((number) => [number, DAY, 1, 1, AFAR]));
    for (const [at, light] of byDay.entries()) expect(light).toBeCloseTo(night[at] as number, 5);
    // Dark land comes back a little uneven once it was folded, and still has no lamps.
    expect(await shine([129, 130, 132].map((number) => [read(number), NIGHT, 1, NONE, AFAR]))).toEqual([
      0, 0, 0,
    ]);
    // Close to a town each spot of light is fainter, so that streets stay apart from what lies between them.
    const close = await shine(lights.map((number) => [number, NIGHT, 1, NONE, CLOSE]));
    for (const at of [3, 4, 5]) expect(close[at]).toBeLessThan(0.5 * (night[at] as number));
    // While few are lit, they are those of the largest towns.
    const few = await shine(lights.map((number) => [number, NIGHT, 0.2, NONE, AFAR]));
    expect(few.slice(0, 4)).toEqual([0, 0, 0, 0]);
    expect(few[5]).toBeGreaterThan(0.5 * (night[5] as number));
    // Water has none, however deep it is.
    expect(
      Math.max(
        ...(await shine([1, 100, 600].map((metres) => [read(numberOfDepth(metres)), NIGHT, 1, NONE, AFAR]))),
      ),
    ).toBe(0);
  });

  test('lamps look as bright as they are in a street, and brighter the further off the eye is, up to a bound', async () => {
    /** So many kilometres are to be seen, over a ground with the radius of the Earth. */
    const kilometres = [0.02, 0.5, 1, 2, 5, 10, 20, 100, 1000, 4000, 20_000];
    const look = (
      await ask(
        'look_of_lamps',
        kilometres.map((across) => [6371 / across]),
      )
    ).map(([much]) => much);
    for (const at of [0, 1]) expect(look[at]).toBe(1);
    expect(look[2]).toBeCloseTo(1, 2);
    for (const [at, much] of look.slice(1).entries()) {
      const before = look[at] as number;
      expect(much).toBeGreaterThanOrEqual(before);
      // On the way out nothing comes at once: no more than a quarter for each doubling.
      const doublings = Math.log2((kilometres[at + 1] as number) / (kilometres[at] as number));
      expect(much / before).toBeLessThan(1.25 ** doublings);
    }
    expect(look.at(-1)).toBe(10);
  });
});

test('the numbers of a file say what they were made from', () => {
  for (const sine of [-1, -0.39, -0.1, 0, 0.2, 1]) {
    expect(Math.abs(snowOf(numberOfSnow(sine)) - sine)).toBeLessThan(0.005);
  }
  expect([numberOfSnow(-1), numberOfSnow(1), numberOfSnow(7)]).toEqual([0, 255, 255]);
  expect([numberOfLeaves(0), numberOfLeaves(1), numberOfLeaves(-1)]).toEqual([128, 255, 1]);
  expect([numberOfDepth(0), numberOfDepth(160), numberOfDepth(9000)]).toEqual([108, 1, 1]);
  for (const metres of [0, 3, 40, 120, 159]) {
    expect(Math.abs(depthOf(numberOfDepth(metres)) - metres)).toBeLessThan(0.8);
  }
  // A lake tells of no depth, and neither does land with lamps or without any. All of them count as the deepest.
  for (const number of [LAKE, 126, numberOfLamps(0), numberOfLamps(1)]) expect(depthOf(number)).toBe(160);
  expect([numberOfFloor(0), numberOfFloor(1), numberOfMud(0), numberOfMud(1)]).toEqual([128, 255, 128, 1]);
  for (const share of [0, 0.02, 0.3, 1])
    expect(Math.abs(floorOf(numberOfFloor(share)) - share)).toBeLessThan(0.01);
  expect([numberOfLamps(0), numberOfLamps(1)]).toEqual([128, 255]);
  expect([numberOfOldIce(1), numberOfOldIce(0)]).toEqual([0, 255]);
  expect(UNCHANGING).toEqual([numberOfSnow(-1), numberOfLeaves(0), numberOfDepth(1e4), numberOfOldIce(1)]);
  // A village that gives a ten-thousandth of the light of a city is told by a tenth of the numbers.
  expect(numberOfLamps(1e-4) - numberOfLamps(0)).toBe(13);
});
