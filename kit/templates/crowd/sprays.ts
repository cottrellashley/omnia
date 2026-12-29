import { type Growth, growthIn } from '../../looks/plants.ts';
import type { Strip } from './leaves.ts';
import { type Corner, crossed } from './shapes.ts';

/*
 * Where the leaves and the stalks are of all crowns that do not lie in clumps: palms, ferns, grass, moss, trees that fork.
 * The chip has the same rule in `kit/shaders/sprays.wgsl`, line by line, and a test holds the two against each other.
 *
 * Every length is counted in half the width of the crown, from its middle, to the right, ahead and up. A leaf has a true
 * size, a true direction and two sides, so it looks the same in the picture of a crown and close by.
 */

/** A leaf by itself. */
export interface LeafOfSpray {
  readonly place: Corner;
  /** Which way it points, and which way it looks. Both are 1 long, and at right angles. */
  readonly points: Corner;
  readonly faces: Corner;
  /** Half as long and half as wide as it is. */
  readonly half: readonly [long: number, wide: number];
  /** How light it is beside the others, and how much of the sky it sees. */
  readonly light: number;
  readonly open: number;
}

/** A stalk or a limb. The last ones of a limb end round. */
export interface Stalk extends Strip {
  readonly isRound: boolean;
}

const ROUND = 6.283_185_3;
/** Each stalk turns so far on from the one before it. So no two lie above each other. */
const GOLDEN = 2.399_963_2;

/** The stalks of a picture, the first one first. One that is not there has no width. */
export function stalksOf(picture: number): readonly Stalk[] {
  const growth = growthIn(picture);
  if (growth.lies === 'in clumps' || growth.lies === 'on a cushion') return [];
  return Array.from({ length: growth.stalks }, (_, which) => stalkOf(picture, which, growth));
}

/** The leaves of a picture. Not every number has one. */
export function* leavesOf(picture: number): Generator<LeafOfSpray> {
  const growth = growthIn(picture);
  for (let which = 0; which < growth.stalks * growth.leaves; which += 1) {
    const leaf = leafOfSpray(picture, which, growth);
    if (leaf) yield leaf;
  }
}

function stalkOf(crown: number, which: number, growth: Growth): Stalk {
  if (growth.lies === 'on ribs') return limbOf(crown, which, growth);
  if (growth.forks[0] > 0) return forkOf(crown, which, growth);
  const dice = strewn(crown, which, 51);
  const first = strewn(crown, 0, 52)[0];
  let old = (which + 0.5) / growth.stalks;
  let turn = GOLDEN * which + ROUND * first;
  let aside = growth.spread;
  if (growth.whorl > 0) {
    const tier = Math.floor(which / growth.whorl);
    old = (tier + 0.5) / (growth.stalks / growth.whorl);
    turn = ROUND * (((which % growth.whorl) + 0.5 * (tier % 2) + 0.24 * dice[0]) / growth.whorl + first);
  }
  if (growth.lies === 'as blades') {
    // The further out a blade stands, the further it leans out.
    old = dice[0];
    aside *= Math.sqrt(old);
  }
  const rise = mix(growth.rises[0], growth.rises[1], old) + 0.16 * (dice[1] - 0.5);
  const long = mix(growth.long[0], growth.long[1], old) * mix(0.9, 1.06, dice[2]);
  const flat: Corner = [Math.cos(turn), Math.sin(turn), 0];
  const up = mix(growth.starts[0], growth.starts[1], old);
  const starts: Corner = [flat[0] * aside, flat[1] * aside, up];
  const goes: Corner = [Math.cos(rise) * flat[0], Math.cos(rise) * flat[1], Math.sin(rise)];
  const sinks = mix(growth.sags[0], growth.sags[1], old) * long;
  return {
    starts,
    bends: each((axis) => starts[axis] + 0.5 * long * goes[axis]),
    ends: each((axis) => starts[axis] + long * goes[axis] - (axis === 2 ? sinks : 0)),
    wide: growth.lies === 'as blades' ? [0, 0] : growth.stalk,
    isRound: false,
  };
}

