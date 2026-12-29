import { describe, expect, test } from 'vitest';
import { ROOFS } from '../../../contract/buildings.ts';
import type { Offset } from '../../../contract/plane.ts';
import { facesOf, mostFacesOf } from '../../../kit/templates/building/faces.ts';
import { areaOf, isOn, linesOf, type Plan, planOf } from '../../../kit/templates/building/polygon.ts';
import type { Corner, Face, Solid } from '../../../kit/templates/building/solid.ts';
import { mostStandingOn } from '../../../kit/templates/building/standing.ts';
import { randomWholes } from '../../random.ts';
import { openEdges, randomRounds, randomSolids } from './forms.ts';

const solids = [...randomSolids(1n, 1000), ...randomRounds(3n, 200)];
const isOnRoof = ({ sort }: Face) => sort === 'unit' || sort === 'tank';

/** How much of the ground a face covers, seen from above. It is less than 0 where the face looks down. */
function spread({ corners }: Face): number {
  return areaOf(corners.map(([x, y]): Offset => [x, y]));
}

function areaOfPlan(plan: Plan): number {
  return linesOf(plan).reduce((sum, ring) => sum + areaOf(ring), 0);
}

function normalOf({ corners }: Face): Corner {
  const [a, b, c] = corners as [Corner, Corner, Corner];
  const [uX, uY, uZ] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vX, vY, vZ] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const normal = [uY * vZ - uZ * vY, uZ * vX - uX * vZ, uX * vY - uY * vX];
  const length = Math.hypot(...normal);
  return normal.map((far) => far / length) as unknown as Corner;
}

/** What a closed outside holds, over a height. The bottom need not be there, because it lies at that height. */
function volumeOver(faces: readonly Face[], height: number): number {
  return faces.reduce((sum, { corners }) => {
    const [first] = corners as [Corner];
    for (let at = 1; at + 1 < corners.length; at += 1) {
      const [b, c] = [corners[at] as Corner, corners[at + 1] as Corner];
      const flat = areaOf([first, b, c].map(([x, y]): Offset => [x, y]));
      sum += (flat * (first[2] + b[2] + c[2] - 3 * height)) / 3;
    }
    return sum;
  }, 0);
}

function footOf({ from, foot }: Solid): number {
  return from > 0 ? from : 0 - foot;
}

