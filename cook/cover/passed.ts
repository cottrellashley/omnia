import { tangent } from '../../contract/angles.ts';
import { dot } from '../../contract/directions.ts';
import { type Direction, FACES, type Tile } from '../../contract/tiles.ts';
import { edgesOf, type Ring, unit } from '../globe/ring.ts';
import { wordOf } from '../map/entries.ts';

/*
 * Which tiles some outlines pass through, found by walking along the outlines.
 *
 * The cook finds the same from the other side, by asking of each tile how far the nearest outline lies. So the proof of
 * cover does not repeat a fault that the drawing may have.
 */

/** The tiles of a level that outlines pass through, each in one word, with a place on every piece of an outline there. */
export function tilesPassed(
  rings: readonly Ring[],
  level: number,
): ReadonlyMap<string, readonly Direction[]> {
  const lines = linesOf(level);
  const passed = new Map<string, Direction[]>();
  for (const { from, to } of rings.flatMap(edgesOf)) {
    const crossings = [0, ...crossingsOf(from, to, lines), 1].sort((a, b) => a - b);
    for (const [at, end] of crossings.entries()) {
      const start = crossings[at - 1] ?? end;
      if (start === end) continue;
      // Between two crossings the edge stays in one tile, so any place there tells which.
      const place = between(from, to, (start + end) / 2);
      const word = wordOf(tileAt(place, level, lines));
      const places = passed.get(word) ?? [];
      places.push(unit(place));
      passed.set(word, places);
    }
  }
  return passed;
}

/** Where the sides of the tiles of a level lie on a side of the cube round the globe, from its left to its right. */
function linesOf(level: number): readonly number[] {
  return Array.from({ length: 2 ** level + 1 }, (_, at) => tangent((at / 2 ** level - 0.5) * 90));
}

/** Of the three axes, the one that a face looks along, and one that its columns or its rows are counted along. */
const AXES = [
  [0, 1],
  [0, 2],
  [1, 0],
  [1, 2],
  [2, 0],
  [2, 1],
] as const;

/** How far along the straight line from one place to another it crosses the sides of tiles, from 0 to 1. */
function crossingsOf(from: Direction, to: Direction, lines: readonly number[]): number[] {
  return AXES.flatMap(([front, side]) => {
    return lines.flatMap((line) => {
      // The side of a tile lies in a plane through the middle of the globe. This is the side of it that a place is on.
      const [before, after] = [from[side] - line * from[front], to[side] - line * to[front]];
      return before > 0 === after > 0 ? [] : [before / (before - after)];
    });
  });
}

/** A place on the straight line between two others. Seen from the middle of the globe, it lies on the edge. */
function between(from: Direction, to: Direction, share: number): Direction {
  return [
    from[0] + share * (to[0] - from[0]),
    from[1] + share * (to[1] - from[1]),
    from[2] + share * (to[2] - from[2]),
  ];
}

function tileAt(way: Direction, level: number, lines: readonly number[]): Tile {
  const far = FACES.map(({ middle }) => dot(way, middle));
  const face = far.indexOf(Math.max(...far));
  const { middle, right, up } = FACES[face] as (typeof FACES)[number];
  const along = (axis: Direction) => {
    const at = lines.findLastIndex((line) => line <= dot(way, axis) / dot(way, middle));
    return Math.min(Math.max(at, 0), 2 ** level - 1);
  };
  return { face, level, x: along(right), y: along(up) };
}
