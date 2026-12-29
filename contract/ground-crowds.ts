import { type ShareByDate, sharesByDate } from './amounts.ts';
import { substance } from './any-part.ts';
import { withCommas } from './checked.ts';
import { areaOf } from './footprints.ts';
import { patch } from './patch.ts';
import { metres } from './places.ts';
import { type Offset, offset } from './plane.ts';
import {
  andThen,
  type Given,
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
} from './reading.ts';
import type { Terms } from './release.ts';
import { SECONDS_A_DAY } from './time/dates.ts';
import { type Life, lifeOnGround, onWhole } from './time/life.ts';

/**
 * Many things of one sort that stand on a piece of ground or go over it, such as its trees, its cars or its boats. None of
 * them has a recipe of its own, and none of them can be chosen.
 *
 * Some stand at places that are known, and are told one by one. All others are laid out by rule: over a patch, as the trees
 * of a wood, or along lines. What goes along a line follows from the date alone, so a date always shows the same.
 */
export interface GroundCrowd {
  readonly name: string;
  /** What they are, by a name that the kit knows. */
  readonly look: string;
  readonly material?: string;
  /** When there are any of them. Without this, for as long as the ground is there. */
  readonly life?: Life;
  /**
   * How much of it is there by date. So the streets of a city can fill with cars over fifty years, and no recipe tells of
   * each car when it came. Without this, all of it is there from the start of its life to the end.
   */
  readonly there?: readonly ShareByDate[];
  readonly groups: readonly Group[];
}

export type Group = Stand | Wood | File;

interface Lasting {
  /** When they are there. Without this, for as long as their crowd is. */
  readonly life?: Life;
  /** How much of them is there by date. Without this, as much as of their crowd. */
  readonly there?: readonly ShareByDate[];
}

/** Some that stand, each at a place of its own. */
export interface Stand extends Lasting {
  readonly stand: readonly Stood[];
}

/** One that stands: how far to the east and to the north of the middle of the ground, how high it is, and how wide. */
export type Stood = readonly [east: number, north: number, high: number, wide: number];

/**
 * Some that stand all over a patch, as the trees of a wood do. A rule says where each of them stands and how large it is, so
 * a forest takes one line of a recipe. The same recipe gives the same wood on every machine.
 */
export interface Wood extends Lasting {
  /** The line round the patch. */
  readonly within: readonly Offset[];
  /** How far one is from the next, in metres. That is the mean, and chance shifts each of them. */
  readonly apart: number;
  /** How high the lowest and the highest of them are, and how wide the narrowest and the widest, in metres. */
  readonly high: FromTo;
  readonly wide: FromTo;
}

/** From one length up to another, in metres. */
export type FromTo = readonly [from: number, to: number];

/** So many stand in one patch at most. A town of today has a hundred thousand trees. */
export const MOST_IN_A_WOOD = 500_000;

/** Some that stand or go along a line, one after the other. */
export interface File extends Lasting {
  /** Where the last corner is the first one again, the line is a round, and whoever goes there goes on for good. */
  readonly along: readonly Offset[];
  readonly bends: 'smoothly' | 'sharply';
  /**
   * How far to the right of the line each file of them goes, as somebody sees it who goes along it, in metres. Less than
   * 0 is to the left.
   */
  readonly aside: readonly number[];
  /** How far one is from the next in a file, in metres. That is the mean, and chance shifts each of them a little. */
  readonly apart: number;
  /** How many metres they go in a second, toward the last corner. Without this they stand. */
  readonly speed?: number;
}

/** Nothing on a ground goes faster than this, in metres a second. */
const FASTEST = 200;

const stood: Reader<Stood> = (given) => {
  const [east, north, high, wide, ...more] = Array.isArray(given.value) ? given.value : [];
  const isPlace = Number.isFinite(east) && Number.isFinite(north);
  if (!isPlace || !(high > 0) || !(wide > 0) || !Number.isFinite(high + wide) || more.length > 0) {
    return refuse(
      given,
      'Give [east, north, high, wide], all in metres. What stands is higher and wider than 0.',
    );
  }
  return [east + 0, north + 0, high, wide];
};

const fromTo: Reader<FromTo> = (given) => {
  const [from, to, ...more] = Array.isArray(given.value) ? given.value : [];
  if (Number.isFinite(from) && Number.isFinite(to) && from > 0 && to >= from && more.length === 0) {
    return [from, to];
  }
  return refuse(given, 'Give [from, to] in metres: the least of them, more than 0, and then the most.');
};

export function groundCrowd(terms: Terms): Reader<GroundCrowd> {
  return record<GroundCrowd>({
    name,
    look: name,
    material: optional(substance('Where nobody knows what they are made of, leave "material" out.')),
    ...lasting(terms),
    // Without any here, all of them come with further recipes of this ground (`more-ground.ts`).
    groups: optional(list(group(terms)), []),
  });
}

function lasting(terms: Terms): { [Field in keyof Lasting]-?: Reader<Lasting[Field]> } {
  return { life: optional(lifeOnGround(terms)), there: optional(sharesOnGround(terms)) };
}

function sharesOnGround(terms: Terms): Reader<readonly ShareByDate[]> {
  return andThen(sharesByDate(terms), (keys, given) => {
    for (const [at, { date }] of keys.entries()) onWhole(inside(given, at, 'date'), date);
    return keys;
  });
}

export function group(terms: Terms): Reader<Group> {
  return oneForm<Group>({
    stand: record<Stand>({ stand: list(stood), ...lasting(terms) }),
    within: andThen(
      record<Wood>({ within: patch, apart: metres, high: fromTo, wide: fromTo, ...lasting(terms) }),
      hasRoom,
    ),
    along: andThen(
      record<File>({
        along: list(offset, 2),
        bends: optional(oneOf('smoothly', 'sharply'), 'sharply'),
        aside: optional(list(number('metres to the right of the line', Number.isFinite)), [0]),
        apart: metres,
        speed: optional(
          number(`metres a second, from 0 up to ${FASTEST}`, (speed) => speed > 0 && speed <= FASTEST),
        ),
        ...lasting(terms),
      }),
      leadsSomewhere,
    ),
  });
}

/** Refuses a wood of more trees than a patch may have. */
function hasRoom(wood: Wood, given: Given): Wood {
  const { within, apart } = wood;
  const many = Math.round(Math.abs(areaOf(within)) / (apart * apart));
  if (many <= MOST_IN_A_WOOD) return wood;
  return say(
    inside(given, 'apart'),
    `So close together, some ${withCommas(many)} would stand in this patch, and there is room for ${withCommas(MOST_IN_A_WOOD)}. Let them stand further apart, or give smaller patches.`,
  );
}

/** Refuses a line that is one place. */
function leadsSomewhere(file: File, given: Given): File {
  if (lengthOfLine(file.along) > 0) return file;
  return say(inside(given, 'along'), 'All corners of this line are in one place. Give at least two places.');
}

export function lengthOfLine(line: readonly Offset[]): number {
  return line.slice(1).reduce((sum, [east, north], at) => {
    const [x, y] = [east - (line[at] as Offset)[0], north - (line[at] as Offset)[1]];
    return sum + Math.sqrt(x * x + y * y);
  }, 0);
}

/*
 * Whoever goes along a line goes a whole number of rounds a day. A round leads from the first corner to the last, and
 * from there on at the first. So where somebody is follows from how much of the day has gone, and midnight makes no jump.
 */

/** How many rounds a day somebody goes who goes about so fast along a line of so many metres. */
export function roundsADay(long: number, speed: number): number {
  return Math.max(1, Math.round((speed * SECONDS_A_DAY) / long));
}