/** A stalk that forks again and again. The first of a tree is 1, and the two that leave a stalk have twice its number, and one more. */
function forkOf(crown: number, which: number, growth: Growth): Stalk {
  const [levels] = growth.forks;
  const each1 = 2 ** levels - 1;
  const tree = Math.floor(which / each1);
  const trees = growth.stalks / each1;
  const own = (which % each1) + 1;
  const level = Math.floor(Math.log2(own));
  const root = strewn(crown, tree, 54);
  const turn = trees > 2 ? GOLDEN * tree + root[0] : ROUND * (tree / trees + 0.12 * root[0]);
  const aside = growth.spread * Math.sqrt((tree + 0.5) / trees);
  const at = GOLDEN * tree;
  let starts: Corner = [aside * Math.cos(at), aside * Math.sin(at), growth.starts[0]];
  const rise = mix(growth.rises[0], growth.rises[1], root[1]);
  let goes: Corner = [Math.cos(rise) * Math.cos(turn), Math.cos(rise) * Math.sin(turn), Math.sin(rise)];
  // The plane in which a stalk forks turns a quarter round from one fork to the next.
  let across: Corner = [-Math.sin(turn), Math.cos(turn), 0];
  let long = mix(growth.long[0], growth.long[1], root[2]);
  let heads = goes;
  let ends = starts;
  for (let depth = 0; depth <= level; depth += 1) {
    const number = own >> (level - depth);
    const dice = strewn(crown, tree * 64 + number, 55);
    heads = goes;
    if (depth > 0) {
      starts = ends;
      const leans = ((number & 1) * 2 - 1) * mix(0.3, 0.52, dice[0]);
      const before = goes;
      goes = ofLength1(each((axis) => Math.cos(leans) * before[axis] + Math.sin(leans) * across[axis]));
      across = ofLength1(crossed(before, across));
      across = ofLength1(
        each((axis) => across[axis] + 0.5 * (dice[1] - 0.5) * before[axis] - dot(across, goes) * goes[axis]),
      );
      long *= mix(0.72, 0.86, dice[2]);
    }
    ends = each((axis) => starts[axis] + long * goes[axis]);
  }
  const rises = -growth.sags[0] * long;
  const thinner = (growth.stalk[1] / growth.stalk[0]) ** level;
  return {
    starts,
    // It leaves its stalk the way that this went, and comes to its own way from there.
    bends: each((axis) => starts[axis] + 0.4 * long * (0.6 * heads[axis] + 0.4 * goes[axis])),
    ends: [ends[0], ends[1], ends[2] + rises],
    wide: [growth.stalk[0] * thinner, growth.stalk[1] * thinner],
    isRound: false,
  };
}

/** The limbs of what has thick ones: one that stands in the middle, and arms that leave it and turn up. */
function limbOf(crown: number, which: number, growth: Growth): Stalk {
  const { tall, stalk } = growth;
  const top = mix(0.9, 0.98, strewn(crown, 0, 56)[0]) * tall;
  if (which === 0) {
    return {
      starts: [0, 0, -tall],
      bends: [0, 0, 0.5 * (top - tall)],
      ends: [0, 0, top],
      wide: stalk,
      isRound: true,
    };
  }
  const arm = Math.floor((which - 1) / 2);
  const isUpper = which % 2 === 0;
  const [dice, more] = [strewn(crown, arm, 57), strewn(crown, arm, 58)];
  const turn = GOLDEN * arm + ROUND * strewn(crown, 0, 52)[0];
  // The first picture has all its arms, and the next one has a few.
  const isThere = arm < (crown % 2 === 0 ? 4 : 2);
  const reach = mix(0.52, 0.76, dice[0]);
  const leaves = mix(-0.35, 0.18, dice[1]) * tall;
  const elbow: Corner = [reach * Math.cos(turn), reach * Math.sin(turn), leaves + 0.06];
  const over: Corner = [elbow[0], elbow[1], leaves + 0.5];
  const wide = 0.72 * stalk[1] * (isThere ? 1 : 0);
  if (!isUpper)
    return { starts: [0, 0, leaves], bends: elbow, ends: over, wide: [0.8 * wide, wide], isRound: false };
  const ends: Corner = [
    over[0],
    over[1],
    Math.min(over[2] + mix(0.4, 1.1, more[0]) * 0.4 * tall, 0.92 * top),
  ];
  return {
    starts: over,
    bends: each((axis) => 0.5 * (over[axis] + ends[axis])),
    ends,
    wide: [wide, 0.94 * wide],
    isRound: true,
  };
}

