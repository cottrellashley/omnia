import { describe, expect, test } from 'vitest';
import type { TileEntry } from '../../contract/directory.ts';
import { heaviestOf, heaviestSight } from '../../cook/directory/weights.ts';
import { randomWholes } from '../random.ts';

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

test('a page that is told more coarsely than its tile counts to each tile under it with a share', () => {
  const bySpot = { since: day(0), coarser: 2 };
  const entries = [said('picture', 0, [{ ...goesOver(0, 1600), bySpot }, holds(20, 500)])];
  const most = { layer: 'picture', bytes: 600 };
  expect(heaviestOf(entries)).toEqual({ tile: TILE, date: day(0), bytes: 600, most });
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

describe('the heaviest sight of a map', () => {
  test('is what its heaviest tiles take together on one date, and no more of them than a picture shows', () => {
    const entries = [
      said('land', 0, [holds(0, 100), holds(10, 300)]),
      said('land', 1, [holds(0, 200), holds(20, 10)]),
      said('ice', 1, [goesOver(5, 50), holds(12, 60), { from: day(15), nothing: true }]),
      said('ice', 1, [holds(0, 1000)], 1),
      said('land', 2, [holds(0, 40)]),
    ];
    // From day 10 to day 12 the land weighs 300 on one tile, and 200 on another beside 50 and 60 for the ice.
    expect(heaviestSight([{ entries }], 2)).toEqual({ level: 1, date: day(10), bytes: 610, tiles: 2 });
    expect(heaviestSight([{ entries }], 1)).toEqual({ level: 1, date: day(5), bytes: 310, tiles: 1 });
    expect(heaviestSight([{ entries }], 30)).toEqual({ level: 1, date: day(10), bytes: 650, tiles: 3 });
  });

  test('takes each level by itself', () => {
    const finer = { ...said('land', 0, [holds(0, 150)]), tile: { face: 0, level: 2, x: 0, y: 0 } };
    const entries = [said('land', 0, [holds(0, 100)]), finer];
    expect(heaviestSight([{ entries }], 30)).toEqual({ level: 2, date: day(0), bytes: 150, tiles: 1 });
  });

  test('counts a page for some of the dates on those dates alone', () => {
    // What serves on both sides of day 20 is told in both pages, and it is there only once.
    const pages = [
      { to: day(20), entries: [said('land', 0, [holds(0, 100)]), said('land', 1, [holds(0, 70)])] },
      {
        from: day(20),
        entries: [said('land', 0, [holds(0, 100)]), said('land', 1, [holds(0, 70), holds(30, 90)])],
      },
    ];
    expect(heaviestSight(pages, 30)).toEqual({ level: 1, date: day(30), bytes: 190, tiles: 2 });
  });

  test('is none where no tile needs a page', () => {
    expect(
      heaviestSight([{ entries: [said('land', 0, [{ from: day(0), whole: true }])] }], 30),
    ).toBeUndefined();
  });

  test('is what a slow count finds, over random pages', () => {
    const random = randomWholes(83n);
    for (let world = 0; world < 40; world += 1) {
      const entries = Array.from({ length: 12 }, (_, at) => {
        const starts = Array.from({ length: random(1, 6) }, () => random(0, 49));
        const cuts = [...new Set(starts)]
          .sort((a, b) => a - b)
          .map((from, nth, all): Cut => {
            if (random(0, 5) === 0) return { from: day(from), nothing: true };
            return nth < all.length - 1 && random(0, 2) === 0
              ? goesOver(from, random(1, 99))
              : holds(from, random(1, 99));
          });
        return said(at % 2 === 0 ? 'land' : 'ice', random(0, 5), cuts);
      });
      const inView = random(1, 5);
      const onDay = (now: number) => {
        const tiles = [0, 1, 2, 3, 4].map((x) => {
          return entries.reduce((sum, { tile, cuts }) => {
            const at = cuts.findLastIndex(({ from }) => from.day <= now);
            const [cut, next] = [cuts[at], cuts[at + 1]];
            if (tile.x !== x || !cut) return sum;
            const both = [cut, ...(cut.blends && next ? [next] : [])];
            return both.reduce((sum, cut) => sum + ('page' in cut ? cut.bytes : 0), sum);
          }, 0);
        });
        const heaviest = tiles.sort((a, b) => b - a).slice(0, inView);
        return heaviest.reduce((sum, bytes) => sum + bytes, 0);
      };
      const most = Math.max(...Array.from({ length: 50 }, (_, now) => onDay(now)));
      expect(heaviestSight([{ entries }], inView)?.bytes ?? 0).toBe(most);
    }
  });
});
