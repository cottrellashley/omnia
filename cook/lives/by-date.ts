import type { StaysPage } from '../../contract/lives.ts';
import type { MapPieces } from '../../contract/tiles-by-date.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { type Notches, notchAt } from '../../contract/time/notches.ts';
import { BESIDE, MOST_UNPACKED } from '../directory/heavy.ts';

/*
 * How the directory of what stands on the ground is cut by date.
 *
 * A page for a piece of the dates names whatever is there on any of them. So the longer a piece is, the more its page
 * holds that nobody needs on the date that he looks at. The shortest pieces are as long as every page has room for, and
 * each level of the tiles takes 1, 2, 4 or more of them together. What lies close by is little, so its pieces are long.
 */

/** What the names of the pages of stays may take in one page of the directory. */
const ROOM = MOST_UNPACKED - BESIDE;

/**
 * Where they would take more than this, the dates are cut into pieces. It is well under what a page has room for, because
 * whoever looks at a town waits for all of the page.
 */
export const HEAVY = (3 / 4) * MOST_UNPACKED;

/**
 * One date cannot be cut. Where the fullest one alone takes nearly as much as that, the pages of its level may hold
 * more, so that this one date takes no more than such a share of them. They would be cut into very many pieces otherwise.
 */
const SHARE_OF_A_DATE = 3 / 4;

/** Something in the pages of the directory for a tile, how much it takes there, and on which dates they need it. */
export interface Named {
  readonly bytes: number;
  readonly dates: StaysPage['dates'];
}

/** All that the pages of the directory for one tile hold, of one level. */
export interface NamedFor {
  readonly level: number;
  readonly named: readonly Named[];
}

/** From one place in the list of dates up to another, which no longer belongs to it. */
interface Places {
  readonly from: number;
  readonly to: number;
}

interface Placed extends Places {
  readonly bytes: number;
}

/** A tile whose names do not all have room in one page, with the places of their dates. */
interface Large {
  readonly level: number;
  readonly named: readonly Placed[];
}

/**
 * Cuts the dates into pieces, so that no page of the directory is too large. `starts` are all the dates on which a page of
 * stays begins to serve, in order: a cut anywhere else would let no page go.
 */
export function cutByDate(tiles: readonly NamedFor[], starts: Notches, finest: number): MapPieces {
  const large = tiles
    .filter(({ named }) => total(named) > HEAVY)
    .map(({ level, named }): Large => ({ level, named: named.map((one) => placedIn(starts, one)) }));
  const levels = Array.from({ length: finest + 1 }, (_, level) => large.filter((one) => one.level === level));
  const most = levels.map((ofLevel) => mostOf(ofLevel, starts.length));
  const cuts = shortestPieces(large, most, starts.length);
  let together = 1;
  while (together < cuts.length) together *= 2;
  // From the finest level up, so that a page of the directory never speaks of more dates than those of its quarters.
  const byLevel = levels.toReversed().map((ofLevel, up) => {
    together = mostTogether(ofLevel, [...cuts, starts.length], most[finest - up] as number, together);
    return together;
  });
  return { starts: cuts.map((at) => starts[at] as ExactDate), together: byLevel.toReversed() };
}

/** Every date on which one of some pages begins to serve, each once and in order. */
export function startsOf(pages: readonly Pick<Named, 'dates'>[]): Notches {
  const inOrder = pages.map(({ dates }) => dates.from).sort(compareDates);
  return inOrder.filter((date, at) => at === 0 || compareDates(inOrder[at - 1] as ExactDate, date) < 0);
}

function placedIn(starts: Notches, { bytes, dates }: Named): Placed {
  const last = notchAt(starts, dates.to);
  // A page that ends as another begins shares no date with it.
  const isOver = compareDates(starts[last] as ExactDate, dates.to) === 0;
  return { bytes, from: notchAt(starts, dates.from), to: isOver ? last : last + 1 };
}

/** How many bytes the names in a page for a tile of a level may take. */
function mostOf(tiles: readonly Large[], dates: number): number {
  const onOneDate = tiles.reduce((most, tile) => Math.max(most, fullestDate(tile, dates)), 0);
  const most = Math.max(HEAVY, onOneDate / SHARE_OF_A_DATE);
  // Where one date alone has no room, the cook says so. Then the others need no cut that serves nobody.
  return onOneDate > ROOM ? most : Math.min(most, ROOM);
}

/** How many bytes the names for a tile take on the date with the most. */
function fullestDate({ named }: Large, dates: number): number {
  const steps = new Float64Array(dates + 1);
  for (const { from, to, bytes } of named) {
    steps[from] = (steps[from] as number) + bytes;
    steps[to] = (steps[to] as number) - bytes;
  }
  let [now, most] = [0, 0];
  for (const step of steps) {
    now += step;
    most = Math.max(most, now);
  }
  return most;
}

/** The places in the list of dates where the shortest pieces begin: each piece is as long as every page has room for. */
function shortestPieces(tiles: readonly Large[], most: readonly number[], dates: number): number[] {
  const cuts = [0];
  for (let from = 0; ; cuts.push(from)) {
    const start = from;
    const end = tiles.reduce(
      (end, tile) => Math.min(end, endOf(tile, start, most[tile.level] as number)),
      dates,
    );
    if (end >= dates) return cuts;
    from = end;
  }
}

/** The first date on which the names for a tile no longer have room in a page that begins at one of the dates. */
function endOf({ named }: Large, start: number, most: number): number {
  const inOrder = named.filter(({ to }) => to > start).sort((a, b) => a.from - b.from);
  let bytes = 0;
  for (const one of inOrder) {
    bytes += one.bytes;
    // What is there on the first date is always named, even where the page is too large with that alone.
    if (bytes > most && one.from > start) return one.from;
  }
  return Number.POSITIVE_INFINITY;
}

/** How many of the shortest pieces the pages for some tiles can take together. `cuts` has the end of the dates as well. */
function mostTogether(
  tiles: readonly Large[],
  cuts: readonly number[],
  most: number,
  atMost: number,
): number {
  const count = cuts.length - 1;
  for (let together = atMost; together > 1; together /= 2) {
    const pieces = Array.from({ length: Math.ceil(count / together) }, (_, at): Places => {
      const [from, to] = [cuts[at * together], cuts[Math.min(count, (at + 1) * together)]];
      return { from: from as number, to: to as number };
    });
    if (tiles.every((tile) => pieces.every((piece) => takenIn(tile, piece) <= most))) return together;
  }
  return 1;
}

function takenIn({ named }: Large, piece: Places): number {
  return total(named.filter(({ from, to }) => from < piece.to && to > piece.from));
}

function total(named: readonly Pick<Named, 'bytes'>[]): number {
  return named.reduce((sum, { bytes }) => sum + bytes, 0);
}
