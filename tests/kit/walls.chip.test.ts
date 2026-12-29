import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { chances } from '../brain/views.ts';
import { isShadedBy, metInOpening, metOfBlock, type ThingOnWall } from '../oracles/blocks.ts';
import { type Blind, metOfBlind } from '../oracles/cloth.ts';
import { metOnRoof } from '../oracles/rims.ts';
import type { Asked, Stretch } from './walls/page.ts';

/*
 * What a wall is like for somebody who comes close to it. The chip is asked for numbers, and no picture is drawn.
 */

let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/kit/walls/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'walls' in globalThis);
}, 60_000);
afterAll(() => browser?.close());

type Pair = readonly [number, number];
type Three = readonly [number, number, number];

/** What a pixel is like, as `Painted` in kit/looks/walls.wgsl has it. */
interface Painted {
  readonly colour: Three;
  readonly glass: number;
  readonly open: number;
  readonly lamp: number;
}

/** A front of brick in the afternoon, seen from the street before it at 45 degrees and a little from the side. */
const FRONT: Stretch = {
  begins: [0, 6],
  pixel: [0.01, 0.01],
  behind: [0.64, 1.19],
  walls: [0, 18],
  lamp: [-0.21, 0.61, 0.764],
  edge: 9,
  colour: [0.42, 0.17, 0.1],
  floorHigh: 3.4,
  thing: { middle: [0, 0], half: [1, 1], deep: 0.1 },
  bays: 3,
  pen: 0.01,
  inked: 0,
  seed: 5,
  sort: 'punched',
  isClose: true,
};

async function ask(asked: Asked, stretch: Partial<Stretch>, size: Pair): Promise<Painted[]> {
  const text = await shown.page.evaluate(
    ({ asked, stretch, size }) => globalThis.walls.ask(asked, stretch, size),
    { asked, stretch: { ...FRONT, ...stretch }, size },
  );
  expect(shown.faults).toEqual([]);
  const numbers = new Float32Array(Uint8Array.from(Buffer.from(text, 'base64')).buffer);
  return Array.from({ length: size[0] * size[1] }, (_, nth) => {
    const [red, green, blue, glass, , , , open, lamp] = numbers.subarray(12 * nth, 12 * nth + 9);
    return { colour: [red, green, blue], glass, open, lamp } as Painted;
  });
}

const lots = chances(188n);

/** A thing on a wall, and somebody and a lamp before it. */
function chosenThing(): { thing: ThingOnWall; behind: Pair; lamp: Three } {
  const half = [lots.between(0.05, 0.6), lots.between(0.05, 0.6)] as const;
  const lamp = [lots.between(-0.8, 0.8), lots.between(0.1, 0.9), lots.between(0.3, 0.9)] as const;
  const long = Math.hypot(...lamp);
  return {
    thing: {
      middle: [lots.between(-0.2, 0.2), lots.between(-0.2, 0.2)],
      half,
      deep: lots.between(0.05, 0.4),
    },
    behind: [lots.between(-1.2, 1.2), lots.between(0.4, 1.6)],
    lamp: [lamp[0] / long, lamp[1] / long, lamp[2] / long],
  };
}

const SIDE = 96;
const PARTS = 8;

/** The mean of what is found at many spots in each pixel of a square picture round the middle of a wall. */
function inPixels(pixel: number, found: (at: Pair) => readonly number[]): number[][] {
  const begins = (-SIDE / 2) * pixel;
  return Array.from({ length: SIDE * SIDE }, (_, nth) => {
    const [across, up] = [nth % SIDE, Math.floor(nth / SIDE)];
    let sum: number[] = [];
    for (let part = 0; part < PARTS * PARTS; part += 1) {
      const aside = ((part % PARTS) + 0.5) / PARTS - 0.5;
      const above = (Math.floor(part / PARTS) + 0.5) / PARTS - 0.5;
      const one = found([begins + (across + aside) * pixel, begins + (up + above) * pixel]);
      sum = one.map((each, which) => each + (sum[which] ?? 0));
    }
    return sum.map((each) => each / PARTS ** 2);
  });
}

/** Holds each number of each pixel against the slow way. Only where an edge or a corner cuts a pixel may the two differ. */
function expectAlike(
  told: readonly (readonly number[])[],
  slow: readonly (readonly number[])[],
  what: unknown,
) {
  const off = told.flatMap((one, nth) =>
    one.map((each, which) => Math.abs(each - (slow[nth]?.[which] ?? 0))),
  );
  const mean = off.reduce((sum, each) => sum + each, 0) / off.length;
  expect(mean, JSON.stringify(what)).toBeLessThan(0.006);
  expect(off.filter((each) => each > 0.3).length / off.length, JSON.stringify(what)).toBeLessThan(0.002);
}

