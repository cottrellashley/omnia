import { sineAndCosine } from './angles.ts';
import { cross, directionOf, dot } from './directions.ts';
import type { Lean, OwnFrame, Place } from './places.ts';

/*
 * Three axes, and how they are tipped over and turned. It is all sums and products, so every machine gets the same.
 */

/** Three numbers along three axes: a place, or the way from one place to another, or a direction whose length is 1. */
export type Vector = readonly [x: number, y: number, z: number];

/** Three directions at right angles. Seen from the end of z, y lies a quarter of a turn against the clock from x. */
export type Axes = readonly [x: Vector, y: Vector, z: Vector];

/** The axes that everything is measured along in the end. */
export const UPRIGHT: Axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/** What lies so far along each of three axes, along the axes that these are given in. */
export function outOf([x, y, z]: Axes, [far, wide, high]: Vector): Vector {
  return [
    x[0] * far + y[0] * wide + z[0] * high,
    x[1] * far + y[1] * wide + z[1] * high,
    x[2] * far + y[2] * wide + z[2] * high,
  ];
}

/** The other way round: how far something lies along each of three axes. */
export function into([x, y, z]: Axes, way: Vector): Vector {
  return [dot(x, way), dot(y, way), dot(z, way)];
}

/** Axes that are turned about their own z, eastward. */
export function turnedOnZ([x, y, z]: Axes, degrees: number): Axes {
  const [sine, cosine] = sineAndCosine(degrees);
  return [
    [x[0] * cosine + y[0] * sine, x[1] * cosine + y[1] * sine, x[2] * cosine + y[2] * sine],
    [y[0] * cosine - x[0] * sine, y[1] * cosine - x[1] * sine, y[2] * cosine - x[2] * sine],
    z,
  ];
}

/** A vector turned about a direction. Seen from the end of that direction, it goes against the clock. */
export function turned(way: Vector, about: Vector, degrees: number): Vector {
  const [sine, cosine] = sineAndCosine(degrees);
  // For a small angle, 1 less its cosine would lose most of its digits, and with them the longitude of a place by a pole.
  const still = dot(way, about) * (cosine > 0 ? (sine * sine) / (1 + cosine) : 1 - cosine);
  const aside = cross(about, way);
  return [
    way[0] * cosine + about[0] * still + aside[0] * sine,
    way[1] * cosine + about[1] * still + aside[1] * sine,
    way[2] * cosine + about[2] * still + aside[2] * sine,
  ];
}

export function eachTurned([x, y, z]: Axes, about: Vector, degrees: number): Axes {
  return [turned(x, about, degrees), turned(y, about, degrees), turned(z, about, degrees)];
}

/** Three axes tipped over together, so that up goes toward a longitude. */
export function leaned(axes: Axes, lean: Lean | undefined): Axes {
  if (!lean) return axes;
  // They turn about the level line at right angles to that longitude, which stays where it is.
  return eachTurned(axes, outOf(axes, directionOf([lean.toward + 90, 0])), lean.by);
}

/** How a thing in space stands, along the axes of the root of the tree. The date never changes it. */
export interface OwnAxes {
  /** Its axes, which keep still against the stars. */
  readonly axes: Axes;
  /** Where it goes round, the axes of its orbit. From its longitude 0 toward x it goes on toward y. */
  readonly circle?: Axes;
}

/**
 * How a thing stands, from how its parent does. The root of the tree has no parent.
 *
 * The lean of an orbit is counted from the axes of the parent or from the orbit of the parent. The lean of a frame is
 * counted from the axes of the parent or from the orbit of the thing itself.
 */
export function axesIn(
  parent: OwnAxes | undefined,
  { place, frame }: { readonly place?: Place; readonly frame: Pick<OwnFrame, 'lean'> },
): OwnAxes {
  const outer = parent ?? { axes: UPRIGHT };
  const own = place && 'orbit' in place && { circle: leanedFrom(outer, place.orbit.lean) };
  return { axes: leanedFrom({ axes: outer.axes, ...own }, frame.lean), ...own };
}

function leanedFrom({ axes, circle = axes }: OwnAxes, lean: Lean | undefined): Axes {
  return leaned(lean?.against === 'orbit' ? circle : axes, lean);
}
