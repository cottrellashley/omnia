import {
  andThen,
  type Given,
  name,
  number,
  oneForm,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  under,
} from './reading.ts';
import { type ExactDate, type Span, toNanoseconds } from './time/dates.ts';
import { type Dating, date, duration, instant } from './time/life.ts';

/*
 * How places are measured.
 *
 * Every thing in space counts places in metres from its own middle, along three axes of its own that keep still against
 * the stars: x, y, and z, which is up. The axes of a thing are those of its parent, leaned as its frame says.
 *
 * In a thing that gives its reach, a place may be a share of that instead. It then goes outward as the thing grows, and
 * keeps its direction.
 *
 * A circle that something goes round on has three axes as well. It starts toward x and goes on toward y. They are those of
 * the parent, leaned as the orbit says.
 *
 * Either lean may be counted from a circle in place of the axes of the parent. For an orbit that is the circle of what it
 * goes round, and for a frame it is the circle of the thing itself.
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

/** A turning about up, eastward and always at one speed. */
export interface Turn {
  /** The time of one whole turn, against the stars. */
  readonly period: Span;
  /** The date on which longitude 0 of the ground lies toward x. */
  readonly zero: ExactDate;
}

/** The same turning as people count it, by a lamp that rises and sets. A recipe may give it so. */
export interface Day {
  /** The time from one noon to the next, in the mean over a year. */
  readonly day: Span;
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
  return record<OwnFrameInRecipe>({
    lean: optional(lean),
    turn: optional(
      oneForm<Turn | Day>({
        period: turn(dating),
        day: andThen(
          record<Day>({ day: duration(dating), noon: instant(dating) }),
          sureEnough('noon', ({ day }) => day, dating),
        ),
      }),
    ),
  });
}

/** Reads how something comes round against the stars. */
export function turn(dating: Dating): Reader<Turn> {
  return andThen(
    record<Turn>({ period: duration(dating), zero: instant(dating) }),
    sureEnough('zero', ({ period }) => period, dating),
  );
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

/** A circle round the middle of the parent, gone round eastward at one speed. */
export interface Orbit {
  readonly radius: number;
  readonly period: Span;
  /** The date on which the thing lies toward longitude 0 of the circle. */
  readonly zero: ExactDate;
  /** The lean of the circle. Without one it lies round the middle of the parent, level with its longitudes. */
  readonly lean?: Lean;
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
   * in metres above the ball of that body, as the heights of a piece of ground are. So what stands on a hill has the
   * height of the hill, and without a height it lies on the ball.
   */
  | { readonly ground: Pair; readonly height?: number; readonly plate?: Carrier };

export function place(dating: Dating): Reader<Place> {
  return oneForm<Place>({
    point: record<{ point: Point }>({ point }),
    share: record<{ share: Point }>({ share }),
    orbit: record<{ orbit: Orbit }>({
      orbit: andThen(
        record<Orbit>({
          radius: metres,
          period: duration(dating),
          zero: instant(dating),
          lean: optional(lean),
        }),
        sureEnough('zero', ({ period }) => period, dating),
      ),
    }),
    ground: record<{ ground: Pair; height?: number; plate?: Carrier }>({
      ground: pair,
      height: optional(number('metres above the ball of the body, less than 0 for below it', () => true)),
      plate: optional(name),
    }),
  });
}
