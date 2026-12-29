import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { expect, test } from 'vitest';
import type { Building } from '../../contract/buildings.ts';
import type { World } from '../../contract/world.ts';
import { cooked } from '../cook/cooked.ts';
import { openDrawing } from './drawn.ts';
import { giants } from './giants/giants.ts';
import { overTown } from './giants/over.ts';
import { startBrowser } from './kept.ts';

const date = (day: number) => ({
  day: Math.floor(day) - 1000,
  nanoseconds: (day - Math.floor(day)) * 86_400e9,
});
const given = (day: number) => ({ date: date(day), doubt: { days: 0, nanoseconds: 0 } });

/** A square tower with a smaller hall standing on it. The sun stays put, so the shadow tells the height too. */
function towers(): World {
  const world = giants({ hills: 0 });
  const life = { start: given(0), end: given(1000) };
  const buildings: Building[] = [
    {
      style: 'tower',
      outline: [
        [400, 600],
        [1000, 600],
        [1000, 1200],
        [400, 1200],
      ],
      height: 400,
      life,
    },
    {
      style: 'hall',
      outline: [
        [500, 700],
        [900, 700],
        [900, 1100],
        [500, 1100],
      ],
      from: 400,
      height: 600,
      roofHeight: 100,
      life,
    },
  ];
  return {
    ...world,
    parts: world.parts.map((part) => (part.kind === 'ground' ? { ...part, buildings } : part)),
  };
}

test('a tower, its upper hall and their shadow are the same going up or down, and going back', {
  timeout: 120_000,
}, async () => {
  const world = towers();
  const browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  try {
    const size = { width: 320, height: 240 };
    const town = await openDrawing(browser, await cooked(world), size);
    const view = overTown(world).told([700, 900], 2100, 300);
    const picture = async (day: number) => {
      const plan = town.planOf({ ...view, date: date(day) });
      await town.draw(plan);
      const shot = await town.page.screenshot();
      expect(town.faults).toEqual([]);
      return PNG.sync.read(shot).data;
    };
    const empty = await picture(-1);
    const starts = await picture(0);
    const rises = await picture(125);
    const whole = await picture(500);
    const falls = await picture(875);
    const gone = await picture(1000);
    const back = await picture(125);
    const same = (a: Buffer, b: Buffer) => expect(a.equals(b)).toBe(true);
    same(empty, starts);
    same(empty, gone);
    same(rises, falls);
    same(rises, back);
    // The top of the red roof rises about 28 pixels from half height. Below it, the shadow reaches
    // further to the right than the house. Count only what darkens there on the otherwise bare ground.
    function seen(inPicture: Buffer) {
      let top = size.height;
      let shadow = 0;
      for (let at = 0; at < inPicture.length; at += 4) {
        const [red = 0, green = 0, blue = 0] = inPicture.subarray(at, at + 3);
        if (red > green + 40 && red > blue + 60) top = Math.min(top, Math.floor(at / 4 / size.width));
        if ((at / 4) % size.width >= 200 && (empty[at] as number) - red > 40) shadow += 1;
      }
      return { top, shadow };
    }
    const half = seen(rises);
    const tall = seen(whole);
    expect(half.top).toBeLessThan(size.height);
    expect(half.top - tall.top).toBeGreaterThan(25);
    expect(half.top - tall.top).toBeLessThan(31);
    expect(half.shadow).toBeGreaterThan(500);
    expect(tall.shadow).toBeGreaterThan(2 * half.shadow);
  } finally {
    await browser.close();
  }
});

function redMask(pixels: Buffer): boolean[] {
  return Array.from({ length: pixels.length / 4 }, (_, at) => {
    const red = pixels[4 * at] as number;
    return red > (pixels[4 * at + 1] as number) + 40 && red > (pixels[4 * at + 2] as number) + 60;
  });
}

/** The ridge is twice as high as either slope is deep. At a quarter of the height both sides show. */
function steep(fixed?: number): World {
  const world = giants({ hills: 0 });
  const building: Building = {
    style: 'hall',
    outline: [
      [400, 750],
      [1000, 750],
      [1000, 1050],
      [400, 1050],
    ],
    along: 90,
    height: 300 * (fixed ?? 1),
    roofHeight: 300 * (fixed ?? 1),
    ...(fixed === undefined && { life: { start: given(0), end: given(1000) } }),
  };
  return {
    ...world,
    parts: world.parts.map((part) => (part.kind === 'ground' ? { ...part, buildings: [building] } : part)),
  };
}

test('a rising gable shows exactly the sides that a fixed roof at that height would show', {
  timeout: 120_000,
}, async () => {
  const browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  try {
    const size = { width: 240, height: 180 };
    const picture = async (day: number, fixed?: number) => {
      const world = steep(fixed);
      const town = await openDrawing(browser, await cooked(world), size);
      const view = overTown(world).told([700, 900], 1350, 250);
      const plan = town.planOf({ ...view, date: date(day) });
      await town.draw(plan);
      const pixels = PNG.sync.read(await town.page.screenshot()).data;
      expect(town.faults).toEqual([]);
      return redMask(pixels);
    };
    for (const fraction of [0.25, 1]) {
      const day = fraction * 250;
      const fixed = await picture(day, fraction);
      const moving = await picture(day);
      expect(fixed.filter(Boolean).length).toBeGreaterThan(800);
      expect(moving.filter((seen, at) => seen !== fixed[at]).length).toBeLessThan(20);
    }
  } finally {
    await browser.close();
  }
});

test('a fixed roof disappears behind a growing tower and returns on the same page', {
  timeout: 120_000,
}, async () => {
  const bare = giants({ hills: 0 });
  const buildings: Building[] = [
    {
      style: 'tower',
      outline: [
        [300, 400],
        [1100, 400],
        [1100, 800],
        [300, 800],
      ],
      height: 800,
      life: { start: given(0), end: given(1000) },
    },
    {
      style: 'tower',
      outline: [
        [400, 900],
        [1000, 900],
        [1000, 1300],
        [400, 1300],
      ],
      height: 120,
      roofColour: '#e13a18',
      // One stay of an older house. The tower stands throughout this stay, but can hide it only when tall.
      life: { start: given(10), end: given(990) },
      whole: { start: given(-500) },
    },
  ];
  const world = {
    ...bare,
    parts: bare.parts.map((part) => (part.kind === 'ground' ? { ...part, buildings, layers: [] } : part)),
  };
  const browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  try {
    const size = { width: 240, height: 180 };
    const town = await openDrawing(browser, await cooked(world), size);
    const view = overTown(world).told([700, 900], 1350, 200);
    const held = new Set<string>();
    const roof = async (day: number) => {
      const plan = town.planOf({ ...view, date: date(day) });
      const pages = plan.stays.flatMap(({ pages }) => pages);
      expect(pages).toMatchObject([{ many: 2 }]);
      for (const { page } of pages) held.add(page);
      await town.draw(plan);
      return redMask(PNG.sync.read(await town.page.screenshot()).data);
    };
    const early = await roof(50);
    const part = await roof(125);
    const tall = await roof(500);
    const late = await roof(950);
    const back = await roof(50);
    expect(town.faults).toEqual([]);
    expect(held.size).toBe(1);
    const full = early.filter(Boolean).length;
    expect(full).toBeGreaterThan(1500);
    expect(part.filter(Boolean).length).toBeGreaterThan(full / 4);
    expect(part.filter(Boolean).length).toBeLessThan((3 * full) / 4);
    expect(tall.some(Boolean)).toBe(false);
    expect(late).toEqual(early);
    expect(back).toEqual(early);
  } finally {
    await browser.close();
  }
});
