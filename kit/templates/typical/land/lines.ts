import type { Offset } from '../../../../contract/plane.ts';

/*
 * Closed lines on a flat sheet, for land that is shared out. Each goes leftward round what it encloses. Its sides bulge
 * nowhere inward, so a straight cut leaves two pieces of the same sort.
 */

export type Line = readonly Offset[];

/** The two ends of what a line takes in each way, from the left to the right and from the bottom to the top. */
export type Box = readonly [left: number, low: number, right: number, high: number];

/** What lies to the left of a straight cut through a place, in the way that it goes. It may be nothing. */
export function leftOf(line: Line, [x, y]: Offset, [ahead, up]: Offset): Line {
  const side = ([px, py]: Offset) => ahead * (py - y) - up * (px - x);
  const left: Offset[] = [];
  for (let at = 0; at < line.length; at += 1) {
    const [here, next] = [line[at] as Offset, line[(at + 1) % line.length] as Offset];
    const [far, further] = [side(here), side(next)];
    if (far >= 0) left.push(here);
    if ((far > 0 && further < 0) || (far < 0 && further > 0))
      left.push(between(here, next, far / (far - further)));
  }
  return left.length < 3 ? [] : left;
}

export function between([x, y]: Offset, [u, v]: Offset, share: number): Offset {
  return [x + share * (u - x), y + share * (v - y)];
}

/** The ground that a line encloses, in square metres where its corners are in metres. */
export function groundIn(line: Line): number {
  let twice = 0;
  for (let at = 0; at < line.length; at += 1) {
    const [[x, y], [u, v]] = [line[at] as Offset, line[(at + 1) % line.length] as Offset];
    twice += x * v - u * y;
  }
  return twice / 2;
}

export function boxOf(line: Line): Box {
  let [left, low, right, high] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of line) {
    [left, right] = [Math.min(left, x), Math.max(right, x)];
    [low, high] = [Math.min(low, y), Math.max(high, y)];
  }
  return [left, low, right, high];
}

export function meet(one: Box, other: Box): boolean {
  return one[0] <= other[2] && other[0] <= one[2] && one[1] <= other[3] && other[1] <= one[3];
}

/** How far a line reaches along a way, from the least to the most. */
export function reachAlong(line: Line, [ahead, up]: Offset): readonly [from: number, to: number] {
  let [from, to] = [Infinity, -Infinity];
  for (const [x, y] of line) {
    const along = x * ahead + y * up;
    [from, to] = [Math.min(from, along), Math.max(to, along)];
  }
  return [from, to];
}

/** The way of its longest side, with the length 1. */
export function longestWay(line: Line): Offset {
  let [most, way] = [0, [1, 0] as Offset];
  for (let at = 0; at < line.length; at += 1) {
    const [[x, y], [u, v]] = [line[at] as Offset, line[(at + 1) % line.length] as Offset];
    const long = Math.sqrt((u - x) * (u - x) + (v - y) * (v - y));
    if (long > most) [most, way] = [long, [(u - x) / long, (v - y) / long]];
  }
  return way;
}

/** What of any closed line lies in a box. Where the line leaves it and comes back, it runs along the edge in between. */
export function inBox(line: Line, box: Box): Line {
  const [left, low, right, high] = box;
  // Most of what is asked for lies in it with all of its corners.
  if (line.every(([x, y]) => x >= left && x <= right && y >= low && y <= high)) return line;
  let rest = line;
  for (const [place, way] of [
    [
      [left, low],
      [1, 0],
    ],
    [
      [right, low],
      [0, 1],
    ],
    [
      [right, high],
      [-1, 0],
    ],
    [
      [left, high],
      [0, -1],
    ],
  ] as const) {
    if (rest.length === 0) return rest;
    rest = leftOf(rest, place, way);
  }
  return rest;
}

/** The middle of the corners. */
export function middleOf(line: Line): Offset {
  let [x, y] = [0, 0];
  for (const corner of line) [x, y] = [x + corner[0], y + corner[1]];
  return [x / line.length, y / line.length];
}
