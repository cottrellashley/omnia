import type { Checked } from './checked.ts';
import type { Sureness } from './evidence.ts';
import type { Circle } from './outside.ts';
import { count, type PageLink, pageLink, pageName, type StaysHeader } from './pages.ts';
import { type Carrier, metres } from './places.ts';
import { list, optional, type Reader, record } from './reading.ts';
import { FINEST, pixelAt, TILE_PIXELS, type Tile, tile } from './tiles.ts';
import {
  type ExactDate,
  NANOSECONDS_A_SECOND,
  SECONDS_A_DAY,
  type Span,
  type Stretch,
} from './time/dates.ts';
import { exactSpan, stretch } from './time/exact.ts';
import type { Notches } from './time/notches.ts';

/*
 * What stands on the ground comes and goes.
 *
 * One thing that stands at one place, from its start to its end, is a stay. A house is one stay, and the house that is
 * built in its place is another. A stay is a copy of a model, or it has a shape of its own.
 *
 * A page holds up to 512 stays with the exact dates of them all. Whoever holds it can show any date that it serves, and
 * the chip knows to the nanosecond who is there. The pages are cut by the size of the stays, by how long they last, by
 * place and by date, and are filled by count. What lasts long lies in pages that serve for long, so where much changes
 * in a short time, only what changes is fetched.
 */

/** How many stays a page holds at most, and how many bytes their own shapes may take in it. */
export const STAYS_A_PAGE = 512;
export const SHAPES_A_PAGE = 65_536;

/** What has to be known of all that stands on one plate to find the pages that hold it. */
export interface LivesOutside {
  /** The plate that carries it, or `none`. */
  readonly plate: Carrier;
  /** From the coarsest level to the finest. A level under whose tiles nothing is kept is left out. */
  readonly levels: readonly LevelOfLives[];
}

/** All that is kept under the tiles of one level, by the rule of `levelOfStay`. */
export interface LevelOfLives {
  readonly level: number;
  /** The size of the largest of them, in metres. */
  readonly largest: number;
  /**
   * From when on each piece of the directory speaks. There is a page for each tile and each piece, and none where nothing
   * stands. The first piece begins with the first stay of all, and the last one goes on for good.
   */
  readonly pieces: readonly ExactDate[];
  /** A circle that all of them stand in, as the globe lies when the plate has turned by 0. */
  readonly circle?: Circle;
}

/** What the directory says of one page of stays. */
export interface LivesEntry extends PageLink {
  /** A tile that all of its stays stand in. It is the tile of the page of the directory, or lies under it. */
  readonly tile: Tile;
  /** The dates that it serves. All that stands in the tile then, of the same sizes and lengths of life, is in it. */
  readonly dates: Stretch;
  /** The size of the largest of its stays, in metres. */
  readonly largest: number;
  /** How long the longest of its stays lasts. Left out where one of them has no end. */
  readonly longest?: Span;
  /** The models that its stays are copies of, so that they can be asked for together with it. */
  readonly models: readonly PageLink[];
}

export const livesEntry: Reader<LivesEntry> = record<LivesEntry>({
  page: pageName,
  bytes: count,
  tile,
  dates: stretch,
  largest: metres,
  longest: optional(exactSpan),
  models: list(pageLink, 0),
});

/** The tiles of the directory lie this many levels apart, and are this many times as wide as what is kept under them. */
const LEVELS_APART = 3;
const TIMES_AS_WIDE = 1_024;

/**
 * The level of the tiles that a stay of this size is kept under, in metres: of every third level, the finest whose tiles
 * are 1,024 times as wide as the stay. A thing is seen when it is some pixels large, and a picture is then no wider than
 * a few hundred times that. So a picture touches four tiles of a level at most.
 */
export function levelOfStay(radius: number, size: number): number {
  let level = FINEST - (FINEST % LEVELS_APART);
  while (level > 0 && pixelAt(radius, level) * TILE_PIXELS < TIMES_AS_WIDE * size) level -= LEVELS_APART;
  return level;
}

/**
 * One stay as a page holds it. Every page that holds the same stay says the same of it, so nothing moves in the picture
 * when one page takes over from another.
 */
export interface Stay {
  /** The notches of its start and its end among the dates of the page. */
  readonly start: number;
  /** Left out where it is there still. */
  readonly end?: number;
  /** Its place in the tile of the page of the directory, in steps from the left and from the bottom. */
  readonly across: number;
  readonly up: number;
  /**
   * How far it is turned, in steps from the way up in the tile, to the right as it is seen from above. The tile says
   * which way is north there.
   */
  readonly turn: number;
  /** Which of the models of the page it is a copy of. Left out where it has a shape of its own. */
  readonly model?: number;
  readonly sure: Sureness;
  /** What only whoever draws it understands. */
  readonly own: Uint8Array;
}

