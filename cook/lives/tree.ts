import type { Heights } from '../../contract/lives.ts';
import type { Tile } from '../../contract/tiles.ts';
import { wordOf } from '../map/entries.ts';
import { type ReachOnFace, reachesInto } from './place.ts';

/** Where something reaches to, and how high the ground lies under it. */
export interface Reaching extends ReachOnFace {
  readonly height: number;
}

export function heightsOf(all: readonly { readonly height: number }[]): Heights {
  let [lowest, highest] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const { height } of all) {
    lowest = Math.min(lowest, height);
    highest = Math.max(highest, height);
  }
  return [Math.floor(lowest), Math.ceil(highest)];
}

export function bothHeights(one: Heights, other: Heights): Heights {
  return [Math.min(one[0], other[0]), Math.max(one[1], other[1])];
}

/** Every tile that may have a page, and all that these lie in, each under a number. */
export class Tree {
  readonly #numbers = new Map<string, number>();
  readonly #tiles: { readonly tile: Tile; readonly over: number; readonly quarters: number[] }[] = [];

  get size(): number {
    return this.#tiles.length;
  }

  numberOf(tile: Tile): number {
    const known = this.#numbers.get(wordOf(tile));
    if (known !== undefined) return known;
    const { face, level, x, y } = tile;
    const above = { face, level: level - 1, x: Math.floor(x / 2), y: Math.floor(y / 2) };
    const over = level > 0 ? this.numberOf(above) : -1;
    const number = this.#tiles.push({ tile, over, quarters: [] }) - 1;
    this.#numbers.set(wordOf(tile), number);
    this.#tiles[over]?.quarters.push(number);
    return number;
  }

  tile(number: number): Tile {
    return this.#at(number).tile;
  }

  /** All of them, in the order of their numbers. A tile has a higher number than the one over it. */
  tiles(): Tile[] {
    return this.#tiles.map(({ tile }) => tile);
  }

  /** The tiles that are not among some, by the finest one among those that each lies in. */
  furtherThan(some: readonly number[]): ReadonlyMap<number, readonly number[]> {
    const among = new Set(some);
    const over = new Map<number, number>();
    const further = new Map<number, number[]>();
    if (among.size === this.size) return further;
    for (const [number, one] of this.#tiles.entries()) {
      const nearest = among.has(number) ? number : over.get(one.over);
      if (nearest === undefined) continue;
      over.set(number, nearest);
      if (nearest === number) continue;
      const inIt = further.get(nearest) ?? [];
      inIt.push(number);
      further.set(nearest, inIt);
    }
    return further;
  }

  /** The number of the tile that a tile is a quarter of. A whole face has none, and that is -1. */
  over(number: number): number {
    return this.#at(number).over;
  }

  /** The tiles that something stands in or reaches into, with the heights of the ground under it. */
  reachedBy(reaches: readonly Reaching[]): Map<number, Heights> {
    const reached = new Map<number, Heights>();
    const goInto = (number: number, there: readonly Reaching[]): void => {
      const { tile, quarters } = this.#at(number);
      const inside = there.filter((one) => reachesInto(one, tile));
      if (inside.length === 0) return;
      reached.set(number, heightsOf(inside));
      for (const quarter of quarters) goInto(quarter, inside);
    };
    for (const [number, { over }] of this.#tiles.entries()) if (over < 0) goInto(number, reaches);
    return reached;
  }

  #at(number: number) {
    const known = this.#tiles[number];
    if (!known) throw new Error(`The directory knows no tile ${number}.`);
    return known;
  }
}
