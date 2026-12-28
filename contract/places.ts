import {
  andThen,
  type Given,
  inside,
  name,
  number,
  oneForm,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  say,
  under,
} from './reading.ts';
import { type ExactDate, type Span, toNanoseconds } from './time/dates.ts';
import type { DateWithDoubt } from './time/given.ts';
import { type Dating, date, duration, inOrder, instant } from './time/life.ts';
import { againstTheLamp, periodAt } from './turns.ts';

/*
 * How places are measured.
 *
 * Every thing in space counts places in metres from its own middle, along three axes of its own that keep still against
 * the stars: x, y, and z, which is up. The axes of a thing are those of its parent, leaned as its frame says.
 *
 * In a thing that gives its reach, a place may be a share of that instead. It then goes outward as the thing grows, and
 * keeps its direction.
 *
 * An orbit has three axes as well. They are those of the parent, leaned as the orbit says. Its longitude 0 lies toward x,
 * seen from the middle of the parent, and whatever goes round on it goes on from there toward y.
 *
 * Either lean may be counted from an orbit in place of the axes of the parent. For an orbit that is the orbit of what it
 * goes round, and for a frame it is the orbit of the thing itself.
 *
 * A direction is a longitude and a latitude. Longitude 0 lies toward x, longitude 90 toward y, and latitude 90 toward z.
 *
 * The ground of a thing is measured along the same three axes, turned about z. They lie together at the zero of the
 * turn, and from there the ground goes round eastward once in each period.
 *
 * What lies on the ground has no axes of its own. It is placed by a longitude and a latitude, and so is all that is in
 * it: a town on a planet, and a house in the town.
 */

/** A direction from the middle of a thing, or a place on its ground, in degrees. Longitude runs from -180 up to 180. */
export type Pair = readonly [longitude: number, latitude: number];

export const pair: Reader<Pair> = (given) => {
  const [longitude, latitude, ...more] = Array.isArray(given.value) ? given.value : [];
  if (!isWithin(longitude, 180) || !isWithin(latitude, 90) || more.length > 0) {
    return refuse(given, 'Give [longitude, latitude] in degrees, from -180 to 180 and from -90 to 90.');
  }
  // The two ends of the longitudes are one and the same, and there is one zero.
  return [longitude === 180 ? -180 : longitude + 0, latitude + 0];
};

/** Degrees that lie this close together are the same. On a globe 100,000 km across, that is less than a millimetre. */
const SAME = 1e-9;

/** Whether two places lie right across a globe from each other. Then no way from one to the other is the shortest. */
export function areOpposite([longitude, latitude]: Pair, [other, across]: Pair): boolean {
  if (Math.abs(latitude + across) > SAME) return false;
  return Math.abs(Math.abs(longitude - other) - 180) <= SAME || 90 - Math.abs(latitude) <= SAME;
}

/** How far a place lies from the middle of a thing, along its axes: in metres, or in shares of how far the thing reaches. */
export type Point = readonly [x: number, y: number, z: number];

const point = three('three distances [x, y, z], in metres from the middle of the parent');

/** A share is 1 long at the edge of the parent. What is rounded off on the way there does not count. */
const share = andThen(three('three shares [x, y, z] of the reach of the parent'), (share, given) => {
  if (lengthOf(share) <= 1 + 1e-12) return share;
  return refuse(
    given,
    'That lies outside of the parent. Give three shares that lie no further than 1 from its middle.',
  );
});

/** How far a place lies from the middle, whichever way it lies. */
export function lengthOf([x, y, z]: Point): number {
  return Math.sqrt(x * x + y * y + z * z);
}

/** Reads three numbers, one along each of three axes. */
export function three(words: string): Reader<readonly [number, number, number]> {
  return (given) => {
    const [x, y, z, ...more] = Array.isArray(given.value) ? given.value : [];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || more.length > 0) {
      return refuse(given, `Give ${words}.`);
    }
    return [x + 0, y + 0, z + 0];
  };
}

export const metres = number('metres, more than 0', (length) => length > 0);

export const heightOverBall = number(
  'metres above the ball of the body, less than 0 for below it',
  () => true,
);

const longitude = number('a longitude in degrees, from -180 to 180', (degrees) => isWithin(degrees, 180));

function isWithin(value: unknown, furthest: number): value is number {
  return typeof value === 'number' && Math.abs(value) <= furthest;
}

/**
 * A lean tips the three axes over together: up goes so many degrees toward a longitude, and what lies level at right
 * angles to that longitude stays where it is.
 */
