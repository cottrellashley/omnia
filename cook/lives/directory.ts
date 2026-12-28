import {
  GONE,
  type Heights,
  type LivesEntry,
  type LivesOutside,
  type StaysPage,
} from '../../contract/lives.ts';
import { FINEST, pixelAt, type Tile } from '../../contract/tiles.ts';
import { addSpan, type ExactDate, spanBetween, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import { inOrder } from '../block.ts';
import { BESIDE, bytesToName, MOST_UNPACKED } from '../directory/heavy.ts';
import type { DirectoryPage } from '../page.ts';
import { type Cell, cellRound, endOf, stretchRound } from './cut.ts';
import type { ListedLives, ListedPage } from './listed.ts';
import type { Carried } from './standing.ts';
import { bothHeights, Tree } from './tree.ts';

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

/**
 * Writes the directory of what stands on a plate: a page for each tile with anything in it, and each piece of the dates.
 * The pages of stays may have been listed at several times, each list for itself.
 */
export function directoryOfLives(
  { of, radius, plate }: Pick<Carried, 'of' | 'radius' | 'plate'>,
  lists: readonly ListedLives[],
  release: { readonly name: string; readonly start: ExactDate },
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
      return pages.map((page) =>
        namedBy(page, own, further, { tree, coarsest, radius, start: release.start }),
      );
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
  readonly start: ExactDate;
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
  { tree, coarsest, radius, start }: Among,
): Named {
  const { from, to } = entry.dates;
  const { standsFor } = entry;
  const inTree = reached.flatMap(([at, lowest, highest]): [number, Heights][] => {
    const number = numbers[at] as number;
    return [number, ...(further.get(number) ?? [])].map((number) => [number, [lowest, highest]]);
  });
  return {
    entry,
    bytes: bytesToName(entry),
    kept,
    goneFrom: standsFor === undefined ? Number.POSITIVE_INFINITY : goneFrom(radius, standsFor),
    from: toNanoseconds(spanBetween(start, from)),
    to: toNanoseconds(spanBetween(start, to)),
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
