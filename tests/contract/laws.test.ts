import { describe, expect, test } from 'vitest';
import {
  coverAt,
  coverAtHalf,
  fullnessAt,
  type Law,
  lawOf,
  type Measures,
  measured,
  placeOf,
  shareBelow,
} from '../../contract/laws.ts';
import { radiusOf, type Spread } from '../../contract/spreads.ts';

/** Spreads of every sort, with what makes each of them hard. */
const SPREADS: readonly (readonly [string, Spread])[] = [
  ['an even ball', { ball: { radius: 7 } }],
  ['a ball that is dense in its middle', { ball: { radius: 7, half: 1.1 } }],
  ['a ball that hardly thins out', { ball: { radius: 7, half: 3.7 } }],
  ['an even disc', { disc: { radius: 40, thick: 3 } }],
  ['an even ring', { disc: { radius: 40, hole: 25, thick: 0.5 } }],
  ['a disc that is dense in its middle', { disc: { radius: 40, half: 9, thick: 2 } }],
  ['a ring that thins out', { disc: { radius: 40, hole: 6, half: 17, thick: 2 } }],
  ['a ring that crowds round its hole', { disc: { radius: 40, hole: 20, half: 24.1, thick: 2 } }],
];

describe.each(SPREADS)('%s', (_, spread) => {
  const law = lawOf(spread);
  const radius = radiusOf(spread);
  const [shape] = Object.values(spread) as [{ hole?: number; half?: number; thick?: number }];

  test('reaches from its hole to its radius', () => {
    expect(measured(law, 0, 0)).toBeCloseTo((shape.hole ?? 0) / radius, 9);
    expect(measured(law, 0, 1)).toBeCloseTo(1, 6);
    const outward = Array.from({ length: 101 }, (_, step) => measured(law, 0, step / 100));
    expect(outward).toEqual(outward.toSorted((a, b) => a - b));
  });

  test('has half of all where its recipe says', () => {
    if (shape.half) expect(measured(law, 0, 1 / 2) * radius).toBeCloseTo(shape.half, 6);
    if (law.sort !== 'disc' || !shape.thick) return;
    const thick = shape.thick / radius;
    expect(shareBelow(law, thick) - shareBelow(law, -thick)).toBeCloseTo(1 / 2, 9);
    expect(measured(law, 2, 3 / 4)).toBeCloseTo(thick, 9);
  });

  test('is as full at each place as equal steps of its three numbers make it', () => {
    const size = 1e-4;
    for (const numbers of [
      [0.03, 0.1, 0.5],
      [0.2, 0.9, 0.31],
      [0.5, 0.4, 0.72],
      [0.77, 0.6, 0.05],
      [0.96, 0.25, 0.9],
    ] as const) {
      const at = (step: Measures) => {
        const moved = numbers.map((number, which) => number + size * (step[which] as number));
        return placeOf(law, moved.map((number, which) => measured(law, which as 0 | 1 | 2, number)) as never);
      };
      const place = at([0, 0, 0]);
      // The room between the places that lie one small step off along each of the numbers.
      const side = (step: Measures): Measures => {
        const [before, after] = [at(step.map((one) => -one) as never), at(step)];
        return [after[0] - before[0], after[1] - before[1], after[2] - before[2]];
      };
      const sides = [side([1, 0, 0]), side([0, 1, 0]), side([0, 0, 1])] as const;
      const room = Math.abs(volumeOf(sides)) / 8;
      expect(size ** 3 / room / fullnessAt(law, place)).toBeCloseTo(1, 3);
    }
  });

  test('holds all of it together, and nothing beyond its radius', () => {
    expect(sumOver(law)).toBeCloseTo(1, 2);
    expect(fullnessAt(law, [0.8, 0.8, 0])).toBe(0);
    expect(fullnessAt(law, [0, 1.01, 0])).toBe(0);
  });
});

test('the cover of a disc is all that lies over its plane', () => {
  for (const [, spread] of SPREADS) {
    const law = lawOf(spread);
    if (law.sort !== 'disc') continue;
    for (const out of [0.1, 0.4, 0.7, 0.99]) {
      let sum = 0;
      const steps = 20_000;
      for (let step = 0; step < steps; step += 1) {
        const height = (2 * (step + 0.5)) / steps - 1;
        sum += fullnessAt(law, [out, 0, 10 * law.high * height]) * ((20 * law.high) / steps);
      }
      expect(sum).toBeCloseTo(coverAt(law, out * out), 4);
    }
  }
});

test('at the half, as much lies over the plane as all heights there come to', () => {
  for (const [, spread] of SPREADS) {
    const law = lawOf(spread);
    if (law.sort === 'web') continue;
    const half = measured(law, 0, 1 / 2);
    const tall = law.sort === 'disc' ? 10 * law.high : 1;
    let sum = 0;
    const steps = 40_000;
    for (let step = 0; step < steps; step += 1) {
      const height = tall * ((2 * (step + 0.5)) / steps - 1);
      sum += fullnessAt(law, [half, 0, height]) * ((2 * tall) / steps);
    }
    expect(coverAtHalf(law) / sum).toBeCloseTo(1, 3);
  }
});

/** The room of a box whose three sides leave one corner. */
function volumeOf([a, b, c]: readonly [Measures, Measures, Measures]): number {
  return (
    a[0] * (b[1] * c[2] - b[2] * c[1]) +
    a[1] * (b[2] * c[0] - b[0] * c[2]) +
    a[2] * (b[0] * c[1] - b[1] * c[0])
  );
}

/** Adds up how full a law is, ring by ring round its axis. The rings lie closer together where it is denser. */
function sumOver(law: Law): number {
  const steps = 600;
  const tall = law.sort === 'disc' ? 10 * law.high : 1;
  let sum = 0;
  for (let outward = 0; outward < steps; outward += 1) {
    const [inner, outer] = [(outward / steps) ** 2, ((outward + 1) / steps) ** 2];
    const out = (inner + outer) / 2;
    for (let upward = -steps; upward < steps; upward += 1) {
      const [below, above] = [upward, upward + 1].map(
        (step) => tall * Math.sign(step) * (step / steps) ** 2,
      ) as [number, number];
      sum +=
        fullnessAt(law, [out, 0, (below + above) / 2]) *
        2 *
        Math.PI *
        out *
        (outer - inner) *
        (above - below);
    }
  }
  return sum;
}
