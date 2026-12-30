import type { Happening } from './happenings.ts';
import type { LivesEntry } from './lives.ts';
import type { Id } from './names.ts';
import type { BySpot, Cut, CutStart, Outside } from './outside.ts';
import { count, type PageAddress, type PageLink, pageName } from './pages.ts';
import { NO_PLATE, type Pair } from './places.ts';
import {
  andThen,
  inside,
  list,
  name,
  oneForm,
  optional,
  type Reader,
  record,
  refuse,
  say,
} from './reading.ts';
import type { Release } from './release.ts';
import type { NameByDate } from './things.ts';
import { type Tile, tile } from './tiles.ts';
import { compareDates, type ExactDate, type Span, type Stretch } from './time/dates.ts';
import { exactDate } from './time/exact.ts';
import type { WayDown } from './way-down.ts';

/* What the pages of the directory say, sort by sort. */

/** What the entries of a page are, by the sort of its address. */
export interface Entries {
  readonly root: RootEntry;
  readonly thing: ThingEntry;
  readonly tiles: TileEntry;
  readonly lives: LivesEntry;
  readonly cover: CoverEntry;
  readonly material: WayDown;
  readonly times: Piece<TimeEntry, ExactDate>;
  readonly names: Piece<NameEntry, string>;
}

/** The address of one sort of page. */
export type AddressOf<Sort extends keyof Entries> = PageAddress & { readonly holds: Sort };

/**
 * The one entry in the root of a release. It holds what is true of the whole release. However much is in the block, the
 * root stays as it is, but for the name of each new sort of layer that waits to be asked for.
 */
export interface RootEntry {
  /** All but the finer clocks. Those lie in the index of times with the happenings that carry them. */
  readonly release: Omit<Release, 'clocks'>;
  /** What the page of the first view's thing says, so that a visitor who brings no link need not send for it. */
  readonly first: ThingEntry;
}

/**
 * The one entry in the page of a thing. It holds all that has to be known to say which pages a view of the thing needs,
 * at any date.
 */
export interface ThingEntry {
  /** Everything on the way to it, from the root of the tree to the thing itself. */
  readonly way: readonly Outside[];
  /** Whatever can stand in for it while it is not there, and what those lie in, where the way does not hold it. */
  readonly standIns: readonly Outside[];
}

/** What the directory says of one tile of a layer: which page serves which dates. */
export interface TileEntry {
  readonly layer: string;
  /** The plate that carries this tile, where one does. The globe is then cut as it lies when that has turned by 0. */
  readonly plate?: string;
  readonly tile: Tile;
  /**
   * Its level in time: how often the count of the layer's keys was halved, for a pace at which they would pass too
   * fast. The keys that are close together go first. Every tile has level 0, and any other that says something else.
   */
  readonly halved: number;
  /**
   * In order of date. A cut that names a page shows the one grid that the page holds. In a page for one piece of the
   * dates they are those that serve on any date of the piece. The first of them may have begun long before it.
   */
  readonly cuts: readonly Cut<PageLink>[];
  /** The first instant that nothing here serves. In a page for one piece of the dates it may lie after the piece. */
  readonly end: ExactDate;
}

/**
 * What the zoom shows while a thing is chosen: in a stretch of dates, from one width up to another. The entries of a
 * page leave no gap from the start of the thing to its end, and from the smallest width of the ruler up to the width
 * from which the picture is about what the thing lies in. From there up the thing is a mark in that picture.
 */
export interface CoverEntry {
  readonly dates: Stretch;
  readonly widths: Widths;
  /**
   * A true picture, or a labelled diagram. Where there is neither, it is one of two plain answers: `nothing` where the
   * recipes say that nothing is there, and `not made yet` everywhere else.
   */
  readonly shows: 'picture' | 'diagram' | 'nothing' | 'not made yet';
}

