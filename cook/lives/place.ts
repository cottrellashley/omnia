import { tangent } from '../../contract/angles.ts';
import { cross, dot } from '../../contract/directions.ts';
import { REACH, STEPS_KEPT, STEPS_ROUND } from '../../contract/lives.ts';
import { type Direction, FACES, type Face, type Tile } from '../../contract/tiles.ts';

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

/** A place on a face, in shares of it from its left and from its bottom, and how far something there reaches. */
export interface ReachOnFace {
  readonly face: number;
  readonly across: number;
  readonly up: number;
  readonly reach: number;
}

/** Something that has its place on a face already, and says how large it is. */
interface OnFace extends PlaceOnFace {
  readonly way: Direction;
  /** The level that its place is kept at. */
  readonly level: number;
  readonly size: number;
}

/**
 * Where a stay reaches to, on a ball of this radius. That is on its own face, and on each face beside it that it reaches
 * into. There its place lies outside of the face.
 */
export function reachesOf({ way, face, across, up, level, size }: OnFace, radius: number): ReachOnFace[] {
  const steps = STEPS_KEPT * 2 ** level;
  // A face goes a quarter of the way round. Halfway up at its side the lines across it lie closest, by the root of 2.
  const reach = (REACH * size * Math.sqrt(2)) / ((radius * Math.PI) / 2);
  const isInside = (step: number) => step / steps >= reach && step / steps <= 1 - reach;
  if (isInside(across) && isInside(up)) return [{ face, across: across / steps, up: up / steps, reach }];
  return FACES.flatMap(({ middle, right, up: top }, at): ReachOnFace[] => {
    const toward = dot(way, middle);
    if (toward <= 0) return [];
    const share = (side: Direction) => degreesOf(dot(way, side), toward) / 90 + 0.5;
    const isNear = (share: number) => share >= 0 - reach && share <= 1 + reach;
    const [x, y] = [share(right), share(top)];
    return isNear(x) && isNear(y) ? [{ face: at, across: x, up: y, reach }] : [];
  });
}

/** The tiles of a level that something reaches into, and among them the one that it stands in. */
export function tilesReached({ face, across, up, reach }: ReachOnFace, level: number): Tile[] {
  const tiles = 2 ** level;
  const along = (at: number) => {
    const [first, last] = [at - reach, at + reach].map((edge) => {
      return Math.min(tiles - 1, Math.max(0, Math.floor(edge * tiles)));
    }) as [number, number];
    return Array.from({ length: last - first + 1 }, (_, step) => first + step);
  };
  return along(up).flatMap((y) => along(across).map((x) => ({ face, level, x, y })));
}

/** Whether something reaches into a tile. */
export function reachesInto({ face, across, up, reach }: ReachOnFace, tile: Tile): boolean {
  const tiles = 2 ** tile.level;
  const isNear = (at: number, step: number) => {
    return (at + reach) * tiles >= step && (at - reach) * tiles <= step + 1;
  };
  return face === tile.face && isNear(across, tile.x) && isNear(up, tile.y);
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
