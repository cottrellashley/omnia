import type { LandUse } from '../../../../contract/land.ts';
import type { Offset } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import type { Land, Place } from './lattice.ts';
import { wayRound } from './lattice.ts';
import {
  type Box,
  boxOf,
  groundIn,
  type Line,
  leftOf,
  longestWay,
  meet,
  middleOf,
  reachAlong,
} from './lines.ts';

/*
 * How the land of a village is shared out into fields.
 *
 * The lanes part it into sectors, from the village out to its bounds. Each of these is cut in two across its longer way,
 * and each half again, until the pieces are as large as a field is there. So the fields of neighbours meet in straight
 * lines, and what a cut leaves between them is a hedge, a track or nothing.
 *
 * A coarse picture stops cutting where the pieces would be too small to be seen. The pieces that it has are then made of
 * whole fields, so nothing moves when the eye comes closer.
 */

/** How the people of a place and an age share out their land. Of the sizes of their fields, small ones are more common. */
export interface Sharing extends Pick<LandUse, 'field' | 'cuts' | 'strays'> {
  /** The way to the north there, with the length 1. */
  readonly north: Offset;
}

/** A piece of land: a field, or one that is cut further. */
export interface Piece {
  readonly line: Line;
  readonly box: Box;
  /** The seed of all that goes by chance on it. Of some fields it is that of the first. */
  readonly seed: number;
  /** The sector that it lies in, counted round the village. */
  readonly sector: number;
  /** The way of its rows, with the length 1. */
  readonly way: Offset;
  /** How many of the land's fields would go before it, from 0 to 1. They go out from the village. */
  readonly rank: number;
  /** How far it reaches along its longer side, in metres. */
  readonly long: number;
  /** Where it is cut in two. Left out for a field. */
  readonly cut?: Cut;
}

/** A straight cut through a piece, and the two that it leaves. */
export interface Cut {
  readonly from: Offset;
  readonly way: Offset;
  readonly bank?: Bank;
  readonly left: Piece;
  readonly right: Piece;
}

/** What a cut leaves between two pieces, from its one end to the other. */
export interface Bank {
  readonly ends: readonly [Offset, Offset];
  readonly seed: number;
  readonly rank: number;
}

/** A sector is no wider than this where it leaves the village, as `wayRound` counts: a little less than half a round. */
const WIDEST = 1.9;

/** The ways in which the lanes leave a village, with tracks between two that lie far apart. They part its land. */
function partedBy({ place, lanes }: Land): readonly number[] {
  const [x, y] = place.at;
  const cuts = lanes.map(({ crosses: [u, v] }) => wayRound(u - x, v - y));
  const all: number[] = [];
  for (const [at, from] of cuts.entries()) {
    const to = at + 1 < cuts.length ? (cuts[at + 1] as number) : (cuts[0] as number) + 4;
    const many = Math.ceil((to - from) / WIDEST);
    for (let nth = 0; nth < many; nth += 1) all.push((from + (nth / many) * (to - from)) % 4);
  }
  return all.length < 3 ? [] : all.sort((one, other) => one - other);
}

/** The way that `wayRound` counts so. */
function wayAt(round: number): Offset {
  const at = round % 4;
  const [x, y] =
    at < 1 ? [1 - at, at] : at < 2 ? [1 - at, 2 - at] : at < 3 ? [at - 3, 2 - at] : [at - 3, at - 4];
  const long = Math.sqrt(x * x + y * y);
  return [x / long, y / long];
}

/** The land of a village as it is shared out. Every piece is cut when it is first asked for. */
export interface SharedOut {
  readonly sectors: readonly Piece[];
  /** The field at a place of this land. */
  fieldAt(place: Offset): Piece | undefined;
}

