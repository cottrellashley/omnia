import { describe, expect, test } from 'vitest';
import type { Stood, Wood } from '../../contract/ground-crowds.ts';
import type { Offset } from '../../contract/plane.ts';
import { treesIn } from '../../cook/ground/woods.ts';

/* The trees that a rule puts into a wood, held against what a person would say of each of them by looking. */

const SIZES = { high: [4, 24], wide: [3, 12] } as const;

function woodIn(within: readonly Offset[], apart = 10): Wood {
  return { within, apart, ...SIZES };
}

/** A bay, a headland and a corner that folds back, some 600 m across. */
const COAST: readonly Offset[] = [
  [-310, -240],
  [120, -260],
  [40, -60],
  [260, -90],
  [300, 210],
  [90, 140],
  [-20, 260],
  [-60, 20],
  [-280, 90],
];

/** Whether a line goes round a place: what the corners turn through, seen from there, adds up to a whole round. */
function goesRound(line: readonly Offset[], [east, north]: Offset): boolean {
  const bearings = line.map(([x, y]) => Math.atan2(y - north, x - east));
  const turned = bearings.reduce((sum, bearing, at) => {
    const step = bearing - (bearings.at(at - 1) as number);
    return sum + Math.atan2(Math.sin(step), Math.cos(step));
  }, 0);
  return Math.abs(turned) > Math.PI;
}

function areaOf(line: readonly Offset[]): number {
  const twice = line.reduce((sum, [x, y], at) => {
    const [fromX, fromY] = line.at(at - 1) as Offset;
    return sum + fromX * y - x * fromY;
  }, 0);
  return Math.abs(twice) / 2;
}

const square = (west: number, south: number, across: number): Offset[] => [
  [west, south],
  [west + across, south],
  [west + across, south + across],
  [west, south + across],
];

const named = ([east, north, high, wide]: Stood) => [east, north, high, wide].join();

describe('the trees of a wood', () => {
  const trees = treesIn('oaks', woodIn(COAST));

  test('stand inside the line round it, and nowhere is a gap', () => {
    for (const [east, north] of trees) expect(goesRound(COAST, [east, north])).toBe(true);
    for (let east = -300; east <= 300; east += 7) {
      for (let north = -260; north <= 260; north += 7) {
        const round = square(east - 15, north - 15, 30);
        if (!round.every((corner) => goesRound(COAST, corner))) continue;
        expect(trees.some((tree) => Math.max(Math.abs(tree[0] - east), Math.abs(tree[1] - north)) < 15)).toBe(
          true,
        );
      }
    }
  });

  test('are as many as the way from one to the next says', () => {
    expect(trees.length / (areaOf(COAST) / 100)).toBeCloseTo(1, 1);
    const closer = treesIn('oaks', woodIn(COAST, 5));
    expect(closer.length / (areaOf(COAST) / 25)).toBeCloseTo(1, 1);
  });

  test('stand in no two places at once, and in no rows', () => {
    const isClose = ([east, north]: Stood, [x, y]: Stood) => Math.hypot(x - east, y - north) < 1;
    expect(trees.filter((tree, at) => trees.some((other, to) => to > at && isClose(tree, other)))).toEqual(
      [],
    );
    const inSquare = trees.map(([east]) => (((east % 10) + 10) % 10) / 10);
    for (const tenth of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const share = inSquare.filter((place) => Math.floor(place * 10) === tenth).length / trees.length;
      expect(Math.abs(share - 0.116)).toBeLessThan(0.05);
    }
  });

  test('are of all sizes from the least to the most, and the high ones are wide', () => {
    for (const [, , high, wide] of trees) {
      expect(high >= 4 && high <= 24 && wide >= 3 && wide <= 12).toBe(true);
    }
    const mean = (some: readonly Stood[], of: (tree: Stood) => number) => {
      return some.reduce((sum, tree) => sum + of(tree), 0) / some.length;
    };
    expect(mean(trees, (tree) => tree[2])).toBeCloseTo(14, 0);
    const [low, tall] = [trees.filter((tree) => tree[2] < 14), trees.filter((tree) => tree[2] >= 14)];
    expect(mean(tall, (tree) => tree[3]) - mean(low, (tree) => tree[3])).toBeGreaterThan(2);
  });

  test('stay where they are when the line round them changes, and two woods that meet have each tree once', () => {
    const all = treesIn('oaks', woodIn([...square(-200, -200, 400)])).map(named);
    const [west, east]: Offset[][] = [
      [
        [-200, -200],
        [31, -200],
        [-17, 200],
        [-200, 200],
      ],
      [
        [31, -200],
        [200, -200],
        [200, 200],
        [-17, 200],
      ],
    ];
    const parts = [west, east].flatMap((part) => treesIn('oaks', woodIn(part as Offset[])).map(named));
    expect(parts.toSorted()).toEqual(all.toSorted());
  });

  test('are the same each time, and others in a crowd of another name', () => {
    expect(treesIn('oaks', woodIn(COAST))).toEqual(trees);
    const pines = new Set(treesIn('pines', woodIn(COAST)).map(named));
    expect(trees.filter((tree) => pines.has(named(tree)))).toEqual([]);
  });

  test('go round either way', () => {
    const other = treesIn('oaks', woodIn(COAST.toReversed()));
    expect(other.map(named).toSorted()).toEqual(trees.map(named).toSorted());
  });
});