function leafOfSpray(crown: number, which: number, growth: Growth): LeafOfSpray | undefined {
  if (growth.lies === 'on a cushion') return starOf(crown, which, growth);
  const own = which % growth.leaves;
  const of = Math.floor(which / growth.leaves);
  const [levels, bareLevels] = growth.forks;
  if (levels > 0) {
    const level = Math.floor(Math.log2((of % (2 ** levels - 1)) + 1));
    if (level < bareLevels) return undefined;
  }
  const strip = stalkOf(crown, of, growth);
  const dice = strewn(crown, which, 61);
  const more = strewn(crown, which, 62);
  const ofStalk = strewn(crown, of, 63);
  if (growth.lies === 'on ribs') return onRib(strip, own, growth, dice);
  if (growth.lies === 'as blades') return ofBlade(strip, own, growth, ofStalk);
  if (growth.lies === 'at ends') {
    const points = ofLength1(heads(strip, 1));
    const half = [growth.leaf[0] * mix(0.8, 1.1, dice[0]), growth.leaf[1] * mix(0.8, 1.1, dice[0])] as const;
    const place: Corner = each((axis) => strip.ends[axis] + 0.8 * half[0] * points[axis]);
    // What is round looks at everybody.
    const faces = atRightAngles([0, -Math.SQRT1_2, Math.SQRT1_2], points);
    return { place, points, faces, half, light: mix(0.8, 1.2, dice[1]), open: 1 };
  }
  const isPair = growth.lies === 'in pairs';
  const together = isPair ? 2 : Math.max(growth.rings, 1);
  const [rows, row] = [growth.leaves / together, Math.floor(own / together)];
  const share = (row + 0.5 + (growth.rings > 0 ? 0 : 0.4) * (dice[0] - 0.5)) / rows;
  const at = mix(growth.bare, 1, share);
  const ahead = ofLength1(heads(strip, at));
  const goes = way(strip.starts, strip.ends);
  const aside = atRightAngles(ofLength1([goes[1], -goes[0], 0.0001]), ahead);
  const over = crossed(aside, ahead);
  const leans = mix(growth.leans[0], growth.leans[1], share) + 0.12 * (dice[1] - 0.5);
  const round = growth.rings > 0 ? ROUND * ((own % together) / together) + 0.7 * row : GOLDEN * own;
  const lifts = isPair ? growth.lifts + 0.22 * (dice[2] - 0.5) : round + ROUND * ofStalk[1];
  const side = isPair ? 1 - 2 * (own % 2) : 1;
  const out: Corner = each((axis) => side * Math.cos(lifts) * aside[axis] + Math.sin(lifts) * over[axis]);
  const points = each((axis) => Math.cos(leans) * ahead[axis] + Math.sin(leans) * out[axis]);
  const size = tapered(growth.tapers, share);
  const longest = Math.min(growth.leaf[0], 0.45 * Math.hypot(...goes));
  const half = [longest * size * mix(0.9, 1.06, more[0]), growth.leaf[1] * mix(1, size, 0.6)] as const;
  const from = along(strip, at);
  const thick = isPair ? 0 : mix(strip.wide[0], strip.wide[1], at);
  const place: Corner = each((axis) => from[axis] + thick * out[axis] + half[0] * points[axis]);
  // One of a pair lies in the plane of the whole spray, and is rolled a little. One of a round looks out and ahead.
  const level = isPair
    ? ofLength1(each((axis) => side * crossed(out, ahead)[axis]))
    : each((axis) => Math.cos(leans) * out[axis] - Math.sin(leans) * ahead[axis]);
  const faces = rolled(level, points, (more[1] - 0.5) * (isPair ? 0.7 : 0.9));
  const light = mix(0.86, 1.14, ofStalk[2]) * mix(0.82, 1.2, more[2]);
  return { place, points, faces, half, light, open: openAt(place, growth) };
}

