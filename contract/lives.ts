import type { Checked } from './checked.ts';
import type { Sureness } from './evidence.ts';
import { count, type PageLink, pageLink, pageName, type StaysHeader } from './pages.ts';
import { type Carrier, metres } from './places.ts';
import { andThen, list, number, optional, type Reader, record, refuse } from './reading.ts';
import { FINEST, pixelAt, type Tile, tile } from './tiles.ts';
import type { MapPieces } from './tiles-by-date.ts';
import {
  type ExactDate,
  inSeconds,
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
 * built in its place is another. A stay is a copy of a model, or it has a shape of its own. What covers the ground close by
 * is told in the same way: a park is a stay, and so is a stretch of a street.
 *
 * A page holds up to 512 stays with the exact dates of them all. Whoever holds it can show any date that it serves, and
 * the chip knows to the nanosecond who is there. The pages are cut by the size of the stays, by how long they last, by
 * place and by date, and are filled by count. What lasts long lies in pages that serve for long, so where much changes
 * in a short time, only what changes is fetched.
 */

/** How many stays a page holds at most, how many bytes their own shapes take in it, and how many faces they have. */
export const STAYS_A_PAGE = 512;
export const SHAPES_A_PAGE = 65_536;
export const FACES_A_PAGE = 8_192;

/**
 * How high the ground lies under some of what stands on it: the lowest and the highest, in whole metres over the ball. The
 * one is rounded down, and the other up. To an eye that leans back, high ground lies further up in the picture than low
 * ground does. So nobody can say what lies in a picture without them.
 */
export type Heights = readonly [lowest: number, highest: number];

/** What has to be known of all that stands on one plate to find the pages that hold it. */
export interface LivesOutside {
  /** The plate that carries it, or `none`. */
  readonly plate: Carrier;
  /** The radius of the body in metres that `levelOfStay` counted with. */
  readonly radius: number;
  /** The heights of the ground under all of it. */
  readonly heights: Heights;
  /**
   * The level of the tiles that the largest of it is kept under, by `levelOfStay`, and that for the smallest. The directory
   * begins at the first of the two. No picture asks for a coarser level than that.
   */
  readonly coarsest: number;
  readonly finest: number;
  /**
   * From when on each piece of the directory speaks. The first piece begins with the first stay of all. A tile has no
   * longer pieces than its quarters have.
   */
  readonly pieces: MapPieces;
}

/**
 * The one entry in a page of the directory about what stands in a tile, in one piece of the dates. It names every page
 * with anything that is kept under tiles of this level, or of a coarser one, and that stands in the tile or reaches into
 * it by `REACH`. So whoever holds it needs no other to show all that is large enough to be seen in a picture about as wide
 * as the tile.
 *
 * There is a page for a tile only where it would name something of its level or of a finer one. Where there is none, what
 * the page of the tile over it says holds for it too.
 */
export interface LivesEntry {
  readonly pages: readonly StaysPage[];
  /** The heights of the ground under all that stands in the tile or reaches into it, however small it is. */
  readonly heights: Heights;
  /**
   * For each quarter of the tile whether it has a page of its own for these dates: the lower two from the left, then the
   * upper two. That page may speak of more dates than this one does.
   */
  readonly below: readonly [boolean, boolean, boolean, boolean];
}

/**
 * What stands beside a tile can be seen over it. The eye leans back by 45 degrees at most, so a part that lies so many
 * metres high is seen over ground that is as many metres away. A part of a stay lies to the side of its place and over it,
 * and both together are no more than the root of 2 times as far as the part itself. So a stay is counted among those of a
 * tile where it stands no further from it than so many times its own reach.
 */
export const REACH = 1.5;

/** What the directory says of one page of stays. */
export interface StaysPage extends PageLink {
  /** A tile that all of its stays stand in. */
  readonly tile: Tile;
  /** The heights of the ground under its stays. */
  readonly heights: Heights;
  /** The dates that it serves. */
  readonly dates: Stretch;
  /**
   * The size of the largest of its stays, in metres. It is that of a step, by `stepOfSize`. In a picture where that is too
   * small to be seen, nobody needs the page.
   */
  readonly largest: number;
  /** No part of any of its stays lies further from its own place than this, in metres. */
  readonly reach: number;
  /** How long the longest of its stays lasts. Left out where one of them has no end. */
  readonly longest?: Span;
  /**
   * Its stays stand in for others that are kept as so many metres large, such as one solid for a row of houses. They are
   * there until those are out, and `sunkAt` says how they go. Left out for what stands for itself.
   */
  readonly standsFor?: number;
  /** The models that its stays are copies of, so that they can be asked for together with it. */
  readonly models: readonly PageLink[];
}

const metre = number('a whole number of metres', Number.isInteger);

const heights: Reader<Heights> = andThen(list(metre), ([lowest, highest, ...more], given) => {
  if (lowest === undefined || highest === undefined || more.length > 0 || lowest > highest) {
    return refuse(given, 'Give [lowest, highest] in metres over the ball.');
  }
  return [lowest, highest];
});

const staysPage = record<StaysPage>({
  page: pageName,
  bytes: count,
  tile,
  heights,
  dates: stretch,
  largest: metres,
  reach: metres,
  longest: optional(exactSpan),
  standsFor: optional(metres),
  models: list(pageLink, 0),
});

const yesOrNo: Reader<boolean> = (given) => {
  return typeof given.value === 'boolean' ? given.value : refuse(given, 'Give true or false.');
};

export const livesEntry: Reader<LivesEntry> = record<LivesEntry>({
  pages: list(staysPage),
  heights,
  below: andThen(list(yesOrNo), (quarters, given) => {
    const [first, second, third, fourth, ...more] = quarters;
    if (fourth === undefined || more.length > 0) {
      return refuse(given, 'Give four, one for each quarter of the tile.');
    }
    return [first as boolean, second as boolean, third as boolean, fourth];
  }),
});

/**
 * The level of the tiles that a stay is kept under, by its size in metres: the finest one on which it is no larger than a
 * pixel. So its tile is 256 to 512 times as wide as it is, and each level keeps what is up to twice as large as what the
 * next finer one keeps. What reaches very much further than its size says may be kept under a coarser level than this. And
 * what is so large that every picture of the ground shows it is kept under the coarsest level that one of them asks for.
 */
export function levelOfStay(radius: number, size: number): number {
  let level = 0;
  while (level < FINEST && pixelAt(radius, level + 1) >= size) level += 1;
  return level;
}

/** What stands in for others begins to go where those are so many times as large as what begins to come out, */
const OUT_IN_FULL = 2;
/** and is gone where they are so many times as large. */
export const GONE = 3;

/**
 * How far what stands in for others has sunk into the ground, from 0 to 1, in a picture where whatever is `comesOut` large
 * begins to come out. Both are in metres. The others are out in full before it begins to sink. So it uncovers them, and no
 * picture on the way is without both.
 */
export function sunkAt(standsFor: number, comesOut: number): number {
  return Math.min(1, Math.max(0, (standsFor / comesOut - OUT_IN_FULL) / (GONE - OUT_IN_FULL)));
}

/*
 * A page keeps the size of a stay in steps, of which eight double it. So one byte reaches from less than the width of a
 * hair up to 60 km. A size is rounded down to a step. So whatever is large enough by its step is large enough by its
 * metres too, and lies in the pages that were asked for.
 */
const STEPS_A_DOUBLING = 8;
const SMALLEST_SIZE = 2 ** -16;
const ONE_STEP = Math.sqrt(Math.sqrt(Math.sqrt(2)));
const SIZES = Array.from({ length: 256 }, (_, step) => {
  let size = SMALLEST_SIZE * 2 ** Math.floor(step / STEPS_A_DOUBLING);
  for (let more = step % STEPS_A_DOUBLING; more > 0; more -= 1) size *= ONE_STEP;
  return size;
});

/** The first step that is no smaller than a size in metres. What has this step or a higher one is at least so large. */
export function firstStepFrom(metres: number): number {
  const step = SIZES.findIndex((size) => size >= metres);
  return step < 0 ? SIZES.length : step;
}

/** The size of a step, in metres. It is the least that a stay with this step has. */
export function sizeOfStep(step: number): number {
  return SIZES[step] ?? Number.POSITIVE_INFINITY;
}

/** The step of a size in metres, rounded down. What is smaller than the first step has the first one. */
export function stepOfSize(metres: number): number {
  const step = firstStepFrom(metres);
  return SIZES[step] === metres ? step : Math.max(0, step - 1);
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
  /** Its place in the tile of the page, in steps from the left and from the bottom. It is rounded by `STEPS_KEPT`. */
  readonly across: number;
  readonly up: number;
  /**
   * How far it is turned, in steps from the way up in the tile, to the right as it is seen from above. The tile says
   * which way is north there.
   */
  readonly turn: number;
  /** How high the ground lies under it, in steps from the `base` of the page. */
  readonly height: number;
  /**
   * Its size by `stepOfSize`. It says from which width on a picture draws it, and nothing else. For what stands upright it
   * is the height or the width, whichever is larger. What lies flat and is long and thin has a smaller one than its length.
   */
  readonly size: number;
  /** Which of the models of the page it is a copy of. Left out where it has a shape of its own. */
  readonly model?: number;
  readonly sure: Sureness;
  /** What only whoever draws it understands. */
  readonly own: Uint8Array;
  /** Where it is one of several stays that tell of one thing, what it says by the whole of that thing. */
  readonly whole?: Whole;
}

/**
 * A stay never changes. So a thing that changes now and then, such as a house that gets one more storey, is told in
 * several stays, one after another. Each of them says these two by the whole of the thing. So the thing keeps what it has
 * by chance from one stay to the next, and at speed it is left out no sooner than if it were one. The directory goes by
 * the whole as well, where it says how long the longest of a page lasts.
 */
export interface Whole {
  /** The number that it has by chance, by `chanceOf`, from the start of the whole. */
  readonly chance: number;
  /** How long the whole of it lasts. Left out where it is there still. */
  readonly lasts?: Span;
}

/**
 * A place is kept to one part in so many of the tile that the stay is kept under. By its size, that is 1/2,000 of the size
 * of the stay or less.
 */
export const STEPS_KEPT = 2 ** 20;

/**
 * A page may lie under a tile that is up to so many levels coarser. The tile of a page has as many more steps across, so
 * it says the same place to the last bit.
 */
export const LEVELS_OVER = 4;
export const STEPS_ACROSS = STEPS_KEPT * 2 ** LEVELS_OVER;

/** A whole turn has this many steps. */
export const STEPS_ROUND = 2 ** 16;

/**
 * A metre of height has this many steps. A page counts them from a whole number of metres, so a stay is as high in one
 * page as in another. What stands in one page may lie up to 32 km higher than the lowest of it.
 */
export const STEPS_A_METRE = 2 ** 9;
export const STEPS_HIGH = 2 ** 24;

/** How many bytes of a stay are left to whoever draws it. */
export const OWN_BYTES = 5;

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
   * | 12 to 15 | When it started, in seconds from `middleOf` the dates, as a small number. It tells how far a house is built, and never whether it is there |
   * | 16 to 19 | How long it lasts in seconds, as a small number. Where several stays tell of one thing, how long all of that lasts |
   * | 20 to 21 | Its turn |
   * | 22 and 23 | Its size, and a number that it has by chance |
   * | 24 to 26 | The height of the ground under it, in steps from the base of the page |
   * | 27 to 31 | What only whoever draws it understands |
   */
  readonly table: Uint8Array<ArrayBuffer>;
  /** The shapes of those that are no copy of a model, in the form of whoever draws them. */
  readonly shapes: Uint8Array<ArrayBuffer>;
}

