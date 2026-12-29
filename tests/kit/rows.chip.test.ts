import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { rowOfSolid } from '../../kit/templates/building/page.ts';
import { STEP } from '../../kit/templates/building/polygon.ts';
import { areaOfPlan, rowsOn } from '../../kit/templates/building/rows.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { chances } from '../brain/views.ts';
import { randomSolids } from './building/forms.ts';
import type { Asked, Block } from './rows/page.ts';

/*
 * The houses that are painted on the solid of a block, while they cannot be told apart by themselves. The chip is asked for
 * numbers, and no picture is drawn.
 */

let browser: PinnedBrowser;
let open: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  open = await browser.open('tests/kit/rows/index.html', { width: 64, height: 64 });
  await open.page.waitForFunction(() => 'rows' in globalThis);
}, 60_000);
afterAll(() => browser?.close());

type Pair = readonly [number, number];

const NUMBERS = 12;

async function ask(asked: Asked, block: Block, size: Pair): Promise<readonly Float32Array[]> {
  const text = await open.page.evaluate(({ asked, block, size }) => globalThis.rows.ask(asked, block, size), {
    asked,
    block,
    size,
  });
  expect(open.faults).toEqual([]);
  return inPlaces(text);
}

/** The twelve numbers of each place. */
function inPlaces(text: string): readonly Float32Array[] {
  const numbers = new Float32Array(Uint8Array.from(Buffer.from(text, 'base64')).buffer);
  return Array.from({ length: numbers.length / NUMBERS }, (_, nth) =>
    numbers.subarray(NUMBERS * nth, NUMBERS * nth + NUMBERS),
  );
}

const lots = chances(247n);

/** A block that lies any way round, on an afternoon, seen from the south at 45 degrees. A pixel is so large, in metres. */
function someBlock(pixel: number): Block {
  const turn = lots.between(0, 2 * Math.PI);
  const turned = ([x, y]: Pair): Pair => [
    x * Math.cos(turn) + y * Math.sin(turn),
    y * Math.cos(turn) - x * Math.sin(turn),
  ];
  const [from, high] = [lots.between(0, 2 * Math.PI), lots.between(0.45, 0.95)];
  const flat = Math.sqrt(1 - high * high);
  const slopes = lots.whole(0, 2) / 2;
  return {
    begins: [lots.between(-90, 0), lots.between(-60, 0)],
    behind: turned([0, -1]),
    right: turned([pixel, 0]),
    below: turned([0, -pixel * Math.SQRT2]),
    lamp: [flat * Math.cos(from), flat * Math.sin(from), high],
    high: lots.between(9, 28),
    roof: [0.33, 0.31, 0.28],
    pixel,
    walls: [0.42, 0.22, 0.13],
    // Rows under sloping roofs are never as deep as those under level ones can be.
    deep: lots.between(9, slopes * 22 + (1 - slopes) * 60),
    isOdd: lots.whole(0, 1) === 1,
    slopes,
    seed: lots.whole(0, 1 << 30),
    pen: 1,
    inked: 0,
  };
}

/** How light a pixel is in each of the three colours, under a sky and with a lamp. */
function lightOf(painted: Float32Array): readonly number[] {
  const [open = 0, lamp = 0] = [painted[7], painted[8]];
  return [0, 1, 2].map((at) => (painted[at] ?? 0) * (0.4 * open + lamp));
}

const mean = (all: readonly number[]) => all.reduce((sum, one) => sum + one, 0) / all.length;

const SIZE: Pair = [120, 80];

/** The same block with every pixel cut into so many by so many, and those put together again. */
async function finely(block: Block, cut: number): Promise<readonly (readonly number[])[]> {
  const cutUp = ([x, y]: Pair): Pair => [x / cut, y / cut];
  const [right, below] = [cutUp(block.right), cutUp(block.below)];
  const first = (at: 0 | 1) => block.begins[at] - ((cut - 1) / 2) * (right[at] + below[at]);
  const fine = await ask('roofs', { ...block, right, below, begins: [first(0), first(1)] }, [
    cut * SIZE[0],
    cut * SIZE[1],
  ]);
  return Array.from({ length: SIZE[0] * SIZE[1] }, (_, nth) => {
    const [x, y] = [nth % SIZE[0], Math.floor(nth / SIZE[0])];
    const all = Array.from({ length: cut * cut }, (_, part) => {
      const at = (cut * y + Math.floor(part / cut)) * cut * SIZE[0] + cut * x + (part % cut);
      return lightOf(fine[at] as Float32Array);
    });
    return [0, 1, 2].map((colour) => mean(all.map((light) => light[colour] ?? 0)));
  });
}

