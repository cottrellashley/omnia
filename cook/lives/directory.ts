import {
  GONE,
  type Heights,
  type LivesEntry,
  type LivesOutside,
  type StaysPage,
} from '../../contract/lives.ts';
import type { PageLink } from '../../contract/pages.ts';
import { FINEST, pixelAt, type Tile } from '../../contract/tiles.ts';
import { addSpan, type ExactDate, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import { inOrder } from '../block.ts';
import { BESIDE, bytesToName, MOST_UNPACKED } from '../directory/heavy.ts';
import { wordOf } from '../map/entries.ts';
import type { DirectoryPage } from '../page.ts';
import { type Cell, cellRound, stretchRound } from './cut.ts';
import { lastsOf, type StaysOnPage } from './pages.ts';
import { type ReachOnFace, reachesInto, reachesOf, tilesReached } from './place.ts';
import type { Carried } from './standing.ts';

/** What the names of the pages of stays may take in one page of the directory. */
const ROOM = MOST_UNPACKED - BESIDE;

/**
 * Where they would take more than this, the dates are cut into pieces. It is well under what a page has room for, because
 * whoever looks at a town waits for all of the page.
 */
const HEAVY = (3 / 4) * MOST_UNPACKED;

/**
 * A page that has room for them all is cut only where the fullest page then takes no more than this share of what it did.
 * One that has no room for them is cut wherever that makes it any smaller.
 */
const WORTH_A_CUT = 3 / 4;

/** What the outside of a body tells of all that stands on a plate, and the pages of the directory that lead to it. */
export interface DirectoryOfLives {
  readonly outside: LivesOutside;
  readonly pages: readonly DirectoryPage[];
}

/** Writes the directory of what stands on a plate: a page for each tile with anything in it, and each piece of the dates. */
export function directoryOfLives(
  { of, radius, plate }: Carried,
  onPages: readonly StaysOnPage[],
  release: { readonly name: string; readonly start: ExactDate },
): DirectoryOfLives {
  const levels = onPages.map(({ kept }) => kept);
  const [coarsest, finest] = [Math.min(...levels), Math.max(...levels)];
  const tree = new Tree();
  const placed = onPages.map((page) => {
    const reaches = page.stays.flatMap((stay) => {
      return reachesOf(stay, radius).map((reach): Reaching => ({ ...reach, height: stay.height }));
    });
    const own = new Set(
      reaches.flatMap((one) => tilesReached(one, page.kept).map((tile) => tree.numberOf(tile))),
    );
    return { page, reaches, own: [...own] };
  });
  // Every tile that may have a page has a number now, so each page can say which of them it is named in.
  const named = placed
    .map(({ page, reaches, own }) => {
      const named = namedBy(page, release.start, radius);
      const bytes = bytesToName(named.entry);
      return { ...named, bytes, own, reached: tree.reachedBy(reaches, coarsest) };
    })
    .sort(byPlace);
  const lasts = stretchRound(named);
  const pieces = cutInTime(cellRound(named), named, tree).pieces.filter((cell) => isIn(cell, lasts));
  return {
    outside: {
      plate,
      radius,
      heights: named.map(({ entry }) => entry.heights).reduce(bothHeights),
      coarsest,
      finest,
      pieces: pieces.map(({ from }, piece) => {
        return addSpan(release.start, spanOf(piece === 0 ? lasts.from : from));
      }),
    },
    pages: pieces.flatMap((cell, piece) => {
      const there = named.filter((page) => isIn(cell, page));
      return entriesOf(there, tree, coarsest).map(([tile, entry]): DirectoryPage => {
        const address = { release: release.name, holds: 'lives', of, part: plate, tile, piece } as const;
        return { address, entries: [entry] };
      });
    }),
  };
}

/** A page of stays, as the directory goes by it. */
interface Named {
  readonly entry: StaysPage;
  /** How many bytes the entry takes in a page of the directory. */
  readonly bytes: number;
  readonly kept: number;
  /** The first level whose pictures never need it, or endless for what stands for itself. */
  readonly goneFrom: number;
  /** The dates that it serves, in nanoseconds since the start of the release. */
  readonly from: bigint;
  readonly to: bigint;
  /** The tiles of the level that it is kept at that its stays stand in or reach into, by their numbers in the tree. */
  readonly own: readonly number[];
  /** All such tiles of any level, with the heights of the ground under those stays. */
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

/** Where something reaches to, and how high the ground lies under it. */
interface Reaching extends ReachOnFace {
  readonly height: number;
}

function heightsOf(all: readonly { readonly height: number }[]): Heights {
  let [lowest, highest] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const { height } of all) {
    lowest = Math.min(lowest, height);
    highest = Math.max(highest, height);
  }
  return [Math.floor(lowest), Math.ceil(highest)];
}

function bothHeights(one: Heights, other: Heights): Heights {
  return [Math.min(one[0], other[0]), Math.max(one[1], other[1])];
}

/** What the directory says of a page wherever it names it. */
function namedBy(
  page: StaysOnPage,
  start: ExactDate,
  radius: number,
): Omit<Named, 'bytes' | 'own' | 'reached'> {
  const { cell, kept, stays, tile } = page;
  let [from, to, longest, largest, reach] = [endOf(cell), cell.from, 0n, 0, 0];
  for (const stay of stays) {
    if (stay.from < from) from = stay.from;
    if (stay.to > to) to = stay.to;
    const lasts = lastsOf(stay);
    if (lasts && toNanoseconds(lasts) > longest) longest = toNanoseconds(lasts);
    largest = Math.max(largest, stay.size);
    reach = Math.max(reach, stay.reach);
  }
  if (from < cell.from) from = cell.from;
  if (to > endOf(cell)) to = endOf(cell);
  const [standsFor] = stays.map(({ standsFor }) => standsFor);
  const models = new Map(stays.flatMap(({ model }) => (model ? [[model.page, linkOf(model)]] : [])));
  return {
    entry: {
      ...linkOf(page),
      tile,
      heights: heightsOf(stays),
      dates: { from: addSpan(start, spanOf(from)), to: addSpan(start, spanOf(to)) },
      largest,
      reach: upToMillimetres(reach),
      ...(stays.every(lastsOf) && { longest: spanOf(longest) }),
      ...(standsFor !== undefined && { standsFor }),
      models: [...models.values()],
    },
    kept,
    goneFrom: standsFor === undefined ? Number.POSITIVE_INFINITY : goneFrom(radius, standsFor),
    from,
    to,
  };
}

/** On the tiles of this level and of finer ones, whatever comes out in a picture is far smaller than what is out already. */
function goneFrom(radius: number, standsFor: number): number {
  let level = 0;
  while (level < FINEST && standsFor < 2 * GONE * pixelAt(radius, level)) level += 1;
  return level;
}

/** A length that says no less than it should, in few digits. */
function upToMillimetres(length: number): number {
  return Math.ceil(length * 1000) / 1000;
}

function linkOf({ page, bytes }: PageLink): PageLink {
  return { page, bytes };
}

/** Every tile that may have a page, and all that these lie in, each under a number. */
class Tree {
  readonly #numbers = new Map<string, number>();
  readonly #tiles: { readonly tile: Tile; readonly over: number; readonly quarters: number[] }[] = [];

  get size(): number {
    return this.#tiles.length;
  }

  numberOf(tile: Tile): number {
    const known = this.#numbers.get(wordOf(tile));
    if (known !== undefined) return known;
    const { face, level, x, y } = tile;
    const above = { face, level: level - 1, x: Math.floor(x / 2), y: Math.floor(y / 2) };
    const over = level > 0 ? this.numberOf(above) : -1;
    const number = this.#tiles.push({ tile, over, quarters: [] }) - 1;
    this.#numbers.set(wordOf(tile), number);
    this.#tiles[over]?.quarters.push(number);
    return number;
  }

  tile(number: number): Tile {
    return this.#at(number).tile;
  }

  /** The number of the tile that a tile is a quarter of. A whole face has none, and that is -1. */
  over(number: number): number {
    return this.#at(number).over;
  }

  /** The tiles from a level down that something stands in or reaches into, with the heights of the ground under it. */
  reachedBy(reaches: readonly Reaching[], level: number): Map<number, Heights> {
    const reached = new Map<number, Heights>();
    const goInto = (number: number, there: readonly Reaching[]): void => {
      const { tile, quarters } = this.#at(number);
      const inside = there.filter((one) => reachesInto(one, tile));
      if (inside.length === 0) return;
      if (tile.level >= level) reached.set(number, heightsOf(inside));
      for (const quarter of quarters) goInto(quarter, inside);
    };
    for (const [number, { over }] of this.#tiles.entries()) if (over < 0) goInto(number, reaches);
    return reached;
  }

  #at(number: number) {
    const known = this.#tiles[number];
    if (!known) throw new Error(`The directory knows no tile ${number}.`);
    return known;
  }
}

/**
 * Cuts a stretch of dates in halves, and those again, until the names in no page of the directory take more than `most`.
 * A half that is not yet so light that the cut was worth it is cut again as well, before anybody says that it was not.
 */
function cutInTime(cell: Cell, there: readonly Named[], tree: Tree, most = HEAVY): Pieces {
  const whole = { pieces: [cell], fullest: fullestOf(there, tree) };
  const isParted = there.some(({ from, to }) => from > cell.from || to < endOf(cell));
  if (whole.fullest <= most || !isParted) return whole;
  const length = cell.length / 2n;
  const light = whole.fullest * WORTH_A_CUT;
  const halves = [cell.from, cell.from + length].map((from) => {
    const half = { from, length };
    const inHalf = there.filter((page) => isIn(half, page));
    return cutInTime(half, inHalf, tree, Math.min(most, light));
  });
  const fullest = Math.max(...halves.map((half) => half.fullest));
  const isWorthIt = whole.fullest > ROOM ? fullest < whole.fullest : fullest <= light;
  return isWorthIt ? { pieces: halves.flatMap(({ pieces }) => pieces), fullest } : whole;
}

interface Pieces {
  readonly pieces: readonly Cell[];
  /** How many bytes the names of pages of stays take in the fullest page of the directory. */
  readonly fullest: number;
}

function fullestOf(there: readonly Named[], tree: Tree): number {
  const taken = new Float64Array(tree.size);
  for (const page of there) {
    for (const number of page.reached.keys()) {
      if (isNamedFor(page, tree.tile(number))) taken[number] = (taken[number] as number) + page.bytes;
    }
  }
  return taken.reduce((most, bytes) => Math.max(most, bytes), 0);
}

function endOf({ from, length }: Cell): bigint {
  return from + length;
}

function isIn(cell: Cell, { from, to }: Pick<Named, 'from' | 'to'>): boolean {
  return from < endOf(cell) && to > cell.from;
}

/** What the directory says of each tile that has a page of its own, in one piece of the dates. */
function entriesOf(there: readonly Named[], tree: Tree, coarsest: number): [Tile, LivesEntry][] {
  // A tile has one where something of its level or of a finer one stands in it or reaches into it.
  const pages = new Map<number, StaysPage[]>();
  for (const { own } of there) {
    for (const number of own) {
      for (let at = number; at >= 0 && !pages.has(at); at = tree.over(at)) {
        if (tree.tile(at).level < coarsest) break;
        pages.set(at, []);
      }
    }
  }
  const heights = new Map<number, Heights>();
  for (const page of there) {
    for (const [number, own] of page.reached) {
      heights.set(number, bothHeights(heights.get(number) ?? own, own));
      if (isNamedFor(page, tree.tile(number))) pages.get(number)?.push(page.entry);
    }
  }
  const below = new Map<number, [boolean, boolean, boolean, boolean]>();
  for (const number of pages.keys()) {
    const { x, y } = tree.tile(number);
    const quarters = below.get(tree.over(number)) ?? [false, false, false, false];
    quarters[(x % 2) + 2 * (y % 2)] = true;
    below.set(tree.over(number), quarters);
  }
  return [...pages].map(([number, pages]) => {
    const entry = {
      pages,
      heights: heights.get(number) as Heights,
      below: below.get(number) ?? ([false, false, false, false] as const),
    };
    return [tree.tile(number), entry];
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
