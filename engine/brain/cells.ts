import { type Fall, fallOf } from '../../contract/crowds.ts';
import type { Law, Measures } from '../../contract/laws.ts';
import {
  amountAt,
  type Cell,
  cellsUnder,
  cutOf,
  firstCells,
  greaterThan,
  howManyOver,
  IN_CELL,
  type Rule,
} from '../../contract/members.ts';
import { FURTHEST } from '../../contract/webs.ts';
import type { CellSeen, Focus } from '../plan/plan.ts';
import { NEAREST, ROOM, TOGETHER } from '../plan/space.ts';
import { lengthOf, type Vector } from './vectors.ts';

/*
 * Which cells of a swarm a picture shows anything of.
 *
 * A star is seen from as far away as its light allows. All stars of a cell are fainter than those of the level before.
 * So whoever stands too far away to see any star of a cell sees none of the cells under it either, and those are never
 * looked at.
 */

/** How the eye sees a swarm. All of it is along the axes of the swarm, and in shares of the radius of its spread. */
export interface Eye {
  readonly at: Vector;
  /** The sides of what it sees, each as the way inward: to the left, the right, above, below and in front. */
  readonly sides: readonly Vector[];
  /** Where it sees only what lies about so far off, the way that it looks, and how much of that it takes in. */
  readonly focus?: Focus & { readonly way: Vector };
}

/** A cell that lies in the picture, and how far away it counts as lying where it is nearest, in shares of the radius. */
export interface Near {
  readonly cell: Cell;
  readonly away: number;
}

/** A cell in sight, with where what lies under it is found. */
interface Found extends Near {
  readonly nest: Nest;
  readonly at: number;
}

/** What a picture shows of a swarm. */
export interface InSight {
  /** Every cell with a member that is bright enough, but for those that there would be no room for in any picture. */
  readonly near: readonly Near[];
  /** How many cells and lots are left of them, where all members have to be brighter by so many steps. */
  readonly left: (steps: number) => Left;
}

/** So many cells, and so many lots of their members. */
export interface Left {
  readonly cells: number;
  readonly lots: number;
}

/** Whether a picture has room for so many. */
export function hasRoomFor({ cells, lots }: Left): boolean {
  return cells <= ROOM.cells && lots <= ROOM.eighths;
}

/**
 * Every cell that lies in the picture and has a member that is bright enough where it is nearest. There is one eye for
 * each band. `seenFrom` says how far away a member is still seen that gives one watt, in shares of the radius.
 *
 * Once these fill the room of a picture by themselves, whoever comes after them has to be brighter. So nobody looks for
 * what would be left out in the end, however many there are.
 */
export function cellsInSight(rule: Rule, eyes: readonly Eye[], seenFrom: number): InSight {
  const tree = treeOf(rule);
  begin(tree);
  const near: Found[] = [];
  let [lots, from] = [0, seenFrom];
  const sights = sightsFrom(eyes);
  const tally = tallyOf(tree, near, seenFrom);
  let nests = eyes.map((_, band) => tree.first[band] as Nest);
  for (let level = 0; nests.length > 0; level += 1) {
    const [before, reach] = [near.length, reachOf(tree, level, from)];
    for (const nest of nests) {
      const { cells, boxes, band } = nest;
      const eye = band * EYE;
      for (let at = 0; at < cells.length; at += 1) {
        const away = awayInSight(boxes, at * BOX, tree.strays, sights, eye, reach);
        if (away >= reach) continue;
        near.push({ cell: cells[at] as Cell, away, nest, at });
        lots += lotsSeen(tree, level, (away / seenFrom) ** 2);
      }
    }
    if (!hasRoomFor({ cells: near.length, lots })) {
      from = seenFrom / Math.sqrt(timesAfter(firstStep((step) => hasRoomFor(tally(step)))));
    }
    const reachUnder = reachOf(tree, level + 1, from);
    nests = [];
    for (let at = before; at < near.length; at += 1) {
      const found = near[at] as Found;
      if (found.away < reachUnder) nests.push(cellsBelow(tree, found.nest, found.at));
    }
  }
  const all = { cells: near.length, lots };
  return { near, left: (steps) => (steps < 1 ? all : tally(steps)) };
}

/**
 * How many members of each of these cells are bright enough, from the greatest of the cell on. Where they have to be
 * brighter than those that the cells were searched for, some cells have none, and those are left out.
 */
