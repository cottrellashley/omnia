import {
  FACES_A_PAGE,
  LEVELS_OVER,
  MODELS_A_PAGE,
  SHAPES_A_PAGE,
  STAYS_A_PAGE,
  STEPS_KEPT,
} from '../../contract/lives.ts';
import { FACES, FINEST, type Tile } from '../../contract/tiles.ts';
import type { Standing } from './standing.ts';

/*
 * How all that stands on a ground is shared out over pages, by decision note D-0130.
 *
 * A tile is only ever cut into its quarters, and a stretch of dates into its halves. So where a cut falls does not hang
 * on what is there, and one stay more changes only the pages that it lies in.
 */

/** What the cutting knows of a stay. Its times are in nanoseconds since the start of the release. */
export interface Cuttable extends Pick<Standing, 'model' | 'shape'> {
  readonly face: number;
  /** The level that it is kept at by its size, and its place on the face in the steps that are kept there. */
  readonly level: number;
  readonly across: number;
  readonly up: number;
  readonly from: bigint;
  /** The first instant at which it is gone. What is there still is gone just after the present, as far as is known. */
  readonly to: bigint;
  /** Its band by the length of its life, by `bandOf`. */
  readonly band: number;
}

/** A stretch of time that is a power of two long, and begins at a whole number of its own lengths. */
export interface Cell {
  readonly from: bigint;
  readonly length: bigint;
}

/** One page: what stands in a tile during some cells that follow one another. Mostly that is one cell. */
export interface Leaf<Stay extends Cuttable> {
  readonly tile: Tile;
  /** From the start of the first of those cells to the end of the last. */
  readonly during: InTime;
  /** The level that its stays are kept at, or the coarsest of them where several sizes lie in one page. */
  readonly kept: number;
  readonly stays: readonly Stay[];
}

/**
 * What no page has room for, in a tile of the finest level: it stands on one spot, during a cell that is as short as its
 * lives let any page be.
 */
export interface Crowd<Stay extends Cuttable> {
  readonly tile: Tile;
  readonly cell: Cell;
  readonly stays: readonly Stay[];
}

/** Stays that have been shared out over pages, and those that could not be. */
export interface SharedOut<Stay extends Cuttable> {
  readonly leaves: readonly Leaf<Stay>[];
  readonly crowds: readonly Crowd<Stay>[];
}

/** The same, while it is made. */
interface Sharing<Stay extends Cuttable> {
  readonly leaves: Leaf<Stay>[];
  readonly crowds: Crowd<Stay>[];
}

/** Each band holds lives of up to so many times the length of the shortest, as a power of two. */
const TIMES_AS_LONG = 3;

/** Shares stays out over pages. */
export function sharedOut<Stay extends Cuttable>(stays: readonly Stay[]): SharedOut<Stay> {
  const out: Sharing<Stay> = { leaves: [], crowds: [] };
  for (const [face, inside] of partedBy(stays, FACES.length, (stay) => stay.face).entries()) {
    bySize(out, { face, level: 0, x: 0, y: 0 }, inside);
  }
  return { ...out, leaves: joinedInTime(out.leaves) };
}

/**
 * Makes one page of any that follow one another in a tile and hold the very same stays. Where all of a town lasts through
 * a cut in time, all of its pages would be there twice.
 */
function joinedInTime<Stay extends Cuttable>(leaves: readonly Leaf<Stay>[]): Leaf<Stay>[] {
  const inTile = Map.groupBy(leaves, ({ tile: { face, level, x, y } }) => `${face} ${level} ${x} ${y}`);
  return [...inTile.values()].flatMap((there) => {
    const joined: Leaf<Stay>[] = [];
    for (const leaf of there) {
      const at = joined.findIndex((other) => {
        return other.during.to === leaf.during.from && areTheSame(other.stays, leaf.stays);
      });
      const before = joined[at];
      if (before) joined[at] = { ...before, during: { from: before.during.from, to: leaf.during.to } };
      else joined.push(leaf);
    }
    return joined;
  });
}

/** Whether two pages hold the same stays. No cut changes the order in which they come. */
function areTheSame<Stay>(some: readonly Stay[], others: readonly Stay[]): boolean {
  return some.length === others.length && some.every((stay, at) => stay === others[at]);
}

/** Shares out what stands in a tile, from the largest size down. None of it is kept at a coarser level. */
function bySize<Stay extends Cuttable>(out: Sharing<Stay>, tile: Tile, inside: readonly Stay[]): void {
  if (inside.length === 0) return;
  const finest = inside.reduce((level, stay) => Math.max(level, stay.level), 0);
  if (finest <= tile.level + LEVELS_OVER && fits(inside)) {
    out.leaves.push(leafOf(tile, cellRound(inside), inside));
    return;
  }
  const [own, finer] = parted(inside, (stay) => stay.level === tile.level);
  if (own.length > 0) byLife(out, tile, cellRound(own), own);
  for (const [quarter, rest] of quartersOf(tile, finer)) bySize(out, quarter, rest);
}

