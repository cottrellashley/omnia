import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { StepDown, WayDown } from '../../contract/way-down.ts';
import { blockOf } from '../../cook/block.ts';
import { worldAsked } from '../../cook/command/recipes.ts';
import { waysDownInto } from '../../cook/directory/materials.ts';
import { pageOfSpecimen } from '../../cook/specimen/page.ts';
import { lampSeen, liesIn, samplesIn } from '../../engine/brain/matter.ts';
import { eachInto, lookingFrom } from '../../engine/brain/vectors.ts';
import type { Spot } from '../../engine/plan/plan.ts';
import type { SamplesSeen } from '../../engine/plan/samples.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import type { Wall } from './page/page.ts';
import { apart, meanWhere, mostBetween, roughWhere } from './pictures.ts';

/*
 * The way from a surface into its material, drawn on the software chip. A plain wall stands in for whatever other stages
 * draw. The brick and the gravel are those that the block uses.
 */

/** How long the software chip may take to build all that draws, on a busy machine, in milliseconds. */
const PATIENCE = 120_000;
const [ACROSS, DOWN] = [320, 200];
const SIZE = { across: ACROSS, down: DOWN };
const ROOT = resolve(import.meta.dirname, '../..');

let browser: PinnedBrowser;
let open: OpenPage;
let brick: WayDown;
let gravel: WayDown;
beforeAll(async () => {
  browser = await startBrowser(ROOT);
  open = await browser.open('tests/specimen/page/index.html', { width: ACROSS, height: DOWN });
  await open.page.waitForFunction(() => 'specimens' in globalThis);
  [brick, gravel] = [await wayInto('brick'), await wayInto('gravel')];
}, PATIENCE);
afterAll(() => browser?.close());

/** The pages of all samples that a test has asked for, by their names. */
const files = new Map<string, Uint8Array>();

/** Puts a page onto the chip, which has room for a few of them. */
async function hold(page: string): Promise<void> {
  const letters = Buffer.from(files.get(page) ?? []).toString('base64');
  await open.page.evaluate(([page, letters]) => globalThis.specimens.hold(page, letters), [
    page,
    letters,
  ] as const);
}

/** The way down into a material as the directory tells it. The pages of so many of its first steps go onto the chip. */
async function wayInto(material: string, steps = 2): Promise<WayDown> {
  const asked = worldAsked('check', [resolve(ROOT, 'tests/worlds/matter')]);
  if ('fault' in asked) throw new Error(asked.fault);
  const block = blockOf(asked.world);
  const [first] = waysDownInto(block, material, () => ({ page: '', bytes: 0 }));
  const pages = new Map<string, { readonly page: string; readonly bytes: number }>();
  for (const { specimen } of first?.steps.slice(0, steps) ?? []) {
    const { name, file } = await pageOfSpecimen(block.specimen(specimen));
    pages.set(specimen, { page: name, bytes: file.length });
    files.set(name, file);
    await hold(name);
  }
  const [told] = waysDownInto(block, material, (id) => pages.get(id) ?? { page: '', bytes: 0 });
  if (!told) throw new Error(`There is no way down into ${material}.`);
  return told;
}

/** The wall faces south and west, and the Sun stands in the southwest. */
const LIES = liesIn([-0.6, -0.8, 0]);
const GROUND: Pair = [-90, 45];
const EYE = lookingFrom(GROUND);
const OUTSIDE = { side: GROUND, lamp: lampSeen(GROUND, [-142, 36]) };

/** How much light falls on the wall: in the Sun, and in the shade under a blue sky. */
const SUNNY: Spot = [0.87, 0.85, 0.83];
const SHADY: Spot = [0.1, 0.12, 0.16];
/** What a flat roof with gravel on it gives back of white light. */
const GREY: Spot = [0.13, 0.125, 0.115];
/** What dry grass gives back of white light. */
const STRAW: Spot = [0.36, 0.29, 0.17];
/** What a wall of pale yellow bricks gives back of white light. */
const YELLOW: Spot = [0.55, 0.44, 0.24];