export function membersInSight(rule: Rule, near: readonly Near[], seenFrom: number): readonly CellSeen[] {
  const tree = treeOf(rule);
  const { firsts, fall } = tree;
  const seen: CellSeen[] = [];
  for (const { cell, away } of near) {
    const { level } = cell;
    if (away >= reachOf(tree, level, seenFrom)) continue;
    if (away < reachOf(tree, level + 1, seenFrom)) {
      seen.push({ cell, members: IN_CELL });
      continue;
    }
    const [first, next] = [firsts[level] as number, firsts[level + 1] as number];
    const share = (howManyOver(fall, (away / seenFrom) ** 2) - first) / (next - first);
    if (share > 0) seen.push({ cell, members: Math.min(IN_CELL, Math.ceil(share * IN_CELL)) });
  }
  return seen;
}

/** How far away the greatest member of a level is seen. Where a level has none, that is nowhere. */
function reachOf({ amounts }: Tree, level: number, seenFrom: number): number {
  return seenFrom * Math.sqrt(amounts[level * LOTS] as number);
}

/** The members of a cell are laid out in so many lots. */
const LOTS = IN_CELL / TOGETHER;

/** How many lots of a cell have a member that is bright enough, where one that gives so many watts is still seen. */
function lotsSeen({ amounts }: Tree, level: number, watts: number): number {
  let lots = 0;
  while (lots < LOTS && (amounts[level * LOTS + lots] as number) > watts) lots += 1;
  return lots;
}

/** So many steps make all members twice as bright. Nobody sees that it goes in steps. */
const PER_DOUBLING = 128;
/** No member has to be brighter by more steps than this, which are 32 doublings. */
const STEPS = 32 * PER_DOUBLING;

/** How many times brighter so many steps are. */
export function timesAfter(steps: number): number {
  return 2 ** (steps / PER_DOUBLING);
}

/** The first step from which on something holds, or the last of all. */
export function firstStep(holds: (step: number) => boolean): number {
  if (holds(0)) return 0;
  let [low, high] = [0, STEPS];
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (holds(middle)) high = middle;
    else low = middle;
  }
  return high;
}

/**
 * Says how many of some cells and of their lots are left from each step on, where all members have to be ever brighter
 * to be seen. A lot goes out of sight when its greatest member does, and one that the eye stands in never does. More cells
 * may come to them from one question to the next, and each of them is looked at once.
 */
function tallyOf({ brightness }: Tree, near: readonly Near[], seenFrom: number): InSight['left'] {
  let counted = 0;
  /** How many go out of sight at each step, and then how many are left from it on. */
  let [cells, lots] = [NOTHING, NOTHING];
  let [cellsLeft, lotsLeft] = [NOTHING, NOTHING];

  function countOn(): void {
    if (counted === 0) [cells, lots] = [new Uint32Array(STEPS + 1), new Uint32Array(STEPS + 1)];
    for (; counted < near.length; counted += 1) {
      const { cell, away } = near[counted] as Near;
      const least = 2 * Math.log2(away / seenFrom);
      for (let lot = 0; lot < LOTS; lot += 1) {
        const over = (brightness[cell.level * LOTS + lot] as number) - least;
        if (!(over >= 0)) break;
        const step = Math.min(STEPS, Math.floor(over * PER_DOUBLING));
        lots[step] = (lots[step] as number) + 1;
        if (lot === 0) cells[step] = (cells[step] as number) + 1;
      }
    }
    [cellsLeft, lotsLeft] = [fromEachOn(cells), fromEachOn(lots)];
  }

  return (steps) => {
    if (counted < near.length) countOn();
    const step = Math.min(STEPS, Math.floor(steps));
    return { cells: cellsLeft[step] ?? 0, lots: lotsLeft[step] ?? 0 };
  };
}

const NOTHING = new Uint32Array(0);

