import type { ExactDate } from '../../../contract/time/dates.ts';
import { sortOfCrowd } from '../../looks/crowds.ts';
import type { NameOfPart } from '../../looks/parts.ts';
import { PLANTS, type Plant } from '../../looks/plants.ts';
import { chanceOfTree, PLACE } from './chip.ts';
import { crownOf, metInCrown } from './crowns.ts';
import { type GoerThere, type Ground, goersOn, shareOfDay } from './goers.ts';
import { type CloseShape, closeShapeOf, reachOf } from './models.ts';
import type { Stretch, TreeStood } from './packed.ts';
import { type Corner, crossed, type Face, from, type Limb, outOf } from './shapes.ts';

/*
 * What of a crowd a line of sight meets first: a leaf, the bark of a stem, or a face of a car, a boat, a lamp or somebody on
 * foot. Whoever goes in there on the way down comes into what that is made of.
 *
 * Everything is told from the place of a stay, in metres: to the right of the way that it faces, ahead, and up. Pictures
 * from so close by have no depth, so the eye lies as far off as one likes along the line.
 */

/** A line of sight. */
export interface Glance {
  /** A place on it, and the way along it to the eye. That way is 1 long, and so is the next. */
  readonly at: Corner;
  readonly toEye: Corner;
  /** Which way lies to the right in the picture. */
  readonly right: Corner;
}

/** What else it takes to know where everybody is. */
export interface About {
  /** What they are, by their place in CROWDS. */
  readonly look: number;
  /** The row of their stay in the table of its page. */
  readonly row: number;
  /** How large the ball is that they stand on, in metres. The ground falls away to every side. */
  readonly radius: number;
  readonly date: ExactDate;
  /** Whoever goes faster than this, in metres a second, is gone before anybody has come near, and is not met. */
  readonly fastest: number;
  /** How many leaves the trees have there at that time of the year, from 0 to 1. Without it they have all of them. */
  readonly year?: { readonly leaves: number } | undefined;
}

export interface MetInCrowd {
  /** How far it lies from the place on the line, toward the eye, in metres. */
  readonly nearer: number;
  readonly part: NameOfPart;
  /** The way out of its surface. It is 1 long. */
  readonly out: Corner;
}

/** What of some trees, or of all that stand or go along a stretch, a line of sight meets first. */
export function metOf(
  some: readonly TreeStood[] | Stretch,
  about: About,
  glance: Glance,
): MetInCrowd | undefined {
  const met = 'files' in some ? goersMet(some, about, glance) : treesMet(some, about, glance);
  return met.toSorted((one, other) => other.nearer - one.nearer)[0];
}

/** What a look is, if it is a plant. */
function plantOf(look: number): Plant | undefined {
  const name = sortOfCrowd(look)?.name;
  return PLANTS.find((plant) => plant.name === name);
}

/** How a tree stands is told by `grown_of` in `kit/shaders/trees.wgsl`. */
function treesMet(
  trees: readonly TreeStood[],
  { look, row, radius, year }: About,
  { at, toEye, right }: Glance,
): readonly MetInCrowd[] {
  const plant = plantOf(look);
  if (!plant) return [];
  const top = crossed(toEye, right);
  const seen = (way: Corner): Corner => [dot(way, right), dot(way, top), dot(way, toEye)];
  const { crown: shares, middle: lies, stem } = plant.stands;
  return trees.flatMap((tree): MetInCrowd[] => {
    const { high, wide } = tree;
    const [place, up] = [[onStep(tree.at[0]), onStep(tree.at[1])] as const, onStep(tree.up)];
    const half = wide / 2;
    const halfHigh = Math.min(shares[2] * half, Math.max(shares[1] * half, shares[0] * high));
    const crownAt = Math.max(high - lies[0] * halfHigh, lies[1] * half);
    const foot: Corner = [place[0] - at[0], place[1] - at[1], up - fallen(place, radius) - at[2]];
    const over = (up: number): Corner => seen([foot[0], foot[1], foot[2] + up]);
    const middle = over(crownAt);
    const met = stemMet([over(0), over(crownAt + stem * halfHigh)], half, plant, toEye);
    // A crown is longer than wide to whoever sees it aslant.
    const long = Math.hypot((halfHigh / half) * Math.hypot(toEye[0], toEye[1]), toEye[2]);
    const own = crownOf(chanceOfTree(row, tree), plant, year?.leaves);
    const crown = metInCrown(own, [-middle[0] / half, -middle[1] / half], long);
    if (!crown) return met;
    const out = outOfAxes([right, top, toEye], ofLength1(crossed(...crown.along)));
    const part = crown.part === 'leaf' ? plant.part : plant.wood;
    return [...met, { nearer: middle[2] + half * crown.toward, part, out }];
  });
}

