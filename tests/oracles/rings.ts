import type { Spot } from './rays.ts';

/*
 * What a straight line meets in space where one ball has flat rings round it. It works one line at a time, and knows
 * nothing of a picture, of a sheet that is laid over another, or of a shadow that is laid on.
 */

/** A ball with rings that let no light through. */
export interface Ringed {
  readonly at: Spot;
  readonly radius: number;
  /** The way up from the plane of the rings. It is 1 long. */
  readonly up: Spot;
  /** Between which two distances from the middle each of them lies. */
  readonly rings: readonly (readonly [inner: number, outer: number])[];
}

export interface MetOnTheWay {
  readonly what: 'ball' | 'ring';
  /** How far along the line. */
  readonly far: number;
  /** How far from the middle of the ball. */
  readonly out: number;
}

/** What a line meets that sets out from a place, from the nearest to the farthest. Its way is 1 long. */
export function metOnTheWay(
  { at, radius, up, rings }: Ringed,
  from: Spot,
  way: Spot,
): readonly MetOnTheWay[] {
  const met: MetOnTheWay[] = [];
  const middle: Spot = [at[0] - from[0], at[1] - from[1], at[2] - from[2]];
  const along = dot(middle, way);
  const aside = dot(middle, middle) - along * along;
  if (aside < radius * radius)
    met.push({ what: 'ball', far: along - Math.sqrt(radius ** 2 - aside), out: radius });
  const far = dot(middle, up) / dot(way, up);
  const out = Math.hypot(...[0, 1, 2].map((axis) => far * (way[axis] ?? 0) - (middle[axis] ?? 0)));
  if (rings.some(([inner, outer]) => out > inner && out < outer)) met.push({ what: 'ring', far, out });
  // What a place itself lies on is not on its way.
  return met.filter(({ far }) => far > LEAST * radius).sort((a, b) => a.far - b.far);
}

const LEAST = 1e-6;

export function dot(a: Spot, b: Spot): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
