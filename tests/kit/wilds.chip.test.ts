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

/**
 * How far two pictures are light and dark at the same places: 1 where they are the same, and about 0 where nothing is. Only
 * what is wider than six pixels counts. Nobody knows a spot again by what is smaller.
 */
function alike(one: Picture, other: Picture): number {
  const [a, b] = [one, other].map((picture) => {
    const across = SIZE[0] / 6;
    const light = new Array<number>(across * across).fill(0);
    for (const [at, step] of picture.entries()) {
      const pixel = Math.floor(at / 4);
      const square = Math.floor(pixel / SIZE[0] / 6) * across + Math.floor((pixel % SIZE[0]) / 6);
      if (at % 4 < 3) light[square] = (light[square] as number) + step;
    }
    const mean = light.reduce((sum, step) => sum + step, 0) / light.length;
    return light.map((step) => step - mean);
  }) as [number[], number[]];
  const times = (left: number[], right: number[]) =>
    left.reduce((sum, step, at) => sum + step * (right[at] as number), 0);
  return times(a, b) / Math.sqrt(times(a, a) * times(b, b));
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
  test('the sea keeps its dark water from high up even when the screen resolves crests', async () => {
    // Five metres a pixel shows individual crests. A picture several kilometres
    // across should still show the colour of the swells between them.
    const sea = await drawn('open sea', { width: 2400, size: [480, 480], leans: 0, isBare: true });
    let bright = 0;
    for (let at = 0; at < sea.length; at += 4) {
      if ((sea[at] ?? 0) > 150) bright++;
    }
    expect(bright / (sea.length / 4)).toBeLessThan(0.0001);
  });

  // Each page of the engine tells a place from a square of its own, and the pattern of the ground closes after 16 squares.
  test.each(WILDS)('goes on from page to page: %s', async (look) => {
    const middle = [6200, 700] as const;
    for (const width of [800, 60, 4]) {
      const here = await drawn(look, { width, middle });
      for (const there of [
        { middle, from: [0, 0] },
        { middle, from: [0, -1] },
        { middle: [middle[0] + 16 * 6144, middle[1]] },
        { middle: [middle[0], middle[1] + 16 * 6144] },
      ] as const) {
        const again = await drawn(look, { width, ...there });
        const differ = here.filter((step, at) => Math.abs(step - (again[at] as number)) > 24).length;
        // The chip tells a place so far off a little less finely, so an edge may go through the pixel beside.
        expect(differ / here.length, `at ${width} m, ${JSON.stringify(there)}`).toBeLessThan(0.02);
      }
    }
  });

  // Small things come again after 6,144 m. A picture from high up shows more than that, and nobody may find a pond in it twice.
  test.each(WILDS)('shows no place twice from high up: %s', async (look) => {
    const whole = { width: 4000, leans: 0, isBare: true };
    const here = await drawn(look, whole);
    for (const [east, north] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const there = await drawn(look, { ...whole, middle: [1000 + 6144 * east, 700 + 6144 * north] });
      expect(alike(here, there), `${east} squares east and ${north} north`).toBeLessThan(0.6);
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
        6,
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
