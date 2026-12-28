import { describe, expect, test } from 'vitest';
import { type Ground, type Heights, heightAt } from '../../contract/ground.ts';
import {
  ACROSS_HEIGHTS,
  apartAt,
  type HeightsOfTile,
  heightIn,
  SQUARES,
  stepUp,
} from '../../contract/heights.ts';
import type { HeightsLevels } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt, type Offset, wayTo } from '../../contract/plane.ts';
import { directionIn, pixelAt } from '../../contract/tiles.ts';
import { blockOf } from '../../cook/block.ts';
import {
  drawHeights,
  drawnHeights,
  levelsOfHeights,
  rangeOf,
  reliefOf,
} from '../../cook/ground/heights.ts';
import { wordOf } from '../../cook/map/entries.ts';
import { type Shelf, shelfInMemory } from '../../cook/shelf.ts';
import { gatherCrew } from '../../cook/work/crew.ts';
import { rememberedBy } from '../../cook/work/record.ts';
import { heightOf, meanOf } from '../oracles/heights.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { heightsOn, type Laid, laidIn, randomOffset } from './laid.ts';
import { type Random, spotUnder } from './shapes.ts';

/* The heights of a piece of ground on its tiles, held against its recipe on the flat sheet. */

/** How near to the truth a height is read, as a share of a pixel of the level that it is read from. */
const NEAR = 1 / 8;

/** The tiles of a ground, by their names in one word, each opened from its page. */
async function tilesOf({ block, ground }: Laid): Promise<{
  tiles: ReadonlyMap<string, HeightsOfTile>;
  shelf: Shelf;
}> {
  const shelf = shelfInMemory();
  const levels = await drawnHeights(block, ground, rememberedBy(gatherCrew(1), shelf, undefined));
  const tiles = new Map<string, HeightsOfTile>();
  for (const { page, tile } of levels.flatMap(({ drawn }) => drawn.flatMap(({ tiles }) => tiles))) {
    tiles.set(wordOf(tile), await heightsOn(shelf, page));
  }
  return { tiles, shelf };
}

describe.each(WORLDS)('the ground in world %s', (name) => {
  const [laid] = laidIn(blockOf(tinyWorld(name))) as [Laid];
  const { block, ground, middle, flat, radius } = laid;
  const levels = levelsOfHeights(block, ground) as HeightsLevels;
  const compass = compassAt(middle);

  test('at every level it is read as near to the mean of the ground there as that level can show', async () => {
    const random = randomWholes(61n);
    const { tiles } = await tilesOf(laid);
    for (let level = 0; level <= levels.finest; level += 1) {
      const reach = level === levels.finest ? 0 : apartAt(radius, level);
      for (let round = 0; round < 60; round += 1) {
        const at = randomOffset(random, laid);
        const { tile, across, up } = spotUnder(wayTo(compass, at, radius), level);
        const held = tiles.get(wordOf(tile));
        if (!held) throw new Error(`No page holds the heights of ${wordOf(tile)}.`);
        const truth = reach === 0 ? heightOf(ground, flat, at) : meanOf(ground, flat, at, reach);
        expect(Math.abs(heightIn(held, across, up) - truth)).toBeLessThan(NEAR * pixelAt(radius, level));
      }
    }
  });

  test('its finest tiles lie no further apart than the heights that the recipe gives', () => {
    const { apart } = ground.heights as Heights;
    expect(apartAt(radius, levels.finest)).toBeLessThanOrEqual(apart);
    expect(levels.coarsest).toBeLessThanOrEqual(levels.finest);
    // One level before it shows at all, no place of it moves by half a pixel.
    const most = Math.max(...(ground.heights as Heights).rows.flat().map(Math.abs));
    expect(most / pixelAt(radius, levels.coarsest)).toBeGreaterThanOrEqual(1 / 2);
    expect(most / pixelAt(radius, levels.coarsest - 1)).toBeLessThan(1 / 2);
  });

  test('what stands on its relief stands on the ground that its finest tiles show', async () => {
    const random = randomWholes(62n);
    const { tiles } = await tilesOf(laid);
    const relief = reliefOf(block, ground) as Heights;
    for (let round = 0; round < 300; round += 1) {
      const at = randomOffset(random, laid);
      const { tile, across, up } = spotUnder(wayTo(compass, at, radius), levels.finest);
      const shown = heightIn(tiles.get(wordOf(tile)) as HeightsOfTile, across, up);
      expect(Math.abs(heightAt(relief, at) - shown)).toBeLessThan(NEAR * pixelAt(radius, levels.finest));
      expect(shown).toBeLessThanOrEqual(rangeOf(relief).highest + stepUp(radius, levels.finest));
    }
  });
});