/** One of the pieces of a blade of grass. Each is a little narrower than the one before. */
function ofBlade(strip: Strip, own: number, growth: Growth, dice: Corner): LeafOfSpray {
  const [begins, ends] = [along(strip, own / growth.leaves), along(strip, (own + 1) / growth.leaves)];
  const goes = way(begins, ends);
  const long = Math.hypot(...goes);
  const points = ofLength1(goes);
  const all = way(strip.starts, strip.ends);
  const over = ofLength1(crossed([all[1], -all[0], 0.0001], points));
  const place: Corner = each((axis) => 0.5 * (begins[axis] + ends[axis]));
  const half = [0.53 * long, growth.leaf[1] * mix(0.75, 1.2, dice[0]) * NARROWER ** own] as const;
  return {
    place,
    points,
    faces: rolled(over, points, 2.2 * (dice[1] - 0.5)),
    half,
    light: mix(0.72, 1.28, dice[2]) * mix(0.8, 1.14, own / growth.leaves),
    open: mix(openAt(place, growth), 1, 0.35),
  };
}

/** Each piece of a blade is so much narrower at its end than where it begins. */
const NARROWER = 0.83;

/** How far the stars of a cushion lean toward the eye. */
const LEANS = 0.35;
/** Three waves run over a cushion, each another way. Together they make its hills. */
const HILLS = [
  [8.3, 3.4, 4.4],
  [-2.1, 9.2, -6.1],
  [5.2, -6.7, -3.9],
] as const;

/** One of the stars of a cushion. They lie all over a dome that is not quite even. */
function starOf(crown: number, which: number, growth: Growth): LeafOfSpray {
  const [dice, more] = [strewn(crown, which, 61), strewn(crown, which, 62)];
  const up = 1 - (1.04 * (which + 0.5)) / growth.leaves;
  const flat = Math.sqrt(Math.max(1 - up * up, 0));
  const turn = GOLDEN * which;
  const out: Corner = [flat * Math.cos(turn), flat * Math.sin(turn), up];
  const waves = HILLS.map((wave, nth) => {
    const along = wave[0] * out[0] + wave[1] * out[1] + wave[2] * out[2];
    return along + ([0, 1.7, 4.1][nth] as number) * (1 + (crown % 2));
  });
  const hill = waves.reduce((sum, wave) => sum + Math.sin(wave), 0) / 3;
  const far = 0.94 * (1 + 0.05 * hill) * mix(0.96, 1.01, dice[0]);
  const place: Corner = [far * out[0], far * out[1], far * out[2] * growth.tall];
  const looks = ofLength1([out[0], out[1], out[2] / growth.tall]);
  // At its rim they lean toward the eye a little, or one would see through between them there.
  const toEye = each((axis) => {
    const steep = HILLS.reduce((sum, wave, nth) => sum + Math.cos(waves[nth] as number) * wave[axis], 0);
    return ([0, -LEANS, LEANS][axis] as number) - 0.04 * steep;
  });
  const faces = ofLength1(each((axis) => looks[axis] + toEye[axis] + 0.5 * (more[axis] - 0.5)));
  const spin = ROUND * dice[1];
  // At right angles to where they face. No star faces the ground, so nothing here is divided by next to nothing.
  const share = faces[0] / (1 + faces[2]);
  const one: Corner = [1 - share * faces[0], -share * faces[1], -share * (faces[2] + 1)];
  const other = crossed(faces, one);
  const points = each((axis) => Math.cos(spin) * one[axis] + Math.sin(spin) * other[axis]);
  const size = mix(0.7, 1.12, dice[2]);
  return {
    place,
    points,
    faces,
    half: [growth.leaf[0] * size, growth.leaf[1] * size],
    light: mix(0.75, 1.25, more[2]) * mix(0.55, 1.3, Math.min(1, Math.max(0, 0.5 + 0.8 * hill))),
    open: mix(0.55, 1, Math.min(1, Math.max(0, 1.3 * up + 0.2))),
  };
}