describe('what stands out of a wall and what lies back in it', () => {
  test('a block hides what a line to the eye says, and throws the shade that a line to the lamp says', async () => {
    for (let round = 0; round < 12; round += 1) {
      const { thing, behind, lamp } = chosenThing();
      const pixel = 0.022;
      const begins = [(-SIDE / 2) * pixel, (-SIDE / 2) * pixel] as const;
      const told = await ask('block', { thing, behind, lamp, begins, pixel: [pixel, pixel] }, [SIDE, SIDE]);
      const way = [lamp[0] / lamp[2], lamp[1] / lamp[2]] as const;
      const onEnd = Math.min(1, Math.max(0, (Math.sign(behind[0]) * lamp[0]) / lamp[2]));
      const slow = inPixels(pixel, (at) => {
        const met = metOfBlock(thing, at, behind);
        if (met === 'wall') return [0, isShadedBy(thing, at, way) ? 0 : 1];
        return [1, { front: 1, level: Math.min(1, way[1]), upright: onEnd }[met]];
      });
      expectAlike(
        told.map(({ colour: [red], lamp }) => [red, lamp]),
        slow,
        { thing, behind, lamp },
      );
    }
  });

  test('an opening shows its back, its floor and one side as a line to the eye says', async () => {
    for (let round = 0; round < 12; round += 1) {
      const { thing, behind } = chosenThing();
      const pixel = 0.018;
      const begins = [(-SIDE / 2) * pixel, (-SIDE / 2) * pixel] as const;
      const told = await ask('opening', { thing, behind, begins, pixel: [pixel, pixel] }, [SIDE, SIDE]);
      const slow = inPixels(pixel, (at) => {
        const met = metInOpening(thing, at, behind);
        return [met === 'back' ? 1 : 0, met === 'level' ? 1 : 0, met === 'upright' ? 1 : 0];
      });
      expectAlike(
        told.map(({ colour }) => colour),
        slow,
        { thing, behind },
      );
    }
  });

  test('a blind of cloth hangs before a shop where a line to the eye meets it', async () => {
    // One shop takes this front, and its panes and its sign take 4.4 m of it.
    const blind: Blind = { top: 0.675 * 4.4, half: 0.455 * 9, out: 1.15, falls: 0.85, flap: 0.24 };
    const pixel = 0.05;
    let have = 0;
    for (let seed = 1; seed <= 16; seed += 1) {
      const behind = [lots.between(-1, 1), lots.between(0.5, 1.5)] as const;
      const begins = [4.5 - (SIDE / 2) * pixel, 1.6 - (SIDE / 2) * pixel] as const;
      const told = await ask('blind', { seed, behind, begins, pixel: [pixel, pixel] }, [SIDE, SIDE]);
      const chance = told[SIDE / 2]?.glass ?? 0;
      if (chance < 0.72) {
        expect(told.every(({ colour: [slope, flap] }) => slope + flap === 0)).toBe(true);
        continue;
      }
      have += 1;
      const slow = inPixels(pixel, ([along, up]) => {
        const met = metOfBlind(blind, [along, up + 1.6], behind);
        return [met === 'slope' ? 1 : 0, met === 'flap' ? 1 : 0];
      });
      expectAlike(
        told.map(({ colour: [slope, flap] }) => [slope, flap]),
        slow,
        { seed, behind },
      );
    }
    expect(have).toBeGreaterThan(1);
  });

  test('a roof inside a low rim shows what a line to the eye says, in the shade that a line to the lamp says', async () => {
    const pixel = 0.04;
    const long = SIDE * pixel;
    for (let round = 0; round < 12; round += 1) {
      const { behind, lamp } = chosenThing();
      const ways: Pair = round % 2 === 0 ? behind : [behind[1], -behind[0]];
      const roof = { size: [long, long], wide: 0.32, deep: lots.between(0.25, 0.7) } as const;
      const stretch = { begins: [pixel / 2, pixel / 2], pixel: [pixel, pixel], behind: ways, lamp } as const;
      const told = await ask('rim', { ...stretch, edge: long, walls: [0, long], rim: roof.deep }, [
        SIDE,
        SIDE,
      ]);
      const slow = inPixels(pixel, ([x, y]) => {
        const met = metOnRoof(roof, [x + (long + pixel) / 2, y + (long + pixel) / 2], ways, lamp);
        return [Number(met.isDeck), met.lamp];
      });
      expectAlike(
        told.map(({ glass, lamp }) => [glass, lamp]),
        slow,
        { roof, ways, lamp },
      );
    }
  });

  test('the shared picture keeps how much of the sky and of the lamp is left, each to 1/255', async () => {
    const told = await ask('told', {}, [256, 256]);
    for (const [nth, { colour }] of told.entries()) {
      expect(colour[0]).toBeCloseTo((nth % 256) / 255, 5);
      expect(colour[1]).toBeCloseTo(Math.floor(nth / 256) / 255, 5);
    }
  });
});

