import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import type { Offset } from '../../contract/plane.ts';
import { FACES, type Face } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Sight } from '../../engine/plan/eye.ts';
import type { Spot, StaysSeen } from '../../engine/plan/plan.ts';
import { CROWDS, numberOfCrowd, sortOfCrowd } from '../../kit/looks/crowds.ts';
import { LAID } from '../../kit/shaders/pieces.ts';
import {
  BYTES_A_ROW,
  type CrowdsForChip,
  crowdsForChip,
  numberOfFile,
} from '../../kit/templates/crowd/chip.ts';
import type { Stretch } from '../../kit/templates/crowd/packed.ts';
import type { OpenPage, PinnedBrowser } from '../../tools/browser/browser.ts';
import { type OnPage, pageOf, someStretch } from '../kit/crowd/some.ts';
import { type OnStretch, waysAlong, whoIsOn } from '../oracles/goers.ts';
import { lamplightAt, type Thrower } from '../oracles/lamplight.ts';
import { randomWholes } from '../random.ts';
import { startBrowser } from './kept.ts';
import type { Found } from './who/page.ts';

/*
 * What the chip finds out about whoever stands or goes along a line: who is in the picture, where, and which way it faces.
 * It is held against an oracle that asks everybody on the line in turn.
 */

const PATIENCE = 60_000;
/** A day in nanoseconds. */
const DAY = 86_400_000_000_000;
const RADIUS = 6_400_000;

const random = randomWholes(29n);
let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/draw/who/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'who' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

/** What a picture shows: how many metres across its short side, and how long something lasts to be watched, in seconds. */
interface Look {
  readonly width: number;
  readonly shortest?: number;
}

interface Held {
  readonly all: readonly OnPage[];
  readonly made: CrowdsForChip;
  /** Has the chip find who of this page is in a picture that looks straight down on its place. */
  find(nanoseconds: number, look: Look): Promise<readonly Found[]>;
  /** Has it lay their light on the ground of that picture. It is told for each pixel, from 0 to 255. */
  light(nanoseconds: number, look: Look): Promise<{ readonly across: number; readonly light: Uint8Array }>;
}

async function hold(all: readonly OnPage[]): Promise<Held> {
  const { table, shapes } = pageOf(all);
  const made = crowdsForChip({ table, shapes }, () => 0);
  const inBase64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
  await shown.page.evaluate((page) => globalThis.who.hold(page), {
    table: inBase64(table),
    rows: inBase64(made.rows),
  });
  const askedFor = (nanoseconds: number, look: Look) => ({
    stays: seenAt(look, all.length),
    date: { day: 9760, nanoseconds } satisfies ExactDate,
    sight: SIGHT,
    blocks: made.blocks.map(({ look, first, many }) => ({ sort: look, first, many })),
  });
  return {
    all,
    made,
    async find(nanoseconds, look) {
      const found = await shown.page.evaluate(
        (asked) => globalThis.who.find(asked),
        askedFor(nanoseconds, look),
      );
      expect(shown.faults).toEqual([]);
      return found;
    },
    async light(nanoseconds, look) {
      const { across, light } = await shown.page.evaluate(
        (asked) => globalThis.who.light(asked),
        askedFor(nanoseconds, look),
      );
      expect(shown.faults).toEqual([]);
      return { across, light: new Uint8Array(Buffer.from(light, 'base64')) };
    },
  };
}

const SIGHT: Sight = { reach: [1280 / 1440, 0.5], pixels: [1280, 720], perspective: 0, drawn: 1, inked: 1 };

/** The stays of a page whose tile has a corner in the middle of a side of the ball. The eye looks straight down on it. */
function seenAt({ width, shortest = 0 }: Look, many: number): StaysSeen {
  const { right, up, middle } = FACES[0] as Face;
  const axis = (at: 0 | 1 | 2): Spot => [right[at], up[at], middle[at]];
  return {
    of: 'block:ball' as Id,
    gone: 1,
    axes: [axis(0), axis(1), axis(2)],
    metre: 1 / width,
    risen: 1,
    shortest,
    pages: [
      {
        page: 'by hand' as PageName,
        many,
        tile: { face: 0, level: 16, x: 2 ** 15, y: 2 ** 15 },
        radius: RADIUS / width,
        comesOut: 1e-9,
        least: 0,
        reached: 0,
        now: 0,
        sunk: 0,
        near: { across: 0, up: 0, at: [0, 0, 0] },
      },
    ],
  };
}

