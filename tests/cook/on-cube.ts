import { type Direction, FACES, type Tile } from '../../contract/tiles.ts';

/* Places on the cube round a ball, worked out with the angles that the machine itself has. The cook has angles of its own. */

/** A place on a face, in shares of it from its left and from its bottom. */
export interface OnFace {
  readonly face: number;
  readonly across: number;
  readonly up: number;
}

/** The place under a direction as shares of its face. Where two faces meet, the first of them has it. */
export function shareOf(way: Direction): OnFace {
  const along = (side: Direction) => way[0] * side[0] + way[1] * side[1] + way[2] * side[2];
  const toward = FACES.map(({ middle }) => along(middle));
  const face = toward.indexOf(Math.max(...toward));
  const { middle, right, up } = FACES[face] as (typeof FACES)[number];
  const share = (side: Direction) => Math.atan2(along(side), along(middle)) / (Math.PI / 2) + 0.5;
  return { face, across: share(right), up: share(up) };
}

/** The direction to such a place. */
export function directionAt(face: number, across: number, up: number): Direction {
  const { middle, right, up: top } = FACES[face] as (typeof FACES)[number];
  const [u, v] = [Math.tan((across - 0.5) * (Math.PI / 2)), Math.tan((up - 0.5) * (Math.PI / 2))];
  const [x, y, z] = [0, 1, 2].map((axis) => {
    return (middle[axis] as number) + u * (right[axis] as number) + v * (top[axis] as number);
  }) as [number, number, number];
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

/** The tile of a level that a place lies in. */
export function tileAt({ face, across, up }: OnFace, level: number): Tile {
  // What lies on the last line of a face lies in its last tile.
  const along = (share: number) => Math.min(2 ** level - 1, Math.floor(share * 2 ** level));
  return { face, level, x: along(across), y: along(up) };
}

export function withLength([x, y, z]: Direction): Direction {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

/** The direction at right angles to two others. */
export function crossed(a: Direction, b: Direction): Direction {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
