import type { Clusters } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';
import { areaOf, turn } from '../../kit/templates/building/polygon.ts';

/*
 * The houses of one square of ground that stand close to one another, each lot of them made into one solid.
 *
 * It works on a small grid of cells. Whatever lies between two walls that are near each other counts as built, and what
 * then hangs together is a cluster. This is what stands for a town while a house of it is a few pixels large, so its lines
 * may be off by a cell.
 */

/** So many cells lie side by side in the widest gap that is closed. */
const CELLS_A_GAP = 4;

/** As much of what is built has to change before the clusters of a square are made anew, as a share. */
const CHANGED = 1 / 8;

/** A line may be off by so many cells from the edge of the cells that it goes round. */
const STRAY = 2;

export interface HousesToGather {
  readonly clusters: Pick<Clusters, 'gaps'>;
  readonly houses: readonly House[];
}

export interface House {
  readonly outline: readonly Offset[];
  /** How high its walls reach. */
  readonly height: number;
  /** When it is there, as places in the list of all dates. Without a last one it is there still. */
  readonly from: number;
  readonly to?: number;
}

/** One lot of houses as one solid, for some of the dates. */
export interface Cluster {
  readonly outline: readonly Offset[];
  readonly height: number;
  readonly from: number;
  readonly to?: number;
  /** Its houses, as places in the list of those that were given, and how many cells each of them covers. */
  readonly houses: readonly number[];
  readonly covers: readonly number[];
}

/** Puts together what stands close to one another. A house that never has another beside it is in no cluster. */
export function gather({ clusters: { gaps }, houses }: HousesToGather): readonly Cluster[] {
  const grid = gridOver(houses, gaps / CELLS_A_GAP);
  const cells = houses.map(({ outline }) => grid.under(outline));
  /** The clusters that stand at the date that was looked at last, by their houses. */
  let standing = new Map<string, Cluster>();
  const gone: Cluster[] = [];
  const inOne = new Set<number>();
  for (const { from, there } of standsIn(houses, cells)) {
    const next = new Map<string, Cluster>();
    const { lots, lineRound } = grid.lotsOf(there, cells);
    for (const [number, lot] of lots.entries()) {
      const word = lot.join(' ');
      if (lot.length > 1) for (const house of lot) inOne.add(house);
      next.set(
        word,
        standing.get(word) ?? { ...asOne(lot, houses, cells), outline: lineRound(number), from },
      );
    }
    for (const [word, cluster] of standing) if (!next.has(word)) gone.push({ ...cluster, to: from });
    standing = next;
  }
  // A house that once had another beside it comes out as its cluster goes. So it has one for the years alone as well.
  return [...gone, ...standing.values()].filter(({ houses }) => houses.some((house) => inOne.has(house)));
}

/**
 * The dates at which the clusters are made, each with all houses that are there. One house more does not call for new
 * clusters of all others. So the next date is the first on which enough has come and gone since the last one.
 */
function* standsIn(
  houses: readonly House[],
  cells: readonly Uint32Array[],
): Generator<{ readonly from: number; readonly there: readonly number[] }> {
  const dates = new Set(houses.flatMap(({ from, to }) => (to === undefined ? [from] : [from, to])));
  const there = new Set<number>();
  const [comes, goes] = [
    Map.groupBy(houses.keys(), (house) => houses[house]?.from),
    Map.groupBy(houses.keys(), (house) => houses[house]?.to),
  ];
  let [built, changed] = [0, 0];
  const last = Math.max(...dates);
  for (const date of [...dates].sort((a, b) => a - b)) {
    for (const house of goes.get(date) ?? []) {
      there.delete(house);
      built -= (cells[house] as Uint32Array).length;
      changed += (cells[house] as Uint32Array).length;
    }
    for (const house of comes.get(date) ?? []) {
      there.add(house);
      built += (cells[house] as Uint32Array).length;
      changed += (cells[house] as Uint32Array).length;
    }
    // The last date is that of today, for as long as nothing changes any more. So it shows what is there, to the last house.
    if (changed <= built * CHANGED && date !== last) continue;
    changed = 0;
    yield { from: date, there: [...there].sort((a, b) => a - b) };
  }
}

/** As high as some houses are on average, by the ground that each of them covers. */
function asOne(
  lot: readonly number[],
  houses: readonly House[],
  cells: readonly Uint32Array[],
): Pick<Cluster, 'height' | 'houses' | 'covers'> {
  const covers = lot.map((house) => (cells[house] as Uint32Array).length);
  const high = lot.reduce((sum, house, at) => {
    return sum + (houses[house] as House).height * (covers[at] as number);
  }, 0);
  return { height: high / covers.reduce((sum, count) => sum + count, 0), houses: lot, covers };
}