describe('a wall of brick', () => {
  test('lies in rows, half a brick aside from one to the next, and every sixth row shows the short ends', async () => {
    const [across, down] = [512, 512];
    const told = await ask('bricks', { begins: [0, 0], pixel: [0.004, 0.004] }, [across, down]);
    const inRow = new Map<number, Set<number>>();
    for (const { colour } of told) {
      const [brick, row] = colour;
      inRow.set(row, (inRow.get(row) ?? new Set()).add(brick));
    }
    const wide = across * 0.004;
    const long = [...inRow].filter(([, bricks]) => bricks.size > (1.5 * wide) / 0.2127).map(([row]) => row);
    expect(long).toEqual([...inRow.keys()].filter((row) => row % 6 === 5));
    for (const [row, bricks] of inRow) {
      const many = wide / (row % 6 === 5 ? 0.2127 / 2 : 0.2127);
      expect(Math.abs(bricks.size - many)).toBeLessThanOrEqual(2);
    }
    // A joint of a centimetre goes round each brick.
    const shares = told.map(({ colour }) => colour[2]);
    const covered = shares.reduce((sum, share) => sum + share, 0) / shares.length;
    expect(covered).toBeCloseTo((0.2027 / 0.2127) * (0.0577 / 0.0677), 1);
  });

  test('has the same brick at a spot, however close somebody stands', async () => {
    const brickAt = async (pixel: number) => {
      const begins = [1.2345 + pixel / 2, 7.654 + pixel / 2] as const;
      const [one] = await ask('bricks', { begins, pixel: [pixel, pixel] }, [8, 8]);
      return one?.colour.slice(0, 2);
    };
    const near = await brickAt(0.000_04);
    for (const pixel of [0.0001, 0.0004, 0.001]) expect(await brickAt(pixel)).toEqual(near);
  });

  test('keeps the colour that the wall has from afar, as its bricks come in', async () => {
    for (const colour of [FRONT.colour, [0.5, 0.36, 0.22], [0.2, 0.09, 0.06]] as const) {
      const afar = mean(
        await ask('wall', { colour, sort: 'plain', begins: [1, 5], pixel: [0.12, 0.12] }, [24, 16]),
      );
      const close = mean(
        await ask('wall', { colour, sort: 'plain', begins: [1, 5], pixel: [0.006, 0.006] }, [480, 320]),
      );
      for (const part of [0, 1, 2] as const) {
        expect(close[part] / afar[part], `part ${part} of ${colour}`).toBeGreaterThan(0.94);
        expect(close[part] / afar[part], `part ${part} of ${colour}`).toBeLessThan(1.06);
      }
    }
  });

  test('does not begin again after a few steps of its pattern', async () => {
    const pixel = 0.0005;
    // One patch lies as far from the other as the pattern is long that the pores are read from.
    const patch = async (aside: number) => {
      const begins = [2.03 + aside, 8.013] as const;
      return ask('wall', { sort: 'plain', begins, pixel: [pixel, pixel] }, [64, 48]);
    };
    const [one, other] = [await patch(0), await patch(6 * 0.011)];
    const [first, second] = [one, other].map((all) => all.map(({ colour }) => colour[0]));
    expect(likeness(first as number[], second as number[])).toBeLessThan(0.6);
  });
});