/** The sum of each number and of all that come after it. */
function fromEachOn(all: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer> {
  const sums = all.slice();
  for (let at = sums.length - 2; at >= 0; at -= 1) {
    sums[at] = (sums[at] as number) + (sums[at + 1] as number);
  }
  return sums;
}

/*
 * Every picture asks of thousands of cells whether it shows them. So what holds the cells that lie side by side is kept as
 * one row of numbers, and an eye is one as well.
 */

/**
 * What holds a cell: a box that lies along three directions. These are the places of its numbers: its middle, the three
 * directions, how far it reaches along each, and how far its corners lie from its middle.
 */
const [MIDDLE, ALONG, REACH, CORNER, BOX] = [0, 3, 12, 15, 16];

/** The same of an eye: where it is, the sides of what it sees, and the way that it looks, how far, and how deep. */
const [SIDES, WAY, AWAY, DEEP, EYE] = [3, 18, 21, 22, 23];

/** Room for the eyes of all bands. Each swarm that a picture looks at writes its own over those of the one before. */
let sights = new Float64Array(0);

/** The eyes for all bands, one after another. One that sees at any depth is no deeper than 0. */
function sightsFrom(eyes: readonly Eye[]): Float64Array {
  if (sights.length < eyes.length * EYE) sights = new Float64Array(eyes.length * EYE);
  for (let band = 0; band < eyes.length; band += 1) {
    const { at, sides, focus } = eyes[band] as Eye;
    const eye = band * EYE;
    put(sights, eye, at);
    for (let side = 0; side < sides.length; side += 1)
      put(sights, eye + SIDES + 3 * side, sides[side] as Vector);
    if (focus) put(sights, eye + WAY, focus.way);
    sights[eye + AWAY] = focus?.away ?? 0;
    sights[eye + DEEP] = focus?.deep ?? 0;
  }
  return sights;
}

function put(into: Float64Array, at: number, vector: Vector): void {
  into[at] = vector[0];
  into[at + 1] = vector[1];
  into[at + 2] = vector[2];
}

function on(all: Float64Array, at: number): number {
  return all[at] as number;
}

/**
 * How far away a cell counts as lying, at its nearest, for the light that arrives of it. What is out of focus is dimmed,
 * so it counts as further away. What lies beside the picture, or further off than `from`, is nowhere. What starts in a
 * cell of a web may move out of it, by no more than `strays` in any direction.
 */
function awayInSight(
  boxes: Float64Array,
  box: number,
  strays: number,
  sights: Float64Array,
  eye: number,
  from: number,
): number {
  const x = on(boxes, box + MIDDLE) - on(sights, eye);
  const y = on(boxes, box + MIDDLE + 1) - on(sights, eye + 1);
  const z = on(boxes, box + MIDDLE + 2) - on(sights, eye + 2);
  const radius = on(boxes, box + CORNER) + strays;
  // Most cells are turned down by the ball round them.
  if (x * x + y * y + z * z >= (from + radius) * (from + radius)) return NOWHERE;
  for (let side = eye + SIDES; side < eye + WAY; side += 3) {
    const inward = x * on(sights, side) + y * on(sights, side + 1) + z * on(sights, side + 2);
    if (inward <= -radius || (inward <= 0 && inward <= -strays - reachToward(boxes, box, sights, side)))
      return NOWHERE;
  }
  let [least, left] = [0, 1];
  const deep = on(sights, eye + DEEP);
  if (deep > 0) {
    const [way, away] = [eye + WAY, on(sights, eye + AWAY)];
    const along = x * on(sights, way) + y * on(sights, way + 1) + z * on(sights, way + 2);
    const off = Math.abs(along - away);
    if (off > OUT_OF_FOCUS * deep + radius) return NOWHERE;
    const nearest = Math.max(0, off - strays - reachToward(boxes, box, sights, way)) / deep;
    if (nearest > OUT_OF_FOCUS) return NOWHERE;
    left = Math.exp((-nearest * nearest) / 2);
    least = NEAREST * away;
  }
  let square = 0;
  for (let axis = 0; axis < 3; axis += 1) {
    const way = box + ALONG + 3 * axis;
    const along = on(boxes, way) * x + on(boxes, way + 1) * y + on(boxes, way + 2) * z;
    const over = Math.abs(along) - on(boxes, box + REACH + axis);
    if (over > 0) square += over * over;
  }
  return Math.max(least, Math.sqrt(square) - strays) / left;
}

const NOWHERE = Number.POSITIVE_INFINITY;

/** So many times as deep as an eye sees from its focus nothing shows any more. */
const OUT_OF_FOCUS = 2.5;

/** How far a box reaches from its middle toward one of the directions of an eye. */
function reachToward(boxes: Float64Array, box: number, sights: Float64Array, toward: number): number {
  const [x, y, z] = [on(sights, toward), on(sights, toward + 1), on(sights, toward + 2)];
  let sum = 0;
  for (let axis = 0; axis < 3; axis += 1) {
    const way = box + ALONG + 3 * axis;
    const along = on(boxes, way) * x + on(boxes, way + 1) * y + on(boxes, way + 2) * z;
    sum += Math.abs(along) * on(boxes, box + REACH + axis);
  }
  return sum;
}

/** Cells that lie side by side: the eight under another, or the one that holds a whole band. */
interface Nest {
  /** All of them lie in this one. */
  readonly band: number;
  readonly cells: readonly Cell[];
  /** What holds them, one after another. */
  readonly boxes: Float64Array;
  /** What lies under each. It is cut the first time that somebody looks there. */
  readonly under: (Nest | undefined)[];
  /** When somebody last looked at them. */
  last: number;
}

/**
 * The cells of a swarm as far as pictures have shown them. They follow from the rule alone, so keeping them changes
 * nothing but the time that a picture takes.
 */
interface Tree {
  /** The cells of the first level, each by itself: one for each band. */
  readonly first: readonly Nest[];
  readonly law: Law;
  /** How far a member may come to lie from where its cell says, in shares of the radius. */
  readonly strays: number;
  readonly fall: Fall;
  /** How many members are greater than all those of each level. */
  readonly firsts: readonly number[];
  /** How many watts the greatest member of each lot of each level gives. It is 0 where there is none. */
  readonly amounts: readonly number[];
  /** The same as powers of 2. */
  readonly brightness: readonly number[];
  /** When a picture last showed it. */
  last: number;
}

/** No swarm has so many members that it has more levels than this. */
const LEVELS = 48;

/** Two pages that tell of the same swarm hold two rules with the same words, and those share a tree. */
const trees = new Map<string, Tree>();
const wordsOf = new WeakMap<Rule, string>();

function treeOf(rule: Rule): Tree {
  const words = wordsOf.get(rule) ?? JSON.stringify(rule);
  wordsOf.set(rule, words);
  const tree = trees.get(words) ?? plant(rule);
  trees.set(words, tree);
  return tree;
}

function plant(rule: Rule): Tree {
  const { light } = rule.each;
  if (!light) throw new Error('Nobody sees a swarm whose members give no light.');
  const cut = cutOf(rule);
  const fall = fallOf(light.watts, cut);
  const first = firstCells(rule, cut).map((cell) => nestOf(cut.law, cell.band, [cell]));
  kept += first.length;
  const firsts = Array.from({ length: LEVELS }, (_, level) => greaterThan(cut, level));
  const amounts = firsts.flatMap((all, level) => {
    const next = firsts[level + 1] ?? all;
    return Array.from({ length: LOTS }, (_, lot) => {
      const rank = all + (lot / LOTS) * (next - all);
      return rank < cut.count ? amountAt(fall, rank) : 0;
    });
  });
  const brightness = amounts.map(Math.log2);
  const strays = cut.law.sort === 'web' ? FURTHEST * cut.law.voids : 0;
  return { first, law: cut.law, strays, fall, firsts, amounts, brightness, last: now };
}

function nestOf(law: Law, band: number, cells: readonly Cell[]): Nest {
  const boxes = new Float64Array(cells.length * BOX);
  for (const [at, cell] of cells.entries()) {
    const { middle, along, reach } = boxOf(law, cell);
    boxes.set([...middle, ...along.flat(), ...reach, lengthOf(reach)], at * BOX);
  }
  return { band, cells, boxes, under: cells.map(() => undefined), last: now };
}

function cellsBelow({ law }: Tree, { band, cells, under }: Nest, at: number): Nest {
  let nest = under[at];
  if (!nest) {
    nest = nestOf(law, band, cellsUnder(law, cells[at] as Cell));
    under[at] = nest;
    kept += nest.cells.length;
  }
  nest.last = now;
  return nest;
}

/** So many cells of all swarms are kept at most, before those go that no picture has shown for a while. */
const KEPT = 30_000;
/** They stay until so many swarms have been looked at since. A picture shows about ten. */
const A_WHILE = 300;

/** How many cells are kept, how many swarms have been looked at, and when some were last forgotten. */
let [kept, now, pruned] = [0, 0, 0];

/** Tells that a picture looks at a swarm. Now and then, it forgets what none has looked at for a while. */
function begin(tree: Tree): void {
  now += 1;
  tree.last = now;
  if (kept <= KEPT || now < pruned + A_WHILE) return;
  pruned = now;
  kept = 0;
  for (const [words, { first, last }] of trees) {
    if (last < now - A_WHILE) trees.delete(words);
    else kept += prune(first);
  }
}

/** Forgets what lies under each cell that nobody has looked under for a while, and counts what is left. */
function prune(nests: readonly (Nest | undefined)[]): number {
  let sum = 0;
  for (const nest of nests) {
    if (!nest) continue;
    for (const [at, below] of nest.under.entries()) {
      if (below && below.last < now - A_WHILE) nest.under[at] = undefined;
    }
    sum += nest.cells.length + prune(nest.under);
  }
  return sum;
}

const UP: Vector = [0, 0, 1];
const LEVEL: readonly [Vector, Vector, Vector] = [[1, 0, 0], [0, 1, 0], UP];

/** A box holds no more than this share of a round. What goes further round is held by one that holds all of the round. */
const MOST_ROUND = 1 / 4;

/** A box, by its middle, by the three directions along which it lies, and by how far it reaches along each. */
interface Box {
  readonly middle: Vector;
  readonly along: readonly [Vector, Vector, Vector];
  readonly reach: Vector;
}

function boxOf(law: Law, { low, high }: { readonly low: Measures; readonly high: Measures }): Box {
  if (law.sort === 'web') return cubeOf(low, high);
  const round = high[1] - low[1];
  if (law.sort === 'disc') {
    const [middle, reach] = [(low[2] + high[2]) / 2, (high[2] - low[2]) / 2];
    if (round > MOST_ROUND) return { middle: [0, 0, middle], along: LEVEL, reach: [high[0], high[0], reach] };
    const { out, to, half } = sector(low[1], high[1]);
    const inner = low[0] * Math.cos(half);
    const far = (inner + high[0]) / 2;
    return {
      middle: [far * out[0], far * out[1], middle],
      along: [out, to, UP],
      reach: [(high[0] - inner) / 2, high[0] * Math.sin(half), reach],
    };
  }
  if (round > MOST_ROUND) {
    const [bottom, top] = [high[0] * Math.min(low[2], 0), high[0] * Math.max(high[2], 0)];
    const reach: Vector = [high[0], high[0], (top - bottom) / 2];
    return { middle: [0, 0, (bottom + top) / 2], along: LEVEL, reach };
  }
  // A piece of a shell: its middle lies toward one direction, and all of it within an angle of that.
  const { out: level, to, half } = sector(low[1], high[1]);
  const [south, north] = [Math.asin(low[2]), Math.asin(high[2])];
  const [latitude, wide] = [(south + north) / 2, (north - south) / 2];
  const [sine, cosine] = [Math.sin(latitude), Math.cos(latitude)];
  const inner = low[0] * Math.cos(half) * Math.cos(wide);
  const flattest = low[2] < 0 && high[2] > 0 ? 1 : Math.cos(Math.min(Math.abs(south), Math.abs(north)));
  const far = (inner + high[0]) / 2;
  const aside = high[0] * flattest * Math.sin(half);
  return {
    middle: [far * cosine * level[0], far * cosine * level[1], far * sine],
    along: [[cosine * level[0], cosine * level[1], sine], to, [-sine * level[0], -sine * level[1], cosine]],
    reach: [(high[0] - inner) / 2, aside, high[0] * Math.sin(wide) + aside * Math.tan(half / 2)],
  };
}

function sector(
  from: number,
  to: number,
): { readonly out: Vector; readonly to: Vector; readonly half: number } {
  const [middle, half] = [Math.PI * (from + to), Math.PI * (to - from)];
  const [sine, cosine] = [Math.sin(middle), Math.cos(middle)];
  return { out: [cosine, sine, 0], to: [-sine, cosine, 0], half };
}

function cubeOf(low: Measures, high: Measures): Box {
  const sides = [0, 1, 2].map((side) => [low[side] as number, high[side] as number] as const);
  return {
    middle: sides.map(([from, to]) => (from + to) / 2) as unknown as Vector,
    along: LEVEL,
    reach: sides.map(([from, to]) => (to - from) / 2) as unknown as Vector,
  };
}
