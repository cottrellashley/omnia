import { cross, directionOf, dot, opposite } from './directions.ts';
import { areOpposite, type Carrier, metres, type Pair, pair } from './places.ts';
import {
  andThen,
  type Given,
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
import type { Direction } from './tiles.ts';

/**
 * A line round a piece of a globe, as three places or more. Each is joined to the next by the shortest way along the
 * globe, and the last to the first. Inside is the smaller of the two sides. Where the line crosses itself, everything
 * that it goes round is inside.
 */
export type Outline = readonly Pair[];

export const outline: Reader<Outline> = andThen(list(pair, 3), (places, given) => {
  if (areJoined([...places, ...places.slice(0, 1)], given) && isHalf(places)) {
    say(
      given,
      'This outline cuts the globe into two halves of one size, so neither of them is the inside. Move one of its places.',
    );
  }
  return places;
});

/** Two places on a globe or more, in a row. Each is joined to the next by the shortest way. */
export const row: Reader<readonly Pair[]> = andThen(list(pair, 2), (places, given) => {
  areJoined(places, given);
  return places;
});

/** Refuses a row in which a place lies right across the globe from the next. */
function areJoined(places: readonly Pair[], given: Given): boolean {
  const at = places.slice(1).findIndex((next, at) => areOpposite(places[at] as Pair, next));
  if (at < 0) return true;
  const said =
    'This place and the next lie right across the globe from each other, so no way between them is the shortest. Put another place between the two.';
  say(inside(given, at), said);
  return false;
}

/**
 * How many times an outline goes round a direction, given the directions of its corners. It is 0 for all that lies
 * outside, less than 0 where the outline goes round rightward, and more than 1 only where it crosses itself. On the
 * line itself any answer of its two sides may come.
 *
 * Seen from the opposite point of the globe, each edge makes a triangle with that point, and all of them together make
 * up the side of the outline that the direction is not on. Where that is the larger side, the direction is inside.
 */
export function timesRound(corners: readonly Direction[], direction: Direction): number {
  return 0 - halfOfArea(corners, opposite(direction)).turns;
}

/**
 * Which way an outline goes round its inside, for somebody who walks along it from place to place. One with nothing
 * inside, such as a point that something grows from, goes neither way.
 */
export function wayRound(outline: Outline): 'left' | 'right' | 'neither' {
  const { imaginary } = halfOfArea(outline.map(directionOf), SOMEWHERE);
  if (Math.abs(imaginary) < 1e-13) return 'neither';
  return imaginary > 0 ? 'left' : 'right';
}

/** Whether both sides of an outline are half of the globe, as nearly as anybody could mean it. */
function isHalf(outline: Outline): boolean {
  const { real, imaginary } = halfOfArea(outline.map(directionOf), SOMEWHERE);
  return real < 0 && Math.abs(imaginary) < 1e-9 * -real;
}

/** A point of the globe where nobody has a reason to put a corner, nor on the opposite side. */
const SOMEWHERE: Direction = [0.36, 0.48, 0.8];

/**
 * Half of the area that an outline sweeps, seen from a point. It is an angle, given as a complex number in that
 * direction, and the count of the times that it went past half a turn, one way or the other.
 *
 * Half of the area of a triangle on a globe is the angle of a complex number that is made of sums and products alone
 * (van Oosterom and Strackee, 1983). So half of all the areas together is the angle of the product.
 */
function halfOfArea(corners: readonly Direction[], from: Direction) {
  let [real, imaginary, turns] = [1, 0, 0];
  let before = corners.at(-1) as Direction;
  for (const corner of corners) {
    const along = 1 + dot(from, before) + dot(before, corner) + dot(corner, from);
    const aside = dot(from, cross(before, corner));
    before = corner;
    const [nextReal, nextImaginary] = [real * along - imaginary * aside, real * aside + imaginary * along];
    const size = Math.abs(nextReal) + Math.abs(nextImaginary);
    // Where the point lies opposite to a corner there is no triangle to speak of.
    if (size === 0) continue;
    // One triangle is less than half a turn, so the angle passes that line only when it changes sides there.
    if (aside >= 0 && imaginary >= 0 && nextImaginary < 0) turns += 1;
    if (aside < 0 && imaginary < 0 && nextImaginary >= 0) turns -= 1;
    [real, imaginary] = [nextReal / size, nextImaginary / size];
  }
  return { real, imaginary, turns };
}

/** How far something reaches: over the whole of a thing, over a piece of its ground, or over a ring round its middle. */
export type Reach = 'everywhere' | InCircle | InOutline | InRing;

interface InCircle {
  readonly circle: { readonly middle: Pair; readonly radius: number };
  readonly plate?: Carrier;
}

interface InOutline {
  readonly outline: Outline;
  readonly plate?: Carrier;
}

interface InRing {
  readonly ring: { readonly inner: number; readonly outer: number };
}

export const reach: Reader<Reach> = everywhereOr(
  oneForm<Exclude<Reach, 'everywhere'>>({
    circle: record<InCircle>({ circle: record({ middle: pair, radius: metres }), plate: optional(name) }),
    outline: record<InOutline>({ outline, plate: optional(name) }),
    ring: record<InRing>({
      ring: andThen(record({ inner: metres, outer: metres }), (ring, given) => {
        return ring.inner < ring.outer
          ? ring
          : refuse(given, 'Give an "outer" that is more than the "inner".');
      }),
    }),
  }),
);

/** Reads the word "everywhere", or a record that says where. */
export function everywhereOr<Where>(somewhere: Reader<Where>): Reader<'everywhere' | Where> {
  return (given) => {
    if (given.value === 'everywhere') return 'everywhere';
    return typeof given.value === 'object'
      ? somewhere(given)
      : refuse(given, 'Give the word everywhere, or a record that says where.');
  };
}
