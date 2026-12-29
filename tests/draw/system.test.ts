import { describe, expect, test } from 'vitest';
import { sightOf } from '../../engine/plan/eye.ts';
import { LINE_ENDS, type Plan, SIGN } from '../../engine/plan/plan.ts';
import { POINT, piecesOf, SystemNumbers } from '../../engine/stages/system/numbers.ts';
import { ballAt, lampAt, markAt, orbitOf, planByHand, SIDE } from './by-hand.ts';

/* The numbers that the lines, the marks and the glare are drawn from. */

function numbersOf(plan: Plan): SystemNumbers {
  const numbers = new SystemNumbers();
  numbers.take(plan, sightOf(plan, [SIDE, SIDE]));
  return numbers;
}

/** An eye among the stars that sees so much in perspective. */
const eyeWith = (perspective: number) => {
  return { eye: { frame: 'stars', from: [0, 0], turned: 0, tilt: 0, perspective } } as const;
};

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

test('the trail of what goes round too fast becomes an even ring, and gives as much light in all the while', () => {
  const way = [
    [0.5, 0, 0],
    [0, 0.5, 0],
  ] as const;
  /** How bright the line is where the thing was so much of a turn ago, by the rule in `orbits.wgsl`. */
  const lightOf = (even: number) => {
    const { written } = numbersOf(
      planByHand({ orbits: [{ ...orbitOf('it', [0.5, 0, 0], way), even }] }),
    ).orbits;
    const [faded, bright] = [written[11], written[12]] as [number, number];
    return (ago: number) => bright * (faded + (1 - faded) * (1 - ago) ** 1.5);
  };
  const inAll = (light: (ago: number) => number) => {
    return (
      Array.from({ length: 1000 }, (_, at) => light((at + 0.5) / 1000)).reduce((sum, part) => sum + part) /
      1000
    );
  };
  const trail = inAll(lightOf(0));
  expect(trail).toBeGreaterThan(0.01);
  for (const even of [0.01, 0.3, 0.5, 0.9, 1]) expect(inAll(lightOf(even)) / trail).toBeCloseTo(1, 4);
  const ring = lightOf(1);
  expect(ring(0)).toBeCloseTo(ring(1), 6);
  expect(lightOf(0)(0)).toBeGreaterThan(1.5 * ring(0));
});

describe('in perspective', () => {
  const sees = 0.8;
  const deep = (toward: number) => 1 - sees * toward;

  test('a ball leaves its ring and its point by how large the picture draws it, however deep it lies', () => {
    for (const toward of [-300, -4, 0, 0.9]) {
      for (const drawn of [POINT, 2 * POINT, 0.6 * SIGN, 0.8 * SIGN]) {
        const it = (toward: number) => ballAt('it', [0, 0, toward], drawn * deep(toward), { sign: 1 });
        const [there, here] = [it(toward), it(0)].map((thing) =>
          markOf(planByHand({ things: [thing], ...eyeWith(sees) })),
        );
        expect(there?.ring).toBeCloseTo(here?.ring ?? Number.NaN, 6);
        expect(there?.dot).toBeCloseTo(here?.dot ?? Number.NaN, 6);
      }
    }
    // One that the eye is inside of has neither.
    const round = ballAt('it', [0, 0, 1 / sees], 2, { sign: 1 });
    expect(markOf(planByHand({ things: [round], ...eyeWith(sees) }))).toEqual({ ring: 0, dot: 0 });
  });

  test('a glare reaches as far round a lamp far off as round a near one that the picture draws as large', () => {
    const reachOf = (toward: number) => {
      const lamp = lampAt('it', [0, 0, toward], 0.02 * deep(toward));
      return numbersOf(planByHand({ lamps: [lamp], ...eyeWith(sees) })).glares.written[7];
    };
    for (const toward of [-1000, -3, 0.9]) expect(reachOf(toward)).toBeCloseTo(reachOf(0) ?? Number.NaN, 6);
    expect(reachOf(0)).toBeCloseTo(0.26, 6);
  });

  test('a circle that passes close by the eye has more pieces, because that side of it is drawn larger', () => {
    // The thing is half a circle away from the side that comes nearest.
    const piecesWith = (nearest: number) => {
      const way = [
        [0, 0, -0.5],
        [0.5, 0, 0],
      ] as const;
      const orbit = orbitOf('it', [0, 0, nearest - 1], way);
      return numbersOf(planByHand({ orbits: [orbit], ...eyeWith(sees) })).pieces[0] ?? 0;
    };
    const flat = piecesOf(0.5 * SIDE);
    expect(piecesWith(0)).toBe(flat);
    expect(piecesWith(1.1)).toBe(piecesOf((0.5 * SIDE) / deep(1.1)));
    expect(piecesWith(1.1)).toBeGreaterThan(2 * flat);
    // Closer than where the line ends it needs no more.
    expect(piecesWith(3)).toBe(piecesOf((0.5 * SIDE) / LINE_ENDS));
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
  // So little of its light reaches the eye that it dazzles nobody.
  expect(glares(lampAt('it', [0, 0, 0], 0.01, { glares: 0 }))).toBe(0);
  expect(glares(lampAt('it', [3, 0, 0], 0.01))).toBe(0);
  // The glare reaches into the picture though the lamp itself does not.
  expect(glares(lampAt('it', [0.55, 0, 0], 0.01))).toBe(1);
});
