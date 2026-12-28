/*
 * Pieces of a flat sheet, cut along straight lines. The search for hidden sides does this millions of times, so a piece is
 * one row of numbers here, and nothing is made anew that can stay as it is.
 */

/** A piece of a sheet that turns nowhere inward: the two numbers of each of its corners, one corner after another, leftward. */
export type Piece = readonly number[];

/** A sum over a place on a sheet: so much for each metre to the right, for each metre ahead, and for nothing at all. */
export type Sum = readonly [right: number, ahead: number, rest: number];

/** The same sum, told in metres from the line along which it is 0. One that is the same everywhere stays as it is. */
export function inMetres([right, ahead, rest]: Sum): Sum {
  const steep = Math.sqrt(right * right + ahead * ahead);
  return steep < 1e-9 ? [0, 0, rest] : [right / steep, ahead / steep, rest / steep];
}

export function minus(a: Sum, b: Sum): Sum {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export const NOTHING: Piece = [];

/** What lies of a piece where a sum is 0 or more. */
export function cut(piece: Piece, sum: Sum): Piece {
  const [right, ahead, rest] = sum;
  let isWhole = true;
  let isGone = true;
  for (let at = 0; at < piece.length; at += 2) {
    const far = right * (piece[at] as number) + ahead * (piece[at + 1] as number) + rest;
    if (far < 0) isWhole = false;
    else if (far > 0) isGone = false;
  }
  if (isWhole) return piece;
  if (isGone) return NOTHING;
  const kept: number[] = [];
  let [fromX, fromY] = [piece.at(-2) as number, piece.at(-1) as number];
  let from = right * fromX + ahead * fromY + rest;
  for (let at = 0; at < piece.length; at += 2) {
    const [toX, toY] = [piece[at] as number, piece[at + 1] as number];
    const to = right * toX + ahead * toY + rest;
    if (from >= 0 !== to >= 0) {
      const share = from / (from - to);
      kept.push(fromX + share * (toX - fromX), fromY + share * (toY - fromY));
    }
    if (to >= 0) kept.push(toX, toY);
    [fromX, fromY, from] = [toX, toY, to];
  }
  return kept;
}

/** The area of a piece, in square metres. */
export function areaOf(piece: Piece): number {
  let sum = 0;
  const [firstX, firstY] = [piece[0] ?? 0, piece[1] ?? 0];
  for (let at = 2; at + 3 < piece.length; at += 2) {
    const [aX, aY] = [(piece[at] as number) - firstX, (piece[at + 1] as number) - firstY];
    const [bX, bY] = [(piece[at + 2] as number) - firstX, (piece[at + 3] as number) - firstY];
    sum += aX * bY - bX * aY;
  }
  return sum / 2;
}

/** How long the line round a piece is. */
export function lineRound(piece: Piece): number {
  let sum = 0;
  let [fromX, fromY] = [piece.at(-2) ?? 0, piece.at(-1) ?? 0];
  for (let at = 0; at < piece.length; at += 2) {
    const [toX, toY] = [piece[at] as number, piece[at + 1] as number];
    sum += Math.sqrt((toX - fromX) * (toX - fromX) + (toY - fromY) * (toY - fromY));
    [fromX, fromY] = [toX, toY];
  }
  return sum;
}

/** What is left of a piece once another has been taken out of it, in pieces that turn nowhere inward either. */
export function without(piece: Piece, taken: Piece): readonly Piece[] {
  const left: Piece[] = [];
  let rest = piece;
  let [fromX, fromY] = [taken.at(-2) ?? 0, taken.at(-1) ?? 0];
  for (let at = 0; at < taken.length; at += 2) {
    const [toX, toY] = [taken[at] as number, taken[at + 1] as number];
    // What lies on the left of an edge is inside.
    const [right, ahead] = [fromY - toY, toX - fromX];
    const inside: Sum = [right, ahead, 0 - right * fromX - ahead * fromY];
    [fromX, fromY] = [toX, toY];
    if (right === 0 && ahead === 0) continue;
    const beside = cut(rest, [0 - inside[0], 0 - inside[1], 0 - inside[2]]);
    if (beside === rest) return [piece];
    if (areaOf(beside) > A_SPECK) left.push(beside);
    rest = cut(rest, inside);
    if (areaOf(rest) <= A_SPECK) return [piece];
  }
  return left;
}

/** An area that comes of rounding alone, in square metres. */
export const A_SPECK = 1e-8;
