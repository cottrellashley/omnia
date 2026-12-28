import { type Id, id } from './names.ts';
import {
  andThen,
  inside,
  list,
  name,
  number,
  oneForm,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  say,
  words,
} from './reading.ts';
import { type Tile, tile } from './tiles.ts';
import { compareDates, type ExactDate, type Stretch } from './time/dates.ts';
import { exactDate, stretch } from './time/exact.ts';
import type { Notches } from './time/notches.ts';

/*
 * There are two sorts of page, and each is one file.
 *
 * A page of content is named by the hash of what it holds. It never changes, and it is checked against its name.
 *
 * A page of the directory says which pages of content there are, and from when to when each serves. It is named by the
 * hash of its address: the release, and what it speaks of. Whoever knows what to look up can work out where it lies, so
 * no page has to list all the others, and the root of a release stays small however much is in the block.
 */

/** The version of the contract that this code speaks. A page of another version is refused, and never guessed at. */
export const VERSION = 0;

/** The name of a page, which says where it lies: a hash of 128 bits, in 32 digits. */
export type PageName = string;

export const pageName: Reader<PageName> = words(
  'the hash of the page, as 32 digits from 0 to 9 and a to f',
  /^[\da-f]{32}$/,
);

const count = number('a whole number, 0 or more', (count) => Number.isSafeInteger(count) && count >= 0);

const version = only(VERSION, `This code reads version ${VERSION}. Cook the page again.`);

/** What stands at the head of a page of content, before its data. */
export interface ContentHeader {
  readonly contract: typeof VERSION;
  /** One tile of a layer of a map, or the outsides of everything that lies directly in a thing. */
  readonly holds: 'tile' | 'outsides';
  /** The thing that it belongs to. */
  readonly of: Id;
  /** The part of that thing, by its name, and what a tile is cut from: a layer, and the plate that carries its outlines. */
  readonly part?: string;
  readonly layer?: string;
  readonly plate?: string;
  readonly tile?: Tile;
  /** The dates that it serves. */
  readonly dates: Stretch;
  /** The dates that it speaks of. */
  readonly notches: Notches;
  /** How many entries follow. */
  readonly entries: number;
}

export const contentHeader = record<ContentHeader>({
  contract: version,
  holds: oneOf('tile', 'outsides'),
  of: id,
  part: optional(name),
  layer: optional(name),
  plate: optional(name),
  tile: optional(tile),
  dates: stretch,
  notches: andThen(list(exactDate, 0), (notches, given) => {
    const late = firstOutOfOrder(notches);
    return late < 0 ? notches : say(inside(given, late), 'This is no later than the notch before it.');
  }),
  entries: count,
});

/** What a page of the directory speaks of. Its name follows from this alone. */
export interface PageAddress {
  readonly release: string;
  /**
   * The root of the release, one thing in the tree, the tiles of a map, or a piece of one of the three indexes, which
   * are of times, of names and of what the zoom has to show.
   */
  readonly holds: 'root' | 'thing' | 'tiles' | 'times' | 'names' | 'cover';
  readonly of?: Id;
  readonly part?: string;
  /** For tiles, the one that stands over all that the page speaks of. */
  readonly tile?: Tile;
  /** Which piece of an index, counted from 0. */
  readonly piece?: number;
}

const pageAddress = record<PageAddress>({
  release: name,
  holds: oneOf('root', 'thing', 'tiles', 'times', 'names', 'cover'),
  of: optional(id),
  part: optional(name),
  tile: optional(tile),
  piece: optional(count),
});

/** What stands at the head of a page of the directory. It proves that an answer is what was asked for, and all of it. */
export interface DirectoryHeader {
  readonly contract: typeof VERSION;
  readonly address: PageAddress;
  /** The hash of everything that follows. */
  readonly hash: PageName;
  /** How many entries follow. */
  readonly entries: number;
}

export const directoryHeader = record<DirectoryHeader>({
  contract: version,
  address: pageAddress,
  hash: pageName,
  entries: count,
});

