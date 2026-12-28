import type { Spot } from './rays.ts';

/*
 * What a straight line meets in space where one ball has flat rings round it. It works one line at a time, and knows
 * nothing of a picture, of a sheet that is laid over another, or of a shadow that is laid on.
 */

/** A ball with rings that let no light through. */
export interface Ringed {
  readonly at: Spot;
  /** From its middle to its equator. */
  readonly radius: number;
  /** How much shorter it is from pole to pole than across, as a share. Its poles stand straight up from the rings. */
  readonly flat: number;
  /** The way up from the plane of the rings. It is 1 long. */
  readonly up: Spot;
  /** Between which two distances from the middle each of them lies. */
  readonly rings: readonly (readonly [inner: number, outer: number])[];
}

export interface MetOnTheWay {
  readonly what: 'ball' | 'ring';
  /** How far along the line. */
  readonly far: number;
}

/** What a line meets that sets out from a place, from the nearest to the farthest. Its way is 1 long. */
export function metOnTheWay(it: Ringed, from: Spot, way: Spot): readonly MetOnTheWay[] {
  const { at, radius, up, rings } = it;
  const met: MetOnTheWay[] = [];
  const middle: Spot = [at[0] - from[0], at[1] - from[1], at[2] - from[2]];
  // Where all lengths along its poles are made so much longer, the ball is round. A line stays a line there, and what is
  // half of the way along it stays so.
  const [toMiddle, goes] = [madeRound(it, middle), madeRound(it, way)];
  const long = Math.hypot(...goes);
  const along = dot(toMiddle, goes) / long;
  const aside = dot(toMiddle, toMiddle) - along * along;
  if (aside < radius * radius)
    met.push({ what: 'ball', far: (along - Math.sqrt(radius ** 2 - aside)) / long });
  const far = dot(middle, up) / dot(way, up);
  const out = Math.hypot(...[0, 1, 2].map((axis) => far * (way[axis] ?? 0) - (middle[axis] ?? 0)));
  if (rings.some(([inner, outer]) => out > inner && out < outer)) met.push({ what: 'ring', far });
  // What a place itself lies on is not on its way.
  return met.filter(({ far }) => far > LEAST * radius).sort((a, b) => a.far - b.far);
}

const LEAST = 1e-6;

/** Which way is straight up from a place on the ground of the ball. It is 1 long. */
export function upFrom(it: Ringed, place: Spot): Spot {
  const { at } = it;
  // Two steps along the ground, and what stands straight across both. The third way only starts them.
  const out = madeRound(it, [place[0] - at[0], place[1] - at[1], place[2] - at[2]]);
  const start: Spot = Math.abs(out[0]) < 0.6 * Math.hypot(...out) ? [1, 0, 0] : [0, 1, 0];
  const one = across(out, start);
  const other = across(out, one);
  const stands = across(asItIs(it, one), asItIs(it, other));
  const long = Math.hypot(...stands) * Math.sign(dot(stands, asItIs(it, out)));
  return [stands[0] / long, stands[1] / long, stands[2] / long];
}

/** A way in the room where the ball is round, and the same way back. */
function madeRound({ up, flat }: Ringed, way: Spot): Spot {
  const more = (1 / (1 - flat) - 1) * dot(way, up);
  return [way[0] + more * up[0], way[1] + more * up[1], way[2] + more * up[2]];
}
function asItIs({ up, flat }: Ringed, way: Spot): Spot {
  const less = flat * dot(way, up);
  return [way[0] - less * up[0], way[1] - less * up[1], way[2] - less * up[2]];
}

/** What stands straight across two ways. */
function across(a: Spot, b: Spot): Spot {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function dot(a: Spot, b: Spot): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
