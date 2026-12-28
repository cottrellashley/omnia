import type { Grains } from '../../contract/forms.ts';
import type { Point } from '../../contract/places.ts';
import { chanceOf } from './chance.ts';
import { cubeRoot } from './turns.ts';

/**
 * A block of grains, as the chip gets it: the seed that each has grown from, which sort it is of, and how far it grew
 * beside the others. A place belongs to the grain whose seed is nearest, once what each has grown is taken off.
 */
export interface GrownGrains {
  readonly seeds: readonly Grain[];
  /** How many cells the block is cut into along each axis. */
  readonly cells: Point;
  /** For each cell, the seeds that any place in it can belong to, or lie beside: `NEAR` of them, the nearest first. */
  readonly near: readonly number[];
}

export interface Grain {
  readonly at: Point;
  /** Which of the sorts it is of. */
  readonly sort: number;
  /** What is taken off its distance, in metres. */
  readonly grown: number;
}

/** How many seeds are kept for a cell. */
export const NEAR = 12;
const MOST_CELLS = 1_728;

/** How wide each grain of a block would be, if all were alike. */
export function widthOfGrain({ box, count }: Pick<Grains['grains'], 'box' | 'count'>): number {
  return cubeRoot((8 * box[0] * box[1] * box[2]) / count);
}

export function grown({ grains }: Grains): GrownGrains {
  const { box, count, seed, sorts } = grains;
  const chance = chanceOf(seed);
  const each = widthOfGrain(grains);
  // Grains of a sort that grows large take more of the block, so fewer of them make up its share.
  const numbers = sorts.map(({ share, size }) => share / (size * size * size));
  const all = numbers.reduce((sum, number) => sum + number, 0);
  const seeds: Grain[] = [];
  const reach = box.map((half) => half + 0.6 * each) as unknown as Point;
  for (let nth = 0; nth < count; nth += 1) {
    const sort = sortAt(chance.next() * all, numbers);
    const size = sorts[sort]?.size ?? 1;
    let best: Point = [0, 0, 0];
    let most = Number.NEGATIVE_INFINITY;
    // Of a few places, the one that is furthest from all the seeds there are.
    for (let tried = 0; tried < 12; tried += 1) {
      const at = reach.map((half) => half * chance.between(-1, 1)) as unknown as Point;
      const away = Math.min(...seeds.map((other) => apart(at, other.at) - other.grown), 1e30);
      if (away > most) [best, most] = [at, away];
    }
    seeds.push({ at: best, sort, grown: 0.5 * each * (size - 1) });
  }
  const cells = cellsFor(box, each);
  return { seeds, cells, near: nearest(seeds, box, cells) };
}

function sortAt(at: number, numbers: readonly number[]): number {
  let left = at;
  for (const [sort, number] of numbers.entries()) {
    if (left < number) return sort;
    left -= number;
  }
  return numbers.length - 1;
}

function apart(a: Point, b: Point): number {
  const [x, y, z] = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  return Math.sqrt(x * x + y * y + z * z);
}

function cellsFor(box: Point, each: number): Point {
  let wide = each / 2;
  for (;;) {
    const cells = box.map((half) => Math.max(1, Math.ceil((2 * half) / wide))) as unknown as Point;
    if (cells[0] * cells[1] * cells[2] <= MOST_CELLS) return cells;
    wide *= 1.1;
  }
}

/** For each cell, the seeds that are nearest to its middle. */
function nearest(seeds: readonly Grain[], box: Point, cells: Point): number[] {
  const near: number[] = [];
  const middle = (cell: number, axis: 0 | 1 | 2) => box[axis] * ((2 * cell + 1) / cells[axis] - 1);
  for (let z = 0; z < cells[2]; z += 1) {
    for (let y = 0; y < cells[1]; y += 1) {
      for (let x = 0; x < cells[0]; x += 1) {
        const at: Point = [middle(x, 0), middle(y, 1), middle(z, 2)];
        const order = seeds
          .map((seed, nth) => ({ nth, away: apart(at, seed.at) - seed.grown }))
          .sort((one, other) => one.away - other.away || one.nth - other.nth);
        for (let nth = 0; nth < NEAR; nth += 1) near.push(order[Math.min(nth, order.length - 1)]?.nth ?? 0);
      }
    }
  }
  return near;
}