/** A grid over some houses, with room round them for the gaps to be closed. */
function gridOver(houses: readonly House[], cell: number) {
  const all = houses.flatMap(({ outline }) => outline);
  const least = (axis: 0 | 1) =>
    all.reduce((least, at) => Math.min(least, at[axis]), Number.POSITIVE_INFINITY);
  const most = (axis: 0 | 1) => all.reduce((most, at) => Math.max(most, at[axis]), Number.NEGATIVE_INFINITY);
  // The lines of the grid lie on whole cells of the ground, so that one house more does not move them all.
  const room = CELLS_A_GAP;
  const [west, south] = [Math.floor(least(0) / cell) - room, Math.floor(least(1) / cell) - room];
  const across = Math.ceil(most(0) / cell) + room - west;
  const down = Math.ceil(most(1) / cell) + room - south;
  const reach = CELLS_A_GAP / 2;
  const round = Array.from({ length: (2 * reach + 1) ** 2 }, (_, at) => {
    const [x, y] = [(at % (2 * reach + 1)) - reach, Math.floor(at / (2 * reach + 1)) - reach];
    return { step: y * across + x, isNear: x * x + y * y <= reach * reach };
  }).flatMap(({ step, isNear }) => (isNear && step !== 0 ? [step] : []));

  /** The cells whose middle lies in an outline. The smallest hut has at least the one that its first corner lies in. */
  function under(outline: readonly Offset[]): Uint32Array {
    const found: number[] = [];
    const ring = outline.map(([east, north]) => [east / cell - west, north / cell - south] as const);
    const [low, high] = [Math.min(...ring.map(([, y]) => y)), Math.max(...ring.map(([, y]) => y))];
    for (let row = Math.ceil(low - 0.5); row + 0.5 < high; row += 1) {
      const crossings: number[] = [];
      for (const [at, [toX, toY]] of ring.entries()) {
        const [fromX, fromY] = ring.at(at - 1) as Offset;
        if (fromY > row + 0.5 === toY > row + 0.5) continue;
        crossings.push(fromX + ((row + 0.5 - fromY) / (toY - fromY)) * (toX - fromX));
      }
      crossings.sort((a, b) => a - b);
      for (let at = 0; at + 1 < crossings.length; at += 2) {
        const [left, right] = [crossings[at] as number, crossings[at + 1] as number];
        for (let column = Math.ceil(left - 0.5); column + 0.5 < right; column += 1) {
          found.push(row * across + column);
        }
      }
    }
    if (found.length === 0) {
      const [x, y] = ring[0] as Offset;
      found.push(Math.floor(y) * across + Math.floor(x));
    }
    return Uint32Array.from(found);
  }

  /** Which lots of houses hang together once the gaps between them are closed, each in order, and the line round a lot. */
  function lotsOf(there: readonly number[], cells: readonly Uint32Array[]) {
    const built = closed(there.map((house) => cells[house] as Uint32Array));
    const lotOf = new Uint32Array(across * down);
    const lots: number[][] = [];
    for (const house of there) {
      // All cells of a house hang together with one another, wherever its walls are not very thin.
      const [first] = cells[house] as Uint32Array;
      let lot = lotOf[first as number] as number;
      if (lot === 0) {
        lot = lots.push([]);
        fill(built, lotOf, first as number, lot);
      }
      (lots[lot - 1] as number[]).push(house);
    }
    return { lots, lineRound: (lot: number) => lineRound(lotOf, lot + 1) };
  }

  /** What some cells cover together with the gaps between them: widened by half a gap, and narrowed again by as much. */
  function closed(all: readonly Uint32Array[]): Uint8Array {
    const [built, wide] = [new Uint8Array(across * down), new Uint8Array(across * down)];
    for (const cells of all) {
      for (const at of cells) {
        built[at] = 1;
        wide[at] = 1;
      }
    }
    for (const step of round) for (const cells of all) for (const at of cells) wide[at + step] = 1;
    for (let row = reach; row < down - reach; row += 1) {
      for (let at = row * across + reach; at < (row + 1) * across - reach; at += 1) {
        if (wide[at] === 0 || built[at] === 1) continue;
        let isInside = true;
        for (let one = 0; isInside && one < round.length; one += 1) {
          isInside = wide[at + (round[one] as number)] === 1;
        }
        if (isInside) built[at] = 1;
      }
    }
    return built;
  }

  /** Gives a number to all cells that hang together with one, side by side. */
  function fill(built: Uint8Array, numbers: Uint32Array, first: number, number: number): void {
    const next = [first];
    numbers[first] = number;
    for (let at = next.pop(); at !== undefined; at = next.pop()) {
      for (const beside of [at - 1, at + 1, at - across, at + across]) {
        if (built[beside] !== 1 || numbers[beside] !== 0) continue;
        numbers[beside] = number;
        next.push(beside);
      }
    }
  }

  /** The line round all cells with a number, leftward, without the yards in it. */
  function lineRound(numbers: Uint32Array, number: number): readonly Offset[] {
    const isIn = (x: number, y: number) => numbers[y * across + x] === number;
    const first = numbers.indexOf(number);
    // It sets out along the lower side of the lowest cell, so that what is built lies on its left.
    const start = [first % across, Math.floor(first / across)] as const;
    const corners: Offset[] = [];
    let [x, y] = start;
    let [aheadX, aheadY] = [1, 0];
    do {
      corners.push([x, y]);
      x += aheadX;
      y += aheadY;
      // The two cells that lie ahead of a corner, to its left and to its right.
      const [leftX, leftY] = [x + (aheadX - aheadY - 1) / 2, y + (aheadY + aheadX - 1) / 2];
      const [rightX, rightY] = [x + (aheadX + aheadY - 1) / 2, y + (aheadY - aheadX - 1) / 2];
      if (!isIn(leftX, leftY)) [aheadX, aheadY] = [0 - aheadY, aheadX];
      else if (isIn(rightX, rightY)) [aheadX, aheadY] = [aheadY, 0 - aheadX];
    } while (x !== start[0] || y !== start[1]);
    return simpler(corners, STRAY).map(([x, y]): Offset => [(x + west) * cell, (y + south) * cell]);
  }

  return { under, lotsOf };
}

