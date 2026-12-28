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
  // Each of these lies in the band of the eye at the same place in the other list.
  let nodes = eyes.map((_, band) => tree.first[band] as Node);
  let seenBy = eyes;
  for (let level = 0; nodes.length > 0; level += 1) {
    const [before, reach] = [near.length, reachOf(tree, level, from)];
    for (let at = 0; at < nodes.length; at += 1) {
      const [node, eye] = [nodes[at] as Node, seenBy[at] as Eye];
      const away = awayInSight(node.holder, eye, reach);
      if (away >= reach) continue;
      near.push({ cell: node.cell, away, node, eye });
      lots += lotsSeen(tree, level, (away / seenFrom) ** 2);
    }
    if (!hasRoomFor({ cells: near.length, lots })) {
      const left = leftAt(tree, near, seenFrom);
      from = seenFrom / Math.sqrt(timesAfter(firstStep((step) => hasRoomFor(left(step)))));
    }
    const reachUnder = reachOf(tree, level + 1, from);
    const [under, underBy]: [Node[], Eye[]] = [[], []];
    for (let at = before; at < near.length; at += 1) {
      const { node, eye, away } = near[at] as Found;
      if (away >= reachUnder) continue;
      for (const below of cellsBelow(tree, node)) {
        under.push(below);
        underBy.push(eye);
      }
    }
    [nodes, seenBy] = [under, underBy];
  }
  const all = { cells: near.length, lots };
  let left: InSight['left'] | undefined;
  return {
    near,
    left: (steps) => {
      if (steps < 1) return all;
      left ??= leftAt(tree, near, seenFrom);
      return left(steps);
    },
  };
}

/** A cell in sight, with all that is known of it, and by which eye it was found. */
interface Found extends Near {
  readonly node: Node;
  readonly eye: Eye;
}

/**
 * How many members of each of these cells are bright enough, from the greatest of the cell on. Where they have to be
 * brighter than those that the cells were searched for, some cells have none, and those are left out.
 */
