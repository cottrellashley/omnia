import { cross, dot } from './directions.ts';
import type { WebLaw } from './laws.ts';
import type { Point } from './places.ts';
import { seedIn, thrown } from './seeds.ts';

/*
 * How galaxies come to lie in sheets and threads.
 *
 * Space is strewn with the middles of empty places, one in each cube of a grid. Whatever starts out somewhere moves away
 * from the middle that is nearest to it: into the sheet where two of them are equally far, the thread where three are, or
 * the knot where four are.
 */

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
    gives: share * rim * (LEAST_FULL + (1 - LEAST_FULL) * full * full),
    colour: from + colour * (to - from),
  };
}

/** So much of its light is left to a thread where the least has come together. */
const LEAST_FULL = 0.08;

/** A web has no edge: over the last part of the square of its radius it fades away. */
const RIM = 0.4;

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
): Gathered {
  const { way, full } = wayInto(seed, bent(times(1 / voids, start)), whereTo);
  // Few stay far behind, so a knot is dense in its middle and thins out from there.
  const gone = voids * (1 - 0.55 * behind * behind);
  return { place: [start[0] + gone * way[0], start[1] + gone * way[1], start[2] + gone * way[2]], full };
}

/** The grid is bent, so that no sheet is quite flat and none lies along another. */
function bent([x, y, z]: Point): Point {
  const wave = (one: number, other: number) =>
    Math.sin(1.1 * one + 0.7 * other) + 0.6 * Math.sin(2.3 * other - 1.7 * one);
  return [x + BENT * wave(y, z), y + BENT * wave(z, x), z + BENT * wave(x, y)];
}

const BENT = 0.22;

/** A way in cubes of the grid, and how much has come together at its end. */
interface Way {
  readonly way: Point;
  readonly full: number;
}

/** The way from a place into the sheet, the thread or the knot next to it. */
function wayInto(seed: number, place: Point, whereTo: number): Way {
  const near = emptyPlacesNear(seed, place);
  const [first, ...others] = near as [EmptyPlace, EmptyPlace, EmptyPlace, EmptyPlace];
  /** It lies between so many of the empty places, and follows from what each of those has let together. */
  const between = (many: number, way: Point): Way => {
    const mean = near.slice(0, many).reduce((sum, { left }) => sum + left, 0) / many;
    return { way, full: Math.min(1, Math.max(0, (mean - 0.2) / 0.6)) };
  };
  const nowhere = between(1, NO_WAY);
  const goes = whereItGoes(whereTo);
  if (goes === 'nowhere') return nowhere;
  // To move by `way` until another middle is equally far means that `way` goes so far along the line between the two.
  const lines = others.map((other) => minus(other.way, first.way));
  const far = others.map((other) => (other.square - first.square) / 2);
  const [a, b, c] = lines as [Point, Point, Point];
  const [p, q, r] = far as [number, number, number];
  const sheet = between(2, times(p / dot(a, a), a));
  if (goes === 'sheet') return kept(sheet, nowhere);
  const flat = cross(a, b);
  const toThread = plus(times(p, cross(b, flat)), times(q, cross(flat, a)));
  const thread = between(3, times(1 / dot(flat, flat), toThread));
  if (goes === 'thread') return kept(thread, kept(sheet, nowhere));
  const toKnot = plus(plus(times(p, cross(b, c)), times(q, cross(c, a))), times(r, flat));
  return kept(between(4, times(1 / dot(flat, c), toKnot)), kept(thread, nowhere));
}

/** A way that is not too long. Where three middles lie nearly in one line, a thread is far off, and the sheet is taken. */
function kept(one: Way, instead: Way): Way {
  return dot(one.way, one.way) <= FURTHEST * FURTHEST ? one : instead;
}

/** The middle of an empty place. */
interface EmptyPlace {
  readonly way: Point;
  /** The square of that way, but less for a larger one. */
  readonly square: number;
  /** From 0 to 1: how much of what was in it has come together round it. */
  readonly left: number;
}

/** The four empty places nearest to a place, from the nearest on. */
function emptyPlacesNear(seed: number, place: Point): readonly EmptyPlace[] {
  const cube = place.map(Math.floor) as unknown as Point;
  const all = NEAR.flatMap((x) => NEAR.flatMap((y) => NEAR.map((z) => plus(cube, [x, y, z])))).map((at) => {
    const own = seedIn(seedIn(seedIn(seed, at[0]), at[1]), at[2]);
    const middle = at.map((from, axis) => from + thrown(own, axis)) as unknown as Point;
    const way = minus(middle, place);
    return { way, square: dot(way, way) - LARGER * thrown(own, 3), left: thrown(own, 4) };
  });
  return all.sort((a, b) => a.square - b.square).slice(0, 4);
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
