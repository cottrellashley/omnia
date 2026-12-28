import { Cells, farBetween, walk } from './cells.ts';
import type { Line, Point, Region, Sort, Town, Way } from './facts.ts';
import type { Dates } from './made-ground.ts';

/*
 * The roads from place to place, before the towns grew over them.
 *
 * Nobody has kept them all. But between two neighbours there was a road, and main streets keep to their course for
 * centuries. So the road is taken to be the cheapest way from one to the other along the streets of today.
 */

export interface Road {
  readonly line: Line;
  readonly from: number;
}

/** A road was there so many years after both of its ends were. */
const AFTER = 6;
/** Two places further apart than this have no road of their own. */
const FURTHEST = 25_000;
/** How many metres off a street count for one on it, by the sort of the street. */
const PRICES: Readonly<Partial<Record<Sort, number>>> = {
  'main road': 0.62,
  road: 0.72,
  'small road': 0.85,
  street: 1,
};
const OFF_STREET = 3.2;
const IN_WATER = 30;
/** Nobody bridged more water than this for a road. */
const BRIDGED = 160;
const STEP = 20;

export function roadsBetween(region: Region, ways: readonly Way[], dates: Dates): Road[] {
  const cells = new Cells(region.box, STEP);
  const price = new Float32Array(cells.count).fill(OFF_STREET);
  for (const { line, sort, bridge } of ways) {
    const own = PRICES[sort];
    if (own === undefined || bridge) continue;
    walk(line, STEP / 4, ([x, y]) => {
      const cell = cells.at(x, y);
      if (cell >= 0) price[cell] = Math.min(price[cell] as number, own);
    });
  }
  for (let cell = 0; cell < cells.count; cell += 1) {
    const [x, y] = cells.middle(cell);
    const small = dates.cells.at(x, y);
    if (small >= 0 && (dates.wet[small] === 1 || (dates.made[small] as number) > 0)) price[cell] = IN_WATER;
  }
  return neighbours(region.towns).flatMap(([one, other]) => {
    const line = cheapest(cells, price, one.at, other.at);
    return line ? [{ line, from: Math.max(one.from, other.from) + AFTER }] : [];
  });
}

/** Pairs of places with no third one in the round between them. */
export function neighbours(towns: readonly Town[]): [Town, Town][] {
  return towns.flatMap((one, at) =>
    towns.slice(at + 1).flatMap((other): [Town, Town][] => {
      const far = farBetween(one.at, other.at);
      if (far > FURTHEST) return [];
      const isBetween = ({ at: third }: Town) => {
        const [a, b] = [farBetween(one.at, third), farBetween(other.at, third)];
        return a > 0 && b > 0 && a * a + b * b < far * far;
      };
      return towns.some(isBetween) ? [] : [[one, other]];
    }),
  );
}

const EIGHT = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
] as const;

/** The middles of the cells on the cheapest way between two places, or nothing where it would cross too much water. */
function cheapest(cells: Cells, price: Float32Array, start: Point, goal: Point): Line | undefined {
  // Only the box round the two is searched, with room for a way round.
  const room = 1000 + farBetween(start, goal) / 4;
  const box = new Cells(
    [
      Math.max(cells.west, snapped(Math.min(start[0], goal[0]) - room, cells.west)),
      Math.max(cells.south, snapped(Math.min(start[1], goal[1]) - room, cells.south)),
      Math.min(cells.west + cells.wide * STEP, Math.max(start[0], goal[0]) + room),
      Math.min(cells.south + cells.high * STEP, Math.max(start[1], goal[1]) + room),
    ],
    STEP,
  );
  const priceOf = (cell: number) => {
    const [x, y] = box.middle(cell);
    const own = cells.at(x, y);
    return own < 0 ? IN_WATER : (price[own] as number);
  };
  const [first, last] = [box.at(...start), box.at(...goal)];
  if (first < 0 || last < 0) return undefined;
  const back = search(box, priceOf, first, last);
  const way: number[] = [];
  for (let cell = last; cell >= 0; cell = back[cell] as number) way.push(cell);
  if (way.at(-1) !== first) return undefined;
  let water = 0;
  for (const cell of way) {
    water = priceOf(cell) === IN_WATER ? water + STEP : 0;
    if (water > BRIDGED) return undefined;
  }
  return way.reverse().map((cell) => box.middle(cell));
}

function snapped(place: number, start: number): number {
  return start + Math.floor((place - start) / STEP) * STEP;
}

/**
 * From each cell the one before it on the cheapest way from the first. Prices are rounded to a sixteenth of a step, so a
 * wheel of buckets serves as the queue.
 */
function search(box: Cells, priceOf: (cell: number) => number, first: number, last: number): Int32Array {
  const FINE = 16;
  const wheel: number[][] = Array.from({ length: Math.ceil(IN_WATER * 2 * FINE) }, () => []);
  const paid = new Float32Array(box.count).fill(Number.POSITIVE_INFINITY);
  const back = new Int32Array(box.count).fill(-1);
  paid[first] = 0;
  (wheel[0] as number[]).push(first);
  let waiting = 1;
  for (let turn = 0; waiting > 0; turn += 1) {
    const bucket = wheel[turn % wheel.length] as number[];
    while (bucket.length > 0) {
      const cell = bucket.pop() as number;
      waiting -= 1;
      if (paid[cell] !== turn) continue;
      if (cell === last) return back;
      const column = cell % box.wide;
      for (const [right, up, far] of EIGHT) {
        const next = cell + right + up * box.wide;
        if (column + right < 0 || column + right >= box.wide || next < 0 || next >= box.count) continue;
        const sum = turn + Math.max(1, Math.round(far * priceOf(next) * FINE));
        if (sum >= (paid[next] as number)) continue;
        paid[next] = sum;
        back[next] = cell;
        (wheel[sum % wheel.length] as number[]).push(next);
        waiting += 1;
      }
    }
  }
  return back;
}
