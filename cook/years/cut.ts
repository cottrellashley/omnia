import { acrossGrid } from '../../contract/grids.ts';
import { TILE_PIXELS } from '../../contract/tiles.ts';
import { addSpan, type ExactDate } from '../../contract/time/dates.ts';
import type { Notches } from '../../contract/time/notches.ts';
import { MOST_DATES, NOT_YET, type Years } from '../../contract/years.ts';
import { type Runs, runsOf } from './runs.ts';

/*
 * The history of one tile, cut into pages.
 *
 * A town changes on many more dates than a page has room for, and mostly by a pixel or two. In a page, too, each pixel is
 * covered once and not twice. So a page tells a little less than the plans do, in two ways, and at any one time only for a
 * few pixels in a hundred.
 *
 * Where a house gave way to another, the ground is bare for a while. The shortest of those times are left out.
 *
 * What is left is gathered, and shown together at the last of some dates. Between two dates of a page the outline moves
 * evenly, so what was gathered comes bit by bit. Where much changes on one date, as in a fire, that date and the instant
 * before it are both dates of the page. So it comes all at once, and on the right day.
 */

/**
 * How many pixels of a tile may be shown wrongly at one time, for each of those two reasons, while so many are covered. It
 * is half as many as lie along the edge of a square with so many pixels. A place that is small on its tile hardly takes
 * more room when it is told better, so there it is never more than an eighth of them.
 */
export function mayDiffer(covered: number): number {
  return Math.min(covered / 8, 2 * Math.sqrt(covered));
}

/** What one page of a tile holds. It serves from its first date on, and the page after it from the last. */
export interface CutOfYears {
  readonly dates: Notches;
  readonly years: Years;
}

/** Dates by their places in a list: from one on, and up to another. A place past the end of the list never comes. */
export interface Lasting {
  readonly from: number;
  readonly until: number;
}

/**
 * Cuts the history of a tile into pages, from the first date on which anything stands there. None takes many more bytes
 * over the line than there is room for, as long as fewer dates make it lighter.
 */
export function cutByDate(runs: Runs, { from: first }: Lasting, dates: Notches, room: number): CutOfYears[] {
  const own = withOwnDates(runs, first, dates.length);
  const bridged = withoutShortGaps(own.runs, own.places.length);
  const chosen = chooseDates(bridged, own.places.length);
  const rounded = roundedTo(bridged, chosen);
  const exact = chosen.map(({ at, isBefore }): ExactDate => {
    const date = dates[own.places[at] as number] as ExactDate;
    return isBefore ? addSpan(date, AN_INSTANT_BACK) : date;
  });
  return pageEnds(rounded, chosen.length).flatMap((ends) => {
    return pagesWithin(rounded, ends, room).map(({ from, to, years }): CutOfYears => {
      return { dates: exact.slice(from, to + 1), years };
    });
  });
}

const AN_INSTANT_BACK = { days: 0, nanoseconds: -1 };

/**
 * The same runs, by the places of their dates in a list of the dates on which this tile changes. `places` says where each of
 * them stands in the list of all. All that came before the first date is there from that date on.
 */
function withOwnDates(
  { starts, list }: Runs,
  first: number,
  never: number,
): { runs: Runs; places: Int32Array } {
  const all = Int32Array.from(list, (date) => Math.max(first, date)).sort();
  const own = [first, ...all.filter((date, at) => date > first && date < never && date !== all[at - 1])];
  const places = Int32Array.from(own);
  const placeOf = new Map(own.map((date, at) => [date, at]));
  return {
    places,
    runs: { starts, list: list.map((date) => placeOf.get(Math.max(first, date)) ?? places.length) },
  };
}

/**
 * Leaves out as many of the times in which a pixel is bare between two runs as it can, so that never too many of them are
 * left out at once. Whenever there would be too many, the one that lasts the longest from then on is kept.
 */
function withoutShortGaps(runs: Runs, dates: number): Runs {
  const { starts, list } = runs;
  const covered = coveredOn(runs, dates);
  /** For each date, the gaps that begin on it, each as the place in the list of the end of the run before. */
  const begin = groupedByDate(dates, function* () {
    for (let pixel = 0; pixel + 1 < starts.length; pixel += 1) {
      for (let run = starts[pixel] as number; run + 2 < (starts[pixel + 1] as number); run += 2) {
        yield [list[run + 1] as number, run + 1];
      }
    }
  });
  const endOf = (gap: number) => list[gap + 1] as number;
  const isLeftOut = new Uint8Array(list.length);
  const ends = new Int32Array(dates + 1);
  const open = heapBy(endOf);
  let many = 0;
  for (let date = 0; date < dates; date += 1) {
    many -= ends[date] as number;
    for (const gap of begin(date)) {
      open.add(gap);
      isLeftOut[gap] = 1;
      ends[endOf(gap)] = (ends[endOf(gap)] as number) + 1;
      many += 1;
    }
    while (many > mayDiffer(covered[date] as number)) {
      const longest = open.takeMost() as number;
      isLeftOut[longest] = 0;
      ends[endOf(longest)] = (ends[endOf(longest)] as number) - 1;
      many -= 1;
    }
  }
  return runsOf(starts.length - 1, (pixel, add) => {
    let run = starts[pixel] as number;
    const end = starts[pixel + 1] as number;
    while (run < end) {
      const from = list[run] as number;
      while (run + 2 < end && isLeftOut[run + 1] === 1) run += 2;
      add(from, list[run + 1] as number);
      run += 2;
    }
  });
}

