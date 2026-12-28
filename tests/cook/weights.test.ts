import { expect, test } from 'vitest';
import type { TileEntry } from '../../contract/directory.ts';
import { heaviestOf } from '../../cook/directory/weights.ts';

type Cut = TileEntry['cuts'][number];

const day = (day: number) => ({ day, nanoseconds: 0 });
const holds = (from: number, bytes: number): Cut => ({ from: day(from), page: 'a'.repeat(32), bytes });
const goesOver = (from: number, bytes: number): Cut => ({ ...holds(from, bytes), blends: true });

/** What a page of the directory says of a tile in one layer. */
const said = (layer: string, x: number, cuts: readonly Cut[], halved = 0): TileEntry => {
  return { layer, tile: { face: 0, level: 1, x, y: 0 }, halved, cuts, end: day(50) };
};
const TILE = { face: 0, level: 1, x: 0, y: 0 };

test('a tile weighs what all its layers take on one date, and one that goes over takes two pages', () => {
  const entries = [
    said('land', 0, [holds(0, 100), holds(10, 300)]),
    said('ice', 0, [goesOver(0, 10), goesOver(5, 20), holds(20, 40), { from: day(30), nothing: true }]),
    // The coarser levels in time name the same pages once more, and nobody loads both.
    said('ice', 0, [holds(0, 1000)], 1),
    said('land', 1, [holds(0, 350)]),
  ];
  // On day 10 there are 300 for the land, and 20 and 40 for the ice.
  const most = { layer: 'land', bytes: 300 };
  expect(heaviestOf(entries)).toEqual({ tile: TILE, date: day(10), bytes: 360, most });
});

test('the heaviest layer of a tile counts with all that its plates carry there', () => {
  const entries = [
    said('land', 0, [holds(0, 100)]),
    { ...said('ice', 0, [holds(0, 60)]), plate: 'north' },
    { ...said('ice', 0, [holds(0, 70)]), plate: 'south' },
  ];
  const most = { layer: 'ice', bytes: 130 };
  expect(heaviestOf(entries)).toEqual({ tile: TILE, date: day(0), bytes: 230, most });
});

test('a map that needs no page has no heaviest tile', () => {
  expect(heaviestOf([said('land', 0, [{ from: day(0), whole: true }])])).toBeUndefined();
});