export interface Lean {
  readonly by: number;
  readonly toward: number;
  /**
   * Whether it is counted from the axes of the parent, or from an orbit: that of the parent for the lean of an orbit, and
   * that of the thing itself for the lean of its frame. The longitude that it goes toward is one of the same. Where those
   * two lie along each other nothing has to say so, and the axes are meant.
   */
  readonly against?: 'axes' | 'orbit';
}

const lean = record<Lean>({
  by: number('degrees, from 0 to 180', (degrees) => degrees >= 0 && degrees <= 180),
  toward: optional(longitude, 0),
  against: optional(oneOf('axes', 'orbit')),
});

/**
 * What always holds, or what holds on each of some dates, in order. From each of them to the next, a length goes over
 * evenly with the date, and so does the number of times that something comes round in a day. So how far round it has come
 * is a plain sum, and nothing jumps. Before the first of the dates all is as on the first, and after the last as on that.
 */
type ByDate<What> = What | ByKeys<What>;

interface ByKeys<What> {
  readonly keys: readonly (What & Dated)[];
}

interface Dated {
  readonly date: DateWithDoubt;
}

/** The time in which something comes round once, against the stars. */
interface Period {
  readonly period: Span;
}

/** A turning about up, eastward. */
export type Turn = ByDate<Period> & Zero;

interface Zero {
  /** The date on which longitude 0 of the ground lies toward x. */
  readonly zero: ExactDate;
}

/** The time from one noon to the next, in the mean over a year. */
interface NoonToNoon {
  readonly day: Span;
}

/** The same turning as people count it, by a lamp that rises and sets. A recipe may give it so. */
export type Day = ByDate<NoonToNoon> & Noon;

interface Noon {
  /** An instant at which the lamp stands over longitude 0. */
  readonly noon: ExactDate;
}

/** What a thing says of its frame: which way is up, and whether its ground turns. */
export interface OwnFrame {
  /** Without a lean, up is the same as for its parent. */
  readonly lean?: Lean;
  readonly turn?: Turn;
}

/** The same as a recipe says it. */
export interface OwnFrameInRecipe extends Omit<OwnFrame, 'turn'> {
  readonly turn?: Turn | Day;
}

export function ownFrame(dating: Dating): Reader<OwnFrameInRecipe> {
  const [against, byDay] = [turn(dating), day(dating)];
  return record<OwnFrameInRecipe>({
    lean: optional(lean),
    turn: optional(
      oneForm<Turn | Day>({
        period: against,
        day: byDay,
        keys: oneForm<Turn | Day>({ zero: against, noon: byDay }),
      }),
    ),
  });
}

/** Reads how something comes round against the stars. */
export function turn(dating: Dating): Reader<Turn> {
  const [period, zero] = [duration(dating), instant(dating)];
  const key = record<Period & Dated>({ date: date(dating), period });
  return andThen(
    oneForm<Turn>({
      period: record<Period & Zero>({ period, zero }),
      keys: record<ByKeys<Period> & Zero>({ keys: keys(key), zero }),
    }),
    sureEnough('zero', (turn) => periodAt(turn, turn.zero), dating),
  );
}

function day(dating: Dating): Reader<Day> {
  const [day, noon] = [duration(dating), instant(dating)];
  const key = record<NoonToNoon & Dated>({ date: date(dating), day });
  return andThen(
    oneForm<Day>({
      day: record<NoonToNoon & Noon>({ day, noon }),
      keys: record<ByKeys<NoonToNoon> & Noon>({ keys: keys(key), noon }),
    }),
    sureEnough('noon', (day) => periodAt(againstTheLamp(day), day.noon), dating),
  );
}

/** Reads what holds on each of two dates or more. Without any one of them something would be otherwise on some date. */
function keys<Key extends Dated>(key: Reader<Key>): Reader<readonly Key[]> {
  return andThen(inOrder(key), (keys, given) => {
    if (keys.length < 2) {
      const said =
        'With one key nothing changes. Give what it says by itself, without a "date" and without "keys".';
      return say(given, said);
    }
    const idle = keys.findIndex((key, at) => saysNoMore(key, keys[at - 1]) && saysNoMore(key, keys[at + 1]));
    if (idle < 0) return keys;
    return say(inside(given, idle), 'Nothing changes with this key. Correct it, or leave it out.');
  });
}

/** Whether a key says the same as one beside it. Where there is none beside it, all stays as this one says. */
function saysNoMore(key: Dated, beside: Dated | undefined): boolean {
  const said = ({ date: _, ...rest }: Dated) => JSON.stringify(rest);
  return !beside || said(key) === said(beside);
}

/** What comes round is counted from an instant that is in doubt by no more than this part of the way round: 10 degrees. */
const MOST_IN_DOUBT = 36n;