/** How many pixels are covered from each date on. */
function coveredOn({ list }: Runs, dates: number): Int32Array {
  const covered = new Int32Array(dates + 1);
  for (let at = 0; at < list.length; at += 1) {
    covered[list[at] as number] = (covered[list[at] as number] as number) + (at % 2 === 0 ? 1 : -1);
  }
  for (let date = 1; date <= dates; date += 1) {
    covered[date] = (covered[date] as number) + (covered[date - 1] as number);
  }
  return covered;
}

/** Sorts what happens by its date, and then gives all that happens on one. What never comes is left out. */
function groupedByDate(
  dates: number,
  all: () => Generator<[date: number, what: number]>,
): (date: number) => Int32Array {
  const starts = new Uint32Array(dates + 2);
  for (const [date] of all()) if (date < dates) starts[date + 2] = (starts[date + 2] as number) + 1;
  for (let date = 2; date <= dates + 1; date += 1) {
    starts[date] = (starts[date] as number) + (starts[date - 1] as number);
  }
  const sorted = new Int32Array(starts[dates + 1] as number);
  for (const [date, what] of all()) {
    if (date >= dates) continue;
    sorted[starts[date + 1] as number] = what;
    starts[date + 1] = (starts[date + 1] as number) + 1;
  }
  return (date) => sorted.subarray(starts[date], starts[date + 1]);
}

/** Some numbers, of which the one that counts most is always at hand. */
function heapBy(count: (one: number) => number) {
  const held: number[] = [];
  const isLess = (a: number, b: number) => count(held[a] as number) < count(held[b] as number);
  const swap = (a: number, b: number) => {
    [held[a], held[b]] = [held[b] as number, held[a] as number];
  };
  return {
    add(one: number): void {
      held.push(one);
      for (let at = held.length - 1; at > 0; ) {
        const over = (at - 1) >> 1;
        if (!isLess(over, at)) break;
        swap(over, at);
        at = over;
      }
    },
    takeMost(): number | undefined {
      const most = held[0];
      const last = held.pop();
      if (held.length > 0 && last !== undefined) held[0] = last;
      for (let at = 0; 2 * at + 1 < held.length; ) {
        const [left, right] = [2 * at + 1, 2 * at + 2];
        const under = right < held.length && isLess(left, right) ? right : left;
        if (!isLess(at, under)) break;
        swap(at, under);
        at = under;
      }
      return most;
    },
  };
}

/** A date that the pages have: one on which the tile changes, or the instant before it. */
interface Chosen {
  readonly at: number;
  readonly isBefore: boolean;
}

/**
 * Chooses dates, as few as will do. Up to the next one, the tile never differs from how it is on a chosen date by more than
 * half of what is allowed. So it differs by no more than all of it from how it is on the next one.
 */
function chooseDates(runs: Runs, dates: number): Chosen[] {
  const { starts, list } = runs;
  const covered = coveredOn(runs, dates);
  const changing = groupedByDate(dates, function* () {
    for (let pixel = 0; pixel + 1 < starts.length; pixel += 1) {
      for (let at = starts[pixel] as number; at < (starts[pixel + 1] as number); at += 1) {
        yield [list[at] as number, pixel];
      }
    }
  });
  const chosen: Chosen[] = [{ at: 0, isBefore: false }];
  /** The pixels that are not as they were on the last date that was chosen, and the last date on which any changed. */
  let other = new Set<number>();
  let [lastChange, least] = [0, covered[0] as number];
  const choose = (at: number, isBefore = false) => {
    chosen.push({ at, isBefore });
    other = new Set();
    least = covered[at] as number;
  };
  for (let date = 1; date < dates; date += 1) {
    const pixels = changing(date);
    if (pixels.length === 0) continue;
    const [before, after] = [covered[date - 1] as number, covered[date] as number];
    if (pixels.length > mayDiffer(Math.min(before, after)) / 2) {
      choose(date, true);
      choose(date);
    } else {
      const more = pixels.reduce((sum, pixel) => sum + (other.has(pixel) ? -1 : 1), 0);
      if (other.size + more > mayDiffer(Math.min(least, after)) / 2) choose(lastChange);
      for (const pixel of pixels) if (!other.delete(pixel)) other.add(pixel);
      least = Math.min(least, after);
    }
    lastChange = date;
  }
  if ((chosen.at(-1) as Chosen).at < lastChange) choose(lastChange);
  return chosen;
}