export function membersInSight(rule: Rule, near: readonly Near[], seenFrom: number): readonly CellSeen[] {
  const tree = treeOf(rule);
  const { firsts, fall } = tree;
  return near.flatMap(({ cell, away }): CellSeen[] => {
    const { level } = cell;
    if (away >= reachOf(tree, level, seenFrom)) return [];
    if (away < reachOf(tree, level + 1, seenFrom)) return [{ cell, members: IN_CELL }];
    const [first, next] = [firsts[level] as number, firsts[level + 1] as number];
    const share = (howManyOver(fall, (away / seenFrom) ** 2) - first) / (next - first);
    return share > 0 ? [{ cell, members: Math.min(IN_CELL, Math.ceil(share * IN_CELL)) }] : [];
  });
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
 * Says how many of these cells and of their lots are left from each step on, where all members have to be ever brighter
 * to be seen. A lot goes out of sight when its greatest member does, and one that the eye stands in never does.
 */
function leftAt({ amounts }: Tree, near: readonly Near[], seenFrom: number): InSight['left'] {
  const [cells, lots] = [new Uint32Array(STEPS + 1), new Uint32Array(STEPS + 1)];
  const brightness = amounts.map((amount) => Math.log2(amount));
  for (const { cell, away } of near) {
    const least = 2 * Math.log2(away / seenFrom);
    for (let lot = 0; lot < LOTS; lot += 1) {
      const over = (brightness[cell.level * LOTS + lot] as number) - least;
      if (!(over >= 0)) break;
      const step = Math.min(STEPS, Math.floor(over * PER_DOUBLING));
      lots[step] = (lots[step] as number) + 1;
      if (lot === 0) cells[step] = (cells[step] as number) + 1;
    }
  }
  for (const all of [cells, lots]) {
    for (let step = STEPS - 1; step >= 0; step -= 1) {
      all[step] = (all[step] as number) + (all[step + 1] as number);
    }
  }
  return (steps) => {
    const step = Math.min(STEPS, Math.floor(steps));
    return { cells: cells[step] as number, lots: lots[step] as number };
  };
}

/** What holds a cell: a box that lies along three directions, by its middle and by how far it reaches along each. */
interface Holder {
  readonly middle: Vector;
  readonly along: readonly [Vector, Vector, Vector];
  readonly reach: Vector;
  /** How far its corners lie from its middle. */
  readonly radius: number;
}

/**
 * How far away a cell counts as lying, at its nearest, for the light that arrives of it. What is out of focus is dimmed,
 * so it counts as further away. What lies beside the picture, or further off than `from`, is nowhere.
 */
function awayInSight(holder: Holder, { at, sides, focus }: Eye, from: number): number {
  const { middle, reach, radius } = holder;
  const x = middle[0] - at[0];
  const y = middle[1] - at[1];
  const z = middle[2] - at[2];
  // Most cells are turned down by the ball round them.
  if (x * x + y * y + z * z >= (from + radius) * (from + radius)) return NOWHERE;
  for (const side of sides) {
    const inward = x * side[0] + y * side[1] + z * side[2];
    if (inward <= -radius || (inward <= 0 && inward <= -reachToward(holder, side))) return NOWHERE;
  }
  let left = 1;
  if (focus) {
    const { way, away, deep } = focus;
    const off = Math.abs(x * way[0] + y * way[1] + z * way[2] - away);
    if (off > OUT_OF_FOCUS * deep + radius) return NOWHERE;
    const nearest = Math.max(0, off - reachToward(holder, way)) / deep;
    if (nearest > OUT_OF_FOCUS) return NOWHERE;
    left = Math.exp((-nearest * nearest) / 2);
  }
  let square = 0;
  for (let axis = 0; axis < 3; axis += 1) {
    const way = holder.along[axis] as Vector;
    const over = Math.abs(way[0] * x + way[1] * y + way[2] * z) - (reach[axis] as number);
    if (over > 0) square += over * over;
  }
  const nearest = focus ? NEAREST * focus.away : 0;
  return Math.max(nearest, Math.sqrt(square)) / left;
}

const NOWHERE = Number.POSITIVE_INFINITY;

/** So many times `deep` from the focus nothing shows any more. */
const OUT_OF_FOCUS = 2.5;

/** How far a box reaches from its middle toward a direction. */
function reachToward({ along, reach }: Holder, way: Vector): number {
  let sum = 0;
  for (let axis = 0; axis < 3; axis += 1) {
    const one = along[axis] as Vector;
    sum += Math.abs(one[0] * way[0] + one[1] * way[1] + one[2] * way[2]) * (reach[axis] as number);
  }
  return sum;
}

/** A cell, with what holds it. The cells under it are cut the first time that somebody looks at them. */
interface Node {
  readonly cell: Cell;
  readonly holder: Holder;
  under?: readonly Node[];
  /** When somebody last looked at them. */
  last: number;
}

/**
 * The cells of a swarm as far as pictures have shown them. They follow from the rule alone, so keeping them changes
 * nothing but the time that a picture takes.
 */
interface Tree {
  /** The cells of the first level, one for each band. */
  readonly first: readonly Node[];
  readonly law: Law;
  readonly fall: Fall;
  /** How many members are greater than all those of each level. */
  readonly firsts: readonly number[];
  /** How many watts the greatest member of each lot of each level gives. It is 0 where there is none. */
  readonly amounts: readonly number[];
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
  const first = firstCells(rule, cut).map((cell) => nodeOf(cut.law, cell));
  kept += first.length;
  const firsts = Array.from({ length: LEVELS }, (_, level) => greaterThan(cut, level));
  const amounts = firsts.flatMap((all, level) => {
    const next = firsts[level + 1] ?? all;
    return Array.from({ length: LOTS }, (_, lot) => {
      const rank = all + (lot / LOTS) * (next - all);
      return rank < cut.count ? amountAt(fall, rank) : 0;
    });
  });
  return { first, law: cut.law, fall, firsts, amounts, last: now };
}

function nodeOf(law: Law, cell: Cell): Node {
  return { cell, holder: holderOf(law, cell), last: now };
}

function cellsBelow({ law }: Tree, node: Node): readonly Node[] {
  node.last = now;
  if (!node.under) {
    node.under = cellsUnder(law, node.cell).map((cell) => nodeOf(law, cell));
    kept += node.under.length;
  }
  return node.under;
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
function prune(nodes: readonly Node[]): number {
  return nodes.reduce((sum, node) => {
    if (node.last < now - A_WHILE) delete node.under;
    return sum + 1 + prune(node.under ?? []);
  }, 0);
}

const UP: Vector = [0, 0, 1];
const LEVEL: readonly [Vector, Vector, Vector] = [[1, 0, 0], [0, 1, 0], UP];

/** A box holds no more than this share of a round. What goes further round is held by one that holds all of the round. */
const MOST_ROUND = 1 / 4;

function boxOf(middle: Vector, along: Holder['along'], reach: Vector): Holder {
  return { middle, along, reach, radius: lengthOf(reach) };
}

function holderOf(law: Law, { low, high }: { readonly low: Measures; readonly high: Measures }): Holder {
  if (law.sort === 'web') return holderInWeb(law.voids, low, high);
  const round = high[1] - low[1];
  if (law.sort === 'disc') {
    const [middle, reach] = [(low[2] + high[2]) / 2, (high[2] - low[2]) / 2];
    if (round > MOST_ROUND) return boxOf([0, 0, middle], LEVEL, [high[0], high[0], reach]);
    const { out, to, half } = sector(low[1], high[1]);
    const inner = low[0] * Math.cos(half);
    const far = (inner + high[0]) / 2;
    return boxOf(
      [far * out[0], far * out[1], middle],
      [out, to, UP],
      [(high[0] - inner) / 2, high[0] * Math.sin(half), reach],
    );
  }
  if (round > MOST_ROUND) {
    const [bottom, top] = [high[0] * Math.min(low[2], 0), high[0] * Math.max(high[2], 0)];
    return boxOf([0, 0, (bottom + top) / 2], LEVEL, [high[0], high[0], (top - bottom) / 2]);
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
  return boxOf(
    [far * cosine * level[0], far * cosine * level[1], far * sine],
    [[cosine * level[0], cosine * level[1], sine], to, [-sine * level[0], -sine * level[1], cosine]],
    [(high[0] - inner) / 2, aside, high[0] * Math.sin(wide) + aside * Math.tan(half / 2)],
  );
}

function sector(
  from: number,
  to: number,
): { readonly out: Vector; readonly to: Vector; readonly half: number } {
  const [middle, half] = [Math.PI * (from + to), Math.PI * (to - from)];
  const [sine, cosine] = [Math.sin(middle), Math.cos(middle)];
  return { out: [cosine, sine, 0], to: [-sine, cosine, 0], half };
}

/** What starts in a cube of a web may move out of it. */
function holderInWeb(voids: number, low: Measures, high: Measures): Holder {
  const margin = FURTHEST * voids;
  return boxOf([(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2], LEVEL, [
    (high[0] - low[0]) / 2 + margin,
    (high[1] - low[1]) / 2 + margin,
    (high[2] - low[2]) / 2 + margin,
  ]);
}