const LINES = ['car', 'lamp', 'ferry', 'person', 'cart', 'liner'].map(
  (name) => numberOfCrowd(name) as number,
);

/** A page of stretches by chance, on ground that is as steep as a street may be. */
function somePage(): readonly OnPage[] {
  return Array.from({ length: random(8, 24) }, () => {
    const { corners, ...stretch } = someStretch(random);
    const some = { ...stretch, corners: corners.map(({ at, up }) => ({ at, up: Math.round(up) / 16 })) };
    // Of some, a few of every four are not there yet.
    const out = random(0, 3) ? 0 : random(1, 15);
    return { look: LINES[random(0, LINES.length)] as number, ground: 0, some, out };
  });
}

/** Moments of a day: its first and its last, and others by chance. */
const moments = () => [0, DAY - 1, ...Array.from({ length: 4 }, () => random(0, DAY / 1000) * 1000)];

interface Somebody extends OnStretch {
  readonly of: OnPage;
  readonly aside: number;
}

/** Everybody on a page at a moment, as the oracle has it, by a word that no two of them share. */
function everybodyOn({ all }: Held, nanoseconds: number, past: number): Map<string, Somebody> {
  const everybody = all.flatMap((of, row) => {
    const stretch = of.some as Stretch;
    const { measures } = CROWDS[of.look] as { measures: readonly number[] };
    return stretch.files.flatMap((told, at) => {
      const file = numberOfFile(stretch.chance, at, told.many);
      const how = { size: measures[0] as number, day: nanoseconds / DAY, past };
      return whoIsOn(stretch, { ...told, file, ...(of.out && { out: of.out }) }, how).map((one) => {
        return [`${row} ${file} ${one.chance}`, { ...one, of, aside: told.aside }] as const;
      });
    });
  });
  expect(new Set(everybody.map(([key]) => key)).size).toBe(everybody.length);
  return new Map(everybody);
}

/** The same word for one that the chip has found. Its block says of which stretch it is, and in which file it goes. */
function wordOf({ made }: Held, { block, chance }: Found): string {
  const { buffer, byteOffset } = made.rows;
  const word = (at: number) => new DataView(buffer, byteOffset).getUint32(block * BYTES_A_ROW + at, true);
  return `${word(0) % 512} ${Math.floor(word(8) / 2 ** 16)} ${chance}`;
}

const farFrom = (one: Spot, other: Spot) =>
  Math.hypot(...one.map((part, at) => part - (other[at] as number)));

