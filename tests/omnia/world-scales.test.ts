import { expect, test } from 'vitest';
import { fitWorldScales } from '../../apps/omnia/world-scales.ts';

const both = { time: true, zoom: true };
const tile = { left: 18, top: 18, width: 350, height: 484 };

test('each scale fits independently, without changing the other preference', () => {
  for (const time of [true, false]) {
    for (const zoom of [true, false]) {
      const result = fitWorldScales(900, 580, [tile], { time, zoom });
      expect(Boolean(result.time)).toBe(time);
      expect(Boolean(result.zoom)).toBe(zoom);
    }
  }
});

test('the two scales keep clear of each other, the tile, the selection and the credit line', () => {
  for (const [width, height, covered] of [
    [1200, 740, [tile, { left: 540, top: 628, width: 198, height: 46 }]],
    [800, 600, [tile]],
    [700, 420, [{ ...tile, height: 390 }]],
    [390, 422, []],
    [320, 284, []],
    [333, 188, []],
  ] as const) {
    const credits = { left: 16, top: height - 28, width: width - 32, height: 16 };
    const occupied = [...covered, credits];
    const scales = fitWorldScales(width, height, occupied, both);
    for (const scale of [scales.time, scales.zoom]) {
      if (!scale) throw new Error(`Missing scale at ${width} × ${height}`);
      expect(scale.left).toBeGreaterThanOrEqual(0);
      expect(scale.top).toBeGreaterThanOrEqual(0);
      expect(scale.left + scale.width).toBeLessThanOrEqual(width);
      expect(scale.top + scale.height).toBeLessThanOrEqual(height);
      for (const box of occupied) {
        expect(
          scale.left + scale.width <= box.left ||
            box.left + box.width <= scale.left ||
            scale.top + scale.height <= box.top ||
            box.top + box.height <= scale.top,
        ).toBe(true);
      }
      occupied.push(scale);
    }
  }
});

test('a full-screen reader leaves no visible world controls until the picture is uncovered', () => {
  const screen = { left: 0, top: 0, width: 600, height: 480 };
  expect(fitWorldScales(600, 480, [screen], both)).toEqual({});
  expect(Object.keys(fitWorldScales(600, 480, [], both))).toHaveLength(2);
});
