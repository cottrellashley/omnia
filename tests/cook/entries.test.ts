import { describe, expect, test } from 'vitest';
import { type TileEntry, tilesByKey } from '../../contract/directory.ts';
import { tileOver, tilesUnder } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import type { DrawnKey } from '../../cook/map/drawing.ts';
import { type DrawnLayer, eachOnce, type TilePage, tilePages, wordOf } from '../../cook/map/entries.ts';
import { levelsInTime } from '../../cook/map/keys.ts';
import { randomWholes } from '../random.ts';
import type { Random } from './shapes.ts';

/*
 * A layer here is not drawn. Each of its keys says of random tiles of the finest level that an outline passes there, or
 * that the layer covers them. What a coarser tile shows follows from the four in it. So the truth is known of every
 * tile, and what the pages of the directory say of it can be held against that.
 */

const FINEST = 5;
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

/** Asks the pages of the directory as whoever draws has to: where one is not there, the tile over it says all. */
function finderIn(pages: readonly TilePage[]) {
  const held = new Map(pages.map(({ over, entries }) => [wordOf(over), entries]));
  return (layer: string, tile: Tile, halved: number): TileEntry | undefined => {
    let asked = tile;
    let entries = held.get(wordOf(tileOver(asked)));
    while (!entries && asked.level > 0) {
      asked = tileRound(asked);
      entries = held.get(wordOf(tileOver(asked)));
    }
    return tilesByKey(entries ?? [])({ layer, tile: asked, halved });
  };
}

function shownBy({ cuts }: TileEntry, date: ExactDate): string {
  const cut =
    cuts[
      notchAt(
        cuts.map(({ from }) => from),
        date,
      )
    ];
  if (!cut) return 'no cut';
  return 'page' in cut ? cut.page : 'whole' in cut ? 'whole' : 'nothing';
}

describe('the pages of the directory for the tiles of a map', () => {
  const random = randomWholes(29n);
  const layers = ['land', 'ice', 'borders'].map((name) => {
    const keys = Array.from({ length: random(2, 9) }, (_, at) => ({
      ...randomKey(random),
      key: {
        from: { day: at * at, nanoseconds: 0 },
        given: at,
        shows: { from: [], gone: 0 },
        blends: name === 'ice',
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
  const find = finderIn(pages);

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
});
