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
import { compareDates, type ExactDate, type Stretch, toNanoseconds } from './time/dates.ts';
import { exactDate, exactSpan, stretch } from './time/exact.ts';
import type { PageTime } from './time/on-chip.ts';

/** The version of the contract that this code speaks. A page of another version is refused, and never guessed at. */
export const VERSION = 0;

/** What stands at the head of a page, before its data. */
export interface PageHeader {
  readonly contract: typeof VERSION;
  /**
   * What the page holds: a tile of a map, the outside that a parent holds of a child, a piece of the directory, or one
   * of the three indexes, which are of times, of names and of what the zoom has to show.
   */
  readonly holds: 'tile' | 'outside' | 'directory' | 'times' | 'names' | 'cover';
  /** The thing that it belongs to. */
  readonly of: Id;
  readonly layer?: string;
  readonly tile?: Tile;
  /** The dates that it serves. */
  readonly dates: Stretch;
  /** How it counts its dates for the chip. */
  readonly time: PageTime;
  /** How many entries follow. */
  readonly entries: number;
}

const count = number('a whole number, 0 or more', (count) => Number.isSafeInteger(count) && count >= 0);

export const pageHeader = record<PageHeader>({
  contract: only(VERSION, `This code reads version ${VERSION}. Cook the page again.`),
  holds: oneOf('tile', 'outside', 'directory', 'times', 'names', 'cover'),
  of: id,
  layer: optional(name),
  tile: optional(tile),
  dates: stretch,
  time: record<PageTime>({
    epoch: exactDate,
    unit: andThen(exactSpan, (unit, given) => {
      return toNanoseconds(unit) > 0n ? unit : refuse(given, 'Give a unit longer than nothing.');
    }),
  }),
  entries: count,
});

/** The name of a page: the hash of what it holds, by SHA-256. It is also the address of the page. */
export type PageName = string;

export const pageName: Reader<PageName> = words(
  'the hash of the page, as 64 digits from 0 to 9 and a to f',
  /^[\da-f]{64}$/,
);

/** What the directory says of a layer, in one tile where the layer has tiles: which page serves which dates. */
export interface DirectoryEntry {
  readonly of: Id;
  readonly layer: string;
  readonly tile?: Tile;
  /** In order of date. Each holds until the next one, and the last until the end. */
  readonly cuts: readonly Cut[];
  /** The first instant that nothing here serves. */
  readonly end: ExactDate;
}

/** From a date on, a page. Or nothing, where it is known that there is nothing to show. */
export type Cut =
  | { readonly from: ExactDate; readonly page: PageName; readonly bytes: number }
  | { readonly from: ExactDate; readonly nothing: true };

export const directoryEntry: Reader<DirectoryEntry> = andThen(
  record<DirectoryEntry>({
    of: id,
    layer: name,
    tile: optional(tile),
    cuts: list(
      oneForm<Cut>({
        page: record({ from: exactDate, page: pageName, bytes: count }),
        nothing: record({ from: exactDate, nothing: only(true, 'Give true, or name a page.') }),
      }),
    ),
    end: exactDate,
  }),
  (entry, given) => {
    const dates = [...entry.cuts.map(({ from }) => from), entry.end];
    const late = dates.findIndex((date, at) => at > 0 && compareDates(dates[at - 1] as ExactDate, date) >= 0);
    if (late < 0) return entry;
    const where = late < entry.cuts.length ? inside(given, 'cuts', late, 'from') : inside(given, 'end');
    return say(
      where,
      'This is no later than the date before it. Put the cuts in order of date, and then the end.',
    );
  },
);

/** Reads the one value that can stand here. */
function only<const Value>(value: Value, advice: string): Reader<Value> {
  return (given) => (given.value === value ? value : refuse(given, advice));
}
