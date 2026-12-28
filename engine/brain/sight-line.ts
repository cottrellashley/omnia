import { dot } from '../../contract/directions.ts';
import type { Substance } from '../../contract/outside.ts';
import type { Sight } from './tiles.ts';
import { into, minus, NO_WAY, plus, times, type Vector } from './vectors.ts';

/*
 * The line of sight through the middle of a picture.
 *
 * Whoever only zooms goes along it, and comes to the first thing that it meets. In a picture of the ground from close by all
 * lines of sight run side by side, so this one is the same however near the eye is.
 */

/** That line along the axes of a plate, in metres from the middle of its ball. */
export interface SightLine {
  /** Where it goes through the middle of the picture. */
  readonly at: Vector;
  /** The way along it to the eye. It is 1 long. */
  readonly toEye: Vector;
  /** The way to the right in the picture. It is 1 long. */
  readonly right: Vector;
}

/** What the line meets. */
export interface Met extends Substance {
  /** How far before the middle of the picture it lies, toward the eye, in metres. The largest is what is seen. */
  readonly nearer: number;
  /** The way out of its surface there, along east, north and up. It is 1 long. */
  readonly out: Vector;
}

/** The line in a picture without perspective, in which a metre is so long. */
export function lineIn({ axes, at }: Pick<Sight, 'axes' | 'at'>, metre: number): SightLine {
  const [right, toEye] = [into(axes, [1, 0, 0]), into(axes, [0, 0, 1])];
  return { at: times(1 / metre, into(axes, minus(NO_WAY, at))), toEye, right };
}

/** The place on a line that lies so far before the middle of the picture. */
export function onLine({ at, toEye }: Pick<SightLine, 'at' | 'toEye'>, nearer: number): Vector {
  return plus(at, times(nearer, toEye));
}

/** How far before the middle of the picture a line comes out of a ball. One that passes the ball by never does. */
export function outOfBall(
  { at, toEye }: Pick<SightLine, 'at' | 'toEye'>,
  radius: number,
): number | undefined {
  const [along, square] = [dot(at, toEye), dot(at, at)];
  const rest = along * along + radius * radius - square;
  if (rest < 0) return undefined;
  const root = Math.sqrt(rest);
  // On the side of the eye the plain difference of the two would lose most of its digits.
  return along > 0 ? (radius * radius - square) / (root + along) : root - along;
}
