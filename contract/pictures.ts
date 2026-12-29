import type { Checked } from './checked.ts';
import { acrossGrid } from './grids.ts';
import { changesOf, tooSoon } from './pictures-by-date.ts';
import {
  andThen,
  type Given,
  inside,
  list,
  number,
  oneForm,
  optional,
  type Reader,
  record,
  say,
  words,
} from './reading.ts';
import { FACES, FINEST, TILE_PIXELS, type Tile } from './tiles.ts';
import { compareDates, type Span } from './time/dates.ts';
import { type Dating, date, duration, endsLater, type Life } from './time/life.ts';
import { rowsOfLifts, unfoldOnce } from './unfolding.ts';

/*
 * The ground as it is seen from above, as a picture in tiles.
 *
 * An outline says where a coast lies. It cannot say how a wood, a field and a town differ all over a globe, and a
 * satellite can. So a map may have a picture under its layers. A tile of it tells these of the ground:
 *
 * | What | How |
 * |---|---|
 * | its colour | red, green and blue: the share of the light that it throws back, coded as a screen codes them |
 * | the shore | how far it is, as a grid of distances has it. Inside is land, and outside is water |
 * | how it leans | how many metres it rises for each metre that one goes to the right on the face, and for each metre up |
 * | a river, a road | how far the nearest one is, where it is too narrow to have two shores |
 *
 * Distances stay clean when they are enlarged. So a shore, a river and a road can be drawn as a line of any width, in
 * whatever way a look draws them.
 *
 * The colour and the shore are told for every pixel of a tile, and the rest for every second one each way. Round the tile
 * lie as many pixels as round a grid of distances. The rows run from the top down.
 */

/** The name that the picture of a map goes by in the directory, beside the layers of that map. */
export const PICTURE = 'picture';

/** How many pixels of colour lie across a tile with what lies round it, and how many of all that is told more coarsely. */
export const ACROSS_COLOUR = acrossGrid(TILE_PIXELS);
export const ACROSS_GROUND = ACROSS_COLOUR / 2;

/** The number of a slope that is level, and the most metres that the ground can rise for each metre in a picture. */
const LEVEL = 128;
const STEEPEST = 1;

/**
 * A distance to the middle of a river or of a road counts in these parts of a pixel. They are finer than those of a shore,
 * because nothing says on which side of a line a pixel lies. The largest number says that none is near.
 */
export const LINE_STEPS_A_PIXEL = 32;
export const NONE_NEAR = 255;

/** A tile of a picture, as the chip reads it. Each pixel is 4 bytes. */
export interface Picture {
  /** Red, green, blue, and how far the shore is. */
  readonly colour: Uint8Array<ArrayBuffer>;
  /** How the ground leans to the right and up, and how far a river and a road are. */
  readonly ground: Uint8Array<ArrayBuffer>;
}

/*
 * The ground before.
 *
 * Fields and towns spread over a land spot by spot, and a lake fills or dries from its shore on. So a sheet may tell how the
 * ground was before it came to its usual look, and for each spot when that came. One such sheet tells all dates at once.
 *
 * It lies over the usual look, and tells only where that was another one. Its numbers have the places of those of any other
 * picture, and mean these:
 *
 * | In the place of | It tells |
 * |---|---|
 * | the colour | the colour that the spot had before |
 * | the shore | how far the shore of that time is |
 * | a river | how much that shore counts, from 0 to 255. Where it is 0, the shore is that of the usual look |
 * | a road | when the spot came to its usual look, as `numberOfChange` has it. Up to `ALWAYS`, it always had it |
 *
 * How the ground leans, and where its rivers and roads are, only the usual look tells. So one tile of the ground before does
 * for all the finer tiles under it. A tile goes by the finest of those over it, and by one of its own level only where no
 * coarser one tells of it.
 */

/** A spot with a number up to this one has had its usual look on all dates. */
export const ALWAYS = 8;
/** The number for the first date on which a spot can begin to change. */
const FIRST_CHANGE = 16;
/** The number for the last one. What a picture says over it comes from its folding, and means the same. */
export const LAST_CHANGE = 247;
/** A spot changes while so many numbers go by, from its own on. */
export const NUMBERS_OF_CHANGE = 255 - LAST_CHANGE;

