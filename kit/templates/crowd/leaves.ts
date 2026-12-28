import { type Corner, crossed } from './shapes.ts';

/*
 * Which leaf of a crown a line of sight meets. The chip draws the leaves by the rule in `kit/shaders/leaves.wgsl`, and
 * `keep` in `kit/shaders/crowns.wgsl` picks out those that show from outside. Here stands the same rule once more, for
 * whoever has to know what lies in the middle of a picture without asking the chip. A test holds the two against each other.
 *
 * A place in a crown is told as the eye sees it: to the right, up in the picture, and toward the eye. All lengths are
 * counted in half the width of the crown, from its middle.
 */

/** So many clumps a crown has, so many leaves each of them, and so many branches lead into it. */
const [CLUMPS, LEAVES, BRANCHES] = [112, 240, 14];
/** Half as long and half as wide as a leaf is, as the picture of a crown has it. */
const LEAF = [0.021, 0.013] as const;
/** How many pictures of round crowns there are, and of those that run to a point. The pointed ones come last. */
const [ROUND_ONES, POINTED_ONES] = [10, 2];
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

/** Which crown a tree has, whether it is seen in a mirror, and which sort of leaf it has. */
export interface CrownOfTree {
  readonly crown: number;
  readonly isMirrored: boolean;
  readonly leaf: 0 | 1 | 2;
}

/** The crown of a tree, out of the number that it has by chance. */
export function crownOf(chance: number, isPointed: boolean): CrownOfTree {
  const picture = chance >>> 24;
  return {
    crown: isPointed ? ROUND_ONES + (picture % POINTED_ONES) : picture % ROUND_ONES,
    isMirrored: chance % 2 === 1,
    leaf: ((chance >>> 9) % 3) as 0 | 1 | 2,
  };
}

/** The first leaf or branch that shows at a place of a crown, or nothing where one sees through it. */
export function metInCrown(
  { crown, isMirrored, leaf }: CrownOfTree,
  [right, up]: readonly [number, number],
): MetInCrown | undefined {
  if (Math.max(Math.abs(right), Math.abs(up)) > REACHES + 2 * LEAF[0]) return undefined;
  const at = [isMirrored ? -right : right, up] as const;
  const [long, wide] = SQUARES[leaf];
  const front = leavesNear(crown, at, LEAF[0] * Math.hypot(long, wide))
    .flatMap((near) => coverOf(near, at, leaf, isMirrored) ?? [])
    .sort((one, other) => other.toward - one.toward)
    // It takes a while to find out whether a leaf is drawn, so that is asked of the foremost one first.
    .find(({ near }) => showsFromOutside(crown, near));
  const wood = woodAt(crown, at);
  if (front && front.toward > wood) {
    const [one, other] = front.along;
    return {
      part: 'leaf',
      toward: front.toward,
      along: isMirrored ? [mirrored(other), mirrored(one)] : front.along,
    };
  }
  if (wood > NOTHING) return { part: 'bark', toward: wood, along: ACROSS };
  const painted = frontAt(crown, [at[0] / SMALLER, at[1] / SMALLER]);
  return painted > NOTHING ? { part: 'leaf', toward: painted - DEEPER, along: ACROSS } : undefined;
}

/** Behind the leaves that are drawn one by one there is still the picture of the crown, a little smaller and deep in it. */
const [SMALLER, DEEPER] = [0.94, 0.22];

const NOTHING = Number.NEGATIVE_INFINITY;
const ACROSS = [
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
}

