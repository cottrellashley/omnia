import { describe, expect, test } from 'vitest';
import type { StaysPage } from '../../contract/lives.ts';
import type { PageName, TypicalSet } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { TypicalTowns } from '../../contract/towns.ts';
import { COMES_OUT } from '../../engine/brain/coming.ts';
import { type MadeGround, pagesOfMade } from '../../engine/brain/made-ground.ts';
import { risingIn } from '../../engine/brain/rising.ts';
import type { Standing } from '../../engine/brain/standing.ts';
import type { Known } from '../../engine/plan/known.ts';
import { housesOnLevels } from '../../kit/templates/typical/sets.ts';
import limits from '../../limits/limits.json' with { type: 'json' };

/*
 * From furthest up a block stands in for some rows, from nearer by a row for its houses, and at last each house for itself.
 * So a row is waited for by its block, and waits for its houses. The pages come late here, in any order.
 */

const RADIUS = 6_371_000;
const HOUSE = 6;
const [ROW, BLOCK] = [4 * HOUSE, 8 * HOUSE] as const;

const tileOn = (level: number): Tile => ({ face: 0, level, x: 0, y: 0 });

function pageOf(name: string, tile: Tile, largest: number, standsFor?: number): StaysPage {
  const page = { page: name, tile, largest, models: [], ...(standsFor !== undefined && { standsFor }) };
  return page as unknown as StaysPage;
}

const block = pageOf('a block', tileOn(12), BLOCK, 1.5 * ROW);
const row = pageOf('a row', tileOn(13), ROW, 1.5 * HOUSE);
const houses = pageOf('its houses', tileOn(15), HOUSE);
const elsewhere = pageOf('a row elsewhere', { ...tileOn(13), x: 7 }, ROW, 1.5 * HOUSE);
const ALL = [block, row, houses, elsewhere];

/**
 * How far one of them is sunk where whatever is `seenFrom` metres large begins to come out. In the picture before none was.
 * The others say for how many seconds they have been here. Those that are not named were here all along.
 */
function sunkIn(seenFrom: number, page: StaysPage, here: Readonly<Record<string, number>> = {}) {
  const late = new Map(Object.entries(here).filter(([, held]) => held > 0)) as ReadonlyMap<PageName, number>;
  const stays = (name: PageName) => (here[name] === 0 ? undefined : {});
  const gone = new Map(ALL.map(({ page }) => [page, 0]));
  const standing = { lives: { radius: RADIUS }, seenFrom } as Standing;
  return risingIn({ stays, late, gone } as unknown as Known, standing, ALL, seenFrom)(page);
}

describe('what stands in for others that stand in for others themselves', () => {
  test('goes by the width of the picture where all of them are here', () => {
    expect(sunkIn(0.75 * ROW, block).sunk).toBe(0);
    expect(sunkIn(0.6 * ROW, block).sunk).toBeCloseTo(0.5);
    expect(sunkIn(0.5 * ROW, block).sunk).toBe(1);
    expect(sunkIn(0.75 * HOUSE, row).sunk).toBe(0);
    expect(sunkIn(HOUSE / 2, row).sunk).toBe(1);
  });

  test('waits until those are out, however late their page comes', () => {
    const narrow = 0.55 * ROW;
    const [begun, over] = [COMES_OUT / 2, 2 * COMES_OUT];
    expect(sunkIn(narrow, block).sunk).toBeGreaterThan(0.5);
    expect(sunkIn(narrow, block, { [row.page]: 0 })).toMatchObject({ sunk: 0, isMoving: false });
    expect(sunkIn(narrow, block, { [row.page]: begun })).toMatchObject({ sunk: 0, isMoving: true });
    expect(sunkIn(narrow, block, { [row.page]: over })).toEqual(sunkIn(narrow, block));
  });

  test('waits neither for what lies elsewhere, nor for what stands in for itself', () => {
    const narrow = 0.55 * ROW;
    expect(sunkIn(narrow, block, { [elsewhere.page]: 0, [houses.page]: 0 })).toEqual(sunkIn(narrow, block));
    const narrower = 0.55 * HOUSE;
    expect(sunkIn(narrower, row, { [block.page]: 0 })).toEqual(sunkIn(narrower, row));
    expect(sunkIn(narrower, row, { [houses.page]: 0 }).sunk).toBe(0);
  });
});

/** How large something has to be to come out, in widths. */
const LARGE = limits.pictures.standing.fromPixels / limits.pictures.size.highPixels;

/** About how many tiles of a level a picture shows that is so many metres wide, where its window is so many times as long. */
function tilesShown(width: number, level: number, long: number): number {
  const across = width / ((RADIUS * Math.PI) / 2 / 2 ** level);
  return (across + 2) * (long * Math.SQRT2 * across + 2);
}

describe('the steps on the way down into a made town', () => {
  const houses = housesOnLevels({ towns: {} as TypicalTowns }, RADIUS);
  const ground = {
    rules: { levels: { covers: [], crowds: [], houses } },
    pageFor: (_: string, { level }: Tile) => `level ${level}` as PageName,
    isSettled: () => true,
    before: () => undefined,
  } as unknown as MadeGround;
  const known = { stays: () => ({}) } as unknown as Known;

  /** How far each step is out of the ground, by its level: by its size, and by how far it has gone for the next one. */
  function outAt(width: number, long: number, most: number): ReadonlyMap<number, number> {
    const seenFrom = LARGE * width;
    const tilesOf = (_: string, { level }: TypicalSet) => {
      return tilesShown(width, level, long) > most ? undefined : [tileOn(level)];
    };
    const pages = pagesOfMade(known, ground, seenFrom, tilesOf);
    const rising = risingIn(known, { lives: { radius: RADIUS }, seenFrom } as Standing, pages, seenFrom);
    return new Map(
      pages.map((page) => {
        const bySize = Math.min(1, Math.max(0, page.largest / seenFrom - 1));
        return [page.tile.level, bySize * (1 - rising(page).sunk)];
      }),
    );
  }

  test.for([
    ['a desk', 1.6, 96],
    ['a phone', 2.16, 96],
    ['a very wide window', 3.5, 96],
    ['a picture that may show only a few tiles', 1.6, 30],
  ] as const)('leave no gap on %s', ([, long, most]) => {
    const met = new Set<number>();
    for (let width = 12_000; width > 100; width /= 1.01) {
      const out = outAt(width, long, most);
      for (const [level, own] of out) if (own === 1) met.add(level);
      if (met.size > 0) expect(Math.max(...out.values()), `${width} m wide`).toBeGreaterThan(0.55);
    }
    expect(met.size).toBe(houses.length);
  });
});