export function sharedOut(land: Land, sharing: Sharing, seed: number): SharedOut {
  const { place, bounds } = land;
  const whole = groundIn(bounds);
  const own = seedIn(place.seed, seed);
  const ways = partedBy(land);
  const lines = ways.map((from, at): Line => {
    const [start, end] = [wayAt(from), wayAt(ways[(at + 1) % ways.length] as number)];
    // To the left of the way out, and to the right of the way at its other side.
    return leftOf(leftOf(bounds, place.at, start), place.at, [-end[0], -end[1]]);
  });
  const sectors = (lines.length > 0 ? lines : [bounds]).map((line, sector) => {
    return pieceOf(line, seedIn(own, sector), sector);
  });
  return { sectors, fieldAt };

  function pieceOf(line: Line, seed: number, sector: number): Piece {
    const ground = line.length < 3 ? 0 : groundIn(line);
    const large = sizeOf(sharing, seed);
    const side = sharing.cuts === 'by the compass' ? sharing.north : longestWay(line);
    const across = [-side[1], side[0]] as const;
    const [one, other] = [reachAlong(line, side), reachAlong(line, across)];
    const [long, broad] = [one[1] - one[0], other[1] - other[0]];
    const [way, reach] = long >= broad ? [side, one] : [across, other];
    const piece = {
      line,
      box: boxOf(line),
      seed: firstOf(seed, ground / large),
      sector,
      way: thrown(seed, 5) < ALONG ? way : ([-way[1], way[0]] as const),
      rank: rankOf(place, line, whole, seed),
      long: Math.max(long, broad),
    };
    if (ground <= large) return piece;
    let cut: Cut | undefined;
    return {
      ...piece,
      get cut() {
        if (!cut) cut = cutOf(line, seed, sector, way, reach);
        return cut;
      },
    };
  }

  function cutOf(
    line: Line,
    seed: number,
    sector: number,
    way: Offset,
    [start, end]: readonly [number, number],
  ): Cut {
    const at = start + (0.5 + sharing.strays * (2 * thrown(seed, 1) - 1)) * (end - start);
    const from: Offset = [at * way[0], at * way[1]];
    const ahead: Offset = [-way[1], way[0]];
    const ends = endsOf(line, from, ahead);
    return {
      from,
      way: ahead,
      ...(ends && { bank: { ends, seed, rank: rankOf(place, ends, whole, seed) } }),
      left: pieceOf(leftOf(line, from, ahead), seedIn(seed, 0), sector),
      right: pieceOf(leftOf(line, from, [-ahead[0], -ahead[1]]), seedIn(seed, 1), sector),
    };
  }

  function fieldAt([x, y]: Offset): Piece | undefined {
    const [px, py] = place.at;
    const round = wayRound(x - px, y - py);
    // The last way before that one, or the last of all, which goes on past the end of the round.
    let nth = ways.findLastIndex((way) => way <= round);
    if (nth < 0) nth = sectors.length - 1;
    let piece = sectors[nth];
    while (piece?.cut) {
      const { from, way, left, right } = piece.cut;
      piece = way[0] * (y - from[1]) - way[1] * (x - from[0]) >= 0 ? left : right;
    }
    return piece;
  }
}

/** What of a land lies in a box, for a picture that shows nothing narrower than so many metres. */
export function* piecesIn(
  { sectors }: SharedOut,
  box: Box,
  least: number,
): Generator<{ readonly piece: Piece } | { readonly bank: Bank }> {
  const left = [...sectors];
  for (let piece = left.pop(); piece; piece = left.pop()) {
    if (piece.line.length < 3 || !meet(piece.box, box)) continue;
    const cut = piece.long < 2 * least ? undefined : piece.cut;
    if (!cut) {
      yield { piece };
      continue;
    }
    if (cut.bank) yield { bank: cut.bank };
    left.push(cut.left, cut.right);
  }
}

/** So many of all fields are worked along their longer side. */
const ALONG = 0.75;

function sizeOf({ field: { least, most } }: Sharing, seed: number): number {
  const share = thrown(seed, 2);
  return least + share * share * (most - least);
}

/** The seed of the first field in a piece that would be cut again until each had its size. */
function firstOf(seed: number, many: number): number {
  let own = seed;
  for (let left = many; left > 1; left /= 2) own = seedIn(own, 0);
  return own;
}

/** People farm what lies close to them first. So much goes by that, and the rest by how good the ground is, which is chance. */
const BY_NEARNESS = 0.7;

/** As many fields have a rank under some share as that share says. So just as much land is worked as is asked for. */
function rankOf({ at: [x, y] }: Place, line: Line, whole: number, seed: number): number {
  const [u, v] = middleOf(line);
  // In a circle round the village lies so much of its land, until the circle reaches beyond the bounds of that. The rest is
  // a curve that was held against 40,000 places round villages that lie by chance: it is right within 0.02.
  const circle = (Math.PI * ((u - x) * (u - x) + (v - y) * (v - y))) / whole;
  const near = circle / Math.sqrt(Math.sqrt(1 + circle * circle * circle * circle));
  return Math.min(0.999, evened(BY_NEARNESS * near + (1 - BY_NEARNESS) * thrown(seed, 3)));
}

/** A sum of two parts, each of which is even by itself, comes out in the middle more often than at the ends. This evens it. */
function evened(sum: number): number {
  const less = 1 - BY_NEARNESS;
  const corner = 2 * less * BY_NEARNESS;
  if (sum < less) return (sum * sum) / corner;
  if (sum > BY_NEARNESS) return 1 - ((1 - sum) * (1 - sum)) / corner;
  return (sum - less / 2) / BY_NEARNESS;
}

/** Where a straight cut comes into a piece, and where it leaves it. */
function endsOf(line: Line, [x, y]: Offset, [ahead, up]: Offset): readonly [Offset, Offset] | undefined {
  const met: Offset[] = [];
  for (let at = 0; at < line.length; at += 1) {
    const [here, next] = [line[at] as Offset, line[(at + 1) % line.length] as Offset];
    const far = ahead * (here[1] - y) - up * (here[0] - x);
    const further = ahead * (next[1] - y) - up * (next[0] - x);
    if (far > 0 === further > 0) continue;
    const share = far / (far - further);
    met.push([here[0] + share * (next[0] - here[0]), here[1] + share * (next[1] - here[1])]);
  }
  const [from, to] = met;
  return from && to && [from, to];
}
