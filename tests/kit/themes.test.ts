import { describe, expect, test } from 'vitest';
import { hasPalette, inNumbers, mixOf, PAINTS, type Paints } from '../../kit/looks/themes.ts';

/* What lies between two themes, against what must hold for every row of numbers that is painted with. */

const ALL = Object.entries(PAINTS);
/** What something is drawn to stands in these places of a row. Of each four the last says how far. */
const DRAWN_TO = { ink: 0, paper: 1, leaf: 3, warm: 4, grey: 5, street: 6 } as const;

/** Every two themes, with some of the way from the one to the other. */
function eachPair(check: (one: Paints, other: Paints, between: Paints, share: number, name: string) => void) {
  for (const [from, one] of ALL) {
    for (const [to, other] of ALL) {
      for (const share of [0.01, 0.25, 0.5, 0.9]) {
        const between = mixOf([
          { paints: one, counts: 1 - share },
          { paints: other, counts: share },
        ]);
        check(one, other, between, share, `${share} of the way from ${from} to ${to}`);
      }
    }
  }
}

describe('what lies between two themes', () => {
  test('is the one or the other at its ends', () => {
    eachPair((one, other) => {
      const [from, to] = [0, 1].map((share) =>
        mixOf([
          { paints: one, counts: 1 - share },
          { paints: other, counts: share },
        ]),
      ) as [Paints, Paints];
      for (const [mixed, whole] of [
        [from, one],
        [to, other],
      ] as const) {
        const numbers = inNumbers(whole);
        for (const [at, number] of inNumbers(mixed).entries())
          expect(number).toBeCloseTo(numbers[at] ?? NaN, 5);
      }
    });
  });

  test('never leaves what lies between their numbers', () => {
    eachPair((one, other, between, _, name) => {
      const [low, high] = [inNumbers(one), inNumbers(other)];
      for (const [at, number] of inNumbers(between).entries()) {
        const [from, to] = [low[at] ?? NaN, high[at] ?? NaN];
        expect(number, `${name}, number ${at}`).toBeGreaterThanOrEqual(Math.min(from, to) - 1e-6);
        expect(number, `${name}, number ${at}`).toBeLessThanOrEqual(Math.max(from, to) + 1e-6);
      }
      expect(between.focus).toBeGreaterThanOrEqual(Math.min(one.focus, other.focus));
      expect(between.focus).toBeLessThanOrEqual(Math.max(one.focus, other.focus));
    });
  });

  test('draws things to a colour by even steps, and to no colour that only a theme without one has', () => {
    eachPair((one, other, between, share, name) => {
      const [from, to, mixed] = [one, other, between].map(inNumbers) as [
        Float32Array,
        Float32Array,
        Float32Array,
      ];
      for (const [what, row] of Object.entries(DRAWN_TO)) {
        const [farFrom, farTo, far] = [from, to, mixed].map((all) => all[row * 4 + 3] ?? NaN) as [
          number,
          number,
          number,
        ];
        expect(far, `${name}, ${what}`).toBeCloseTo((1 - share) * farFrom + share * farTo, 6);
        if (farFrom > 0 || farTo === 0) continue;
        for (const channel of [0, 1, 2]) {
          expect(mixed[row * 4 + channel], `${name}, ${what}`).toBeCloseTo(to[row * 4 + channel] ?? NaN, 6);
        }
      }
    });
  });

  test('has a palette as soon as one of them brings some of it', () => {
    eachPair((one, other, between) => {
      expect(hasPalette(between)).toBe(hasPalette(one) || hasPalette(other));
    });
  });
});