/** Shares out what is of like size, by how long it lasts, by date and by place. */
function byLife<Stay extends Cuttable>(
  out: Sharing<Stay>,
  tile: Tile,
  cell: Cell,
  inside: readonly Stay[],
): void {
  if (inside.length === 0) return;
  if (fits(inside)) {
    out.leaves.push(leafOf(tile, cell, inside));
    return;
  }
  const longest = inside.reduce((most, { band }) => Math.max(most, band), 0);
  const [own, shorter] = parted(inside, ({ band }) => band === longest);
  if (fits(own)) {
    out.leaves.push(leafOf(tile, cell, own));
    byLife(out, tile, cell, shorter);
    return;
  }
  const half = cell.length / 2n;
  if (half >= leastOf(longest)) {
    const middle = cell.from + half;
    const [before, after] = [
      inside.filter(({ from }) => from < middle),
      inside.filter(({ to }) => to > middle),
    ];
    byLife(out, tile, { from: cell.from, length: half }, before);
    byLife(out, tile, { from: middle, length: half }, after);
    return;
  }
  if (tile.level < FINEST) {
    for (const [quarter, rest] of quartersOf(tile, inside)) byLife(out, quarter, cell, rest);
    return;
  }
  out.crowds.push({ tile, cell, stays: own });
  byLife(out, tile, cell, shorter);
}

function leafOf<Stay extends Cuttable>(tile: Tile, cell: Cell, stays: readonly Stay[]): Leaf<Stay> {
  const during = { from: cell.from, to: endOf(cell) };
  return { tile, during, kept: stays.reduce((level, stay) => Math.min(level, stay.level), FINEST), stays };
}

/** Whether some stays are few and light enough for one page. */
function fits(stays: readonly Cuttable[]): boolean {
  if (stays.length > STAYS_A_PAGE) return false;
  const { bytes, faces, models } = loadOf(stays);
  return bytes <= SHAPES_A_PAGE && faces <= FACES_A_PAGE && models <= MODELS_A_PAGE;
}

/** How much some stays bring into a page: the bytes and the faces of their shapes, and how many models they are copies of. */
export function loadOf(stays: readonly Cuttable[]): Record<'bytes' | 'faces' | 'models', number> {
  let [bytes, faces] = [0, 0];
  const models = new Set<string>();
  for (const { model, shape } of stays) {
    bytes += shape?.bytes.length ?? 0;
    faces += shape?.faces ?? 0;
    if (model) models.add(model.page);
  }
  return { bytes, faces, models: models.size };
}

/** The band of a stay by the length of its life. It is counted from the digits of the length alone. */
export function bandOf({ from, to }: InTime): number {
  return Math.floor(((to - from).toString(2).length - 1) / TIMES_AS_LONG);
}

/** The least stretch that a page of a band serves: half of the longest life that the band can hold. */
export function leastOf(band: number): bigint {
  return 2n ** BigInt((band + 1) * TIMES_AS_LONG - 1);
}

/** The shortest cell that holds some stretches of time, from the first start to the last end. */
export function cellRound(stretches: readonly InTime[]): Cell {
  const { from, to } = stretchRound(stretches);
  // Two instants lie in one cell where they agree in all digits but the last few.
  const apart = from ^ (to - 1n);
  const length = apart === 0n ? 1n : 2n ** BigInt(apart.toString(2).length);
  return { from: (from / length) * length, length };
}

type InTime = Pick<Cuttable, 'from' | 'to'>;

/** From the first start of some stretches to the last end. */
export function stretchRound(stretches: readonly InTime[]): InTime {
  let { from, to } = stretches[0] ?? { from: 0n, to: 1n };
  for (const stretch of stretches) {
    if (stretch.from < from) from = stretch.from;
    if (stretch.to > to) to = stretch.to;
  }
  return { from, to };
}

/** The quarters of a tile that anything stands in: the lower two from the left, and then the upper two. */
function quartersOf<Stay extends Cuttable>(tile: Tile, inside: readonly Stay[]): [Tile, Stay[]][] {
  const { face, level, x, y } = tile;
  const quarters = partedBy(inside, 4, (stay) => {
    const steps = STEPS_KEPT * 2 ** (stay.level - level - 1);
    return Math.floor(stay.across / steps) - 2 * x + 2 * (Math.floor(stay.up / steps) - 2 * y);
  });
  return quarters.flatMap((stays, at): [Tile, Stay[]][] => {
    if (stays.length === 0) return [];
    return [[{ face, level: level + 1, x: 2 * x + (at % 2), y: 2 * y + Math.floor(at / 2) }, stays]];
  });
}

function parted<Stay>(stays: readonly Stay[], isFirst: (stay: Stay) => boolean): [Stay[], Stay[]] {
  const [first, rest]: [Stay[], Stay[]] = [[], []];
  for (const stay of stays) (isFirst(stay) ? first : rest).push(stay);
  return [first, rest];
}

function partedBy<Stay>(stays: readonly Stay[], parts: number, partOf: (stay: Stay) => number): Stay[][] {
  const all = Array.from({ length: parts }, (): Stay[] => []);
  for (const stay of stays) (all[partOf(stay)] as Stay[]).push(stay);
  return all;
}

/** The first instant after a cell. */
export function endOf({ from, length }: Cell): bigint {
  return from + length;
}