/** A tile is this many steps across, and a whole turn has this many. */
export const STEPS_ACROSS = 2 ** 24;
export const STEPS_ROUND = 2 ** 16;

/** How many bytes of a stay are left to whoever draws it. */
export const OWN_BYTES = 8;

/** How many models the stays of a page are copies of, at most. */
export const MODELS_A_PAGE = 255;

/** What the chip gets for the end of what is there still, and for the model of what has a shape of its own. */
export const NEVER = 0xffff;
export const NO_MODEL = 0xff;

/** In this order the table names how sure a stay is, counted from 0. */
export const SURENESS = [
  'measured',
  'worked out',
  'disputed',
  'untested',
  'example',
  'made up',
] as const satisfies readonly Sureness[];

/** The stays of a page, once it is unpacked. */
export interface Stays {
  /** The dates of every start and every end, each once and in order. */
  readonly dates: Notches;
  /**
   * The table that the chip reads. Each stay takes 32 bytes, the lowest byte first:
   *
   * | Bytes | What |
   * |---|---|
   * | 0 to 3 | The notches of its start and its end, two bytes each |
   * | 4 to 7 | How far across it stands, in three bytes, and its model |
   * | 8 to 11 | How far up, in three bytes, and how sure it is |
   * | 12 to 19 | Its start and its end in seconds from `middleOf` the dates, each a small number. They tell how far a house is built, and never whether it is there |
   * | 20 to 23 | Its turn, and a number that is its own by chance, two bytes each |
   * | 24 to 31 | What only whoever draws it understands |
   */
  readonly table: Uint8Array<ArrayBuffer>;
  /** The shapes of those that are no copy of a model, in the form of whoever draws them. */
  readonly shapes: Uint8Array<ArrayBuffer>;
}

/** How many bytes a stay takes on the chip. */
export const STAY_BYTES = 32;

/** The end of what is there still, in seconds. It is later than any date, and a small number holds it. */
const FOR_GOOD = 2 ** 100;

/** The date that the small numbers of a table count from. It lies among the others, so that the numbers stay small. */
export function middleOf(dates: Notches): ExactDate {
  return dates[Math.floor(dates.length / 2)] as ExactDate;
}

/** The seconds from one date to another, as closely as one decimal number holds them. */
export function secondsBetween(from: ExactDate, to: ExactDate): number {
  return (to.day - from.day) * SECONDS_A_DAY + (to.nanoseconds - from.nanoseconds) / NANOSECONDS_A_SECOND;
}

/*
 * In the file of a page stand the dates, then the stays, then the shapes. Of the dates and of the stays every byte has a
 * column to itself, because bytes of one sort pack best next to each other. A date is written as what it adds to the one
 * before it. A start is written as what its notch adds to that of the stay before, and an end as what its notch adds to
 * that of the start, or 0 where there is no end.
 */

const DATE_COLUMNS = { days: 6, nanoseconds: 6 };
const STAY_COLUMNS = { start: 2, end: 2, across: 3, up: 3, turn: 2, model: 1, sure: 1, own: OWN_BYTES };

const widthOf = (columns: Readonly<Record<string, number>>) => {
  return Object.values(columns).reduce((sum, bytes) => sum + bytes, 0);
};

/** Writes the dates and the stays of a page. The dates are in order, and so are the stays by their starts. */
export function asColumns(dates: Notches, stays: readonly Stay[]): Uint8Array<ArrayBuffer> {
  const written = new Uint8Array(dates.length * widthOf(DATE_COLUMNS) + stays.length * widthOf(STAY_COLUMNS));
  let at = 0;
  const column = (bytes: number, numbers: readonly number[]) => {
    for (let place = 0; place < bytes; place += 1) {
      for (const number of numbers) {
        written[at] = Math.floor(number / 256 ** place) % 256;
        at += 1;
      }
    }
  };
  const added = (numbers: readonly number[]) => numbers.map((number, at) => number - (numbers[at - 1] ?? 0));
  const first = dates[0]?.day ?? 0;
  column(DATE_COLUMNS.days, added(dates.map(({ day }) => day - first)));
  column(
    DATE_COLUMNS.nanoseconds,
    dates.map(({ nanoseconds }) => nanoseconds),
  );
  const each = (numberOf: (stay: Stay) => number) => stays.map(numberOf);
  column(STAY_COLUMNS.start, added(each(({ start }) => start)));
  column(
    STAY_COLUMNS.end,
    each(({ start, end }) => (end === undefined ? 0 : end - start)),
  );
  column(
    STAY_COLUMNS.across,
    each(({ across }) => across),
  );
  column(
    STAY_COLUMNS.up,
    each(({ up }) => up),
  );
  column(
    STAY_COLUMNS.turn,
    each(({ turn }) => turn),
  );
  column(
    STAY_COLUMNS.model,
    each(({ model = NO_MODEL }) => model),
  );
  column(
    STAY_COLUMNS.sure,
    each(({ sure }) => SURENESS.indexOf(sure)),
  );
  for (let byte = 0; byte < OWN_BYTES; byte += 1) {
    column(
      1,
      each(({ own }) => own[byte] as number),
    );
  }
  return written;
}

