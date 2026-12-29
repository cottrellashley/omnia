import { sineAndCosine } from '../../contract/angles.ts';
import { type Axes, into, outOf, UPRIGHT, type Vector } from '../../contract/axes.ts';
import { dot } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';

/** What the contract needs as well stands there, and the brain finds it here with the rest. */
export {
  type Axes,
  eachTurned,
  into,
  outOf,
  turned,
  turnedOnZ,
  UPRIGHT,
  type Vector,
} from '../../contract/axes.ts';

export const NO_WAY: Vector = [0, 0, 0];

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

/** Whether two sets of axes are the same to the last digit. They may have been worked out apart, from two pages. */
export function isSameAxes(one: Axes, other: Axes): boolean {
  return one === other || one.every((way, at) => way.every((part, place) => part === other[at]?.[place]));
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

/** The side of some axes that a direction leads to. */
export function sideOf(axes: Axes, way: Vector): Pair {
  const [x, y, z] = into(axes, way);
  return [asLongitude(Math.atan2(y, x) * DEGREES), Math.atan2(z, Math.hypot(x, y)) * DEGREES];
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
