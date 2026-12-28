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
type Lines = readonly number[];

const linesOfLevels = new Map<number, Lines>();

function linesOf(level: number): Lines {
  const known = linesOfLevels.get(level);
  if (known) return known;
  const lines = Array.from({ length: 2 ** level + 1 }, (_, at) => tangent((at / 2 ** level - 0.5) * 90));
  linesOfLevels.set(level, lines);
  return lines;
}

/** How many lines, from the left, come before the first one that lies further to the right than a place. */
function linesUpTo(lines: Lines, place: number): number {
  let [upTo, beyond] = [0, lines.length];
  while (upTo < beyond) {
    const middle = (upTo + beyond) >> 1;
    if ((lines[middle] as number) <= place) upTo = middle + 1;
    else beyond = middle;
  }
  return upTo;
}

type Axis = 0 | 1 | 2;

/**
 * How far along the straight line from one place to another it crosses the sides of tiles, from 0 to 1.
 *
 * It is cut first where it goes from one face over to the next. On each face it goes only one way across the lines, so
 * they are those between its two ends there. The lines of a face mean nothing on any other: their planes all meet in the
 * middle of the face beside it.
 */
function crossingsOf(from: Direction, to: Direction, lines: Lines): number[] {
  const seams = [0, ...seamsOn(from, to), 1].sort((a, b) => a - b);
  return seams.flatMap((end, at) => {
    const start = seams[at - 1] ?? end;
    if (start === end) return [];
    const [first, middle, last] = [start, (start + end) / 2, end].map((share) =>
      between(from, to, share),
    ) as [Direction, Direction, Direction];
    const front = longestOf(middle);
    const crossed = ASIDE[front].flatMap((side) => {
      const ends = [first, last].map((place) => place[side] / place[front]).sort((a, b) => a - b);
      const [left, right] = ends.map((end) => linesUpTo(lines, end)) as [number, number];
      return lines.slice(left, right).flatMap((line) => {
        // The side of a tile lies in a plane through the middle of the globe.
        const share = shareUpTo(from[side] - line * from[front], to[side] - line * to[front]);
        return share === undefined ? [] : [share];
      });
    });
    return [end, ...crossed];
  });
}

/** For each axis of the globe, the two others. The columns and the rows of a face are counted along those. */
const ASIDE = [
  [1, 2],
  [0, 2],
  [0, 1],
] as const satisfies readonly (readonly [Axis, Axis])[];

/** The axis that a place lies furthest along. It is the one that its face looks along. */
function longestOf(place: Direction): Axis {
  const [x, y, z] = place.map(Math.abs) as [number, number, number];
  if (x >= y && x >= z) return 0;
  return y >= z ? 1 : 2;
}

/** How far along the straight line from one place to another two of its three axes are as long as each other. */
function seamsOn(from: Direction, to: Direction): number[] {
  return ASIDE.flatMap(([one, other]) => {
    return [1, -1].flatMap((sign) => {
      return shareUpTo(from[one] - sign * from[other], to[one] - sign * to[other]) ?? [];
    });
  });
}

/** How far it is to 0 on the way from one number to another, from 0 to 1. The way may not come by there. */
function shareUpTo(before: number, after: number): number | undefined {
  return before > 0 === after > 0 ? undefined : before / (before - after);
}

/** A place on the straight line between two others. Seen from the middle of the globe, it lies on the edge. */
function between(from: Direction, to: Direction, share: number): Direction {
  return [
    from[0] + share * (to[0] - from[0]),
    from[1] + share * (to[1] - from[1]),
    from[2] + share * (to[2] - from[2]),
  ];
}

function tileAt(way: Direction, level: number, lines: Lines): Tile {
  const far = FACES.map(({ middle }) => dot(way, middle));
  const face = far.indexOf(Math.max(...far));
  const { middle, right, up } = FACES[face] as (typeof FACES)[number];
  const along = (axis: Direction) => {
    const at = linesUpTo(lines, dot(way, axis) / dot(way, middle)) - 1;
    return Math.min(Math.max(at, 0), 2 ** level - 1);
  };
  return { face, level, x: along(right), y: along(up) };
}