/** What a leaf says of a place that it covers. It is cut out as its sort is, and leans its own way. */
function coverOf(
  near: LeafNear,
  [right, up]: readonly [number, number],
  sort: 0 | 1 | 2,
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
  const [long, wide] = SQUARES[sort].map((side) => side * LEAF[0]) as [number, number];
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

/**
 * How far toward the eye the foremost leaf or branch lies at a place, as the picture of the crown is painted. Every leaf is
 * a flat dab there that looks at the eye.
 */
export function frontAt(crown: number, [right, up]: readonly [number, number]): number {
  return leavesNear(crown, [right, up], Math.hypot(...LEAF)).reduce(
    (front, { middle, turned }) => {
      if (middle[2] <= front) return front;
      const [x, y, cos, sin] = [right - middle[0], up - middle[1], Math.cos(turned), Math.sin(turned)];
      const isUnder = Math.abs(x * cos + y * sin) <= LEAF[0] && Math.abs(y * cos - x * sin) <= LEAF[1];
      return isUnder ? middle[2] : front;
    },
    woodAt(crown, [right, up]),
  );
}

/**
 * How far toward the eye the foremost branch lies at a place. Each is a strip that leads from where the stem forks to the
 * middle of a clump, and gets thinner on the way.
 */
function woodAt(crown: number, [right, up]: readonly [number, number]): number {
  const [x, y, z] = asSeen([0, 0, -0.95]);
  return clumpsOf(crown)
    .slice(0, BRANCHES)
    .reduce((front, { seen }) => {
      const [ahead, above] = [seen[0] - x, seen[1] - y];
      const long = Math.hypot(ahead, above);
      const share = ((right - x) * ahead + (up - y) * above) / (long * long);
      const aside = Math.abs((up - y) * ahead - (right - x) * above) / long;
      const toward = mix(z, seen[2], share);
      const isUnder = share >= 0 && share <= 1 && aside <= mix(0.03, 0.006, share);
      return isUnder ? Math.max(front, toward) : front;
    }, NOTHING);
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
  for (let at = 0; at < LEAVES; at += 1) {
    const dice = strewn(crown, clump * LEAVES + at + BRANCHES, 11);
    const out = around(dice);
    // Most leaves of a clump lie on its outer side.
    const far = Math.sqrt(mix(0.25, 1.12, dice[2])) * size;
    const [right, ahead, up] = [1.15 * far * out[0], 1.15 * far * out[1], 0.75 * far * out[2]];
    places.set(asSeen([middle[0] + right, middle[1] + ahead, middle[2] + up]), 3 * at);
  }
  return places;
}

/** Which way a leaf looks, as the eye sees it, and which way it is long, as an angle in the picture. */
function lookOf(crown: number, which: number): Pick<LeafNear, 'faces' | 'turned'> {
  const { middle, size } = clumpsOf(crown)[Math.floor(which / LEAVES)] as Clump;
  const own = which + BRANCHES;
  const [dice, more, last] = [strewn(crown, own, 11), strewn(crown, own, 12), strewn(crown, own, 13)];
  const out = around(dice);
  const far = Math.sqrt(mix(0.25, 1.12, dice[2])) * size;
  const place = [1.15, 1.15, 0.75].map((wide, axis) => {
    return (middle[axis] as number) + (out[axis] as number) * far * wide;
  });
  const long = Math.max(Math.hypot(...place), 0.001);
  const looks = (axis: 0 | 1 | 2) => {
    return 0.42 * out[axis] + (0.38 * (place[axis] as number)) / long + 0.4 * (2 * more[axis] - 1);
  };
  return { faces: ofLength1(asSeen([looks(0), looks(1), looks(2) + 0.12])), turned: ROUND * last[0] };
}

interface Clump {
  /** Its middle, to the right, ahead and up, and as the eye sees it. */
  readonly middle: Corner;
  readonly seen: Corner;
  readonly size: number;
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
    if (crown >= ROUND_ONES) {
      // From the top down it gets wider.
      const down = Math.sqrt(dice[2]);
      const [turn, far] = [ROUND * more[0], 0.62 * down * mix(0.55, 1, more[1])];
      const middle = [far * Math.cos(turn), far * Math.sin(turn), 1 - 1.75 * down] as const;
      return { middle, seen: asSeen(middle), size: mix(0.07, 0.17, down) };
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
    return { middle, seen: asSeen(middle), size: mix(0.11, 0.25, more[0]) * (1.15 - 0.35 * far) };
  });
}

/** From right, ahead and up to right, up in the picture, and toward the eye, which looks down at 45 degrees. */
function asSeen([right, ahead, up]: Corner): Corner {
  return [right, Math.SQRT1_2 * (ahead + up), Math.SQRT1_2 * (up - ahead)];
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

/** Half as long and half as wide as the square is that a leaf of each sort is cut out of, beside half its length. */
const SQUARES = [
  [1.25, 0.8],
  [1.12, 1.12],
  [1.5, 0.95],
] as const;

/** Whether a place on that square lies on the leaf: from its stalk at -1 to its tip at 1, and so far across. */
function isOnLeaf(sort: 0 | 1 | 2, along: number, across: number): boolean {
  if (sort === 0) return isOnBlade(along, Math.abs(across));
  return sort === 1 ? isOnLobes(along, across) : isOnFeather(along, Math.abs(across));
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
