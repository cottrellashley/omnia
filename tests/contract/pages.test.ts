import { expect, test } from 'vitest';
import { type DirectoryEntry, directoryEntry, type PageHeader, pageHeader } from '../../contract/pages.ts';
import { read } from '../../contract/reading.ts';

const HEADER: PageHeader = {
  contract: 0,
  holds: 'tile',
  of: 'block:up/ball',
  layer: 'land',
  tile: { face: 4, level: 3, x: 7, y: 0 },
  dates: { from: { day: -900, nanoseconds: 0 }, to: { day: 12, nanoseconds: 5 } },
  time: { epoch: { day: -900, nanoseconds: 0 }, unit: { days: 1, nanoseconds: 0 } },
  entries: 41,
};

const ENTRY: DirectoryEntry = {
  of: 'block:up/ball',
  layer: 'land',
  tile: { face: 4, level: 3, x: 7, y: 0 },
  cuts: [
    { from: { day: -900, nanoseconds: 0 }, page: '0123456789abcdef'.repeat(4), bytes: 20_480 },
    { from: { day: -20, nanoseconds: 1 }, nothing: true },
  ],
  end: { day: 12, nanoseconds: 5 },
};

test('the header of a page and an entry of the directory come back as they were written', () => {
  expect(read(pageHeader, JSON.parse(JSON.stringify(HEADER)))).toEqual({ value: HEADER });
  expect(read(directoryEntry, JSON.parse(JSON.stringify(ENTRY)))).toEqual({ value: ENTRY });
});

test('a page need not belong to a layer or to a tile', () => {
  const { layer, tile, ...outside } = { ...HEADER, holds: 'outside' as const };
  expect(read(pageHeader, outside)).toEqual({ value: outside });
});
