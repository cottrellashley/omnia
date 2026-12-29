import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { Piece } from './grounds/page.ts';

/* What a ground is made of, for somebody who comes close to it. The chip is asked for numbers, and no picture is drawn. */

let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/kit/grounds/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'grounds' in globalThis);
}, 60_000);
afterAll(() => browser?.close());

type Pair = readonly [number, number];

/** A lawn in summer, far from where its pattern begins. */
const LAWN: Piece = {
  look: 'grass',
  corner: [1152, 2976],
  begins: [50.4, 25.2],
  pixel: 0.01,
  way: [0, 0],
  chance: 0.4,
  year: [1, 0, 0, 0],
};

/** The colour of each pixel, row by row. */
async function ask(piece: Partial<Piece>, size: Pair): Promise<readonly (readonly number[])[]> {
  const text = await shown.page.evaluate(({ piece, size }) => globalThis.grounds.ask(piece, size), {
    piece: { ...LAWN, ...piece },
    size,
  });
  expect(shown.faults).toEqual([]);
  const numbers = new Float32Array(Uint8Array.from(Buffer.from(text, 'base64')).buffer);
  return Array.from({ length: size[0] * size[1] }, (_, at) => [...numbers.subarray(4 * at, 4 * at + 3)]);
}

/** How bright a piece of ground is on the whole, and how much its pixels differ from that, as a share of it. */
function toldOf(pixels: readonly (readonly number[])[]): { readonly mean: number; readonly rough: number } {
  const lights = pixels.map(([red = 0, green = 0, blue = 0]) => (red + green + blue) / 3);
  const mean = lights.reduce((sum, one) => sum + one, 0) / lights.length;
  const off = lights.reduce((sum, one) => sum + (one - mean) ** 2, 0) / lights.length;
  return { mean, rough: Math.sqrt(off) / mean };
}

/** A square of so many metres, once with pixels of 8 cm, which see nothing of what it is made of, and once with small ones. */
async function farAndNear(piece: Partial<Piece>, pixel: number) {
  const many = 320;
  const wide = many * pixel;
  const few = Math.max(4, Math.round(wide / 0.08));
  const at = (pixel: number): Pair => [LAWN.begins[0] + pixel / 2, LAWN.begins[1] + pixel / 2];
  const far = await ask({ ...piece, pixel: wide / few, begins: at(wide / few) }, [few, few]);
  return { far: toldOf(far), near: toldOf(await ask({ ...piece, pixel, begins: at(pixel) }, [many, many])) };
}

const LOOKS = [
  ...['soil', 'gravel', 'sand', 'rock', 'grass', 'scrub', 'wood', 'turf', 'marsh', 'field'],
  ...['asphalt', 'paving', 'sports ground', 'pier'],
] as const;

test.each(['soil', 'gravel', 'paving'])(
  '%s darkens at the edge of a way but leaves the crossing open',
  async (look) => {
    const edge = async (from: number, length: number) => {
      const piece = { look, begins: [from, 2.65], pixel: 0.01, way: [6, length] } as const;
      const way = toldOf(await ask(piece, [1, 20]));
      const patch = toldOf(await ask({ ...piece, way: [0, 0] }, [1, 20]));
      return way.mean / patch.mean;
    };
    expect(await edge(10, 20)).toBeLessThan(0.7);
    expect(await edge(10, 10)).toBeCloseTo(1);
  },
);

test('open water is dark from above, and shows more and more of the sky as somebody comes close', async () => {
  const light = async (pixel: number) => toldOf(await ask({ look: 'water', pixel }, [8, 8])).mean;
  const far = await light(1);
  expect(await light(50)).toBeCloseTo(far, 6);
  let before = far;
  for (let pixel = 1; pixel > 0.004; pixel /= Math.SQRT2) {
    const now = await light(pixel);
    expect(now, `a pixel of ${pixel} m`).toBeGreaterThan(before - 1e-6);
    expect(now / before, `a pixel of ${pixel} m`).toBeLessThan(1.2);
    before = now;
  }
  expect(before / far).toBeGreaterThan(1.5);
});

describe.each(LOOKS)('%s from close by', (look) => {
  test('is as bright as from afar, however close somebody comes', async () => {
    for (const pixel of [0.02, 0.01, 0.005, 0.0025, 0.00125]) {
      const { far, near } = await farAndNear({ look }, pixel);
      expect(near.mean / far.mean, `a pixel of ${pixel} m`).toBeGreaterThan(0.92);
      expect(near.mean / far.mean, `a pixel of ${pixel} m`).toBeLessThan(1.08);
    }
  });

  test('shows what it is made of, and shows it little by little', async () => {
    const rough: number[] = [];
    for (let pixel = 0.064; pixel > 0.001; pixel /= Math.SQRT2) {
      const { mean, rough: now } = toldOf(await ask({ look, pixel }, [240, 240]));
      expect(mean).toBeGreaterThan(0);
      rough.push(now);
    }
    // In the end there is far more to see than in the wash alone, and no single step brings most of it.
    const most = Math.max(...rough);
    expect(rough.at(-1)).toBeGreaterThan(0.03);
    const steps = rough.slice(1).map((one, at) => one - (rough[at] as number));
    expect(Math.max(...steps)).toBeLessThan(0.45 * most);
  });
});

describe('the pattern of a ground', () => {
  test('is as fine 6 km from where it begins as at its beginning', async () => {
    // A number on the chip has seven figures. Told in metres from the beginning alone, neighbours would show one spot here.
    for (const look of ['grass', 'gravel', 'asphalt'] as const) {
      const [here, there] = await Promise.all(
        [0, 6048].map(async (corner) => {
          const pixels = await ask(
            { look, corner: [corner, corner], begins: [95.1, 95.3], pixel: 0.0002 },
            [200, 60],
          );
          return pixels.filter(([, green], at) => at % 200 > 0 && green === pixels[at - 1]?.[1]).length;
        }),
      );
      expect(there, look).toBeLessThan(1.5 * (here as number) + 120);
    }
  });

  test('is the same for two pages that count from corners of their own', async () => {
    // The others have slabs, boards or stripes, which begin at a side of their own piece.
    for (const look of ['soil', 'gravel', 'sand', 'rock', 'grass', 'scrub', 'marsh', 'asphalt'] as const) {
      const one = await ask({ look, corner: [1152, 2976], begins: [55.31, 32.47], pixel: 0.002 }, [80, 80]);
      const other = await ask(
        { look, corner: [1056, 2880], begins: [151.31, 128.47], pixel: 0.002 },
        [80, 80],
      );
      const off = one.map(
        ([, green = 0], at) => Math.abs(green - (other[at]?.[1] ?? 0)) / Math.max(green, 0.02),
      );
      const mean = off.reduce((sum, one) => sum + one, 0) / off.length;
      expect(mean, look).toBeLessThan(0.03);
    }
  });
});
