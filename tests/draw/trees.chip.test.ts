import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Offset } from '../../contract/plane.ts';
import { TILT } from '../../contract/tilt.ts';
import type { Plan, YearSeen } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import {
  cellsOf,
  changed,
  colourAt,
  type Picture,
  pixelsOn,
  placesIn,
  shadowOf,
  TownFromAbove,
} from './from-above.ts';
import { startBrowser } from './kept.ts';

/*
 * The trees of a town in a picture that looks straight down on them. Two pictures are laid over each other that differ in
 * nothing but the date that the chip asks the trees about, so all that differs in them is trees and their shadows.
 */

const PATIENCE = 60_000;

/** What the year does to all that grows, on its best day and on its poorest. */
const SUMMER: YearSeen = { leaves: 1, turned: 0, young: 0, withered: 0 };
const WINTER: YearSeen = { leaves: 0, turned: 1, young: 0, withered: 1 };

/** The same picture in the same light, as if the year had come so far. */
function inYear(plan: Plan, year: YearSeen): Plan {
  return { ...plan, stays: plan.stays.map((stays) => ({ ...stays, year })) };
}

let browser: PinnedBrowser;
let town: TownFromAbove;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  town = await TownFromAbove.open(browser);
}, PATIENCE);
afterAll(() => browser?.close());

/** Every tree of one sort that was never felled: how far east and north it stands, how high it is and how wide. */
function standingIn(name: string) {
  const crowd = town.laid.ground.crowds.find((crowd) => crowd.name === name);
  return (crowd?.groups ?? []).flatMap((group) => ('stand' in group && !group.life?.end ? group.stand : []));
}

