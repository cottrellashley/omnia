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
export const FURTHEST = 0.9;

/** The shares of what moves into a sheet, into a thread and into a knot. The rest stays in the empty places. */
const [IN_SHEETS, IN_THREADS, IN_KNOTS] = [0.3, 0.42, 0.2];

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
): Point {
  const way = wayInto(seed, bent(times(1 / voids, start)), whereTo);
  // Few stay far behind, so a knot is dense in its middle and thins out from there.
  const gone = voids * (1 - 0.55 * behind * behind);
  return [start[0] + gone * way[0], start[1] + gone * way[1], start[2] + gone * way[2]];
}

/** The grid is bent, so that no sheet is quite flat and none lies along another. */
function bent([x, y, z]: Point): Point {
  const wave = (one: number, other: number) =>
    Math.sin(1.1 * one + 0.7 * other) + 0.6 * Math.sin(2.3 * other - 1.7 * one);
  return [x + BENT * wave(y, z), y + BENT * wave(z, x), z + BENT * wave(x, y)];
}

const BENT = 0.22;

/** The way from a place into the sheet, the thread or the knot next to it. All of this is in cubes of the grid. */
function wayInto(seed: number, place: Point, whereTo: number): Point {
  const [first, ...others] = emptyPlacesNear(seed, place);
  if (!first || whereTo >= IN_SHEETS + IN_THREADS + IN_KNOTS) return NO_WAY;
  // To move by `way` until another middle is equally far means that `way` goes so far along the line between the two.
  const lines = others.map((other) => minus(other.way, first.way));
  const far = others.map((other) => (other.square - first.square) / 2);
  const [a, b, c] = lines as [Point, Point, Point];
  const [p, q, r] = far as [number, number, number];
  const sheet = times(p / dot(a, a), a);
  if (whereTo < IN_SHEETS) return kept(sheet, NO_WAY);
  const flat = cross(a, b);
  const thread = times(1 / dot(flat, flat), plus(times(p, cross(b, flat)), times(q, cross(flat, a))));
  if (whereTo < IN_SHEETS + IN_THREADS) return kept(thread, sheet);
  const knot = times(
    1 / dot(flat, c),
    plus(plus(times(p, cross(b, c)), times(q, cross(c, a))), times(r, flat)),
  );
  return kept(knot, thread);
}

/** A way that is not too long. Where three middles lie nearly in one line, a thread is far off, and the sheet is taken. */
function kept(way: Point, instead: Point): Point {
  if (dot(way, way) <= FURTHEST * FURTHEST) return way;
  return dot(instead, instead) <= FURTHEST * FURTHEST ? instead : NO_WAY;
}

/** The middles of the four empty places nearest to a place, from the nearest on: the way to each, and its square. */
function emptyPlacesNear(
  seed: number,
  place: Point,
): readonly { readonly way: Point; readonly square: number }[] {
  const cube = place.map(Math.floor) as unknown as Point;
  const all = NEAR.flatMap((x) => NEAR.flatMap((y) => NEAR.map((z) => plus(cube, [x, y, z])))).map((at) => {
    const own = seedIn(seedIn(seedIn(seed, at[0]), at[1]), at[2]);
    const middle = at.map((from, axis) => from + thrown(own, axis)) as unknown as Point;
    const way = minus(middle, place);
    return { way, square: dot(way, way) - LARGER * thrown(own, 3) };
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
