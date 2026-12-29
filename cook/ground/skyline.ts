import type { Offset } from '../../contract/plane.ts';
import type { Top } from './standing.ts';

/*
 * What stands along a way over the ground, and how high it rises there.
 *
 * A city asks this many millions of times. So the ground is laid out in squares, and each way walks over them from the
 * nearest to the furthest. It stops where nothing that is still ahead could count.
 */

/** Something with upright sides. Its plan and its tops are told from the middle of the ground. */
export interface Block {
  /** The corners of its plan, leftward, and turning nowhere inward: east and north of one after another. */
  readonly plan: readonly number[];
  /** It ends under the lowest of them. */
  readonly tops: readonly Top[];
}

/** One look from a place along a way that is 1 long. */
export interface Look {
  readonly from: Offset;
  readonly way: Offset;
  /** Whether something counts that stands on the place itself. */
  readonly isAgainst: boolean;
}

export interface Skyline {
  /**
   * How steeply one looks up to whatever takes the most sky along a way, from a height over the middle of the ground. It
   * is 0 where nothing is higher.
   */
  steepest(look: Look, height: number): number;
  /** How high the highest rises along a way, or `least` where nothing is higher than that. */
  highest(look: Look, least: number): number;
}

/** How wide a square is, in metres. A house or two fit into one. */
const SQUARE = 20;

/** The last bits of a number may put a block into the next square. This much more room round it lets none be missed. */
const ROOM = 1e-6;

/**
 * Measures some blocks once, and then lays out any lot of them, told by their places in the list. In a town with many years
 * each date has a lot of its own. A way meets nothing that is nearer than `nearest` or further off than `furthest`, in
 * metres.
 */