/** The chip has the places of plants in steps, and low ones stand between those. */
function onStep(length: number): number {
  return Math.round(length / PLACE) * PLACE;
}

/**
 * The stem is a round pole that gets thinner from its roots up into the crown, by `stem` of the ground stage. Its two ends
 * are told as the eye sees them, from the place on the line.
 */
function stemMet(
  [begins, ends]: readonly [Corner, Corner],
  half: number,
  { stands: { thick, foot, top } }: Plant,
  toEye: Corner,
): MetInCrowd[] {
  if (thick === 0) return [];
  const place = -begins[1] / (ends[1] - begins[1]);
  if (!(place <= 1)) return [];
  const share = Math.max(place, 0);
  const more =
    share < 0.07 ? foot + ((1.1 - foot) * share) / 0.07 : 1.1 + ((top - 1.1) * (share - 0.07)) / 0.93;
  const wide = thick * half * more;
  const across = -begins[0] / wide;
  if (Math.abs(across) > 1) return [];
  const deep = Math.sqrt(1 - across * across);
  // The front of its foot is seen below the middle of that, and is as round as the pole.
  if (place < 0 && begins[1] > deep * wide * toEye[2]) return [];
  const [x, y] = ofLength1([toEye[0], toEye[1], 0]);
  return [
    {
      nearer: begins[2] + share * (ends[2] - begins[2]) + wide,
      part: 'bark',
      out: [deep * x - across * y, deep * y + across * x, 0],
    },
  ];
}

function goersMet(
  stretch: Stretch,
  { look, date, radius, fastest }: About,
  { at, toEye }: Glance,
): readonly MetInCrowd[] {
  const sort = sortOfCrowd(look);
  if (!sort || sort.measures === 'its own') return [];
  const [aside, high] = reachOf(look);
  const ups = stretch.corners.map(({ up }) => up);
  const heights = [Math.min(...ups) - DEEP, Math.max(...ups) + high] as const;
  const ground = groundUnder(at, toEye, heights, aside);
  return goersOn(stretch, sort.measures, shareOfDay(date), ground).flatMap((goer): MetInCrowd[] => {
    const { foot, axes, speed, chance } = goer;
    const shape = closeShapeOf(look, chance);
    if (speed > fastest || !shape) return [];
    const rest: Corner = [at[0] - foot[0], at[1] - foot[1], at[2] - foot[2] + fallen(foot, radius)];
    // Its axes are as long as it has come out, all three alike.
    const much = dot(axes[2], axes[2]);
    const own = (way: Corner): Corner => {
      return [dot(way, axes[0]) / much, dot(way, axes[1]) / much, dot(way, axes[2]) / much];
    };
    const line = { at: own(rest), toEye: own(toEye) };
    if (!comesNear(line, shape)) return [];
    const met = faceMet(posed(shape.faces, shape.high, goer), line);
    if (!met) return [];
    const { part = isPane(met.face) ? 'pane' : 'paint' } = met.face;
    return [{ nearer: met.nearer, part, out: ofLength1(outOfAxes(axes, met.out)) }];
  });
}

/** Nothing reaches further under its own ground than so many metres. That is a boat, and the ground its water. */
const DEEP = 1;

type Line = Pick<Glance, 'at' | 'toEye'>;

function isPane({ paint }: Face): boolean {
  return paint === 'glass' || paint === 'white lamp' || paint === 'red lamp';
}

/** The ground under a line between two heights, with so many metres more to every side. */
function groundUnder(at: Corner, toEye: Corner, heights: readonly [number, number], more: number): Ground {
  const [low, high] = heights.map((up) => (up - at[2]) / toEye[2]) as [number, number];
  const reach = (axis: 0 | 1) => {
    const ends = [at[axis] + low * toEye[axis], at[axis] + high * toEye[axis]] as const;
    return [Math.min(...ends) - more, Math.max(...ends) + more] as const;
  };
  return [...reach(0), ...reach(1)];
}

/** Whether a line passes through the block that a shape fills. It is told by the axes of whoever has that shape. */
function comesNear({ at, toEye }: Line, { from, to }: CloseShape): boolean {
  let enters = Number.NEGATIVE_INFINITY;
  let leaves = Number.POSITIVE_INFINITY;
  for (const axis of [0, 1, 2] as const) {
    // A line that runs along two sides comes to them infinitely far away, or never leaves them.
    const way = toEye[axis] || 1e-12;
    const [one, other] = [(from[axis] - at[axis]) / way, (to[axis] - at[axis]) / way];
    enters = Math.max(enters, Math.min(one, other));
    leaves = Math.min(leaves, Math.max(one, other));
  }
  return enters <= leaves;
}

