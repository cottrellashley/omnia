import { sineAndCosine } from '../../contract/angles.ts';
import type { Point } from '../../contract/places.ts';

/* Places and turns in a sample, worked with sums, products and roots only, so that every machine gets the same. */

export function plus(a: Point, b: Point): Point {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function minus(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function times(a: Point, by: number): Point {
  return [a[0] * by, a[1] * by, a[2] * by];
}

export function dot(a: Point, b: Point): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross(a: Point, b: Point): Point {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function lengthOf(a: Point): number {
  return Math.sqrt(dot(a, a));
}

/** The same way, 1 long. */
export function wayOf(a: Point): Point {
  return times(a, 1 / lengthOf(a));
}

/** The side of a cube that holds so much, found by going closer to it until nothing changes. */
export function cubeRoot(holds: number): number {
  let side = Math.max(1, holds);
  for (;;) {
    const next = side - (side - holds / (side * side)) / 3;
    if (!(next < side)) return side;
    side = next;
  }
}

/** Some way that stands at a right angle to this one. */
export function besideOf(way: Point): Point {
  const [x, y, z] = way.map(Math.abs) as [number, number, number];
  const least: Point = x <= y && x <= z ? [1, 0, 0] : y <= z ? [0, 1, 0] : [0, 0, 1];
  return wayOf(cross(way, least));
}

/**
 * A turn, as four numbers. The first three lie along its axis and are as long as the sine of half of it, and the last is
 * the cosine of that half.
 */
export type TurnOf = readonly [x: number, y: number, z: number, whole: number];

export const NO_TURN: TurnOf = [0, 0, 0, 1];

/** So many degrees about an axis. */
export function turnAbout(axis: Point, degrees: number): TurnOf {
  const [sine, cosine] = sineAndCosine(degrees / 2);
  const [x, y, z] = times(wayOf(axis), sine);
  return [x, y, z, cosine];
}

/** The shortest turn that takes z to a way. */
export function turnFromUp(way: Point): TurnOf {
  const [x, y, z] = wayOf(way);
  // Right across there is no shortest one, so any half turn about a level axis does.
  if (1 + z < 1e-12) return [1, 0, 0, 0];
  const whole = Math.sqrt((1 + z) / 2);
  return [(0 - y) / (2 * whole), x / (2 * whole), 0, whole];
}

/** Two turns as one: first the inner, and then the outer. */
export function turnedBy(outer: TurnOf, inner: TurnOf): TurnOf {
  const [a, b, c, d] = outer;
  const [x, y, z, w] = inner;
  return [
    d * x + a * w + b * z - c * y,
    d * y - a * z + b * w + c * x,
    d * z + a * y - b * x + c * w,
    d * w - a * x - b * y - c * z,
  ];
}

/** Where a place goes when all is turned. */
export function turnedPoint([x, y, z, whole]: TurnOf, point: Point): Point {
  const axis: Point = [x, y, z];
  const aside = times(cross(axis, point), 2);
  return plus(plus(point, times(aside, whole)), cross(axis, aside));
}