test('every spot of a block lies on a lot, and lots lie side by side', async () => {
  for (let round = 0; round < 8; round += 1) {
    const block = someBlock(lots.between(0.4, 12));
    const all = await ask('lots', block, SIZE);
    const kinds = new Set<string>();
    for (const [nth, lot] of all.entries()) {
      const [x, y] = [nth % SIZE[0], Math.floor(nth / SIZE[0])];
      const [left = 0, near = 0, right = 0, far = 0, deep = 0, isYard = 0] = lot;
      for (const [axis, begins, ends] of [
        [0, left, right],
        [1, near, far],
      ] as const) {
        const at = block.begins[axis] + x * block.right[axis] + y * block.below[axis];
        expect(at).toBeGreaterThanOrEqual(begins - 1e-3);
        expect(at).toBeLessThanOrEqual(ends + 1e-3);
      }
      expect(deep).toBeGreaterThanOrEqual(0);
      expect(deep).toBeLessThan(block.high);
      if (isYard === 1) {
        // A yard lies behind its house. So it ends where its row does, on the side of the middle of the block.
        const rows = Math.min(Math.abs(near), Math.abs(far)) / block.deep - (block.isOdd ? 0.5 : 0);
        expect(Math.abs(rows - Math.round(rows))).toBeLessThan(0.01);
        expect(rows).toBeGreaterThan(-0.01);
        expect(far - near).toBeLessThan(block.deep - 9.9);
      }
      kinds.add([left, near, right, far, isYard].map((number) => number.toFixed(2)).join(' '));
    }
    expect(kinds.size).toBeGreaterThan(10);
  }
});

test('the eye meets what a walk in small steps comes to', async () => {
  const STEP = 0.01;
  const met = { roof: 0, wall: 0, missed: 0 };
  for (let round = 0; round < 100; round += 1) {
    const block = someBlock(lots.between(0.4, 3));
    const [told] = await ask('met', block, [1, 1]);
    const [x = 0, y = 0, deep = 0, , along = 0, across = 0] = told ?? [];
    // The same way, in steps of a centimetre, down to the deepest yard.
    const steps = Math.ceil(block.high / STEP);
    const walked = { ...block, right: [-STEP * block.behind[0], -STEP * block.behind[1]] as const };
    const under = (await ask('lots', walked, [steps, 1])).map((lot) => lot[4] ?? 0);
    const at = under.findIndex((roof, step) => roof <= step * STEP);
    expect(at).toBeGreaterThanOrEqual(0);
    const isWall = along !== 0 || across !== 0;
    met[isWall ? 'wall' : 'roof'] += 1;
    // It follows the eye over three edges at most, and few ways cross more.
    if (Math.abs(deep - at * STEP) < 0.06) {
      expect(x).toBeCloseTo(block.begins[0] - deep * block.behind[0], 2);
      expect(y).toBeCloseTo(block.begins[1] - deep * block.behind[1], 2);
      // A wall is met before its top, and it faces the eye.
      if (isWall) expect(along * block.behind[0] + across * block.behind[1]).toBeGreaterThan(0);
      if (isWall) expect(deep).toBeGreaterThan(under[at] ?? 0);
      continue;
    }
    met.missed += 1;
  }
  expect(met.missed).toBeLessThan(5);
  expect(met.roof).toBeGreaterThan(5);
  expect(met.wall).toBeGreaterThan(5);
});

test('a slope has the light of the spot that the eye comes down to on it', async () => {
  const [sine, cosine] = [Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)];
  const seen: [number, number] = [0, 0];
  for (let round = 0; round < 12; round += 1) {
    const block = { ...someBlock(lots.between(0.4, 1)), pixel: 0.001, slopes: 1 };
    for (const [nth, lot] of (await ask('lots', block, SIZE)).entries()) {
      const [left = 0, near = 0, right = 0, far = 0, , isYard = 0, slant = 0, along = 0, across = 0] = lot;
      if (isYard === 1) {
        expect(slant).toBe(1);
        continue;
      }
      expect(along + across).toBe(1);
      const [x, y] = [nth % SIZE[0], Math.floor(nth / SIZE[0])];
      const at = [0, 1].map((axis) => {
        return (block.begins[axis] ?? 0) + x * (block.right[axis] ?? 0) + y * (block.below[axis] ?? 0);
      });
      const over = ([x = 0, y = 0]: readonly number[]) => along * x + across * y;
      const [middle, half] = [over([left + right, near + far]) / 2, over([right - left, far - near]) / 2];
      // The eye comes down from over the ridge, and stops where it is in the roof for the first time.
      const steep = sine / cosine;
      let [high, from] = [half * steep, 0];
      for (; high > 0; high -= 0.02) {
        from = over(at.map((place, axis) => place + high * (block.behind[axis] ?? 0))) - middle;
        if (high <= (half - Math.abs(from)) * steep) break;
      }
      if (Math.abs(from) < 0.05) continue;
      const turned = (Math.sign(from) * sine * over(block.lamp)) / block.lamp[2];
      expect(slant).toBeCloseTo(Math.min(2.5, Math.max(0, cosine + turned)), 2);
      seen[from > 0 ? 1 : 0] += 1;
    }
  }
  expect(Math.min(...seen)).toBeGreaterThan(1000);
});

