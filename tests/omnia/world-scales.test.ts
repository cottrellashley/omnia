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

test('a floating reader leaves the abbreviated ruler reachable beside it', () => {
  const reader = { left: 136, top: 66, width: 578, height: 468 };
  const { zoom } = fitWorldScales(850, 600, [reader], { time: false, zoom: true });
  if (!zoom) throw new Error('The ruler was hidden');
  expect(zoom.left).toBeGreaterThan(reader.left + reader.width);
  expect(zoom.left + zoom.width).toBeLessThan(850);
});

test('a full-screen reader leaves no visible world controls until the picture is uncovered', () => {
  const screen = { left: 0, top: 0, width: 600, height: 480 };
  expect(fitWorldScales(600, 480, [screen], both)).toEqual({});
  expect(Object.keys(fitWorldScales(600, 480, [], both))).toHaveLength(2);
});

test('the timeline has room for names along the full edge when the tile is closed', () => {
  const credits = { left: 18, top: 857, width: 815, height: 16 };
  const { time, zoom } = fitWorldScales(851, 889, [credits], both);
  expect(time?.width).toBeGreaterThan(800);
  expect(zoom?.height).toBeGreaterThan(500);
  expect(zoom?.width).toBeGreaterThanOrEqual(140);
});

test('a wide row above Home takes precedence over a narrow strip beside it', () => {
  const home = { left: 248, top: 676, width: 944, height: 190 };
  const credits = { left: 38, top: 868, width: 1364, height: 16 };
  const { time, zoom } = fitWorldScales(1440, 900, [home, credits], both);
  if (!time || !zoom) throw new Error('A scale was hidden');
  expect(time.width).toBeGreaterThan(home.width);
  expect(time.top + time.height).toBeLessThan(home.top);
  expect(zoom.top + zoom.height).toBeLessThan(time.top);
});

test('a short docked picture fits both controls between Home and wrapped credits', () => {
  const home = { left: 18, top: 12, width: 122, height: 36 };
  const credits = { left: 18, top: 132, width: 297, height: 44 };
  const { time, zoom } = fitWorldScales(333, 188, [home, credits], both);
  if (!time || !zoom) throw new Error('A scale was hidden');
  expect(time.top).toBeGreaterThan(home.top + home.height);
  expect(time.top + time.height).toBeLessThan(credits.top);
  expect(zoom.top + zoom.height).toBeLessThan(credits.top);
  expect(time.left + time.width).toBeLessThan(zoom.left);
});
