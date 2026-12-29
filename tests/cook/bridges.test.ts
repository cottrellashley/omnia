import { beforeAll, describe, expect, test } from 'vitest';
import type { Bridge } from '../../contract/bridges.ts';
import { stepOfSize } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { Offset } from '../../contract/plane.ts';
import { compareDates } from '../../contract/time/dates.ts';
import { ballUnder } from '../../cook/block.ts';
import { bridgesOn } from '../../cook/ground/bridges.ts';
import { stretchOf } from '../../cook/map/keys.ts';
import { madeOfBridge } from '../../kit/templates/bridge/faces.ts';
import { bridgeAt } from '../../kit/templates/bridge/packed.ts';
import { highOf, type StretchOfBridge } from '../../kit/templates/bridge/stretch.ts';
import { dressIn } from '../../kit/templates/building/dress.ts';
import { coverAt } from '../../kit/templates/cover/packed.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked, noMemory } from './cooked.ts';
import { type Laid, laidIn, lyingOf } from './laid.ts';
import { type RowOnPage, rowsOnPages } from './on-pages.ts';

/* The bridges on a piece of ground, from the recipe onto the pages, read back as the engine will read them. */

interface OnPage extends RowOnPage {
  readonly stretch: StretchOfBridge;
}

const apart = (one: Offset, other: Offset) => Math.hypot(one[0] - other[0], one[1] - other[1]);