interface Drawn {
  readonly width: number;
  /** What lies in the wall. Without this it is brick. */
  readonly into?: WayDown;
  /** The side that a visitor has turned to. */
  readonly side?: Pair;
  readonly light?: Spot;
  readonly inked?: number;
  /** What the wall gives back of white light. Without this it is of red bricks, and nobody says so to the sample. */
  readonly colour?: Spot;
  /** The same for a ground whose colour nobody tells to the sample. */
  readonly untold?: Spot;
  /** Without the sample, or without the wall. */
  readonly without?: 'sample' | 'wall';
}

/** A picture that many reaches of the first sample wide, as red, green, blue and one more for each pixel. */
async function drawn({
  width,
  into = brick,
  side = GROUND,
  light = SUNNY,
  inked = 0,
  colour,
  untold,
  without,
}: Drawn): Promise<Uint8Array> {
  const metres = width * (into.steps[0] as StepDown).reach;
  const outside = { ...OUTSIDE, ...(colour && { colour }) };
  const seen = samplesIn(
    into,
    { width: metres, side, lies: LIES, outside },
    { ...SIZE, beat: 0, quality: { ...SIZE, pictures: 60 } },
  );
  const plain = colour ?? untold;
  const wall: Wall = { axes: eachInto(LIES, EYE), width: metres, light, inked, ...(plain && { plain }) };
  await open.page.evaluate(
    ([seen, wall]) => globalThis.specimens.draw(seen ?? undefined, 0, wall ?? undefined),
    [without === 'sample' ? null : (seen ?? null), without === 'wall' ? null : wall] as readonly [
      SamplesSeen | null,
      Wall | null,
    ],
  );
  const { data } = PNG.sync.read(await open.page.screenshot());
  expect(open.faults).toEqual([]);
  return data;
}

const middleOf = (picture: Uint8Array, far: number) => meanWhere((away) => away <= far, picture, SIZE);
const edgesOf = (picture: Uint8Array) => meanWhere((away) => away > 0.6, picture, SIZE);

/** Draws the way in from one width to another in small steps of the wheel, and holds how much one of them changes. */
async function goesSmoothly(
  how: Omit<Drawn, 'width'>,
  [from, to]: Pair,
  steps: number,
  step = 1.004,
): Promise<Uint8Array> {
  let last: Uint8Array = new Uint8Array();
  for (let nth = 0; nth <= steps; nth += 1) {
    const width = from * (to / from) ** (nth / steps);
    const [before, after] = [await drawn({ ...how, width }), await drawn({ ...how, width: width / step })];
    expect(mostBetween(before, after, SIZE, 20), `${width} reaches`).toBeLessThan(6);
    last = before;
  }
  return last;
}