/** Some widths of a view, in metres. The first belongs to them, and the last does not. */
export interface Widths {
  readonly from: number;
  /** Left out where they go up to the top of the ruler, which belongs to them. */
  readonly to?: number;
}

/**
 * A piece of an index. It holds no more than so many entries, however much is in the block.
 *
 * The first piece holds what ranks highest of all. What did not fit is shared out by its key among the further pieces,
 * which the first one names. So whoever wants what matters most has it with one request, and everything there is in some
 * stretch of keys with one more.
 */
export interface Piece<Entry, Key> {
  /** In order of their keys. */
  readonly entries: readonly Entry[];
  /** The further pieces, each with the first key that is in it. Only the first piece names any. */
  readonly further: readonly { readonly from: Key; readonly piece: number }[];
}

/** A happening in the index of times, which goes by the date on which it starts. */
export interface TimeEntry extends Omit<Happening, 'effects' | 'evidence' | 'account'> {
  /**
   * What it took place in: every thing from the root of the tree down to the one that it names. So whoever has the way to
   * a thing can say which happenings belong to its life. Left out where it took place everywhere.
   */
  readonly way?: readonly Id[];
}

/**
 * A name in the index of names, which goes by the letters that a person would type. It says all that somebody has to know
 * who picks it out of a list: where it leads, in space and in time.
 */
export interface NameEntry extends Pick<NameByDate, 'name' | 'language'> {
  /**
   * The name as `asTyped` writes it. In the further pieces a name of several words stands once for each of them, turned so
   * that this word comes first. So whoever types any word of it finds it by how that begins.
   */
  readonly typed: string;
  /**
   * What is called so: a thing, a happening and the date on which it starts, or a town of a table at which no thing lies.
   * Where a thing is no more than a name on a ground, and a table has a town of that name there, it says which one.
   */
  readonly of:
    | { readonly thing: Id; readonly town?: TownNamed; readonly place?: Omit<TownNamed, 'largest'> }
    | {
        readonly happening: Id;
        readonly from: ExactDate;
        readonly doubt?: Span;
        readonly place?: Omit<TownNamed, 'largest'>;
      }
    | { readonly town: TownNamed };
  /** The thing that shows it: the one that is called so, the one at which the happening takes place, or a town's globe. */
  readonly at: Id;
  /** From this instant on it is there and is called so. */
  readonly from: ExactDate;
  /** And until this one, at which it is gone or has another name. Left out, it is so still. */
  readonly until?: ExactDate;
  /**
   * What it lies in, by the name of that: the next thing round it that has any, or for a town the part of the world. What
   * lies in nothing leaves it out.
   */
  readonly within?: string;
  /** That of the thing or the happening. A town has less than 1, so all of those come before it, and larger ones have more. */
  readonly rank: number;
}

/** A town out of the table of a globe, as somebody comes to see it who has looked for its name. */
export interface TownNamed {
  /** The globe on whose ground it lay, and the longitude and the latitude of its middle there. */
  readonly on: Id;
  readonly at: Pair;
  /** How wide the view is that shows it, in metres. */
  readonly width: number;
  /** A date in the last year in which it reached as far as it ever did while it was called so. */
  readonly largest: ExactDate;
}

/**
 * Signs that Unicode does not take apart, and what a person types who does not have them on a keyboard: letters with a
 * stroke or a hook, two letters written as one, the form that a letter takes at the end of a word, and the curly
 * apostrophes and long dashes that a phone puts in place of the plain ones.
 */
const PLAIN: ReadonlyMap<string, string> = new Map([
  ['ł', 'l'],
  ['ø', 'o'],
  ['đ', 'd'],
  ['ð', 'd'],
  ['ħ', 'h'],
  ['ŧ', 't'],
  ['ı', 'i'],
  ['ŋ', 'n'],
  ['ɓ', 'b'],
  ['ɗ', 'd'],
  ['ƙ', 'k'],
  ['ƴ', 'y'],
  ['ɛ', 'e'],
  ['ɔ', 'o'],
  ['ß', 'ss'],
  ['æ', 'ae'],
  ['œ', 'oe'],
  ['þ', 'th'],
  ['ς', 'σ'],
  ...[...'‘’‛′ʻʼ`'].map((sign) => [sign, "'"] as const),
  ...[...'‐‒–—−'].map((sign) => [sign, '-'] as const),
]);