describe('on the way to a wall', () => {
  const places: { what: string; asked?: Asked; sort: string; seed: number; middle: Pair; rim?: number }[] = [
    { what: 'a window with stone round it', sort: 'punched', seed: 5, middle: [1.5, 9.4] },
    { what: 'a window without', sort: 'punched', seed: 11, middle: [1.5, 9.4] },
    { what: 'the boards of a small house', sort: 'house', seed: 3, middle: [1.5, 9.4] },
    { what: 'the upright boards of a wooden front', sort: 'boarded', seed: 3, middle: [1.5, 1.2] },
    { what: 'the shutters beside a window', sort: 'windowed', seed: 5, middle: [2.35, 8.9] },
    { what: 'the rail of a balcony', sort: 'slab', seed: 3, middle: [1.5, 9.6] },
    { what: 'the rolls of clay tiles', asked: 'roof', sort: 'tiles', seed: 7, middle: [8.6, 14] },
    { what: 'pillars', sort: 'piers', seed: 8, middle: [1.5, 9.4] },
    { what: 'iron stairs', sort: 'punched', seed: 5, middle: [4.5, 9.4] },
    { what: 'the panes of a shop', sort: 'punched', seed: 5, middle: [3.5, 1.7] },
    { what: 'the door of a shop and its sign', sort: 'glass', seed: 5, middle: [7.8, 2.9] },
    { what: 'what stands on a level roof', asked: 'roof', sort: 'gravel', seed: 7, middle: [8.6, 14] },
    { what: 'the rim round a roof', asked: 'roof', sort: 'gravel', seed: 7, middle: [8.5, 17.4], rim: 0.6 },
  ];

  test.each(places)('nothing jumps before $what', async ({ asked = 'wall', middle, ...one }) => {
    // Six steps go to each halving. At every one of them, the same square of the wall has nearly the same colour.
    const many = 48;
    let before: Three | undefined;
    for (let step = 0; step <= 36; step += 1) {
      const pixel = 0.1 * 2 ** (-step / 6);
      const seen = async (pixel: number, shown: number) => {
        // The square is as wide as the closer of two pictures, so both show all of it.
        const count = 8 * Math.ceil((many * shown) / pixel / 8);
        const begins = [middle[0] - (count / 2) * pixel, middle[1] - (count / 2) * pixel] as const;
        const isClose = pixel < 0.07;
        const stretch = { ...one, begins, pixel: [pixel, pixel], isClose, pen: 3 * pixel } as const;
        const all = await ask(asked, stretch, [count, count]);
        const half = (many * shown) / 2;
        return mean(
          all,
          (nth) =>
            inside(nth % count, half, pixel, count) * inside(Math.floor(nth / count), half, pixel, count),
        );
      };
      const now = await seen(pixel, pixel);
      if (before)
        for (const part of [0, 1, 2] as const)
          expect(Math.abs(now[part] - before[part]), `at ${pixel}`).toBeLessThan(0.02);
      before = await seen(pixel, pixel * 2 ** (-1 / 6));
    }
  });

  test.each([
    { what: 'a wall', asked: 'wall', sort: 'punched', begins: [0.4, 5] },
    { what: 'a row of shops', asked: 'wall', sort: 'punched', begins: [0.4, -1] },
    { what: 'a roof', asked: 'roof', sort: 'gravel', begins: [0.4, 5], rim: 0 },
    { what: 'a roof inside a rim', asked: 'roof', sort: 'gravel', begins: [3, 12], rim: 0.6 },
  ] as const)('both ways to draw $what give the same where the one takes over', async (one) => {
    const { what, asked, ...rest } = one;
    const stretch = { pixel: [0.07, 0.07], ...rest } as const;
    const far = await ask(asked, { ...stretch, isClose: false }, [96, 96]);
    const close = await ask(asked, { ...stretch, isClose: true }, [96, 96]);
    for (const [nth, one] of close.entries()) {
      for (const [part, each] of one.colour.entries())
        expect(each).toBeCloseTo(far[nth]?.colour[part] ?? 0, 5);
    }
  });
});

/** How much of a pixel in a row lies in a stretch round the middle of that row. */
function inside(nth: number, half: number, pixel: number, count: number): number {
  const at = Math.abs(nth - count / 2) * pixel;
  return Math.min(1, Math.max(0, (half - at) / pixel + 0.5));
}

/** The mean light that comes back from pixels, where some may count for less. */
function mean(all: readonly Painted[], counts: (nth: number) => number = () => 1): Three {
  const sum = [0, 0, 0];
  let whole = 0;
  for (const [nth, { colour }] of all.entries()) {
    const much = counts(nth);
    whole += much;
    for (const part of [0, 1, 2] as const) sum[part] = (sum[part] ?? 0) + much * colour[part];
  }
  return sum.map((each) => each / whole) as unknown as Three;
}