describe('from a wall into its brick', { timeout: PATIENCE }, () => {
  test('nothing of the wall changes until the brick begins to show', async () => {
    const bare = await drawn({ width: 18.5, without: 'sample' });
    expect(mostBetween(await drawn({ width: 18.5 }), bare, SIZE)).toBe(0);
    expect(Math.min(...middleOf(bare, 1))).toBeGreaterThan(40);
  });

  test('then all of the wall takes on the grain of the brick, and keeps its light', async () => {
    const bare = await drawn({ width: 11, without: 'sample' });
    const grained = await drawn({ width: 11 });
    // In the middle it lies on the block, and near the edges on the wall itself.
    const isGrained = [(away: number) => away < 0.1, (away: number) => away > 0.45 && away < 0.55].map(
      (isWanted) => roughWhere(isWanted, grained, SIZE) / roughWhere(isWanted, bare, SIZE),
    );
    for (const more of isGrained) expect(more).toBeGreaterThan(1.5);
    expect(apart(middleOf(grained, 0.2), middleOf(bare, 0.2))).toBeLessThan(12);
  });

  test.each([
    ['in the Sun', SUNNY, 0],
    ['in the shade', SHADY, 0],
    ['in ink and colour', SUNNY, 1],
  ])('the brick has the colour of the wall that it lies in: %s', async (_, light, inked) => {
    // The wall round it has begun to go dark by then, but not where the face lies.
    const bare = await drawn({ width: 8, light, inked, without: 'sample' });
    const cut = await drawn({ width: 8, light, inked });
    expect(apart(middleOf(cut, 0.05), middleOf(bare, 0.05))).toBeLessThan(12);
  });

  test('it keeps that colour once it stands alone, and so does the dusk round it', async () => {
    const [red, yellow] = [await drawn({ width: 2.3 }), await drawn({ width: 2.3, colour: YELLOW })];
    const ratios = (picture: Uint8Array) => {
      const [r = 0, g = 0, b = 0] = middleOf(picture, 0.1).map((part) => (part / 255) ** 2.2);
      return [g / r, b / r] as const;
    };
    const [greener, bluer] = ratios(yellow);
    expect(greener).toBeGreaterThan(0.55);
    expect(bluer).toBeLessThan(0.65 * greener);
    expect(ratios(red)[0]).toBeLessThan(0.5);
    for (const [picture, least] of [
      [red, 1.15],
      [yellow, 1.05],
    ] as const) {
      const [r = 0, g = 0, b = 0] = edgesOf(picture);
      expect(r).toBeGreaterThan(least * g);
      expect(g).toBeGreaterThan(b);
      // It is dusky there, and never black.
      expect(b).toBeGreaterThan(8);
      expect(r).toBeLessThan(110);
    }
  });

  test('nothing is left of the wall once the brick stands alone, in whatever light that was', async () => {
    const alone = await drawn({ width: 2.3, without: 'wall' });
    expect(mostBetween(await drawn({ width: 2.3 }), alone, SIZE)).toBeLessThanOrEqual(1);
    expect(mostBetween(await drawn({ width: 2.3, light: SHADY }), alone, SIZE)).toBeLessThanOrEqual(1);
  });

  test('nothing jumps while it lies in the wall', async () => {
    await goesSmoothly({}, [20, 6], 12);
  });

  test('nothing jumps as it comes out, in or out', async () => {
    const last = await goesSmoothly({}, [6, 1.6], 12);
    // Whatever was drawn before leaves nothing behind.
    await drawn({ width: 7 });
    expect(mostBetween(await drawn({ width: 1.6 }), last, SIZE)).toBe(0);
  });

  test('a visitor turns the brick once it stands alone, and not while it lies in the wall', async () => {
    const turned: Pair = [-40, 20];
    expect(mostBetween(await drawn({ width: 5, side: turned }), await drawn({ width: 5 }), SIZE)).toBe(0);
    const [aside, before] = [await drawn({ width: 1.7, side: turned }), await drawn({ width: 1.7 })];
    expect(mostBetween(aside, before, SIZE)).toBeGreaterThan(40);
  });
});

test('its pictures are given back a while after the last sample, and made anew for the next', {
  timeout: PATIENCE,
}, async () => {
  const goOnWithout = (pictures: number) => {
    return open.page.evaluate((pictures) => globalThis.specimens.goOnWithout(pictures), pictures);
  };
  const before = await drawn({ width: 1.6 });
  expect(await goOnWithout(60)).toBeGreaterThan(8);
  expect(await goOnWithout(200)).toBe(0);
  expect(mostBetween(await drawn({ width: 1.6 }), before, SIZE)).toBe(0);
});

describe('from a roof into a heap of its gravel', { timeout: PATIENCE }, () => {
  /** A roof of one plain grey. Its gravel is not here yet when the tests are listed. */
  const roof = () => ({ into: gravel, colour: GREY });

  test('the roof stays as it is while no stone can be told, and then all of it shows its stones', async () => {
    const [far, bare] = [
      await drawn({ ...roof(), width: 46 }),
      await drawn({ ...roof(), width: 46, without: 'sample' }),
    ];
    expect(mostBetween(far, bare, SIZE)).toBe(0);
    const [stones, plain] = [
      await drawn({ ...roof(), width: 9 }),
      await drawn({ ...roof(), width: 9, without: 'sample' }),
    ];
    // In the middle and near the edges alike, and the light of the roof is left as it was.
    for (const isWanted of [(away: number) => away < 0.25, (away: number) => away > 0.5 && away < 0.8]) {
      expect(roughWhere(isWanted, plain, SIZE)).toBeLessThan(1);
      expect(roughWhere(isWanted, stones, SIZE)).toBeGreaterThan(8);
      const [now, before] = [meanWhere(isWanted, stones, SIZE), meanWhere(isWanted, plain, SIZE)];
      expect(apart(now, before)).toBeLessThan(14);
    }
  });

  test('the heap cannot be told from the roof round it before it rises', async () => {
    const before = await drawn({ ...roof(), width: 18 });
    const middle = roughWhere((away) => away < 0.09, before, SIZE);
    const round = roughWhere((away) => away > 0.2 && away < 0.5, before, SIZE);
    expect(middle).toBeLessThan(1.5 * round);
  });

  test('nothing jumps as the stones come in and the heap rises', async () => {
    // Each stone is light or dark, so their picture changes a little wherever it grows. A smaller step tells a jump from that.
    await goesSmoothly(roof(), [40, 1.6], 14, 1.001);
  });
});

