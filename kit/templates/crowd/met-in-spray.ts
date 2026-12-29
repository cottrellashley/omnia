import { type Growth, growthIn } from '../../looks/plants.ts';
import { ACROSS, type CrownOfTree, type MetInCrown, NOTHING, onPiece } from './leaves.ts';
import { insideOf } from './outlines.ts';
import { type Corner, crossed } from './shapes.ts';
import { along, heads, leavesOf, type Stalk, stalksOf } from './sprays.ts';

/*
 * What a line of sight meets in the crown of a palm, of a fern or of whatever else has its leaves along stalks. The chip
 * draws all of them close by, each where `sprays.ts` has it.
 */

/** Of a leaf as the eye sees it: its place, which way it points, which way it looks, and half as long and as wide as it is. */
const OF_A_LEAF = 11;
const PIECES = 4;
/** The chip draws the end of what is round at these shares of its way, and so wide. */
const CUTS = [
  [0, 1],
  [1, 1],
  [0.5, 0.866],
  [0.134, 0.5],
  [0, 0],
] as const;

/** A crown as the eye sees it, with its own proportions. */
interface Spray {
  readonly leaves: Float32Array;
  readonly stalks: readonly Stalk[];
}

/** The crowns that somebody asked for last. */
const known = new Map<number, Spray>();
const MOST_KNOWN = 4;

export function growthOf({ crown }: Pick<CrownOfTree, 'crown'>): Growth {
  return growthIn(crown);
}

/** The first leaf or stalk at a place. What lies up or ahead is so many times as far from the middle as `sprays.ts` has it. */
export function metInSpray(
  { crown, isMirrored }: CrownOfTree,
  [right, up]: readonly [number, number],
  stretch: number,
): MetInCrown | undefined {
  const growth = growthIn(crown);
  const spray = sprayOf(crown);
  const at = [isMirrored ? -right : right, up] as const;
  const leaf = leafAt(spray, growth, at, stretch, isMirrored);
  const stalk = stalkAt(spray, at, stretch);
  if (leaf && leaf.toward > stalk) {
    const [points, aside] = leaf.along;
    // In a mirror the second way would lead to the right of the first one.
    return isMirrored ? { ...leaf, along: [mirrored(aside), mirrored(points)] } : leaf;
  }
  if (stalk > NOTHING) return { part: 'bark', toward: stalk, along: ACROSS };
  if (growth.lies !== 'on a cushion') return undefined;
  // One does not see through a cushion. Behind its leaves lies its picture, a little smaller and deep in it.
  const behind = leafAt(spray, growth, [at[0] / SMALLER, at[1] / SMALLER], stretch, isMirrored);
  return behind && { part: 'leaf', toward: behind.toward - DEEPER, along: ACROSS };
}

const [SMALLER, DEEPER] = [0.94, 0.22];

function mirrored([right, up, toward]: Corner): Corner {
  return [-right, up, toward];
}

function leafAt(
  { leaves }: Spray,
  growth: Growth,
  [right, up]: readonly [number, number],
  stretch: number,
  isMirrored: boolean,
): MetInCrown | undefined {
  let first: MetInCrown | undefined;
  let front = NOTHING;
  for (let at = 0; at < leaves.length; at += OF_A_LEAF) {
    const own = (nth: number) => leaves[at + nth] as number;
    const [x, y] = [right - own(0), up - own(1) * stretch];
    const [long, wide] = [own(9), own(10)];
    if (x * x + y * y > long * long + wide * wide) continue;
    const points: Corner = [own(3), own(4), own(5)];
    const aside = crossed([own(6), own(7), own(8)], points);
    const area = points[0] * aside[1] - points[1] * aside[0];
    if (Math.abs(area) < 1e-6) continue;
    const far = (x * aside[1] - y * aside[0]) / (area * long);
    const off = (y * points[0] - x * points[1]) / (area * wide);
    if (Math.abs(far) > 1 || Math.abs(off) > 1) continue;
    const toward = own(2) * stretch + far * long * points[2] + off * wide * aside[2];
    // In a mirror the two sides of a leaf have changed places.
    if (toward <= front || insideOf(growth.outline, [far, isMirrored ? -off : off]) < 0) continue;
    front = toward;
    first = { part: 'leaf', toward, along: [points, aside] };
  }
  return first;
}