describe('the outside of 1,200 random buildings', () => {
  test('is closed everywhere but at its foot', () => {
    for (const solid of solids) {
      const outside = facesOf(solid).filter((face) => !isOnRoof(face));
      const foot = footOf(solid);
      const open = openEdges(outside).filter(([a, b]) => a[2] !== foot || b[2] !== foot);
      expect(open, JSON.stringify(solid)).toEqual([]);
    }
  });

  test('covers its plan once, seen from above', () => {
    for (const solid of solids) {
      const outside = facesOf(solid).filter((face) => !isOnRoof(face));
      const covered = outside.reduce((sum, face) => sum + spread(face), 0);
      expect(Math.abs(covered - areaOfPlan(solid.plan)), JSON.stringify(solid)).toBeLessThan(0.01);
      for (const face of outside) expect(spread(face)).toBeGreaterThan(-1e-3);
    }
  });

  test('is made of flat faces with three corners or four', () => {
    for (const solid of solids) {
      for (const face of facesOf(solid)) {
        expect([3, 4]).toContain(face.corners.length);
        if (face.corners.length === 3) continue;
        const [first, , , last] = face.corners as [Corner, Corner, Corner, Corner];
        const normal = normalOf(face);
        const off = normal.reduce(
          (sum, far, at) => sum + far * ((last[at] as number) - (first[at] as number)),
          0,
        );
        expect(Math.abs(off), JSON.stringify([solid, face])).toBeLessThan(0.002);
      }
    }
  });

  test('looks outward', () => {
    for (const solid of solids) {
      for (const face of facesOf(solid)) {
        if (face.sort !== 'wall') continue;
        const [a, b] = face.corners as [Corner, Corner];
        const [x, y, up] = normalOf(face);
        expect(Math.abs(up)).toBeLessThan(1e-9);
        const middle: Offset = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const aside = (far: number): Offset => [middle[0] + far * x, middle[1] + far * y];
        expect(
          [isOn(solid.plan, aside(1e-4)), isOn(solid.plan, aside(-1e-4))],
          JSON.stringify([solid, face]),
        ).toEqual([false, true]);
      }
    }
  });

  test('begins at its foot, and no wall ends over the roof', () => {
    for (const solid of solids) {
      const heights = facesOf(solid)
        .filter((face) => !isOnRoof(face))
        .flatMap(({ corners }) => corners.map(([, , up]) => up));
      expect(Math.min(...heights)).toBe(footOf(solid));
      expect(Math.max(...heights), JSON.stringify(solid)).toBeLessThan(
        solid.height + solid.roof.height + 1e-6,
      );
      expect(Math.max(...heights)).toBeGreaterThan(solid.height - 1e-6);
    }
  });

  test('has a low rim painted along all edges of a flat roof, and no faces for it', () => {
    let count = 0;
    // One roof in seven is flat, and few of those have a low rim. So this takes more of them than the others do.
    for (const solid of randomSolids(29n, 2000)) {
      const faces = facesOf(solid);
      const painted = faces.filter(({ rim }) => rim !== undefined);
      if (painted.length === 0) continue;
      count += 1;
      expect(faces.some(({ sort }) => sort === 'rim')).toBe(false);
      expect(painted).toEqual(faces.filter(({ sort }) => sort === 'deck'));
      /** How long all sides are that are said to have a rim. */
      const long = painted.reduce((sum, { corners, rim }) => {
        expect(rim?.high).toBe(solid.roof.rim);
        expect(rim?.high).toBeLessThanOrEqual(0.7);
        const four = corners.length === 4 ? corners : [...corners, corners[2] as Corner];
        return four.reduce((sum, [x, y, up], at) => {
          expect(up).toBe(solid.height);
          const [toX, toY] = four[(at + 1) % 4] as Corner;
          return sum + (((rim?.sides ?? 0) >> at) % 2) * Math.hypot(toX - x, toY - y);
        }, sum);
      }, 0);
      const round = linesOf(solid.plan).flatMap((ring) => {
        return ring.map(([x, y], at) => {
          const [toX, toY] = ring[(at + 1) % ring.length] as Offset;
          return Math.hypot(toX - x, toY - y);
        });
      });
      expect(Math.abs(long - round.reduce((sum, one) => sum + one, 0)), JSON.stringify(solid)).toBeLessThan(
        1e-6,
      );
    }
    expect(count).toBeGreaterThan(40);
  });

  test('has boxes on its roof that are closed everywhere but where they stand on it', () => {
    for (const solid of solids) {
      const boxes = facesOf(solid).filter(({ sort }) => sort === 'unit');
      const deck = Math.min(...boxes.flatMap(({ corners }) => corners.map(([, , up]) => up)));
      const open = openEdges(boxes).filter(([a, b]) => a[2] !== deck || b[2] !== deck);
      expect(open, JSON.stringify(solid)).toEqual([]);
    }
  });

  test('has nothing on its roof that hangs over an edge or rises further than it may', () => {
    let count = 0;
    for (const solid of solids) {
      for (const face of facesOf(solid).filter(isOnRoof)) {
        count += 1;
        for (const [x, y, up] of face.corners) {
          expect(isOn(solid.plan, [x, y]), JSON.stringify(solid)).toBe(true);
          const over = up - (solid.height - solid.roof.rim);
          expect(over).toBeGreaterThan(-1e-9);
          expect(over).toBeLessThan(mostStandingOn(solid.roof) + 1e-9);
        }
      }
    }
    expect(count).toBeGreaterThan(1000);
  });
});