export function skylinesOf(
  blocks: readonly Block[],
  nearest: number,
  furthest: number,
): (lot: readonly number[]) => Skyline {
  const boxes = blocks.map(({ plan }) => boxOf(plan));
  const tallest = blocks.map(({ tops }, at) => highestOver(tops, boxes[at] as Box));
  /** The look that has met each block last, because a block may lie in many squares. */
  const metBy = new Uint32Array(blocks.length);
  let looks = 0;
  /** From where to where the way is in the block that it has met last. */
  let [enters, leaves] = [0, 0];

  function meets(plan: readonly number[], { from: [east, north], way: [toEast, toNorth], isAgainst }: Look) {
    [enters, leaves] = [Number.NEGATIVE_INFINITY, furthest];
    let [fromE, fromN] = [plan.at(-2) as number, plan.at(-1) as number];
    for (let at = 0; at < plan.length; at += 2) {
      const [toE, toN] = [plan[at] as number, plan[at + 1] as number];
      const inside = (fromN - toN) * (east - fromE) + (toE - fromE) * (north - fromN);
      const change = (fromN - toN) * toEast + (toE - fromE) * toNorth;
      if (change > 0) enters = Math.max(enters, (0 - inside) / change);
      else if (change < 0) leaves = Math.min(leaves, (0 - inside) / change);
      else if (inside < 0) return false;
      if (enters >= leaves) return false;
      fromE = toE;
      fromN = toN;
    }
    if (leaves <= nearest || (enters < 0 && !isAgainst)) return false;
    enters = Math.max(nearest, enters);
    return true;
  }

  /**
   * Walks along a way over the squares. `canCount` says whether something could still count that is so high and no nearer
   * than that, and `see` is given each height that a block may count with, and how far off it is.
   */
  function walk(
    grid: Grid,
    look: Look,
    canCount: (height: number, far: number) => boolean,
    see: (height: number, far: number) => void,
  ): void {
    looks += 1;
    const { from, way } = look;
    const { starts, held, highest, highestOfAll, across, down } = grid;
    let [column, row] = [grid.column(from[0]), grid.row(from[1])];
    const [stepE, stepN] = [Math.sign(way[0]), Math.sign(way[1])];
    let [nextE, nextN] = [
      stepE === 0
        ? Number.POSITIVE_INFINITY
        : (grid.west + (column + (stepE > 0 ? 1 : 0)) * SQUARE - from[0]) / way[0],
      stepN === 0
        ? Number.POSITIVE_INFINITY
        : (grid.south + (row + (stepN > 0 ? 1 : 0)) * SQUARE - from[1]) / way[1],
    ];
    const [eachE, eachN] = [SQUARE / Math.abs(way[0]), SQUARE / Math.abs(way[1])];
    for (let far = 0; far <= furthest; ) {
      // A way that has left the squares for good meets nothing more, and one that began beside them may still come there.
      if (stepE < 0 ? column < 0 : column >= across && stepE >= 0) return;
      if (stepN < 0 ? row < 0 : row >= down && stepN >= 0) return;
      const near = Math.max(nearest, far - ROOM);
      if (!canCount(highestOfAll, near)) return;
      const isOnSquare = column >= 0 && column < across && row >= 0 && row < down;
      const square = row * across + column;
      if (isOnSquare && canCount(highest[square] as number, near)) {
        for (let place = starts[square] as number; place < (starts[square + 1] as number); place += 1) {
          const at = held[place] as number;
          if (metBy[at] === looks) continue;
          metBy[at] = looks;
          if (!canCount(tallest[at] as number, near)) continue;
          const { plan, tops } = blocks[at] as Block;
          if (meets(plan, look)) seeTops(tops, look, enters, leaves, see);
        }
      }
      if (nextE < nextN) [far, nextE, column] = [nextE, nextE + eachE, column + stepE];
      else [far, nextN, row] = [nextN, nextN + eachN, row + stepN];
    }
  }

  return (lot) => {
    const grid = gridOf(lot, boxes, tallest);
    return {
      steepest(look, height) {
        let steepest = 0;
        walk(
          grid,
          look,
          (high, far) => ((high - height) / far) * LAST_BITS > steepest,
          (high, far) => {
            steepest = Math.max(steepest, (high - height) / far);
          },
        );
        return steepest;
      },
      highest(look, least) {
        let highest = least;
        walk(
          grid,
          look,
          (high) => high + ROOM > highest,
          (high) => {
            highest = Math.max(highest, high);
          },
        );
        return highest;
      },
    };
  };
}

/** So much more than what can be, for the last bits of a number. A bound that is a little too high only costs time. */
const LAST_BITS = 1 + 1e-9;

/**
 * Gives the heights that count of what ends under some tops, from where a way enters it to where it leaves. It is the
 * highest, or the steepest to look up to, at one of the two ends or where one top goes under the next.
 */
function seeTops(
  tops: readonly Top[],
  { from: [east, north], way: [toEast, toNorth] }: Look,
  enters: number,
  leaves: number,
  see: (height: number, far: number) => void,
): void {
  if (tops.length === 1) {
    const [up, eastward, northward] = tops[0] as Top;
    const here = up + eastward * east + northward * north;
    see(here + (eastward * toEast + northward * toNorth) * enters, enters);
    return;
  }
  const lines = tops.map(([up, eastward, northward]) => {
    return [up + eastward * east + northward * north, eastward * toEast + northward * toNorth] as const;
  });
  let far = enters;
  let [here, change] = [0, 0];
  let lowest = Number.POSITIVE_INFINITY;
  for (const line of lines) {
    const height = line[0] + line[1] * far;
    if (height > lowest || (height === lowest && line[1] >= change)) continue;
    [lowest, here, change] = [height, line[0], line[1]];
  }
  see(lowest, far);
  while (far < leaves) {
    // The next top to go under this one falls away faster, or rises less.
    let [next, nextHere, nextChange] = [leaves, here, change];
    for (const line of lines) {
      if (line[1] >= change) continue;
      const crosses = (line[0] - here) / (change - line[1]);
      if (crosses > next || (crosses === next && line[1] >= nextChange)) continue;
      [next, nextHere, nextChange] = [Math.max(far, crosses), line[0], line[1]];
    }
    see(here + change * next, next);
    if (nextChange === change) return;
    [far, here, change] = [next, nextHere, nextChange];
  }
}

