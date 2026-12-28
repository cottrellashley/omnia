import type { TileEntry } from '../../contract/directory.ts';
import type { MapOutside } from '../../contract/outside.ts';
import type { Tile } from '../../contract/tiles.ts';
import { type MapPiece, type MapPieces, piecesOver } from '../../contract/tiles-by-date.ts';
import { addSpan, compareDates, type ExactDate, nanosecondsInDigits } from '../../contract/time/dates.ts';
import { type Notches, notchAt } from '../../contract/time/notches.ts';
import { BESIDE, MOST_UNPACKED } from '../directory/heavy.ts';
import { type DrawnLayer, pageBelow, type TilePage, tilePages, wordOf } from './entries.ts';
import { levelsInTime } from './keys.ts';

/** A page of the directory for the tiles of a map, for one piece of its dates or for all of them. */
export interface TilePageByDate extends TilePage, MapPiece {}

/** The pages of the directory for the tiles of a map, and how they are cut by date, where they have to be. */
export interface PagesByDate extends Pick<MapOutside, 'pieces'> {
  readonly pages: readonly TilePageByDate[];
}

/**
 * The pages of the directory for the tiles of a map, from its layers at every level. `start` is the first date of the map.
 * Where any of them would be too large with all its dates, they are cut by date.
 *
 * A page for a piece of the dates tells what serves on any of them. What lasts longer is told in every piece that it
 * reaches into. So a piece is as long as it can be, and each level down has pieces that are 1, 2, 4 or more times as long
 * as the shortest.
 *
 * It tells no level in time after the first at which one key of the layer serves the whole piece. Whoever runs so fast
 * that even this one passes too soon would need another page of the directory for every picture as well. So how large a
 * page is does not depend on how many dates the map has in all.
 */
export function pagesByDate(
  levels: readonly (readonly DrawnLayer[])[],
  start: ExactDate,
  most = MOST_UNPACKED - BESIDE,
): PagesByDate {
  const pages = tilePages(levels);
  const large = pages.filter(({ entries }) => sizeOf(entries) > most);
  if (large.length === 0) return { pages };
  const dates = datesOf(levels, start);
  const listing = listingOn(levels, dates);
  const listed = large.map(({ over, entries }) => ({ level: over.level, entries: entries.map(listing) }));
  const starts = shortestPieces(
    listed.map(({ entries }) => entries),
    dates.length,
    most,
  );
  if (starts.length < 2) return { pages };
  const together = Array.from({ length: Math.max(1, levels.length - 2) }, (_, level) => {
    const ofLevel = listed.flatMap((page) => (page.level === level ? [page.entries] : []));
    return mostTogether(ofLevel, [...starts, dates.length], most);
  });
  const map = {
    pieces: { starts: starts.map((at) => dates[at] as ExactDate), together },
    finest: levels.length - 1,
  };
  return { pieces: map.pieces, pages: inPieces(pages, map, dates, listing) };
}

/** The start of a map, and every later date at which any of its layers has a key. */
function datesOf(levels: readonly (readonly DrawnLayer[])[], start: ExactDate): Notches {
  const later = new Map<string, ExactDate>();
  for (const { from } of levels.flat().flatMap(({ keys }) => keys)) {
    if (compareDates(from, start) > 0) later.set(`${from.day} ${nanosecondsInDigits(from)}`, from);
  }
  return [start, ...[...later.values()].sort(compareDates)];
}

/** Some of the dates of a map: from one place in their list up to another. */
interface Places {
  readonly from: number;
  readonly to: number;
}

/** An entry of a page with all its dates, with the places of its cuts among the dates of the map. */
interface Listed {
  readonly entry: TileEntry;
  readonly cuts: readonly number[];
  /** How many bytes all the cuts before each of them take, and at last all of them. */
  readonly bytes: readonly number[];
  /** How many bytes the entry takes without its cuts. */
  readonly alone: number;
  /** Whether a page for some of the dates tells this level in time. */
  isTold(places: Places): boolean;
}