describe('a roof', () => {
  const box = planOf([
    [-10, -4],
    [10, -4],
    [10, 4],
    [-10, 4],
  ]) as Plan;
  const under = (shape: Solid['roof']['shape'], along = 90): Solid => {
    const none = { rim: 0, lifts: 0, plant: 0, tanks: 0 };
    const isCut = shape === 'cut';
    const roof = { shape, height: shape === 'flat' ? 0 : 3, along, ...none };
    const cut = { top: isCut ? 0.5 : 0, leans: isCut ? ([2, -1] as const) : ([0, 0] as const) };
    return { plan: box, from: 0, foot: 1, height: 6, roof: { ...roof, ...cut }, floor: 3, bay: 3, chance: 7 };
  };
  const holds = (solid: Solid) => volumeOver(facesOf(solid), -1);
  // Under the walls lie 160 square metres, 7 metres high from the foot.
  const walls = 160 * 7;

  test('that is flat ends where the walls do', () => {
    expect(holds(under('flat'))).toBeCloseTo(walls, 6);
    expect(facesOf(under('flat')).map(({ sort }) => sort)).toEqual(['wall', 'wall', 'wall', 'wall', 'deck']);
  });

  test('with two slopes holds half of the box over the walls, whichever way it runs', () => {
    expect(holds(under('gabled'))).toBeCloseTo(walls + (160 * 3) / 2, 6);
    expect(holds(under('gabled', 0))).toBeCloseTo(walls + (160 * 3) / 2, 6);
    const [front] = facesOf(under('gabled')).filter(({ edge }) => edge === 1);
    expect(front?.corners).toEqual([
      [10, -4, -1],
      [10, 0, -1],
      [10, 0, 9],
      [10, -4, 6],
    ]);
  });

  test('that goes round a yard has a ridge over each wing, and comes down to the street and to the yard', () => {
    const yard = [
      [-6, -2],
      [6, -2],
      [6, 2],
      [-6, 2],
    ] as const;
    const plan = planOf(box.outline, [yard]) as Plan;
    for (const shape of ['gabled', 'hipped'] as const) {
      const one = under(shape);
      const solid: Solid = { ...one, plan, roof: { ...one.roof, height: 1, goesRound: true } };
      // On every way across a wing the roof is a triangle.
      const ground = 160 - 12 * 4;
      expect(holds(solid)).toBeCloseTo(ground * 7 + (ground * 1) / 2, 6);
      const slopes = facesOf(solid).filter(({ sort }) => sort === 'slope');
      expect(slopes.length).toBe(8);
      const high = slopes.flatMap(({ corners }) => corners.filter(([, , up]) => up > 6));
      const ridge = [
        [-8, -3, 7],
        [8, -3, 7],
        [8, 3, 7],
        [-8, 3, 7],
      ];
      expect(new Set(high.map(String))).toEqual(new Set(ridge.map(String)));
    }
  });

  test('with one slope holds half of the box too, and falls away to the right of whoever walks along it', () => {
    expect(holds(under('shed'))).toBeCloseTo(walls + (160 * 3) / 2, 6);
    const high = facesOf(under('shed')).flatMap(({ corners }) => corners.filter(([, , up]) => up > 8.99));
    expect(new Set(high.map(([, y]) => y))).toEqual(new Set([4]));
  });

  test('with four slopes ends in a line as long as the building is longer than wide', () => {
    // A ridge of 12 metres over a base of 20 by 8: a wedge in the middle and two half pyramids at the ends.
    expect(holds(under('hipped'))).toBeCloseTo(walls + (12 * 8 * 3) / 2 + (8 * 8 * 3) / 3, 6);
  });

  test('that comes to a point holds a third of the box', () => {
    expect(holds(under('pyramid'))).toBeCloseTo(walls + (160 * 3) / 3, 6);
  });

  test('that is cut off holds what a whole pyramid does without its upper part, wherever its top leans', () => {
    // Half as wide and half as long, and cut off half way up: a pyramid 6 m high without one 3 m high.
    expect(holds(under('cut'))).toBeCloseTo(walls + (160 * 6) / 3 - (40 * 3) / 3, 6);
    const [top] = facesOf(under('cut')).slice(-1);
    expect(top?.corners).toEqual([
      [-3, -3, 9],
      [7, -3, 9],
      [7, 1, 9],
      [-3, 1, 9],
    ]);
  });

  test('that is cut off over a yard rises from every wall by one slope, and ends level', () => {
    const plan = planOf(box.outline, [
      [
        [-2, -1],
        [2, -1],
        [2, 1],
        [-2, 1],
      ],
    ]) as Plan;
    const solid = { ...under('cut'), plan };
    const roof = facesOf(solid).filter(({ sort }) => sort === 'slope');
    const heights = roof.flatMap(({ corners }) => corners.map(([, , up]) => up));
    expect(Math.max(...heights)).toBeCloseTo(9, 6);
    const level = roof.filter((face) => normalOf(face)[2] > 0.999);
    // The slopes end 2 m in from each side of a box of 20 by 8, and the yard of 4 by 2 stays open.
    expect(level.reduce((sum, face) => sum + spread(face), 0)).toBeCloseTo(16 * 4 - 4 * 2, 6);
  });

  test('that is round holds more than that and less than all of the box', () => {
    const held = holds(under('dome')) - walls;
    expect(held).toBeGreaterThan(160);
    expect(held).toBeLessThan(480);
  });

  test('over an outline that it cannot stand on becomes something plain and closed, and never throws', () => {
    const from = randomWholes(2n);
    for (let round = 0; round < 1000; round += 1) {
      // Corners anywhere: most of these lines cross themselves.
      const outline = Array.from(
        { length: from(3, 12) },
        (): Offset => [from(-20, 20) / 4, from(-20, 20) / 4],
      );
      const plan = planOf(outline);
      if (!plan) continue;
      for (const shape of ROOFS) {
        const solid = { ...under(shape), plan };
        const faces = facesOf(solid);
        expect(faces.length).toBeGreaterThan(3);
        const open = openEdges(faces).filter(([a, b]) => a[2] !== -1 || b[2] !== -1);
        expect(open, JSON.stringify([shape, outline])).toEqual([]);
      }
    }
  });
});

