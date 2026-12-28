import type { Pair } from '../../contract/places.ts';
import {
  divide,
  exactly,
  type Fraction,
  multiply,
  ONE,
  type OnCircle,
  onCircle,
  root,
  times,
  toNumber,
} from './precise.ts';
import type { Vector } from './vectors.ts';

/* A longitude and a latitude: a side that something is seen from, or a place on the ground. */

/** A longitude and a latitude, each as a point on a circle. */
export type Side = readonly [longitude: OnCircle, latitude: OnCircle];

export function side([longitude, latitude]: Pair): Side {
  return [onCircle(inTurns(longitude)), onCircle(inTurns(latitude))];
}

export function inDegrees([longitude, latitude]: Side): Pair {
  const [across, high] = [longitude, latitude].map(({ sine, cosine }) => {
    return (Math.atan2(toNumber(sine), toNumber(cosine)) * 180) / Math.PI;
  });
  return [across === 180 ? -180 : (across ?? 0), high ?? 0];
}

export function inTurns(degrees: number): Fraction {
  return times(exactly(degrees), { over: 1n, under: 360n });
}

/**
 * A place on the way from one to another, for so much of that way. North stays at the top of the picture, so the globe
 * turns about its own axis, the shorter way round.
 */
export function onTheWay([longitude, latitude]: Pair, [toLongitude, toLatitude]: Pair, share: number): Side {
  return side([
    longitude + share * shorterWay(toLongitude - longitude),
    latitude + share * (toLatitude - latitude),
  ]);
}

/**
 * The shorter way round to the same direction, in degrees. Where both ways are as long, it is the one of 180 and not
 * -180. Angles come from ordinary numbers here, so what is within a billionth of a degree of that counts as that.
 */
export function shorterWay(degrees: number): number {
  const turn = ((degrees % 360) + 360) % 360;
  return turn > 180 + 1e-9 ? turn - 360 : turn;
}

/** A share of a way that is gone at one speed, as one that starts and stops gently. */
export function gently(share: number): number {
  const at = Math.min(Math.max(share, 0), 1);
  return at * at * (3 - 2 * at);
}

/** The way from the middle to a side: longitude 0 lies toward x, longitude 90 toward y, and latitude 90 toward z. */
export function wayTo([longitude, latitude]: Side): Vector {
  const { sine, cosine } = latitude;
  return [multiply(cosine, longitude.cosine), multiply(cosine, longitude.sine), sine];
}

/**
 * The longitude and the latitude of a direction. At a pole the longitude is that of another direction. A view gives its
 * angles in some 16 digits, so a place that is as near to a pole as this counts as the pole.
 */
export function sideAlong([x, y, z]: Vector, atPole: Vector): Side {
  const level = root(multiply(x, x) + multiply(y, y));
  const [far, wide] = level < HARDLY ? atPole : [x, y];
  const length = root(multiply(far, far) + multiply(wide, wide));
  return [
    { sine: divide(wide, length), cosine: divide(far, length) },
    { sine: z, cosine: level },
  ];
}

const HARDLY = ONE / 10n ** 12n;

/** Whether a place is as good as right at a pole. */
export function isPole([, { cosine }]: Side): boolean {
  return cosine < HARDLY && cosine > -HARDLY;
}
