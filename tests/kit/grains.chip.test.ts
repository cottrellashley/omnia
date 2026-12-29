import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';

/* How the ground of a body goes on where a map of it ends. The chip is asked for numbers, and no picture is drawn. */

let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/kit/grains/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'grains' in globalThis);
}, 60_000);
afterAll(() => browser?.close());

/** What a pattern has at many spots: how the ground leans there, and how much brighter it is than the map says. */
async function ask(look: string, mapped: number, pixel: number): Promise<readonly number[]> {
  const told = await shown.page.evaluate(
    ([look, mapped, pixel]) => globalThis.grains.ask(look, mapped, pixel),
    [look, mapped, pixel] as const,
  );
  expect(shown.faults).toEqual([]);
  return told;
}

/** How large the numbers are on the whole. */
function sizeOf(all: readonly number[]): number {
  return Math.sqrt(all.reduce((sum, one) => sum + one * one, 0) / all.length);
}

/** The pixels of a map at one of its levels, in radii of its body. Those of the next level are half as large. */
const WIDE = Math.PI / 2 / 256 / 8;

/** One look for each pattern of the kit. */
describe.each(['bare rock', 'ice', 'sulphur', 'banded gas'])('below a map of %s', (look) => {
  test('nothing slides while one level of the map goes over into the next', async () => {
    const pixel = WIDE / 12;
    const [first, last] = [await ask(look, WIDE, pixel), await ask(look, WIDE / 2, pixel)];
    const apart = sizeOf(first.map((one, at) => one - (last[at] as number)));
    expect(apart).toBeGreaterThan(0.1 * sizeOf(first));
    let before = first;
    for (const gone of [0.2, 0.4, 0.6, 0.8, 1]) {
      const now = await ask(look, WIDE * (1 - gone / 2), pixel);
      const strays = now.filter((one, at) => {
        const ends = [first[at] as number, last[at] as number];
        return one < Math.min(...ends) - 0.01 * apart || one > Math.max(...ends) + 0.01 * apart;
      });
      expect(strays, `${gone} of the way`).toEqual([]);
      const step = sizeOf(now.map((one, at) => one - (before[at] as number)));
      expect(step, `${gone} of the way`).toBeLessThan(0.35 * apart);
      before = now;
    }
  });

  test('there is nothing as long as the map is as fine as the picture', async () => {
    expect(sizeOf(await ask(look, WIDE, WIDE))).toBe(0);
    expect(sizeOf(await ask(look, WIDE, WIDE / 3))).toBeGreaterThan(0);
  });
});

test('clouds have heaps at every size, however near somebody comes', async () => {
  for (const nearer of [10, 100, 1000]) {
    expect(sizeOf(await ask('banded gas', WIDE, WIDE / nearer)), `${nearer} times nearer`).toBeGreaterThan(
      0.03,
    );
  }
});

test('a ragged coast has bays and capes at every size, and never leaves its bounds', async () => {
  for (const pixel of [1e-2, 1e-3, 1e-4]) {
    const told = await ask('bare land', 0, pixel);
    const reach = told.filter((_, at) => at % 4 === 3);
    expect(Math.min(...reach)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...reach)).toBeLessThanOrEqual(1);
    expect(Math.max(...reach) - Math.min(...reach), `where a pixel is ${pixel} radii`).toBeGreaterThan(0.25);
  }
});