describe.each(WORLDS)('the bridges of the town in world %s', { timeout: 60_000 }, (name) => {
  const world = coarser(tinyWorld(name), 16);
  let whole: Cooked;
  let laid: Laid;
  let rows: readonly RowOnPage[];
  let pages: readonly OnPage[];
  let bridge: Bridge;

  beforeAll(async () => {
    whole = await cooked(world);
    laid = laidIn(whole.block)[0] as Laid;
    rows = await rowsOnPages(whole, [...laid.middle], laid.radius);
    pages = rows
      .filter(({ isBridge }) => isBridge)
      .map((row) => ({ ...row, stretch: bridgeAt(row.shape.bytes, row.shape.begins) }))
      .sort((one, other) => one.stretch.begins - other.stretch.begins);
    bridge = laid.ground.bridges[0] as Bridge;
  });

  /** Where a place of a stretch lies on the sheet of its ground. */
  function onSheet({ at, ahead: [east, north] }: OnPage, [right, further]: Offset): Offset {
    return [at[0] + right * north + further * east, at[1] - right * east + further * north];
  }

  /** The corners between which a stretch lies, on the sheet, and how far along the bridge each of them is. */
  function ownCorners(page: OnPage) {
    const { corners, own, begins } = page.stretch;
    let along = begins;
    const all = corners.map(({ at, ...rest }, which) => {
      const before = corners[which - 1];
      if (before) along += apart(before.at, at);
      return { ...rest, at: onSheet(page, at), along };
    });
    return all.slice(own[0], own[1] + 1);
  }

  test('are there in stretches that join, from the one end to the other', () => {
    expect(laid.ground.bridges).toHaveLength(1);
    expect(pages.length).toBeGreaterThan(0);
    let before: { at: Offset; along: number } | undefined;
    for (const page of pages) {
      const own = ownCorners(page);
      const [first, last] = [own[0], own.at(-1)] as [(typeof own)[number], (typeof own)[number]];
      const begins = before ?? { at: bridge.along[0]?.at as Offset, along: 0 };
      expect(apart(first.at, begins.at)).toBeLessThan(0.1);
      expect(Math.abs(first.along - begins.along)).toBeLessThan(0.2);
      expect(last.along - first.along).toBeLessThan(360);
      before = last;
    }
    expect(apart(before?.at as Offset, bridge.along.at(-1)?.at as Offset)).toBeLessThan(0.1);
  });

  test('lie as high as the recipe says, over the ground of the town', () => {
    const { heightAt } = lyingOf(laid);
    const corners = pages.flatMap((page) => ownCorners(page).map((one) => ({ ...one, foot: page.height })));
    for (const { at, height } of bridge.along) {
      const there = corners.filter((corner) => apart(corner.at, at) < 0.1);
      expect(there.length).toBeGreaterThan(0);
      for (const { up, foot } of there) expect(Math.abs(foot + up - height)).toBeLessThan(0.1);
    }
    for (const { at, ground, foot } of corners) {
      expect(Math.abs(foot + ground - heightAt(at))).toBeLessThan(0.1);
    }
  });

  test('come and go with the bridge, and all their stretches come out together', () => {
    const { from, to } = stretchOf(bridge.life as NonNullable<Bridge['life']>, world.release.present);
    const lowest = Math.min(
      ...pages.flatMap((page) => ownCorners(page).map(({ ground }) => page.height + ground)),
    );
    const top = Math.max(
      ...bridge.along.flatMap(({ height, tower, arch }) => [height, tower ?? 0, arch ?? 0]),
    );
    for (const page of pages) {
      expect(page.from).toEqual(from);
      if (page.to) expect(page.to).toEqual(to);
      expect(Math.abs(page.size - stepOfSize(Math.max(bridge.width, top - lowest)))).toBeLessThanOrEqual(1);
      expect(page.sure).toBe('made up');
      expect(dressIn(page.own)).toEqual(dressIn((pages[0] as OnPage).own));
    }
  });

  test('have each of their towers once, and each reaches up to its top', () => {
    const towers = bridge.along.flatMap(({ tower }) => (tower === undefined ? [] : [tower]));
    const stood = pages.flatMap(({ stretch, height }) => stretch.stood.map(({ top }) => top + height));
    expect(stood.map((top) => Math.round(top * 8) / 8)).toEqual(towers);
  });

  test('hang from cables that touch the tops of the towers, and sag nearly down to the deck between them', () => {
    const main = pages.flatMap(({ stretch, height }) => {
      return stretch.held.filter(({ by }) => by === 'cables').map((held) => ({ held, height }));
    });
    // The bridge of the other world has an arch and no tower.
    expect(main.length > 0).toBe(name === 'one');
    const [between] = main.filter(({ held: { highs } }) => highs[0] === highs[2]);
    if (!between) return;
    const { held, height } = between;
    const along = (at: number) => highOf(held, at) + height;
    expect(along(held.from)).toBeCloseTo(53, 0);
    expect(along(held.to)).toBeCloseTo(53, 0);
    expect(Math.abs(along((held.from + held.to) / 2) - 38.2 - 2.5)).toBeLessThan(0.2);
  });

  test('are held by an arch through its highest point, and posts stand beside it', () => {
    const arches = pages.flatMap(({ stretch, height }) => {
      return stretch.held.filter(({ by }) => by === 'arch').map(({ highs }) => highs[1] + height);
    });
    if (name === 'one') return expect(arches).toEqual([]);
    expect(arches.length).toBeGreaterThan(0);
    for (const high of arches) expect(Math.abs(high - 21)).toBeLessThan(0.1);
    const { faces } = madeOfBridge((pages[0] as OnPage).stretch);
    expect(faces.filter(({ sort }) => sort === 'beam').length).toBeGreaterThan(20);
  });

  test('reach no further than the cook says of each of them', async () => {
    const { block } = whole;
    const ball = ballUnder(block, laid.ground.of)?.of as Id;
    const all = (await bridgesOn(block, ball, noMemory())).flatMap(({ value }) => value.standing);
    expect(all).toHaveLength(pages.length);
    for (const { shape, reach } of all) {
      const { faces, rods } = madeOfBridge(bridgeAt((shape as { bytes: Uint8Array }).bytes, 0));
      expect(shape).toMatchObject({ faces: faces.length + rods.length });
      const corners = [
        ...faces.flatMap(({ corners }) => corners),
        ...rods.flatMap(({ from, to }) => [from, to]),
      ];
      expect(Math.max(...corners.map((corner) => Math.hypot(...corner)))).toBeLessThanOrEqual(reach);
    }
  });

  test('carry the road in the place of the ground, for as long as they are there', () => {
    // The road of world one goes over its bridge. No way of the other world does.
    if (name !== 'one') return;
    const { start } = bridge.life as NonNullable<Bridge['life']>;
    const middle: Offset = [-172, 14.4];
    const over = rows.filter((row) => {
      if (!row.isCover) return false;
      const { line, width } = coverAt(row.shape.bytes, row.shape.begins);
      if (width === undefined) return false;
      const [east, north] = row.ahead;
      const corners = line.map(
        ([x, y]): Offset => [row.at[0] + x * north + y * east, row.at[1] - x * east + y * north],
      );
      return corners.slice(1).some((to, at) => {
        const from = corners[at] as Offset;
        const long = apart(from, to);
        const along =
          ((middle[0] - from[0]) * (to[0] - from[0]) + (middle[1] - from[1]) * (to[1] - from[1])) / long;
        return along >= 0 && along <= long && Math.abs(apart(from, middle) ** 2 - along ** 2) < 9;
      });
    });
    expect(over).toHaveLength(1);
    expect(compareDates(over[0]?.to ?? world.release.present, start.date)).toBe(0);
  });
});