test('how many faces a building has at most is known without making them', () => {
  const from = randomWholes(31n);
  let least = 0;
  for (const { plan: _, ...solid } of randomSolids(37n, 3000)) {
    // A box that is a little crooked, with a yard or without one.
    const box = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ].map(([x, y]): Offset => {
      const [wide, deep] = [from(40, 60) / 10, from(40, 60) / 10];
      return [(2 * (x as number) - 1) * wide, (2 * (y as number) - 1) * deep];
    });
    const yard = box.map(([x, y]): Offset => [0.4 * x, 0.4 * y]);
    const plan = planOf(box, from(0, 2) === 0 ? [yard] : []) as Plan;
    const isBare = from(0, 4) > 0;
    const roof = { ...solid.roof, ...(isBare && { rim: 0, lifts: 0, plant: 0, tanks: 0 }) };
    const [most, count] = [mostFacesOf({ ...solid, plan, roof }), facesOf({ ...solid, plan, roof }).length];
    expect(count).toBeLessThanOrEqual(most);
    expect(most - count).toBeLessThanOrEqual(1);
    if (most > count) least += 1;
  }
  // Only a gabled roof on a crooked box may have one face less.
  expect(least).toBeLessThan(700);
  for (const solid of randomRounds(41n, 500)) {
    expect(facesOf(solid).length).toBeLessThanOrEqual(mostFacesOf(solid));
  }
});