/** The faces of a shape as somebody has them at a moment, by `corner_of_goer` in `kit/shaders/files.wgsl`. */
export function posed(
  faces: readonly Face[],
  high: number,
  { behind, speed }: Pick<GoerThere, 'behind' | 'speed'>,
): readonly Face[] {
  if (high === 1 && faces.every(({ limb }) => limb === undefined)) return faces;
  return faces.map((face) => {
    const { limb } = face;
    if (limb === undefined || speed === 0) {
      return high === 1 ? face : { ...face, corners: fourOf(face, ([x, y, z]) => [x, y, z * high]) };
    }
    const { round, joint, bend, swings, isLater } = LIMBS[limb];
    const turn = (behind / round) * 2 * Math.PI + (isLater ? Math.PI : 0);
    const isArm = joint === SHOULDER;
    const bent = isArm ? 0.35 + 0.3 * Math.sin(turn) : -0.9 * Math.max(Math.cos(turn), 0);
    const corners = fourOf(face, ([right, ahead, up]) => {
      const past = Math.max(bend - up, 0);
      const swung = Math.sin(turn) * swings * Math.max(joint - up, 0);
      return [right, ahead + swung + Math.sin(bent) * past, (up + (1 - Math.cos(bent)) * past) * high];
    });
    return { ...face, corners };
  });
}

function fourOf({ corners }: Face, place: (corner: Corner) => Corner): Face['corners'] {
  return corners.map(place) as unknown as Face['corners'];
}

/**
 * How each limb swings: how far its owner goes in one round of it, how high its joint is and how high it bends, all in
 * metres, how far it swings for each metre under the joint, and whether it is half a round behind the first one.
 */
interface Swing {
  readonly round: number;
  readonly joint: number;
  readonly bend: number;
  readonly swings: number;
  readonly isLater: boolean;
}

const SHOULDER = 1.36;
const LEG = { round: 1.4, joint: 0.84, bend: 0.46, swings: 0.4 };
const ARM = { round: 1.4, joint: SHOULDER, bend: 1.08, swings: 0.34 };
const PAIR = { round: 2, joint: 1.02, bend: 0.52, swings: 0.42 };
const LIMBS: Readonly<Record<Limb, Swing>> = {
  'left leg': { ...LEG, isLater: false },
  'right leg': { ...LEG, isLater: true },
  'left arm': { ...ARM, isLater: true },
  'right arm': { ...ARM, isLater: false },
  'first pair': { ...PAIR, isLater: false },
  'second pair': { ...PAIR, isLater: true },
};

/** The first face that a line meets from its outer side, and the way out of it. */
function faceMet(
  faces: readonly Face[],
  { at, toEye }: Line,
): { readonly nearer: number; readonly out: Corner; readonly face: Face } | undefined {
  let first: { readonly nearer: number; readonly out: Corner; readonly face: Face } | undefined;
  for (const face of faces) {
    const [one, two, three, four] = face.corners;
    // The chip draws each face as two triangles.
    for (const [a, b, c] of [
      [one, two, three],
      [one, three, four],
    ] as const) {
      const out = crossed(from(a, b), from(a, c));
      const toward = dot(out, toEye);
      if (toward <= 0) continue;
      const nearer = dot(out, from(at, a)) / toward;
      if (first && first.nearer >= nearer) continue;
      const place: Corner = [at[0] + nearer * toEye[0], at[1] + nearer * toEye[1], at[2] + nearer * toEye[2]];
      if (isLeftOf(a, b, place, out) && isLeftOf(b, c, place, out) && isLeftOf(c, a, place, out)) {
        first = { nearer, out: ofLength1(outOf(face.corners)), face };
      }
    }
  }
  return first;
}

/** Whether a place lies to the left of a side, or on it, for whoever looks at the face. */
function isLeftOf(begins: Corner, ends: Corner, place: Corner, out: Corner): boolean {
  return dot(crossed(from(begins, ends), from(begins, place)), out) >= 0;
}

/** How far the ground has fallen away so far from the place of a stay. */
function fallen([right, ahead]: readonly [number, number, ...(readonly number[])], radius: number): number {
  return (right * right + ahead * ahead) / (2 * radius);
}

/** A way that is told along three axes, along those that the axes are told by. */
function outOfAxes([x, y, z]: readonly [Corner, Corner, Corner], [a, b, c]: Corner): Corner {
  return [a * x[0] + b * y[0] + c * z[0], a * x[1] + b * y[1] + c * z[1], a * x[2] + b * y[2] + c * z[2]];
}

function dot([a, b, c]: Corner, [d, e, f]: Corner): number {
  return a * d + b * e + c * f;
}

function ofLength1([x, y, z]: Corner): Corner {
  const long = Math.max(Math.hypot(x, y, z), 1e-9);
  return [x / long, y / long, z / long];
}
