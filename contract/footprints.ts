import type { Offset } from './plane.ts';

/*
 * What a line of corners on a piece of ground says of itself: how much it holds, whether it crosses itself, and what of
 * it lies within another.
 *
 * Maps of real places are drawn by hand and by machine, and rounded after that. So a wall may lie a little over the next
 * one, and a yard may touch the outer wall. All that is asked here leaves room for that.
 */

/** The corners of a line that closes, in order. */
export type Corners = readonly Offset[];

/** The area inside a line of corners, in square metres: more than 0 where it goes round leftward. */
export function areaOf(outline: Corners): number {
  let sum = 0;
  let before = outline.at(-1) as Offset;
  for (const corner of outline) {
    sum += before[0] * corner[1] - corner[0] * before[1];
    before = corner;
  }
  return sum / 2;
}

/** The point on which a sheet of the form of a line of corners would balance. */
export function middleOfArea(outline: Corners): Offset {
  const [first] = outline as [Offset];
  let [x, y, all] = [0, 0, 0];
  for (let at = 1; at + 1 < outline.length; at += 1) {
    const [b, c] = [outline[at] as Offset, outline[at + 1] as Offset];
    const area = (b[0] - first[0]) * (c[1] - first[1]) - (c[0] - first[0]) * (b[1] - first[1]);
    x += area * (b[0] - first[0] + (c[0] - first[0]));
    y += area * (b[1] - first[1] + (c[1] - first[1]));
    all += area;
  }
  return all === 0 ? first : [first[0] + x / all / 3, first[1] + y / all / 3];
}

/** Whether a place lies inside a line of corners. */
export function isInside(outline: Corners, [east, north]: Offset): boolean {
  let isIn = false;
  let [x, y] = outline.at(-1) as Offset;
  for (const [nextX, nextY] of outline) {
    if (y > north !== nextY > north && east < x + ((north - y) / (nextY - y)) * (nextX - x)) isIn = !isIn;
    [x, y] = [nextX, nextY];
  }
  return isIn;
}

/** How far a line goes to the east and to the north, whichever is more, in metres. */
export function lengthOf(line: Corners): number {
  let [west, east, south, north] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const corner of line) {
    west = Math.min(west, corner[0]);
    east = Math.max(east, corner[0]);
    south = Math.min(south, corner[1]);
    north = Math.max(north, corner[1]);
  }
  return Math.max(east - west, north - south);
}

/** Whether nothing lies inside a line, as where its corners lie in one row. What is rounded off does not count. */
export function holdsNothing(outline: Corners): boolean {
  const long = lengthOf(outline);
  return Math.abs(areaOf(outline)) <= 1e-9 * long * long;
}

/**
 * Where an outline crosses itself so far that no rounding can be the reason, or nothing. Where two walls cross, one of
 * their four corners lies the least far on the wrong side of the other wall. Only if that is more than half a metre does
 * it count.
 */
export function crossingIn(outline: Corners): Offset | undefined {
  const count = outline.length;
  // This runs for every building of a city, so it goes by plain counts, and asks the cheapest question first.
  for (let one = 0; one < count - 2; one += 1) {
    const [a, b] = [outline[one] as Offset, outline[one + 1] as Offset];
    const [west, east] = a[0] < b[0] ? [a[0], b[0]] : [b[0], a[0]];
    const [south, north] = a[1] < b[1] ? [a[1], b[1]] : [b[1], a[1]];
    // The last wall and the first have a corner in common, as any two in a row do.
    const last = one === 0 ? count - 1 : count;
    let c = outline[one + 2] as Offset;
    for (let other = one + 2; other < last; other += 1) {
      const from = c;
      c = outline[other + 1 === count ? 0 : other + 1] as Offset;
      if (from[0] > east ? c[0] > east : from[0] < west && c[0] < west) continue;
      if (from[1] > north ? c[1] > north : from[1] < south && c[1] < south) continue;
      const crossing = crossingOf(a, b, from, c);
      if (crossing) return crossing;
    }
  }
  return undefined;
}

/** Where two walls cross, if each corner lies well on its own side of the other wall. */
function crossingOf(a: Offset, b: Offset, c: Offset, d: Offset): Offset | undefined {
  const [ofC, ofD] = [farLeft(a, b, c), farLeft(a, b, d)];
  if (ofC * ofD >= 0) return undefined;
  const [ofA, ofB] = [farLeft(c, d, a), farLeft(c, d, b)];
  if (ofA * ofB >= 0) return undefined;
  if (Math.min(Math.abs(ofA), Math.abs(ofB), Math.abs(ofC), Math.abs(ofD)) <= TOO_FAR) return undefined;
  const share = ofA / (ofA - ofB);
  return [a[0] + share * (b[0] - a[0]), a[1] + share * (b[1] - a[1])];
}

/** How far a place lies to the left of the way from one corner to another, in metres. */
function farLeft(from: Offset, to: Offset, place: Offset): number {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  return (x * (place[1] - from[1]) - (place[0] - from[0]) * y) / Math.sqrt(x * x + y * y);
}

/** A corner that lies so many metres on the wrong side of a wall was not put there by rounding. */
const TOO_FAR = 0.5;

/** So many lines are laid over a yard, from side to side, to see how much of it lies within its building. */
const LINES = 16;

/** The share of what lies inside one line that lies inside another too, from 0 to 1. It is counted along level lines. */
export function shareWithin(inner: Corners, outer: Corners): number {
  const levels = inner.map(([, north]) => north);
  const [south, north] = [Math.min(...levels), Math.max(...levels)];
  let [all, within] = [0, 0];
  for (let line = 0; line < LINES; line += 1) {
    const level = south + ((line + 0.5) / LINES) * (north - south);
    const [own, others] = [crossingsAt(inner, level), crossingsAt(outer, level)];
    for (let at = 0; at + 1 < own.length; at += 2) {
      const [from, to] = [own[at] as number, own[at + 1] as number];
      all += to - from;
      for (let next = 0; next + 1 < others.length; next += 2) {
        within += Math.max(
          0,
          Math.min(to, others[next + 1] as number) - Math.max(from, others[next] as number),
        );
      }
    }
  }
  return all > 0 ? within / all : 1;
}

/** Where a level line crosses an outline, from west to east. It is inside from the first to the second, and so on. */
function crossingsAt(outline: Corners, level: number): number[] {
  const found: number[] = [];
  let [x, y] = outline.at(-1) as Offset;
  for (const [nextX, nextY] of outline) {
    if (y > level !== nextY > level) found.push(x + ((level - y) / (nextY - y)) * (nextX - x));
    [x, y] = [nextX, nextY];
  }
  return found.sort((a, b) => a - b);
}
