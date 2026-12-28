import type { Pair } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import type { Direction } from '../../contract/tiles.ts';

/*
 * How far a place on a globe lies from an outline, and on which side of it. Both are found in the plainest way: by
 * walking along the outline, and by walking to many other places and counting how often that goes over it.
 *
 * `outlines.ts` tells the side as well, by areas. This does it otherwise, because the cook goes by areas too.
 */

/** The corners of an outline as directions from the middle of the globe. */
export function cornersOf(outline: Outline): Direction[] {
  return outline.map(toDirection);
}

export function toDirection([longitude, latitude]: Pair): Direction {
  const [east, north] = [(longitude * Math.PI) / 180, (latitude * Math.PI) / 180];
  return [Math.cos(north) * Math.cos(east), Math.cos(north) * Math.sin(east), Math.sin(north)];
}

/** Each corner a share of the way to its place in another outline, along the shortest way and at one speed. */
export function onTheirWay(from: readonly Direction[], to: readonly Direction[], share: number): Direction[] {
  return from.map((corner, at) => between(corner, to[at] as Direction, share));
}

/**
 * Whether a place is inside. The way from it to another place goes over the line once, or as often one way as the
 * other, or neither. So the count of the times over, leftward less rightward, tells the pieces of the globe apart. The
 * outside is the largest piece.
 */
export function isInside(corners: readonly Direction[], place: Direction): boolean {
  const counts = new Map<number, number>();
  for (const other of ALL_ROUND) {
    const times = timesOver(corners, place, other);
    counts.set(times, (counts.get(times) ?? 0) + 1);
  }
  const [[outside] = [0]] = [...counts].sort(([, one], [, other]) => other - one);
  return outside !== 0;
}

/** Places spread evenly over a globe, along a spiral from pole to pole. */
const ALL_ROUND: readonly Direction[] = Array.from({ length: 401 }, (_, at) => {
  const height = 1 - (2 * at + 1) / 401;
  const round = Math.sqrt(1 - height * height);
  const turn = at * Math.PI * (3 - Math.sqrt(5));
  return [round * Math.cos(turn), round * Math.sin(turn), height];
});

function timesOver(corners: readonly Direction[], from: Direction, to: Direction): number {
  const way = cross(from, to);
  let times = 0;
  for (const [at, end] of corners.entries()) {
    const start = corners.at(at - 1) as Direction;
    const edge = cross(start, end);
    const [ahead, behind] = [dot(way, end) >= 0, dot(way, start) >= 0];
    const [left, right] = [dot(edge, from) >= 0, dot(edge, to) >= 0];
    if (ahead === behind || left === right) continue;
    // Both great circles meet twice, on opposite sides of the globe. The two ways may each go through another of them.
    const meeting = cross(way, edge);
    const isOnBoth = dot(meeting, sum(from, to)) > 0 === dot(meeting, sum(start, end)) > 0;
    if (isOnBoth) times += left ? 1 : -1;
  }
  return times;
}

/** The angle from a place to the nearest point of an outline, in radians. */
export function angleTo(corners: readonly Direction[], place: Direction): number {
  return Math.min(...corners.map((end, at) => angleToEdge(corners.at(at - 1) as Direction, end, place)));
}

/** Walks along an edge, and then again more finely about the nearest point so far, until nothing changes any more. */
function angleToEdge(start: Direction, end: Direction, place: Direction): number {
  let [nearest, least] = [0, Number.POSITIVE_INFINITY];
  for (let [first, last, round] = [0, 1, 0]; round < 6; round += 1) {
    const step = (last - first) / 40;
    for (let at = 0; at <= 40; at += 1) {
      const angle = angleBetween(place, between(start, end, first + at * step));
      if (angle < least) [nearest, least] = [first + at * step, angle];
    }
    [first, last] = [Math.max(0, nearest - step), Math.min(1, nearest + step)];
  }
  return least;
}

export function angleBetween(a: Direction, b: Direction): number {
  return 2 * Math.asin(Math.min(1, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2));
}

/** The place a share of the way from one to another. */
function between(from: Direction, to: Direction, share: number): Direction {
  const angle = angleBetween(from, to);
  if (angle === 0) return from;
  const [ofFrom, ofTo] = [Math.sin((1 - share) * angle), Math.sin(share * angle)].map(
    (sine) => sine / Math.sin(angle),
  );
  return sum(scaled(from, ofFrom as number), scaled(to, ofTo as number));
}

function sum(a: Direction, b: Direction): Direction {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scaled([x, y, z]: Direction, by: number): Direction {
  return [x * by, y * by, z * by];
}

function dot(a: Direction, b: Direction): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Direction, b: Direction): Direction {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
