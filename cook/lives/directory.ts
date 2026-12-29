import {
  GONE,
  type Heights,
  type LivesEntry,
  type LivesOutside,
  type StaysPage,
} from '../../contract/lives.ts';
import { FINEST, pixelAt, type Tile } from '../../contract/tiles.ts';
import { type MapPieces, pieceWith } from '../../contract/tiles-by-date.ts';
import { compareDates, rightBefore } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import { inOrder } from '../block.ts';
import type { DirectoryPage } from '../page.ts';
import { cutByDate, HEAVY, startsOf } from './by-date.ts';
import type { ListedLives, ListedPage } from './listed.ts';
import type { Carried } from './standing.ts';
import { bothHeights, Tree } from './tree.ts';
import { atMost, together, type Weight, weightOf } from './weights.ts';

/** What the outside of a body tells of all that stands on a plate, and the pages of the directory that lead to it. */
export interface DirectoryOfLives {
  readonly outside: LivesOutside;
  readonly pages: readonly DirectoryPage[];
}

/**
 * Writes the directory of what stands on a plate: a page for each tile with anything in it, and each piece of the dates.
 * The pages of stays may have been listed at several times, each list for itself.
 */
export function directoryOfLives(
  { of, radius, plate }: Pick<Carried, 'of' | 'radius' | 'plate'>,
  lists: readonly ListedLives[],
  release: { readonly name: string },
): DirectoryOfLives {
  const levels = lists.flatMap(({ pages }) => pages.map(({ kept }) => kept));
  const [coarsest, finest] = levels.reduce(
    ([least, most], level) => [Math.min(least, level), Math.max(most, level)],
    [Number.POSITIVE_INFINITY, 0],
  );
  const tree = new Tree();
  const numbers = lists.map(({ tiles }) => tiles.map((tile) => tree.numberOf(tile)));
  const named = lists
    .flatMap(({ pages }, at) => {
      const own = numbers[at] as readonly number[];
      const further = tree.furtherThan(own);
      return pages.map((page) => namedBy(page, own, further, { tree, coarsest, radius }));
    })
    .sort(byPlace);
  const pieces = piecesOf(named, tree, finest);
  return {
    outside: {
      plate,
      radius,
      heights: named.map(({ entry }) => entry.heights).reduce(bothHeights),
      coarsest,
      finest,
      pieces,
    },
    pages: entriesOf(named, tree, { coarsest, finest, pieces }).map(
      ({ tile, piece, entry }): DirectoryPage => {
        const address = { release: release.name, holds: 'lives', of, part: plate, tile, piece } as const;
        return { address, entries: [entry] };
      },
    ),
  };
}

/** A page of stays, as the directory goes by it. */
interface Named {
  readonly entry: StaysPage;
  readonly kept: number;
  /** The first level whose pictures never need it, or endless for what stands for itself. */
  readonly goneFrom: number;
  /** The tiles of the level that it is kept at that its stays stand in or reach into, by their numbers in the tree. */
  readonly own: readonly number[];
  /** All such tiles from the coarsest level down, with the heights of the ground under those stays. */
  readonly reached: ReadonlyMap<number, Heights>;
}

/**
 * Whether a page is named for a tile. The tiles over the level that it is kept at leave it out. So do those of the narrow
 * pictures in which what its stays stand in for is long out. A picture that is short of room lets things come out later,
 * up to twice as late here.
 */
function isNamedFor({ kept, goneFrom }: Named, { level }: Tile): boolean {
  return level >= kept && level < goneFrom;
}

/** All that the pages of a directory share. */
interface Among {
  readonly tree: Tree;
  readonly coarsest: number;
  readonly radius: number;
}

/**
 * A page out of a list, as the directory goes by it. `numbers` are the numbers in the tree of the tiles of the list. Other
 * lists may bring finer tiles in one of those, and `further` has them. Nobody can say any more whether its stays reach into
 * just those, so it counts as if they did. That names it too often at the worst, and never too seldom.
 */
function namedBy(
  { entry, kept, own, reached }: ListedPage,
  numbers: readonly number[],
  further: ReadonlyMap<number, readonly number[]>,
  { tree, coarsest, radius }: Among,
): Named {
  const { standsFor } = entry;
  const inTree = reached.flatMap(([at, lowest, highest]): [number, Heights][] => {
    const number = numbers[at] as number;
    return [number, ...(further.get(number) ?? [])].map((number) => [number, [lowest, highest]]);
  });
  return {
    entry,
    kept,
    goneFrom: standsFor === undefined ? Number.POSITIVE_INFINITY : goneFrom(radius, standsFor),
    own: own.map((at) => numbers[at] as number),
    reached: new Map(inTree.filter(([number]) => tree.tile(number).level >= coarsest)),
  };
}