test('the dusk round a block of stone stays as it is until the block stands alone', {
  timeout: PATIENCE,
}, async () => {
  const granite = await wayInto('granite');
  const round = async (width: number) => {
    return edgesOf(await drawn({ width, into: granite, colour: [0.5, 0.45, 0.42] }));
  };
  let before = await round(2.8);
  // The last light of the surface goes at 2.6 reaches, and the bed that the block was cut from at 2.4.
  for (const width of [2.7, 2.58, 2.5, 2.42, 2.38, 2.2]) {
    const now = await round(width);
    expect(apart(now, before), `${width} reaches wide`).toBeLessThan(6);
    before = now;
  }
});

test('dry grass does not turn magenta where a green sod comes out of it', { timeout: PATIENCE }, async () => {
  const turf = await wayInto('turf');
  /** How much of a picture is of a colour that neither grass nor earth has: with less green than red and blue. */
  const magentaIn = (picture: Uint8Array) => {
    let count = 0;
    for (let at = 0; at < picture.length; at += 4) {
      const [red = 0, green = 0, blue = 0] = picture.subarray(at, at + 3);
      if (red > green + 12 && blue > green + 4) count += 1;
    }
    return count / (picture.length / 4);
  };
  for (const width of [28, 18, 9, 5, 3.5]) {
    const picture = await drawn({ width, into: turf, untold: STRAW });
    expect(magentaIn(picture), `${width} reaches wide`).toBeLessThan(0.002);
  }
});

test('the sea does not go dark in the middle while a block of it comes out', {
  timeout: PATIENCE,
}, async () => {
  const sea = await wayInto('sea-water');
  const middle = async (width: number) => {
    return middleOf(await drawn({ width, into: sea, colour: [0.025, 0.13, 0.2] }), 0.1);
  };
  const [, before = 0] = await middle(9);
  // The sea sinks from 7 reaches on, and is gone at 2.6. All the while one sees into the block.
  for (const width of [5, 3.6, 2.9, 2.5]) {
    const [, green] = await middle(width);
    expect(green, `${width} reaches wide`).toBeGreaterThan(0.8 * before);
  }
});

test('a sample of nothing but dots shows them, and its own room round them', {
  timeout: PATIENCE,
}, async () => {
  const leaf = await wayInto('leaf', Number.POSITIVE_INFINITY);
  const molecule = leaf.steps.find(({ specimen }) => specimen.endsWith('chlorophyll'));
  const metres = 2.6 * (molecule?.reach ?? 0);
  const quality = { ...SIZE, pictures: 60 };
  const seen = samplesIn(
    leaf,
    { width: metres, side: GROUND, lies: LIES, outside: OUTSIDE },
    { ...SIZE, beat: 0, quality },
  );
  for (const { page } of seen?.samples ?? []) await hold(page);
  await open.page.evaluate((seen) => globalThis.specimens.draw(seen ?? undefined, 0, undefined), seen);
  const { data } = PNG.sync.read(await open.page.screenshot());
  expect(open.faults).toEqual([]);
  const [middle, rim] = [middleOf(data, 0.12), meanWhere((away) => away > 0.75, data, SIZE)];
  expect(Math.max(...middle)).toBeGreaterThan(3 * Math.max(...rim));
  expect(Math.max(...rim)).toBeGreaterThan(0);
});
