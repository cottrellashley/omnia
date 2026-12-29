import type { Outline } from '../../looks/plants.ts';
import { insideOf } from './outlines.ts';
import { type Corner, crossed } from './shapes.ts';

/*
 * Which leaf or which twig of a crown a line of sight meets. The chip draws them by the rule in `kit/shaders/leaves.wgsl`,
 * and `keep` in `kit/shaders/crowns.wgsl` picks out the leaves that show from outside. Here stands the same rule once more,
 * for whoever has to know what lies in the middle of a picture without asking the chip. A test holds the two against each
 * other.
 *
 * A place in a crown is told as the eye sees it: to the right, up in the picture, and toward the eye. All lengths are
 * counted in half the width of the crown, from its middle.
 */

/** So many clumps a crown has, so many leaves each of them, and so many limbs lead into it. */
const [CLUMPS, LEAVES, LIMBS] = [112, 240, 14];
/** So many twigs grow out of each branch, and so many shoots out of each twig. */
const [TWIGS, SHOOTS] = [6, 3];
/** All the wood of a crown: a branch to each clump, the limbs first, then the twigs and then the shoots. */
const WOOD = CLUMPS * (1 + TWIGS * (1 + SHOOTS));
/** Each of them is drawn in so many straight pieces. */
const PIECES = 4;
/** Half as long and half as wide as a leaf is, as the picture of a crown has it. */
const LEAF = [0.021, 0.013] as const;
/** The pictures of crowns that run to a point come after so many round ones, and flat crowns after so many in all. */
const [ROUND_ONES, FLAT_FROM] = [10, 12];
/** A flat crown is 0.4 times as high as it is wide. So whatever lies ahead takes up more of its picture, and what lies up less. */
const FLAT = [1.313, 0.525] as const;
/** The picture of a crown reaches so far to every side of its middle. */
const REACHES = 1.15;
/** Leaves so far behind the foremost one still show past its edges. What lies deeper is not drawn. */
const BEHIND = 0.055;

/** What a line of sight meets in a crown. */
export interface MetInCrown {
  readonly part: 'leaf' | 'bark';
  /** How far toward the eye it lies. */
  readonly toward: number;
  /** Two ways along its surface. The second one is to the left of the first for whoever looks at it. */
  readonly along: readonly [Corner, Corner];
}

/** Which of the pictures of crowns a plant has, whether it is seen in a mirror, and what its leaves look like. */
export interface CrownOfTree {
  readonly crown: number;
  readonly isMirrored: boolean;
  readonly leaf: Outline;
  /** How many of its leaves have fallen, or are still to come out, from 0 to 1. */
  readonly gone: number;
}

/** The first leaf or branch that shows at a place of a crown, or nothing where one sees through it. */
export function metInClumps(
  { crown, isMirrored, leaf, gone }: CrownOfTree,
  [right, up]: readonly [number, number],
): MetInCrown | undefined {
  if (Math.max(Math.abs(right), Math.abs(up)) > REACHES + 2 * LEAF[0]) return undefined;
  const at = [isMirrored ? -right : right, up] as const;
  const [long, wide] = squareOf(leaf);
  const front = leavesNear(crown, at, LEAF[0] * Math.hypot(long, wide))
    .flatMap((near) => coverOf(near, at, leaf, isMirrored) ?? [])
    .sort((one, other) => other.toward - one.toward)
    // The chip keeps in steps of 1/256 how late a leaf falls. It takes a while to find out whether a leaf is drawn, so that
    // is asked of the foremost one first.
    .find(({ near }) => Math.floor(256 * near.falls) >= 256 * gone && showsFromOutside(crown, near));
  // The wood comes out as the leaves go. A tree in leaf shows its limbs alone.
  const wood = woodAt(crown, at, Math.max(LIMBS, Math.min(1, 8 * gone) * WOOD));
  if (front && front.toward > wood) {
    const [one, other] = front.along;
    return {
      part: 'leaf',
      toward: front.toward,
      along: isMirrored ? [mirrored(other), mirrored(one)] : front.along,
    };
  }
  if (wood > NOTHING) return { part: 'bark', toward: wood, along: ACROSS };
  const painted = foremostAt(crown, [at[0] / SMALLER, at[1] / SMALLER]);
  const shows = painted.toward > NOTHING && painted.falls >= gone * (1 + SOFTLY) - SOFTLY / 2;
  return shows ? { part: 'leaf', toward: painted.toward - DEEPER, along: ACROSS } : undefined;
}