/** The middle of a face, the edge between two of them, two corners of the cube, and both poles. */
const MIDDLES: readonly Pair[] = [
  [0.01, 0.02],
  [45, 3],
  [-135, -35.264389682754654],
  [45, 35.264389682754654],
  [17, 90],
  [-60, -90],
];

test('two tiles that meet have the same heights along their edge, also where two and three faces meet', async () => {
  const [{ block, ground, radius }] = laidIn(blockOf(tinyWorld('one'))) as [Laid];
  const { finest: level } = levelsOfHeights(block, ground) as HeightsLevels;
  const heights = reliefOf(block, ground) as Heights;
  const head = { of: ground.of, part: ground.name, reach: ground.across / 2, radius, level, heights };
  const faces: number[] = [];
  for (const middle of MIDDLES) {
    const { drawn, files } = await drawHeights({ ...head, middle });
    const shelf = shelfInMemory(files);
    const known = new Map<string, number[]>();
    for (const { tile, page } of drawn.tiles) {
      const { step, lowest, numbers } = await heightsOn(shelf, page);
      for (const [column, row] of cornersOnEdges()) {
        // The bits of a way from the middle of the globe tell which place it is, whichever tile asks for it.
        const word = directionIn(tile, column / SQUARES, 1 - row / SQUARES).join();
        const height = (lowest + (numbers[(row + 1) * ACROSS_HEIGHTS + column + 1] as number)) * step;
        known.set(word, [...(known.get(word) ?? []), height]);
      }
    }
    const shared = [...known.values()].filter((heights) => heights.length > 1);
    expect(shared.length).toBeGreaterThan(SQUARES);
    expect(Math.max(...shared.flat())).toBeGreaterThan(30);
    for (const heights of shared) expect(new Set(heights).size).toBe(1);
    // Where no other tile has a page beyond an edge, the ground lies there as the ball does.
    for (const heights of known.values()) if (heights.length === 1) expect(heights[0]).toBe(0);
    faces.push(new Set(drawn.tiles.map(({ tile }) => tile.face)).size);
  }
  expect(faces).toEqual([1, 2, 3, 3, 1, 1]);
});

test('a tile has a page where the ground comes, and nowhere else', async () => {
  const [{ ground, radius }] = laidIn(blockOf(tinyWorld('one'))) as [Laid];
  const [reach, level] = [3000, 13];
  const heights: Heights = { apart: apartAt(radius, level), rows: Array(3).fill([0, 0, 0]) };
  for (const middle of MIDDLES) {
    const head = { of: ground.of, part: ground.name, middle, reach, radius, level, heights };
    const { drawn } = await drawHeights(head);
    /** The tiles under places close together, as far as this from the middle. */
    const under = (reach: number) => {
      const steps = [...Array(201).keys()].map((at) => (at / 100 - 1) * reach);
      const places = steps.flatMap((east) => steps.map((north): Offset => [east, north]));
      const inside = places.filter(([east, north]) => Math.hypot(east, north) <= reach);
      const compass = compassAt(middle);
      return new Set(inside.map((at) => wordOf(spotUnder(wayTo(compass, at, radius), level).tile)));
    };
    const words = drawn.tiles.map(({ tile }) => wordOf(tile));
    expect(new Set(words).size).toBe(words.length);
    expect([...under(reach)].filter((word) => !words.includes(word))).toEqual([]);
    const near = under(reach + 5 * heights.apart);
    expect(words.filter((word) => !near.has(word))).toEqual([]);
  }
});

