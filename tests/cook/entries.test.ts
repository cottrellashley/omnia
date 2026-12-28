import { describe, expect, test } from 'vitest';
import { type TileEntry, tilesByKey } from '../../contract/directory.ts';
import { tileOver, tilesUnder } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import { pieceAt, piecesOver } from '../../contract/tiles-by-date.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import { type PagesByDate, pagesByDate } from '../../cook/map/by-date.ts';
import type { DrawnKey } from '../../cook/map/drawing.ts';
import { type DrawnLayer, eachOnce, tilePages, wordOf } from '../../cook/map/entries.ts';
import { levelsInTime } from '../../cook/map/keys.ts';
import { isNamed } from '../../engine/brain/named.ts';
import type { Known } from '../../engine/plan/known.ts';
import { randomWholes } from '../random.ts';
import type { Random } from './shapes.ts';

/*
 * A layer here is not drawn. Each of its keys says of random tiles of the finest level that an outline passes there, or
 * that the layer covers them. What a coarser tile shows follows from the four in it. So the truth is known of every
 * tile, and what the pages of the directory say of it can be held against that.
 */

const FINEST = 5;
const START: ExactDate = { day: 0, nanoseconds: 0 };
const END: ExactDate = { day: 1000, nanoseconds: 0 };

/** What a key shows on every tile of a level, on one face of the globe. The others are all covered, or all bare. */
type Truth = (tile: Tile) => string;

/** A key that shows some pages in one corner of a face, some covered ground, and nothing anywhere else. */
function randomKey(random: Random): { truth: Truth; drawnAt: (level: number) => DrawnKey } {
  const across = 2 ** FINEST;
  const cells = new Map<string, 'page' | 'whole'>();
  const [left, bottom, size] = [random(0, across), random(0, across), random(1, 9)];
  for (let x = left; x < Math.min(across, left + size); x += 1) {
    for (let y = bottom; y < Math.min(across, bottom + size); y += 1) {
      const edge = x === left || y === bottom || x === left + size - 1 || y === bottom + size - 1;
      cells.set(wordOf({ face: 2, level: FINEST, x, y }), edge ? 'page' : 'whole');
    }
  }
  const mark = random(0, 3);
  const truth: Truth = ({ face, level, x, y }) => {
    if (face !== 2) return face === 5 ? 'whole' : 'nothing';
    const wide = 2 ** (FINEST - level);
    const inIt = Array.from({ length: wide * wide }, (_, at) => {
      const place = { face, level: FINEST, x: x * wide + (at % wide), y: y * wide + Math.floor(at / wide) };
      return cells.get(wordOf(place)) ?? 'nothing';
    });
    const [first = 'nothing'] = inIt;
    // The pages of three marks stand for what differs from key to key, so that some keys look alike.
    return inIt.some((cell) => cell !== first) || first === 'page'
      ? `page ${mark} of ${level} ${x} ${y}`
      : first;
  };
  return {
    truth,
    drawnAt(level) {
      const tiles = tilesOf(2, level).flatMap((tile) => {
        const shows = truth(tile);
        return shows.startsWith('page') ? [{ tile, page: shows, bytes: 1 }] : [];
      });
      // Ground that is covered is told in tiles as large as can be, which is how it comes from the drawing.
      const isWhole = (tile: Tile) => truth(tile) === 'whole';
      const upTo = Array.from({ length: level + 1 }, (_, coarser) => tilesOf(2, coarser)).flat();
      const whole = upTo.filter((tile) => isWhole(tile) && (tile.level === 0 || !isWhole(tileRound(tile))));
      return { tiles, whole: [...whole, { face: 5, level: 0, x: 0, y: 0 }] };
    },
  };
}

/** The tile of the level before that a tile lies in. */
function tileRound({ face, level, x, y }: Tile): Tile {
  return { face, level: level - 1, x: x >> 1, y: y >> 1 };
}

function tilesOf(face: number, level: number): Tile[] {
  const across = 2 ** level;
  return Array.from({ length: across * across }, (_, at) => {
    return { face, level, x: at % across, y: Math.floor(at / across) };
  });
}

/**
 * Asks the pages of the directory as whoever draws has to: where one is not there, the tile over it says all. Pages that
 * are cut by date are asked for the piece in which a date lies.
 */
