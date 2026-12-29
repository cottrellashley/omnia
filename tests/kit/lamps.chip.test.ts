import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { OnStreet } from './lamps/page.ts';

/*
 * The light on a street where no lamp stands by itself: seen from afar, and where nobody has told of its lamps. A rule tells
 * of it, and it has to come out as light as the lamps make it that stand there close by.
 */

const PATIENCE = 60_000;

let browser: PinnedBrowser;
let open: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  open = await browser.open('tests/kit/lamps/index.html', { width: 64, height: 64 });
  await open.page.waitForFunction(() => 'lamps' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

async function ask(spots: readonly OnStreet[]): Promise<readonly number[]> {
  const told = await open.page.evaluate((spots) => globalThis.lamps.ask(spots), spots);
  expect(open.faults).toEqual([]);
  return told;
}

const LONG = 400;

/** Spots all over a stretch in the middle of a street, half a metre from each other. */
function over(wide: number, pixel: number, out = 0): readonly OnStreet[] {
  return Array.from({ length: 2 * 74 }, (_, step) => 100 + step / 2).flatMap((along) => {
    return Array.from({ length: Math.floor(2 * wide) }, (_, step) => {
      return { wide, long: LONG, along, left: (step + 0.5) / 2 - wide / 2, pixel, out };
    });
  });
}

const mean = (all: readonly number[]) => all.reduce((sum, one) => sum + one, 0) / all.length;

describe.for([5, 8, 11, 14, 20, 28, 40])('a street that is %d m wide', (wide) => {
  test('is as light from afar as close by', async () => {
    const [near, far] = [await ask(over(wide, 0.1)), await ask(over(wide, 40))];
    // From afar it is one even band.
    expect(Math.max(...far) - Math.min(...far)).toBeLessThan(1e-6);
    expect(mean(far) / mean(near)).toBeGreaterThan(0.8);
    expect(mean(far) / mean(near)).toBeLessThan(1.25);
    // Close by each lamp has a spot of its own, and between two of them it is far darker.
    expect(Math.max(...near)).toBeGreaterThan(0.8);
    expect(Math.min(...near)).toBeLessThan(0.3 * Math.max(...near));
  });

  test('gives its light over to the lamps that come out by themselves', async () => {
    for (const pixel of [0.1, 40]) {
      const [none, half, all] = await Promise.all(
        [0, 0.5, 1].map(async (out) => mean(await ask(over(wide, pixel, out)))),
      );
      expect(half).toBeCloseTo((none ?? 0) / 2, 4);
      expect(all).toBe(0);
    }
  });
});

test('a street ends as the next one begins, so no edge shows where two of them meet', async () => {
  const at = (along: number, left: number, pixel: number) => ({
    wide: 14,
    long: LONG,
    along,
    left,
    pixel,
    out: 0,
  });
  const [band = 0] = await ask([at(200, 0, 40)]);
  const ends = await ask([-6, 0, 6].flatMap((left) => [at(0, left, 0.1), at(LONG, left, 0.1)]));
  for (const light of ends) expect(light).toBeCloseTo(band, 6);
  // On the way there the light changes little from one metre to the next.
  const along = await ask(Array.from({ length: 81 }, (_, step) => at(LONG - step / 2, 6, 0.1)));
  const steps = along.slice(1).map((light, step) => Math.abs(light - (along[step] ?? 0)));
  expect(Math.max(...steps)).toBeLessThan(0.08);
});

test('lamps stand on the right side of a narrow street, and on both sides of a wide one', async () => {
  const sidesOf = async (wide: number) => {
    const spots = over(wide, 0.1);
    const told = await ask(spots);
    const side = (sign: number) => mean(told.filter((_, at) => sign * (spots[at]?.left ?? 0) > 0));
    return { left: side(1), right: side(-1) };
  };
  const [narrow, wide] = [await sidesOf(8), await sidesOf(16)];
  expect(narrow.right).toBeGreaterThan(1.3 * narrow.left);
  expect(wide.right).toBeCloseTo(wide.left, 3);
});
