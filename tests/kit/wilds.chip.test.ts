import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { GROUNDS, type NameOfGround, WILDS as NUMBERS } from '../../kit/looks/grounds.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { GroundAsked } from './wilds/page.ts';

/*
 * The looks of ground that nobody has built on, each by itself on a level plain.
 */

const PATIENCE = 120_000;
const SIZE = [96, 96] as const;
const WILDS = GROUNDS.map(({ name }) => name).filter((_, at) => NUMBERS.has(at));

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
    leans: 45,
    lamp: [-60, 40],
    size: SIZE,
    ...asked,
  };
  const told = await open.page.evaluate((asked) => globalThis.wilds.draw(asked), whole);
  expect(open.faults).toEqual([]);
  return told;
}

/** The mean colour of a picture, in steps from 0 to 255. */
function colourOf(picture: Picture): readonly number[] {
  const pixels = picture.length / 4;
  return [0, 1, 2].map((colour) => {
    let sum = 0;
    for (let at = colour; at < picture.length; at += 4) sum += picture[at] as number;
    return sum / pixels;
  });
}

/** The part in the middle of a picture that is half as wide and half as high. */
function middleOf(picture: Picture): Picture {
  const [across, down] = SIZE;
  return Array.from({ length: down / 2 }, (_, row) => {
    const from = 4 * ((row + down / 4) * across + across / 4);
    return picture.slice(from, from + 2 * across);
  }).flat();
}

describe('the look of natural ground', { timeout: PATIENCE }, () => {
  test.each(WILDS)('begins again after 6,144 m, so that it goes on from page to page: %s', async (look) => {
    for (const width of [800, 60, 4]) {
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
  });

  // What a zoom comes upon is always something new, from the whole ground down to a hand.
  test.each(WILDS)('has something to show at every width: %s', async (look) => {
    for (const width of [3000, 700, 150, 30, 6, 1.2, 0.3]) {
      const picture = await drawn(look, { width });
      const middle = colourOf(picture);
      let sum = 0;
      for (const [at, step] of picture.entries())
        sum += at % 4 < 3 ? (step - (middle[at % 4] as number)) ** 2 : 0;
      expect(Math.sqrt(sum / ((3 * picture.length) / 4)), `at ${width} m`).toBeGreaterThan(3);
    }
  });

  // What lies on a ground keeps some light from the ground beside it. Two of these places once glowed instead, where a trunk
  // and a branch had been told to be thinner than nothing.
  test.each(WILDS)('has no patch that glows: %s', async (look) => {
    for (const [width, east, north] of [
      [2, 1068, 627],
      [1, 1036, 668],
      [2, 3700, 4100],
      [2, 5200, 1900],
      [12, 900, 2500],
    ] as const) {
      const bare = await drawn(look, { width, middle: [east, north], leans: 0, isBare: true });
      const white = bare.filter((step, at) => at % 4 < 3 && step > 240).length;
      expect(white / bare.length, `${width} m at ${east}, ${north}`).toBeLessThan(0.02);
    }
  });

  // Until the shader of a look is built, its ground has the one colour that stands on the list.
  test.each(WILDS)('has the colour from afar that stands on the list: %s', async (look) => {
    const listed = GROUNDS.find(({ name }) => name === look)?.colour ?? '';
    const places = [
      [1000, 700],
      [3700, 4100],
      [5200, 1900],
    ] as const;
    const colours: (readonly number[])[] = [];
    for (const middle of places) {
      colours.push(colourOf(await drawn(look, { width: 6000, middle, leans: 0, isBare: true })));
    }
    for (const colour of [0, 1, 2]) {
      const mean = colours.reduce((sum, one) => sum + (one[colour] as number) / colours.length, 0);
      expect(Math.abs(mean - Number.parseInt(listed.slice(1 + 2 * colour, 3 + 2 * colour), 16))).toBeLessThan(
        16,
      );
    }
  });

  // Each size of a pattern comes in as softly as the last one goes. So a zoom never makes a ground lighter or darker at once.
  test.each(WILDS)('keeps its colour while somebody zooms: %s', async (look) => {
    for (let width = 4000; width > 2; width /= 2) {
      const [wide, near] = [await drawn(look, { width }), await drawn(look, { width: width / 2 })];
      const [before, after] = [colourOf(middleOf(wide)), colourOf(near)];
      for (const colour of [0, 1, 2]) {
        const differs = Math.abs((before[colour] as number) - (after[colour] as number));
        expect(differs, `from ${width} m to ${width / 2} m`).toBeLessThan(10);
      }
    }
  });
});
