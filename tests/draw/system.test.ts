import { describe, expect, test } from 'vitest';
import { sightOf } from '../../engine/plan/eye.ts';
import { type Plan, SIGN } from '../../engine/plan/plan.ts';
import { POINT, piecesOf, SystemNumbers } from '../../engine/stages/system/numbers.ts';
import { ballAt, lampAt, markAt, orbitOf, planByHand, SIDE } from './by-hand.ts';

/* The numbers that the lines, the marks and the glare are drawn from. */

function numbersOf(plan: Plan): SystemNumbers {
  const numbers = new SystemNumbers();
  numbers.take(plan, sightOf(plan, [SIDE, SIDE]));
  return numbers;
}

/** One number of the only mark in a picture: how strong its ring is, or its point. */
function markOf(plan: Plan): { readonly ring: number; readonly dot: number } {
  const { count, written } = numbersOf(plan).marks;
  return count === 0 ? { ring: 0, dot: 0 } : { ring: written[3] ?? 0, dot: written[7] ?? 0 };
}

test('nobody can see the corners of a circle', () => {
  for (let radius = 0.5; radius < 40_000; radius *= 1.3) {
    const pieces = piecesOf(radius);
    // The middle of a straight piece lies so many pixels inside the circle.
    const off = radius * (1 - Math.cos(Math.PI / pieces));
    if (pieces < 2048) expect(off).toBeLessThanOrEqual(0.1 + 1e-9);
    expect(pieces).toBeLessThanOrEqual(2048);
  }
});

describe('a ball that grows out of its mark', () => {
  const at = (radius: number) => {
    return markOf(planByHand({ things: [ballAt('it', [0, 0, 0], radius, { sign: radius < SIGN ? 1 : 0 })] }));
  };

  test('starts under the very point and ring that the mark had, and leaves both without a jump', () => {
    expect(at(1 / 720)).toEqual(markOf(planByHand({ things: [markAt('it', [0, 0, 0])] })));
    let last = at(1 / 720);
    for (let radius = 1 / 720; radius < 1.2 * SIGN; radius *= 1.01) {
      const now = at(radius);
      expect(now.ring).toBeLessThanOrEqual(last.ring);
      expect(now.dot).toBeLessThanOrEqual(last.dot);
      expect(last.ring - now.ring).toBeLessThan(0.05);
      expect(last.dot - now.dot).toBeLessThan(0.05);
      last = now;
    }
    expect(last).toEqual({ ring: 0, dot: 0 });
  });

  test('covers its point wholly before that starts to go', () => {
    expect(at(POINT).dot).toBe(1);
    expect(at(3 * POINT).dot).toBe(0);
  });
});

test('a picture with more than there is room for leaves the last ones out, and writes nothing beyond the room', () => {
  const things = Array.from({ length: 3000 }, (_, at) => markAt(`${at}`, [0, 0, 0]));
  const orbits = things.map((_, at) =>
    orbitOf(
      `${at}`,
      [0.1, 0, 0],
      [
        [0.1, 0, 0],
        [0, 0.1, 0],
      ],
    ),
  );
  const lamps = things.map((_, at) => lampAt(`${at}`, [0, 0, 0], 0.01));
  const { marks, orbits: lines, glares, pieces } = numbersOf(planByHand({ things, orbits, lamps }));
  for (const list of [marks, lines, glares]) {
    expect(list.count).toBeGreaterThan(0);
    expect(list.written.byteLength).toBe(list.bytes);
  }
  expect(pieces).toHaveLength(lines.count);
});

test('a lamp whose body has gone clear, or lies far outside of the picture, has no glare in it', () => {
  const glares = (lamp: ReturnType<typeof lampAt>) => numbersOf(planByHand({ lamps: [lamp] })).glares.count;
  expect(glares(lampAt('it', [0, 0, 0], 0.01))).toBe(1);
  expect(glares(lampAt('it', [0, 0, 0], 0.01, { shows: 0 }))).toBe(0);
  expect(glares(lampAt('it', [3, 0, 0], 0.01))).toBe(0);
  // The glare reaches into the picture though the lamp itself does not.
  expect(glares(lampAt('it', [0.55, 0, 0], 0.01))).toBe(1);
});
