import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { GROUNDS, type NameOfGround, WORKED } from '../../kit/looks/grounds.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { GroundAsked } from './wilds/page.ts';

/*
 * The looks of land that people work, each by itself on a level plain. One shader draws them all.
 */

const PATIENCE = 120_000;
const SIZE = [96, 96] as const;
const LOOKS = GROUNDS.map(({ name }) => name).filter((_, at) => WORKED.has(at));

let browser: PinnedBrowser;
let open: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  open = await browser.open('tests/kit/wilds/index.html', { width: SIZE[0], height: SIZE[1] });
  await open.page.waitForFunction(() => 'wilds' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

type Picture = readonly number[];

async function drawn(look: NameOfGround, asked: Partial<GroundAsked>): Promise<Picture> {
  const whole: GroundAsked = {
    look,
    middle: [1000, 700],
    width: 100,
    leans: 0,
    lamp: [-60, 40],
    size: SIZE,
    ...asked,
  };
  const told = await open.page.evaluate((asked) => globalThis.wilds.draw(asked), whole);
  expect(open.faults).toEqual([]);
  return told;
}

/** The mean colour of a picture, in steps from 0 to 255. */
function colourOf(picture: Picture): readonly [red: number, green: number, blue: number] {
  const sums = [0, 0, 0];
  for (const [at, step] of picture.entries()) if (at % 4 < 3) sums[at % 4] = (sums[at % 4] as number) + step;
  return sums.map((sum) => (4 * sum) / picture.length) as [number, number, number];
}

/** By how much the pixels of a picture stray from its mean colour. */
function straysIn(picture: Picture): number {
  const mean = colourOf(picture);
  const all = picture.reduce((sum, step, at) => {
    const from = mean[at % 4];
    return from === undefined ? sum : sum + (step - from) ** 2;
  }, 0);
  return Math.sqrt(all / ((3 * picture.length) / 4));
}

describe('the look of land that people work', { timeout: PATIENCE }, () => {
  test.each(LOOKS)(
    'goes on where the pattern of the ground begins again, after 6,144 m: %s',
    async (look) => {
      for (const width of [400, 60, 4]) {
        const here = await drawn(look, { width });
        for (const middle of [
          [1000 + 6144, 700],
          [1000, 700 + 6144],
        ] as const) {
          const there = await drawn(look, { width, middle });
          const differ = here.filter((step, at) => Math.abs(step - (there[at] as number)) > 24).length;
          // The chip tells a place so far off a little less finely, so an edge may go through the pixel beside.
          expect(differ / here.length, `at ${width} m`).toBeLessThan(0.02);
        }
      }
    },
  );

  // A field of young corn is the evenest of them, and still strays by two steps. One plain colour strays by none.
  test.each(LOOKS)('has something to show from a field down to a hand: %s', async (look) => {
    for (const width of [60, 12, 3, 0.6]) {
      expect(straysIn(await drawn(look, { width })), `at ${width} m`).toBeGreaterThan(1.5);
    }
  });

  // Until the shader is built, each of them has the one colour that stands on the list.
  test.each(LOOKS)('has the colour from afar that stands on the list: %s', async (look) => {
    const listed = GROUNDS.find(({ name }) => name === look)?.colour ?? '';
    const seen = colourOf(await drawn(look, { width: 6000, isBare: true }));
    for (const [at, step] of seen.entries()) {
      const told = Number.parseInt(listed.slice(1 + 2 * at, 3 + 2 * at), 16);
      expect(Math.abs(step - told), `${seen.map(Math.round)} for ${listed}`).toBeLessThan(16);
    }
  });

  test('ripe corn is gold in summer, green in spring and gone in winter', async () => {
    const [summer, spring, winter] = [
      colourOf(await drawn('ripe corn', { isBare: true, year: [1, 0, 0, 0] })),
      colourOf(await drawn('ripe corn', { isBare: true, year: [1, 0, 0.7, 0] })),
      colourOf(await drawn('ripe corn', { isBare: true, year: [0.1, 0, 0, 1] })),
    ];
    expect(summer[0]).toBeGreaterThan(summer[1]);
    expect(spring[1]).toBeGreaterThan(spring[0]);
    expect(winter[0] + winter[1]).toBeLessThan(summer[0] + summer[1] - 20);
  });
});