/** How many bytes a stay takes on the chip. */
export const STAY_BYTES = 32;

/** How long that lasts which is there still, in seconds. It is longer than all of time, and a small number holds it. */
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
 * before it. A start is written as what its notch adds to that of the stay before, counted on from 0 after 65,535. An end
 * is written as what its notch adds to that of the start, or as 0 where there is no end.
 *
 * After the stays come those of them that say something by the whole of a thing, in order. Most pages have none, and the
 * head of the page says how many there are. A row is written as what it adds to the one before it, and a whole that has no
 * end lasts for 0.
 */

const DATE_COLUMNS = { days: 6, nanoseconds: 6 };
const STAY_COLUMNS = {
  start: 2,
  end: 2,
  across: 3,
  up: 3,
  turn: 2,
  height: 3,
  size: 1,
  model: 1,
  sure: 1,
  own: OWN_BYTES,
};
const WHOLE_COLUMNS = { row: 2, chance: 1, days: 6, nanoseconds: 6 };

const widthOf = (columns: Readonly<Record<string, number>>) => {
  return Object.values(columns).reduce((sum, bytes) => sum + bytes, 0);
};

/** Writes the dates and the stays of a page. The dates are in order. The stays pack best where their starts are too. */
export function asColumns(dates: Notches, stays: readonly Stay[]): Uint8Array<ArrayBuffer> {
  const wholes = stays.flatMap(({ whole }, row) => (whole ? [{ row, ...whole }] : []));
  const written = new Uint8Array(bytesOf(dates.length, stays.length, wholes.length));
  let at = 0;
  const column = (bytes: number, numbers: readonly number[]) => {
    for (let place = 0; place < bytes; place += 1) {
      const unit = 2 ** (8 * place);
      for (const number of numbers) {
        written[at] = Math.floor(number / unit);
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
    STAY_COLUMNS.height,
    each(({ height }) => height),
  );
  column(
    STAY_COLUMNS.size,
    each(({ size }) => size),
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
  column(WHOLE_COLUMNS.row, added(wholes.map(({ row }) => row)));
  column(
    WHOLE_COLUMNS.chance,
    wholes.map(({ chance }) => chance),
  );
  column(
    WHOLE_COLUMNS.days,
    wholes.map(({ lasts }) => lasts?.days ?? 0),
  );
  column(
    WHOLE_COLUMNS.nanoseconds,
    wholes.map(({ lasts }) => lasts?.nanoseconds ?? 0),
  );
  return written;
}

/** How many bytes the columns of a page take. */
function bytesOf(dates: number, stays: number, wholes: number): number {
  return dates * widthOf(DATE_COLUMNS) + stays * widthOf(STAY_COLUMNS) + wholes * widthOf(WHOLE_COLUMNS);
}

/** Reads what follows the head of a page of stays, and writes the table for the chip. */
export function staysIn(
  { tile, first, dates: dated, entries: many, wholes = 0, shapes }: StaysHeader,
  written: Uint8Array,
): Checked<Stays> {
  const inColumns = bytesOf(dated, many, wholes);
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
  const [turn, height] = [column(STAY_COLUMNS.turn, many), column(STAY_COLUMNS.height, many)];
  const [size, model] = [column(STAY_COLUMNS.size, many), column(STAY_COLUMNS.model, many)];
  const sure = column(STAY_COLUMNS.sure, many);
  const own = Array.from({ length: OWN_BYTES }, () => column(1, many));
  const table = new Uint8Array(many * STAY_BYTES);
  const into = new DataView(table.buffer);
  const middle = middleOf(dates);
  let start = 0;
  for (let row = 0; row < many; row += 1) {
    const byte = row * STAY_BYTES;
    start = (start + starts(row)) % 2 ** (8 * STAY_COLUMNS.start);
    const lasts = ends(row);
    const [from, to] = [dates[start] as ExactDate, dates[start + lasts] as ExactDate];
    into.setUint16(byte, start, true);
    into.setUint16(byte + 2, lasts === 0 ? NEVER : start + lasts, true);
    into.setUint32(byte + 4, across(row) + model(row) * STEPS_ACROSS, true);
    into.setUint32(byte + 8, up(row) + sure(row) * STEPS_ACROSS, true);
    into.setFloat32(byte + 12, secondsBetween(middle, from), true);
    into.setFloat32(byte + 16, lasts === 0 ? FOR_GOOD : secondsBetween(from, to), true);
    into.setUint16(byte + 20, turn(row), true);
    into.setUint8(byte + 22, size(row));
    into.setUint8(byte + 23, chanceIn(tile, across(row), up(row), from));
    into.setUint32(byte + 24, height(row), true);
    for (const [place, byteOf] of own.entries()) table[byte + STAY_BYTES - OWN_BYTES + place] = byteOf(row);
  }
  const [rows, chance] = [column(WHOLE_COLUMNS.row, wholes), column(WHOLE_COLUMNS.chance, wholes)];
  const [wholeDays, rest] = [column(WHOLE_COLUMNS.days, wholes), column(WHOLE_COLUMNS.nanoseconds, wholes)];
  let row = 0;
  for (let whole = 0; whole < wholes; whole += 1) {
    row += rows(whole);
    const lasts = inSeconds({ days: wholeDays(whole), nanoseconds: rest(whole) });
    into.setFloat32(row * STAY_BYTES + 16, lasts === 0 ? FOR_GOOD : lasts, true);
    into.setUint8(row * STAY_BYTES + 23, chance(whole));
  }
  return { value: { dates, table, shapes: written.slice(inColumns) } };
}

/** The largest prime number below 2 ** 26. A number below it can be squared with nothing lost. */
const PRIME = 67_108_859;

/** The finest step on which any place is kept: 2 ** 20 of them across a tile of the finest level. */
const FINEST_STEPS = STEPS_KEPT * 2 ** FINEST;

/** The number that a stay has by chance, from its place in the tile of its page and its own start. */
function chanceIn({ face, level, x, y }: Tile, across: number, up: number, came: ExactDate): number {
  // The place on the whole face, so that it does not matter under which tile the page lies.
  const onFace = (tile: number, step: number) => ((tile + step / STEPS_ACROSS) / 2 ** level) * FINEST_STEPS;
  return chanceOf({ face, across: onFace(x, across), up: onFace(y, up) }, came);
}

/** A place on a face of the cube, in the finest steps that any place is kept on, from its left and from its bottom. */
export interface FinestPlace {
  readonly face: number;
  readonly across: number;
  readonly up: number;
}

/**
 * A number from 0 to 255 that something has by chance. It follows from where it stands and when it came, so it is the same
 * in every page and after every cook. Only whole numbers go into it, so every machine works out the same.
 */
export function chanceOf({ face, across, up }: FinestPlace, came: ExactDate): number {
  let mixed = 1 + face;
  for (const part of [across, up, came.day, came.nanoseconds]) {
    const sum = mixed + (((part % PRIME) + PRIME) % PRIME);
    mixed = ((sum % PRIME) * (sum % PRIME) + 1) % PRIME;
  }
  return mixed % 256;
}
