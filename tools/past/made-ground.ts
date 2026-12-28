import type { Cells } from './cells.ts';
import { between, draw, numberOf } from './draws.ts';
import type { MadeGround, Point, Region } from './facts.ts';
import type { Reach } from './reach.ts';

/*
 * Ground that was water once.
 *
 * It grew outward from the older land between two known dates. Each owner of a piece of the shore filled what lay before
 * it, a little ahead of the others or behind them.
 */

/** An owner had so many metres of the shore. */
const PIECE = 45;
/** So much of the time between the two dates goes by how far out a cell lies, and the rest by its owner. */
const BY_PLACE = 0.72;

/** What was dry at a date, and where a town had come to. */
export class Dates {
  /** Small cells, on which the ground is told that people made. */
  readonly cells: Cells;
  /** The year in which each came up out of the water, or 0 for old land. */
  readonly made: Float32Array;
  /** Whether each is water today. */
  readonly wet: Uint8Array;
  readonly reach: Reach;
  readonly #settled: Float32Array;
  readonly #today: number;

  constructor(region: Region, cells: Cells, reach: Reach) {
    this.cells = cells;
    this.reach = reach;
    this.#today = region.today;
    this.wet = new Uint8Array(cells.count);
    for (const area of region.water) {
      cells.inside(area, (cell) => {
        this.wet[cell] = 1;
      });
    }
    this.made = madeOn(region.made, cells, this.wet);
    this.#settled = spread(reach, 8);
  }

  /** When the ground at a place came up out of the water. */
  groundAt(x: number, y: number): number {
    const cell = this.cells.at(x, y);
    return cell < 0 ? 0 : (this.made[cell] as number);
  }

  isWetToday(x: number, y: number): boolean {
    const cell = this.cells.at(x, y);
    return cell >= 0 && this.wet[cell] === 1;
  }

  isWet(x: number, y: number, year: number): boolean {
    const cell = this.cells.at(x, y);
    return cell >= 0 && (this.wet[cell] === 1 || (this.made[cell] as number) > year);
  }

  /** When the town came to a place. What stands over water today goes by the nearest land. */
  settledAt(x: number, y: number): number {
    const cell = this.reach.cells.at(x, y);
    const year = cell < 0 ? this.#today : (this.#settled[cell] as number);
    return Math.max(year, this.groundAt(x, y));
  }

  /** When a place became farmland. */
  clearedAt(x: number, y: number): number {
    const cell = this.reach.cells.at(x, y);
    return cell < 0 ? this.#today : (this.reach.cleared[cell] as number);
  }
}

function madeOn(all: readonly MadeGround[], cells: Cells, wet: Uint8Array): Float32Array {
  const made = new Float32Array(cells.count);
  for (const [strip, one] of all.entries()) {
    const own = [...cells.setIn(one)];
    if (one.inOneGo) {
      for (const cell of own) made[cell] = one.made[0];
      continue;
    }
    const isOlder = (cell: number) => wet[cell] === 0 && (made[cell] as number) < one.made[0];
    const out = outward(cells, own, isOlder);
    for (const [n, cell] of own.entries()) {
      const owner = draw(ownerOf(strip, cells.middle(cell)), 3);
      const share = BY_PLACE * (out[n] as number) + (1 - BY_PLACE) * owner;
      made[cell] = between(one.made, share);
    }
  }
  return made;
}

/** A number for the piece of the shore that a place belongs to. Its sides run askew, as such plots do. */
function ownerOf(strip: number, [x, y]: Point): number {
  return numberOf(`${strip}/${Math.floor((x + 0.4 * y) / PIECE)}/${Math.floor((y - 0.4 * x) / PIECE)}`);
}

/** For each of some cells how far out it lies: near 0 beside the older land, and near 1 on the far side. */
function outward(cells: Cells, own: readonly number[], isOlder: (cell: number) => boolean): Float32Array {
  const places = new Map(own.map((cell, n) => [cell, n]));
  const steps = (isStart: (cell: number) => boolean) => {
    const away = new Float32Array(own.length);
    let edge = own.filter((cell) => cells.beside(cell).some((next) => !places.has(next) && isStart(next)));
    for (let step = 1; edge.length > 0; step += 1) {
      const next: number[] = [];
      for (const cell of edge) {
        const n = places.get(cell) as number;
        if (away[n] !== 0) continue;
        away[n] = step;
        for (const other of cells.beside(cell)) {
          if (away[places.get(other) ?? n] === 0) next.push(other);
        }
      }
      edge = next;
    }
    return away;
  };
  const [near, far] = [steps(isOlder), steps((cell) => !isOlder(cell))];
  return near.map((step, n) => (step === 0 ? 1 : step / (step + ((far[n] as number) || 1))));
}

/** The dates of the land, told for the water beside it too, up to so many cells out. */
function spread({ cells, land, settled }: Reach, steps: number): Float32Array {
  const dates = settled.slice();
  const known = land.slice();
  let edge: number[] = [];
  for (let cell = 0; cell < cells.count; cell += 1) {
    if (land[cell] === 0 && cells.beside(cell).some((next) => land[next] !== 0)) edge.push(cell);
  }
  for (let step = 0; step < steps; step += 1) {
    const found = edge.map((cell) => {
      const years = cells.beside(cell).filter((next) => known[next] !== 0);
      return years.reduce((first, next) => Math.min(first, dates[next] as number), Number.POSITIVE_INFINITY);
    });
    for (const [n, cell] of edge.entries()) {
      dates[cell] = found[n] as number;
      known[cell] = 1;
    }
    edge = [...new Set(edge.flatMap((cell) => cells.beside(cell).filter((next) => known[next] === 0)))];
  }
  return dates;
}