function listingOn(levels: readonly (readonly DrawnLayer[])[], dates: Notches): (entry: TileEntry) => Listed {
  const placeOf = (date: ExactDate) => Math.max(0, notchAt(dates, date));
  /** For each layer at each level of the tiles, the places of the keys that each level in time keeps. */
  const kept = Map.groupBy(
    levels.flatMap((layers, level) => {
      return layers.map(({ layer, plate, tells, keys, end }) => {
        const places = keys.map(({ from }) => placeOf(from));
        const inTime = levelsInTime(keys, end).map((kept) => kept.map(({ at }) => places[at] as number));
        return { called: JSON.stringify([layer, plate, level]), tells, inTime };
      });
    }),
    ({ called }) => called,
  );
  return (entry) => {
    const { layer, plate, tile, halved, cuts } = entry;
    const lots = kept.get(JSON.stringify([layer, plate, tile.level])) ?? [];
    const finer = lots.find(({ tells }) => !tells || tells(wordOf(tile)))?.inTime[halved - 1];
    const bytes = [0];
    for (const cut of cuts) bytes.push((bytes.at(-1) as number) + sizeOf(cut));
    return {
      entry,
      cuts: cuts.map(({ from }) => placeOf(from)),
      bytes,
      alone: sizeOf({ ...entry, cuts: [] }),
      isTold: ({ from, to }) => !finer || (finer[lastBefore(finer, to)] ?? from) > from,
    };
  };
}

/** The place in a list of the last number that is less than another, or -1. */
function lastBefore(numbers: readonly number[], number: number): number {
  let [reached, ahead] = [-1, numbers.length];
  while (ahead - reached > 1) {
    const middle = (reached + ahead) >> 1;
    if ((numbers[middle] as number) < number) reached = middle;
    else ahead = middle;
  }
  return reached;
}

/** Which cuts of an entry a page for some of the dates tells: from one up to another, which it leaves out. */
function toldIn({ entry, cuts }: Listed, { from, to }: Places): Places & { readonly isOnTheWay: boolean } {
  const [first, last] = [Math.max(0, lastBefore(cuts, from + 1)), lastBefore(cuts, to)];
  // Where the last one goes over into one that begins after the piece, that one is told as well.
  const isOnTheWay = entry.cuts[last]?.blends === true;
  return { from: first, to: last + (isOnTheWay ? 2 : 1), isOnTheWay };
}

/** A link says how many bytes its page takes once it is packed. Two machines may pack to two sizes, so all count alike. */
const ANY_BYTES = 99_999;

/** How many bytes something takes in a page, with the comma after it. */
function sizeOf(told: unknown): number {
  const text = JSON.stringify(told, (field, value) => (field === 'bytes' ? ANY_BYTES : value));
  return Buffer.byteLength(text) + 1;
}

/** Whether a page has room for some of its dates. If it has, it has room for any part of them. */
function hasRoom(page: readonly Listed[], places: Places, most: number): boolean {
  let all = 0;
  for (const one of page) {
    if (!one.isTold(places)) continue;
    const { from, to } = toldIn(one, places);
    all += one.alone + (one.bytes[to] as number) - (one.bytes[from] as number);
    if (all > most) return false;
  }
  return true;
}

/** The places in the list of dates where the shortest pieces begin: each piece is as long as every page has room for. */
function shortestPieces(pages: readonly (readonly Listed[])[], dates: number, most: number): number[] {
  const starts = [0];
  for (let from = 0; ; starts.push(from)) {
    let end = dates;
    for (const page of pages) {
      if (hasRoom(page, { from, to: end }, most)) continue;
      // One date is always told, even where the page is too large with that alone. The cook then says so.
      let fits = from + 1;
      while (end - fits > 1) {
        const middle = (fits + end) >> 1;
        if (hasRoom(page, { from, to: middle }, most)) fits = middle;
        else end = middle;
      }
      end = fits;
    }
    if (end >= dates) return starts;
    from = end;
  }
}

