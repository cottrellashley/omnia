import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import {
  type ContentHeader,
  contentHeader,
  type DirectoryHeader,
  directoryHeader,
  hashOf,
  nameAt,
  type PageAddress,
  pageName,
  tileOver,
  tilesUnder,
} from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { type Reader, read } from '../../contract/reading.ts';
import { TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { tilesSeen } from '../oracles/tiles.ts';
import { randomWholes } from '../random.ts';
import { above } from '../sights.ts';

const HASH = '0123456789abcdef'.repeat(2);
const TILE = { face: 4, level: 6, x: 61, y: 10 };

const TILES: PageAddress = {
  release: 'up',
  holds: 'tiles',
  of: 'block:up/ball',
  part: 'map',
  tile: { face: 4, level: 4, x: 15, y: 2 },
};

const CONTENT: readonly ContentHeader[] = [
  {
    contract: 0,
    holds: 'tile',
    of: 'block:up/ball',
    part: 'map',
    layer: 'land',
    plate: 'north',
    tile: TILE,
  },
  { contract: 0, holds: 'outsides', of: 'block:up/all', entries: 3, grids: 12 },
  { contract: 0, holds: 'looks', of: 'block:up/ball', part: 'map', entries: 12, grids: 40 },
  { contract: 0, holds: 'outlines', of: 'block:up/ball', part: 'map', entries: 2 },
  { contract: 0, holds: 'climate', of: 'block:up/ball', entries: 28 },
  {
    contract: 0,
    holds: 'known ground',
    of: 'block:up/ball',
    across: { kinds: 720, used: 360, climate: 180 },
  },
  {
    contract: 0,
    holds: 'stays',
    of: 'block:up/ball',
    plate: 'none',
    tile: TILE,
    entries: 512,
    dates: 700,
    first: -90_000,
    base: -430,
    models: [HASH],
    shapes: 0,
  },
  { contract: 0, holds: 'catalogue', of: 'block:up/all', entries: 5000 },
];

const DIRECTORY: DirectoryHeader = { contract: 0, address: TILES, hash: HASH, entries: 41 };

test('the head of a page comes back as it was written', () => {
  const written = <Value>(value: Value): unknown => JSON.parse(JSON.stringify(value));
  for (const head of CONTENT) expect(read(contentHeader, written(head))).toEqual({ value: head });
  expect(read(directoryHeader, written(DIRECTORY))).toEqual({ value: DIRECTORY });
});

test('a head of another version is refused by its version, and by nothing else that is strange in it', () => {
  const said = [
    '"contract" is 1. This code reads version 0 of the contract. Cook the page again.',
    '"contract" is missing. This code reads version 0 of the contract. Cook the page again.',
  ];
  for (const reader of [contentHeader, directoryHeader] as readonly Reader<unknown>[]) {
    for (const [at, head] of [{ contract: 1, holds: 'sounds', notes: 7 }, { holds: 'tile' }].entries()) {
      expect(read(reader, head).faults).toEqual([{ path: ['contract'], said: said[at] }]);
    }
    for (const strange of [null, undefined, 7, 'page', []]) {
      expect(read(reader, strange).faults).toHaveLength(1);
    }
  }
});

/** What everybody else works out for the hash of some words. A name is the first half of it. */
function firstHalf(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 32);
}

test('the hash of some bytes is the first half of the one that everybody else works out', async () => {
  const name = await hashOf(new TextEncoder().encode('Omnia'));
  expect(name).toBe(firstHalf('Omnia'));
  expect(read(pageName, name)).toEqual({ value: name });
});