/** The same runs, by the places of the dates that were chosen. What comes and goes between two of them is left out. */
function roundedTo({ starts, list }: Runs, chosen: readonly Chosen[]): Runs {
  /** The place of the first chosen date that is no earlier than another. */
  const placeOf = (date: number) => {
    let [before, reached] = [-1, chosen.length];
    while (reached - before > 1) {
      const middle = (before + reached) >> 1;
      const { at, isBefore } = chosen[middle] as Chosen;
      if (at < date || (at === date && isBefore)) before = middle;
      else reached = middle;
    }
    return reached;
  };
  return runsOf(starts.length - 1, (pixel, add) => {
    let [from, until] = [-1, -1];
    for (let run = starts[pixel] as number; run < (starts[pixel + 1] as number); run += 2) {
      const [begins, ends] = [placeOf(list[run] as number), placeOf(list[run + 1] as number)];
      if (begins >= ends) continue;
      if (begins > until) {
        if (until >= 0) add(from, until);
        from = begins;
      }
      until = ends;
    }
    if (until >= 0) add(from, until);
  });
}

/** The dates of a page, as the places of its first and of its last one among those that were chosen. */
interface Ends {
  readonly from: number;
  readonly to: number;
}

/** Where each page begins and ends. The next one begins where it ends. */
function pageEnds({ starts, list }: Runs, dates: number): Ends[] {
  /** For each date, since when a pixel had been bare that is covered again on it: the latest of those. */
  const bareSince = new Int32Array(dates).fill(-1);
  for (let pixel = 0; pixel + 1 < starts.length; pixel += 1) {
    for (let run = (starts[pixel] as number) + 2; run < (starts[pixel + 1] as number); run += 2) {
      const date = list[run] as number;
      bareSince[date] = Math.max(bareSince[date] as number, list[run - 1] as number);
    }
  }
  const isAgainOn = (date: number, from: number) => (bareSince[date] as number) > from;
  const ends: Ends[] = [];
  for (let from = 0; ; ) {
    let to = Math.min(dates - 1, from + MOST_DATES - 1);
    for (let date = from + 1; date < to; date += 1) if (isAgainOn(date, from)) to = date;
    ends.push({ from, to });
    // A pixel that is covered for a second time on the last date of a page is told by the next one.
    if (to === dates - 1 && !isAgainOn(to, from)) return ends;
    from = to;
  }
}

/**
 * How many bytes a page takes over the line for each of its numbers that is not as the one to its left and the one over it.
 * Pages of real outlines that take more than 10 KB need from 0.7 to 0.92. It is worked out from the numbers, and not from
 * the packed page, because two machines may pack one page to two sizes, and have to cut it alike.
 */
const BYTES_EACH = 0.92;

/** The page between two ends, or two of half as many dates in its place wherever it takes more than there is room for. */
function pagesWithin(runs: Runs, { from, to }: Ends, room: number): (Ends & { readonly years: Years })[] {
  const years = yearsBetween(runs, from, to);
  const unlike = numbersUnlike(years.from) + numbersUnlike(years.until);
  if (to - from < 2 || unlike * BYTES_EACH <= room) return [{ from, to, years }];
  const middle = Math.floor((from + to) / 2);
  return [...pagesWithin(runs, { from, to: middle }, room), ...pagesWithin(runs, { from: middle, to }, room)];
}

const ACROSS = acrossGrid(TILE_PIXELS);

/** How many numbers of a grid are not as the one to their left or not as the one over them. */
function numbersUnlike(grid: Uint8Array): number {
  let unlike = 0;
  for (let at = ACROSS; at < grid.length; at += 1) {
    if (grid[at] !== grid[at - 1] || grid[at] !== grid[at - ACROSS]) unlike += 1;
  }
  return unlike;
}

/** The numbers of a page that serves from one of the chosen dates up to another. */
function yearsBetween({ starts, list }: Runs, first: number, last: number): Years {
  const pixels = starts.length - 1;
  const from = new Uint8Array(pixels).fill(NOT_YET);
  const until = new Uint8Array(pixels).fill(NOT_YET);
  for (let pixel = 0; pixel < pixels; pixel += 1) {
    for (let run = starts[pixel] as number; run < (starts[pixel + 1] as number); run += 2) {
      const [begins, ends] = [list[run] as number, list[run + 1] as number];
      if (ends <= first) continue;
      if (begins <= last) {
        from[pixel] = Math.max(0, begins - first);
        until[pixel] = ends <= last ? ends - first : NOT_YET;
      }
      break;
    }
  }
  return { from, until };
}
