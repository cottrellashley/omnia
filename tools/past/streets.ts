import { areaOf, Cells, farBetween, walk } from './cells.ts';
import { between, draw, numberOf } from './draws.ts';
import type { Clearing, Line, Point, Region, Sort, Span, Way } from './facts.ts';
import type { Habits } from './habits.ts';
import type { Dates } from './made-ground.ts';
import type { Road } from './roads.ts';

/*
 * When each street was there.
 *
 * Streets last longer than houses. A street of today is there from when the town reached it. Where a block is much larger
 * than its neighbours, small ones were thrown together, and the streets that stop at its edge went on through it before.
 */

export interface Street {
  readonly id: string;
  readonly sort: Sort;
  readonly line: Line;
  readonly bridge: boolean;
  readonly from: number;
  readonly to: number;
  /** From when on a road ran there through open country. */
  readonly road?: number;
  /** Between these years it lay under a building site. */
  readonly closed?: Span;
}

/** Houses are built along a street of one of these sorts. */
const HAS_HOUSES: ReadonlySet<Sort> = new Set(['main road', 'road', 'small road', 'street']);

export function hasHouses({
  sort,
  bridge = false,
}: {
  readonly sort: Sort;
  readonly bridge?: boolean;
}): boolean {
  return !bridge && HAS_HOUSES.has(sort);
}

/** A street is laid out so many years before the first house. */
const AHEAD = 2;
/** An open place smaller than this many square metres is a square in a street, and no street ever ran round it for its sake. */
export const LARGE = 11_000;

/** What of a line lies in something, from 0 to 1. */
function shareIn(line: Line, step: number, isIn: (at: Point) => boolean): number {
  let [inside, all] = [0, 0];
  walk(line, step, (at) => {
    all += 1;
    if (isIn(at)) inside += 1;
  });
  return inside / all;
}

function firstAlong(line: Line, dates: Dates): number {
  let first = Number.POSITIVE_INFINITY;
  walk(line, 20, ([x, y]) => {
    first = Math.min(first, dates.settledAt(x, y));
  });
  return first;
}

/** The streets of today with their years. */
export function streetsOfToday(
  region: Region,
  habits: Habits,
  ways: readonly Way[],
  roads: readonly Road[],
  dates: Dates,
): Street[] {
  const onRoad = new Cells(region.box, 12);
  const roadAt = new Map<number, number>();
  for (const { line, from } of roads) {
    walk(line, 4, ([x, y]) => {
      for (const [right, up] of [
        [0, 0],
        [12, 0],
        [-12, 0],
        [0, 12],
        [0, -12],
      ] as const) {
        const cell = onRoad.at(x + right, y + up);
        if (cell >= 0) roadAt.set(cell, Math.min(from, roadAt.get(cell) ?? from));
      }
    });
  }
  const clearings = region.clearings.map((clearing) => ({ ...clearing, cells: dates.cells.setIn(clearing) }));
  return ways.map(({ id, sort, line, bridge = false, opened }) => {
    let from = opened ?? firstAlong(line, dates) - AHEAD;
    if (opened === undefined && (bridge || sort === 'motorway')) from = Math.max(from, habits.motorways);
    const street = { id, sort, line, bridge, from, to: Number.POSITIVE_INFINITY };
    if (bridge) return street;
    let road = Number.POSITIVE_INFINITY;
    if (hasHouses({ sort }) && opened === undefined) {
      const share = shareIn(line, 6, ([x, y]) => {
        const since = roadAt.get(onRoad.at(x, y));
        if (since !== undefined) road = Math.min(road, since);
        return since !== undefined;
      });
      if (share < 0.7) road = Number.POSITIVE_INFINITY;
    }
    const closed = closedFor(line, clearings, dates);
    return { ...street, ...(road < from && { road }), ...(closed && { closed }) };
  });
}

function closedFor(
  line: Line,
  clearings: readonly (Clearing & { readonly cells: ReadonlySet<number> })[],
  dates: Dates,
): Span | undefined {
  const isIn = (cells: ReadonlySet<number>) => (at: Point) => cells.has(dates.cells.at(...at));
  const own = clearings.findLast(({ cells }) => shareIn(line, 10, isIn(cells)) > 0.6);
  return own && [own.at, Math.max(own.streets, own.at + 1)];
}

/** The blocks of today that were several smaller ones once. */
export interface Blocks {
  readonly cells: Cells;
  /** For each cell the number of its block, counted from 1, or 0. */
  readonly block: Uint32Array;
  /** When each was made. */
  readonly made: readonly number[];
}

/** A block has room for one that is gone where some place in it lies so far from all streets. */
const FAR_IN = 58;
/** So far from the middle of a street its block begins. */
const KERB = 12;

export function largeBlocks(region: Region, habits: Habits, ways: readonly Way[], dates: Dates): Blocks {
  const { cells, wet } = dates;
  const isShut = wet.slice();
  for (const area of region.open) {
    if (areaOf(area.ring) > LARGE) cells.mark(isShut, area);
  }
  const far = howFarFrom(cells, ways.filter(hasHouses));
  const block = new Uint32Array(cells.count);
  const made: number[] = [];
  const hasRoom = (cell: number) => block[cell] === 0 && isShut[cell] === 0;
  for (let start = 0; start < cells.count; start += 1) {
    if ((far[start] as number) < FAR_IN || !hasRoom(start)) continue;
    const [x, y] = cells.middle(start);
    // Where the town came late, the block was laid out as it is.
    if (dates.settledAt(x, y) > habits.superblocks[0] - 20) continue;
    const id = numberOf(`block/${Math.round(x / 40)}/${Math.round(y / 40)}`);
    made.push(between(habits.superblocks, draw(id, 0)));
    block[start] = made.length;
    const edge = [start];
    while (edge.length > 0) {
      for (const next of cells.beside(edge.pop() as number)) {
        if (!hasRoom(next) || (far[next] as number) < KERB) continue;
        block[next] = made.length;
        edge.push(next);
      }
    }
  }
  return { cells, block, made };
}

