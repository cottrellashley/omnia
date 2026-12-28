import type { Area, Box, Line, Point, Ring } from './facts.ts';

/** A sheet of square cells over a box. A cell is a whole number, and -1 is a place outside of the box. */
export class Cells {
  readonly step: number;
  readonly west: number;
  readonly south: number;
  readonly wide: number;
  readonly high: number;
  readonly count: number;

  constructor([west, south, east, north]: Box, step: number) {
    this.step = step;
    this.west = west;
    this.south = south;
    this.wide = Math.ceil((east - west) / step);
    this.high = Math.ceil((north - south) / step);
    this.count = this.wide * this.high;
  }

  at(x: number, y: number): number {
    const column = Math.floor((x - this.west) / this.step);
    const row = Math.floor((y - this.south) / this.step);
    if (column < 0 || row < 0 || column >= this.wide || row >= this.high) return -1;
    return row * this.wide + column;
  }

  middle(cell: number): Point {
    const column = cell % this.wide;
    const row = (cell - column) / this.wide;
    return [this.west + (column + 0.5) * this.step, this.south + (row + 0.5) * this.step];
  }

  /** The cells beside a cell, without those past the rim. */
  beside(cell: number): number[] {
    const column = cell % this.wide;
    const next: number[] = [];
    if (column > 0) next.push(cell - 1);
    if (column < this.wide - 1) next.push(cell + 1);
    if (cell >= this.wide) next.push(cell - this.wide);
    if (cell + this.wide < this.count) next.push(cell + this.wide);
    return next;
  }

  /** Every cell whose middle lies inside an area, row by row from the south. */
  inside({ ring, holes = [] }: Area, each: (cell: number) => void): void {
    const rings = [ring, ...holes];
    let [low, top] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (const [, y] of ring) [low, top] = [Math.min(low, y), Math.max(top, y)];
    const first = Math.max(0, Math.ceil((low - this.south) / this.step - 0.5));
    const last = Math.min(this.high - 1, Math.floor((top - this.south) / this.step - 0.5));
    for (let row = first; row <= last; row += 1) {
      const y = this.south + (row + 0.5) * this.step;
      const cuts = rings.flatMap((line) => cutsOf(line, y)).sort((a, b) => a - b);
      for (let cut = 0; cut + 1 < cuts.length; cut += 2) {
        const from = Math.max(0, Math.ceil(((cuts[cut] as number) - this.west) / this.step - 0.5));
        const to = Math.min(
          this.wide - 1,
          Math.floor(((cuts[cut + 1] as number) - this.west) / this.step - 0.5),
        );
        for (let column = from; column <= to; column += 1) each(row * this.wide + column);
      }
    }
  }

  /** Puts a mark on each cell inside an area. */
  mark(marks: Uint8Array | Uint16Array, area: Area): void {
    this.inside(area, (cell) => {
      marks[cell] = 1;
    });
  }

  /** The cells inside an area, as a set. */
  setIn(area: Area): Set<number> {
    const cells = new Set<number>();
    this.inside(area, (cell) => cells.add(cell));
    return cells;
  }
}

/** Where a ring crosses a line that runs from west to east. */
function cutsOf(ring: Ring, y: number): number[] {
  const cuts: number[] = [];
  let [fromX, fromY] = ring.at(-1) as Point;
  for (const [toX, toY] of ring) {
    if (toY > y !== fromY > y) cuts.push(toX + ((y - toY) * (fromX - toX)) / (fromY - toY));
    [fromX, fromY] = [toX, toY];
  }
  return cuts;
}

/** Goes along a line by even steps, the first of them half as long. It tells each place, and the way that the line runs there. */
export function along(line: Line, step: number, each: (at: Point, way: Point) => void): void {
  let next = step / 2;
  for (let at = 0; at + 1 < line.length; at += 1) {
    const [[x, y], [u, v]] = [line[at] as Point, line[at + 1] as Point];
    const long = Math.sqrt((u - x) * (u - x) + (v - y) * (v - y));
    if (long < 0.01) continue;
    const way: Point = [(u - x) / long, (v - y) / long];
    for (; next < long; next += step) each([x + way[0] * next, y + way[1] * next], way);
    next -= long;
  }
}

/** Goes along a line as `along` does, and stops at both of its ends too. */
export function walk(line: Line, step: number, each: (at: Point) => void): void {
  each(line[0] as Point);
  along(line, step, each);
  each(line.at(-1) as Point);
}

/** The area inside a ring, in square metres. */
export function areaOf(ring: Ring): number {
  let twice = 0;
  let [fromX, fromY] = ring.at(-1) as Point;
  for (const [toX, toY] of ring) {
    twice += fromX * toY - toX * fromY;
    [fromX, fromY] = [toX, toY];
  }
  return Math.abs(twice) / 2;
}

/** The middle of what lies inside a ring. */
export function middleOf(ring: Ring): Point {
  const [startX, startY] = ring[0] as Point;
  let [x, y, twice] = [0, 0, 0];
  let [fromX, fromY] = [(ring.at(-1) as Point)[0] - startX, (ring.at(-1) as Point)[1] - startY];
  for (const corner of ring) {
    const [toX, toY] = [corner[0] - startX, corner[1] - startY];
    const cross = fromX * toY - toX * fromY;
    x += (fromX + toX) * cross;
    y += (fromY + toY) * cross;
    twice += cross;
    [fromX, fromY] = [toX, toY];
  }
  return twice === 0 ? [startX, startY] : [startX + x / (3 * twice), startY + y / (3 * twice)];
}

/** The four corners of a box that lies along some way. */
export function boxAlong([x, y]: Point, [east, north]: Point, width: number, depth: number): Ring {
  const corner = (across: number, up: number): Point => [
    x + (east * across * width - north * up * depth) / 2,
    y + (north * across * width + east * up * depth) / 2,
  ];
  return [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
}

export function farBetween([x, y]: Point, [u, v]: Point): number {
  return Math.sqrt((u - x) * (u - x) + (v - y) * (v - y));
}