/** So many ribs a thick limb has all round, and the way that says where the first one is. One of them looks at the eye. */
const RIBS = 16;
const FIRST_RIB: Corner = [0.55557, 0.83147, 0.02];

/** The spines of a thick limb. They stand on its ribs, one bunch above the other. */
function onRib(strip: Stalk, own: number, growth: Growth, dice: Corner): LeafOfSpray | undefined {
  if (strip.wide[0] === 0) return undefined;
  const [rib, high] = [own % RIBS, Math.floor(own / RIBS)];
  // They stand as far apart on a short limb as on the longest one.
  const long = Math.hypot(...way(strip.starts, strip.ends));
  const rows = Math.max(Math.round((Math.floor(growth.leaves / RIBS) * long) / (2 * growth.tall)), 2);
  if (high >= rows) return undefined;
  const share = (high + 0.5 * (rib % 2) + 1) / (rows + 1);
  const ahead = ofLength1(heads(strip, share));
  const aside = ofLength1(crossed(ahead, FIRST_RIB));
  const over = crossed(aside, ahead);
  const turn = (ROUND * (rib + 0.5)) / RIBS;
  const out: Corner = each((axis) => Math.cos(turn) * aside[axis] + Math.sin(turn) * over[axis]);
  // Where the limb ends round they stand closer to its middle.
  const wide = mix(strip.wide[0], strip.wide[1], share);
  const left = (1 - share) * long;
  const inside = strip.isRound && left < wide ? Math.sqrt(1 - (1 - left / wide) ** 2) : 1;
  const from = along(strip, share);
  const place: Corner = each((axis) => from[axis] + 1.03 * wide * inside * out[axis]);
  const size = mix(0.8, 1.15, dice[0]);
  return {
    place,
    points: ahead,
    faces: out,
    half: [growth.leaf[0] * size, growth.leaf[1] * size],
    light: mix(0.8, 1.2, dice[1]),
    open: 1,
  };
}

/** How long the leaves of a stalk are there, beside the longest. */
function tapered([first, last]: Growth['tapers'], share: number): number {
  const rest = Math.min(1, Math.max(0, (share - 0.4) / 0.6));
  return mix(first, 1, smooth(0, 0.4, share)) * mix(1, last, rest * rest);
}

/** How much of the sky a leaf sees. Those by the stem have all others over them. */
function openAt([x, y, z]: Corner, { tall }: Growth): number {
  const deep = Math.hypot(x, y, z / tall);
  const over = Math.min(1, Math.max(0, 0.65 + (0.6 * z) / tall));
  return Math.min(1, Math.max(0.3, 0.12 + 1.15 * deep)) * mix(0.68, 1, over);
}

/** Turns a way round another one that is 1 long and at right angles to it. */
function rolled(out: Corner, round: Corner, turn: number): Corner {
  const other = crossed(round, out);
  return each((axis) => Math.cos(turn) * out[axis] + Math.sin(turn) * other[axis]);
}

/** What of a way lies at right angles to another one, 1 long. */
function atRightAngles(of: Corner, to: Corner): Corner {
  const much = dot(of, to);
  return ofLength1(each((axis) => of[axis] - much * to[axis]));
}

/** Where a strip is after so much of its way, from 0 to 1, and which way it goes there. */
export function along({ starts, bends, ends }: Strip, share: number): Corner {
  return each((axis) => {
    return mix(mix(starts[axis], bends[axis], share), mix(bends[axis], ends[axis], share), share);
  });
}

export function heads({ starts, bends, ends }: Strip, share: number): Corner {
  return each((axis) => mix(bends[axis] - starts[axis], ends[axis] - bends[axis], share));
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

function ofLength1([x, y, z]: Corner): Corner {
  const long = Math.max(Math.hypot(x, y, z), 1e-9);
  return [x / long, y / long, z / long];
}

function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

function smooth(from: number, to: number, at: number): number {
  const share = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return share * share * (3 - 2 * share);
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