/**
 * The number that has been reached once a share of the time is gone. The nearer that comes to its end, the less time lies
 * between two numbers: far more is known of the last hundred years than of the first. Where all of it is 12,000 years, two
 * numbers lie 200 years apart at first, 50 at the birth of Christ, and 6 in 1900.
 */
export function reachedBy(gone: number): number {
  const left = Math.sqrt(Math.sqrt(1 - Math.min(1, Math.max(0, gone))));
  return FIRST_CHANGE + (255 - FIRST_CHANGE) * (1 - left);
}

/** The number of a spot that is half changed once a share of the time is gone. */
export function numberOfChange(gone: number): number {
  const begins = Math.round(reachedBy(gone) - NUMBERS_OF_CHANGE / 2);
  return Math.min(LAST_CHANGE, Math.max(FIRST_CHANGE, begins));
}

/** How far a spot with such a number has changed once a share of the time is gone, from 0 to 1. */
export function changedBy(gone: number, number: number): number {
  return Math.min(1, Math.max(0, (reachedBy(gone) - Math.min(LAST_CHANGE, number)) / NUMBERS_OF_CHANGE));
}

/** How many bytes a tile of a picture takes as the chip reads it. */
export const BYTES_ON_CHIP = 4 * (ACROSS_COLOUR ** 2 + ACROSS_GROUND ** 2);

/** How far the ground rises for each metre, out of a number of a picture. Small slopes are told more finely than large ones. */
export function slopeOf(number: number): number {
  const root = (number - LEVEL) / 127;
  return STEEPEST * root * Math.abs(root);
}

/** The number that tells a slope. */
export function numberOfSlope(slope: number): number {
  const root = Math.sqrt(Math.min(1, Math.abs(slope) / STEEPEST));
  return LEVEL + Math.round(127 * (slope < 0 ? -root : root));
}

/**
 * The picture of a map, as a recipe gives it: in sheets, which are cut into tiles. It shows the land. Beyond its shores the
 * body itself shows, so a body with seas has the look of a sea.
 */
export interface MapPicture {
  readonly sheets: readonly PictureSheet[];
  /**
   * How long the whole picture takes to come in, from the start of its map on. While it does, all that lies under it goes
   * out: the body, and the layers of every map that began before its own. Without this it is there at once.
   */
  readonly takes?: Span;
}

/**
 * Some tiles of one level that lie side by side on one face. As a tile it names the one at the left and the bottom of
 * them.
 */
export type PictureSheet = DrawnSheet | FoldedSheet;

export interface TilesOfSheet extends Tile {
  readonly across: number;
  readonly up: number;
  /**
   * From when to when the ground looks like this. Without a start it has done so since its map began, and without an end it
   * still does. A sheet without a life shows how the ground usually looks: on each date for which no other one does, and on
   * which the tile over it has its usual look as well. So an old look that is told coarsely stays what it is from close by.
   */
  readonly life?: LifeOfSheet;
  /**
   * How long it takes from the start of that life on until this sheet has come in, in place of what showed there before.
   * At the end of that life the usual look comes back as slowly. Without this, each comes at once.
   */
  readonly takes?: Span;
  /**
   * With this a sheet tells how the ground was before it came to its usual look. Each spot of it came to that on a date of
   * its own, between these two. "The ground before", further up on this page, says how such a sheet is read.
   */
  readonly before?: TimeBefore;
}

/** Either end can be left out, and not both. */
export type LifeOfSheet = Partial<Life>;

/** From when to when the spots of the ground came to their usual look. */
export type TimeBefore = Required<Life>;

/**
 * A sheet as whoever makes it draws it, in two files. Each is a PNG with four numbers of 8 bits for a pixel, laid out as
 * `Picture` has them, with the same pixels round the whole sheet that lie round a tile.
 */