/** When the block at a place was made out of smaller ones, or 0. */
export function blockMade({ cells, block, made }: Blocks, x: number, y: number): number {
  const cell = cells.at(x, y);
  return cell < 0 ? 0 : (made[(block[cell] as number) - 1] ?? 0);
}

/** How far each cell lies from the nearest of some streets, in metres, up to 250. */
function howFarFrom(cells: Cells, ways: readonly { readonly line: Line }[]): Uint8Array {
  const { step, wide, count } = cells;
  const far = new Uint8Array(count).fill(255);
  for (const { line } of ways) {
    walk(line, step / 2, ([x, y]) => {
      const cell = cells.at(x, y);
      if (cell >= 0) far[cell] = 0;
    });
  }
  const [near, across] = [step, Math.round(step * Math.SQRT2)];
  const reach = (cell: number, from: number, more: number) => {
    if (from >= 0 && from < count) far[cell] = Math.min(far[cell] as number, (far[from] as number) + more);
  };
  for (const way of [-1, 1]) {
    for (let turn = 0; turn < count; turn += 1) {
      const cell = way < 0 ? turn : count - 1 - turn;
      reach(cell, cell + way, near);
      reach(cell, cell + way * wide, near);
      reach(cell, cell + way * (wide + 1), across);
      reach(cell, cell + way * (wide - 1), across);
    }
  }
  return far;
}

/** A place where a street stops, and the way in which it would go on. */
interface End {
  readonly at: Point;
  readonly way: Point;
}

/** A block is crossed by no more than this. */
const LONGEST = 600;
const SHORTEST = 90;

/** The streets that ran through the large blocks before these were made. */
export function streetsGone(ways: readonly Way[], blocks: Blocks, dates: Dates): Street[] {
  const gone: Street[] = [];
  const crossed = new Set<number>();
  for (const [key, ends] of endsOf(ways)) {
    for (const [number, end] of ends.entries()) {
      const goesOn = ends.some(
        ({ way: [x, y] }, other) => other !== number && x * end.way[0] + y * end.way[1] < -0.8,
      );
      const found = goesOn ? undefined : throughBlock(end, blocks);
      if (!found) continue;
      // Where another street that is gone runs already, there is no second one.
      const shared = found.cells.filter((cell) => crossed.has(cell)).length;
      if (shared > found.cells.length * 0.35) continue;
      for (const cell of found.cells) for (const near of roundOf(blocks.cells, cell)) crossed.add(near);
      const [from, to] = [firstAlong(found.line, dates) - AHEAD, blocks.made[found.block - 1] as number];
      if (from >= to) continue;
      gone.push({ id: `gone/${key}/${number}`, sort: 'street', line: found.line, bridge: false, from, to });
    }
  }
  return gone;
}

/** All ends of streets by their place, in the order of their names. */
function endsOf(ways: readonly Way[]): [string, End[]][] {
  const ends = new Map<string, End[]>();
  for (const { line } of ways.filter(hasHouses)) {
    for (const [at, before] of [line.slice(0, 2), line.slice(-2).reverse()] as [Point, Point][]) {
      const long = farBetween(at, before) || 1;
      const end: End = { at, way: [(at[0] - before[0]) / long, (at[1] - before[1]) / long] };
      const key = `${Math.round(at[0])}/${Math.round(at[1])}`;
      const same = ends.get(key);
      if (same) same.push(end);
      else ends.set(key, [end]);
    }
  }
  return [...ends].sort(([a], [b]) => (a < b ? -1 : 1));
}

/** The straight way from an end through one large block to the street on its other side. */
function throughBlock(
  { at: [x, y], way: [east, north] }: End,
  { cells, block }: Blocks,
): { readonly line: Line; readonly block: number; readonly cells: readonly number[] } | undefined {
  const crossed: number[] = [];
  let own = 0;
  for (let far = 15; far < LONGEST; far += 5) {
    const cell = cells.at(x + east * far, y + north * far);
    const here = cell < 0 ? 0 : (block[cell] as number);
    if (here > 0) {
      own ||= here;
      crossed.push(cell);
    }
    if (own === 0 && far > 40) return undefined;
    if (own > 0 && here === 0) {
      if (far < SHORTEST) return undefined;
      const line: Line = [
        [x, y],
        [x + east * (far + KERB), y + north * (far + KERB)],
      ];
      return { line, block: own, cells: crossed };
    }
  }
  return undefined;
}

/** A cell, and those within two of it. */
function roundOf(cells: Cells, cell: number): number[] {
  const [x, y] = cells.middle(cell);
  const near: number[] = [];
  for (let right = -2; right <= 2; right += 1) {
    for (let up = -2; up <= 2; up += 1) {
      if (Math.abs(right) + Math.abs(up) < 4)
        near.push(cells.at(x + right * cells.step, y + up * cells.step));
    }
  }
  return near;
}
