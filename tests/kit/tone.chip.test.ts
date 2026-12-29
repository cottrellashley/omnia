import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { chances } from '../brain/views.ts';
import type { Asked } from './drawn/page.ts';

/*
 * How a ground gets the light and the hue of something else (`kit/shaders/tone.wgsl`). The chip is asked, and its answers are
 * held against what must always be true of them. No picture is drawn.
 */

let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/kit/drawn/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'look' in globalThis);
}, 60_000);
afterAll(() => browser?.close());

type Colour = readonly [red: number, green: number, blue: number];
/** A ground of a few colours that cover as much each, and the colour that all of it together is to have. */
interface Ground {
  readonly colours: readonly Colour[];
  readonly gets: Colour;
}

const lots = chances(266n);
const colourUpTo = (most: number): Colour => {
  const [red = 0, green = 0, blue = 0] = [0, 1, 2].map(() => lots.between(0.02, most));
  return [red, green, blue];
};
const meanOf = (colours: readonly Colour[]): Colour => {
  const [red = 0, green = 0, blue = 0] = [0, 1, 2].map((part) => {
    return colours.reduce((sum, colour) => sum + (colour[part] ?? 0), 0) / colours.length;
  });
  return [red, green, blue];
};
const lightOf = ([red, green, blue]: Colour) => 0.2126 * red + 0.7152 * green + 0.0722 * blue;
const hueOf = (colour: Colour) => colour.map((part) => part / lightOf(colour));

async function ask(asked: Asked, questions: readonly (readonly number[])[]): Promise<number[][]> {
  const answers = await shown.page.evaluate(
    ({ asked, questions }) => globalThis.look.ask(asked, questions, 'ink'),
    { asked, questions },
  );
  expect(shown.faults).toEqual([]);
  return answers;
}

/** The colours of each ground in the tone that it gets. That may count for less than all. */
async function toned(grounds: readonly Ground[], counts = 1): Promise<Colour[][]> {
  const tones = await ask(
    'tone_of',
    grounds.map(({ colours, gets }) => [...meanOf(colours), 0, ...gets, 0]),
  );
  const questions = grounds.flatMap(({ colours }, nth) => {
    const [light = 0, red = 0, blue = 0] = tones[nth] ?? [];
    return colours.map((colour) => [...colour, 0, light, red, blue, counts]);
  });
  const answers = await ask('toned', questions);
  return grounds.map(({ colours }) => {
    return answers.splice(0, colours.length).map(([red = 0, green = 0, blue = 0]): Colour => {
      return [red, green, blue];
    });
  });
}

const grounds = Array.from({ length: 1000 }, (): Ground => {
  return { colours: [0, 1, 2, 3, 4].map(() => colourUpTo(0.8)), gets: colourUpTo(0.8) };
});

test('a ground of one colour gets just the colour that it is to have', async () => {
  const plain = grounds.flatMap(({ colours: [colour], gets }): Ground[] => {
    // Nothing goes over 0.85 of the way to black, or half of the way to white.
    const isNear = colour && lightOf(gets) > 0.2 * lightOf(colour) && lightOf(gets) < lightOf(colour);
    return isNear ? [{ colours: [colour], gets }] : [];
  });
  expect(plain.length).toBeGreaterThan(100);
  for (const [nth, [colour]] of (await toned(plain)).entries()) {
    for (const [part, much] of (colour ?? []).entries())
      expect(much).toBeCloseTo(plain[nth]?.gets[part] ?? 0, 2);
  }
});

test('where it is to be darker, all of it together has that light', async () => {
  for (const [nth, colours] of (await toned(grounds)).entries()) {
    const { colours: before, gets } = grounds[nth] as Ground;
    const [was, is] = [lightOf(meanOf(before)), lightOf(gets)];
    if (is < was && is > 0.2 * was) expect(lightOf(meanOf(colours))).toBeCloseTo(is, 2);
  }
});

test('no colour leaves the range that there is, and what was lighter stays lighter', async () => {
  for (const [nth, colours] of (await toned(grounds)).entries()) {
    for (const [at, colour] of colours.entries()) {
      expect(Math.min(...colour)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...colour)).toBeLessThanOrEqual(1.001);
      const before = grounds[nth]?.colours ?? [];
      const [one, other] = [before[at] as Colour, before[0] as Colour];
      if (lightOf(one) - lightOf(other) < 0.02) continue;
      // A hue that is left out for want of room takes a little of the light with it.
      expect(lightOf(colour)).toBeGreaterThan(lightOf(colours[0] as Colour) - 0.005);
    }
  }
});

test('dark woods under a brown globe turn brown and not purple, and sand between stones is no paint', async () => {
  const fields: Colour = [0.35, 0.45, 0.1];
  const woods: Colour = [0.06, 0.09, 0.05];
  const [france] = await toned([{ colours: [fields, fields, woods], gets: [0.4, 0.3, 0.17] }]);
  for (const [red, green, blue] of france ?? []) {
    expect(red).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(blue);
  }
  const sand: Colour = [0.8, 0.62, 0.28];
  const stones: Colour = [0.4, 0.34, 0.3];
  const globe: Colour = [0.6, 0.38, 0.17];
  const [sahara] = await toned([{ colours: [stones, stones, sand], gets: globe }]);
  const [red, , blue] = hueOf(sahara?.at(-1) as Colour);
  // As full as sand is, or as the globe, and a little more at most.
  expect((blue ?? 0) / (red ?? 1)).toBeGreaterThan(0.75 * Math.min(0.28 / 0.8, 0.17 / 0.6));
});

test('it counts as far as it is told to', async () => {
  const [none, half, whole] = [await toned(grounds, 0), await toned(grounds, 0.5), await toned(grounds)];
  for (const [nth, { colours }] of grounds.entries()) {
    for (const [at, colour] of colours.entries()) {
      for (const [part, much] of colour.entries()) {
        expect(none[nth]?.[at]?.[part]).toBeCloseTo(much, 5);
        expect(half[nth]?.[at]?.[part]).toBeCloseTo((much + (whole[nth]?.[at]?.[part] ?? 0)) / 2, 5);
      }
    }
  }
});
