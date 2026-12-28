import { tangent } from '../../contract/angles.ts';
import { cross, dot } from '../../contract/directions.ts';
import { STEPS_KEPT, STEPS_ROUND } from '../../contract/lives.ts';
import { type Direction, FACES, type Face } from '../../contract/tiles.ts';

/* Where something stands on the side of the cube round a globe, and how it is turned there. Every machine gets the same. */

/** A place on a face, in whole steps from its left and from its bottom. */
export interface PlaceOnFace {
  readonly face: number;
  readonly across: number;
  readonly up: number;
}

/** The place that lies in a direction, rounded to the steps that are kept under the tiles of a level. */
export function placeOnFace(way: Direction, level: number): PlaceOnFace {
  const face = faceUnder(way);
  const { middle, right, up } = FACES[face] as Face;
  const toward = dot(way, middle);
  const steps = STEPS_KEPT * 2 ** level;
  const stepAlong = (side: Direction) => {
    const share = degreesOf(dot(way, side), toward) / 90 + 0.5;
    return Math.min(steps - 1, Math.max(0, Math.round(share * steps)));
  };
  return { face, across: stepAlong(right), up: stepAlong(up) };
}

/** The face that lies in a direction. Where two of them meet, the first has it. */
function faceUnder(way: Direction): number {
  const toward = FACES.map(({ middle }) => dot(way, middle));
  return toward.indexOf(Math.max(...toward));
}

/**
 * How far something that faces along the ground is turned from the way up on its face, to the right as it is seen from
 * above, in the steps of a page.
 */
export function turnOnFace(face: number, way: Direction, facing: Direction): number {
  // Whatever is seen of both from above lies along the ground. To the right of the way up is where this crosses the sky.
  const { up } = FACES[face] as Face;
  const right = cross(up, way);
  const ahead = cross(way, right);
  const degrees = degreesOf(dot(facing, right), dot(facing, ahead));
  const steps = Math.round((degrees / 360) * STEPS_ROUND);
  return ((steps % STEPS_ROUND) + STEPS_ROUND) % STEPS_ROUND;
}

/** The angle in degrees that a height and a width make, from -180 to 180. */
export function degreesOf(height: number, width: number): number {
  const [high, wide] = [Math.abs(height), Math.abs(width)];
  if (high === 0 && wide === 0) return 0;
  const eighth = high <= wide ? arcOf(high / wide) : 90 - arcOf(wide / high);
  const quarter = width < 0 ? 180 - eighth : eighth;
  return height < 0 ? 0 - quarter : quarter;
}

/** How often the angle is mended. The first guess is a third of a degree off at most, and each time squares the rest. */
const TIMES = 4;

/** The angle whose tangent this is, in degrees, for a tangent from 0 to 1. */
function arcOf(wanted: number): number {
  let angle = (180 / Math.PI) * (wanted / (1 + 0.28125 * wanted * wanted));
  for (let time = 0; time < TIMES; time += 1) {
    const found = tangent(angle);
    angle -= ((found - wanted) / (1 + found * found)) * (180 / Math.PI);
  }
  return angle;
}