/** Reads what follows the head of a page of stays, and writes the table for the chip. */
export function staysIn(
  { first, dates: dated, entries: many, shapes }: StaysHeader,
  written: Uint8Array,
): Checked<Stays> {
  const inColumns = dated * widthOf(DATE_COLUMNS) + many * widthOf(STAY_COLUMNS);
  if (written.length !== inColumns + shapes) {
    const fault = `This page should hold ${inColumns + shapes} bytes of stays, and it holds ${written.length}.`;
    return { fault };
  }
  let at = 0;
  const column = (bytes: number, rows: number) => {
    const from = at;
    at += bytes * rows;
    return (row: number) => {
      let number = 0;
      for (let place = bytes - 1; place >= 0; place -= 1) {
        number = number * 256 + (written[from + place * rows + row] as number);
      }
      return number;
    };
  };
  const [days, nanoseconds] = [column(DATE_COLUMNS.days, dated), column(DATE_COLUMNS.nanoseconds, dated)];
  const dates: ExactDate[] = [];
  let day = first;
  for (let row = 0; row < dated; row += 1) {
    day += days(row);
    dates.push({ day, nanoseconds: nanoseconds(row) });
  }
  const [starts, ends] = [column(STAY_COLUMNS.start, many), column(STAY_COLUMNS.end, many)];
  const [across, up] = [column(STAY_COLUMNS.across, many), column(STAY_COLUMNS.up, many)];
  const [turn, model, sure] = [
    column(STAY_COLUMNS.turn, many),
    column(STAY_COLUMNS.model, many),
    column(STAY_COLUMNS.sure, many),
  ];
  const own = Array.from({ length: OWN_BYTES }, () => column(1, many));
  const table = new Uint8Array(many * STAY_BYTES);
  const into = new DataView(table.buffer);
  const middle = middleOf(dates);
  let start = 0;
  for (let row = 0; row < many; row += 1) {
    const byte = row * STAY_BYTES;
    start += starts(row);
    const lasts = ends(row);
    const [from, to] = [dates[start] as ExactDate, dates[start + lasts] as ExactDate];
    into.setUint16(byte, start, true);
    into.setUint16(byte + 2, lasts === 0 ? NEVER : start + lasts, true);
    into.setUint32(byte + 4, across(row) + model(row) * STEPS_ACROSS, true);
    into.setUint32(byte + 8, up(row) + sure(row) * STEPS_ACROSS, true);
    into.setFloat32(byte + 12, secondsBetween(middle, from), true);
    into.setFloat32(byte + 16, lasts === 0 ? FOR_GOOD : secondsBetween(middle, to), true);
    into.setUint16(byte + 20, turn(row), true);
    into.setUint16(byte + 22, chanceOf(across(row), up(row), from), true);
    for (const [place, byteOf] of own.entries()) table[byte + 24 + place] = byteOf(row);
  }
  return { value: { dates, table, shapes: written.slice(inColumns) } };
}

/** The largest prime number below 2 ** 26. A number below it can be squared with nothing lost. */
const PRIME = 67_108_859;

/**
 * A number of two bytes that a stay has by chance. It follows from where it stands and when it came, so it is the same in
 * every page and after every cook. Only whole numbers go into it, so every machine works out the same.
 */
function chanceOf(across: number, up: number, { day, nanoseconds }: ExactDate): number {
  let mixed = 1;
  for (const part of [across, up, day, nanoseconds]) {
    const sum = mixed + (((part % PRIME) + PRIME) % PRIME);
    mixed = ((sum % PRIME) * (sum % PRIME) + 1) % PRIME;
  }
  return mixed % 2 ** 16;
}