describe('whoever goes along a line', { timeout: PATIENCE }, () => {
  test('is found where the clock says, and everybody once', async () => {
    let [seen, turning] = [0, 0];
    for (let round = 0; round < 12; round += 1) {
      const held = await hold(somePage());
      for (const nanoseconds of moments()) {
        const width = 4000;
        const found = await held.find(nanoseconds, { width });
        const everybody = everybodyOn(held, nanoseconds, 0.05);
        const keys = found.map((one) => wordOf(held, one));
        expect(new Set(keys).size).toBe(keys.length);
        // Whoever is within a few centimetres of an end may be counted to the one stretch or to the next.
        const missing = [...everybody].filter(([key, { inside, much }]) => {
          return inside > 0.05 && much > 0.01 && !keys.includes(key);
        });
        expect(missing).toEqual([]);
        for (const [at, one] of found.entries()) {
          const told = everybody.get(keys[at] as string);
          if (!told) throw new Error(`Nobody is there at ${nanoseconds}: ${JSON.stringify(one)}.`);
          expect(one.sort).toBe(told.of.look);
          expect(one.ball).toBe(1);
          expect(Math.abs(one.behind - told.behind)).toBeLessThan(0.03);
          const [right, ahead, up] = told.at;
          const falls = (right * right + ahead * ahead) / (2 * RADIUS);
          const foot: Spot = [right / width, ahead / width, (up - falls) / width];
          // The page tells how far along each corner lies in steps of 1/64 m. An axle past a short stretch makes more of it,
          // and so does somebody far beside the line.
          const off = told.isTurning ? 1 + 2 * Math.abs(told.aside) : 0.1 + 0.04 * Math.abs(told.aside);
          expect(farFrom(one.foot, foot) * width).toBeLessThan(off);
          const level: Spot = [right / width, ahead / width, -falls / width];
          expect(farFrom(one.onLevel, level) * width).toBeLessThan(off);
          const { rounds, long } = told.of.some as Stretch;
          expect(one.speed).toBeCloseTo((rounds * long) / 86_400, 2);
          // Its axes are as long as a metre of it, and square to one another.
          const much = Math.hypot(...one.ahead) * width;
          expect(Math.abs(much - told.much)).toBeLessThan(0.01);
          expect(one.much).toBeCloseTo(much, 4);
          const faces = one.ahead.map((part) => (part * width) / much) as unknown as Spot;
          if (!told.isTurning) expect(farFrom(faces, told.faces)).toBeLessThan(0.04);
          expect(one.right[0] * one.ahead[0] + one.right[1] * one.ahead[1]).toBeCloseTo(0, 9);
          expect(one.up[2] * width).toBeGreaterThan(0);
          if (told.isTurning) turning += 1;
          seen += 1;
        }
      }
    }
    expect(seen).toBeGreaterThan(5000);
    expect(turning).toBeLessThan(seen / 2);
  });

  test('stays in its place while others come between', async () => {
    const page = somePage().map((on): OnPage => ({ ...on, ground: 0 }));
    const look = { width: 4000 };
    const inPlace = new Map<string, Found>();
    let before = 0;
    // One of every four, then two, three and all of them, in the order in which the cook has them come.
    for (const out of [0b1110, 0b1010, 0b1000, 0]) {
      const held = await hold(page.map((on) => ({ ...on, out })));
      const found = await held.find(DAY / 3, look);
      for (const one of found) {
        const key = `${one.block} ${one.chance}`;
        const same = inPlace.get(key);
        if (same) expect(farFrom(one.foot, same.foot)).toBe(0);
        inPlace.set(key, one);
      }
      expect(inPlace.size).toBe(found.length);
      expect(found.length).toBeGreaterThan(before);
      before = found.length;
    }
    expect(before).toBeGreaterThan(50);
  });

  test('makes no jump at midnight', async () => {
    const held = await hold(somePage());
    const look = { width: 4000 };
    const before = new Map(
      (await held.find(DAY - 1, look)).map((one) => [`${one.block} ${one.chance}`, one] as const),
    );
    const after = await held.find(0, look);
    expect(after.length).toBeGreaterThan(50);
    for (const one of after) {
      const same = before.get(`${one.block} ${one.chance}`);
      expect(farFrom(one.foot, same?.foot ?? [9, 9, 9]) * look.width).toBeLessThan(0.02);
    }
  });

  test('is left out where it lies beside the picture, and never where it shows', async () => {
    const [width, metre] = [120, 1 / 120];
    for (let round = 0; round < 6; round += 1) {
      const held = await hold(somePage());
      const [moment] = [random(0, DAY / 1000) * 1000];
      const all = await held.find(moment, { width: 4000 });
      const near = await held.find(moment, { width });
      const keyOf = ({ block, chance }: Found) => `${block} ${chance}`;
      const kept = new Set(near.map(keyOf));
      const [aside, up] = SIGHT.reach;
      for (const one of all) {
        const [x, y] = one.foot.map((part) => (part * 4000) / width) as [number, number];
        const { measures } = CROWDS[one.sort] as { measures: readonly number[] };
        const reach = 6 * Math.max(...measures) * metre;
        if (Math.abs(x) < aside && Math.abs(y) < up) expect(kept.has(keyOf(one))).toBe(true);
        if (Math.abs(x) > aside + reach || Math.abs(y) > up + reach) expect(kept.has(keyOf(one))).toBe(false);
      }
    }
  });

  test('leaves the street, one after the other, as time runs faster, and whoever stands stays', async () => {
    const corners = [[-200, -100] as const, [0, 20] as const, [200, 100] as const].map((at) => ({
      at,
      up: 0,
    }));
    const files = [{ aside: 2, many: 100 }];
    const own = waysAlong(corners.map(({ at }) => [...at, 0])).at(-1) as number;
    const line = { long: 2000, begins: 300, own, lead: 0, isRound: true, chance: 7, files, corners };
    const goes = { look: LINES[0] as number, ground: 0, some: { ...line, rounds: 432 } };
    const stands = { look: LINES[1] as number, ground: 0, some: { ...line, rounds: 0 } };
    const held = await hold([goes, stands]);
    // They go 10 metres a second, and are 20 metres apart.
    const manyAt = async (pace: number) => {
      const found = await held.find(DAY / 3, { width: 500, shortest: 0.5 * pace });
      const [going, standing] = [goes, stands].map(
        ({ look }) => found.filter(({ sort }) => sort === look).length,
      );
      return { going, standing };
    };
    const real = await manyAt(1);
    expect(real.going).toBeGreaterThan(5);
    expect(await manyAt(0)).toEqual(real);
    const counts: (typeof real)[] = [];
    for (const pace of [20, 30, 36, 42, 48, 54, 60]) counts.push(await manyAt(pace));
    expect(counts.map(({ standing }) => standing)).toEqual(counts.map(() => real.standing));
    const going = counts.map(({ going = 0 }) => going);
    // Up to 18 of them pass by in a second of watching, and all are there. From 30 on none is.
    expect(going[0]).toBe(real.going);
    expect(going.at(-1)).toBe(0);
    expect(going).toEqual(going.toSorted((one, other) => other - one));
    expect(new Set(going).size).toBeGreaterThan(3);
  });
});

