import { sineAndCosine } from './angles.ts';
import type { Pair } from './places.ts';
import type { Direction } from './tiles.ts';

/* Directions from the middle of a globe, worked with sums and products only, so that every machine gets the same. */

/** The way to a longitude and a latitude. */
export function directionOf([longitude, latitude]: Pair): Direction {
  const [toY, toX] = sineAndCosine(longitude);
  const [up, level] = sineAndCosine(latitude);
  return [level * toX, level * toY, up];
}

export function dot(a: Direction, b: Direction): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross(a: Direction, b: Direction): Direction {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function opposite([x, y, z]: Direction): Direction {
  return [0 - x, 0 - y, 0 - z];
}