/** On the tiles of this level and of finer ones, whatever comes out in a picture is far smaller than what is out already. */
function goneFrom(radius: number, standsFor: number): number {
  let level = 0;
  while (level < FINEST && standsFor < 2 * GONE * pixelAt(radius, level)) level += 1;
  return level;
}

/** From when on each piece of the directory speaks, at each level of the tiles. */
function piecesOf(named: readonly Named[], tree: Tree, finest: number): MapPieces {
  const inTile = new Map<number, Weight[]>();
  const all = named.map((page) => {
    const weight = weightOf(page.entry);
    const tiles = [...page.reached.keys()].filter((number) => isNamedFor(page, tree.tile(number)));
    for (const number of tiles) {
      const there = inTile.get(number);
      if (there) there.push(weight);
      else inTile.set(number, [weight]);
    }
    return { dates: weight.dates, bytes: weight.row * tiles.length };
  });
  const tiles = [...inTile]
    .filter(([, weights]) => atMost(weights) > HEAVY)
    .map(([number, weights]) => ({ level: tree.tile(number).level, named: together(weights) }));
  return cutByDate(tiles, startsOf(named.map(({ entry }) => entry)), finest, all);
}

/** What a page of the directory says, and of which tile in which piece of the dates. */
interface EntryInPiece {
  readonly tile: Tile;
  readonly piece: number;
  readonly entry: LivesEntry;
}

/** The same, while it is put together. */
interface Entry {
  readonly tile: Tile;
  readonly piece: number;
  readonly pages: StaysPage[];
  heights: Heights | undefined;
  readonly below: [boolean, boolean, boolean, boolean];
}

/** What the directory says of each tile that has a page of its own, in each piece of the dates of its level. */
function entriesOf(
  named: readonly Named[],
  tree: Tree,
  { coarsest, finest, pieces }: Pick<LivesOutside, 'coarsest' | 'finest' | 'pieces'>,
): EntryInPiece[] {
  const entries = new Map<string, Entry>();
  // A tile has a page where something of its level or of a finer one stands in it or reaches into it. It says so to the
  // page of the tile over it, for each piece of the dates of that one.
  let finer: (readonly number[])[] = [];
  for (let level = finest; level >= coarsest; level -= 1) {
    const there = named.map((page, at) => {
      const over = (finer[at] ?? []).map((number) => tree.over(number));
      return level > page.kept ? [] : [...new Set(level === page.kept ? page.own : over)];
    });
    for (const [at, page] of named.entries()) {
      for (const piece of piecesWith(pieces, page.entry.dates, level)) {
        for (const number of there[at] ?? []) {
          const key = `${number} ${piece}`;
          if (entries.has(key)) continue;
          const below = [false, false, false, false] as Entry['below'];
          entries.set(key, { tile: tree.tile(number), piece, pages: [], heights: undefined, below });
        }
        for (const number of finer[at] ?? []) {
          const { x, y } = tree.tile(number);
          const over = entries.get(`${tree.over(number)} ${piece}`) as Entry;
          over.below[(x % 2) + 2 * (y % 2)] = true;
        }
      }
    }
    finer = there;
  }
  for (const page of named) {
    for (const [number, own] of page.reached) {
      const tile = tree.tile(number);
      const isNamed = isNamedFor(page, tile);
      for (const piece of piecesWith(pieces, page.entry.dates, tile.level)) {
        const entry = entries.get(`${number} ${piece}`);
        if (!entry) continue;
        entry.heights = bothHeights(entry.heights ?? own, own);
        if (isNamed) entry.pages.push(page.entry);
      }
    }
  }
  return [...entries.values()].map(({ tile, piece, pages, heights, below }) => {
    return { tile, piece, entry: { pages, heights: heights as Heights, below } };
  });
}

/** The pieces of the dates of a level that share a date with a stretch. */
function piecesWith(pieces: MapPieces, { from, to }: StaysPage['dates'], level: number): number[] {
  const [first, last] = [from, rightBefore(to)].map((date) => {
    return pieceWith(pieces, notchAt(pieces.starts, date), level);
  }) as [number, number];
  return Array.from({ length: last - first + 1 }, (_, at) => first + at);
}

/** From the largest sizes down, and in a fixed order among them. */
function byPlace(a: Named, b: Named): number {
  const [here, there] = [a.entry.tile, b.entry.tile];
  return (
    a.kept - b.kept ||
    here.level - there.level ||
    here.face - there.face ||
    here.y - there.y ||
    here.x - there.x ||
    compareDates(a.entry.dates.from, b.entry.dates.from) ||
    inOrder(a.entry.page, b.entry.page)
  );
}
