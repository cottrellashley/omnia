import { dot } from '../../contract/directions.ts';
import { GUTTER } from '../../contract/grids.ts';
import type { Pair } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import { type Direction, directionIn, FACES, type Face, type Tile } from '../../contract/tiles.ts';
import type { randomWholes } from '../random.ts';

export type Random = ReturnType<typeof randomWholes>;

/** A random outline round a place, whose corners lie up to so many degrees away. It hardly ever crosses itself. */
export function randomOutline(random: Random, middle: Pair, furthest: number, corners: number): Outline {
  const ways = Array.from({ length: corners }, () => random(0, 3600) / 10).sort((a, b) => a - b);
  return ways.map((way) => placeFrom(middle, way, (furthest * random(200, 1000)) / 1000));
}

/** A place anywhere on the globe, and as likely in one piece of it as in another of the same size. */
export function randomPlace(random: Random): Pair {
  const height = random(-999_999, 1_000_000) / 1_000_000;
  return [random(-1_800_000, 1_800_000) / 10_000, (Math.asin(height) * 180) / Math.PI];
}

/** The place that lies so many degrees away from another, along a way that is counted from north through east. */
export function placeFrom([longitude, latitude]: Pair, way: number, far: number): Pair {
  const [turn, rise, away] = [way, latitude, far].map((degrees) => (degrees * Math.PI) / 180) as [
    number,
    number,
    number,
  ];
  const height = Math.sin(rise) * Math.cos(away) + Math.cos(rise) * Math.sin(away) * Math.cos(turn);
  const east = Math.atan2(
    Math.sin(turn) * Math.sin(away) * Math.cos(rise),
    Math.cos(away) - Math.sin(rise) * height,
  );
  const round = longitude + (east * 180) / Math.PI;
  return [round - 360 * Math.floor((round + 180) / 360), (Math.asin(height) * 180) / Math.PI];
}

/** A place in a tile: how far from its left and from its bottom, as shares of its width. */
export interface Spot {
  readonly tile: Tile;
  readonly across: number;
  readonly up: number;
}

/** The tile of a level that lies under a direction, and where in it that is. */
export function spotUnder(way: Direction, level: number): Spot {
  const depths = FACES.map(({ middle }) => dot(way, middle));
  const face = depths.indexOf(Math.max(...depths));
  const { middle, right, up } = FACES[face] as Face;
  const count = (axis: Direction) => {
    const tiles = (0.5 + (Math.atan(dot(way, axis) / dot(way, middle)) * 2) / Math.PI) * 2 ** level;
    const whole = Math.min(2 ** level - 1, Math.floor(tiles));
    return [whole, tiles - whole] as const;
  };
  const [[x, across], [y, above]] = [count(right), count(up)];
  return { tile: { face, level, x, y }, across, up: above };
}

/** The middle of a pixel in the grid of a tile that is so many pixels across. Columns and rows run over its gutter too. */
export function middleOfPixel(tile: Tile, pixels: number, column: number, row: number): Direction {
  return directionIn(tile, (column - GUTTER + 0.5) / pixels, 1 - (row - GUTTER + 0.5) / pixels);
}
