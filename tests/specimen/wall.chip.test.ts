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

/*
 * The way from a wall into its brick, drawn on the software chip. A plain wall stands in for the ones that other stages
 * draw. The brick is the one that the block uses.
 */

/** How long the software chip may take to build all that draws, on a busy machine, in milliseconds. */
const PATIENCE = 120_000;
const [ACROSS, DOWN] = [320, 200];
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
    const letters = Buffer.from(file).toString('base64');
    await open.page.evaluate(([name, letters]) => globalThis.specimens.hold(name, letters), [
      name,
      letters,
    ] as const);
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
    { across: ACROSS, down: DOWN, beat: 0, quality: { across: ACROSS, down: DOWN, pictures: 60 } },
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

/** The mean colour of all the pixels whose distance from the middle, in widths, is a wanted one. */
function meanWhere(isWanted: (away: number) => boolean, picture: Uint8Array): number[] {
  const wanted: number[] = [];
  for (let row = 0; row < DOWN; row += 1) {
    for (let column = 0; column < ACROSS; column += 1) {
      const away = Math.hypot(column + 0.5 - ACROSS / 2, row + 0.5 - DOWN / 2) / DOWN;
      if (isWanted(away)) wanted.push(4 * (row * ACROSS + column));
    }
  }
  return [0, 1, 2].map((part) => {
    return wanted.reduce((sum, at) => sum + (picture[at + part] as number), 0) / wanted.length;
  });
}

const middleOf = (picture: Uint8Array, far: number) => meanWhere((away) => away <= far, picture);

/** By how much two colours differ in the one of their three parts that differs the most. */
function apart(one: readonly number[], other: readonly number[]): number {
  return Math.max(...one.map((part, at) => Math.abs(part - (other[at] as number))));
}

/** By how much the squares of so many pixels differ between two pictures: the most that any of them does. */
function mostBetween(one: Uint8Array, other: Uint8Array, size = 1): number {
  let most = 0;
  for (let top = 0; top + size <= DOWN; top += size) {
    for (let left = 0; left + size <= ACROSS; left += size) {
      for (const part of [0, 1, 2]) {
        let differs = 0;
        for (let row = top; row < top + size; row += 1) {
          for (let column = left; column < left + size; column += 1) {
            const at = 4 * (row * ACROSS + column) + part;
            differs += (one[at] as number) - (other[at] as number);
          }
        }
        most = Math.max(most, Math.abs(differs) / size ** 2);
      }
    }
  }
  return most;
}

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
    expect(meanWhere(isFar, cut)).toEqual(meanWhere(isFar, bare));
    expect(mostBetween(cut, bare)).toBeGreaterThan(2);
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
    expect(mostBetween(await drawn({ width: 2.3 }), alone)).toBeLessThanOrEqual(1);
    expect(mostBetween(await drawn({ width: 2.3, light: SHADY }), alone)).toBeLessThanOrEqual(1);
  });

  test('nothing jumps on the way, in or out', async () => {
    // One small step of the wheel, all along the way.
    const steps = 40;
    let last: Uint8Array | undefined;
    for (let nth = 0; nth <= steps; nth += 1) {
      const width = 50 * (1.6 / 50) ** (nth / steps);
      const [before, after] = [await drawn({ width }), await drawn({ width: width / 1.004 })];
      expect(mostBetween(before, after, 20), `${width} reaches`).toBeLessThan(6);
      last = before;
    }
    // Whatever was drawn before leaves nothing behind.
    await drawn({ width: 7 });
    expect(await drawn({ width: 1.6 })).toEqual(last);
  });

  test('a visitor turns the sample once it stands alone, and not while it lies in the wall', async () => {
    const turned: Pair = [-40, 20];
    expect(await drawn({ width: 5, side: turned })).toEqual(await drawn({ width: 5 }));
    expect(
      mostBetween(await drawn({ width: 1.7, side: turned }), await drawn({ width: 1.7 })),
    ).toBeGreaterThan(40);
  });
});
