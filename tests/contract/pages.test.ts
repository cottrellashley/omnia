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
  type ThingEntry,
  type TileEntry,
  thingEntry,
  tileEntry,
  tileOver,
} from '../../contract/pages.ts';
import { read } from '../../contract/reading.ts';

const HASH = '0123456789abcdef'.repeat(4);
const TILE = { face: 4, level: 6, x: 61, y: 10 };

const TILES: PageAddress = {
  release: 'up',
  holds: 'tiles',
  of: 'block:up/ball',
  part: 'map',
  tile: { face: 4, level: 4, x: 15, y: 2 },
};

const CONTENT: ContentHeader = {
  contract: 0,
  holds: 'tile',
  of: 'block:up/ball',
  part: 'map',
  layer: 'land',
  plate: 'north',
  tile: TILE,
  dates: { from: { day: -900, nanoseconds: 0 }, to: { day: 12, nanoseconds: 5 } },
  notches: [
    { day: -1200, nanoseconds: 0 },
    { day: -20, nanoseconds: 1 },
    { day: 12, nanoseconds: 5 },
  ],
  entries: 3,
};

const DIRECTORY: DirectoryHeader = { contract: 0, address: TILES, hash: HASH, entries: 41 };

const WAY: ThingEntry = {
  way: [{ thing: 'block:up/all', inside: { page: HASH, bytes: 20_480 } }, { thing: 'block:up/ball' }],
};

const ENTRY: TileEntry = {
  layer: 'land',
  plate: 'north',
  tile: TILE,
  halved: 1,
  cuts: [
    { from: { day: -900, nanoseconds: 0 }, page: HASH, bytes: 20_480 },
    { from: { day: -20, nanoseconds: 1 }, whole: true },
    { from: { day: 3, nanoseconds: 0 }, nothing: true },
  ],
  end: { day: 12, nanoseconds: 5 },
};

test('the head of a page and an entry of the directory come back as they were written', () => {
  const written = <Value>(value: Value): unknown => JSON.parse(JSON.stringify(value));
  expect(read(contentHeader, written(CONTENT))).toEqual({ value: CONTENT });
  expect(read(directoryHeader, written(DIRECTORY))).toEqual({ value: DIRECTORY });
  expect(read(thingEntry, written(WAY))).toEqual({ value: WAY });
  expect(read(tileEntry, written(ENTRY))).toEqual({ value: ENTRY });
});

test('the hash of some bytes is the one that everybody else works out', async () => {
  const bytes = new TextEncoder().encode('Omnia');
  expect(await hashOf(bytes)).toBe(createHash('sha256').update(bytes).digest('hex'));
});

test('an address always gives the same name, and two addresses never share one', async () => {
  const others: PageAddress[] = [
    { ...TILES, release: 'down' },
    { ...TILES, holds: 'thing' },
    { ...TILES, of: 'block:up/ball2' },
    { ...TILES, part: 'map2' },
    { ...TILES, tile: { face: 4, level: 4, x: 2, y: 15 } },
    { release: 'up', holds: 'tiles', of: 'block:up/ball', part: 'map' },
    { release: 'up', holds: 'root' },
    { release: 'up', holds: 'times' },
    { release: 'up', holds: 'times', piece: 1 },
    { release: 'up', holds: 'names' },
  ];
  const names = await Promise.all([TILES, ...others].map(nameAt));
  expect(new Set(names).size).toBe(names.length);
  expect(await nameAt({ ...TILES })).toBe(names[0]);
  // The name of a page is where it lies, so this one can never change.
  expect(await nameAt({ release: 'up', holds: 'root' })).toBe(
    createHash('sha256').update('["up","root","","",[],0]').digest('hex'),
  );
});

test('one page of the directory speaks of a tile and the three levels below it', () => {
  expect(tileOver({ face: 2, level: 0, x: 0, y: 0 })).toEqual({ face: 2, level: 0, x: 0, y: 0 });
  expect(tileOver({ face: 2, level: 3, x: 7, y: 5 })).toEqual({ face: 2, level: 0, x: 0, y: 0 });
  expect(tileOver(TILE)).toEqual(TILES.tile);
  expect(tileOver({ face: 1, level: 30, x: 2 ** 30 - 1, y: 0 })).toEqual({
    face: 1,
    level: 28,
    x: 2 ** 28 - 1,
    y: 0,
  });
});