test('an address always gives the same name, and two addresses never share one', async () => {
  const others: PageAddress[] = [
    { ...TILES, release: 'down' },
    { ...TILES, holds: 'thing' },
    { ...TILES, of: 'block:up/ball2' },
    { ...TILES, part: 'map2' },
    { ...TILES, tile: { face: 5, level: 4, x: 15, y: 2 } },
    { ...TILES, tile: { face: 4, level: 8, x: 15, y: 2 } },
    { ...TILES, tile: { face: 4, level: 4, x: 14, y: 2 } },
    { ...TILES, tile: { face: 4, level: 4, x: 15, y: 3 } },
    { ...TILES, tile: { face: 4, level: 4, x: 2, y: 15 } },
    { release: 'up', holds: 'tiles', of: 'block:up/ball', part: 'map' },
    { release: 'up', holds: 'root' },
    { release: 'up', holds: 'times' },
    { release: 'up', holds: 'times', piece: 1 },
    { release: 'up', holds: 'names' },
    { ...TILES, holds: 'lives' },
    { ...TILES, holds: 'lives', piece: 1 },
  ];
  const names = await Promise.all([TILES, ...others].map(nameAt));
  expect(new Set(names).size).toBe(names.length);
  expect(await nameAt({ ...TILES })).toBe(names[0]);
  // The name of a page is where it lies, so this one can never change.
  expect(await nameAt({ release: 'up', holds: 'root' })).toBe(firstHalf('["up","root","","",[],0]'));
});

/** Every tile of a level on one face. */
function tilesOf(level: number): Tile[] {
  const across = 2 ** level;
  return Array.from({ length: across ** 2 }, (_, at) => {
    return { face: 2, level, x: at % across, y: Math.floor(at / across) };
  });
}

const wordOf = ({ level, x, y }: Tile) => `${level}: ${x} ${y}`;

test('a page of the directory speaks of the 16 tiles two levels below its own, and that of a face of the face too', () => {
  const spokenOf = (level: number) => Map.groupBy(tilesOf(level).map(tileOver), wordOf);
  for (const level of [0, 1, 2]) expect([...spokenOf(level).keys()]).toEqual(['0: 0 0']);
  for (const level of [3, 4, 5]) {
    const pages = [...spokenOf(level)];
    expect(pages).toHaveLength(4 ** (level - 2));
    for (const [page, tiles] of pages) {
      expect(page).toMatch(`${level - 2}: `);
      expect(tiles).toHaveLength(16);
    }
  }
  expect(tileOver(TILE)).toEqual(TILES.tile);
  expect(tileOver({ face: 1, level: 30, x: 2 ** 30 - 1, y: 0 })).toEqual({
    face: 1,
    level: 28,
    x: 2 ** 28 - 1,
    y: 0,
  });
});

test('the tiles that a page speaks of are those that lead back to it, and no others', () => {
  const pages = Map.groupBy([0, 1, 2, 3, 4, 5].flatMap(tilesOf), (tile) => wordOf(tileOver(tile)));
  for (const over of [0, 1, 2, 3].flatMap(tilesOf)) {
    expect(tilesUnder(over).map(wordOf).sort()).toEqual(pages.get(wordOf(over))?.map(wordOf).sort());
  }
  // The coarsest come first, so whoever goes through them finds each tile before its quarters.
  expect(tilesUnder({ face: 4, level: 0, x: 0, y: 0 }).slice(0, 3)).toEqual([
    { face: 4, level: 0, x: 0, y: 0 },
    { face: 4, level: 1, x: 0, y: 0 },
    { face: 4, level: 1, x: 1, y: 0 },
  ]);
});

test('a picture needs few pages of the directory for one level, however the eye leans and is turned', () => {
  const { atMostPages, widthPixels, heightPixels } = limits.line.directory;
  const random = randomWholes(8n);
  const share = () => random(0, 1_000_001) / 1_000_000;
  const counts = Array.from({ length: 600 }, (_, at) => {
    const level = 3 + (at % 17);
    // A pixel of the picture is one to two of this level across. Beyond that a coarser level serves.
    const pixel = (Math.PI / 2 / 2 ** level / TILE_PIXELS) * (1 + share());
    const place: Pair = [360 * share() - 180, (180 / Math.PI) * Math.asin(2 * share() - 1)];
    const [across, high] = [(widthPixels / 2) * pixel, (heightPixels / 2) * pixel];
    const tiles = tilesSeen(above(place, across, high, at % 2 === 0 ? 45 : 0, 360 * share()), level);
    return new Set(tiles.map((tile) => JSON.stringify(tileOver(tile)))).size;
  });
  expect(Math.max(...counts)).toBeLessThanOrEqual(atMostPages);
});
