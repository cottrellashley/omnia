import { along, type Cells, farBetween } from './cells.ts';
import { amountAt, smooth } from './draws.ts';
import type { Known, Land, Point, Region, Town } from './facts.ts';
import type { Habits } from './habits.ts';

/*
 * How far the towns of a region had reached at every date.
 *
 * What is known of most towns is how many people lived there, every ten years or so. People need room, and the ground of
 * today's town is where they found it. So each stretch of land gets a number of hectares for every year, and these are
 * handed out from the oldest places outward: a cell close by before one further off, and a cell on a main road before
 * its neighbours. A place that was founded later starts from its own founding.
 *
 * What comes of it are two dates for each cell, and no date has to be worked out from the one before.
 */

export interface Reach {
  readonly cells: Cells;
  /** Which land each cell belongs to, counted from 1. In the water it is 0. */
  readonly land: Uint8Array;
  /** When the town reached a cell. Where it never did, this is when it stood all round it. */
  readonly settled: Float32Array;
  /** When a cell became farmland. */
  readonly cleared: Float32Array;
}

/** A town reaches so much further along a main road than beside it. */
const BY_ROAD = 0.82;
/** People had their homes near the edge of a town as soon as it held this share of the most that ever lived there. */
const NEARLY_ALL = 0.85;

/**
 * Works out the reach of all towns. `isTown` tells the cells that are built up today, and `isRoad` those on a main road.
 */
export function reachOf(
  region: Region,
  habits: Habits,
  cells: Cells,
  isTown: Uint8Array,
  isRoad: Uint8Array,
): Reach {
  const land = landsOn(region, cells);
  const settled = new Float32Array(cells.count).fill(region.today + 1);
  const cleared = new Float32Array(cells.count).fill(region.today + 1);
  const hectares = (cells.step * cells.step) / 10_000;
  for (const [at, one] of region.lands.entries()) {
    const own: number[] = [];
    let town = 0;
    for (let cell = 0; cell < cells.count; cell += 1) {
      if (land[cell] !== at + 1) continue;
      own.push(cell);
      if (isTown[cell]) town += 1;
    }
    const towns = region.towns.filter(({ land }) => land === one.name).sort((a, b) => a.from - b.from);
    const [first] = towns;
    if (own.length === 0 || !first) continue;
    const built = builtUp(one, town * hectares, habits);
    const far = howFar(towns, own, cells, isTown, isRoad, (year) => amountAt(built, year) / hectares);
    handOut(own, far, (cell) => isTown[cell] === 1, built, first.from, hectares, settled);
    handOut(own, far, () => true, farmed(one, habits), first.from, hectares, cleared);
  }
  return { cells, land, settled, cleared };
}

/** The land that each cell belongs to. The water of today is no land, and neither is what lies outside of all lands. */
function landsOn(region: Region, cells: Cells): Uint8Array {
  const land = new Uint8Array(cells.count);
  for (const [at, { areas }] of region.lands.entries()) {
    for (const area of areas) {
      cells.inside(area, (cell) => {
        land[cell] = at + 1;
      });
    }
  }
  for (const area of region.water) {
    cells.inside(area, (cell) => {
      land[cell] = 0;
    });
  }
  return land;
}

/** The hectares that were built up in each year. Where nobody has measured them, people had as much room as was usual. */
export function builtUp(land: Land, today: number, habits: Habits): Known {
  const { people } = land;
  const most = Math.max(...people.map(([, many]) => many));
  const full = people.find(([, many]) => many >= NEARLY_ALL * most) as Known[number];
  const measured: Known = land.hectaresBuiltUp ?? [
    [Math.min(1800, full[0] - 1), (amountAt(people, 1800) * habits.room) / 1000],
    [full[0], today],
  ];
  const close = measured.flatMap(([year, area]) => {
    const count = amountAt(people, year);
    return count > 0 && area > 0 ? [[year, count / area] as const] : [];
  });
  // A zero gives no density to carry to other years. In such a series keep the area observations themselves, even
  // a fall to zero. Use the remaining densities between observations, or the areas alone if no density is known.
  const observed = close.length < measured.length ? new Map(measured) : undefined;
  const years = [...new Set([...people, ...measured].map(([year]) => year))].sort((a, b) => a - b);
  let largest = 0;
  return years.map((year) => {
    const area = observed?.get(year);
    if (area !== undefined) largest = area;
    else if (close.length === 0) largest = amountAt(measured, year);
    // In the estimate, a town that loses people keeps its houses.
    else largest = Math.max(largest * 1.0001, amountAt(people, year) / amountAt(close, year));
    return [year, largest] as const;
  });
}

