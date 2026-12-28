import { describe, expect, test } from 'vitest';
import { standingOf } from '../../cook/ground/standing.ts';
import type { Plan, Ring } from '../../kit/templates/building/polygon.ts';
import type { Face } from '../../kit/templates/building/solid.ts';
import { ALWAYS, blockOn, gableOn } from './built.ts';

const outline: Ring = [
  [0, 0],
  [12, 0],
  [12, 8],
  [0, 8],
];
const plan: Plan = { outline, yards: [] };

describe('a building that is made ready to hide others', () => {
  test('has the planes of its slopes over it, each once', () => {
    const { at, faces, bodies } = gableOn({ at: [30, 40, 2], outline, height: 5 }, 3);
    const south = faces[4] as Face;
    // The same slope in two pieces is still one slope.
    const [a, b, c, d] = south.corners as [never, never, never, never];
    const inPieces: Face[] = [
      ...faces.filter((face) => face !== south),
      { ...south, corners: [a, b, c] },
      { ...south, corners: [a, c, d] },
    ];
    const made = standingOf({ plan, from: 0, height: 5 }, inPieces, at, ALWAYS);
    expect(made.bodies).toHaveLength(1);
    const tops = (made.bodies[0]?.tops ?? []).map((top) =>
      top.map((number) => Math.round(number * 1000) / 1000 + 0),
    );
    expect(tops.toSorted()).toEqual(
      [[...(bodies[0]?.tops[0] ?? [])], [...(bodies[0]?.tops[1] ?? [])]].toSorted(),
    );
    expect(made.rim).toBe(0);
  });

  test('knows how far the rim stands over its flat roof', () => {
    const { at, faces, bodies } = blockOn({ outline, height: 9 });
    const sunk = faces.map((face): Face => {
      return face.sort === 'deck'
        ? { ...face, corners: face.corners.map(([east, north]) => [east, north, 8.25] as const) }
        : face;
    });
    const made = standingOf({ plan, from: 0, height: 9 }, sunk, at, ALWAYS);
    expect(made.rim).toBe(0.75);
    expect(made.bodies).toEqual(bodies);
  });
});