/** The accents of Latin, Greek and Cyrillic letters, and the points over and under those of Hebrew and Arabic. */
const ACCENTS = /(?=[\u0300-\u036f\u0590-\u06ff])\p{Mn}/gu;

/**
 * A name as a person may type it when looking for it: in small letters, without the accents that many leave out, and
 * with plain letters in the place of those that few keyboards have. So "Énée" is found under "enee". Both the index and
 * what a person has typed are written so before they are compared.
 */
export function asTyped(name: string): string {
  const letters = name.normalize('NFKD').toLowerCase().replace(ACCENTS, '');
  return Array.from(letters, (letter) => PLAIN.get(letter) ?? letter).join('');
}

/** The words of what is written so. Whatever is neither a letter nor a digit stands between two of them. */
export function wordsTyped(typed: string): readonly string[] {
  return typed.split(/[^\p{L}\p{M}\p{N}]+/u).filter((word) => word !== '');
}

const isTrue: Reader<true> = (given) => {
  return given.value === true ? true : refuse(given, 'Give true, or leave it out.');
};

const start = {
  from: exactDate,
  blends: optional(isTrue),
  bySpot: optional(
    record<BySpot>({ since: exactDate, coarser: optional(count), until: optional(exactDate) }),
  ),
};

export const tileEntry: Reader<TileEntry> = andThen(
  record<TileEntry>({
    layer: name,
    plate: optional(name),
    tile,
    halved: count,
    cuts: list(
      oneForm<Cut<PageLink>>({
        page: record<CutStart & PageLink>({ ...start, page: pageName, bytes: count }),
        whole: record<CutStart & { readonly whole: true }>({ ...start, whole: isTrue }),
        nothing: record<CutStart & { readonly nothing: true }>({ ...start, nothing: isTrue }),
      }),
    ),
    end: exactDate,
  }),
  (entry, given) => {
    const { cuts, end } = entry;
    const dates = [...cuts.map(({ from }) => from), end];
    const late = dates.findIndex((date, at) => at > 0 && compareDates(dates[at - 1] as ExactDate, date) >= 0);
    if (late >= 0) {
      const where = late < cuts.length ? inside(given, 'cuts', late, 'from') : inside(given, 'end');
      say(
        where,
        'This is no later than the date before it. Put the cuts in order of date, and then the end.',
      );
    }
    if (cuts.at(-1)?.blends) {
      say(
        inside(given, 'cuts', cuts.length - 1, 'blends'),
        'Nothing comes after the last cut, so it has nothing to go over into. Leave "blends" out.',
      );
    }
    return entry;
  },
);

/** What tells the tiles of one page apart. What no plate carries leaves the plate out, or names `none`. */
export type TileKey = Pick<TileEntry, 'layer' | 'plate' | 'tile' | 'halved'>;

/**
 * Finds what a page of the directory says of a tile at a level in time. The page tells every layer of each of its tiles.
 * It leaves out only a level in time that would say the same as the one before it, so that one speaks for both.
 */
export function tilesByKey(entries: readonly TileEntry[]): (key: TileKey) => TileEntry | undefined {
  const held = new Map<string, TileEntry[]>();
  for (const entry of entries) {
    const key = writtenOut(entry);
    held.set(key, [...(held.get(key) ?? []), entry]);
  }
  return (key) => held.get(writtenOut(key))?.findLast(({ halved }) => halved <= key.halved);
}

function writtenOut({ layer, plate = NO_PLATE, tile: { face, level, x, y } }: TileKey): string {
  return JSON.stringify([layer, plate, face, level, x, y]);
}
