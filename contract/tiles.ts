import { tangent } from './angles.ts';
import { andThen, number, type Reader, record, refuse } from './reading.ts';

/**
 * One square piece of a globe, at one level of fineness.
 *
 * The globe is cut by a cube round it into six faces. At level 0 each face is one tile, a quarter of the way round
 * the globe. Each level cuts a tile in two both ways. Along a face equal steps are equal angles, so the tiles of a
 * level differ little in size.
 */
export interface Tile {
  readonly face: number;
  readonly level: number;
  /** The place of the tile on its face, counted from the left. */
  readonly x: number;
  /** The place of the tile on its face, counted from the bottom. */
  readonly y: number;
}

/** How many pixels a tile is across, at every level. */
export const TILE_PIXELS = 256;

/** A direction from the middle of a globe, along its three axes. Its length is 1. */
export type Direction = readonly [x: number, y: number, z: number];

export interface Face {
  readonly middle: Direction;
  readonly right: Direction;
  readonly up: Direction;
}

/** The six faces, each as it is seen from outside. Four go round the middle of the globe, and then come its poles. */
export const FACES: readonly Face[] = [
  { middle: [1, 0, 0], right: [0, 1, 0], up: [0, 0, 1] },
  { middle: [0, 1, 0], right: [-1, 0, 0], up: [0, 0, 1] },
  { middle: [-1, 0, 0], right: [0, -1, 0], up: [0, 0, 1] },
  { middle: [0, -1, 0], right: [1, 0, 0], up: [0, 0, 1] },
  { middle: [0, 0, 1], right: [0, 1, 0], up: [-1, 0, 0] },
  { middle: [0, 0, -1], right: [0, 1, 0], up: [1, 0, 0] },
];

/** The finest level that a tile can have. It is far below the finest data of any body. */
export const FINEST = 30;

/** The size in metres of a pixel on the finest tiles of a globe. Nothing that is smaller can be shown on one. */
export function finestPixel(radius: number): number {
  return pixelAt(radius, FINEST);
}

/** The size in metres of a pixel on the tiles of a level, on a globe of this radius. */
export function pixelAt(radius: number, level: number): number {
  return (Math.PI * radius) / 2 / TILE_PIXELS / 2 ** level;
}

/** The coarsest level of a globe whose pixels are no larger than this, or the finest that there is. */
export function levelFor(radius: number, pixel: number): number {
  let level = 0;
  while (level < FINEST && pixelAt(radius, level) > pixel) level += 1;
  return level;
}

const whole = (most: number) => {
  return number(`a whole number from 0 to ${most}`, (at) => Number.isInteger(at) && at >= 0 && at <= most);
};

export const tile: Reader<Tile> = andThen(
  record<Tile>({
    face: whole(FACES.length - 1),
    level: whole(FINEST),
    x: whole(2 ** FINEST - 1),
    y: whole(2 ** FINEST - 1),
  }),
  (tile, given) => {
    const across = 2 ** tile.level;
    if (tile.x < across && tile.y < across) return tile;
    return refuse(
      given,
      `At level ${tile.level} a face is ${across} tiles across, so count from 0 to ${across - 1}.`,
    );
  },
);

/** The direction of a point of a tile. Both numbers run from 0 to 1: across from the left, and up from the bottom. */
export function directionIn({ face, level, x, y }: Tile, across: number, up: number): Direction {
  const { middle, right, up: top } = FACES[face] as Face;
  const [u, v] = [alongFace((x + across) / 2 ** level), alongFace((y + up) / 2 ** level)];
  const along = (axis: 0 | 1 | 2) => middle[axis] + u * right[axis] + v * top[axis];
  const onCube = [along(0), along(1), along(2)] as const;
  // Two faces give the same point of their edge, so its length is worked out from the point and not from u and v.
  const length = Math.sqrt(onCube[0] * onCube[0] + onCube[1] * onCube[1] + onCube[2] * onCube[2]);
  return [onCube[0] / length, onCube[1] / length, onCube[2] / length];
}

/** From a share of the angle across a face to a distance on the side of the cube, which runs from -1 to 1. */
function alongFace(share: number): number {
  // The edge of a face is exactly the edge of the cube, so two faces meet with no gap.
  return tangent((share - 0.5) * 90);
}
