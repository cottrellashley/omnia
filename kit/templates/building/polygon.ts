import type { Offset } from '../../../contract/plane.ts';

/* Flat outlines, and what a building needs of them. A ring goes round leftward where its area is more than 0. */

/** The corners of a line that closes, in order. */
export type Ring = readonly Offset[];

/** A piece of a plan: everything inside its outer line, and outside the lines of its yards. */
export interface Plan {
  /** It goes round leftward. */
  readonly outline: Ring;
  /** Each goes round rightward, so what is built always lies on the left of whoever walks along a line. */
  readonly yards: readonly Ring[];
}

/** Twice the area of the triangle that three places make: more than 0 where they go round leftward. */
export function turn([aX, aY]: Offset, [bX, bY]: Offset, [cX, cY]: Offset): number {
  return (bX - aX) * (cY - aY) - (cX - aX) * (bY - aY);
}

export function areaOf(ring: Ring): number {
  const [first, ...others] = ring;
  let sum = 0;
  for (const [at, corner] of others.entries()) {
    sum += turn(first as Offset, corner, others[at + 1] ?? (first as Offset));
  }
  return sum / 2;
}

/**
 * A plan from the lines of a recipe. Its corners are rounded to a step, so that whoever reads them out of a page works
 * with the same ones. A corner that comes twice goes, and so does one in the middle of a straight line.
 */
export function planOf(outline: Ring, yards: readonly Ring[] = [], step = 0.01): Plan | undefined {
  const tidy = (ring: Ring) => withoutIdle(ring.map(([x, y]) => [toStep(x, step), toStep(y, step)] as const));
  const round = tidy(outline);
  if (round.length < 3) return undefined;
  return {
    outline: areaOf(round) > 0 ? round : round.toReversed(),
    yards: yards
      .map(tidy)
      .filter(({ length }) => length > 2)
      .map((yard) => (areaOf(yard) < 0 ? yard : yard.toReversed())),
  };
}

function toStep(length: number, step: number): number {
  return Math.round(length / step) * step + 0;
}

function withoutIdle(ring: Ring): Ring {
  let kept = ring;
  for (;;) {
    const next = kept.filter((corner, at) => {
      const [before, after] = [kept.at(at - 1) as Offset, kept[(at + 1) % kept.length] as Offset];
      return Math.abs(turn(before, corner, after)) > 1e-9;
    });
    if (next.length === kept.length || next.length < 3) return next;
    kept = next;
  }
}

/** Whether a ring that goes round leftward never turns right. */
export function isConvex(ring: Ring): boolean {
  return ring.every((corner, at) => {
    return turn(ring.at(at - 1) as Offset, corner, ring[(at + 1) % ring.length] as Offset) >= 0;
  });
}

/** What lies of a convex piece where a sum of its places is 0 or more: `x * places[0] + y * places[1] + rest`. */
export function cutBy(piece: Ring, x: number, y: number, rest: number): Ring {
  const far = piece.map(([toX, toY]) => x * toX + y * toY + rest);
  if (far.every((height) => height >= -CLOSE)) return piece;
  return piece.flatMap((corner, at): Offset[] => {
    const [here, next] = [far[at] as number, far[(at + 1) % piece.length] as number];
    const other = piece[(at + 1) % piece.length] as Offset;
    const kept = here >= 0 ? [corner] : [];
    if (here >= 0 === next >= 0) return kept;
    const share = here / (here - next);
    return [
      ...kept,
      [corner[0] + share * (other[0] - corner[0]), corner[1] + share * (other[1] - corner[1])],
    ];
  });
}

/** Less than anybody can see. */
const CLOSE = 1e-6;

/** The box with the least area round a ring, however it lies: its middle, its longer way, and how far it reaches. */
export interface Box {
  readonly middle: Offset;
  /** The longer way, 1 long. */
  readonly along: Offset;
  /** Half of its length and half of its width. */
  readonly long: number;
  readonly wide: number;
}

export function boxRound(ring: Ring): Box {
  let best: Box | undefined;
  // One side of the least box lies along an edge of what it goes round.
  for (const [at, corner] of ring.entries()) {
    const before = ring.at(at - 1) as Offset;
    const [x, y] = [corner[0] - before[0], corner[1] - before[1]];
    const length = Math.sqrt(x * x + y * y);
    const box = boxAlong(ring, [x / length, y / length]);
    if (!best || box.long * box.wide < best.long * best.wide * (1 - CLOSE)) best = box;
  }
  return best as Box;
}

/** The box round a ring with its longer side as near as can be to a way. */
export function boxAlong(ring: Ring, [x, y]: Offset): Box {
  const [ahead, aside] = [
    ring.map(([toX, toY]) => toX * x + toY * y),
    ring.map(([toX, toY]) => toY * x - toX * y),
  ];
  const [from, to] = [Math.min(...ahead), Math.max(...ahead)];
  const [right, left] = [Math.min(...aside), Math.max(...aside)];
  const [a, b] = [(from + to) / 2, (right + left) / 2];
  const middle: Offset = [a * x - b * y, a * y + b * x];
  const [long, wide] = [(to - from) / 2, (left - right) / 2];
  return long >= wide
    ? { middle, along: [x, y], long, wide }
    : { middle, along: [0 - y, x], long: wide, wide: long };
}