/**
 * Refuses what comes round where the instant in some field, which it is counted from, is in doubt by a good part of the
 * way round. Nobody could then say of any date how far round it is.
 */
function sureEnough<Round>(field: string, onceOf: (round: Round) => Span, { calendar }: Dating) {
  return (round: Round, given: Given): Round => {
    const from = under(given, field);
    const { date: middle, doubt } = date({ calendar })(from);
    if (toNanoseconds(doubt) * MOST_IN_DOUBT <= toNanoseconds(onceOf(round))) return round;
    return refuse(
      from,
      `That is in doubt by more than a 36th of the time in which this comes round, so nobody could say how far round it is at any date. Give an instant. The middle of what is given here is ${calendar.inWords(middle)}.`,
    );
  };
}

/** How far from the middle something goes round, and how long that takes once. */
interface Circle extends Period {
  /** On an orbit that is no circle this is half of the long way across. */
  readonly radius: number;
}

/**
 * The way round the middle of the parent, gone round eastward. It is a circle, or an ellipse with that middle in one of the
 * two points that it is drawn round. It may grow or shrink from each of some dates to the next, and keeps its shape.
 */
export type Orbit = ByDate<Circle> & HowItLies;

interface HowItLies {
  /** How far it is from a circle, from 0 for one up to less than 1. It comes nearer by this share of the radius, and goes as much further out. */
  readonly eccentricity?: number;
  /** The longitude of the orbit toward which it comes nearest. Without one, that is 0. */
  readonly nearest?: number;
  /** The date on which the thing lies toward that longitude. On a circle, where none is nearest, it is longitude 0. */
  readonly zero: ExactDate;
  /** The lean of the orbit. Without one it lies round the middle of the parent, level with its longitudes. */
  readonly lean?: Lean;
}

function orbit(dating: Dating): Reader<Orbit> {
  const circle = { radius: metres, period: duration(dating) };
  const rest = {
    eccentricity: optional(number('a number from 0 up to less than 1', (share) => share >= 0 && share < 1)),
    nearest: optional(longitude),
    zero: instant(dating),
    lean: optional(lean),
  };
  const key = record<Circle & Dated>({ date: date(dating), ...circle });
  return andThen(
    oneForm<Orbit>({
      radius: record<Circle & HowItLies>({ ...circle, ...rest }),
      keys: record<ByKeys<Circle> & HowItLies>({ keys: keys(key), ...rest }),
    }),
    (orbit, given) => {
      if (orbit.nearest !== undefined && !orbit.eccentricity) {
        const said =
          'Without an "eccentricity" this is a circle, and that comes nearest nowhere. Give one, or leave this out.';
        return say(under(given, 'nearest'), said);
      }
      return sureEnough<Orbit>('zero', (orbit) => periodAt(orbit, orbit.zero), dating)(orbit, given);
    },
  );
}

/**
 * What carries something on the ground, by the name of a plate. Its places are then given as they lie when that plate
 * has turned by 0, as in the outlines of a map. What `none` carries keeps its longitudes and latitudes, and the ground
 * slides away under it. On a body with plates, all that lies on the ground says which of the two it is.
 */
export type Carrier = string;

/** What stands in the place of a plate where none carries something. No plate has this name. */
export const NO_PLATE = 'none';

/** Where a thing is in its parent. */
export type Place =
  /** It keeps still, in space. */
  | { readonly point: Point }
  /** It keeps its place in a thing that grows, in space: so many times how far its parent reaches at the date. */
  | { readonly share: Point }
  /** It goes round, in space. */
  | { readonly orbit: Orbit }
  /**
   * It lies on the ground. The ground is that of its parent, or of the body that its parent lies on. Its height is told
   * in metres above the ball of that body, as the heights of a piece of ground are. Without one, it stands on whatever
   * piece of ground is there, and on the ball where there is none.
   *
   * What lies in an upright surface, such as a wall, also says which way that faces: the way out of it, in degrees from
   * north toward east. Without that it lies in a level one.
   */
  | {
      readonly ground: Pair;
      readonly height?: number;
      readonly faces?: number;
      readonly plate?: Carrier;
    };

export function place(dating: Dating): Reader<Place> {
  return oneForm<Place>({
    point: record<{ point: Point }>({ point }),
    share: record<{ share: Point }>({ share }),
    orbit: record<{ orbit: Orbit }>({ orbit: orbit(dating) }),
    ground: record<Extract<Place, { readonly ground: unknown }>>({
      ground: pair,
      height: optional(heightOverBall),
      faces: optional(
        number('degrees from north toward east, from 0 up to 360', (angle) => angle >= 0 && angle < 360),
      ),
      plate: optional(name),
    }),
  });
}
