import { cross, dot } from './directions.ts';
import type { WebLaw } from './laws.ts';
import type { Point } from './places.ts';
import { seedIn, thrown } from './seeds.ts';

/*
 * How galaxies come to lie in sheets and threads, and the gas between them along the same threads.
 *
 * Space is strewn with the middles of empty places, one in each cube of a grid. Whatever starts out somewhere moves away
 * from the middle that is nearest to it: into the sheet where two of them are equally far, the thread where three are, or
 * the knot where four are.
 *
 * All webs lie in one grid, and that comes again after a few cubes each way. So whoever draws the gas of a web can work the
 * grid out once, and keep it. The grid is bent, and its bends do not come again with it, so no two parts of a web look alike.
 */

/** After so many cubes each way, the same empty places come again. */
export const AGAIN = 8;

/** What the empty places of the grid are thrown from. */
const GRID = 1;

/** Where in the grid the middle of a web lies. That follows from the seed, so two webs have other threads. */
export function shiftOf(seed: number): Point {
  return [AGAIN * thrown(seed, 0), AGAIN * thrown(seed, 1), AGAIN * thrown(seed, 2)];
}

/** How much larger than others an empty place may be: it counts as nearer than it is, by this much of the square. */
const LARGER = 0.7;

/** How far something moves at most, in cubes of the grid. */
export const FURTHEST = 0.65;

/** The shares of what moves into a sheet, into a thread and into a knot. The rest stays in the empty places. */
const [IN_SHEETS, IN_THREADS, IN_KNOTS] = [0.3, 0.42, 0.2];

/** Where something in a web goes. */
type WhereTo = 'sheet' | 'thread' | 'knot' | 'nowhere';

function whereItGoes(whereTo: number): WhereTo {
  if (whereTo < IN_SHEETS) return 'sheet';
  if (whereTo < IN_SHEETS + IN_THREADS) return 'thread';
  return whereTo < IN_SHEETS + IN_THREADS + IN_KNOTS ? 'knot' : 'nowhere';
}

/**
 * The fuller a place in a web is, the more light comes from each thing in it, and the cooler the colour of that. So the
 * knots are bright and golden, the threads between them paler, and the sheets are only just seen.
 */
const SHINES: Readonly<
  Record<WhereTo, { readonly share: number; readonly from: number; readonly to: number }>
> = {
  knot: { share: 1, from: 0, to: 0.3 },
  thread: { share: 0.6, from: 0.5, to: 1 },
  sheet: { share: 0.1, from: 0.7, to: 1 },
  nowhere: { share: 0.05, from: 0.8, to: 1 },
};

/** Something in a web that has come to where it lies. */
export interface Gathered {
  readonly place: Point;
  /** From 0 to 1: how much has come together round about. All that lies in one thread has the same. */
  readonly full: number;
}

/**
 * Which share of its light something in a web gives, and where between the two ends of the colours it lies. The first of
 * the two thrown numbers says where to it went, and its colour follows from the second. The place is counted in radii of
 * the web.
 */
export function shinesInWeb(
  { place, full }: Gathered,
  [whereTo, colour]: readonly [number, number],
): { readonly gives: number; readonly colour: number } {
  const { share, from, to } = SHINES[whereItGoes(whereTo)];
  const rim = Math.min(1, (1 - dot(place, place)) / RIM);
  return {
    gives: share * rim * (LIT.least + (LIT.most - LIT.least) * full),
    colour: from + colour * (to - from),
  };
}

/**
 * How much of its light each thing gives where the least has come together, and where the most has. No thread is so much
 * brighter than those round it that it would stand out by itself.
 */
const LIT = { least: 0.15, most: 0.65 } as const;

/** A web has no edge: over the last part of the square of its radius it fades away. */
const RIM = 0.8;

/** The three directions of a grid, one after another, for its 27 cubes round and with a cube. */
const NEAR = [-1, 0, 1];

/**
 * Where something comes to lie in a web that starts out at a place. The first of the two thrown numbers says where to it
 * goes, and the second how far it stays behind.
 */
export function gathered(
  { voids }: WebLaw,
  seed: number,
  start: Point,
  [whereTo, behind]: readonly [number, number],
  gathering = 1,
): Gathered {
  const { way, full } = wayInto(seed, times(1 / voids, start), whereTo, gathering);
  // Few stay far behind, so a knot is dense in its middle and thins out from there.
  const gone = voids * (1 - 0.55 * behind * behind);
  return { place: plus(start, times(gone, way)), full };
}

/** The grid is bent, so that no sheet is quite flat and none lies along another. A place in space lies so far off in it. */
function bendAt([x, y, z]: Point): Point {
  const wave = (one: number, other: number) =>
    BENT * (Math.sin(1.1 * one + 0.7 * other) + 0.6 * Math.sin(2.3 * other - 1.7 * one));
  return [wave(y, z), wave(z, x), wave(x, y)];
}

const BENT = 0.22;

