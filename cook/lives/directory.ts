import { type LivesEntry, type LivesOutside, STEPS_KEPT, type StaysPage } from '../../contract/lives.ts';
import type { PageLink } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import { addSpan, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { inOrder } from '../block.ts';
import { wordOf } from '../map/entries.ts';
import type { DirectoryPage } from '../page.ts';
import { type Cell, cellRound, stretchRound } from './cut.ts';
import type { StaysOnPage } from './pages.ts';
import type { Carried } from './standing.ts';

/** Where a page of the directory would name more pages of stays than this, the dates are cut into pieces. */
const PAGES_NAMED = 256;

/** The dates are cut only where the fullest page of the directory then names no more than this share of what it did. */
const WORTH_A_CUT = 3 / 4;

/** What the outside of a body tells of all that stands on a plate, and the pages of the directory that lead to it. */
export interface DirectoryOfLives {
  readonly outside: LivesOutside;
  readonly pages: readonly DirectoryPage[];
}

/** Writes the directory of what stands on a plate: a page for each tile with anything in it, and each piece of the dates. */
export function directoryOfLives(
  { of, plate }: Carried,
  onPages: readonly StaysOnPage[],
  release: { readonly name: string; readonly start: ExactDate },
): DirectoryOfLives {
  const levels = onPages.map(({ kept }) => kept);
  const [coarsest, finest] = [Math.min(...levels), Math.max(...levels)];
  const tree = treeOfTiles(coarsest);
  const named = onPages.map((page) => namedIn(tree, page, finest, release.start)).sort(byPlace);
  const lasts = stretchRound(named);
  const pieces = cutInTime(cellRound(named), named, tree).pieces.filter((cell) => isIn(cell, lasts));
  return {
    outside: {
      plate,
      coarsest,
      finest,
      pieces: pieces.map(({ from }, piece) => {
        return addSpan(release.start, spanOf(piece === 0 ? lasts.from : from));
      }),
    },
    pages: pieces.flatMap((cell, piece) => {
      const there = named.filter((page) => isIn(cell, page));
      return entriesOf(there, tree).map(([tile, entry]): DirectoryPage => {
        const address = { release: release.name, holds: 'lives', of, part: plate, tile, piece } as const;
        return { address, entries: [entry] };
      });
    }),
  };
}

/** A page of stays, as the directory goes by it. */
interface Named {
  readonly entry: StaysPage;
  readonly kept: number;
  /** The dates that it serves, in nanoseconds since the start of the release. */
  readonly from: bigint;
  readonly to: bigint;
  /** The tiles that its stays stand in, by their numbers in the tree: those of the level that it is kept at, and all from there down. */
  readonly own: readonly number[];
  readonly all: readonly number[];
}

function namedIn(tree: Tree, page: StaysOnPage, finest: number, start: ExactDate): Named {
  const { cell, kept, stays, tile } = page;
  let [from, to, longest, largest] = [endOf(cell), cell.from, 0n, 0];
  for (const stay of stays) {
    if (stay.from < from) from = stay.from;
    if (stay.to > to) to = stay.to;
    if (stay.to - stay.from > longest) longest = stay.to - stay.from;
    largest = Math.max(largest, stay.size);
  }
  if (from < cell.from) from = cell.from;
  if (to > endOf(cell)) to = endOf(cell);
  const models = new Map(stays.flatMap(({ model }) => (model ? [[model.page, linkOf(model)]] : [])));
  const all: number[] = [];
  let own: readonly number[] = [];
  for (let at = tilesOf(tree, stays, finest), level = finest; level >= kept; level -= 1) {
    all.push(...at);
    own = at;
    at = [...new Set(at.map((number) => tree.over(number)))];
  }
  return {
    entry: {
      ...linkOf(page),
      tile,
      dates: { from: addSpan(start, spanOf(from)), to: addSpan(start, spanOf(to)) },
      largest,
      ...(stays.every(({ life }) => life.end) && { longest: spanOf(longest) }),
      models: [...models.values()],
    },
    kept,
    from,
    to,
    own,
    all,
  };
}

function linkOf({ page, bytes }: PageLink): PageLink {
  return { page, bytes };
}

/** The tiles of a level that some stays stand in, by their numbers in the tree. */
function tilesOf(tree: Tree, stays: StaysOnPage['stays'], level: number): readonly number[] {
  const numbers = stays.map((stay) => {
    const steps = STEPS_KEPT * 2 ** (stay.level - level);
    const [x, y] = [Math.floor(stay.across / steps), Math.floor(stay.up / steps)];
    return tree.numberOf({ face: stay.face, level, x, y });
  });
  return [...new Set(numbers)];
}

/** Every tile that the directory may speak of, each under a number. */
interface Tree {
  numberOf(tile: Tile): number;
  /** The tile of a number, and the number of the tile over it. Over those of the coarsest level lies none, and that is -1. */
  tile(number: number): Tile;
  over(number: number): number;
  size(): number;
}

function treeOfTiles(coarsest: number): Tree {
  const numbers = new Map<string, number>();
  const tiles: { readonly tile: Tile; readonly over: number }[] = [];
  const numberOf = (tile: Tile): number => {
    const known = numbers.get(wordOf(tile));
    if (known !== undefined) return known;
    const { face, level, x, y } = tile;
    const above = { face, level: level - 1, x: Math.floor(x / 2), y: Math.floor(y / 2) };
    const over = level > coarsest ? numberOf(above) : -1;
    numbers.set(wordOf(tile), tiles.length);
    return tiles.push({ tile, over }) - 1;
  };
  const at = (number: number) => tiles[number] as { readonly tile: Tile; readonly over: number };
  return {
    numberOf,
    tile: (number) => at(number).tile,
    over: (number) => at(number).over,
    size: () => tiles.length,
  };
}

/** Cuts a stretch of dates in halves, and those again, until no page of the directory names too many pages of stays. */
function cutInTime(cell: Cell, there: readonly Named[], tree: Tree): Pieces {
  const whole = { pieces: [cell], fullest: fullestOf(there, tree) };
  const isParted = there.some(({ from, to }) => from > cell.from || to < endOf(cell));
  if (whole.fullest <= PAGES_NAMED || !isParted) return whole;
  const length = cell.length / 2n;
  const halves = [cell.from, cell.from + length].map((from) => {
    const half = { from, length };
    return cutInTime(
      half,
      there.filter((page) => isIn(half, page)),
      tree,
    );
  });
  const fullest = Math.max(...halves.map((half) => half.fullest));
  if (fullest > whole.fullest * WORTH_A_CUT) return whole;
  return { pieces: halves.flatMap(({ pieces }) => pieces), fullest };
}

interface Pieces {
  readonly pieces: readonly Cell[];
  /** How many pages of stays the fullest page of the directory names. */
  readonly fullest: number;
}

function fullestOf(there: readonly Named[], tree: Tree): number {
  const named = new Uint32Array(tree.size());
  for (const { all } of there) for (const number of all) named[number] = (named[number] as number) + 1;
  return named.reduce((most, count) => Math.max(most, count), 0);
}

function endOf({ from, length }: Cell): bigint {
  return from + length;
}

function isIn(cell: Cell, { from, to }: Pick<Named, 'from' | 'to'>): boolean {
  return from < endOf(cell) && to > cell.from;
}

/** What the directory says of each tile that has a page of its own, in one piece of the dates. */
function entriesOf(there: readonly Named[], tree: Tree): [Tile, LivesEntry][] {
  // A tile has one where something of its level or of a finer one stands in it.
  const pages = new Map<number, StaysPage[]>();
  for (const { own } of there) {
    for (const number of own) {
      for (let at = number; at >= 0 && !pages.has(at); at = tree.over(at)) pages.set(at, []);
    }
  }
  for (const { entry, all } of there) for (const number of all) pages.get(number)?.push(entry);
  const below = new Map<number, [boolean, boolean, boolean, boolean]>();
  for (const number of pages.keys()) {
    const { x, y } = tree.tile(number);
    const quarters = below.get(tree.over(number)) ?? [false, false, false, false];
    quarters[(x % 2) + 2 * (y % 2)] = true;
    below.set(tree.over(number), quarters);
  }
  return [...pages].map(([number, pages]) => {
    return [tree.tile(number), { pages, below: below.get(number) ?? [false, false, false, false] }];
  });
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
    Number(a.from > b.from) - Number(a.from < b.from) ||
    inOrder(a.entry.page, b.entry.page)
  );
}