/** Cuts a plan into convex pieces. A convex plan is one piece, and any other becomes triangles. */
export function piecesOf({ outline, yards }: Plan): Ring[] {
  if (yards.length === 0 && isConvex(outline)) return [outline];
  return trianglesIn(yards.toSorted((a, b) => mostRight(b)[0] - mostRight(a)[0]).reduce(joined, outline));
}

function mostRight(ring: Ring): Offset {
  return ring.reduce((most, corner) => (corner[0] > most[0] ? corner : most));
}

/**
 * Joins a yard to the line round it by a cut that has no width, so that one line goes round what is left. The cut goes
 * from the corner of the yard that lies furthest right to a corner that nothing stands before (Eberly, 2002).
 */
function joined(ring: Ring, yard: Ring): Ring {
  const from = mostRight(yard);
  const start = yard.indexOf(from);
  const seen = ring
    .map((corner, at) => ({ at, far: (corner[0] - from[0]) ** 2 + (corner[1] - from[1]) ** 2 }))
    .toSorted((a, b) => a.far - b.far)
    .find(({ at }) => isFree(from, ring[at] as Offset, ring) && isInCorner(ring, at, from));
  const at = seen?.at ?? 0;
  return [...ring.slice(0, at + 1), ...yard.slice(start), ...yard.slice(0, start + 1), ...ring.slice(at)];
}

/** Whether no edge of a ring stands between two places. */
function isFree(from: Offset, to: Offset, ring: Ring): boolean {
  return ring.every((corner, at) => {
    const before = ring.at(at - 1) as Offset;
    if (isSame(corner, to) || isSame(before, to)) return true;
    return (
      turn(from, to, before) > 0 === turn(from, to, corner) > 0 ||
      turn(before, corner, from) > 0 === turn(before, corner, to) > 0
    );
  });
}

/** Whether the way from a corner of a ring to a place sets out into what the ring goes round. */
function isInCorner(ring: Ring, at: number, place: Offset): boolean {
  const corner = ring[at] as Offset;
  const [before, after] = [ring.at(at - 1) as Offset, ring[(at + 1) % ring.length] as Offset];
  const [isLeftOfFirst, isLeftOfNext] = [turn(before, corner, place) >= 0, turn(corner, after, place) >= 0];
  return turn(before, corner, after) >= 0 ? isLeftOfFirst && isLeftOfNext : isLeftOfFirst || isLeftOfNext;
}

function isSame(a: Offset, b: Offset): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/**
 * Cuts a ring into triangles, by taking off one corner after another that nothing else reaches into. A line that crosses
 * itself may have no such corner. Then the one that turns most sharply goes, so that this always ends.
 */
function trianglesIn(ring: Ring): Ring[] {
  const left = [...ring];
  const triangles: Ring[] = [];
  while (left.length > 3) {
    let [ear, sharpest] = [-1, Number.POSITIVE_INFINITY];
    for (const [at, corner] of left.entries()) {
      const [before, after] = [left.at(at - 1) as Offset, left[(at + 1) % left.length] as Offset];
      const bend = turn(before, corner, after);
      if (bend <= 0) continue;
      // Of all the corners that can go, the one with the least waste goes first. So no long splinters are left over.
      const across = (after[0] - before[0]) ** 2 + (after[1] - before[1]) ** 2;
      if (across >= sharpest || left.some((other) => isWithin(other, before, corner, after))) continue;
      [ear, sharpest] = [at, across];
    }
    if (ear < 0) ear = leastOf(left);
    const triangle = [left.at(ear - 1), left[ear], left[(ear + 1) % left.length]] as unknown as Ring;
    if (areaOf(triangle) > CLOSE) triangles.push(triangle);
    left.splice(ear, 1);
  }
  if (areaOf(left) > CLOSE) triangles.push(left);
  return triangles;
}

/** The corner whose going changes the least. */
function leastOf(ring: Ring): number {
  const sizes = ring.map((corner, at) => {
    return Math.abs(turn(ring.at(at - 1) as Offset, corner, ring[(at + 1) % ring.length] as Offset));
  });
  return sizes.indexOf(Math.min(...sizes));
}

/** Whether a place lies in a triangle or on its edge, and is none of its corners. */
function isWithin(place: Offset, a: Offset, b: Offset, c: Offset): boolean {
  if (isSame(place, a) || isSame(place, b) || isSame(place, c)) return false;
  return turn(a, b, place) >= 0 && turn(b, c, place) >= 0 && turn(c, a, place) >= 0;
}
