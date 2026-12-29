import { sineAndCosine } from '../../contract/angles.ts';
import { cross, dot } from '../../contract/directions.ts';
import { levelOfStay, REACH, STEPS_KEPT, STEPS_ROUND } from '../../contract/lives.ts';
import { degreesOf } from '../../contract/plane.ts';
import { type Direction, directionIn, FACES, type Face, type Tile } from '../../contract/tiles.ts';
import limits from '../../limits/limits.json' with { type: 'json' };

const { pictures } = limits;

/* Where something stands on the side of the cube round a globe, and how it is turned there. Every machine gets the same. */

/**
 * Something that reaches further than so many times its size is kept as if it were larger. A page is asked for by the one of
 * its stays that reaches furthest, so a few long and thin ones would call for a page that nobody needs otherwise.
 */
const SLIM = 8;

/**
 * The ground rises out of the picture from above below this width, and nothing that stands on it is drawn over it. So
 * whatever is at least so many metres large comes out in every picture that draws any of it.
 */
const OUT_IN_ALL =
  (pictures.standing.fromPixels / pictures.size.highPixels) * pictures.groundRises.fromMetres;

/** The coarsest level that a picture asks for. What would be kept at a coarser one is kept here. */
export function coarsestAsked(radius: number): number {
  return levelOfStay(radius, OUT_IN_ALL);
}

/** The level that something is kept at. */
export function levelKept(radius: number, size: number, reach: number): number {
  return Math.max(coarsestAsked(radius), levelOfStay(radius, Math.max(size, reach / SLIM)));
}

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

/** Something that has its place on a face already, and says how far it reaches. */
interface OnFace extends PlaceOnFace {
  readonly way: Direction;
  /** The level that its place is kept at. */
  readonly level: number;
  /** So many metres. */
  readonly reach: number;
}

/**
 * Over which ground a stay can be seen, on a ball of this radius. That is on its own face, and on each face beside it that
 * it reaches into. There its place lies outside of the face.
 */
export function reachesOf(
  { way, face, across, up, level, reach: metres }: OnFace,
  radius: number,
): ReachOnFace[] {
  const steps = STEPS_KEPT * 2 ** level;
  // A face goes a quarter of the way round. Halfway up at its side the lines across it lie closest, by the root of 2.
  const reach = (REACH * metres * Math.sqrt(2)) / ((radius * Math.PI) / 2);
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

/** A place and the way that something faces there, once a page has rounded both. Each of the three is 1 long. */
export interface Stand {
  readonly way: Direction;
  readonly facing: Direction;
  /** To the right of the way that it faces, as it is seen from above. */
  readonly right: Direction;
}

/**
 * Where something will stand by the word of a page that keeps it at a level, and how it will be turned. Whoever tells the
 * corners of a shape from here loses nothing by that rounding. For what is a few kilometres wide it is a matter of metres.
 */
export function standKept(way: Direction, facing: Direction, level: number): Stand {
  const { face, across, up } = placeOnFace(way, level);
  const steps = STEPS_KEPT * 2 ** level;
  const kept = directionIn({ face, level: 0, x: 0, y: 0 }, across / steps, up / steps);
  const right = unit(cross((FACES[face] as Face).up, kept));
  const ahead = cross(kept, right);
  const [sine, cosine] = sineAndCosine((turnOnFace(face, kept, facing) / STEPS_ROUND) * 360);
  const turned = (axis: 0 | 1 | 2) => cosine * ahead[axis] + sine * right[axis];
  const aside = (axis: 0 | 1 | 2) => cosine * right[axis] - sine * ahead[axis];
  return {
    way: kept,
    facing: [turned(0), turned(1), turned(2)],
    right: [aside(0), aside(1), aside(2)],
  };
}

function unit([x, y, z]: Direction): Direction {
  const length = Math.sqrt(x * x + y * y + z * z);
  return [x / length, y / length, z / length];
}