/** How alike two rows of numbers are: 1 where they rise and fall together, and 0 where they have nothing to do with each other. */
function likeness(one: readonly number[], other: readonly number[]): number {
  const [first, second] = [one, other].map((all) => {
    const middle = all.reduce((sum, each) => sum + each, 0) / all.length;
    return all.map((each) => each - middle);
  }) as [number[], number[]];
  const both = first.reduce((sum, each, nth) => sum + each * (second[nth] ?? 0), 0);
  return both / Math.hypot(...first) / Math.hypot(...second);
}

/** The fronts of so many houses, each 9 metres long with three bays, and tall enough for iron stairs. */
const HOUSES = Array.from({ length: 12 }, (_, seed) => seed + 1);
const [LONG, TALL, EACH] = [9, 14, 0.1] as const;

/** What a front is like at a spot so many metres along it and up, against the wall itself. */
type FrontAt = (along: number, up: number) => { readonly glass: number; readonly bright: number };

async function frontOf(sort: string, seed: number, isClose: boolean): Promise<FrontAt> {
  const size = [Math.round(LONG / EACH), Math.round(TALL / EACH)] as const;
  const stretch = {
    begins: [0, 0],
    pixel: [EACH, EACH],
    walls: [0, TALL],
    edge: LONG,
    sort,
    seed,
    isClose,
  } as const;
  const pixels = await ask('wall', stretch, size);
  return (along, up) => {
    const { colour, glass } = pixels[Math.round(up / EACH) * size[0] + Math.round(along / EACH)] as Painted;
    return { glass, bright: sum(colour) / sum(FRONT.colour) };
  };
}

function sum(numbers: readonly number[]): number {
  return numbers.reduce((all, one) => all + one, 0);
}

/** The spots between so many metres, a pixel apart. */
function spots(from: number, to: number): number[] {
  return Array.from({ length: Math.round((to - from) / EACH) }, (_, nth) => from + nth * EACH);
}

/** Past the last window of a bay and before the first one of the next. */
const BETWEEN = [2.8, 3.2, 5.8, 6.2] as const;

test('the rolls of clay tiles shade opposite sides as the light crosses them', async () => {
  const from = (side: number) =>
    ask(
      'roof',
      {
        begins: [0, 0.12],
        pixel: [0.0025, 0.0025],
        sort: 'tiles',
        lamp: [side * 0.8, 0, 0.6],
      },
      [120, 1],
    );
  const west = await from(-1);
  const east = await from(1);
  expect(west[30]?.lamp).toBeLessThan(east[30]?.lamp as number);
  expect(west[90]?.lamp).toBeGreaterThan(east[90]?.lamp as number);
  expect(sum(west.map(({ lamp }) => lamp))).toBeCloseTo(sum(east.map(({ lamp }) => lamp)));
});

describe.for([true, false])('what each sort of wall has on it, where close is %s', (isClose) => {
  /** How many of the fronts have something between two windows that is no wall: at their foot, and further up. */
  const shownBy = async (sort: string) => {
    const fronts = await Promise.all(HOUSES.map((seed) => frontOf(sort, seed, isClose)));
    const many = (from: number, to: number) => {
      const isOther = (at: FrontAt) => (up: number) => {
        return BETWEEN.map((along) => at(along, up)).some(({ glass, bright }) => {
          return glass > 0.1 || bright < 0.5 || bright > 1.6;
        });
      };
      return fronts.filter((at) => spots(from, to).some(isOther(at))).length;
    };
    // A shop is 4.4 metres high.
    return { shops: many(0.6, 3.9), irons: many(5.5, 11.5) };
  };

  test('one sort alone has iron stairs, and a house of another age has no shop with panes', async () => {
    const punched = await shownBy('punched');
    expect(punched.shops).toBe(HOUSES.length);
    expect(punched.irons).toBeGreaterThan(1);
    expect(await shownBy('parade')).toEqual({ shops: HOUSES.length, irons: 0 });
    expect(await shownBy('windowed')).toEqual({ shops: 0, irons: 0 });
  });

  test('a house of another age has one door, and beams stand between the bays of a house of timber', async () => {
    for (const seed of HOUSES) {
      const [windowed, timber] = [
        await frontOf('windowed', seed, isClose),
        await frontOf('timber', seed, isClose),
      ];
      const doors = [1.5, 4.5, 7.5].filter((along) => windowed(along, 0.6).bright < 0.6);
      expect(doors, `house ${seed}`).toHaveLength(1);
      for (const up of [4.2, 7.7, 11.2]) {
        expect(timber(3, up).bright, `house ${seed}`).toBeLessThan(0.55);
        expect(windowed(3, up).bright, `house ${seed}`).toBeGreaterThan(0.6);
      }
    }
  });
});
