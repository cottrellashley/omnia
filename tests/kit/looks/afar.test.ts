import { describe, expect, test } from 'vitest';
import { colourFromAfar } from '../../../kit/looks/afar.ts';
import { colourOfLook } from '../../../kit/looks/looks.ts';

/* The colour that a body has as a point of light, and that its orbit has. */

/** Dark red ground, as a map of it tells. */
const SHARES = [0.2, 0.1, 0.05] as const;

describe('a body with a map of its ground', () => {
  const seen = (come: number) => ({ look: 'ice', tone: { shares: SHARES, come } });

  test('has the hue of that map, as bright as a mark is and a little paler than the ground', () => {
    const [red, green, blue] = colourFromAfar(seen(1));
    expect(red).toBe(1);
    expect(green).toBeGreaterThan(0.5);
    expect(green).toBeLessThan(0.65);
    expect(blue).toBeGreaterThan(0.25);
    expect(blue).toBeLessThan(0.45);
  });

  test('goes over to it from the colour of its look as far as the map has come in', () => {
    const [own, whole] = [colourOfLook('ice'), colourFromAfar(seen(1))];
    expect(colourFromAfar(seen(0))).toEqual(own);
    let before = own;
    for (let come = 0.1; come <= 1; come += 0.1) {
      const now = colourFromAfar(seen(come));
      expect(Math.max(...now)).toBe(1);
      for (const part of [0, 1, 2] as const) expect(Math.abs(now[part] - before[part])).toBeLessThan(0.12);
      before = now;
    }
    for (const part of [0, 1, 2] as const) expect(before[part]).toBeCloseTo(whole[part], 6);
  });

  test('gives its own light where it has one', () => {
    const light = { kelvin: 3000 };
    expect(colourFromAfar({ ...seen(1), light })).toEqual(colourFromAfar({ look: 'ice', light }));
  });
});
