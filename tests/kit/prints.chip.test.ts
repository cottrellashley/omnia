import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { chances } from '../brain/views.ts';
import { plateAt } from '../oracles/split.ts';
import type { OnPrint } from './prints/page.ts';

/*
 * The flat patterns that natural ground is made of. The chip lays them down once and then reads them, and what it reads has
 * to be what the pattern says. It is asked for numbers here, and no picture is drawn.
 */

const PATIENCE = 60_000;

let browser: PinnedBrowser;
let open: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  open = await browser.open('tests/kit/prints/index.html', { width: 64, height: 64 });
  await open.page.waitForFunction(() => 'prints' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

type Four = readonly [number, number, number, number];
type Pair = readonly [number, number];

const READINGS = ['fewHills', 'manyHills', 'longRidges', 'fewWaves', 'manyWaves'] as const;
const NAMES = [
  ...READINGS,
  'plate',
  'plateNext',
  'longPlate',
  'longPlateNext',
  'middle',
  'wholePlate',
  'grain',
] as const;
type Told = Readonly<Record<(typeof NAMES)[number], Four>>;

async function ask(places: readonly OnPrint[]): Promise<readonly Told[]> {
  const numbers = await open.page.evaluate((places) => globalThis.prints.ask(places), places);
  expect(open.faults).toEqual([]);
  return places.map((_, at) => {
    const own = numbers.slice(4 * NAMES.length * at, 4 * NAMES.length * (at + 1));
    const four = (nth: number) => own.slice(4 * nth, 4 * nth + 4) as unknown as Four;
    return Object.fromEntries(NAMES.map((name, nth) => [name, four(nth)])) as Told;
  });
}

const ROUND = 6144;
/** The prints lie turned on the ground, as the looks lay them. */
const TURNS: readonly Pair[] = [
  [1, 0],
  [3, 1],
  [15, -4],
];
const lots = chances(203n);
const somewhere = (): Pair => [lots.between(0, ROUND), lots.between(0, ROUND)];
const moved = ([x, y]: Pair, [across, up]: Pair): Pair => [x + across, y + up];
const long = ([across, up]: Pair) => Math.hypot(across, up);

describe('a print of natural ground', { timeout: PATIENCE }, () => {
  test.each(TURNS)('is as steep as its heights say, turned by %d and %d', async (...turn) => {
    const at = Array.from({ length: 300 }, somewhere);
    // The ridges are asked for four times as narrow as the hills.
    for (const [name, finer] of [
      ['fewHills', 1],
      ['manyHills', 1],
      ['longRidges', 4],
    ] as const) {
      // The step is a pixel of the print, which is a small part of a hill.
      const step = ROUND / 512 / long(turn) / finer;
      const beside: readonly Pair[] = [
        [0, 0],
        [step, 0],
        [-step, 0],
        [0, step],
        [0, -step],
      ];
      const places = at.flatMap((one) => {
        return beside.map((way) => ({ at: moved(one, way), round: ROUND, pixel: step / 2, turn }));
      });
      const told = await ask(places);
      const [differs, steep] = [[] as number[], [] as number[]];
      for (const nth of at.keys()) {
        const five = told.slice(5 * nth, 5 * nth + 5).map((one) => one[name]);
        const [here, right, left, up, down] = five as [Four, Four, Four, Four, Four];
        const found: Pair = [(right[2] - left[2]) / (2 * step), (up[2] - down[2]) / (2 * step)];
        differs.push(long([found[0] - here[0], found[1] - here[1]]));
        steep.push(long(found));
      }
      // The step cuts across the finest hills, so the two do not agree wholly.
      expect(mean(differs) / mean(steep), name).toBeLessThan(0.2);
    }
  });

  test.each(TURNS)('says which way its waves go, turned by %d and %d', async (...turn) => {
    const at = Array.from({ length: 300 }, somewhere);
    const step = ROUND / 512 / 8 / long(turn);
    const beside: readonly Pair[] = [
      [0, 0],
      [step, 0],
      [0, step],
    ];
    const places = at.flatMap((one) => {
      return beside.map((way) => ({ at: moved(one, way), round: ROUND, pixel: step, turn }));
    });
    const told = await ask(places);
    for (const [name, many] of [
      ['fewWaves', 18],
      ['manyWaves', 72],
    ] as const) {
      const apart = ROUND / many / long(turn);
      const differs = at.flatMap((_, nth) => {
        const [here, right, up] = told.slice(3 * nth, 3 * nth + 3).map((one) => one[name]) as [
          Four,
          Four,
          Four,
        ];
        // Where a crest ends the wave has no way.
        if (here[1] < 0.6) return [];
        const found: Pair = [round(right[0] - here[0]) / step, round(up[0] - here[0]) / step];
        return [long([found[0] - here[2], found[1] - here[3]]) * apart];
      });
      expect(mean(differs), name).toBeLessThan(0.15);
    }
  });

  test.each(TURNS)(
    'tells each plate as if it were worked out by itself, turned by %d and %d',
    async (...turn) => {
      const at = Array.from({ length: 1500 }, somewhere);
      const told = await ask(at.map((one) => ({ at: one, round: ROUND, pixel: 0.01, turn })));
      const size = ROUND / (16 * long(turn));
      let compared = 0;
      for (const [nth, [x, y]] of at.entries()) {
        const grid: Pair = [
          (turn[0] * x - turn[1] * y) / (ROUND / 16),
          (turn[1] * x + turn[0] * y) / (ROUND / 16),
        ];
        const { edge, way, middle, own, next, spare, room } = plateAt(grid);
        const { plate, plateNext, middle: there, wholePlate } = told[nth] as Told;
        // A spot close to an edge may be told from the other side, where the plate has another middle.
        if (edge > 1 / 32) expect(there[3] / size).toBeCloseTo(room, 2);
        // The whole plate weighs every edge that is near, so it finds the closest also where two are as close.
        expect(Math.abs(wholePlate[0] / size - edge)).toBeLessThan(0.01);
        // A pixel of the print holds one edge. Where two are as close, it may hold the other.
        if (spare < 0.05) continue;
        compared += 1;
        for (const which of [0, 1, 2, 3] as const) expect(wholePlate[which]).toBeCloseTo(plate[which], 1);
        const back = ([across, up]: Pair): Pair => [
          (turn[0] * across + turn[1] * up) / long(turn),
          (turn[0] * up - turn[1] * across) / long(turn),
        ];
        expect(plate[0] / size).toBeCloseTo(edge, 2);
        expect(plate[1]).toBeCloseTo(back(way)[0], 1);
        expect(plate[2]).toBeCloseTo(back(way)[1], 1);
        expect(plate[3]).toBeCloseTo(own, 2);
        expect(plateNext[0]).toBeCloseTo(next, 2);
        // Within a pixel of the edge the middle may be told from the other side.
        if (edge < 1 / 32) continue;
        expect(there[0] / size).toBeCloseTo(back(middle)[0], 2);
        expect(there[1] / size).toBeCloseTo(back(middle)[1], 2);
      }
      expect(compared).toBeGreaterThan(1000);
    },
  );

  test('begins again where the ground does, however it lies there', async () => {
    const at = Array.from({ length: 200 }, somewhere);
    const beside: readonly Pair[] = [
      [0, 0],
      [ROUND, 0],
      [0, ROUND],
    ];
    for (const turn of TURNS) {
      const places = at.flatMap((one) => {
        return beside.map((way) => ({ at: moved(one, way), round: ROUND, pixel: 3, turn }));
      });
      const told = await ask(places);
      for (const nth of at.keys()) {
        const [here, ...others] = told.slice(3 * nth, 3 * nth + 3) as [Told, Told, Told];
        for (const name of READINGS) {
          // So far from the first place the chip tells a place only to half a millimetre or so.
          for (const other of others) {
            for (const [which, number] of here[name].entries()) {
              const differs = Math.abs(number - (other[name][which] as number));
              expect(
                Math.min(differs, name.endsWith('Waves') && which === 0 ? 1 - differs : 1),
                name,
              ).toBeLessThan(0.02);
            }
          }
        }
      }
    }
  });

  // Grains are so small that the eye sees many prints at once. Were they all the same, one would see a net over the ground.
  test('gives its grains other numbers in each lay, and still begins again', async () => {
    const [many, all] = [512, 96];
    const lay = all / many;
    const at = Array.from({ length: 400 }, (): Pair => [lots.between(0, all), lots.between(0, all)]);
    const like = { round: all, pixel: 0.0005, turn: [many, 0] as const };
    const here = await ask(at.map((one) => ({ at: one, ...like })));
    const inward = at.map((one, nth): Pair => {
      const [across, up] = (here[nth] as Told).middle;
      return moved(one, [across / 2, up / 2]);
    });
    const besides: readonly (readonly [does: 'stay' | 'change', places: readonly Pair[]])[] = [
      ['stay', inward],
      ['stay', at.map((one) => moved(one, [all, 0]))],
      ['stay', at.map((one) => moved(one, [0, all]))],
      ['change', at.map((one) => moved(one, [lay, 0]))],
      ['change', at.map((one) => moved(one, [0, lay]))],
    ];
    for (const [does, places] of besides) {
      const there = await ask(places.map((one) => ({ at: one, ...like })));
      // Right at an edge the spot may be told from the other side of it.
      const counted = here.flatMap((one, nth) =>
        one.grain[0] > lay / 160 ? [[one, there[nth] as Told]] : [],
      );
      const same = counted.filter(([one, other]) => {
        const differs = Math.abs((one as Told).grain[3] - (other as Told).grain[3]);
        return Math.min(differs, 1 - differs) < 0.004;
      });
      expect(counted.length).toBeGreaterThan(200);
      if (does === 'stay') expect(same.length).toBe(counted.length);
      else expect(same.length / counted.length).toBeLessThan(0.05);
    }
    for (const { grain, plate } of here) expect(grain[0]).toBeCloseTo(plate[0], 6);
  });

  test('goes over into its mean where a pixel is wider than all of it', async () => {
    const at = Array.from({ length: 100 }, somewhere);
    const told = await ask(
      at.map((one) => ({ at: one, round: ROUND, pixel: 60_000, turn: [15, -4] as const })),
    );
    for (const { fewHills, manyHills, longRidges, fewWaves, manyWaves } of told) {
      for (const [, , high, other] of [fewHills, manyHills]) {
        expect(Math.abs(high)).toBeLessThan(0.15);
        expect(Math.abs(other)).toBeLessThan(0.15);
      }
      expect(Math.hypot(longRidges[0], longRidges[1])).toBeLessThan(0.01);
      for (const [, strong] of [fewWaves, manyWaves]) expect(strong).toBeLessThan(0.1);
    }
  });
});

/** The part of a turn that is closest to 0. */
const round = (turn: number) => turn - Math.round(turn);
const mean = (all: readonly number[]) => all.reduce((sum, one) => sum + one, 0) / all.length;
