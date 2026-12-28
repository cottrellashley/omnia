import { substance } from './any-part.ts';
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
import { type Life, lifeOnGround } from './time/life.ts';

/**
 * Many things of one sort that stand on a piece of ground or go over it, such as its trees, its cars or its boats. None of
 * them has a recipe of its own, and none of them can be chosen.
 *
 * Some stand at places that are known, and are told one by one. All others are laid out by rule along lines. What goes
 * along a line follows from the date alone, so a date always shows the same.
 */
export interface GroundCrowd {
  readonly name: string;
  /** What they are, by a name that the kit knows. */
  readonly look: string;
  readonly material?: string;
  /** When there are any of them. Without this, for as long as the ground is there. */
  readonly life?: Life;
  readonly groups: readonly Group[];
}

export type Group = Stand | File;

/** Some that stand, each at a place of its own. */
export interface Stand {
  readonly stand: readonly Stood[];
  /** When they are there. Without this, for as long as their crowd is. */
  readonly life?: Life;
}

/** One that stands: how far to the east and to the north of the middle of the ground, how high it is, and how wide. */
export type Stood = readonly [east: number, north: number, high: number, wide: number];

/** Some that stand or go along a line, one after the other. */
export interface File {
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
  readonly life?: Life;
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

export function groundCrowd(terms: Terms): Reader<GroundCrowd> {
  return record<GroundCrowd>({
    name,
    look: name,
    material: optional(substance('Where nobody knows what they are made of, leave "material" out.')),
    life: optional(lifeOnGround(terms)),
    // Without any here, all of them come with further recipes of this ground (`more-ground.ts`).
    groups: optional(list(group(terms)), []),
  });
}

export function group(terms: Terms): Reader<Group> {
  const lasting = { life: optional(lifeOnGround(terms)) };
  return oneForm<Group>({
    stand: record<Stand>({ stand: list(stood), ...lasting }),
    along: andThen(
      record<File>({
        along: list(offset, 2),
        bends: optional(oneOf('smoothly', 'sharply'), 'sharply'),
        aside: optional(list(number('metres to the right of the line', Number.isFinite)), [0]),
        apart: metres,
        speed: optional(
          number(`metres a second, from 0 up to ${FASTEST}`, (speed) => speed > 0 && speed <= FASTEST),
        ),
        ...lasting,
      }),
      leadsSomewhere,
    ),
  });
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