/** Behind the leaves that are drawn one by one there is still the picture of the crown, a little smaller and deep in it. */
const [SMALLER, DEEPER] = [0.94, 0.22];
/** A leaf of that picture goes softly, while so many of all the leaves fall. */
const SOFTLY = 0.03;

export const NOTHING = Number.NEGATIVE_INFINITY;
export const ACROSS = [
  [1, 0, 0],
  [0, 1, 0],
] as const;

function mirrored([right, up, toward]: Corner): Corner {
  return [-right, up, toward];
}

/** A leaf by its number in its crown, with its middle as the eye sees it. */
interface LeafNear {
  readonly which: number;
  readonly middle: Corner;
  /** Which way it looks, as the eye sees it, and which way it is long, as an angle in the picture. */
  readonly faces: Corner;
  readonly turned: number;
  /** Which share of the leaves of its crown falls before it does. */
  readonly falls: number;
}

/** What a leaf says of a place that it covers. It is cut out as its sort is, and leans its own way. */
function coverOf(
  near: LeafNear,
  [right, up]: readonly [number, number],
  sort: Outline,
  isMirrored: boolean,
): (Pick<MetInCrown, 'toward' | 'along'> & { readonly near: LeafNear }) | undefined {
  const [x, y, z] = near.faces;
  const faces = ofLength1([0.8 * x, 0.8 * y, 0.2 + 0.8 * Math.max(z, 0.15)]);
  // The chip keeps this angle in steps of 1/20.
  const turned = Math.floor(near.turned * 20) / 20;
  const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
  const lies = faces[0] * cos + faces[1] * sin;
  const along = ofLength1([cos - faces[0] * lies, sin - faces[1] * lies, -faces[2] * lies]);
  const aside = crossed(faces, along);
  // How much of both ways it takes to come to the place, in halves of the square that the leaf is cut out of.
  const [long, wide] = squareOf(sort).map((side) => side * LEAF[0]) as [number, number];
  const [ahead, above] = [right - near.middle[0], up - near.middle[1]];
  const area = along[0] * aside[1] - along[1] * aside[0];
  const [far, off] = [
    (ahead * aside[1] - above * aside[0]) / (area * long),
    (above * along[0] - ahead * along[1]) / (area * wide),
  ];
  // In a mirror the two sides of a leaf have changed places.
  if (Math.abs(far) > 1 || Math.abs(off) > 1 || !isOnLeaf(sort, far, isMirrored ? -off : off))
    return undefined;
  const toward = near.middle[2] + far * long * along[2] + off * wide * aside[2];
  return { near, toward, along: [along, aside] };
}

/** Whether a leaf is drawn by itself: some part of it lies hardly deeper than the foremost leaf there. */
function showsFromOutside(crown: number, { middle: [right, up, toward], turned }: LeafNear): boolean {
  const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
  return PARTS.some(([far, off]) => {
    const [long, wide] = [0.8 * far * LEAF[0], 0.8 * off * LEAF[1]];
    const at = [right + long * cos - wide * sin, up + long * sin + wide * cos] as const;
    if (Math.abs(at[0]) >= REACHES || Math.abs(at[1]) >= REACHES) return false;
    return toward > frontAt(crown, at) - BEHIND;
  });
}