function finderIn({ pages, pieces }: PagesByDate) {
  const held = new Map(
    pages.map(({ over, piece = 0, entries }) => [`${wordOf(over)} ${piece}`, tilesByKey(entries)]),
  );
  return (layer: string, tile: Tile, halved: number, date = START): TileEntry | undefined => {
    const entriesOver = (tile: Tile) => {
      const over = tileOver(tile);
      return held.get(`${wordOf(over)} ${pieceAt({ ...(pieces && { pieces }) }, over, date) ?? 0}`);
    };
    let asked = tile;
    let entryOf = entriesOver(asked);
    while (!entryOf && asked.level > 0) {
      asked = tileRound(asked);
      entryOf = entriesOver(asked);
    }
    return entryOf?.({ layer, tile: asked, halved });
  };
}

function shownBy({ cuts }: TileEntry, date: ExactDate): string {
  return wordFor(cuts[cutAt(cuts, date)]);
}

function cutAt(cuts: TileEntry['cuts'], date: ExactDate): number {
  return notchAt(
    cuts.map(({ from }) => from),
    date,
  );
}

function wordFor(cut: TileEntry['cuts'][number] | undefined): string {
  if (!cut) return 'no cut';
  return 'page' in cut ? cut.page : 'whole' in cut ? 'whole' : 'nothing';
}

/** What an entry shows at a date, and where it goes over into something else, between which dates and into what. */
function onTheWayAt({ cuts, end }: TileEntry, date: ExactDate) {
  const at = cutAt(cuts, date);
  const [cut, next] = [cuts[at], cuts[at + 1]];
  expect(compareDates(date, end)).toBeLessThan(0);
  return [wordFor(cut), ...(cut?.blends ? [cut.from, next?.from, wordFor(next)] : [])];
}