describe('trees', { timeout: PATIENCE }, () => {
  test('are drawn where they stand, in the years that they stand there, and nothing else changes', async () => {
    const group = town.laid.ground.crowds
      .flatMap(({ groups }) => groups)
      .find((group) => 'stand' in group && group.life?.end);
    if (!group || !('stand' in group) || !group.life?.end)
      throw new Error('No trees of this world are ever felled.');
    const [first] = group.stand;
    if (!first) throw new Error('This group is empty.');
    const middle: Offset = [first[0], first[1]];
    const felled = group.life.end.date;
    const noon = town.noonOf(felled.day - 40, middle);
    const plan = town.planAt(middle, noon);
    const later = town.planAt(middle, { ...noon, day: felled.day + 40 });
    expect(plan.stays.flatMap(({ pages }) => pages).length).toBeGreaterThan(0);
    // Of the later date only what the chip asks the trees about. Each date counts their places from another one near the
    // middle of the picture, and a software chip puts every corner on a sixteenth of a pixel. So leaves would show anew.
    const askedLater = plan.stays.map((stays, at) => ({
      ...stays,
      pages: stays.pages.map((page, nth) => {
        const { page: name, now, reached } = later.stays[at]?.pages[nth] ?? page;
        expect(name).toBe(page.page);
        return { ...page, now, reached };
      }),
    }));
    const [grown, bare] = [await town.pictureOf(plan), await town.pictureOf({ ...plan, stays: askedLater })];

    const places = changed(grown, bare, middle);
    // Seen from right above, a crown covers its circle. The leaves at its rim leave some of it open.
    for (const [east, north, , wide] of group.stand) {
      const inside = places.filter(([x, y]) => Math.hypot(x - east, y - north) < wide / 2);
      expect(inside.length).toBeGreaterThan(0.5 * pixelsOn((Math.PI / 4) * wide * wide));
      const [red = 0, green = 0, blue = 0] = colourAt(grown, [east, north], middle);
      expect(green).toBeGreaterThan(red);
      expect(green).toBeGreaterThan(blue);
    }
    // All else that differs is their shadows. With them the lamp has less to look at, so its picture is laid out anew, and a
    // few pixels at the rims of other shadows change with that.
    const long = shadowOf(plan);
    expect(long).toBeLessThan(4);
    const far = places.filter(([x, y]) => {
      return group.stand.every(([east, north, high, wide]) => {
        return Math.hypot(x - east, y - north) > wide / 2 + long * high + 1;
      });
    });
    expect(far.length).toBeLessThan(0.002 * placesIn(middle).length);
  });

  test('lose one leaf after the other in autumn, and one tree does so before another', async () => {
    const trees = standingIn('trees');
    const middle: Offset = [100, 100];
    const plan = town.planAt(middle, town.noonOf(9000, middle));
    const near = trees.filter(
      ([east, north]) => Math.abs(east - middle[0]) < 50 && Math.abs(north - middle[1]) < 40,
    );
    expect(near.length).toBeGreaterThan(5);
    const bare = await town.pictureOf(inYear(plan, { ...SUMMER, leaves: 0 }));
    /** How much of each crown is still covered by leaves, beside its circle. */
    const leftAt = async (leaves: number) => {
      const places = changed(await town.pictureOf(inYear(plan, { ...SUMMER, leaves })), bare, middle);
      return near.map(([east, north, , wide]) => {
        const inside = places.filter(([x, y]) => Math.hypot(x - east, y - north) < wide / 2);
        return inside.length / pixelsOn((Math.PI / 4) * wide * wide);
      });
    };
    const left = [];
    for (const leaves of [1, 0.75, 0.5, 0.25]) left.push(await leftAt(leaves));
    for (const [step, now] of left.entries()) {
      for (const [tree, share] of now.entries()) {
        // Where a leaf has just fallen, the shaded ground behind it may look less like that of the bare tree than the leaf did.
        const pixel = 1 / pixelsOn((Math.PI / 4) * (near[tree]?.[3] ?? 0) ** 2);
        expect(share).toBeLessThanOrEqual((left[step - 1]?.[tree] ?? 1) + pixel);
      }
    }
    const [all, , half] = left as [number[], number[], number[]];
    expect(Math.min(...all)).toBeGreaterThan(0.5);
    expect(Math.max(...half) - Math.min(...half)).toBeGreaterThan(0.3);
  });

  test('stand bare in winter on a lawn of straw', async () => {
    const middle: Offset = [104, 100];
    const plan = town.planAt(middle, town.noonOf(9000, middle));
    const [summer, winter] = [
      await town.pictureOf(inYear(plan, SUMMER)),
      await town.pictureOf(inYear(plan, WINTER)),
    ];
    const lawn: Offset = [112, 100];
    const [green, straw] = [colourAt(summer, lawn, middle), colourAt(winter, lawn, middle)];
    const isGreen = ([red = 0, green = 0]: readonly number[]) => green > red;
    expect([green, straw].map(isGreen)).toEqual([true, false]);
    /** How much of the circle of a crown has the colour of the lawn round it. */
    const openIn = (picture: Picture, of: readonly number[], [x, y, , wide]: readonly number[]) => {
      const inside = placesIn(middle).filter(([east, north]) => {
        return Math.hypot(east - (x ?? 0), north - (y ?? 0)) < 0.4 * (wide ?? 0);
      });
      const open = inside.filter((place) => {
        return colourAt(picture, place, middle).every((part, at) => Math.abs(part - (of[at] ?? 0)) < 24);
      });
      return open.length / inside.length;
    };
    const near = standingIn('trees').filter(
      ([x, y]) => Math.abs(x - middle[0]) < 50 && Math.abs(y - middle[1]) < 38,
    );
    expect(near.length).toBeGreaterThan(5);
    for (const tree of near) {
      // Leaves hide nearly all of the lawn under them. Twigs let more than half of it through, and still cover the rest.
      expect(openIn(summer, green, tree)).toBeLessThan(0.1);
      const open = openIn(winter, straw, tree);
      expect(open).toBeGreaterThan(0.45);
      expect(open).toBeLessThan(0.8);
    }
  });

  test('that run to a point keep their needles', async () => {
    const firs = standingIn('firs');
    const [[east, north] = [0, 0]] = firs;
    const middle: Offset = [east, north];
    const plan = town.planAt(middle, town.noonOf(9000, middle));
    const [summer, winter] = [
      await town.pictureOf(inYear(plan, SUMMER)),
      await town.pictureOf(inYear(plan, WINTER)),
    ];
    const places = changed(summer, winter, middle);
    for (const [x, y, , wide] of firs) {
      // At its rim the ink of a crown lies on the ground.
      const inside = places.filter((place) => Math.hypot(place[0] - x, place[1] - y) < 0.3 * wide);
      expect(inside.length).toBeLessThan(0.03 * pixelsOn(Math.PI * (0.3 * wide) ** 2));
    }
  });

  test('darken nothing but what lies in their shadow, however deep the land is beside them', async () => {
    const middle: Offset = [52, 0];
    const lonely = await TownFromAbove.open(browser, (world) => {
      const parts = world.parts.map((part) => {
        if (part.kind !== 'ground') return part;
        const tree = { stand: [[52, 0, 5, 4]] as const };
        return {
          ...part,
          buildings: [],
          bridges: [],
          crowds: [{ name: 'tree', look: 'broadleaf', groups: [tree] }],
        };
      });
      return { ...world, parts } as typeof world;
    });
    const plan = lonely.planAt(middle, lonely.noonOf(9000, middle), 24, 2);
    const [grown, bare] = [await lonely.pictureOf(plan), await lonely.pictureOf({ ...plan, stays: [] })];
    const places = changed(grown, bare, middle);
    expect(places.length).toBeGreaterThan(1000);
    expect(places.length).toBeLessThan(0.08 * placesIn(middle).length);
  });

  test.each([
    ['their leaves', SUMMER, 32],
    // Bare wood is much darker than the lawn that is seen between it, so a twig more counts for more.
    ['their twigs once they are bare', WINTER, 40],
  ])('go over into %s without a jump', async (_, year, most) => {
    const group = town.laid.ground.crowds.flatMap(({ groups }) => groups).find((group) => 'stand' in group);
    const [tree] = group && 'stand' in group ? group.stand : [];
    if (!tree) throw new Error('This world has no trees.');
    const [east, north, high, wide] = tree;
    const at: Offset = [east, north];
    const noon = town.noonOf(group?.life?.start.date.day ?? 9000, at);
    // The middle of the crown, as `grown_of` in `kit/shaders/trees.wgsl` has it.
    const up = high - Math.min(Math.max(high / 3, 0.425 * wide), wide);
    /** The colours of the crown where it is so many pixels wide, in cells that hold the same leaves at every width. */
    const crownAt = async (pixels: number) => {
      const plan = inYear(town.planAt(at, noon, (wide * 300) / pixels, up), year);
      // Crowns are painted for the slant that the eye has close by.
      expect(plan.eye?.tilt).toBe(TILT);
      const picture = await town.pictureOf(plan);
      return cellsOf(picture, (0.6 * pixels) / 300, 6);
    };
    // It is painted as one picture up to 280 pixels, and from 420 on each of its leaves is drawn.
    const [painted, inLeaves] = [await crownAt(270), await crownAt(430)];
    for (const [cell, colour] of painted.entries()) {
      const apart = colour.map((part, nth) => Math.abs(part - (inLeaves[cell]?.[nth] as number)));
      expect(Math.max(...apart), `cell ${cell}`).toBeLessThan(most);
    }
    for (const part of [0, 1, 2]) {
      const [before, after] = [painted, inLeaves].map((cells) => {
        return cells.reduce((sum, colour) => sum + (colour[part] as number), 0) / cells.length;
      }) as [number, number];
      expect(Math.abs(after - before)).toBeLessThan(13);
    }
  });
});
