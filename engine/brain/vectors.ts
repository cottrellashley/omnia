import { sineAndCosine } from '../../contract/angles.ts';
import { cross, directionOf, dot } from '../../contract/directions.ts';
import type { Lean, Pair } from '../../contract/places.ts';

/** Three numbers along three axes: a place, or the way from one place to another, or a direction whose length is 1. */
export type Vector = readonly [x: number, y: number, z: number];

/** Three directions at right angles. Seen from the end of z, y lies a quarter of a turn against the clock from x. */
export type Axes = readonly [x: Vector, y: Vector, z: Vector];

export const NO_WAY: Vector = [0, 0, 0];

/** The axes that everything is measured along in the end. */
export const UPRIGHT: Axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

const DEGREES = 180 / Math.PI;

export function plus(a: Vector, b: Vector): Vector {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function minus(a: Vector, b: Vector): Vector {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function times(by: number, [x, y, z]: Vector): Vector {
  return [by * x, by * y, by * z];
}

export function lengthOf([x, y, z]: Vector): number {
  return Math.sqrt(x * x + y * y + z * z);
}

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

export function eachOutOf(axes: Axes, [x, y, z]: Axes): Axes {
  return [outOf(axes, x), outOf(axes, y), outOf(axes, z)];
}

export function eachInto(axes: Axes, [x, y, z]: Axes): Axes {
  return [into(axes, x), into(axes, y), into(axes, z)];
}

/** Without a zero that is less than nothing. A plan holds none, because it would come back from its text as a plain one. */
export function plain([x, y, z]: Vector): Vector {
  return [x + 0, y + 0, z + 0];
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

/** Whether two sets of axes are the same to the last digit. They may have been worked out apart, from two pages. */
export function isSameAxes(one: Axes, other: Axes): boolean {
  return one === other || one.every((way, at) => way.every((part, place) => part === other[at]?.[place]));
}

/** Three axes tipped over together, so that up goes toward a longitude. */
export function leaned(axes: Axes, lean: Lean | undefined): Axes {
  if (!lean) return axes;
  // They turn about the level line at right angles to that longitude, which stays where it is.
  return eachTurned(axes, outOf(axes, directionOf([lean.toward + 90, 0])), lean.by);
}

/** Right, up and the way to the eye, for an eye on one side of some axes. Up is the way that the latitude grows. */
export function lookingFrom([longitude, latitude]: Pair): Axes {
  const [toY, toX] = sineAndCosine(longitude);
  const [high, level] = sineAndCosine(latitude);
  return [
    [-toY, toX, 0],
    [-high * toX, -high * toY, level],
    [level * toX, level * toY, high],
  ];
}

/** The eye for which the picture is turned to the left by so many degrees, against what this eye sees. */
export function turnedLeft([right, up, toEye]: Axes, degrees: number): Axes {
  if (degrees === 0) return [right, up, toEye];
  const [sine, cosine] = sineAndCosine(degrees);
  return [minus(times(cosine, right), times(sine, up)), plus(times(sine, right), times(cosine, up)), toEye];
}

/**
 * Which way in a picture some direction goes: so many degrees to the right of the top, from -180 up to 180. One that
 * points right at the eye, or away from it, goes no way in it.
 */
export function rightOfTop([right, up]: Axes, way: Vector): number | undefined {
  const [across, high] = [dot(way, right), dot(way, up)];
  return Math.hypot(across, high) < END_ON ? undefined : Math.atan2(across, high) * DEGREES;
}

/** Shorter than this in the picture, the way that a direction goes is lost in what is rounded off. */
const END_ON = 1e-12;

/**
 * The side of some axes from which an eye looks, given along them. Right over a pole every longitude is the same place,
 * and the top of the picture gives it.
 */
export function sideFrom([, up, toEye]: Axes): Pair {
  const level = Math.hypot(toEye[0], toEye[1]);
  const latitude = latitudeIn(UPRIGHT, toEye);
  if (level > POLE) return [asLongitude(Math.atan2(toEye[1], toEye[0]) * DEGREES), latitude];
  const away = toEye[2] > 0 ? -1 : 1;
  return [asLongitude(Math.atan2(away * up[1], away * up[0]) * DEGREES), latitude];
}

/** The latitude of a direction, along some axes. */
export function latitudeIn(axes: Axes, way: Vector): number {
  const [x, y, z] = into(axes, way);
  return Math.atan2(z, Math.hypot(x, y)) * DEGREES;
}

/**
 * So near to a pole, the longitude is lost in what is rounded off, so the place counts as the pole. On a globe as large as
 * 100,000 km across that is a twentieth of a millimetre.
 */
const POLE = 1e-12;

/** Whether a side is as good as that of a pole. */
export function isPole([, latitude]: Pair): boolean {
  return 90 - Math.abs(latitude) < POLE * DEGREES;
}

/**
 * The shorter way round to the same direction, in degrees. Where both ways are as long, or as good as, it is the one of
 * 180. So what is rounded off never sends a picture round the other way.
 *
 * For the way to a direction in a picture, `seen` is how long that is there. The shorter it is, the more of the angle is
 * rounded off.
 */
export function shorterWay(degrees: number, seen = 1): number {
  const way = asLongitude(degrees);
  const asLong = Math.min(AT_MOST_AS_LONG, Math.max(AS_LONG, ROUNDED / seen));
  return way < asLong - 180 ? way + 360 : way;
}

/** Ways round that differ by no more than twice this count as equally long, in degrees. */
const AS_LONG = 1e-9;

/** The same where a direction points almost right at the eye, so that hardly any digits of its angle are left. */
const AT_MOST_AS_LONG = 0.1;

/** More than is rounded off of the angle to a direction that is seen in its full length, in degrees. */
const ROUNDED = 1e-13;

/** How long a direction is in the picture of an eye: 1 where it lies right across, and 0 where it points at the eye. */
export function lengthSeen([right, up]: Axes, way: Vector): number {
  return Math.hypot(dot(way, right), dot(way, up));
}

/** An angle as a longitude, from -180 up to 180. One that is a longitude already comes back as it is. */
export function asLongitude(degrees: number): number {
  if (degrees >= -180 && degrees < 180) return degrees + 0;
  const rest = degrees % 360;
  if (rest >= 180) return rest - 360;
  return rest < -180 ? rest + 360 : rest + 0;
}
