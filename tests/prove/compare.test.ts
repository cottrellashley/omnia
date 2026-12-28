import { describe, expect, test } from 'vitest';
import { jumpBetween, lightFrom, type Pixels } from '../../tools/prove/compare.ts';

const [ACROSS, DOWN] = [96, 80];

/** A picture whose light at a place is given from 0 to 1, as a screen would show it. */
function pictureOf(light: (x: number, y: number) => number): Pixels {
  const bytes = new Uint8Array(4 * ACROSS * DOWN);
  for (let y = 0; y < DOWN; y += 1) {
    for (let x = 0; x < ACROSS; x += 1) {
      const byte = Math.round(255 * light(x + 0.5, y + 0.5));
      bytes.set([byte, byte, byte, 255], 4 * (y * ACROSS + x));
    }
  }
  return { across: ACROSS, down: DOWN, bytes };
}

/** A bright disc before a dark ground, with an edge as soft as one pixel. */
function disc(aside: number, up: number, bright = 0.8): Pixels {
  return pictureOf((x, y) => {
    const inside = 20.3 - Math.hypot(x - 48 - aside, y - 40 + up);
    return 0.1 + (bright - 0.1) * Math.min(1, Math.max(0, inside + 0.5));
  });
}

describe('how far two pictures are apart', () => {
  test('is never told as less than an outline has moved, nor as more than twice that, whichever way it went', () => {
    for (const far of [0.1, 0.25, 0.5, 1]) {
      for (const turn of [0, 0.3, 0.8, 1.6, 2.7]) {
        const { pixels, at } = jumpBetween(disc(0, 0), disc(far * Math.cos(turn), far * Math.sin(turn)));
        expect(pixels).toBeGreaterThan(far);
        expect(pixels).toBeLessThan(2 * far);
        // It says where that is: on the outline.
        expect(Math.abs(Math.hypot(at[0] - 48, at[1] - 40) - 20.3)).toBeLessThan(12);
      }
    }
  });

  test('is nothing between a picture and itself', () => {
    expect(jumpBetween(disc(0, 0), disc(0, 0))).toEqual({ pixels: 0, at: [0, 0] });
  });

  test('counts two steps of 255 over a flat patch as a quarter of a pixel, and one as less', () => {
    const flat = (steps: number) => pictureOf(() => (100 + steps) / 255);
    expect(jumpBetween(flat(0), flat(2)).pixels).toBeCloseTo(0.25, 6);
    expect(jumpBetween(flat(0), flat(1)).pixels).toBeCloseTo(0.125, 6);
  });

  test('finds one small thing that is in one of the pictures alone', () => {
    const dot = pictureOf((x, y) => (Math.hypot(x - 70, y - 20) < 1.5 ? 0.6 : 0));
    const { pixels, at } = jumpBetween(
      pictureOf(() => 0),
      dot,
    );
    expect(pixels).toBeGreaterThan(1);
    expect(Math.hypot(at[0] - 70, at[1] - 20)).toBeLessThan(12);
  });

  test('is asked of two pictures of one size alone', () => {
    const small: Pixels = { across: 1, down: 1, bytes: new Uint8Array(4) };
    expect(() => jumpBetween(small, disc(0, 0))).toThrow('different sizes');
  });
});

test('the light of a round piece counts as light does, and not as the numbers of a screen do', () => {
  const half = pictureOf(() => 128 / 255);
  expect(lightFrom(half, { middle: [48, 40], radius: 10 })).toBeCloseTo(0.216, 3);
  // Half of it bright and half of it dark gives half of the light.
  const split = pictureOf((x) => (x < 48 ? 1 : 0));
  expect(lightFrom(split, { middle: [48, 40], radius: 10 })).toBeCloseTo(0.5, 2);
  expect(lightFrom(split, { middle: [300, 40], radius: 10 })).toBe(0);
});
