import { cross, directionOf, dot } from '../../contract/directions.ts';
import type { Outline } from '../../contract/shapes.ts';
import type { Direction } from '../../contract/tiles.ts';

/** An outline at one date: its corners as directions from the middle of the globe, in order. */
export type Ring = readonly Direction[];

export function ringOf(outline: Outline): Ring {
  return outline.map(directionOf);
}

/** The way from one corner of a ring to the next, by the shortest way. */
export interface Edge {
  readonly from: Direction;
  readonly to: Direction;
  /** Straight out of the plane that the edge lies in. */
  readonly aside: Direction;
  /** The way that the edge sets out from its first corner, and the way that it goes back from its last. */
  readonly ahead: Direction;
  readonly back: Direction;
}

/** The edges of a ring. Where two corners lie at one place there is no edge between them. */
export function edgesOf(ring: Ring): Edge[] {
  return ring.flatMap((to, at) => edgeBetween(ring.at(at - 1) as Direction, to) ?? []);
}

/** The edge from one place to another. Where both are the same place there is none. */
export function edgeBetween(from: Direction, to: Direction): Edge | undefined {
  // The way between two near corners is known more finely than the corners are, so the plane is found from that.
  const plane = cross(from, minus(to, from));
  if (dot(plane, plane) === 0) return undefined;
  const aside = unit(plane);
  return { from, to, aside, ahead: cross(aside, from), back: cross(to, aside) };
}

/**
 * The square of the sine of the angle from a place to the nearest point of an edge. For a place more than a quarter of
 * the way round from there it is no number at all, but endless.
 */
export function sineSquared(place: Direction, { from, to, aside, ahead, back }: Edge): number {
  const [fromStart, fromEnd] = [minus(place, from), minus(place, to)];
  if (dot(fromStart, ahead) < 0) return sineToCorner(dot(fromStart, fromStart));
  if (dot(fromEnd, back) < 0) return sineToCorner(dot(fromEnd, fromEnd));
  const height = dot(fromStart, aside);
  return height * height;
}

/** The square of the sine of an angle, from the square of the straight line across it. */
export function sineToCorner(straight: number): number {
  return straight > 2 ? Number.POSITIVE_INFINITY : straight * (1 - straight / 4);
}

/** The middle of the shortest way between two directions. */
export function halfway(a: Direction, b: Direction): Direction {
  return unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
}

export function minus(a: Direction, b: Direction): Direction {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/** The same way with a length of 1. */
export function unit(way: Direction): Direction {
  const length = Math.sqrt(dot(way, way));
  return [way[0] / length, way[1] / length, way[2] / length];
}
