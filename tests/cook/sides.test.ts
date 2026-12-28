import { describe, expect, test } from 'vitest';
import { TILT } from '../../contract/tilt.ts';
import { sidesOf } from '../../cook/ground/sides.ts';
import { blockOn } from './built.ts';

const NORTH_UP = { heading: 0, tilt: TILT };
const house = (east: number, north: number, height: number) =>
  blockOn({
    at: [east, north, 0],
    outline: [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ],
    height,
  });

describe('the sides of a building', () => {
  test('are told by the edges of its plan, and the roof as one', () => {
    const unseen = { look: 'unseen', rise: 0, gap: 0 };
    const [alone] = sidesOf(NORTH_UP, [house(0, 0, 8)]);
    expect(alone).toEqual({ walls: [{ look: 'seen', rise: 0, gap: 0 }, unseen, unseen, unseen], roof: 255 });
  });

  test('of a house that shows over the one in front are a bare wall and the roof', () => {
    const [, high, low] = sidesOf(NORTH_UP, [house(0, 0, 8), house(0, 10, 14), house(0, 20, 8)]);
    expect(high?.walls[0]?.look).toBe('bare');
    expect(high?.roof).toBe(255);
    // The high one stands before the whole of the low one, but for the far half of its roof.
    expect(low?.walls[0]?.look).toBe('unseen');
    expect(low?.roof).toBeLessThan(255);
  });

  test('tell the sky of a roof by its flats, whatever stands on it', () => {
    const [low, high] = [house(0, 0, 8), house(0, 10, 30)];
    const [plain] = sidesOf(NORTH_UP, [low, high]);
    // The top of a machine that rises far over the roof sees more of the sky than the roof does.
    const top = [
      [1, 1, 28],
      [9, 1, 28],
      [9, 5, 28],
      [1, 5, 28],
    ] as const;
    const [laden] = sidesOf(NORTH_UP, [
      { ...low, faces: [...low.faces, { sort: 'unit', corners: top }] },
      high,
    ]);
    expect(plain?.roof).toBeLessThan(200);
    expect(laden).toEqual(plain);
  });

  test('of a house that is hidden whole hold nothing', () => {
    const [, hidden] = sidesOf(NORTH_UP, [house(0, 0, 40), house(0, 12, 8)]);
    expect(hidden?.walls.every(({ look }) => look === 'unseen')).toBe(true);
    expect(hidden).not.toHaveProperty('roof');
  });
});