function farmed(land: Land, habits: Habits): Known {
  let largest = 0;
  const known =
    land.hectaresFarmed ?? land.people.map(([year, many]) => [year, many * habits.fields] as const);
  return known.map(([year, much]) => {
    largest = Math.max(largest * 1.0001, much);
    return [year, largest] as const;
  });
}

/**
 * How far out each cell of a land lies, in metres from its oldest place. A town that grows half as fast lies twice as far
 * out. One that was founded later begins as far out as the older ones had come by then.
 */
function howFar(
  towns: readonly Town[],
  own: readonly number[],
  cells: Cells,
  isTown: Uint8Array,
  isRoad: Uint8Array,
  countIn: (year: number) => number,
): Float32Array {
  const far = new Float32Array(own.length).fill(Number.POSITIVE_INFINITY);
  for (const { at, from, pull, limit } of towns) {
    const begins = far[0] === Number.POSITIVE_INFINITY ? 0 : frontAt(far, own, isTown, countIn(from));
    const inside = limit && cells.setIn({ ring: limit });
    const away = own.map((cell) => {
      const middle = cells.middle(cell);
      const uneven = 0.85 + 0.3 * smooth(middle[0], middle[1], 320, 1);
      return farBetween(middle, at) * uneven * (isRoad[cell] ? BY_ROAD : 1);
    });
    let wall = 0;
    if (inside)
      for (const [n, cell] of own.entries()) if (inside.has(cell)) wall = Math.max(wall, away[n] as number);
    for (const [n, cell] of own.entries()) {
      const past = inside && !inside.has(cell) ? wall : 0;
      far[n] = Math.min(far[n] as number, begins + ((away[n] as number) + past) / pull);
    }
  }
  return far;
}

/** How far out the town had come when it held so many cells. */
function frontAt(far: Float32Array, own: readonly number[], isTown: Uint8Array, count: number): number {
  const inOrder = far.filter((_, n) => isTown[own[n] as number] === 1).sort();
  return inOrder[Math.min(inOrder.length - 1, Math.max(0, Math.floor(count)))] ?? 0;
}

/** Gives each cell the year in which so many hectares had been handed out that its turn had come. */
function handOut(
  own: readonly number[],
  far: Float32Array,
  counts: (cell: number) => boolean,
  known: Known,
  from: number,
  each: number,
  dates: Float32Array,
): void {
  const inOrder = far.filter((_, n) => counts(own[n] as number)).sort();
  const last = known.at(-1) as Known[number];
  for (const [n, cell] of own.entries()) {
    const hectares = (placeIn(inOrder, far[n] as number) + 1) * each;
    const at = known.findIndex(([, much]) => much >= hectares);
    if (at < 0) {
      dates[cell] = last[0];
      continue;
    }
    const [year, much] = known[at] as Known[number];
    const [since, before] = known[at - 1] ?? [from, 0];
    dates[cell] = Math.max(from, since + ((year - since) * (hectares - before)) / (much - before));
  }
}

/** How many of some numbers in their order are smaller than one. */
function placeIn(inOrder: Float32Array, one: number): number {
  let [low, high] = [0, inOrder.length];
  while (low < high) {
    const half = (low + high) >> 1;
    if ((inOrder[half] as number) < one) low = half + 1;
    else high = half;
  }
  return low;
}

/** Marks the cells that a line passes, and those within so many cells of them. */
export function markAlong(marks: Uint8Array, cells: Cells, line: readonly Point[], round: number): void {
  along(line, cells.step / 2, ([x, y]) => {
    for (let right = -round; right <= round; right += 1) {
      for (let up = -round; up <= round; up += 1) {
        const cell = cells.at(x + right * cells.step, y + up * cells.step);
        if (cell >= 0) marks[cell] = 1;
      }
    }
  });
}
