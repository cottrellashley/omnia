import { describe, expect, test } from 'vitest';
import type { Offset } from '../../../contract/plane.ts';
import {
  areaOf,
  boxRound,
  insetBy,
  isConvex,
  isOn,
  linesOf,
  type Plan,
  piecesOf,
  planOf,
} from '../../../kit/templates/building/polygon.ts';
import { trianglesOf } from '../../oracles/triangles.ts';
import { randomWholes } from '../../random.ts';
import { randomSolids } from './forms.ts';

const plans = randomSolids(5n, 1000).map(({ plan }) => plan);
const areaOfPlan = (plan: Plan) => linesOf(plan).reduce((sum, ring) => sum + areaOf(ring), 0);

describe('a plan', () => {
  test('is cut into convex pieces that cover it once, whatever yards it has', () => {
    expect(plans.filter(({ yards }) => yards.length > 1).length).toBeGreaterThan(50);
    for (const plan of plans) {
      const pieces = piecesOf(plan);
      for (const piece of pieces) {
        expect(isConvex(piece), JSON.stringify(plan)).toBe(true);
        expect(areaOf(piece), JSON.stringify(plan)).toBeGreaterThanOrEqual(0);
      }
      expect(pieces.reduce((sum, piece) => sum + areaOf(piece), 0)).toBeCloseTo(areaOfPlan(plan), 6);
    }
  });

  test('is cut into the triangles that the plainest way gives, however long and wild its line is', () => {
    const whole = randomWholes(6n);
    let many = 0;
    for (let round = 0; round < 200; round += 1) {
      const corners = whole(4, 90);
      const outline = Array.from({ length: corners }, (_, at): Offset => {
        // Every third line goes back on itself here and there, and so crosses itself.
        const angle = ((at + (round % 3 === 0 ? whole(-2, 3) : 0)) / corners) * 2 * Math.PI;
        const far = whole(100, 600) / 10;
        return [far * Math.cos(angle), far * Math.sin(angle)];
      });
      const plan = planOf(outline);
      if (!plan || isConvex(plan.outline)) continue;
      expect(piecesOf(plan)).toEqual(trianglesOf(plan.outline));
      many += 1;
    }
    expect(many).toBeGreaterThan(150);
  });

  test('goes round leftward, and its yards rightward, whichever way the recipe has them', () => {
    const [outer, inner]: Offset[][] = [
      [
        [0, 0],
        [0, 9],
        [9, 9],
        [9, 0],
      ],
      [
        [3, 3],
        [6, 3],
        [6, 6],
        [3, 6],
      ],
    ] as [Offset[], Offset[]];
    const plan = planOf(outer as Offset[], [inner as Offset[]]) as Plan;
    expect([areaOf(plan.outline), areaOf(plan.yards[0] as Offset[])]).toEqual([81, -9]);
    expect([isOn(plan, [1, 1]), isOn(plan, [4, 4]), isOn(plan, [10, 4])]).toEqual([true, false, false]);
  });

  test('loses corners that say nothing', () => {
    const plan = planOf([
      [0, 0],
      [4, 0],
      [4, 0],
      [9, 0.001],
      [9, 9],
      [0, 9],
    ]) as Plan;
    expect(plan.outline).toEqual([
      [0, 0],
      [9, 0],
      [9, 9],
      [0, 9],
    ]);
    expect(
      planOf([
        [0, 0],
        [5, 0],
        [9, 0],
      ]),
    ).toBeUndefined();
  });

  test('drawn in keeps as many corners, and lies as far inside as it should', () => {
    let count = 0;
    for (const plan of plans) {
      const inner = insetBy(plan, 0.35);
      if (!inner) continue;
      count += 1;
      expect(linesOf(inner).map(({ length }) => length)).toEqual(linesOf(plan).map(({ length }) => length));
      for (const corner of linesOf(inner).flat()) expect(isOn(plan, corner), JSON.stringify(plan)).toBe(true);
      expect(areaOfPlan(inner)).toBeLessThan(areaOfPlan(plan));
    }
    expect(count).toBeGreaterThan(900);
  });
});

test('no box along an edge of a ring is smaller than its least box, which lies along its longer way', () => {
  for (const { outline } of plans.slice(0, 200)) {
    const { long, wide, along } = boxRound(outline);
    expect(along[0] ** 2 + along[1] ** 2).toBeCloseTo(1, 12);
    expect(long).toBeGreaterThanOrEqual(wide);
    for (const [at, [x, y]] of outline.entries()) {
      const [toX, toY] = outline[(at + 1) % outline.length] as Offset;
      const angle = Math.atan2(toY - y, toX - x);
      const far = (way: number) => {
        const all = outline.map(([a, b]) => a * Math.cos(way) + b * Math.sin(way));
        return Math.max(...all) - Math.min(...all);
      };
      expect(4 * long * wide).toBeLessThan(far(angle) * far(angle + Math.PI / 2) * (1 + 1e-5));
    }
  }
});
