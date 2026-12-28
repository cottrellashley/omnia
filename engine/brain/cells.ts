import type { Range } from '../../contract/amounts.ts';
import { dot } from '../../contract/directions.ts';
import type { Law, Measures } from '../../contract/laws.ts';
import {
  amountAt,
  type Cell,
  type Cut,
  cellsUnder,
  cutOf,
  firstCells,
  greaterThan,
  howManyOver,
  IN_CELL,
  type Rule,
} from '../../contract/members.ts';
import { FURTHEST } from '../../contract/webs.ts';
import type { CellSeen } from '../plan/plan.ts';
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
}

/**
 * Every cell that lies in the picture and has a member that is bright enough where it is nearest, and how many of its
 * members may be. There is one eye for each band. `watts` says what the greatest and the least of all give, and
 * `seenFrom` how far away one is still seen that gives one watt, in shares of the radius.
 */
export function cellsInSight(
  rule: Rule,
  eyes: readonly Eye[],
  watts: Range,
  seenFrom: number,
): readonly CellSeen[] {
  const tree = treeOf(rule);
  const { cut } = tree;
  const { count } = cut;
  const found: CellSeen[] = [];
  /** How far away the greatest member of each level is seen. Where a level has none, that is nowhere. */
  const reach = (level: number) => {
    const first = greaterThan(cut, level);
    return first < count ? seenFrom * Math.sqrt(amountAt(watts, count, first)) : 0;
  };
  const reaches: number[] = [];
  const reachOf = (level: number) => {
    reaches[level] ??= reach(level);
    return reaches[level];
  };
  const look = (node: Node, eye: Eye) => {
    const { cell, holder } = node;
    const [from, next] = [reachOf(cell.level), reachOf(cell.level + 1)];
    if (!mayBeInSight(holder, eye, from)) return;
    const away = distanceTo(holder, eye.at);
    if (away >= from) return;
    if (away >= next) {
      const first = greaterThan(cut, cell.level);
      const all = greaterThan(cut, cell.level + 1) - first;
      const over = howManyOver(watts, count, (away / seenFrom) ** 2) - first;
      const members = Math.min(IN_CELL, Math.ceil((over / all) * IN_CELL));
      if (members > 0) found.push({ cell, members });
      return;
    }
    found.push({ cell, members: IN_CELL });
    for (const under of tree.under(node)) look(under, eye);
  };
  tree.begin();
  for (const [band, eye] of eyes.entries()) look(tree.first[band] as Node, eye);
  return found;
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
 * Whether any part of what holds a cell lies in the picture, and near enough. Most cells are turned down by the ball round
 * them, so that comes first.
 */
function mayBeInSight({ middle, along, reach, radius }: Holder, { at, sides }: Eye, from: number): boolean {
  const way: Vector = [middle[0] - at[0], middle[1] - at[1], middle[2] - at[2]];
  if (dot(way, way) >= (from + radius) ** 2) return false;
  for (const side of sides) if (dot(way, side) <= -radius) return false;
  for (const side of sides) {
    const wide =
      Math.abs(dot(along[0], side)) * reach[0] +
      Math.abs(dot(along[1], side)) * reach[1] +
      Math.abs(dot(along[2], side)) * reach[2];
    if (dot(way, side) <= -wide) return false;
  }
  return true;
}

/** How near a place comes to a box. */
function distanceTo({ middle, along, reach }: Holder, at: Vector): number {
  const way: Vector = [at[0] - middle[0], at[1] - middle[1], at[2] - middle[2]];
  const x = Math.max(0, Math.abs(dot(along[0], way)) - reach[0]);
  const y = Math.max(0, Math.abs(dot(along[1], way)) - reach[1]);
  const z = Math.max(0, Math.abs(dot(along[2], way)) - reach[2]);
  return Math.sqrt(x * x + y * y + z * z);
}

/** A cell, with what holds it. The cells under it are cut the first time that somebody looks at them. */
interface Node {
  readonly cell: Cell;
  readonly holder: Holder;
  under?: readonly Node[];
  /** In which of all pictures they were last looked at. */
  last: number;
}

/**
 * The cells of a swarm as far as pictures have shown them. They follow from the rule alone, so keeping them changes
 * nothing but the time that a picture takes.
 */
interface Tree {
  readonly cut: Cut;
  readonly first: readonly Node[];
  /** Tells that another picture begins. */
  begin(): void;
  under(node: Node): readonly Node[];
}

/** So many cells of one swarm are kept at most, before those go that no picture has shown for a while. */
const KEPT = 30_000;
/** For so many pictures they stay. */
const A_WHILE = 60;

const trees = new WeakMap<Rule, Tree>();

function treeOf(rule: Rule): Tree {
  const known = trees.get(rule);
  if (known) return known;
  const made = plant(rule);
  trees.set(rule, made);
  return made;
}

function plant(rule: Rule): Tree {
  const cut = cutOf(rule);
  const nodeOf = (cell: Cell): Node => ({ cell, holder: holderOf(cut.law, cell), last: 0 });
  const first = firstCells(rule, cut).map(nodeOf);
  let [kept, now] = [first.length, 0];
  /** Forgets what lies under each cell that no picture has looked under for a while, and counts what is left. */
  const prune = (nodes: readonly Node[]): number => {
    return nodes.reduce((sum, node) => {
      if (node.last < now - A_WHILE) delete node.under;
      return sum + 1 + prune(node.under ?? []);
    }, 0);
  };
  return {
    cut,
    first,
    begin() {
      now += 1;
      if (kept > KEPT) kept = prune(first);
    },
    under(node) {
      node.last = now;
      if (!node.under) {
        node.under = cellsUnder(cut.law, node.cell).map(nodeOf);
        kept += node.under.length;
      }
      return node.under;
    },
  };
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