/** How many of the shortest pieces every one of some pages can take together. `starts` has the end as well. */
function mostTogether(
  pages: readonly (readonly Listed[])[],
  starts: readonly number[],
  most: number,
): number {
  const count = starts.length - 1;
  const pieces = (together: number) => {
    return Array.from({ length: Math.ceil(count / together) }, (_, at): Places => {
      const [from, to] = [starts[at * together], starts[Math.min(count, (at + 1) * together)]];
      return { from: from as number, to: to as number };
    });
  };
  let together = 1;
  while (together < count) together *= 2;
  for (; together > 1; together /= 2) {
    const all = pieces(together);
    if (pages.every((page) => all.every((places) => hasRoom(page, places, most)))) break;
  }
  return together;
}

/**
 * The pages for each piece of the dates. Such a page is there only where the page over it names a grid, on a tile of the
 * level between and in a piece that shares a date with it. Elsewhere each of its tiles looks like the tile over it.
 */
function inPieces(
  pages: readonly TilePage[],
  map: Pick<MapOutside, 'finest'> & { readonly pieces: MapPieces },
  dates: Notches,
  listing: (entry: TileEntry) => Listed,
): TilePageByDate[] {
  const open = new Map<string, Set<number | undefined>>();
  return pages.flatMap(({ over, entries }) => {
    const isOpen = open.get(wordOf(over));
    const listed = entries.map(listing);
    return piecesOver(map, over).flatMap((dated): TilePageByDate[] => {
      if (over.level > 0 && !isOpen?.has(dated.piece)) return [];
      const { from, to } = dated;
      const places = { from: from ? notchAt(dates, from) : 0, to: to ? notchAt(dates, to) : dates.length };
      const told = listed.flatMap((one) => (one.isTold(places) ? [entryFor(one, places)] : []));
      const page = { over, ...dated, entries: eachLevelOnce(told) };
      for (const { below, piece } of opensBelow(map, page)) {
        const opened = open.get(wordOf(below)) ?? new Set();
        open.set(wordOf(below), opened.add(piece));
      }
      return [page];
    });
  });
}

const A_NANOSECOND = { days: 0, nanoseconds: 1 };

/** What an entry says of some of the dates. */
function entryFor(listed: Listed, places: Places): TileEntry {
  const { cuts, end, ...rest } = listed.entry;
  const { from, to, isOnTheWay } = toldIn(listed, places);
  const [told, next] = [cuts.slice(from, to), cuts[to]];
  if (!isOnTheWay) return { ...rest, cuts: told, end: next?.from ?? end };
  // The last one begins after the piece, and only what goes over into it matters. So it is told as it is at that instant.
  const { blends: _, ...last } = told.at(-1) as TileEntry['cuts'][number];
  return { ...rest, cuts: [...told.slice(0, -1), last], end: addSpan(last.from, A_NANOSECOND) };
}

/** Leaves out every level in time that says the same as the one before it. */
function eachLevelOnce(entries: readonly TileEntry[]): TileEntry[] {
  let before: TileEntry | undefined;
  return entries.filter((entry) => {
    const isSame = entry.halved > 0 && before && saysSame(before, entry);
    if (!isSame) before = entry;
    return !isSame;
  });
}

function saysSame(one: TileEntry, other: TileEntry): boolean {
  return JSON.stringify([one.cuts, one.end]) === JSON.stringify([other.cuts, other.end]);
}

/** The pages further down that a page calls for: wherever one of its tiles has a grid, there is more to say of its quarters. */
export function opensBelow(
  map: Pick<MapOutside, 'pieces' | 'finest'>,
  { over, entries, ...dates }: TilePageByDate,
): (MapPiece & { readonly below: Tile })[] {
  const open = entries.filter(({ tile, cuts }) => {
    return tile.level < map.finest && cuts.some((cut) => 'page' in cut);
  });
  const below = new Map(open.map(({ tile }) => [wordOf(pageBelow(tile)), pageBelow(tile)]));
  // The page of a face speaks of three levels, so it stands below itself.
  below.delete(wordOf(over));
  return [...below.values()].flatMap((below) => {
    return piecesOver(map, below).flatMap((piece) => (isShared(piece, dates) ? [{ ...piece, below }] : []));
  });
}

function isShared(one: MapPiece, other: MapPiece): boolean {
  const isBefore = ({ to }: MapPiece, { from }: MapPiece) => to && from && compareDates(to, from) <= 0;
  return !isBefore(one, other) && !isBefore(other, one);
}
