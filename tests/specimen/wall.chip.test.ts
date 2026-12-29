import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { WayDown } from '../../contract/way-down.ts';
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
import { apart, meanWhere, mostBetween } from './pictures.ts';

/*
 * The way from a wall into its brick, drawn on the software chip. A plain wall stands in for the ones that other stages
 * draw. The brick is the one that the block uses.
 */

/** How long the software chip may take to build all that draws, on a busy machine, in milliseconds. */
const PATIENCE = 120_000;
const [ACROSS, DOWN] = [320, 200];
const SIZE = { across: ACROSS, down: DOWN };
const ROOT = resolve(import.meta.dirname, '../..');

let browser: PinnedBrowser;
let open: OpenPage;
let way: WayDown;
beforeAll(async () => {
  browser = await startBrowser(ROOT);
  open = await browser.open('tests/specimen/page/index.html', { width: ACROSS, height: DOWN });
  await open.page.waitForFunction(() => 'specimens' in globalThis);
  way = await wayInto('brick');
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

/** The way down into a material as the directory tells it. All the pages that it names go onto the chip. */
async function wayInto(material: string): Promise<WayDown> {
  const asked = worldAsked('check', [resolve(ROOT, 'tests/worlds/matter')]);
  if ('fault' in asked) throw new Error(asked.fault);
  const block = blockOf(asked.world);
  const [first] = waysDownInto(block, material, () => ({ page: '', bytes: 0 }));
  const pages = new Map<string, { readonly page: string; readonly bytes: number }>();
  for (const { specimen } of first?.steps ?? []) {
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

interface Drawn {
  readonly width: number;
  /** The side that a visitor has turned to. */
  readonly side?: Pair;
  readonly light?: Spot;
  readonly inked?: number;
  /** Without the sample, or without the wall. */
  readonly without?: 'sample' | 'wall';
}

const reach = () => (way.steps[0] as WayDown['steps'][number]).reach;

/** A picture that many reaches of the first sample wide, as red, green, blue and one more for each pixel. */
async function drawn({
  width,
  side = GROUND,
  light = SUNNY,
  inked = 0,
  without,
}: Drawn): Promise<Uint8Array> {
  const metres = width * reach();
  const seen = samplesIn(
    way,
    { width: metres, side, lies: LIES, outside: OUTSIDE },
    { ...SIZE, beat: 0, quality: { ...SIZE, pictures: 60 } },
  );
  const wall: Wall = { axes: eachInto(LIES, EYE), width: metres, light, inked };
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

describe('from a wall into its brick', { timeout: PATIENCE }, () => {
  test('nothing of the wall changes while the sample is too small to be seen', async () => {
    const bare = await drawn({ width: 60, without: 'sample' });
    expect(await drawn({ width: 60 })).toEqual(bare);
    expect(Math.min(...middleOf(bare, 1))).toBeGreaterThan(40);
  });

  test('at first only the middle changes, and keeps its colour', async () => {
    const bare = await drawn({ width: 24, without: 'sample' });
    const cut = await drawn({ width: 24 });
    const isFar = (away: number) => away > 0.05;
    expect(meanWhere(isFar, cut, SIZE)).toEqual(meanWhere(isFar, bare, SIZE));
    expect(mostBetween(cut, bare, SIZE)).toBeGreaterThan(2);
    expect(apart(middleOf(cut, 0.02), middleOf(bare, 0.02))).toBeLessThan(10);
  });

  test.each([
    ['in the Sun', SUNNY, 0],
    ['in the shade', SHADY, 0],
    ['in ink and colour', SUNNY, 1],
  ])('the sample has the colour of the wall that it lies in: %s', async (_, light, inked) => {
    // The wall round it has begun to go dark by then, but not where the face lies.
    const bare = await drawn({ width: 8, light, inked, without: 'sample' });
    const cut = await drawn({ width: 8, light, inked });
    expect(apart(middleOf(cut, 0.05), middleOf(bare, 0.05))).toBeLessThan(12);
  });

  test('nothing is left of the wall once the sample stands alone, in whatever light that was', async () => {
    const alone = await drawn({ width: 2.3, without: 'wall' });
    expect(mostBetween(await drawn({ width: 2.3 }), alone, SIZE)).toBeLessThanOrEqual(1);
    expect(mostBetween(await drawn({ width: 2.3, light: SHADY }), alone, SIZE)).toBeLessThanOrEqual(1);
  });

  test('nothing jumps on the way, in or out', async () => {
    // One small step of the wheel, all along the way.
    const steps = 40;
    let last: Uint8Array | undefined;
    for (let nth = 0; nth <= steps; nth += 1) {
      const width = 50 * (1.6 / 50) ** (nth / steps);
      const [before, after] = [await drawn({ width }), await drawn({ width: width / 1.004 })];
      expect(mostBetween(before, after, SIZE, 20), `${width} reaches`).toBeLessThan(6);
      last = before;
    }
    // Whatever was drawn before leaves nothing behind.
    await drawn({ width: 7 });
    expect(await drawn({ width: 1.6 })).toEqual(last);
  });

  test('a visitor turns the sample once it stands alone, and not while it lies in the wall', async () => {
    const turned: Pair = [-40, 20];
    expect(await drawn({ width: 5, side: turned })).toEqual(await drawn({ width: 5 }));
    const [aside, before] = [await drawn({ width: 1.7, side: turned }), await drawn({ width: 1.7 })];
    expect(mostBetween(aside, before, SIZE)).toBeGreaterThan(40);
  });
});

test('a sample of nothing but dots shows them, and its own room round them', {
  timeout: PATIENCE,
}, async () => {
  const leaf = await wayInto('leaf');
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