export interface DrawnSheet extends TilesOfSheet {
  /** The file with the colour and the shore. In a recipe it is named from the folder of the recipe. */
  readonly colour: string;
  /** The first 32 digits of the SHA-256 of that file. So a recipe says which picture it means. */
  readonly colourHash: string;
  /** The file with all that is told more coarsely. */
  readonly ground: string;
  readonly groundHash: string;
}

/**
 * A sheet that is cut and folded already, in one file: its tiles just as pages hold them. That is about a tenth as heavy,
 * so it can lie in the repository. `npm run fold` makes it of one that is drawn, and `cook/map/folded.ts` lays it out.
 */
export interface FoldedSheet extends TilesOfSheet {
  /** The file, named from the folder of the recipe, and the first 32 digits of its SHA-256. */
  readonly folded: string;
  readonly foldedHash: string;
}

const file = words(
  'the name of a PNG file that lies beside this recipe, or in a folder there, as in "pictures/town.png"',
  /^(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.png$/,
);
const foldedFile = words(
  'the name of a file that "npm run fold" has made beside this recipe, or in a folder there, as in "pictures/town.folded"',
  /^(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.folded$/,
);
const hash = words('the first 32 digits of the SHA-256 of that file', /^[\da-f]{32}$/);

const whole = (least: number, most: number) => {
  return number(`a whole number from ${least} to ${most}`, (count) => {
    return Number.isInteger(count) && count >= least && count <= most;
  });
};

const tilesOfSheet = {
  face: whole(0, FACES.length - 1),
  level: whole(0, FINEST),
  x: whole(0, 2 ** FINEST - 1),
  y: whole(0, 2 ** FINEST - 1),
  across: whole(1, 2 ** FINEST),
  up: whole(1, 2 ** FINEST),
};

const sheet = (dating: Dating): Reader<PictureSheet> => {
  const tiles = {
    ...tilesOfSheet,
    life: optional(lifeOfSheet(dating)),
    takes: optional(duration(dating)),
    before: optional(endsLater(record<TimeBefore>({ start: date(dating), end: date(dating) }))),
  };
  const oneOfBoth = oneForm<PictureSheet>({
    colour: record<DrawnSheet>({ ...tiles, colour: file, colourHash: hash, ground: file, groundHash: hash }),
    folded: record<FoldedSheet>({ ...tiles, folded: foldedFile, foldedHash: hash }),
  });
  return andThen(oneOfBoth, (sheet, given) => {
    const { level, x, y, across, up, life, takes, before } = sheet;
    const side = 2 ** level;
    if (x + across > side || y + up > side) {
      say(given, `At level ${level} a face is ${side} tiles across, and this sheet goes beyond its edge.`);
    }
    if (before && (life || takes)) {
      say(
        inside(given, life ? 'life' : 'takes'),
        'This sheet tells how the ground was before, so it shows for as long as "before" says, and each spot goes on its own date. Leave this out.',
      );
    } else if (takes && !life) {
      say(
        inside(given, 'takes'),
        'This sheet shows how the ground usually looks, so it never comes in place of another. Leave "takes" out, or say in "life" from when to when the ground looks like this.',
      );
    }
    return sheet;
  });
};

function lifeOfSheet(dating: Dating): Reader<LifeOfSheet> {
  const ends = record<LifeOfSheet>({ start: optional(date(dating)), end: optional(date(dating)) });
  return andThen(endsLater(ends), (life, given) => {
    if (life.start || life.end) return life;
    return say(given, 'Give a "start", an "end" or both. A sheet that always shows has no "life".');
  });
}

export function mapPicture(dating: Dating): Reader<MapPicture> {
  return record<MapPicture>({
    sheets: andThen(list(sheet(dating)), eachUnderAnother),
    takes: optional(duration(dating)),
  });
}

/**
 * Refuses sheets that show on one tile at one time, and those that show ground which no coarser one shows. On every date
 * something has to show at the coarsest level, and no change may begin before the last one is over.
 */
function eachUnderAnother(sheets: readonly PictureSheet[], given: Given): readonly PictureSheet[] {
  const held = new Map<string, number[]>();
  /** The sheet that tells of a tile how it was before. */
  const before = new Map<string, number>();
  const clashing = new Set<string>();
  const byLevel = [...sheets.entries()].sort(([, one], [, other]) => one.level - other.level);
  for (const [at, { face, level, x: left, y: bottom, across, up, life, before: time }] of byLevel) {
    for (let y = bottom; y < bottom + up; y += 1) {
      for (let x = left; x < left + across; x += 1) {
        const called = `tile ${x}, ${y} of face ${face} at level ${level}`;
        if (time) {
          if (before.has(called)) {
            say(
              inside(given, at),
              `Another sheet tells how ${called} was before as well. Let one of them do it.`,
            );
          }
          before.set(called, at);
          continue;
        }
        const own = held.get(called) ?? [];
        if (own.some((other) => shareADate(sheets[other]?.life, life))) {
          const when = life ? ' on some of these dates' : '';
          say(inside(given, at), `Another sheet holds ${called} as well${when}. Let one of them have it.`);
          clashing.add(called);
        }
        const over = `tile ${x >> 1}, ${y >> 1} of face ${face} at level ${level - 1}`;
        if (level > 0 && !held.has(over)) {
          say(
            inside(given, at),
            `This sheet holds ${called}, and none holds the one over it: ${over}. Give that one too.`,
          );
        }
        held.set(called, [...own, at]);
      }
    }
  }
  // The same sheets often meet on very many tiles, and what is wrong with them is said once.
  const sound = [...held].filter(([called]) => !clashing.has(called));
  const together = new Map(
    sound.map(([called, own]) => {
      const old = before.get(called);
      return [[old, ...own].join(' '), { called, own, old }];
    }),
  );
  const isUsual = (at: number | undefined) => at !== undefined && !sheets[at]?.life;
  for (const [called, at] of before) {
    if (held.get(called)?.some(isUsual)) continue;
    say(
      inside(given, at),
      `This sheet tells how ${called} was before it came to its usual look, and no sheet says what that is. Give one without a "life" and without "before".`,
    );
    break;
  }
  for (const { called, own, old } of together.values()) {
    const changes = changesOf(own.map((at) => sheets[at] as PictureSheet));
    const [first = 0] = own;
    const end = old === undefined ? undefined : sheets[old]?.before?.end.date;
    const back = changes.findIndex(({ sheet }) => sheet !== undefined && isUsual(own[sheet]));
    const next = back < 0 ? undefined : changes[back + 1];
    if (end && next?.from && compareDates(next.from, end) < 0) {
      say(
        inside(given, own[next.sheet ?? 0] ?? first),
        `On ${called} this sheet comes after the ground has had its usual look, and some spots of that have not come to it yet. Let its life begin once "before" has ended, or give it no "start".`,
      );
    }
    // Elsewhere the tile over it shows in its place.
    if (sheets[first]?.level === 0 && changes.some(({ sheet }) => sheet === undefined)) {
      say(
        inside(given, first),
        `On some dates no sheet says how ${called} looks. Give one without a "life", which shows whenever no other does. Or let the first leave "start" out and the last "end", and each of the others start as the one before it ends.`,
      );
    }
    const soon = tooSoon(changes)?.sheet;
    if (soon === undefined) continue;
    say(
      inside(given, own[soon] ?? first),
      `On ${called} this sheet comes in before the last change there is over. Let that one take a shorter time.`,
    );
  }
  return sheets;
}

/** Whether two sheets for the same ground would show on one date. The usual look keeps out of the way of any other. */
function shareADate(one: LifeOfSheet | undefined, other: LifeOfSheet | undefined): boolean {
  if (!one || !other) return !one && !other;
  const isOverBy = ({ end }: LifeOfSheet, { start }: LifeOfSheet) => {
    return end !== undefined && start !== undefined && compareDates(end.date, start.date) <= 0;
  };
  return !isOverBy(one, other) && !isOverBy(other, one);
}

/*
 * How a picture is written.
 *
 * A picture is made of eight planes, each with one number for a pixel. The three colours are first turned into how light
 * a pixel is, and two numbers for its hue, because an eye sees a fault in the light far sooner.
 *
 * Each plane is folded: cut into one of half its size that holds what the pixels have in common, and three that hold what
 * tells each from its neighbours. The small one is folded again, five times in all. This is the wavelet of Cohen,
 * Daubechies and Feauveau with 9 and 7 numbers, done by lifting. What tells neighbours apart is nearly always small. It
 * is written in whole steps, and most of it comes out as 0, which takes no room once the page is packed.
 *
 * Reading does the same backwards, in `unfolding.ts`. It only adds and multiplies, so every machine gives the same picture.
 */

/** How many times a plane is folded. */
const FOLDS = 5;

/** The shares of its neighbours that a number gets, one after another. They are those of that wavelet. */
const LIFTS = [-1.586134342059924, -0.052980118572961, 0.882911075530934, 0.443506852043971] as const;

/**
 * How large the steps are at each fold, as shares of the step of a plane, and in what is left after the last one. A fault
 * in a coarse fold shows over many pixels, so its steps are far smaller.
 */
const SHARES = [1, 0.57, 0.29, 0.17, 0.1, 0.075] as const;

/** What tells a pixel from its neighbours both ways at once matters less, so its steps are so many times as large. */
const BOTH_WAYS = 2;

/** One plane: how many pixels it is across, and the step of what tells its finest pixels apart. */
interface Plane {
  readonly across: number;
  readonly step: number;
}

const PLANES = {
  light: { across: ACROSS_COLOUR, step: 8 },
  orange: { across: ACROSS_COLOUR, step: 16 },
  green: { across: ACROSS_COLOUR, step: 16 },
  shore: { across: ACROSS_COLOUR, step: 8 },
  right: { across: ACROSS_GROUND, step: 14 },
  up: { across: ACROSS_GROUND, step: 14 },
  river: { across: ACROSS_GROUND, step: 8 },
  road: { across: ACROSS_GROUND, step: 8 },
} as const satisfies Record<string, Plane>;

type PlaneName = keyof typeof PLANES;
type Planes = Readonly<Record<PlaneName, Float32Array>>;

const NAMES = Object.keys(PLANES) as PlaneName[];

/** How many numbers a page holds, with those of all planes. Each takes two bytes. */
const NUMBERS = NAMES.reduce((sum, name) => sum + PLANES[name].across ** 2, 0);
export const BYTES_IN_PICTURE = 2 * NUMBERS;

/** Where a number is written as so many whole steps, it was as much and some more. This much more is read. */
const SOME_MORE = 0.4;

/** How many numbers a line of a plane has before each fold, and at last after all of them. */
function lengthsOf(across: number): number[] {
  const lengths = [across];
  for (let fold = 0; fold < FOLDS; fold += 1) lengths.push(((lengths[fold] as number) + 1) >> 1);
  return lengths;
}

/**
 * Adds to each row of one half of a plane a share of its two neighbours, which are rows of the other half. The first half
 * holds every second row from the first one on. At an end, the one neighbour that is there counts twice.
 */
function lift(numbers: Float32Array, across: number, length: number, isFirst: boolean, share: number): void {
  const half = (length + 1) >> 1;
  const [own, other] = isFirst ? [0, half] : [half, 0];
  const [many, last] = isFirst ? [half, length - half - 1] : [length - half, half - 1];
  for (let at = 0; at < many; at += 1) {
    const row = (own + at) * across;
    const before = (other + (isFirst ? Math.max(0, at - 1) : at)) * across;
    const after = (other + Math.min(last, isFirst ? at : at + 1)) * across;
    for (let column = 0; column < length; column += 1) {
      const both = (numbers[before + column] as number) + (numbers[after + column] as number);
      numbers[row + column] = (numbers[row + column] as number) + share * both;
    }
  }
}

/** Which row of a folded plane a row has gone to. */
function foldedRow(row: number, length: number): number {
  return row % 2 === 0 ? row / 2 : ((length + 1) >> 1) + (row - 1) / 2;
}

/** What undoes them, the last one first. */
const UNDOES = [-LIFTS[3], -LIFTS[2], -LIFTS[1], -LIFTS[0]] as const;

/** Folds a corner of a plane from the top down, and lays it on its side. Done twice, it is folded both ways. */
function foldOnce(from: Float32Array, to: Float32Array, across: number, length: number): void {
  for (let row = 0; row < length; row += 1) {
    const at = foldedRow(row, length) * across;
    for (let column = 0; column < length; column += 1) {
      to[at + column] = from[column * across + row] as number;
    }
  }
  for (const [at, share] of LIFTS.entries()) lift(to, across, length, at % 2 === 1, share);
}

function fold(numbers: Float32Array, across: number): void {
  const aside = new Float32Array(numbers.length);
  for (const length of lengthsOf(across).slice(0, FOLDS)) {
    foldOnce(numbers, aside, across, length);
    foldOnce(aside, numbers, across, length);
  }
}

function unfold(numbers: Float32Array, across: number): void {
  const aside = new Float32Array(numbers.length);
  const rows = rowsOfLifts(across);
  for (const length of lengthsOf(across).slice(0, FOLDS).reverse()) {
    unfoldOnce(numbers, aside, across, length, UNDOES, rows);
    unfoldOnce(aside, numbers, across, length, UNDOES, rows);
  }
}

/** A piece of a folded plane whose numbers are written in steps of one size. */
interface Piece {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly step: number;
}

/** The pieces of a folded plane in the order in which they are written, the coarsest first. */
function piecesOf({ across, step }: Plane): Piece[] {
  const lengths = lengthsOf(across);
  const least = lengths[FOLDS] as number;
  const pieces: Piece[] = [{ left: 0, top: 0, right: least, bottom: least, step: SHARES[FOLDS] * step }];
  for (const at of [4, 3, 2, 1, 0] as const) {
    const [length, half, own] = [lengths[at] as number, lengths[at + 1] as number, SHARES[at] * step];
    pieces.push(
      { left: half, top: 0, right: length, bottom: half, step: own },
      { left: 0, top: half, right: half, bottom: length, step: own },
      { left: half, top: half, right: length, bottom: length, step: BOTH_WAYS * own },
    );
  }
  return pieces;
}

/**
 * Writes a picture as its page holds it. The low bytes of all numbers come first, and then the high ones, nearly all 0.
 * What tells the finest pixels apart is left out where it is less than `least` steps. So a picture with very many small
 * things in it can be made lighter, and only the faintest of them go.
 */
export function asFolded(picture: Picture, least = 1): Uint8Array<ArrayBuffer> {
  const written = new Uint8Array(BYTES_IN_PICTURE);
  const planes = planesOf(picture);
  let at = 0;
  for (const name of NAMES) {
    const [numbers, plane] = [planes[name], PLANES[name]];
    fold(numbers, plane.across);
    const finest = Math.ceil(plane.across / 2);
    for (const { left, top, right, bottom, step } of piecesOf(plane)) {
      const isFinest = Math.max(left, top) >= finest;
      for (let row = top * plane.across; row < bottom * plane.across; row += plane.across) {
        for (let place = row + left; place < row + right; place += 1) {
          const share = (numbers[place] as number) / step;
          const steps = isFinest && Math.abs(share) < least ? 0 : Math.trunc(share);
          const counted = (steps << 1) ^ (steps >> 31);
          written[at] = counted;
          written[NUMBERS + at] = counted >> 8;
          at += 1;
        }
      }
    }
  }
  return written;
}

/** Reads a picture out of its page. */
export function fromFolded(written: Uint8Array): Checked<Picture> {
  if (written.length !== BYTES_IN_PICTURE) {
    const fault = `This page should hold a picture of ${BYTES_IN_PICTURE} bytes, and it holds ${written.length} bytes.`;
    return { fault };
  }
  // Nearly all numbers are 0, so they are looked at four at a time. That takes bytes that begin at a multiple of four.
  const bytes = written.byteOffset % 4 === 0 ? written : written.slice();
  const fours = new Uint32Array(bytes.buffer, bytes.byteOffset, BYTES_IN_PICTURE / 4);
  let at = 0;
  const planeOf = (name: PlaneName): Float32Array => {
    const plane = PLANES[name];
    const numbers = new Float32Array(plane.across ** 2);
    let isEmpty = true;
    for (const { left, top, right, bottom, step } of piecesOf(plane)) {
      for (let row = top; row < bottom; row += 1) {
        const before = row * plane.across + left - at;
        for (const end = at + right - left; at < end; at += 1) {
          if (at % 4 === 0 && at + 4 <= end && !fours[at / 4] && !fours[(NUMBERS + at) / 4]) {
            at += 3;
            continue;
          }
          const counted = (bytes[at] as number) | ((bytes[NUMBERS + at] as number) << 8);
          if (counted === 0) continue;
          const steps = (counted >> 1) ^ -(counted & 1);
          numbers[before + at] = step * (steps + (steps < 0 ? -SOME_MORE : SOME_MORE));
          isEmpty = false;
        }
      }
    }
    if (!isEmpty) unfold(numbers, plane.across);
    return numbers;
  };
  // They are read in the order in which they were written.
  const [light, orange, green, shore] = [
    planeOf('light'),
    planeOf('orange'),
    planeOf('green'),
    planeOf('shore'),
  ];
  const [right, up, river, road] = [planeOf('right'), planeOf('up'), planeOf('river'), planeOf('road')];
  return { value: pictureOf({ light, orange, green, shore, right, up, river, road }) };
}

/** The middle of what a byte can tell. The numbers of a plane count from there. */
const MIDDLE = 128;

function planesOf({ colour, ground }: Picture): Planes {
  const empty = (across: number) => new Float32Array(across ** 2);
  const planes: Planes = {
    light: empty(ACROSS_COLOUR),
    orange: empty(ACROSS_COLOUR),
    green: empty(ACROSS_COLOUR),
    shore: empty(ACROSS_COLOUR),
    right: empty(ACROSS_GROUND),
    up: empty(ACROSS_GROUND),
    river: empty(ACROSS_GROUND),
    road: empty(ACROSS_GROUND),
  };
  for (let at = 0; at < ACROSS_COLOUR ** 2; at += 1) {
    const [red, green, blue] = [
      colour[4 * at] as number,
      colour[4 * at + 1] as number,
      colour[4 * at + 2] as number,
    ];
    planes.light[at] = (red + blue) / 4 + green / 2 - MIDDLE;
    planes.orange[at] = (red - blue) / 2;
    planes.green[at] = green / 2 - (red + blue) / 4;
    planes.shore[at] = (colour[4 * at + 3] as number) - MIDDLE;
  }
  for (let at = 0; at < ACROSS_GROUND ** 2; at += 1) {
    planes.right[at] = (ground[4 * at] as number) - MIDDLE;
    planes.up[at] = (ground[4 * at + 1] as number) - MIDDLE;
    planes.river[at] = (ground[4 * at + 2] as number) - MIDDLE;
    planes.road[at] = (ground[4 * at + 3] as number) - MIDDLE;
  }
  return planes;
}

function pictureOf(planes: Planes): Picture {
  const colour = new Uint8ClampedArray(4 * ACROSS_COLOUR ** 2);
  const ground = new Uint8ClampedArray(4 * ACROSS_GROUND ** 2);
  for (let at = 0; at < ACROSS_COLOUR ** 2; at += 1) {
    const green = planes.green[at] as number;
    const rest = (planes.light[at] as number) + MIDDLE - green;
    const orange = planes.orange[at] as number;
    colour[4 * at] = rest + orange;
    colour[4 * at + 1] = rest + 2 * green;
    colour[4 * at + 2] = rest - orange;
    colour[4 * at + 3] = (planes.shore[at] as number) + MIDDLE;
  }
  for (let at = 0; at < ACROSS_GROUND ** 2; at += 1) {
    ground[4 * at] = (planes.right[at] as number) + MIDDLE;
    ground[4 * at + 1] = (planes.up[at] as number) + MIDDLE;
    ground[4 * at + 2] = (planes.river[at] as number) + MIDDLE;
    ground[4 * at + 3] = (planes.road[at] as number) + MIDDLE;
  }
  return { colour: new Uint8Array(colour.buffer), ground: new Uint8Array(ground.buffer) };
}