/** The way through space that leads as far as one does in the bent grid. Each step comes some three times closer to it. */
function straightened(place: Point, way: Point): Point {
  const bend = plus(way, bendAt(place));
  let straight = way;
  for (let step = 0; step < 3; step += 1) straight = minus(bend, bendAt(plus(place, straight)));
  return straight;
}

/** A way in so many cubes of the grid, and how much has come together at its end. */
interface Way {
  readonly way: Point;
  readonly full: number;
}

/**
 * The way from a place into the sheet, the thread or the knot next to it. Both are counted in cubes of the grid. Where it
 * is too far to go, or the way there goes on past where more of them meet, it leads into another of the three.
 */
function wayInto(seed: number, place: Point, whereTo: number, gathering: number): Way {
  const near = emptyPlacesNear(plus(plus(place, bendAt(place)), shiftOf(seed)));
  const [first, ...others] = near as [EmptyPlace, EmptyPlace, EmptyPlace, EmptyPlace, EmptyPlace];
  // To move by `way` until another middle is equally far means that `way` goes so far along the line between the two.
  const lines = others.map((other) => minus(other.way, first.way));
  const far = others.map((other) => (other.square - first.square) / 2);
  const [a, b, c] = lines as [Point, Point, Point];
  const [p, q, r] = far as [number, number, number];
  const flat = cross(a, b);
  const into = {
    sheet: () => times(p / dot(a, a), a),
    thread: () => times(1 / dot(flat, flat), plus(times(p, cross(b, flat)), times(q, cross(flat, a)))),
    knot: () =>
      times(1 / dot(flat, c), plus(plus(times(p, cross(b, c)), times(q, cross(c, a))), times(r, flat))),
  };
  /** How much has come together follows from what each of the empty places has let go that it lies between. */
  const fullAmong = (many: number) => {
    const mean = near.slice(0, many).reduce((sum, { left }) => sum + left, 0) / many;
    return Math.min(1, Math.max(0, (mean - 0.2) / 0.6));
  };
  for (const one of INTO[whereItGoes(whereTo)]) {
    const [bent, many] = [into[one](), MEET[one]];
    const left = ({ square, way }: EmptyPlace) => square - 2 * dot(bent, way);
    if (near.slice(many).some((other) => left(other) < left(first))) continue;
    const way = straightened(place, bent);
    if (dot(way, way) <= FURTHEST * FURTHEST) {
      return { way: falling(way, a, flat, gathering), full: fullAmong(many) };
    }
  }
  return { way: NO_WAY, full: fullAmong(1) };
}

/**
 * Across the sheet first, then across the thread and finally along it. These are perpendicular parts of one bounded
 * displacement. Each goes only forward, so even on a bend the cell bound for the destination holds throughout the trip.
 */
function falling(way: Point, normal: Point, along: Point, progress: number): Point {
  if (progress === 1) return way;
  const part = (axis: Point) => times(dot(way, axis) / Math.max(dot(axis, axis), 1e-12), axis);
  const sheet = part(normal);
  const thread = part(along);
  const left = 1 - progress;
  const square = left * left;
  return plus(
    times(1 - square, way),
    plus(times(square - square * square * left, sheet), times(square - left, thread)),
  );
}

/** So many empty places are equally far from each of them. */
const MEET = { sheet: 2, thread: 3, knot: 4 } as const;

/** What something goes into: the first of these that it can. */
const INTO: Readonly<Record<WhereTo, readonly (keyof typeof MEET)[]>> = {
  sheet: ['sheet', 'thread', 'knot'],
  thread: ['thread', 'knot', 'sheet'],
  knot: ['knot', 'thread', 'sheet'],
  nowhere: [],
};

/** The middle of an empty place. */
interface EmptyPlace {
  readonly way: Point;
  /** The square of that way, but less for a larger one. */
  readonly square: number;
  /** From 0 to 1: how much of what was in it has come together round it. */
  readonly left: number;
}

/** The five empty places nearest to a place in the grid, from the nearest on. */
function emptyPlacesNear(place: Point): readonly EmptyPlace[] {
  const cube = place.map(Math.floor) as unknown as Point;
  const all = NEAR.flatMap((x) => NEAR.flatMap((y) => NEAR.map((z) => plus(cube, [x, y, z])))).map((at) => {
    const own = at.reduce((seed, along) => seedIn(seed, ((along % AGAIN) + AGAIN) % AGAIN), GRID);
    const middle = at.map((from, axis) => from + thrown(own, axis)) as unknown as Point;
    const way = minus(middle, place);
    return { way, square: dot(way, way) - LARGER * thrown(own, 3), left: thrown(own, 4) };
  });
  return all.sort((a, b) => a.square - b.square).slice(0, 5);
}

const NO_WAY: Point = [0, 0, 0];

function plus(a: Point, b: Point): Point {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function minus(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function times(by: number, [x, y, z]: Point): Point {
  return [by * x, by * y, by * z];
}
