import { sineAndCosine } from './angles.ts';
import type { Pair } from './places.ts';
import { type Reader, refuse } from './reading.ts';
import type { Direction } from './tiles.ts';

/*
 * A piece of ground, as a flat sheet laid against the ball.
 *
 * Whoever describes a town thinks in metres, and not in degrees. So what lies on a piece of ground is placed by how far
 * it is to the east and to the north of the middle of that piece. The sheet touches the ball in that middle, and each
 * place on it stands for the place on the ball that lies on the same way from the middle of the ball. So what is
 * straight on the sheet is the shortest way on the ball, and an outline keeps its form.
 *
 * On a ball like the Earth, a place 10 km from the middle comes to lie 8 mm nearer to it than its metres say. North has
 * no meaning on a pole. There it is the way that the longitude of the middle gives it.
 */

/** A place on a piece of ground: so many metres to the east and to the north of its middle. */
export type Offset = readonly [east: number, north: number];

export const offset: Reader<Offset> = (given) => {
  const [east, north, ...more] = Array.isArray(given.value) ? given.value : [];
  if (!Number.isFinite(east) || !Number.isFinite(north) || more.length > 0) {
    return refuse(given, 'Give [east, north] in metres, counted from the middle of the ground.');
  }
  return [east + 0, north + 0];
};

/** East, north and up at a place on a ball, along the axes of the ball. Each is 1 long. */
export interface Compass {
  readonly east: Direction;
  readonly north: Direction;
  readonly up: Direction;
}

export function compassAt([longitude, latitude]: Pair): Compass {
  const [toY, toX] = sineAndCosine(longitude);
  const [high, level] = sineAndCosine(latitude);
  return {
    east: [0 - toY, toX, 0],
    north: [0 - high * toX, 0 - high * toY, level],
    up: [level * toX, level * toY, high],
  };
}

/** The way from the middle of a ball to a place on a piece of ground that touches it. */
export function wayTo(
  { east, north, up }: Compass,
  [eastward, northward]: Offset,
  radius: number,
): Direction {
  const [e, n] = [eastward / radius, northward / radius];
  const along = (axis: 0 | 1 | 2) => up[axis] + e * east[axis] + n * north[axis];
  const way = [along(0), along(1), along(2)] as const;
  const length = Math.sqrt(way[0] * way[0] + way[1] * way[1] + way[2] * way[2]);
  return [way[0] / length, way[1] / length, way[2] / length];
}

/** The other way round: where on a piece of ground the way from the middle of the ball comes through. */
export function offsetOf({ east, north, up }: Compass, way: Direction, radius: number): Offset {
  const along = (axis: Direction) => way[0] * axis[0] + way[1] * axis[1] + way[2] * axis[2];
  const depth = along(up);
  return [(radius * along(east)) / depth, (radius * along(north)) / depth];
}

/** The longitude and the latitude of a way from the middle of a ball. */
export function pairOf([x, y, z]: Direction): Pair {
  const longitude = degreesOf(y, x);
  // The two ends of the longitudes are one and the same.
  return [longitude === 180 ? -180 : longitude, degreesOf(z, Math.sqrt(x * x + y * y))];
}

/**
 * The angle in degrees that a height and a width make, from -180 to 180. It is worked out with sums, products, quotients
 * and square roots alone, as the sines are, so that every machine comes to the same. See `angles.ts`.
 */
export function degreesOf(height: number, width: number): number {
  const [high, wide] = [Math.abs(height), Math.abs(width)];
  if (high === 0 && wide === 0) return 0;
  const eighth = high <= wide ? arcOf(high / wide) : 90 - arcOf(wide / high);
  const quarter = width < 0 ? 180 - eighth : eighth;
  return height < 0 ? 0 - quarter : quarter + 0;
}

/** The angle whose tangent this is, in degrees, for a tangent from 0 to 1. */
function arcOf(tangent: number): number {
  if (tangent === 1) return 45;
  let [half, times] = [tangent, 1];
  // The tangent of half of an angle follows from that of the whole. A short sum is enough for a small angle.
  while (half > 0.05) {
    half /= 1 + Math.sqrt(1 + half * half);
    times *= 2;
  }
  const square = half * half;
  let sum = 0;
  for (let piece = 13; piece > 0; piece -= 2) sum = 1 / piece - square * sum;
  return (times * half * sum * 180) / Math.PI;
}