/** The name of the page that lies at an address. */
export function nameAt({
  release,
  holds,
  of = '',
  part = '',
  tile,
  piece = 0,
}: PageAddress): Promise<PageName> {
  const place = tile ? [tile.face, tile.level, tile.x, tile.y] : [];
  return hashOf(new TextEncoder().encode(JSON.stringify([release, holds, of, part, place, piece])));
}

/**
 * How many bytes of a hash are kept. Names are most of what the directory holds, and they do not pack. The chance that
 * two of a million million pages share a name of this length is about one in 10 ** 15.
 */
const HASH_BYTES = 16;

/** The hash of some bytes: the first half of their SHA-256. */
export async function hashOf(bytes: Uint8Array<ArrayBuffer>): Promise<PageName> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes), 0, HASH_BYTES);
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** A page of the directory speaks of the tiles that lie so many levels below its own. */
const LEVELS_BELOW = 2;

/**
 * The tile whose page of the directory speaks of this one, which lies two levels above it. Nothing lies above a whole
 * face, so the page of a face speaks of the face and of its quarters too.
 */
export function tileOver({ face, level, x, y }: Tile): Tile {
  const up = Math.min(level, LEVELS_BELOW);
  return { face, level: level - up, x: x >> up, y: y >> up };
}

/** A page of content, and how many bytes come over the line for it. */
export interface PageLink {
  readonly page: PageName;
  readonly bytes: number;
}

export const pageLink = record<PageLink>({ page: pageName, bytes: count });

/** What the directory says of a thing: the way to it from the top of the tree. */
export interface ThingEntry {
  /** Every thing on the way, from the root of the tree to the thing itself. */
  readonly way: readonly {
    readonly thing: Id;
    /** The page with the outsides of all that lies directly in it, where anything does. */
    readonly inside?: PageLink;
  }[];
}

export const thingEntry = record<ThingEntry>({
  way: list(record<ThingEntry['way'][number]>({ thing: id, inside: optional(pageLink) })),
});

/** What the directory says of one tile of a layer: which page serves which dates. */
export interface TileEntry {
  readonly layer: string;
  /** The plate that carries this tile, where one does. The globe is then cut as it lies when that has turned by 0. */
  readonly plate?: string;
  readonly tile: Tile;
  /** Its level in time: how often the count of its keys was halved, for a pace at which they would pass too fast. */
  readonly halved: number;
  /** In order of date. Each holds until the next one, and the last until the end. */
  readonly cuts: readonly Cut[];
  /** The first instant that nothing here serves. */
  readonly end: ExactDate;
}

/** From a date on, a page. Or no page, where the layer covers the whole tile, or shows nothing in it. */
export type Cut =
  | ({ readonly from: ExactDate } & PageLink)
  | { readonly from: ExactDate; readonly whole: true }
  | { readonly from: ExactDate; readonly nothing: true };

export const tileEntry: Reader<TileEntry> = andThen(
  record<TileEntry>({
    layer: name,
    plate: optional(name),
    tile,
    halved: count,
    cuts: list(
      oneForm<Cut>({
        page: record({ from: exactDate, page: pageName, bytes: count }),
        whole: record({ from: exactDate, whole: only(true, 'Give true, or name a page.') }),
        nothing: record({ from: exactDate, nothing: only(true, 'Give true, or name a page.') }),
      }),
    ),
    end: exactDate,
  }),
  (entry, given) => {
    const late = firstOutOfOrder([...entry.cuts.map(({ from }) => from), entry.end]);
    if (late < 0) return entry;
    const where = late < entry.cuts.length ? inside(given, 'cuts', late, 'from') : inside(given, 'end');
    return say(
      where,
      'This is no later than the date before it. Put the cuts in order of date, and then the end.',
    );
  },
);

/** The place of the first date that is no later than the one before it, or -1 where all are in order. */
function firstOutOfOrder(dates: readonly ExactDate[]): number {
  return dates.findIndex((date, at) => at > 0 && compareDates(dates[at - 1] as ExactDate, date) >= 0);
}

/** Reads the one value that can stand here. */
function only<const Value>(value: Value, advice: string): Reader<Value> {
  return (given) => (given.value === value ? value : refuse(given, advice));
}