/** The middle of a leaf and its four corners. */
const PARTS = [
  [0, 0],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

/** How far toward the eye the foremost leaf or limb lies at a place, as the picture of the crown is painted. */
export function frontAt(crown: number, place: readonly [number, number]): number {
  return foremostAt(crown, place).toward;
}

/** The same, and which share of the leaves falls before that one. In the picture every leaf is a flat dab that looks at the eye. */
function foremostAt(
  crown: number,
  [right, up]: readonly [number, number],
): { readonly toward: number; readonly falls: number } {
  // A limb never falls.
  const limb = { toward: woodAt(crown, [right, up], LIMBS), falls: 1 };
  return leavesNear(crown, [right, up], Math.hypot(...LEAF)).reduce((front, { middle, turned, falls }) => {
    if (middle[2] <= front.toward) return front;
    const [x, y, cos, sin] = [right - middle[0], up - middle[1], Math.cos(turned), Math.sin(turned)];
    const isUnder = Math.abs(x * cos + y * sin) <= LEAF[0] && Math.abs(y * cos - x * sin) <= LEAF[1];
    return isUnder ? { toward: middle[2], falls } : front;
  }, limb);
}

/** How far toward the eye the foremost of the first so many pieces of wood lies at a place. */
function woodAt(crown: number, [right, up]: readonly [number, number], many: number): number {
  const { round, edges } = woodOf(crown);
  let front = NOTHING;
  for (let strip = 0; strip < many; strip += 1) {
    const [x, y, far] = [
      round[3 * strip] as number,
      round[3 * strip + 1] as number,
      round[3 * strip + 2] as number,
    ];
    if ((right - x) * (right - x) + (up - y) * (up - y) > far * far) continue;
    for (let piece = 0; piece < PIECES; piece += 1) {
      const at = OF_A_PLACE * (strip * (PIECES + 1) + piece);
      const [one, two] = [edges.subarray(at, at + OF_A_PLACE), edges.subarray(at + OF_A_PLACE)];
      front = Math.max(front, onPiece(one, two, right, up));
    }
  }
  return front;
}

/** The chip draws a piece as two triangles. Both go from the right edge of its first end to its last one. */
export function onPiece(first: Float32Array, last: Float32Array, right: number, up: number): number {
  const [rx, ry, lx, ly, begins] = first as unknown as Numbers5;
  const [sx, sy, mx, my, ends] = last as unknown as Numbers5;
  return Math.max(
    onTriangle([rx, ry, begins], [sx, sy, ends], [mx, my, ends], right, up),
    onTriangle([rx, ry, begins], [mx, my, ends], [lx, ly, begins], right, up),
  );
}

type Numbers5 = readonly [number, number, number, number, number];

/** How far toward the eye a triangle lies at a place, or nothing where it is not there. */
function onTriangle(a: Corner, b: Corner, c: Corner, right: number, up: number): number {
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (area === 0) return NOTHING;
  const ofB = ((right - a[0]) * (c[1] - a[1]) - (up - a[1]) * (c[0] - a[0])) / area;
  const ofC = ((b[0] - a[0]) * (up - a[1]) - (b[1] - a[1]) * (right - a[0])) / area;
  if (ofB < 0 || ofC < 0 || ofB + ofC > 1) return NOTHING;
  return a[2] + ofB * (b[2] - a[2]) + ofC * (c[2] - a[2]);
}

/** All leaves of a crown whose middle is seen no further from a place than so much. */
function leavesNear(crown: number, [right, up]: readonly [number, number], reach: number): LeafNear[] {
  const near: LeafNear[] = [];
  for (const [clump, { seen, size }] of clumpsOf(crown).entries()) {
    // No leaf of a clump lies further out than this.
    if ((right - seen[0]) ** 2 + (up - seen[1]) ** 2 > (1.22 * size + reach) ** 2) continue;
    const places = placesOf(crown, clump);
    for (let at = 0; at < LEAVES; at += 1) {
      const x = places[3 * at] as number;
      const y = places[3 * at + 1] as number;
      if ((right - x) * (right - x) + (up - y) * (up - y) > reach * reach) continue;
      const which = clump * LEAVES + at;
      near.push({ which, middle: [x, y, places[3 * at + 2] as number], ...lookOf(crown, which) });
    }
  }
  return near;
}

/** The places of all leaves of the clumps that somebody asked for last, by the number of the clump among all crowns. */
const known = new Map<number, Float32Array>();
/** A place lies in some twenty clumps at most. */
const MOST_KNOWN = 128;

function placesOf(crown: number, clump: number): Float32Array {
  const name = crown * CLUMPS + clump;
  const places = known.get(name) ?? placesIn(crown, clump);
  known.delete(name);
  known.set(name, places);
  const [oldest] = known.keys();
  if (known.size > MOST_KNOWN && oldest !== undefined) known.delete(oldest);
  return places;
}

/* From here on everything follows the rule in `kit/shaders/leaves.wgsl`, line by line. */

/** Where the leaves of a clump lie as the eye sees them, three numbers for each. */
function placesIn(crown: number, clump: number): Float32Array {
  const { middle, size } = clumpsOf(crown)[clump] as Clump;
  const places = new Float32Array(3 * LEAVES);
  const thick = crown < FLAT_FROM ? 0.75 : 0.42;
  for (let at = 0; at < LEAVES; at += 1) {
    const dice = strewn(crown, clump * LEAVES + at + LIMBS, 11);
    const out = around(dice);
    // Most leaves of a clump lie on its outer side.
    const far = Math.sqrt(mix(0.25, 1.12, dice[2])) * size;
    const [right, ahead, up] = [1.15 * far * out[0], 1.15 * far * out[1], thick * far * out[2]];
    places.set(asSeen([middle[0] + right, middle[1] + ahead, middle[2] + up]), 3 * at);
  }
  return places;
}

/** Which way a leaf looks, as the eye sees it, which way it is long, as an angle in the picture, and how late it falls. */
function lookOf(crown: number, which: number): Pick<LeafNear, 'faces' | 'turned' | 'falls'> {
  const { middle, size, early } = clumpsOf(crown)[Math.floor(which / LEAVES)] as Clump;
  const own = which + LIMBS;
  const [dice, more, last] = [strewn(crown, own, 11), strewn(crown, own, 12), strewn(crown, own, 13)];
  const out = around(dice);
  const far = Math.sqrt(mix(0.25, 1.12, dice[2])) * size;
  const isFlat = crown >= FLAT_FROM;
  const place = [1.15, 1.15, isFlat ? 0.42 : 0.75].map((wide, axis) => {
    return (middle[axis] as number) + (out[axis] as number) * far * wide;
  });
  const long = Math.max(Math.hypot(...place), 0.001);
  const looks = (axis: 0 | 1 | 2) => {
    return 0.42 * out[axis] + (0.38 * (place[axis] as number)) / long + 0.4 * (2 * more[axis] - 1);
  };
  return {
    faces: ofLength1(asSeen([looks(0), looks(1), looks(2) + (isFlat ? 0.5 : 0.12)])),
    turned: ROUND * last[0],
    falls: Math.min(mix(1 - early, last[2], 0.45), 0.999),
  };
}

interface Clump {
  /** Its middle, to the right, ahead and up, and as the eye sees it. */
  readonly middle: Corner;
  readonly seen: Corner;
  readonly size: number;
  /** How early in autumn its leaves fall, from 0 to 1. */
  readonly early: number;
}

const crowns = new Map<number, readonly Clump[]>();

function clumpsOf(crown: number): readonly Clump[] {
  const clumps = crowns.get(crown) ?? clumpsIn(crown);
  crowns.set(crown, clumps);
  return clumps;
}

const ROUND = 6.283_185_3;

function clumpsIn(crown: number): readonly Clump[] {
  const [dice, more] = [strewn(crown, 1, 1), strewn(crown, 1, 2)];
  const wide = [mix(0.82, 1.14, dice[0]), mix(0.82, 1.14, dice[1]), 0.92] as const;
  const [lobes, first] = [2 + Math.floor(3 * more[0]), ROUND * more[1]];
  return Array.from({ length: CLUMPS }, (_, clump): Clump => {
    const [dice, more] = [strewn(crown, clump, 21), strewn(crown, clump, 22)];
    if (crown >= FLAT_FROM) {
      // Each limb carries a flat pad of clumps, and one sees between the pads.
      const pad = clump % LIMBS;
      const own = strewn(crown, pad, 23);
      const far = 0.74 * Math.sqrt((pad + 0.5) / LIMBS) * mix(0.88, 1.1, own[0]);
      const turn = 2.399_963_2 * pad + first;
      const beside = clump < LIMBS ? 0 : 0.21 * Math.sqrt(dice[0]);
      const up = 0.72 - 0.75 * far * far + 0.45 * (own[1] - 0.5) + 0.16 * (dice[2] - 0.5);
      const middle = [
        far * Math.cos(turn) + beside * Math.cos(ROUND * dice[1]),
        FLAT[0] * (far * Math.sin(turn) + beside * Math.sin(ROUND * dice[1])),
        FLAT[1] * up,
      ] as const;
      return { middle, seen: asSeen(middle), size: mix(0.075, 0.125, more[0]), early: more[2] };
    }
    if (crown >= ROUND_ONES) {
      // From the top down it gets wider.
      const down = Math.sqrt(dice[2]);
      const [turn, far] = [ROUND * more[0], 0.62 * down * mix(0.55, 1, more[1])];
      const middle = [far * Math.cos(turn), far * Math.sin(turn), 1 - 1.75 * down] as const;
      return { middle, seen: asSeen(middle), size: mix(0.07, 0.17, down), early: 0 };
    }
    const [x, y, z] = around(dice);
    const lobe = 1 + 0.2 * Math.sin(lobes * Math.atan2(y, x) + first);
    const far = mix(0.4, 0.86, dice[2]) * lobe;
    // There is little under a crown, and much on top.
    const middle = [
      x * far * wide[0],
      y * far * wide[1],
      (Math.abs(z) * 1.15 - 0.45) * far * wide[2],
    ] as const;
    const size = mix(0.11, 0.25, more[0]) * (1.15 - 0.35 * far);
    return { middle, seen: asSeen(middle), size, early: more[2] };
  });
}

/** A piece of the wood of a crown: a strip that bends, and gets thinner. Its places are told to the right, ahead and up. */
export interface Strip {
  readonly starts: Corner;
  /** It heads for this place first, and comes to its end from there. */
  readonly bends: Corner;
  readonly ends: Corner;
  /** Half as wide as it is where it starts and where it ends. */
  readonly wide: readonly [number, number];
}

/** All the wood of a crown, the greatest first. */
export function stripsIn(crown: number): readonly Strip[] {
  const middles = clumpsOf(crown).map(({ middle }) => middle);
  const limbs = middles.slice(0, LIMBS).map(crown < FLAT_FROM ? limbTo : flatLimbTo);
  const branches = middles.map((middle, clump) => limbs[clump] ?? branchTo(middle, limbs));
  const twigs = Array.from({ length: CLUMPS * TWIGS }, (_, which) => {
    const [clump, nth] = [which % CLUMPS, Math.floor(which / CLUMPS)];
    // Each twig ends where one of the leaves is.
    const [x, y, z] = placesOf(crown, clump).subarray((3 * nth * LEAVES) / TWIGS) as unknown as Corner;
    const leavesAt = mix(0.45, 1, strewn(crown, which, 41)[0]);
    return grownOutOf(branches[clump] as Strip, leavesAt, fromSeen([x, y, z]), [0.0036, 0.0016]);
  });
  const shoots = Array.from({ length: CLUMPS * TWIGS * SHOOTS }, (_, which) => {
    const twig = twigs[which % twigs.length] as Strip;
    const dice = strewn(crown, which, 42);
    const leavesAt = (Math.floor(which / twigs.length) + 0.4 + 0.6 * dice[2]) / SHOOTS;
    const starts = along(twig, leavesAt);
    const long = 0.42 * Math.hypot(...way(twig.starts, twig.ends)) * (1.15 - 0.5 * leavesAt);
    const ahead = ofLength1(heads(twig, leavesAt));
    const aside = around(dice);
    const goes = ofLength1(each((axis) => ahead[axis] + 0.85 * aside[axis]));
    return grownOutOf(
      twig,
      leavesAt,
      each((axis) => starts[axis] + long * goes[axis]),
      [0.0018, 0.0009],
    );
  });
  return [...branches, ...twigs, ...shoots];
}

/** A limb leaves the stem the higher, the higher it leads. It goes up first, and then out. */
function limbTo(ends: Corner): Strip {
  const low = mix(-0.95, -0.3, Math.min(1, Math.max(0, 0.75 * ends[2] + 0.4)));
  const bends: Corner = [0.36 * ends[0], 0.36 * ends[1], mix(low, ends[2], 0.58)];
  return { starts: [0, 0, low], bends, ends, wide: [0.027, 0.0085] };
}

/** All limbs of a flat crown spread from one place far under it. */
function flatLimbTo(ends: Corner): Strip {
  const foot = -0.9 * FLAT[1];
  const bends: Corner = [0.42 * ends[0], 0.42 * ends[1], mix(foot, ends[2], 0.7)];
  return { starts: [0, 0, foot], bends, ends, wide: [0.024, 0.009] };
}

/** Any other branch leaves the limb that comes nearest, a little before the place where that is so. */
function branchTo(ends: Corner, limbs: readonly Strip[]): Strip {
  const near = limbs.map((limb) => {
    const goes = way(limb.starts, limb.ends);
    const share = dot(way(limb.starts, ends), goes) / dot(goes, goes);
    const at = Math.min(1, Math.max(0, share));
    return { limb, at, far: Math.hypot(...way(along(limb, at), ends)) };
  });
  const { limb, at, far } = near.reduce((one, other) => (other.far < one.far ? other : one));
  return grownOutOf(limb, Math.min(0.95, Math.max(0.12, at - 0.6 * far)), ends, [0.0105, 0.0038]);
}

/** A strip that leaves another one after so much of its way. It heads half along that first, and half toward its own end. */
function grownOutOf(parent: Strip, leavesAt: number, ends: Corner, wide: Strip['wide']): Strip {
  const starts = along(parent, leavesAt);
  const ahead = ofLength1(heads(parent, leavesAt));
  const goes = way(starts, ends);
  const long = Math.hypot(...goes);
  return {
    starts,
    bends: each((axis) => starts[axis] + 0.25 * goes[axis] + 0.25 * long * ahead[axis]),
    ends,
    wide,
  };
}

/** Where a strip is after so much of its way, from 0 to 1, and which way it goes there. */
function along({ starts, bends, ends }: Strip, share: number): Corner {
  return each((axis) => {
    return mix(mix(starts[axis], bends[axis], share), mix(bends[axis], ends[axis], share), share);
  });
}

function heads({ starts, bends, ends }: Strip, share: number): Corner {
  return each((axis) => mix(bends[axis] - starts[axis], ends[axis] - bends[axis], share));
}

/** The wood of a crown as the eye sees it. */
interface WoodOfCrown {
  /** Of each strip the middle of a circle that holds it, to the right and up, and how large that is. */
  readonly round: Float32Array;
  /**
   * Of each strip the places between its pieces. A place has five numbers: its right edge and its left one, each to the right
   * and up, and how far toward the eye it lies.
   */
  readonly edges: Float32Array;
}

const OF_A_PLACE = 5;

/** The wood of the crowns that somebody asked for last. */
const woods = new Map<number, WoodOfCrown>();
const MOST_WOODS = 3;

function woodOf(crown: number): WoodOfCrown {
  const wood = woods.get(crown) ?? woodIn(crown);
  woods.delete(crown);
  woods.set(crown, wood);
  const [oldest] = woods.keys();
  if (woods.size > MOST_WOODS && oldest !== undefined) woods.delete(oldest);
  return wood;
}

function woodIn(crown: number): WoodOfCrown {
  const strips = stripsIn(crown);
  const round = new Float32Array(3 * strips.length);
  const edges = new Float32Array(OF_A_PLACE * (PIECES + 1) * strips.length);
  for (const [at, strip] of strips.entries()) {
    const places = Array.from({ length: PIECES + 1 }, (_, place) => {
      const share = place / PIECES;
      const [right, up, toward] = asSeen(along(strip, share));
      const goes = asSeen(heads(strip, share));
      const long = Math.hypot(goes[0] + 0.0001, goes[1]);
      const wide = mix(strip.wide[0], strip.wide[1], share) / long;
      const [x, y] = [-goes[1] * wide, (goes[0] + 0.0001) * wide];
      return [right - x, up - y, right + x, up + y, toward];
    });
    edges.set(places.flat(), OF_A_PLACE * (PIECES + 1) * at);
    const all = places.flatMap(([a, b, c, d]) => [[a, b] as const, [c, d] as const]) as [number, number][];
    const [x, y] = [0, 1].map(
      (axis) => all.reduce((sum, one) => sum + (one[axis] as number), 0) / all.length,
    ) as [number, number];
    round.set([x, y, Math.max(...all.map(([a, b]) => Math.hypot(a - x, b - y)))], 3 * at);
  }
  return { round, edges };
}

/** From right, ahead and up to right, up in the picture, and toward the eye, which looks down at 45 degrees. */
function asSeen([right, ahead, up]: Corner): Corner {
  return [right, Math.SQRT1_2 * (ahead + up), Math.SQRT1_2 * (up - ahead)];
}

/** The way back from there. */
function fromSeen([right, up, toward]: Corner): Corner {
  return [right, Math.SQRT1_2 * (up - toward), Math.SQRT1_2 * (up + toward)];
}

function each(of: (axis: 0 | 1 | 2) => number): Corner {
  return [of(0), of(1), of(2)];
}

function way(from: Corner, to: Corner): Corner {
  return each((axis) => to[axis] - from[axis]);
}

function dot(one: Corner, other: Corner): number {
  return one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
}

/** A way in space by chance, no way more often than another. */
function around([one, other]: Corner): Corner {
  const up = 2 * one - 1;
  const [turn, flat] = [ROUND * other, Math.sqrt(1 - up * up)];
  return [flat * Math.cos(turn), flat * Math.sin(turn), up];
}

/** Three shares from 0 to 1 for each point of a grid, which have nothing to do with those of its neighbours. */
function strewn(one: number, other: number, third: number): Corner {
  let x = Math.imul(one, 1_664_525) + 1_013_904_223;
  let y = Math.imul(other, 1_664_525) + 1_013_904_223;
  let z = Math.imul(third, 1_664_525) + 1_013_904_223;
  x += Math.imul(y, z);
  y += Math.imul(z, x);
  z += Math.imul(x, y);
  x ^= x >>> 16;
  y ^= y >>> 16;
  z ^= z >>> 16;
  x += Math.imul(y, z);
  y += Math.imul(z, x);
  z += Math.imul(x, y);
  return [((x >>> 0) >>> 8) / 2 ** 24, ((y >>> 0) >>> 8) / 2 ** 24, ((z >>> 0) >>> 8) / 2 ** 24];
}

/* The outlines, as `shape_of` in the ground stage has them. */

/** Half as long and half as wide as the square is that a leaf is cut out of, beside half its length. */
function squareOf(outline: Outline): readonly [number, number] {
  switch (outline) {
    case 'lobes':
      return [1.12, 1.12];
    case 'a feather':
      return [1.5, 0.95];
    case 'a twig of needles':
      return [1.9, 1.25];
    case 'a fan':
      return [1.35, 1.3];
    default:
      return [1.25, 0.8];
  }
}

/** Whether a place on that square lies on the leaf: from its stalk at -1 to its tip at 1, and so far across. */
function isOnLeaf(sort: Outline, along: number, across: number): boolean {
  if (sort === 'a blade') return isOnBlade(along, Math.abs(across));
  if (sort === 'lobes') return isOnLobes(along, across);
  return sort === 'a feather' ? isOnFeather(along, Math.abs(across)) : insideOf(sort, [along, across]) >= 0;
}

function isOnBlade(at: number, across: number): boolean {
  const along = 0.5 + 0.5 * at;
  return across <= (along * (1 - along) * 4) ** 0.7 * (1.12 - 0.35 * along);
}

function isOnLobes(at: number, across: number): boolean {
  const turn = Math.atan2(across, at + 0.35);
  const lobe = turn / 1.15;
  const nearest = Math.min(2, Math.max(-2, Math.round(lobe)));
  const narrow = mix(1, 0.5, smooth(0.02, 0.5, Math.abs(lobe - nearest)));
  const reach = mix(1.3, 0.72, Math.abs(nearest) / 2) * narrow * (1 + 0.05 * Math.sin(38 * turn));
  return Math.hypot(at + 0.35, across) <= reach;
}

function isOnFeather(at: number, across: number): boolean {
  if (across <= 0.045 && Math.abs(at) <= 0.95) return true;
  const along = (0.5 + 0.5 * at) * 6 - 1.6 * across;
  const cell = Math.floor(along);
  if (cell < 0 || cell >= 5) return false;
  const out = across / (1 - (0.35 * Math.abs(cell - 2)) / 2);
  return Math.abs(along - cell - 0.5) <= 0.46 * Math.max(out * (1 - out) * 4, 0) ** 0.6;
}

function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

function smooth(from: number, to: number, at: number): number {
  const share = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

function ofLength1([x, y, z]: Corner): Corner {
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
}