type Box = readonly [west: number, east: number, south: number, north: number];

function boxOf(plan: readonly number[]): Box {
  let [west, east, south, north] = [
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ];
  for (let at = 0; at < plan.length; at += 2) {
    const [e, n] = [plan[at] as number, plan[at + 1] as number];
    [west, east] = [Math.min(west, e), Math.max(east, e)];
    [south, north] = [Math.min(south, n), Math.max(north, n)];
  }
  return [west, east, south, north];
}

/** No top lies higher than its highest place over the box, and the lowest of them is the one that counts. */
function highestOver(tops: readonly Top[], [west, east, south, north]: Box): number {
  let lowest = Number.POSITIVE_INFINITY;
  for (const [height, eastward, northward] of tops) {
    const over =
      height + eastward * (eastward > 0 ? east : west) + northward * (northward > 0 ? north : south);
    lowest = Math.min(lowest, over);
  }
  return lowest;
}

/** The squares of the ground. What reaches into each of them stands in one list, square after square. */
interface Grid {
  readonly west: number;
  readonly south: number;
  readonly across: number;
  readonly down: number;
  readonly starts: Uint32Array;
  readonly held: Uint32Array;
  /** How high the highest rises that reaches into a square. */
  readonly highest: Float64Array;
  readonly highestOfAll: number;
  column(east: number): number;
  row(north: number): number;
}

/** Lays out those blocks of all whose places are in the lot. */
function gridOf(lot: readonly number[], boxes: readonly Box[], tallest: readonly number[]): Grid {
  let [left, right, low, high] = lot.length > 0 ? (boxes[lot[0] as number] as Box) : [0, 0, 0, 0];
  let highestOfAll = Number.NEGATIVE_INFINITY;
  for (const at of lot) {
    const [west, east, south, north] = boxes[at] as Box;
    [left, right] = [Math.min(left, west), Math.max(right, east)];
    [low, high] = [Math.min(low, south), Math.max(high, north)];
    highestOfAll = Math.max(highestOfAll, tallest[at] as number);
  }
  // One square more on each side, so that the room round the outermost block lies on the grid as well.
  const [west, south] = [left - SQUARE, low - SQUARE];
  const column = (east: number) => Math.floor((east - west) / SQUARE);
  const row = (north: number) => Math.floor((north - south) / SQUARE);
  const [across, down] = [column(right) + 2, row(high) + 2];
  const eachSquare = ([left, right, low, high]: Box, work: (square: number) => void) => {
    const lastRow = row(high + ROOM);
    const lastColumn = column(right + ROOM);
    for (let at = row(low - ROOM); at <= lastRow; at += 1) {
      for (let to = column(left - ROOM); to <= lastColumn; to += 1) work(at * across + to);
    }
  };
  const starts = new Uint32Array(across * down + 1);
  const highest = new Float64Array(across * down).fill(Number.NEGATIVE_INFINITY);
  for (const at of lot) {
    eachSquare(boxes[at] as Box, (square) => {
      starts[square + 1] = (starts[square + 1] as number) + 1;
      highest[square] = Math.max(highest[square] as number, tallest[at] as number);
    });
  }
  for (let square = 0; square < across * down; square += 1) {
    starts[square + 1] = (starts[square + 1] as number) + (starts[square] as number);
  }
  const filled = starts.slice(0, -1);
  const held = new Uint32Array(starts[across * down] as number);
  for (const at of lot) {
    eachSquare(boxes[at] as Box, (square) => {
      held[filled[square] as number] = at;
      filled[square] = (filled[square] as number) + 1;
    });
  }
  return { west, south, across, down, starts, held, highest, highestOfAll, column, row };
}