describe('the pages of the directory for the tiles of a map', () => {
  const random = randomWholes(29n);
  const layers = ['land', 'ice', 'borders'].map((name) => {
    const count = random(9, 24);
    const keys = Array.from({ length: count }, (_, at) => ({
      ...randomKey(random),
      key: {
        from: { day: at * at, nanoseconds: 0 },
        given: at,
        shows: { from: [], gone: 0 },
        // The last one has nothing to go over into.
        blends: name === 'ice' && at < count - 1,
      },
    }));
    return { name, keys };
  });
  const levels = Array.from({ length: FINEST + 1 }, (_, level) => {
    return layers.map(({ name, keys }): DrawnLayer => {
      return {
        layer: name,
        keys: keys.map(({ key }) => key),
        end: END,
        drawn: keys.map(({ drawnAt }) => drawnAt(level)),
      };
    });
  });
  const pages = tilePages(levels);
  const find = finderIn({ pages });

  test('say of every tile, at every key and level in time, what is drawn there', () => {
    for (const { name, keys } of layers) {
      const inTime = levelsInTime(
        keys.map(({ key }) => key),
        END,
      );
      for (let level = 0; level <= FINEST; level += 1) {
        for (const face of [2, 3, 5]) {
          for (const tile of level < 4 || face === 2
            ? tilesOf(face, level)
            : tilesOf(face, level).slice(0, 9)) {
            for (const [halved, kept] of inTime.entries()) {
              const entry = find(name, tile, halved);
              expect(entry?.end).toEqual(END);
              // It holds no more keys than its level in time, so that they do not pass too fast.
              const dates = kept.map(({ at }) => keys[at]?.key.from.day);
              for (const { from } of entry?.cuts ?? []) expect(dates).toContain(from.day);
              for (const { at } of kept) {
                const { key, truth } = keys[at] as (typeof keys)[number];
                if (entry) expect(shownBy(entry, key.from), JSON.stringify(tile)).toBe(truth(tile));
              }
            }
          }
        }
      }
    }
  });

  test('tell every layer of each of their tiles, and are there only where a layer has a grid just above', () => {
    for (const { over, entries } of pages) {
      const told = entries.filter(({ halved }) => halved === 0);
      const tiles = tilesUnder(over).filter(({ level }) => level <= FINEST);
      const all = layers.flatMap(({ name }) => tiles.map((tile) => `${name} ${wordOf(tile)}`));
      expect(told.map(({ layer, tile }) => `${layer} ${wordOf(tile)}`).sort()).toEqual(all.sort());
    }
    const hasGrid = (tile: Tile) => {
      return layers.some(({ keys }) => keys.some(({ truth }) => truth(tile).startsWith('page')));
    };
    // The page of a face speaks of its first three levels, so the first tile that opens another lies on the third.
    const over = [2, 3, 4].flatMap((level) => tilesOf(2, level));
    const open = eachOnce(over.filter(hasGrid).map(tileRound));
    const faces = [0, 1, 2, 3, 4, 5].map((face) => ({ face, level: 0, x: 0, y: 0 }));
    expect(pages.map(({ over }) => wordOf(over)).sort()).toEqual([...faces, ...open].map(wordOf).sort());
    expect(open.length).toBeGreaterThan(10);
  });

  describe.each([30_000, 40_000, 60_000])('cut by date into pages of %i bytes', (most) => {
    const cut = pagesByDate(levels, START, most);
    const { starts = [], together = [] } = cut.pieces ?? {};

    /** The first level in time at which one key of a layer serves a whole piece. A page for that tells no coarser one. */
    function coarsestTold(name: string, tile: Tile, date: ExactDate): number {
      const piece = pieceAt(cut, tileOver(tile), date) ?? 0;
      const { from = START, to = END } = piecesOver(cut, tileOver(tile))[piece] ?? {};
      const keys = layers.find((layer) => layer.name === name)?.keys.map(({ key }) => key) ?? [];
      return levelsInTime(keys, END).findIndex((kept) => {
        const days = kept.map(({ at }) => keys[at]?.from.day ?? 0);
        return !days.some((day) => day > from.day && day < to.day);
      });
    }

    test('say on every date, at every level in time, what they say uncut', () => {
      const [random, findIn] = [randomWholes(43n), finderIn(cut)];
      for (let round = 0; round < 20_000; round += 1) {
        const level = random(0, FINEST + 1);
        const [x, y] = [random(0, 2 ** level), random(0, 2 ** level)];
        const [tile, date] = [
          { face: 2, level, x, y },
          { day: random(0, 600), nanoseconds: 0 },
        ];
        const { name } = layers[random(0, layers.length)] as (typeof layers)[number];
        const told = findIn(name, tile, 0, date);
        expect(told && onTheWayAt(told, date)).toEqual(onTheWayAt(find(name, tile, 0) as TileEntry, date));
        const halved = random(1, 6);
        const coarser = findIn(name, tile, halved, date) as TileEntry;
        const most = coarsestTold(name, coarser.tile, date);
        const uncut = find(name, coarser.tile, Math.min(halved, most)) as TileEntry;
        expect(onTheWayAt(coarser, date), JSON.stringify([tile, date, halved])).toEqual(
          onTheWayAt(uncut, date),
        );
      }
    });

    test('take no more than that, and those further down speak of longer pieces', () => {
      expect(starts.length).toBeGreaterThan(1);
      expect(starts[0]).toEqual(START);
      expect(together).toHaveLength(FINEST - 1);
      expect(together.every((count) => [1, 2, 4, 8, 16].includes(count))).toBe(true);
      expect(together.at(-1)).toBeGreaterThan(together[0] as number);
      for (const { entries } of cut.pages) {
        expect(JSON.stringify(entries).length).toBeLessThanOrEqual(most);
      }
    });
  });

  test.each([30_000, 60_000, 10 ** 9])(
    'say of each of the others whether it is there, %i bytes in each',
    (most) => {
      const { pages, pieces } = pagesByDate(levels, START, most);
      const map = { name: 'map', finest: FINEST, ...(pieces && { pieces }) };
      const word = (over: Tile, piece = 0) => `${wordOf(over)} ${piece}`;
      const held = new Map(pages.map(({ over, piece, entries }) => [word(over, piece), entries]));
      const known = {
        outside: () => ({ maps: [map] }),
        tiles: (_of: string, _map: string, over: Tile, piece?: number) => held.get(word(over, piece)),
      } as unknown as Known;
      const count = { there: 0, 'not there': 0 };
      for (let level = 0; level < FINEST; level += 1) {
        for (const tile of [2, 3, 5].flatMap((face) => tilesOf(face, level))) {
          for (const { piece } of piecesOver(map, tile)) {
            const isThere = held.has(word(tile, piece));
            const dated = piece !== undefined && { piece };
            const address = {
              release: 'a',
              holds: 'tiles',
              of: 'block:a',
              part: 'map',
              tile,
              ...dated,
            } as const;
            expect(isNamed(known, address), word(tile, piece)).toBe(isThere);
            count[isThere ? 'there' : 'not there'] += 1;
          }
        }
      }
      expect(Math.min(...Object.values(count))).toBeGreaterThan(20);
    },
  );

  test('are not cut by date where each has room for all of them', () => {
    expect(pagesByDate(levels, START)).toEqual({ pages });
  });
});
