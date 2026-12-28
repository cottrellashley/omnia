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
  type ThingEntry,
  type TileEntry,
  thingEntry,
  tileEntry,
  tileOver,
} from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { read } from '../../contract/reading.ts';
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
  expect(await nameAt({ release: 'up', holds: 'root' })).toBe(firstHalf('["up","root","","",[],0]'));
});

test('a page of the directory speaks of the 16 tiles two levels below its own, and that of a face of the face too', () => {
  const spokenOf = (level: number) => {
    const across = 2 ** level;
    const tiles = Array.from({ length: across ** 2 }, (_, at): Tile => {
      return { face: 2, level, x: at % across, y: Math.floor(at / across) };
    });
    return Map.groupBy(tiles.map(tileOver), ({ level, x, y }) => `${level}: ${x} ${y}`);
  };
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

test('a picture needs few pages of the directory, at every level and with the eye straight above or leaning', () => {
  const { atMostPages, widthPixels, heightPixels } = limits.line.directory;
  const random = randomWholes(8n);
  const share = () => random(0, 1_000_001) / 1_000_000;
  const counts = Array.from({ length: 600 }, (_, at) => {
    const level = 3 + (at % 17);
    // A pixel of the picture is one to two of this level across. Beyond that a coarser level serves.
    const pixel = (Math.PI / 2 / 2 ** level / TILE_PIXELS) * (1 + share());
    const place: Pair = [360 * share() - 180, (180 / Math.PI) * Math.asin(2 * share() - 1)];
    const [across, high] = [(widthPixels / 2) * pixel, (heightPixels / 2) * pixel];
    const tiles = tilesSeen(above(place, across, high, at % 2 === 0 ? 45 : 0), level);
    return new Set(tiles.map((tile) => JSON.stringify(tileOver(tile)))).size;
  });
  expect(Math.max(...counts)).toBeLessThanOrEqual(atMostPages);
});