test('the chip reads out of the row of a solid how its rows of houses lie, and the chance that it always had', async () => {
  const solids = randomSolids(77n, 400);
  const dress = { walls: 0, roofing: 0, wallDye: 0, roofDye: 0, wallColour: [90, 90, 90] } as const;
  const shares = solids.map(() => lots.whole(0, 2) / 2);
  const rows = solids.map((solid, at) => {
    // The gravel of level roofs, the shingles of sloping ones, and what is mixed from as much of each.
    const roofColour = (
      [
        [159, 150, 138],
        [129, 118, 108],
        [90, 74, 66],
      ] as const
    )[2 * (shares[at] ?? 0)];
    return rowOfSolid(solid, { ...dress, roofColour: roofColour ?? [0, 0, 0] });
  });
  const told = inPlaces(
    await open.page.evaluate(
      (bytes) => globalThis.rows.told(bytes),
      rows.flatMap((row) => [...row]),
    ),
  );
  expect(open.faults).toEqual([]);
  for (const [at, solid] of solids.entries()) {
    const [deep = 0, middle = 0, odd = 0, slopes = 0, seed = 0, area = 0, high = 0] = told[at] ?? [];
    const row = new DataView(Uint8Array.from(rows[at] ?? []).buffer);
    const inSteps = (length: number) => Math.round(length / STEP);
    const ground = Math.min(65_535, Math.round(areaOfPlan(solid.plan)));
    expect([area, high]).toEqual([ground, solid.height]);
    // As it was before anything was told of rows: by the chance, the heights and the ground, and by how high a roof slopes.
    const heights = inSteps(solid.height) + 65_536 * inSteps(solid.from);
    const plan = ground + 65_536 * inSteps(solid.roof.height);
    const mixed = Math.imul(heights, 1_664_525) + Math.imul(plan, 1_013_904_223) + solid.chance;
    expect(seed).toBe((mixed >>> 0) >>> 8);
    if (solid.roof.shape !== 'flat') continue;
    expect(slopes).toBeCloseTo(shares[at] ?? 0, 1);
    const way = [row.getInt16(8, true), row.getInt16(10, true)].map((part) => part / 32_767) as [
      number,
      number,
    ];
    const laid = rowsOn(solid.plan, way, Math.round(15 * slopes) / 15);
    expect(Math.abs(deep - laid.deep)).toBeLessThan(0.3 + 0.01 * laid.deep);
    expect(odd).toBe(laid.many % 2);
    expect(middle).toBeCloseTo(laid.middle, 0);
  }
});

test('a pixel shows all that lies in it, so that thin walls and shadows do not break up', async () => {
  for (const pixel of [1.7, 2.8, 4.5]) {
    const block = someBlock(pixel);
    const [plain, fine] = [(await ask('roofs', block, SIZE)).map(lightOf), await finely(block, 4)];
    const whole = mean(fine.flat());
    const off = plain.flatMap((light, nth) => light.map((one, colour) => one - (fine[nth]?.[colour] ?? 0)));
    expect(Math.abs(mean(off)) / whole).toBeLessThan(0.015);
    expect(Math.sqrt(mean(off.map((one) => one * one))) / whole).toBeLessThan(0.1);
  }
});

test('a block keeps its colour on the whole, whether its houses are seen or not', async () => {
  const [near, far] = [[] as number[], [] as number[]];
  for (let round = 0; round < 12; round += 1) {
    const block = { ...someBlock(2), slopes: 0 };
    near.push(mean((await ask('roofs', block, SIZE)).flatMap(lightOf)));
    const wide = { ...block, pixel: 60 };
    const even = (await ask('roofs', wide, SIZE)).map(lightOf);
    far.push(mean(even.flat()));
  }
  // Walls, yards and shadows take about a seventh of the light on an afternoon, on rows of any depth.
  expect(mean(near) / mean(far)).toBeGreaterThan(0.8);
  expect(mean(near) / mean(far)).toBeLessThan(1.1);
});

test('nothing pops: from one width to the next, each spot of a block changes a little', async () => {
  const STEP = 1.02;
  for (let pixel = 1.2; pixel < 20; pixel *= 1.35) {
    const block = someBlock(1.5);
    const [one, other] = await Promise.all(
      [pixel, pixel * STEP].map(async (pixel) =>
        (await ask('roofs', { ...block, pixel }, SIZE)).map(lightOf),
      ),
    );
    const steps = one?.map((light, nth) => Math.abs((light[1] ?? 0) - (other?.[nth]?.[1] ?? 0))) ?? [];
    // The bright side of a sloping roof differs more from the even block than anything on a level one does.
    const most = block.slopes > 0 ? 0.025 : 0.02;
    expect(mean(steps) / mean(one?.map((light) => light[1] ?? 0) ?? [])).toBeLessThan(most);
  }
});
