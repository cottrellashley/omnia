import { beforeAll, describe, expect, test } from 'vitest';
import { type TileEntry, tilesByKey } from '../../contract/directory.ts';
import { nameAt } from '../../contract/pages.ts';
import { holesInCover } from '../../cook/cover/proof.ts';
import { directoryOn } from '../../cook/directory/reader.ts';
import { randomWholes } from '../random.ts';
import { type Cooked, cooked, copyOf, entriesAt, smallWorld } from './cooked.ts';
import { holdPlaces } from './places.ts';

/*
 * The small world with a second island, and with its first one on a raft. By the year 2000 the raft has gone back by 70
 * degrees in 800 years, while the island on it grew. No plate carries the second, which keeps its shape.
 */
const ISLES = {
  'detail: 200': `detail: 200
plates: [{ name: raft, pole: [60, 40], turns: [{ date: 1200, by: 70 }, { date: 2000, by: 0 }] }]`,
  '[{ outline: [[11, 11], [13, 11], [13, 13], [11, 13]] }]': `
          - { plate: raft, outline: [[11, 11], [13, 11], [13, 13], [11, 13]] }
          - { plate: none, outline: [[40, -5], [42, -5], [42, -3], [40, -3]] }`,
  '[{ outline: [[11, 11], [13.1, 11], [13.1, 13.1], [11, 13.1]] }]': `
          - { plate: raft, outline: [[11, 11], [14, 11], [14, 14], [11, 14]] }
          - { plate: none, outline: [[40, -5], [42, -5], [42, -3], [40, -3]] }`,
  'ground: [12, 12] }\nrank': 'ground: [12, 12], plate: raft }\nrank',
};

describe('what lies on a plate, and what lies on none, in one layer that grows', () => {
  let world: Cooked;
  beforeAll(async () => {
    world = await cooked(smallWorld(ISLES));
  });

  test('is found where the plate has carried it, at any date', async () => {
    const { besideAnOutline, betweenTwoKeys } = await holdPlaces(world, randomWholes(53n), 500);
    expect(besideAnOutline).toBeGreaterThan(150);
    expect(betweenTwoKeys).toBeGreaterThan(100);
  });

  test('has tiles of its own, with only the keys that its own outlines need', async () => {
    const [entry] = await entriesAt(world.directory, { holds: 'thing', of: 'block:small/globe' });
    const { carriers } = entry?.way.at(-1)?.maps[0]?.layers[0] ?? { carriers: [] };
    expect(carriers.map(({ plate }) => plate)).toEqual(['raft', 'none']);
    const told = await entriesAt(world.directory, {
      holds: 'tiles',
      of: 'block:small/globe',
      part: 'ground',
      tile: { face: 0, level: 0, x: 0, y: 0 },
    });
    const pagesOf = (plate: string) => {
      const find = tilesByKey(told);
      const tile = { face: 0, level: 0, x: 0, y: 0 };
      const { cuts } = find({ layer: 'land', plate, tile, halved: 0 }) as TileEntry;
      return cuts.map((cut) => ('page' in cut ? cut.page : Object.keys(cut).at(-1)));
    };
    // The island on the raft grows, and the other has one page from its first key on.
    expect(new Set(pagesOf('raft')).size).toBeGreaterThan(3);
    expect(pagesOf('none')).toEqual(['nothing', expect.stringMatching(/^[\da-f]{32}$/)]);
  });

  test('is missed for each plate by itself, and for no plate, where the directory lacks a page', async () => {
    const { release } = world.directory;
    const tile = { face: 0, level: 0, x: 0, y: 0 };
    const shelf = copyOf(world.shelf);
    shelf.take(await nameAt({ holds: 'tiles', of: 'block:small/globe', part: 'ground', tile, release }));
    const holes = await holesInCover(world.block, directoryOn(shelf, release));
    const layers = holes.map(({ said }) => said.match(/at level \d.*, (layer .*): The directory/)?.[1]);
    // The page of a face speaks of three levels.
    expect(layers.toSorted()).toEqual([
      ...Array(3).fill('layer "land"'),
      ...Array(3).fill('layer "land" on the plate "raft"'),
    ]);
  });

  test('a page leaves out the word for no plate, and is found with it and without', () => {
    const tile = { face: 0, level: 0, x: 0, y: 0 };
    const [from, end] = [
      { day: 0, nanoseconds: 0 },
      { day: 9, nanoseconds: 0 },
    ];
    const entry = { layer: 'land', tile, halved: 0, cuts: [{ from, nothing: true as const }], end };
    const find = tilesByKey([entry, { ...entry, plate: 'raft' }]);
    const key = { layer: 'land', tile, halved: 0 };
    expect(find(key)).toBe(entry);
    expect(find({ ...key, plate: 'none' })).toBe(entry);
    expect(find({ ...key, plate: 'raft' })).toEqual({ ...entry, plate: 'raft' });
    expect(find({ ...key, plate: 'another' })).toBeUndefined();
  });
});