describe('the light that they throw by night', { timeout: PATIENCE }, () => {
  /** The place on the ground that a pixel of the cover shows, in metres from the middle of the picture. */
  function placeOf(at: number, across: number, width: number): Offset {
    const [right, up] = SIGHT.reach;
    const [wide, high] = SIGHT.pixels;
    // The cover reaches further than the picture to every side, by a whole number of pixels.
    const [left, top] = [wide, high].map((many) => Math.ceil(((LAID.reaches - 1) / 2) * many)) as [
      number,
      number,
    ];
    const [x, y] = [(at % across) - left + 0.5, Math.floor(at / across) - top + 0.5];
    return [((2 * x) / wide - 1) * right * width, (1 - (2 * y) / high) * up * width];
  }

  test('lies on the ground where their lamps are, and is that of all of them together', async () => {
    let [lit, driving] = [0, 0];
    for (let round = 0; round < 8; round += 1) {
      const held = await hold(somePage());
      const look = { width: random(80, 400) };
      const { width } = look;
      const moment = random(0, DAY / 1000) * 1000;
      const { across, light } = await held.light(moment, look);
      const throwers = (await held.find(moment, look)).map(({ sort, foot, ahead, speed }): Thrower => {
        const metres = ([east, north]: Spot): Offset => [east * width, north * width];
        return { at: metres(foot), ahead: metres(ahead), speed, light: sortOfCrowd(sort)?.light };
      });
      driving += throwers.filter(({ light, speed }) => light?.beam && speed > 0).length;
      const [aside, up] = SIGHT.reach;
      for (let more = 0; more < 4000; more += 1) {
        const at = random(0, light.length);
        const place = placeOf(at, across, width);
        // Whoever is well outside the picture is not found, so what he would light there stays dark.
        if (Math.abs(place[0]) > aside * width || Math.abs(place[1]) > up * width) continue;
        const told = 255 * lamplightAt(place, throwers);
        // Each light is rounded by itself as it is laid over the others.
        expect(Math.abs((light[at] as number) - told)).toBeLessThan(6);
        if (told > 6) lit += 1;
      }
    }
    expect(lit).toBeGreaterThan(1000);
    expect(driving).toBeGreaterThan(20);
  });
});

test('the ways along a line add up', () => {
  expect(
    waysAlong([
      [0, 0, 0],
      [3, 4, 9],
      [3, 5, 0],
    ]),
  ).toEqual([0, 5, 6]);
});
