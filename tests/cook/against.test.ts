import { describe, expect, test } from 'vitest';
import { standsAgainst } from '../../cook/ground/against.ts';
import type { Standing } from '../../cook/ground/standing.ts';
import { blockOn, day } from './built.ts';

/** A house whose south-west corner stands there. Its sides are the south, east, north and west walls and then its roof. */
const house = (east: number, wide: number, height: number, north = 0, deep = 10) =>
  blockOn({
    at: [east, north, 0],
    outline: [
      [0, 0],
      [wide, 0],
      [wide, deep],
      [0, deep],
    ],
    height,
  });
const against = (town: readonly Standing[], of: number) => [...(standsAgainst(town)[of] as Uint8Array)];

describe('the walls that a neighbour stands against', () => {
  test('are the ones between the houses of a row, and no others', () => {
    const row = [house(0, 8, 9), house(8, 8, 10), house(16, 8, 9)];
    expect(against(row, 0)).toEqual([0, 1, 0, 0, 0]);
    expect(against(row, 1)).toEqual([0, 1, 0, 1, 0]);
    expect(against(row, 2)).toEqual([0, 0, 0, 1, 0]);
  });

  test('are not those over a gap of 2 m, nor those that a neighbour covers for less than most of their length', () => {
    expect(against([house(0, 8, 9), house(10, 8, 9)], 0)).toEqual([0, 0, 0, 0, 0]);
    expect(against([house(0, 8, 9), house(8, 8, 9, 0, 5)], 0)).toEqual([0, 0, 0, 0, 0]);
    // Two neighbours side by side cover it together.
    expect(against([house(0, 8, 9), house(8, 8, 9, 0, 5), house(8, 8, 9, 5, 5)], 0)).toEqual([0, 1, 0, 0, 0]);
  });

  test('are not those with a shed at their foot, nor those of a tower', () => {
    expect(against([house(0, 8, 10), house(8, 8, 3)], 0)).toEqual([0, 0, 0, 0, 0]);
    // A shed covers another shed.
    expect(against([house(0, 8, 3), house(8, 8, 3)], 0)).toEqual([0, 1, 0, 0, 0]);
    expect(against([house(0, 8, 60), house(8, 8, 30)], 0)).toEqual([0, 0, 0, 0, 0]);
  });

  test('come free for all time where the neighbour was there for only a part of it', () => {
    expect(against([house(0, 8, 9), { ...house(8, 8, 9), to: day(400) }], 0)).toEqual([0, 0, 0, 0, 0]);
  });
});