function stalkAt({ stalks }: Spray, [right, up]: readonly [number, number], stretch: number): number {
  let front = NOTHING;
  for (const { starts, bends, ends, wide, isRound } of stalks) {
    const [most] = wide;
    if (most === 0) continue;
    const seen = {
      starts: stretched(starts, stretch),
      bends: stretched(bends, stretch),
      ends: stretched(ends, stretch),
      wide,
    };
    const all = [seen.starts, seen.bends, seen.ends] as const;
    const reach = Math.max(...wide);
    if (right < Math.min(...all.map(([x]) => x)) - reach || right > Math.max(...all.map(([x]) => x)) + reach)
      continue;
    if (up < Math.min(...all.map(([, y]) => y)) - reach || up > Math.max(...all.map(([, y]) => y)) + reach)
      continue;
    const cap = wide[1] / Math.max(Math.hypot(ends[0] - starts[0], seen.ends[1] - seen.starts[1]), 0.001);
    // Of each place on it the right edge and the left one, each to the right and up, and how far toward the eye it lies.
    const places = CUTS.map((cut, place): Float32Array => {
      const share = isRound ? (place === 0 ? 0 : 1 - Math.min(cap, 1) * cut[0]) : place / PIECES;
      const [x, y, toward] = along(seen, share);
      const goes = heads(seen, share);
      const long = Math.hypot(goes[0] + 0.0001, goes[1]);
      const half = ((isRound ? cut[1] : 1) * (wide[0] + (wide[1] - wide[0]) * share)) / long;
      const [dx, dy] = [-goes[1] * half, (goes[0] + 0.0001) * half];
      return Float32Array.of(x - dx, y - dy, x + dx, y + dy, toward);
    });
    for (let piece = 0; piece < PIECES; piece += 1) {
      const [one, other] = [places[piece], places[piece + 1]] as [Float32Array, Float32Array];
      front = Math.max(front, onPiece(one, other, right, up));
    }
  }
  return front;
}

function stretched([right, up, toward]: Corner, stretch: number): Corner {
  return [right, up * stretch, toward * stretch];
}

function sprayOf(crown: number): Spray {
  const spray = known.get(crown) ?? sprayIn(crown);
  known.delete(crown);
  known.set(crown, spray);
  const [oldest] = known.keys();
  if (known.size > MOST_KNOWN && oldest !== undefined) known.delete(oldest);
  return spray;
}

function sprayIn(crown: number): Spray {
  const { stalks, leaves } = growthIn(crown);
  const told = new Float32Array(OF_A_LEAF * stalks * leaves);
  let count = 0;
  for (const { place, points, faces, half } of leavesOf(crown)) {
    const looks = asSeen(faces);
    // Leaves have two sides alike, and this is the one that the eye sees.
    const side = looks[2] < 0 ? -1 : 1;
    told.set([...asSeen(place), ...asSeen(points), ...looks.map((part) => side * part), ...half], count);
    count += OF_A_LEAF;
  }
  const seen = stalksOf(crown).map((stalk): Stalk => {
    return { ...stalk, starts: asSeen(stalk.starts), bends: asSeen(stalk.bends), ends: asSeen(stalk.ends) };
  });
  return { leaves: told.subarray(0, count), stalks: seen };
}

/** From right, ahead and up to right, up in the picture, and toward the eye, which looks down at 45 degrees. */
function asSeen([right, ahead, up]: Corner): Corner {
  return [right, Math.SQRT1_2 * (ahead + up), Math.SQRT1_2 * (up - ahead)];
}