/** The corners of squares that lie on the four edges of a tile: columns from the left, and rows from the top. */
function cornersOnEdges(): [column: number, row: number][] {
  const all = [...Array(SQUARES + 1).keys()];
  const upright = all.flatMap((row): [number, number][] => [
    [0, row],
    [SQUARES, row],
  ]);
  return [
    ...upright,
    ...all.slice(1, -1).flatMap((column): [number, number][] => [
      [column, 0],
      [column, SQUARES],
    ]),
  ];
}

test('a ground without heights lies at the height of its thing, and goes over to the ball all the same', () => {
  const [{ block, ground, flat }] = laidIn(blockOf(tinyWorld('one'))) as [Laid];
  const { heights: _, ...bare } = ground;
  const relief = reliefOf(block, bare) as Heights;
  expect(heightAt(relief, [0, 0])).toBe(flat);
  expect(heightAt(relief, [-0.36 * ground.across, 0])).toBeCloseTo(flat, 9);
  expect(heightAt(relief, [0, 0.55 * ground.across])).toBe(0);
});

test('a ground that lies as flat as the ball has no heights to show', async () => {
  const [{ block, ground }] = laidIn(blockOf(tinyWorld('one'))) as [Laid];
  const level: Ground = { ...ground, heights: { apart: 50, rows: Array(13).fill(Array(13).fill(0.5)) } };
  expect(levelsOfHeights(block, level)).toBeUndefined();
  expect(reliefOf(block, level)).toBeUndefined();
  expect(await drawnHeights(block, level, rememberedBy(gatherCrew(1), shelfInMemory(), undefined))).toEqual(
    [],
  );
});

test('a city with 840,000 heights is cut in a few seconds, and lies as its recipe says', {
  timeout: 20_000,
}, async () => {
  const random = randomWholes(63n);
  const [{ block, ground: town, middle, flat, radius }] = laidIn(blockOf(tinyWorld('one'))) as [Laid];
  const ground: Ground = { ...town, across: 13_000, heights: madeUpHills(random) };
  const laid = { block, ground, middle, flat, radius };
  const { tiles, shelf } = await tilesOf(laid);
  const { finest } = levelsOfHeights(block, ground) as HeightsLevels;
  const compass = compassAt(middle);
  for (let round = 0; round < 2000; round += 1) {
    const at = randomOffset(random, laid);
    const { tile, across, up } = spotUnder(wayTo(compass, at, radius), finest);
    const shown = heightIn(tiles.get(wordOf(tile)) as HeightsOfTile, across, up);
    expect(Math.abs(shown - heightOf(ground, flat, at))).toBeLessThan(NEAR * pixelAt(radius, finest));
  }
  // A picture asks for several of these pages at once, beside those of its cover.
  for (const name of shelf.names()) expect(shelf.bytes(name)).toBeLessThan(8000);
});

/** Hills a kilometre wide, knolls on them, and the small unevenness that whoever measures a ground always finds. */
function madeUpHills(random: Random): Heights {
  const some = (apart: number, most: number): Heights => {
    const count = Math.ceil(14_010 / apart) + 3;
    const row = () => Array.from({ length: count }, () => (random(0, 1001) * most) / 1000);
    return { apart, rows: Array.from({ length: count }, row) };
  };
  const [hills, knolls] = [some(1000, 60), some(150, 6)];
  const rows = Array.from({ length: 934 }, (_, row) => {
    return Array.from({ length: 900 }, (_, column) => {
      const at: Offset = [(column - 449.5) * 15, (466.5 - row) * 15];
      const height = heightAt(hills, at) + heightAt(knolls, at) + random(0, 21) / 100;
      return Math.round(height * 100) / 100;
    });
  });
  return { apart: 15, rows };
}
