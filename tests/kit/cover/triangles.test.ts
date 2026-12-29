import { describe, expect, test } from 'vitest';
import type { Offset } from '../../../contract/plane.ts';
import { type Triangle, trianglesIn } from '../../../kit/templates/cover/triangles.ts';
import { randomWholes } from '../../random.ts';

/** Random numbers from 0 to 1, the same on every run. */
function random(seed: bigint): () => number {
  const next = randomWholes(seed);
  return () => next(0, 2 ** 24) / 2 ** 24;
}

/** Twice the area of a triangle: more than 0 where it goes round leftward. */
function turn(a: Offset, b: Offset, c: Offset): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
}

function areaOf(line: readonly Offset[]): number {
  return line.reduce((sum, [x, y], at) => {
    const [nextX, nextY] = line[(at + 1) % line.length] as Offset;
    return sum + (x * nextY - nextX * y) / 2;
  }, 0);
}

/** The slow and obviously right way: how often a line goes round a place that lies on none of its edges. */
function timesRound(line: readonly Offset[], [x, y]: Offset): number {
  let sum = 0;
  for (const [at, one] of line.entries()) {
    const other = line[(at + 1) % line.length] as Offset;
    const [from, to] = [one, other].map(([toX, toY]) => Math.atan2(toY - y, toX - x)) as [number, number];
    let angle = to - from;
    while (angle > Math.PI) angle -= 2 * Math.PI;
    while (angle < -Math.PI) angle += 2 * Math.PI;
    sum += angle;
  }
  return Math.round(sum / (2 * Math.PI));
}

function cornersOf(line: readonly Offset[], { corners }: Triangle): [Offset, Offset, Offset] {
  return corners.map((at) => line[at]) as [Offset, Offset, Offset];
}

function isIn([a, b, c]: readonly [Offset, Offset, Offset], place: Offset): boolean {
  const turns = [turn(a, b, place), turn(b, c, place), turn(c, a, place)];
  return turns.every((one) => one > 0) || turns.every((one) => one < 0);
}

/** A line round a middle that never crosses itself, with corners that lie near and far. */
function star(many: number, next: () => number): Offset[] {
  return Array.from({ length: many }, (_, at) => {
    const angle = ((at + 0.8 * next()) / many) * 2 * Math.PI;
    const far = 200 + 3000 * next();
    return [Math.round(far * Math.cos(angle)), Math.round(far * Math.sin(angle))];
  });
}

/**
 * What every cut has to hold: no more triangles than there may be, the whole area, and each side of the line once, but for
 * those that are cuts themselves.
 */
function expectSound(line: readonly Offset[], cuts?: readonly boolean[]): readonly Triangle[] {
  const triangles = trianglesIn(line, cuts);
  expect(triangles.length).toBe(line.length - 2);
  const areas = triangles.map((one) => turn(...cornersOf(line, one)) / 2);
  expect(Math.min(...areas)).toBeGreaterThanOrEqual(0);
  expect(areas.reduce((sum, area) => sum + area, 0)).toBe(areaOf(line));
  const sides = triangles.flatMap(({ corners, onLine }) => {
    return corners.flatMap((from, at) => (onLine[at] ? [[from, corners[(at + 1) % 3]]] : []));
  });
  expect(sides.sort((a, b) => (a[0] as number) - (b[0] as number))).toEqual(
    line.map((_, at) => [at, (at + 1) % line.length]).filter(([at]) => !cuts?.[at as number]),
  );
  return triangles;
}

describe('triangles in a line that closes', () => {
  test('cover just what the line goes round', () => {
    const next = random(15n);
    for (let round = 0; round < 60; round += 1) {
      const line = star(3 + Math.floor(next() * 60), next);
      const triangles = expectSound(line).map((one) => cornersOf(line, one));
      for (let count = 0; count < 40; count += 1) {
        const place: Offset = [6400 * next() - 3200, 6400 * next() - 3200];
        const covered = triangles.filter((three) => isIn(three, place)).length;
        expect(covered).toBe(timesRound(line, place) + 0);
      }
    }
  });

  test('know which sides of the line are cuts, and count those to none of it', () => {
    const next = random(16n);
    for (let round = 0; round < 60; round += 1) {
      const line = star(3 + Math.floor(next() * 60), next);
      const cuts = line.map(() => next() < 0.4);
      const corners = (triangles: readonly Triangle[]) => triangles.map(({ corners }) => corners);
      expect(corners(expectSound(line, cuts))).toEqual(corners(trianglesIn(line)));
    }
  });

  test('keep a hole open that a cut without a width joins to the line round it', () => {
    const line: Offset[] = [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, 50],
      [30, 50],
      [30, 70],
      [70, 70],
      [70, 30],
      [30, 30],
      [30, 50],
      [0, 50],
    ];
    const triangles = expectSound(line).map((one) => cornersOf(line, one));
    expect(triangles.some((three) => isIn(three, [50.5, 49.3]))).toBe(false);
    for (const place of [
      [10.5, 20.3],
      [85.5, 50.3],
      [50.5, 90.3],
      [15.5, 71.3],
    ] as const) {
      expect(triangles.filter((three) => isIn(three, place)).length).toBe(1);
    }
  });

  test('take a line that touches itself at a corner', () => {
    const line: Offset[] = [
      [0, 0],
      [40, 0],
      [40, 40],
      [80, 40],
      [80, 80],
      [40, 80],
      [40, 40],
      [0, 40],
    ];
    const triangles = expectSound(line).map((one) => cornersOf(line, one));
    expect(triangles.some((three) => isIn(three, [60.5, 20.3]))).toBe(false);
    expect(triangles.filter((three) => isIn(three, [60.5, 60.3])).length).toBe(1);
  });

  test('end where a line crosses itself or doubles back', () => {
    const crossed: Offset[] = [
      [0, 0],
      [100, 100],
      [100, 0],
      [0, 100],
    ];
    expect(trianglesIn(crossed)).toHaveLength(2);
    const back: Offset[] = [
      [0, 0],
      [50, 0],
      [100, 0],
      [50, 0],
      [50, 50],
    ];
    expect(trianglesIn(back)).toHaveLength(3);
    expect(
      trianglesIn([
        [0, 0],
        [1, 1],
      ]),
    ).toEqual([]);
  });

  test('take no more than a moment for a long shore', () => {
    const line = star(1600, random(4n));
    const start = performance.now();
    expectSound(line);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