/**
 * A line that closes with as few of its corners as it takes to stray no further than so much from any of them. Where it
 * would meet itself, it gets corners back until it does not. The line round some cells may touch itself in a corner of two
 * of them, and stays as it is there.
 */
function simpler(ring: readonly Offset[], most: number): readonly Offset[] {
  // The two corners that lie the furthest apart from each other, near enough: the furthest from the first, and from that.
  const furthest = (from: Offset) => {
    const far = ring.map(([x, y]) => (x - from[0]) ** 2 + (y - from[1]) ** 2);
    return far.indexOf(far.reduce((most, one) => Math.max(most, one), 0));
  };
  const one = furthest(ring[0] as Offset);
  const other = furthest(ring[one] as Offset);
  const [first, second] = [Math.min(one, other), Math.max(one, other)];
  // It begins at one of the two, and has that corner at its end again.
  const line = [...ring.slice(first), ...ring.slice(0, first + 1)];
  let corners = [...kept(line, 0, second - first, most), ...kept(line, second - first, ring.length, most)];
  for (;;) {
    const places = corners.map((at) => line[at] as Offset);
    const isFlat = places.length < 3 || areaOf(places) <= 0;
    const meets = isFlat ? places.map(() => true) : sidesThatMeet(places);
    const more = corners.flatMap((from, side) => {
      const to = corners[side + 1] ?? ring.length;
      const best = meets[side] ? furthestOff(line, from, to, 0) : undefined;
      return best === undefined ? [] : [best];
    });
    if (more.length === 0) return places;
    corners = [...corners, ...more].sort((a, b) => a - b);
  }
}

/**
 * Of the corners from one place in a line to another, those that it takes, without the last (Ramer 1972, Douglas and
 * Peucker 1973).
 */
function kept(line: readonly Offset[], from: number, to: number, most: number): number[] {
  const best = furthestOff(line, from, to, most);
  if (best === undefined) return [from];
  return [...kept(line, from, best, most), ...kept(line, best, to, most)];
}

/** The corner between two others that lies the furthest from the way between them, where one lies further than `most`. */
function furthestOff(line: readonly Offset[], from: number, to: number, most: number): number | undefined {
  const [[fromX, fromY], [toX, toY]] = [line[from], line[to]] as [Offset, Offset];
  const [x, y] = [toX - fromX, toY - fromY];
  const long = Math.sqrt(x * x + y * y);
  let [best, far]: [number | undefined, number] = [undefined, most];
  for (let at = from + 1; at < to; at += 1) {
    const [aX, aY] = line[at] as Offset;
    const away =
      long === 0
        ? Math.sqrt((aX - fromX) ** 2 + (aY - fromY) ** 2)
        : Math.abs((aX - fromX) * y - (aY - fromY) * x) / long;
    if (away > far) [best, far] = [at, away];
  }
  return best;
}

/** For each side of a line that closes, whether it meets another one, but where one ends and the next begins. */
function sidesThatMeet(ring: readonly Offset[]): boolean[] {
  const meets = ring.map(() => false);
  for (const [one, a] of ring.entries()) {
    const b = ring[(one + 1) % ring.length] as Offset;
    for (let other = one + 2; other < ring.length; other += 1) {
      if (one === 0 && other === ring.length - 1) continue;
      const [c, d] = [ring[other], ring[(other + 1) % ring.length]] as [Offset, Offset];
      if (turn(a, b, c) * turn(a, b, d) > 0 || turn(c, d, a) * turn(c, d, b) > 0) continue;
      [meets[one], meets[other]] = [true, true];
    }
  }
  return meets;
}
