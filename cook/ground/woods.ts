import type { FromTo, Stood, Wood } from '../../contract/ground-crowds.ts';
import type { Offset } from '../../contract/plane.ts';
import { seedIn, thrown } from '../../contract/seeds.ts';

/*
 * The trees of a wood, from the line round it.
 *
 * A net of even squares lies over the whole ground, and its corner is the middle of that. Each square has one tree, at a
 * place that it has by chance, and the tree is there where that place lies inside the line. So where a tree stands and how
 * large it is follow from its square, from how far apart they stand, and from the name of the crowd. Another line round the
 * wood moves none of them, and two woods that meet go over into each other.
 */

/** How far a tree stands from the middle of its square at most, as a share of half its width. So no two stand in one place. */
const STRAYS = 0.86;
/** How much of its width a tree has from its height. The rest is by chance: a high tree is wide, and not each as wide. */
const FROM_HEIGHT = 0.7;

export function treesIn(crowd: string, { within, apart, high, wide }: Wood): Stood[] {
  const own = seedOf(crowd);
  const trees: Stood[] = [];
  for (const [row, edges] of edgesByRow(within, apart)) {
    const [west, east] = widthOf(edges);
    for (let column = Math.floor(west / apart); column <= Math.floor(east / apart); column += 1) {
      const seed = seedIn(seedIn(own, column), row);
      const inSquare = (part: number) => 0.5 + STRAYS * (thrown(seed, part) - 0.5);
      const at: Offset = [apart * (column + inSquare(0)), apart * (row + inSquare(1))];
      if (!isInside(edges, at)) continue;
      const [tall, broad] = [thrown(seed, 2), thrown(seed, 3)];
      trees.push([...at, between(high, tall), between(wide, FROM_HEIGHT * tall + (1 - FROM_HEIGHT) * broad)]);
    }
  }
  return trees;
}

/** The seed of a crowd, out of the letters of its name. */
function seedOf(name: string): number {
  return Array.from(name).reduce((seed, letter) => seedIn(seed, letter.codePointAt(0) as number), 0);
}

function between([from, to]: FromTo, share: number): number {
  return from + share * (to - from);
}

type Edge = readonly [from: Offset, to: Offset];

/** The edges of a line that closes, by the rows of the net that each of them passes through. */
function edgesByRow(line: readonly Offset[], apart: number): Map<number, Edge[]> {
  const rows = new Map<number, Edge[]>();
  let from = line.at(-1) as Offset;
  for (const to of line) {
    const [low, high] = [Math.min(from[1], to[1]), Math.max(from[1], to[1])];
    for (let row = Math.floor(low / apart); row <= Math.floor(high / apart); row += 1) {
      const others = rows.get(row);
      if (others) others.push([from, to]);
      else rows.set(row, [[from, to]]);
    }
    from = to;
  }
  return rows;
}

function widthOf(edges: readonly Edge[]): readonly [west: number, east: number] {
  return edges.reduce<readonly [number, number]>(
    ([west, east], [[one], [other]]) => [Math.min(west, one, other), Math.max(east, one, other)],
    [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
  );
}

/** Whether a place lies inside a line, by those of its edges that pass through the row of the place. */
function isInside(edges: readonly Edge[], [east, north]: Offset): boolean {
  let isIn = false;
  for (const [[x, y], [toX, toY]] of edges) {
    if (y > north === toY > north) continue;
    if (east < x + ((north - y) / (toY - y)) * (toX - x)) isIn = !isIn;
  }
  return isIn;
}
